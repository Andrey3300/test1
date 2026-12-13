import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { DatabaseSync } from 'node:sqlite';
import { pragmaticSchema, pragmaticPaid, pragmaticSettle, pragmaticResume } from '../lib/pragmatic-wallet21.js';
import { engine21Spin, mulberry32 } from '../lib/engine21.js';
import { bonus21Options } from '../lib/bonus21.js';
import { normRounds } from '../lib/protocol21.js';
import { fairRng } from '../lib/engines.js';
import { crownCycle, CROWN_DATA } from '../lib/crown21.js';
import { eruptionCycle, ERUPTION_DATA } from '../lib/eruption21.js';

function createPragmaticDb(tokens = 10000) {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE users(id INTEGER PRIMARY KEY, seed_hash TEXT, client_seed TEXT, server_seed TEXT);
    CREATE TABLE sim_accounts(user_id INTEGER PRIMARY KEY, tokens REAL, nonce INTEGER);
    CREATE TABLE sim_spins(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, game_id TEXT, bet REAL, win REAL, nonce INTEGER, feature INTEGER, model_grade TEXT, result_json TEXT, created_at INTEGER);
    CREATE TABLE games(id TEXT PRIMARY KEY, plays INTEGER);
    CREATE TABLE fs_sessions(user_id INTEGER PRIMARY KEY, game_id TEXT, bet REAL, spin_id INTEGER, rounds_json TEXT, fs_total INTEGER, fs_index INTEGER, base_win REAL, total_win REAL, created_at INTEGER);
    INSERT INTO users VALUES (1, 'h1', 'client-a', 'server-a'), (2, 'h2', 'client-b', 'server-b');
    INSERT INTO sim_accounts VALUES (1, ${tokens}, 0), (2, ${tokens}, 0);
  `);
  pragmaticSchema(db);
  return db;
}

function drawResult(gameId, stake, options = {}) {
  for (let i = 1; i < 600; i++) {
    const r = engine21Spin(gameId, mulberry32(i), stake, options);
    if (r.totalWin > 0) return r;
  }
  throw new Error('Could not draw non-zero outcome for ' + gameId);
}

test('pragmatic-wallet21: idempotent requestId, stake mismatch conflict, pending cycle lock, settle ignores forged win, rollback, legacy compat', () => {
  const db = createPragmaticDb(10000);
  try {
    const u1 = { id: 1, server_seed: 'server-a', client_seed: 'client-a', seed_hash: 'h1' };
    const game = { id: '03-gates-olympus-1000' };
    const deps = { fairRng, engine21Spin, bonus21Options, mathGrade: () => 'A' };

    // Buy feature guarantees pending = 1 (rounds.length > 1 or fs)
    const req1 = { game: game.id, bet: 200, buy: 1, purchaseType: 0, requestId: 'pg-test-1' };
    const spin1 = pragmaticPaid(db, u1, game, req1, deps);
    assert.equal(spin1.pending, true);
    assert.equal(spin1.nonce, 1);

    // Identical requestId returns cached outcome without calling fairRng or debiting again
    const dup = pragmaticPaid(db, u1, game, req1, { ...deps, fairRng: () => { throw new Error('must not redraw'); } });
    assert.deepEqual(dup, spin1);
    assert.equal(db.prepare('SELECT nonce FROM sim_accounts WHERE user_id = 1').get().nonce, 1);
    assert.equal(db.prepare('SELECT COUNT(*) AS c FROM sim_spins WHERE user_id = 1').get().c, 1);

    // Same requestId with altered stake -> 409 conflict
    assert.throws(() => pragmaticPaid(db, u1, game, { ...req1, bet: 400 }, deps), { status: 409 });

    // Resume returns the open pending cycle
    const res = pragmaticResume(db, 1, game.id);
    assert.equal(res.id, spin1.id);
    assert.equal(res.win, spin1.win);

    // Different requestId while cycle is pending -> 409 pending_cycle
    assert.throws(() => pragmaticPaid(db, u1, game, { ...req1, requestId: 'pg-test-2' }, deps), { status: 409 });

    // Settle ignores forged body.win and returns authoritative DB win, idempotently
    const settled1 = pragmaticSettle(db, 1, { id: spin1.id, win: 9999999 });
    assert.equal(settled1.win, spin1.win);
    assert.equal(settled1.balance, spin1.balance);
    assert.equal(pragmaticResume(db, 1, game.id), null);
    const settled2 = pragmaticSettle(db, 1, { id: spin1.id, win: 0 });
    assert.equal(settled2.win, spin1.win);
    assert.equal(settled2.balance, spin1.balance);

    // Wrong user cannot settle
    assert.throws(() => pragmaticSettle(db, 2, { id: spin1.id, win: spin1.win }), { status: 404 });

    // Next requestId succeeds once settled
    const spin2 = pragmaticPaid(db, u1, game, { game: game.id, bet: 2, requestId: 'pg-test-2' }, deps);
    assert.equal(spin2.nonce, 2);
    pragmaticSettle(db, 1, { id: spin2.id, win: spin2.win });

    // Legacy requestId-less calls remain non-pending and sequential
    const leg1 = pragmaticPaid(db, u1, { id: '05-sugar-rush-1000' }, { bet: 2 }, deps);
    assert.equal(leg1.pending, false);
    const leg2 = pragmaticPaid(db, u1, { id: '05-sugar-rush-1000' }, { bet: 2 }, deps);
    assert.equal(leg2.pending, false);
    assert.equal(pragmaticResume(db, 1, '05-sugar-rush-1000'), null);

    // Insufficient tokens -> 409 with no implicit topup
    db.prepare('UPDATE sim_accounts SET tokens = 0 WHERE user_id = 1').run();
    assert.throws(() => pragmaticPaid(db, u1, game, { game: game.id, bet: 2, requestId: 'pg-empty' }, deps), { status: 409 });
    assert.equal(db.prepare('SELECT tokens FROM sim_accounts WHERE user_id = 1').get().tokens, 0);

    // SQLite trigger rollback keeps wallet intact and allows clean retry
    db.prepare('UPDATE sim_accounts SET tokens = 500 WHERE user_id = 1').run();
    const beforeNonce = db.prepare('SELECT nonce FROM sim_accounts WHERE user_id = 1').get().nonce;
    db.exec("CREATE TRIGGER pg_abort BEFORE INSERT ON pragmatic_cycles BEGIN SELECT RAISE(ABORT, 'test rollback'); END;");
    assert.throws(() => pragmaticPaid(db, u1, game, { game: game.id, bet: 2, requestId: 'pg-rollback-1' }, deps), /test rollback/);
    assert.equal(db.prepare('SELECT tokens FROM sim_accounts WHERE user_id = 1').get().tokens, 500);
    assert.equal(db.prepare('SELECT nonce FROM sim_accounts WHERE user_id = 1').get().nonce, beforeNonce);
    db.exec('DROP TRIGGER pg_abort');
    const afterRb = pragmaticPaid(db, u1, game, { game: game.id, bet: 2, requestId: 'pg-rollback-1' }, deps);
    assert.equal(afterRb.nonce, beforeNonce + 1);
  } finally {
    db.close();
  }
});

const PRAGMATIC_BRIDGES = [
  { gameId: '03-gates-olympus-1000', file: 'games/03-gates-olympus-1000/offline/gates-bridge.js', dir: 'games/03-gates-olympus-1000/offline', lab: '__gates1000VisualLab', spin: { c: '0.10', l: '20', bl: '0' }, pur: { pur: '0' }, bet: 200, buy: true, purchaseType: 0 },
  { gameId: '04-gates-olympus', file: 'games/04-gates-olympus/offline/gates-bridge.js', dir: 'games/04-gates-olympus/offline', lab: '__gatesVisualLab', spin: { c: '0.10', l: '20', bl: '0' }, pur: { pur: '0' }, bet: 200, buy: true, purchaseType: 0 },
  { gameId: '05-sugar-rush-1000', file: 'games/05-sugar-rush-1000/offline/sugar-bridge.js', dir: 'games/05-sugar-rush-1000/offline', lab: '__sugarVisualLab', spin: { c: '0.10', l: '20' }, pur: { pur: '0' }, bet: 200, buy: true, purchaseType: 0 },
  { gameId: '06-big-bass-splash', file: 'games/06-big-bass-splash/offline/bass-bridge.js', dir: 'games/06-big-bass-splash/offline', lab: '__bassVisualLab', spin: { c: '0.10', l: '10' }, pur: { pur: '0' }, bet: 100, buy: true, purchaseType: 0 },
  { gameId: '08-gates-super-scatter', file: 'games/08-gates-super-scatter/offline/super-bridge.js', dir: 'games/08-gates-super-scatter/offline', lab: '__superVisualLab', spin: { c: '0.10', l: '20', bl: '0' }, pur: { pur: '0' }, bet: 200, buy: true, purchaseType: 0 },
  { gameId: '09-sweet-bonanza-1000', file: 'games/09-sweet-bonanza-1000/offline/sweet-bridge.js', dir: 'games/09-sweet-bonanza-1000/offline', lab: '__sweetVisualLab', spin: { c: '0.10', l: '20' }, pur: { pur: '0' }, bet: 200, buy: true, purchaseType: 0 },
  { gameId: '10-big-bass-bonanza', file: 'games/10-big-bass-bonanza/offline/bonanza-bridge.js', dir: 'games/10-big-bass-bonanza/offline', lab: '__bonanzaVisualLab', spin: { c: '0.20', l: '10' }, pur: {}, bet: 2, buy: false, purchaseType: 0 },
  { gameId: '12-zeus-vs-hades', file: 'games/12-zeus-vs-hades/offline/zeus-bridge.js', dir: 'games/12-zeus-vs-hades/offline', lab: '__zeusVisualLab', spin: { c: '0.10', l: '15', ind: '0' }, pur: { pur: '0' }, bet: 150, buy: true, purchaseType: 0, profile: 0 },
  { gameId: '20-book-of-the-fallen', file: 'games/20-book-of-the-fallen/offline/fallen-bridge.js', dir: 'games/20-book-of-the-fallen/offline', lab: '__fallenVisualLab', spin: { c: '0.10', l: '10' }, pur: { pur: '1' }, bet: 100, buy: true, purchaseType: 1 },
];

function createStore() {
  const m = new Map();
  return {
    getItem: k => (m.has(String(k)) ? m.get(String(k)) : null),
    setItem: (k, v) => { m.set(String(k), String(v)); },
    removeItem: k => { m.delete(String(k)); },
    _map: m,
  };
}

function makePragmaticHarness(spec, opts = {}) {
  const sessionStore = createStore();
  const requests = [];
  const headerUpdates = [];
  let serverBalance = opts.initialBalance ?? 10000;
  let nextId = 1;
  let pendingResume = opts.resume ?? null;
  let failSpinOnce = !!opts.failSpinOnce;
  let failSettle = false;
  let holdSpinPromise = null;

  class XHR {}
  class Tag { get src() { return ''; } set src(_) {} }
  const sandbox = {
    console: { log() {}, warn() {}, error() {} },
    URL, URLSearchParams, Response, TextEncoder, TextDecoder, ArrayBuffer, Event,
    setTimeout, clearTimeout,
    crypto: globalThis.crypto,
    sessionStorage: sessionStore,
    navigator: {},
    XMLHttpRequest: XHR,
    HTMLScriptElement: Tag, HTMLIFrameElement: Tag, HTMLImageElement: Tag,
    location: { search: `?__token=t&__site=http://local&__game=${spec.gameId}`, href: 'http://local/play/index.html', origin: 'http://local', hostname: 'local', reload() {} },
    __AURUM_SYNC_HEADER: (tokens, nonce) => headerUpdates.push({ tokens: Number(tokens), nonce }),
    fetch: async (url, init) => {
      if (String(url).startsWith('/offline/')) {
        const rel = String(url).slice('/offline/'.length);
        return new Response(fs.readFileSync(path.join(spec.dir, rel), 'utf8'), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      const body = init?.body ? JSON.parse(init.body) : {};
      requests.push({ url: String(url), body });
      if (String(url).includes('/api/sync/start')) {
        return Response.json({ balance: serverBalance, tokens: serverBalance, k: 1, win: 0, nonce: 1, ...(pendingResume ? { resume: pendingResume } : {}) });
      }
      if (String(url).includes('/api/sync/topup')) {
        throw new Error('topup must never be called');
      }
      if (String(url).includes('/api/sync/settle')) {
        if (failSettle) return Response.json({ error: 'settle_down' }, { status: 503 });
        pendingResume = null;
        return Response.json({ balance: serverBalance, tokens: serverBalance, win: opts.outcome.totalWin, nonce: 2 });
      }
      if (String(url).includes('/api/sync/fallen/choice')) {
        const chosen = engine21Spin('20-book-of-the-fallen', mulberry32(7), opts.mathStake, { forceFs: true, ind: Number(body.ind ?? 3) });
        opts.outcome = chosen;
        serverBalance = Math.round((10000 - spec.bet + chosen.totalWin) * 100) / 100;
        return Response.json({ id: body.id, balance: serverBalance, tokens: serverBalance, win: chosen.totalWin, nonce: 2, rounds: normRounds(chosen), result: chosen });
      }
      if (String(url).includes('/api/sync/spin')) {
        if (holdSpinPromise) await holdSpinPromise();
        if (failSpinOnce) { failSpinOnce = false; throw new Error('network dropped'); }
        if (body.bet > serverBalance) return Response.json({ error: 'Insufficient tokens' }, { status: 409 });
        const r = opts.outcome;
        if (spec.gameId === '20-book-of-the-fallen') {
          const baseOnly = normRounds(r).slice(0, 1);
          const baseWin = Math.round((Number(baseOnly[0]?.win) || 0) * 100) / 100;
          serverBalance = Math.round((serverBalance - body.bet + baseWin) * 100) / 100;
          return Response.json({ id: nextId++, balance: serverBalance, tokens: serverBalance, bet: body.bet, win: baseWin, k: baseWin / body.bet, fs: true, rounds: baseOnly, result: { ...r, pendingChoice: true, stake: opts.mathStake, totalWin: baseWin }, nonce: 2 });
        }
        serverBalance = Math.round((serverBalance - body.bet + r.totalWin) * 100) / 100;
        const payload = { id: nextId++, balance: serverBalance, tokens: serverBalance, bet: body.bet, win: r.totalWin, k: r.totalWin / body.bet, fs: !!r.fs, rounds: normRounds(r), result: r, nonce: 2 };
        return Response.json(payload);
      }
      throw new Error('Unexpected fetch ' + url);
    },
  };
  sandbox.window = sandbox;
  sandbox.parent = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(spec.file, 'utf8'), sandbox, { filename: spec.file });
  const call = async (action, extra = {}) => {
    const r = await sandbox.fetch('http://local/gameService', { method: 'POST', body: new URLSearchParams({ action, ...spec.spin, ...extra }).toString() });
    return new URLSearchParams(await r.text());
  };
  return { sandbox, call, requests, headerUpdates, sessionStore, state: () => sandbox[spec.lab].getState(), setFailSettle: v => { failSettle = v; }, setHoldSpin: fn => { holdSpinPromise = fn; }, serverBalance: () => serverBalance };
}

