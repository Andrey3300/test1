// Fortune Rabbit bridge in synced mode: what the KA client is told to draw must be
// the server's own round — the grid, the winning cells and every amount. These
// tests drive the bridge through its own XHR interception against the real wallet
// code (in-memory database), so there is no HTTP and no browser in the way.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { rabbitSchema, rabbitPaid, rabbitProgress, rabbitCollect, rabbitResume } from '../lib/rabbit-wallet21.js';
import { rabbitNudgeMask, rabbitWays } from '../lib/rabbit-rules21.js';

const GAME_DIR = new URL('../games/07-fortune-rabbit-ka/', import.meta.url);
const read = name => fs.readFileSync(new URL(name, GAME_DIR), 'utf8');
const SITE = 'http://site.test';
const SPIN = { cps: 5, sel: 5, dn: 0.01, atb: 0 }; // 30 x 5 = 150c = 1.50
const WAGER = 150;
// Seeds (for `fairRng(seed, 'rabbit-v1', 0)`) whose rounds award 10 and 20 free spins.
const FS10 = 'probe-357', FS20 = 'probe-35015';

function walletDb(tokens) {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE IF NOT EXISTS sim_accounts(user_id INTEGER PRIMARY KEY,tokens REAL,nonce INTEGER);
    CREATE TABLE IF NOT EXISTS sim_spins(id INTEGER PRIMARY KEY,user_id INTEGER,game_id TEXT,bet REAL,win REAL,nonce INTEGER,feature INTEGER,model_grade TEXT,result_json TEXT,created_at INTEGER);
    CREATE TABLE IF NOT EXISTS games(id TEXT PRIMARY KEY,plays INTEGER);
    INSERT OR IGNORE INTO sim_accounts VALUES(1,${tokens},0);`);
  rabbitSchema(db);
  return db;
}

/** The site server as the bridge sees it: the real wallet functions, no HTTP. */
function siteServer({ seeds = {}, tokens = 10000, tamper = null } = {}) {
  const db = walletDb(tokens);
  const requests = [];
  const server = { db, requests, failSpin: false, tamper };
  const account = () => db.prepare('SELECT tokens,nonce FROM sim_accounts WHERE user_id=1').get();
  const ok = obj => ({ ok: true, status: 200, json: async () => obj });
  const fail = (status, obj) => ({ ok: false, status, json: async () => obj });
  server.balance = () => account().tokens;
  server.spinCount = () => db.prepare('SELECT COUNT(*) AS c FROM sim_spins').get().c;
  server.lastResult = () => JSON.parse(db.prepare('SELECT result_json FROM sim_spins ORDER BY id DESC LIMIT 1').get().result_json);
  server.paths = p => requests.filter(r => r.path === p);
  server.fetch = async (url, init = {}) => {
    const path = new URL(url).pathname;
    const body = init.body ? JSON.parse(init.body) : {};
    requests.push({ path, body });
    try {
      if (path === '/api/sync/start') {
        const a = account();
        return ok({ balance: a.tokens, tokens: a.tokens, nonce: a.nonce, k: 1, win: 0, fs: false, resume: rabbitResume(db, 1) });
      }
      if (path === '/api/sync/spin') {
        if (server.failSpin) return fail(500, { error: 'rabbit_spin', message: 'Fortune Rabbit spin failed' });
        const nonce = account().nonce;
        const res = rabbitPaid(db, 1, body, () => seeds[nonce] ?? `seed-${nonce}`);
        if (server.tamper) server.tamper(res.result);
        return ok(res);
      }
      if (path === '/api/sync/rabbit/step') return ok(rabbitProgress(db, 1, body));
      if (path === '/api/sync/rabbit/finish') return ok(rabbitCollect(db, 1, body));
      if (path === '/api/sync/settle') {
        const a = account();
        return ok({ balance: a.tokens, tokens: a.tokens, nonce: a.nonce, id: body.id, win: body.win, settled: true });
      }
    } catch (e) { return fail(e.status || 500, { error: 'rabbit', message: e.message }); }
    return fail(404, { error: 'not_found' });
  };
  server.close = () => db.close();
  return server;
}

/** Load the fixtures and the bridge in a bare window, as the game page does. */
function bridgeEnv({ fetch, search = `?__token=t&__site=${encodeURIComponent(SITE)}&__game=07-fortune-rabbit-ka` } = {}) {
  // The bridge dispatches `new Event(type)` on the request object; like a browser
  // XHR, the stub answers by calling the `on<type>` handler property.
  class NativeXHR {
    open() {} send() {} abort() {} setRequestHeader() {}
    getResponseHeader() { return null; } getAllResponseHeaders() { return ''; }
    addEventListener(type, fn) { const k = 'on' + type; if (typeof this[k] !== 'function') this[k] = fn; }
    removeEventListener() {}
    dispatchEvent(ev) { const fn = this['on' + (ev && ev.type)]; if (typeof fn === 'function') fn(ev); return true; }
  }
  class CloseEvent extends Event { constructor(type, init = {}) { super(type); Object.assign(this, init); } }
  const logs = [];
  const consoleStub = { log: (...a) => logs.push(['log', a.join(' ')]), warn: (...a) => logs.push(['warn', a.join(' ')]), error: (...a) => logs.push(['error', a.join(' ')]) };
  const sandbox = {
    console: consoleStub, setTimeout, clearTimeout, URL, URLSearchParams, Event, EventTarget, DOMException, CloseEvent,
    location: { search, href: `${SITE}/play/index.html${search}`, origin: SITE, protocol: 'http:', host: 'site.test', hostname: 'site.test', port: '', pathname: '/play/index.html', hash: '' },
    fetch: fetch ?? (async () => ({ ok: false, status: 404, json: async () => ({}) })),
    XMLHttpRequest: NativeXHR, WebSocket: class {},
  };
  sandbox.window = sandbox; sandbox.self = sandbox; sandbox.globalThis = sandbox;
  const ctx = vm.createContext(sandbox);
  vm.runInContext(read('rabbit-mock-data.js'), ctx, { filename: 'rabbit-mock-data.js' });
  vm.runInContext(read('rabbit-bridge.js'), ctx, { filename: 'rabbit-bridge.js' });
  const xhr = (path, body) => new Promise((resolve, reject) => {
    const x = new sandbox.XMLHttpRequest();
    x.open('POST', path);
    x.onload = () => { try { resolve(JSON.parse(x.responseText)); } catch (e) { reject(e); } };
    x.onerror = () => reject(new Error('XHR error ' + path));
    x.send(JSON.stringify(body ?? {}));
  });
  const boot = async () => {
    const start = await xhr('/kaga/rmp/startGame');
    assert.equal(start.e, false);
    await xhr('/kaga/command/preconfig');
    await xhr('/kaga/command/selectGame');
    return start;
  };
  return { sandbox, xhr, boot, logs, snapshot: () => sandbox.__rabbitLocal.snapshot() };
}

const mask = cells => cells.reduce((m, c) => m | (1 << c), 0);
// Arrays that come out of the bridge live in another realm: compare their JSON form.
const same = (actual, expected, message) => assert.equal(JSON.stringify(actual), JSON.stringify(expected), message);
const sum = list => list.reduce((a, b) => a + b, 0);

/** One reply (paid spin or free-spin step k of the round) against the server round. */
function checkReply(rep, result, k, serverCents) {
  const md = rep.md, step = result.rounds[k].steps[0];
  const awarded = result.fs ? result.fs.awarded : 0, free = k > 0, inFeature = free || awarded > 0;
  assert.equal(rep.e, false, rep.es);
  same(rep.cps, [1, 2, 3, 5, 10, 15, 20, 25, 30, 50, 75, 100, 150, 250, 500]);
  // The drawn field is the server's; a coin (33) is drawn by the client with a face.
  assert.equal(md.st.length, 18);
  md.st.forEach((v, i) => {
    if (step.grid[i] === 33) assert.ok(Number.isInteger(v) && v >= 14 && v <= 31, `cell ${i} is a coin face`);
    else assert.equal(v, step.grid[i], `cell ${i}`);
  });
  // `as` carries the board after the wild reels opened: it is sent whenever a reel
  // holds a wild (a reel that is already all wild does not change), and never otherwise.
  const changed = step.display.some((v, i) => v !== step.grid[i]);
  assert.equal(step.nudge, rabbitNudgeMask(step.grid));
  same(step.display, rabbitWays(step.grid).postNudge);
  if (changed) assert.notEqual(step.nudge, 0);
  if (step.nudge) {
    assert.equal(md.as.length, 1);
    md.as[0].st.forEach((v, i) => {
      if (step.display[i] === 33) assert.equal(v, md.st[i], `coin face is stable in cell ${i}`);
      else assert.equal(v, step.display[i], `nudged cell ${i}`);
    });
  } else assert.equal(md.as, undefined);
  // Ways: amount, multiplier and highlighted cells of every winning symbol.
  const lines = step.wins.filter(w => !w.scatter), scatters = step.wins.filter(w => w.scatter);
  if (lines.length) {
    same(md.swi, lines.map(w => w.winCents));
    same(md.snm, lines.map(() => step.multiplier));
    same(md.ssm, lines.map(w => mask(w.cells)));
  } else {
    same(md.swi, [0, 0, 0, 0, 0]);
    same(md.snm, [0, 0, 0, 0, 0]);
    same(md.ssm, [0, 0, 0, 0, 0]);
  }
  // Scatters: their cells go out whenever the board has any, the amount only when they pay,
  // and the multiplier only while there are scatters.
  const scatterCells = step.grid.flatMap((v, i) => (v === 12 ? [i] : []));
  assert.equal(md.swm, mask(scatterCells));
  assert.equal(md.sw, scatters.length ? scatters[0].winCents : 0);
  assert.equal(md.swu, scatterCells.length ? step.multiplier : 0);
  assert.equal(md.tw, step.winCents);
  assert.equal(sum(md.swi) + md.sw, md.tw, 'the wins shown add up to the win of the step');
  // Feature bookkeeping: sm[1] multiplier, sm[3] nudged reels, sm[4]/acb feature, fsr countdown.
  assert.equal(md.sm.length, 43);
  assert.equal(md.sm[1], step.multiplier);
  assert.equal(md.sm[3], step.nudge);
  assert.equal(md.sm[4], inFeature ? 1 : 0);
  assert.equal(md.sm[5], 0);
  assert.equal(md.sm[6], 0);
  assert.equal(md.acb, inFeature ? 1 : 0);
  assert.equal(md.fs, free);
  assert.equal(md.fsw, free ? 0 : awarded);
  assert.equal(md.fsr, free ? awarded - k : awarded);
  assert.equal(md.tfw, sum(result.rounds.slice(1, k + 1).map(r => r.steps[0].winCents)));
  assert.equal(md.twg, WAGER);
  assert.equal(md.cps, SPIN.cps);
  assert.equal(md.sel, SPIN.sel);
  assert.equal(md.dn, 0.01);
  // Balance: the server has paid the whole round, the screen has not shown it all yet.
  const shown = sum(result.rounds.slice(1, k + 1).map(r => r.steps[0].winCents));
  assert.equal(rep.cr, serverCents - (result.featureWinCents - shown));
  assert.equal(rep.pcr, rep.cr - md.tw);
  assert.equal(md.obb, rep.cr);
  assert.equal(md.pbb, rep.cr - md.tw - (free ? 0 : WAGER));
}

test('Fortune Rabbit bridge: every reply is the server\'s own grid, ways and amounts', async () => {
  const server = siteServer({ seeds: { 2: FS10, 5: FS20 } });
  const env = bridgeEnv({ fetch: server.fetch });
  try {
    const start = await env.boot();
    assert.equal(start.bl, 1000000, 'the start reply carries the server balance in cents');
    assert.equal(env.sandbox.__rabbitLocal.selectFeature('free'), false, 'a recorded scene cannot be forced in synced mode');
    const seen = { rounds: 0, freeSpins: 0, awards: new Set(), nudges: 0, coins: 0, scatterWins: 0, multiWins: 0, zeroWins: 0 };
    for (let i = 0; i < 300; i++) {
      const before = server.paths('/api/sync/spin').length;
      const stepsBefore = server.paths('/api/sync/rabbit/step').length;
      const finishBefore = server.paths('/api/sync/rabbit/finish').length;
      const settleBefore = server.paths('/api/sync/settle').length;
      const rep = await env.xhr('/kaga/command/spin', SPIN);
      assert.equal(server.paths('/api/sync/spin').length, before + 1, 'a paid spin asks the server exactly once');
      const result = server.lastResult(), awarded = result.fs ? result.fs.awarded : 0;
      assert.equal(result.betCents, WAGER);
      assert.equal(rep.md.tw, result.rounds[0].steps[0].winCents);
      let total = rep.md.tw;
      const serverCents = Math.round(server.balance() * 100);
      checkReply(rep, result, 0, serverCents);
      if (awarded) assert.equal(env.snapshot().feature.name, 'free'); else assert.equal(env.snapshot().feature, null);
      for (let k = 1; k <= awarded; k++) {
        const step = await env.xhr('/kaga/command/spin', SPIN);
        assert.equal(server.paths('/api/sync/spin').length, before + 1, 'a free spin is not a new paid round');
        assert.equal(step.md.tw, result.rounds[k].steps[0].winCents);
        total += step.md.tw;
        checkReply(step, result, k, serverCents);
        assert.equal(env.snapshot().feature !== null, k < awarded);
      }
      // The round is closed on the server in order, and reconciled once with its total.
      const steps = server.paths('/api/sync/rabbit/step').slice(stepsBefore).map(r => r.body.step);
      same(steps, Array.from({ length: awarded }, (_, n) => n + 1));
      assert.equal(server.paths('/api/sync/rabbit/finish').length - finishBefore, awarded ? 1 : 0);
      const settles = server.paths('/api/sync/settle').slice(settleBefore);
      if (result.totalWinCents > 0) {
        assert.equal(settles.length, 1);
        assert.equal(settles[0].body.win, result.totalWin);
      } else assert.equal(settles.length, 0);
      assert.equal(total, result.totalWinCents, 'what the client shows is what the round pays');
      assert.equal(server.spinCount(), i + 1);
      seen.rounds++; seen.freeSpins += awarded; if (awarded) seen.awards.add(awarded);
      const base = result.rounds[0].steps[0];
      if (base.nudge) seen.nudges++;
      seen.coins += base.grid.filter(v => v === 33).length;
      if (base.wins.some(w => w.scatter)) seen.scatterWins++;
      if (base.wins.filter(w => !w.scatter).length > 1) seen.multiWins++;
      if (!base.winCents) seen.zeroWins++;
    }
    same([...seen.awards].sort(), [10, 20], 'both free-spin awards were played out');
    assert.equal(seen.rounds, 300);
    assert.equal(seen.freeSpins, 30);
    assert.ok(seen.nudges > 20 && seen.coins > 300 && seen.scatterWins >= 2 && seen.multiWins > 0 && seen.zeroWins > 100, JSON.stringify({ ...seen, awards: [...seen.awards] }));
    assert.equal(env.logs.filter(l => l[0] !== 'log').length, 0, 'no bridge warnings: ' + JSON.stringify(env.logs.slice(0, 3)));
  } finally { server.close(); }
});

test('Fortune Rabbit bridge: a failed server spin is an error, never a recorded scene', async () => {
  const server = siteServer();
  server.failSpin = true;
  const env = bridgeEnv({ fetch: server.fetch });
  try {
    await env.boot();
    const rep = await env.xhr('/kaga/command/spin', SPIN);
    assert.equal(rep.e, true);
    assert.equal(rep.md, undefined, 'no field is shown when the server did not answer');
    assert.equal(server.balance(), 10000);
    assert.equal(server.spinCount(), 0);
    assert.equal(env.snapshot().round, 0);
    // The next spin works once the server answers again.
    server.failSpin = false;
    const next = await env.xhr('/kaga/command/spin', SPIN);
    assert.equal(next.e, false);
    checkReply(next, server.lastResult(), 0, Math.round(server.balance() * 100));
  } finally { server.close(); }
});

test('Fortune Rabbit bridge: a round whose amounts do not add up is refused', async () => {
  for (const tamper of [
    r => { r.rounds[0].steps[0].winCents += 1; },
    r => { r.totalWinCents += 1; },
    r => { r.rounds[0].steps[0].wins.length = 0; },
    r => { r.rounds[0].steps[0].grid[3] = 77; },
    r => { r.betCents += 30; },
  ]) {
    const server = siteServer({ tamper });
    const env = bridgeEnv({ fetch: server.fetch });
    try {
      await env.boot();
      const rep = await env.xhr('/kaga/command/spin', SPIN);
      assert.equal(rep.e, true, 'the tampered round must not reach the client');
      assert.equal(rep.md, undefined);
      assert.equal(server.paths('/api/sync/settle').length, 0);
      assert.equal(env.snapshot().round, 0);
    } finally { server.close(); }
  }
});

test('Fortune Rabbit bridge: an unfinished free-spin round is finished before the next paid spin', async () => {
  // Round 0 awards free spins. Only the trigger is shown, then the page reloads:
  // the server cycle is walked to its end and the next paid spin is accepted.
  const server = siteServer({ seeds: { 0: FS10 } });
  const first = bridgeEnv({ fetch: server.fetch });
  try {
    await first.boot();
    const trigger = await first.xhr('/kaga/command/spin', SPIN);
    assert.equal(trigger.md.fsw, 10);
    assert.equal(server.paths('/api/sync/rabbit/finish').length, 0);
    const reloaded = bridgeEnv({ fetch: server.fetch });
    const start = await reloaded.boot();
    assert.equal(server.paths('/api/sync/rabbit/step').map(r => r.body.step).join(','), '1,2,3,4,5,6,7,8,9,10');
    assert.equal(server.paths('/api/sync/rabbit/finish').length, 1);
    assert.equal(start.bl, Math.round(server.balance() * 100), 'the balance already holds the whole round');
    const next = await reloaded.xhr('/kaga/command/spin', SPIN);
    assert.equal(next.e, false);
    assert.equal(server.spinCount(), 2);
    checkReply(next, server.lastResult(), 0, Math.round(server.balance() * 100));
  } finally { server.close(); }
});

test('Fortune Rabbit bridge without a site token replays the recorded fixtures', async () => {
  const env = bridgeEnv({ search: '?__game=07-fortune-rabbit-ka' });
  const fixtures = env.sandbox.__KA_RABBIT_FIXTURES;
  await env.boot();
  const grids = new Set(fixtures.spins.map(s => JSON.stringify(s.md.st)));
  // No server: the scene is a recorded one, scaled from twg=60 to the stake. A scene
  // can also start by itself (1 in 120); it is then played out from the same recording.
  for (let i = 0; i < 40; i++) {
    const rep = await env.xhr('/kaga/command/spin', SPIN);
    assert.equal(rep.e, false);
    assert.equal(rep.md.twg, WAGER);
    assert.equal(rep.cr - rep.pcr, rep.md.tw);
    const kind = env.snapshot().lastKind;
    if (kind === 'base') { assert.ok(grids.has(JSON.stringify(rep.md.st)), 'a recorded field'); continue; }
    assert.match(kind, /^(coin|free)-trigger$/);
    const name = kind.slice(0, -'-trigger'.length);
    same(rep.md.st, fixtures.features[name][0].md.st);
    let steps = 0;
    while (env.snapshot().feature) {
      const step = await env.xhr('/kaga/command/spin', SPIN);
      same(step.md.st, fixtures.features[name][steps + 1].md.st);
      steps++;
    }
    assert.equal(steps, fixtures.features[name].length - 1);
  }
  assert.equal(env.snapshot().balance, 1000000 - 40 * WAGER + env.snapshot().totalWin);
  // The manual lab scene still works: recorded free spins, trigger plus ten steps.
  assert.equal(env.sandbox.__rabbitLocal.selectFeature('free'), true);
  const trigger = await env.xhr('/kaga/command/spin', SPIN);
  same(trigger.md.st, fixtures.features.free[0].md.st);
  assert.equal(trigger.md.fsw, 10);
  let steps = 0;
  while (env.snapshot().feature) {
    const rep = await env.xhr('/kaga/command/spin', SPIN);
    same(rep.md.st, fixtures.features.free[steps + 1].md.st);
    assert.equal(rep.md.fsr, 9 - steps);
    steps++;
  }
  assert.equal(steps, 10);
});