for (const spec of PRAGMATIC_BRIDGES) {
  test(`Staged balance, header sync, retry idempotency, settle failure recovery and resume for ${spec.gameId}`, async () => {
    const src = fs.readFileSync(spec.file, 'utf8');
    assert.doesNotMatch(src, /api\/sync\/topup/, 'no topup route in bridge');

    const math = bonus21Options(spec.gameId, spec.bet, spec.buy, spec.purchaseType, false, spec.profile);
    let outcome;
    for (let i = 1; i < 2000; i++) {
      const r = engine21Spin(spec.gameId, mulberry32(i), math.stake, math.options);
      if (r.totalWin > 0 && (spec.buy || r.fs)) { outcome = r; break; }
    }
    assert.ok(outcome, 'found multi-step positive outcome');
    const preWinBal = Math.round((10000 - spec.bet) * 100) / 100;

    // 1. Lost spin network response -> retries with identical requestId; staged pre-win balance until doCollect
    const h = makePragmaticHarness(spec, { outcome, mathStake: math.stake, failSpinOnce: true });
    await h.call('doInit');
    assert.equal(h.headerUpdates.at(-1).tokens, 10000);

    await assert.rejects(() => h.call('doSpin', spec.pur));
    const retryKey = 'aurum.retry.' + spec.gameId;
    const savedRetry = JSON.parse(h.sessionStore.getItem(retryKey) || 'null');
    assert.ok(savedRetry && savedRetry.requestId, 'retry requestId persisted in sessionStorage on failure');

    // Second attempt succeeds with same requestId, clears storage, and stages pre-win balance
    const firstSpin = await h.call('doSpin', spec.pur);
    assert.equal(h.sessionStore.getItem(retryKey), null);
    const spinReqs = h.requests.filter(r => r.url.includes('/api/sync/spin'));
    assert.equal(spinReqs.length, 2);
    assert.equal(spinReqs[1].body.requestId, savedRetry.requestId);
    assert.equal(Number(firstSpin.get('balance').replaceAll(',', '')), preWinBal);
    assert.equal(h.headerUpdates.at(-1).tokens, preWinBal);

    // Step through intermediate cascade / bonus frames: balance must remain pre-win
    let na = firstSpin.get('na');
    let guard = 0;
    while (na !== 'c' && guard++ < 500) {
      const nextAction = na === 'b' ? 'doBonus' : na === 'm' ? 'doMysteryScatter' : 'doSpin';
      const stepParams = nextAction === 'doBonus' ? { ind: '0' } : nextAction === 'doMysteryScatter' ? { ind: '3' } : {};
      const rep = await h.call(nextAction, stepParams);
      na = rep.get('na');
      assert.equal(Number(rep.get('balance').replaceAll(',', '')), preWinBal);
    }
    assert.equal(na, 'c', 'bonus reached collect');

    // Collect fails -> stays fail-closed, does not credit or clear pending
    h.setFailSettle(true);
    await assert.rejects(() => h.call('doCollect'));
    assert.ok(h.state().pending, 'pending stays locked when collect settle fails');
    assert.equal(h.headerUpdates.at(-1).tokens, preWinBal);

    // Retry collect succeeds -> settles to exact server balance and updates header
    h.setFailSettle(false);
    const col = await h.call('doCollect');
    const finalBal = h.serverBalance();
    assert.equal(Number(col.get('balance').replaceAll(',', '')), finalBal);
    assert.equal(h.headerUpdates.at(-1).tokens, finalBal);
    assert.equal(h.state().pending, null);

    // 2. Busy lock prevents overlapping in-flight requests + resume on reload for the 8 Pragmatic games
    if (spec.gameId !== '20-book-of-the-fallen') {
      let release;
      const hBusy = makePragmaticHarness(spec, { outcome });
      await hBusy.call('doInit');
      hBusy.setHoldSpin(() => new Promise(res => { release = res; }));
      const p1 = hBusy.call('doSpin');
      await new Promise(r => setImmediate(r));
      await assert.rejects(() => hBusy.call('doSpin'), /in progress/);
      release();
      await p1;

      const hRes = makePragmaticHarness(spec, { outcome, initialBalance: 10555, resume: { id: 99, win: 555, stake: spec.bet } });
      const initRep = await hRes.call('doInit');
      const settleReqs = hRes.requests.filter(r => r.url.includes('/api/sync/settle'));
      assert.equal(settleReqs.length, 1);
      assert.equal(Number(initRep.get('balance').replaceAll(',', '')), 10555);
      assert.equal(hRes.headerUpdates.at(-1).tokens, 10555);
    }

    // 3. Insufficient balance fails closed without topup or reset to 10000
    const hLow = makePragmaticHarness(spec, { outcome, initialBalance: 0.05 });
    await hLow.call('doInit');
    await assert.rejects(() => hLow.call('doSpin', spec.pur));
    assert.equal(hLow.requests.filter(r => r.url.includes('/api/sync/topup')).length, 0);
    if (spec.gameId !== '20-book-of-the-fallen') {
      assert.equal(hLow.requests.filter(r => r.url.includes('/api/sync/spin')).length, 0);
    }
  });
}

test('08 super-bridge rejects invalid stakes instead of silently clamping to 0.1', async () => {
  const spec = PRAGMATIC_BRIDGES.find(x => x.gameId === '08-gates-super-scatter');
  const h = makePragmaticHarness(spec, { outcome: drawResult(spec.gameId, 2, { forceFs: true, purchaseType: 0 }) });
  await h.call('doInit');
  await assert.rejects(() => h.call('doSpin', { c: '999', l: '20', bl: '0' }), /Unsupported/);
  assert.equal(h.requests.filter(r => r.url.includes('/api/sync/spin')).length, 0);
});

test('Non-Pragmatic bridges sync header and stage win payouts until collect/finish (11, 16, 17, 21)', async () => {
  // 16 Shining Crown: gamble state holds winAmount until collect; idle exposes immediately
  {
    const frame = crownCycle(CROWN_DATA.cycles.find(c => c.winUnits > 0), 0.3).nativeFrames[0];
    frame.state = 'gamble';
    const fixture = JSON.parse(fs.readFileSync('games/16-shining-crown/offline/crown-fixtures.json', 'utf8'));
    const sent = [], headers = [], listeners = {}, client = { postMessage: x => sent.push(x) };
    const s = {
      URLSearchParams, crypto: globalThis.crypto, console: { error() {} },
      location: { search: '?__token=t&__site=http://local', origin: 'http://local' },
      document: { getElementById: id => id === 'game-frame' ? { contentWindow: client } : { textContent: '' }, body: { append() {} }, createElement: () => ({ style: {}, setAttribute() {} }) },
      __AURUM_SYNC_HEADER: (t, n) => headers.push({ t, n }),
      fetch: async url => {
        if (String(url) === 'offline/crown-fixtures.json') return Response.json(fixture);
        if (String(url).includes('/start?')) return Response.json({ balance: 1000, nonce: 1 });
        if (String(url).endsWith('/spin')) return Response.json({ id: 5, balance: 1000 - 0.3 + frame.winAmount / 100, nonce: 2, result: { nativeFrames: [frame] } });
        if (String(url).endsWith('/collect')) return Response.json({ balance: 1000 - 0.3 + frame.winAmount / 100, nonce: 3 });
        throw new Error('Unexpected ' + url);
      },
    };
    s.window = s; s.parent = s; s.addEventListener = (n, f) => { listeners[n] = f; };
    vm.createContext(s); vm.runInContext(fs.readFileSync('games/16-shining-crown/offline/crown-bridge.js', 'utf8'), s);
    await new Promise(r => setImmediate(r));
    listeners.message({ source: client, origin: 'http://local', data: { event: 'bet', bet: 30, data: { lines: 10, denomination: 1 } } });
    await new Promise(r => setTimeout(r, 20));
    assert.equal(sent.at(-1).data.balance, 99970);
    assert.equal(headers.at(-1).t, 999.7);
    listeners.message({ source: client, origin: 'http://local', data: { event: 'collect' } });
    await new Promise(r => setTimeout(r, 20));
    const expectedFinal = Math.round((1000 - 0.3 + frame.winAmount / 100) * 100);
    assert.equal(sent.at(-1).data.balance, expectedFinal);
    assert.equal(Math.round(headers.at(-1).t * 100), expectedFinal);
  }

  // 21 Cash Eruption: intermediate bonus frames display pre-win balance; final step displays final balance
  {
    const cyc = eruptionCycle(ERUPTION_DATA.cycles.find(c => c.kind === 'free'), 1.2);
    const fix = JSON.parse(fs.readFileSync('games/21-cash-eruption/offline/mock-data.json', 'utf8'));
    const headers = [];
    class XHR { open() {} send() {} abort() {} getResponseHeader() {} getAllResponseHeaders() {} }
    class Tag {}
    const s = {
      structuredClone, URL, URLSearchParams, ArrayBuffer, TextDecoder, TextEncoder, Response, Event, ProgressEvent: Event,
      crypto: globalThis.crypto, console: { error() {} }, navigator: {}, XMLHttpRequest: XHR, HTMLScriptElement: Tag, HTMLIFrameElement: Tag, HTMLImageElement: Tag,
      location: { search: '?__token=t', origin: 'http://local', href: 'http://local/play/index.html', reload() {} },
      document: { getElementById: () => null, createElement: () => ({ style: {}, append() {} }), body: { append() {} } },
      __AURUM_SYNC_HEADER: (t, n) => headers.push({ t, n }),
      fetch: async url => {
        if (url === '/offline/mock-data.json') return Response.json(fix);
        if (url.includes('/start?')) return Response.json({ tokens: 1000, nonce: 0 });
        if (url.endsWith('/spin')) return Response.json({ id: 7, tokens: 1000 - 1.2 + cyc.totalWin, nonce: 1, bet: 1.2, win: cyc.totalWin, stake: { bet: 1.2, betPerPattern: 6, lines: 20 }, result: cyc });
        if (url.endsWith('/step')) return Response.json({ id: 7, tokens: 1000 - 1.2 + cyc.totalWin, nonce: 1 });
        throw new Error('Unexpected ' + url);
      },
    };
    s.window = s; s.parent = s; vm.createContext(s);
    vm.runInContext(fs.readFileSync('games/21-cash-eruption/offline/eruption-bridge.js', 'utf8'), s);
    await (await s.fetch('/skb/initstate', { method: 'POST', body: '{}' })).json();
    let tid = 'LOCAL-0';
    for (let i = 0; i < cyc.nativeReplies.length; i++) {
      const rep = await (await s.fetch('/skb/play', { method: 'POST', body: JSON.stringify({ gamePayload: { GameLogicRequest: { TransactionId: tid, ActionInput: { Action: 'play' }, PatternSliderInput: { BetPerPattern: 6, PatternsBet: 20 } } } }) })).json();
      const bal = Number(rep.RGSResponse.GameLogicResponse.OutcomeDetail.Balance);
      if (i < cyc.nativeReplies.length - 1) {
        assert.equal(bal, 998.8);
        assert.equal(headers.at(-1).t, 998.8);
      } else {
        assert.equal(bal, Math.round((1000 - 1.2 + cyc.totalWin) * 100) / 100);
        assert.equal(headers.at(-1).t, Math.round((1000 - 1.2 + cyc.totalWin) * 100) / 100);
      }
      tid = rep.RGSResponse.GameLogicResponse.OutcomeDetail.TransactionId;
    }
  }

  // 11 Book of Dead: stages displayBalance without future win during bonus until collect ('4 0')
  {
    const winResult = drawResult('11-book-of-dead', 1);
    const sessionStore = createStore();
    const headers = [];
    const serverBalance = Math.round((1000 - 1 + winResult.totalWin) * 100) / 100;
    class XHR { open() {} send() {} abort() {} getResponseHeader() {} getAllResponseHeaders() {} }
    class Tag { get src() { return ''; } set src(_) {} }
    const s = {
      URL, URLSearchParams, TextDecoder, TextEncoder, ArrayBuffer, Response, Event, ProgressEvent: Event,
      crypto: globalThis.crypto, sessionStorage: sessionStore, navigator: {},
      console: { error() {} }, XMLHttpRequest: XHR, HTMLScriptElement: Tag, HTMLIFrameElement: Tag, HTMLImageElement: Tag,
      location: { search: '?__token=t&__site=http://local&__game=11-book-of-dead', origin: 'http://local', href: 'http://local/play/index.html', reload() {} },
      document: { getElementById: () => null, createElement: () => ({ style: {}, append() {} }), body: { append() {} } },
      __AURUM_SYNC_HEADER: (t, n) => headers.push({ t, n }),
      fetch: async (url) => {
        if (String(url).startsWith('/offline/')) {
          const name = String(url).slice('/offline/'.length);
          return new Response(fs.readFileSync(path.join('games/11-book-of-dead/offline', name), 'utf8'), { status: 200 });
        }
        if (String(url).includes('/api/sync/start')) return Response.json({ balance: 1000, nonce: 0 });
        if (String(url).includes('/api/sync/spin')) {
          return Response.json({
            id: 42, pending: true, balance: serverBalance, bet: 1, win: winResult.totalWin, nonce: 1,
            stake: { coin: 1, lines: 10, denom: 10 }, result: winResult,
          });
        }
        if (String(url).includes('/api/sync/book/progress')) return Response.json({ balance: serverBalance, nonce: 1 });
        if (String(url).includes('/api/sync/book/collect')) return Response.json({ balance: serverBalance, nonce: 1 });
        throw new Error('Unexpected fetch ' + url);
      },
    };
    s.window = s; s.parent = s;
    vm.createContext(s);
    vm.runInContext(fs.readFileSync('games/11-book-of-dead/offline/book-protocol.js', 'utf8'), s);
    vm.runInContext(fs.readFileSync('games/11-book-of-dead/offline/book-bridge.js', 'utf8'), s);
    const sendCmd = async (cmd) => {
      const r = await s.fetch('http://local/offline/flyp', { method: 'POST', body: `\n\n${cmd}\n` });
      return r.text();
    };
    const initPkt = await sendCmd('104');
    assert.match(initPkt, /^52 100000 0 0$/m);
    assert.equal(headers.at(-1).t, 1000);

    await sendCmd('1 1 10 10');
    assert.equal(headers.at(-1).t, 999);
    assert.equal(s.window.__bookVisualLab.getState().displayBalance, 99900);

    if (winResult.fs) {
      await sendCmd('2 6');
      assert.equal(headers.at(-1).t, 999);
    }
    const colPkt = await sendCmd('4 0');
    const finalCents = Math.round(serverBalance * 100);
    assert.match(colPkt, new RegExp(`^52 ${finalCents} 0 0$`, 'm'));
    assert.equal(Math.round(headers.at(-1).t * 100), finalCents);
  }

  // 17 Le Bandit: stages pre-credit balance on wfwpc and exposes full balance + header sync on win_presentation_complete
  {
    const sessionStore = createStore();
    const headers = [];
    class XHR {
      constructor() { this._ev = {}; }
      open() {} send() {} abort() {} getResponseHeader() {} getAllResponseHeaders() {}
      addEventListener(n, f) { (this._ev[n] ??= []).push(f); }
      dispatchEvent(ev) { for (const f of this._ev[ev.type] || []) f(ev); const h = this['on' + ev.type]; if (h) h.call(this, ev); }
    }
    const banditRes = {
      id: 19, roundId: 777, nonce: 5,
      balanceCents: 105000, tokens: 1050,
      stake: { betCents: 200, multiplier: 1 },
      result: { totalWinCents: 5200, roundStatus: 'wfwpc', events: [{ seq: 0 }] },
    };
    const s = {
      URL, URLSearchParams, TextDecoder, TextEncoder, Blob, Response, Event,
      crypto: globalThis.crypto, sessionStorage: sessionStore,
      console: { error() {}, warn() {} }, XMLHttpRequest: XHR,
      location: { search: '?__token=t&__site=http://local', origin: 'http://local', href: 'http://local/games/17-le-bandit/1309/1.26.2/index.html', reload() {} },
      document: { getElementById: () => null, createElement: () => ({ style: {}, setAttribute() {}, append() {}, focus() {} }), body: { append() {} } },
      __AURUM_SYNC_HEADER: (t, n) => headers.push({ t, n }),
      fetch: async (url) => {
        if (String(url).includes('/api/sync/start')) return Response.json({ balance: 1000, balanceCents: 100000, tokens: 1000, nonce: 4 });
        if (String(url).includes('/api/sync/spin')) return Response.json(banditRes);
        if (String(url).includes('/api/sync/bandit/finish')) return Response.json({ balance: 1050, balanceCents: 105000, tokens: 1050, nonce: 5 });
        throw new Error('Unexpected fetch ' + url);
      },
    };
    s.window = s; s.parent = s;
    vm.createContext(s);
    vm.runInContext(fs.readFileSync('games/17-le-bandit/1309/1.26.2/offline/bandit-fixtures.js', 'utf8'), s);
    vm.runInContext(fs.readFileSync('games/17-le-bandit/1309/1.26.2/offline/bandit-bridge.js', 'utf8'), s);
    const callApi = (apiPath, bodyObj) => new Promise((resolve, reject) => {
      const x = new s.XMLHttpRequest();
      x.open('POST', 'http://local/games/17-le-bandit/1309/1.26.2/local-api' + apiPath);
      x.onload = () => resolve(JSON.parse(x.responseText));
      x.onerror = () => reject(new Error('xhr error'));
      x.send(JSON.stringify(bodyObj || {}));
    });
    const auth = await callApi('/play/authenticate');
    assert.equal(auth.accountBalance.balance, '100000');
    assert.equal(headers.at(-1).t, 1000);

    const betRep = await callApi('/play/bet', { bets: [{ betAmount: 200 }] });
    assert.equal(betRep.accountBalance.balance, '99800');
    assert.equal(headers.at(-1).t, 998);

    const finRep = await callApi('/play/bet', { roundId: '777', continueInstructions: { action: 'win_presentation_complete' } });
    assert.equal(finRep.accountBalance.balance, '105000');
    assert.equal(headers.at(-1).t, 1050);
  }
});

test('Observed JSON/code SHA-256 verification tolerates Windows CRLF checkouts while rejecting real tampering', async () => {
  const os = await import('node:os');
  const path = await import('node:path');
  const { execFileSync } = await import('node:child_process');
  const { pathToFileURL } = await import('node:url');

  const gitAttr = fs.readFileSync('.gitattributes', 'utf8');
  assert.match(gitAttr, /\*\.json\s+text\s+eol=lf/);
  assert.match(gitAttr, /\*\.js\s+text\s+eol=lf/);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aurum-crlf-'));
  try {
    const tmpLib = path.join(tmp, 'lib');
    fs.mkdirSync(tmpLib);
    fs.writeFileSync(path.join(tmp, 'package.json'), '{"type":"module"}\n');
    for (const f of fs.readdirSync('lib')) {
      const src = path.join('lib', f);
      if (!fs.statSync(src).isFile()) continue;
      const dst = path.join(tmpLib, f);
      if (f.endsWith('.json') || f.endsWith('.js')) {
        const text = fs.readFileSync(src, 'utf8').replace(/\r?\n/g, '\r\n');
        fs.writeFileSync(dst, text, 'utf8');
      } else {
        fs.copyFileSync(src, dst);
      }
    }
    const urls = ['walking21.js', 'hot21.js', 'crown21.js', 'eruption21.js', 'coins21.js']
      .map(n => pathToFileURL(path.join(tmpLib, n)).href);
    execFileSync(process.execPath, ['--input-type=module', '-e', `
      for (const u of ${JSON.stringify(urls)}) await import(u);
    `], { cwd: tmp });

    // Real content modification must still fail
    const tampered = fs.readFileSync(path.join(tmpLib, 'walking-observed21.json'), 'utf8').replace('"stakeCents":200', '"stakeCents":201');
    fs.writeFileSync(path.join(tmpLib, 'walking-observed21.json'), tampered, 'utf8');
    assert.throws(() => {
      execFileSync(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(urls[0])})`], { cwd: tmp, stdio: 'pipe' });
    });
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
