import { normRounds } from '../lib/protocol21.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { OX, OX_COINS, oxDraw, oxSpin, oxStake } from '../lib/ox21.js';
import { OX_EXPECTED_RTP, OX_BASE_EXPECTATION, OX_FEATURE_EXPECTATION, OX_TRIGGER_NON_WIN_PROB, OX_PROFILE, OX_RESPIN_OUTER, OX_RESPIN_MID } from '../lib/ox-model21.js';
import { oxSchema, oxPaid, oxResume, oxProgress, oxCollect, oxLast } from '../lib/ox-wallet21.js';
import { evaluateOxLines, calculateOxSettlement, canFastMatch, oxGwt } from '../lib/ox-rules21.js';
import { fairRng, mulberry32 } from '../lib/engines.js';
import { engine21Spin } from '../lib/engine21.js';
import { bonus21Options } from '../lib/bonus21.js';

const stake = { coin: 0.3, level: 2, bet: 6 };

function wallet(file = ':memory:') {
  const db = new DatabaseSync(file);
  db.exec(`
    CREATE TABLE IF NOT EXISTS sim_accounts(user_id INTEGER PRIMARY KEY, tokens REAL, nonce INTEGER);
    CREATE TABLE IF NOT EXISTS sim_spins(id INTEGER PRIMARY KEY, user_id INTEGER, game_id TEXT, bet REAL, win REAL, nonce INTEGER, feature INTEGER, model_grade TEXT, result_json TEXT, created_at INTEGER);
    CREATE TABLE IF NOT EXISTS games(id TEXT PRIMARY KEY, plays INTEGER);
    INSERT OR IGNORE INTO sim_accounts VALUES(1, 10000, 0), (2, 10000, 0);
  `);
  oxSchema(db);
  return db;
}

function seedFor(accept) {
  for (let i = 0; i < 50000; i++) {
    const s = 'ox-test-' + i;
    const r = oxDraw(fairRng(s, 'ox-v1', 0), stake);
    if (accept(r)) return s;
  }
  throw Error('Missing Ox test seed');
}

test('Ox closed-form 96.75% model, positive x2000 all-WILD path, no payout scaling, rejects bad RNG', () => {
  assert.ok(Math.abs(OX_EXPECTED_RTP - 0.9675) < 1e-12);
  assert.equal(OX_PROFILE.maxWinX, 2000);
  assert.equal(OX_FEATURE_EXPECTATION.maxBetX, 2000);
  assert.ok(OX_TRIGGER_NON_WIN_PROB > 0 && OX_TRIGGER_NON_WIN_PROB < 0.02);
  assert.ok(OX_BASE_EXPECTATION.baseRtp > 0.65 && OX_BASE_EXPECTATION.baseRtp < 0.80);
  assert.ok(OX_FEATURE_EXPECTATION.meanBetX > 30);

  // Compute exact RNG CDF position of [0,0,0] in OX_RESPIN_OUTER and [0,0,0,0] in OX_RESPIN_MID
  const cdfAt = (list, pred) => {
    const total = list.reduce((s, x) => s + x.weight, 0);
    let acc = 0;
    for (const x of list) {
      if (pred(x.cells)) return (acc + x.weight * 0.5) / total;
      acc += x.weight;
    }
    throw Error('Missing all-WILD window');
  };
  const uOuterWild = cdfAt(OX_RESPIN_OUTER, c => c.every(v => v === 0));
  const uMidWild = cdfAt(OX_RESPIN_MID, c => c.every(v => v === 0));
  // oxDraw non-winning trigger path calls: pickOuter, pickMid, pickR3!=outer, triggerCheck (<prob), triggerOuter, triggerMid, respinOuter, respinMid
  const draws = [0.5, 0.5, 0.5, 0.0001, 0.5, 0.5, uOuterWild, uMidWild];
  let idx = 0;
  const r = oxDraw(() => (idx < draws.length ? draws[idx++] : 0.5), stake);
  assert.equal(r.configuredRtpPct, 96.75);
  assert.equal(r.approximate, true);
  assert.equal(r.modelGrade, 'approx');
  assert.equal(r.feature, 'respin');
  assert.equal(r.totalWin, stake.bet * 2000);
  assert.deepEqual(r.nativeReplies.at(-1).fields[53], [0, 0, 0, 99, 0, 0, 0, 0, 0, 0, 0, 99]);

  for (const x of [-0.1, 1, NaN, Infinity, '0.1']) {
    assert.throws(() => oxDraw(() => x, stake));
  }
});

test('Ox 20,000 generated cycles independently verified: 10 lines, x10 all-match, R1===R3 feature, fs, f71 gwt, wc counter', () => {
  let feature = 0, normalWin = 0, x10 = 0, multiLine = 0, maxSteps = 0;
  for (let seed = 0; seed < 20000; seed++) {
    const r = oxDraw(mulberry32(seed), stake);
    const frames = r.nativeReplies;
    let sum = 0, wc = 0;

    for (const [fidx, { fields: f }] of frames.entries()) {
      const rl = f[53];
      assert.equal(rl.length, 12);
      assert.equal(rl[3], 99);
      assert.equal(rl[11], 99);

      const ev = evaluateOxLines(rl, stake.coin, stake.level);
      const sett = calculateOxSettlement({ rl, coin: stake.coin, level: stake.level, from: f[3], to: f[4] });
      assert.equal(f[17] || 0, sett.totalWin);
      assert.equal(f[6] || 0, sett.totalWin);
      assert.equal(f[54] || 0, sett.totalWin);
      assert.equal(f[71], oxGwt(sett.totalWinCents, sett.betCents));
      assert.deepEqual(f[101] || [], ev.wins.map(w => ({ line: w.line, positions: w.positions })));
      assert.deepEqual(f[102] || [], ev.wins.map(w => ({ line: w.line, win: w.win })));
      assert.equal(Boolean(f[107]), sett.multiplierEligible && sett.totalWin > 0);

      // R1 === R3 during entire feature cycle
      if (f[3] === 4 || f[4] === 4) {
        assert.deepEqual(rl.slice(0, 3), rl.slice(8, 11));
        assert.equal(Boolean(f[105]), canFastMatch(rl.slice(0, 3)));
      } else {
        assert.equal(Boolean(f[105]), canFastMatch(rl.slice(0, 3).concat(rl.slice(4, 8))));
      }

      if (fidx === 0) {
        assert.equal(f[15], stake.bet);
        assert.equal(f[108], 1);
      } else {
        assert.equal(f[15] || 0, 0);
        assert.equal(f[16], stake.bet);
        assert.equal(f[56][4], fidx);
        assert.equal(f[106], fidx + 1);
      }

      if (f[4] === 4) {
        assert.equal(sett.totalWin, 0);
        assert.equal(f[103], 1);
        assert.deepEqual(f[21], [2, 11]);
      } else if (sett.multiplierEligible) {
        x10++;
        assert.deepEqual(f[21], [3, 11]);
      } else {
        assert.deepEqual(f[21], [1, 11]);
      }

      // Check wild counter invariant: reset to 0 on x10 win, otherwise accumulate visible wilds
      const wilds = [0, 1, 2, 4, 5, 6, 7, 8, 9, 10].reduce((n, p) => n + (rl[p] === 0 ? 1 : 0), 0);
      wc = sett.multiplierEligible ? 0 : wc + wilds;
      assert.equal(f[109] || 0, wc);

      if (ev.wins.length > 1) multiLine++;
      if (fidx === 0 && f[4] === 1 && sett.totalWin > 0) normalWin++;
      sum += sett.totalWin;
    }

    assert.equal(Math.round(sum * 100), Math.round(r.totalWin * 100));
    assert.ok(r.totalWin <= stake.bet * 2000);
    assert.equal(frames.at(-1).fields[4], 1);
    if (r.feature === 'respin') {
      feature++;
      maxSteps = Math.max(maxSteps, frames.length);
      assert.ok(frames.length >= 2 && frames.length <= 25);
    }
    assert.equal(oxDraw(mulberry32(seed), stake, { light: true }).totalWin, r.totalWin);
  }
  assert.ok(feature > 60 && normalWin > 1000 && x10 > 20 && multiLine > 500 && maxSteps >= 3);
});

test('Ox 40 native coin/level stakes, engine/bonus wiring, no buy/ante, strict numeric checks', () => {
  let count = 0;
  for (const coin of OX_COINS) {
    for (let level = 1; level <= 10; level++) {
      const s = { coin, level, bet: Math.round(coin * level * 1000) / 100 };
      assert.deepEqual(oxStake(s), s);
      const r = oxDraw(mulberry32(42), s);
      assert.equal(r.totalWin, Math.round(r.totalWin * 100) / 100);
      assert.deepEqual(engine21Spin(OX, mulberry32(42), s.bet, { stake: s }), r);
      assert.equal(bonus21Options(OX, s.bet, false).stake, s.bet);
      count++;
    }
  }
  assert.equal(count, 40);

  for (const bad of [
    { coin: '.3' }, { level: '2' }, { bet: '6' }, { level: 0 }, { level: 11 },
    { coin: 0.2 }, { bet: 5 }, { buy: true }, { purchase: 1 }, { ante: true },
    { forceFs: true }, { fs: true }, { gamble: true }, { profile: 0 },
    { scenario: 'win' }, { win: 10 }, { grid: [] }, { stops: [] }, { ind: 0 }
  ]) {
    assert.throws(() => oxStake({ ...stake, ...bad }));
  }
  assert.throws(() => bonus21Options(OX, 6, true));
  assert.throws(() => bonus21Options(OX, 6, false, 0, true));
  assert.throws(() => oxSpin(mulberry32(1), 0.11));
  assert.throws(() => oxSpin(mulberry32(1), 6, { stake: { ...stake, bet: 12 } }));
});

test('Ox wallet exactly-once across retries, ownership, pending resume, ordered steps, collect, and no client credit', () => {
  const db = wallet();
  try {
    const seed = seedFor(r => r.nativeReplies.length >= 3);
    const body = { ...stake, requestId: 'ox-one-paid-cycle' };
    const r = oxPaid(db, 1, body, () => seed);
    assert.ok(r.pending);
    assert.equal(r.result.nativeReplies[0].fields[14], 9994);
    assert.equal(r.result.nativeReplies.at(-1).fields[14], r.balance);
    assert.equal(r.balance, Math.round((10000 - 6 + r.win) * 100) / 100);

    // Idempotent retry must NOT redraw
    assert.deepEqual(oxPaid(db, 1, body, () => { throw Error('redraw'); }), r);
    assert.equal(oxResume(db, 1).id, r.id);

    // Conflicting stake on same requestId, pending spin block, premature collect, out-of-order step, wrong user, client win injection
    assert.throws(() => oxPaid(db, 1, { ...body, coin: 0.1, bet: 2 }, () => seed), { status: 409 });
    assert.throws(() => oxPaid(db, 1, { ...body, requestId: 'ox-next-pending' }, () => seed), { status: 409 });
    assert.throws(() => oxCollect(db, 1, { id: r.id }), { status: 409 });
    assert.throws(() => oxProgress(db, 1, { id: r.id, step: 2 }), { status: 409 });
    assert.throws(() => oxProgress(db, 2, { id: r.id, step: 1 }), { status: 404 });
    assert.throws(() => oxProgress(db, 1, { id: r.id, step: 1, win: 999 }), { status: 400 });

    for (let step = 1; step < r.result.nativeReplies.length; step++) {
      for (let repeat = 0; repeat < 2; repeat++) {
        assert.equal(oxProgress(db, 1, { id: r.id, step }).balance, r.balance);
      }
    }
    assert.equal(oxResume(db, 1), null);
    assert.equal(oxCollect(db, 1, { id: r.id }).balance, r.balance);
    assert.equal(oxCollect(db, 1, { id: r.id }).balance, r.balance);
    assert.throws(() => oxCollect(db, 1, { id: r.id, win: 999 }), { status: 400 });
    assert.deepEqual(oxLast(db, 1), r.result);
    assert.equal(db.prepare('SELECT nonce FROM sim_accounts WHERE user_id=1').get().nonce, 1);
  } finally {
    db.close();
  }
});

test('Ox wallet transaction rollback and insufficient tokens never redraw/credit; pending cycle survives DB reopen', () => {
  const dir = fs.mkdtempSync('/tmp/ox-wallet-');
  const file = dir + '/test.db';
  let db = wallet(file);
  try {
    db.exec("CREATE TRIGGER ox_abort BEFORE INSERT ON ox_cycles BEGIN SELECT RAISE(ABORT, 'test failure'); END;");
    const body = { ...stake, requestId: 'ox-rollback-key' };
    const seed = seedFor(r => r.feature === 'respin');
    assert.throws(() => oxPaid(db, 1, body, () => seed), /test failure/);
    assert.equal(db.prepare('SELECT tokens FROM sim_accounts WHERE user_id=1').get().tokens, 10000);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM sim_spins').get().n, 0);

    db.exec('DROP TRIGGER ox_abort');
    const r = oxPaid(db, 1, body, () => seed);
    db.close();
    db = wallet(file);
    assert.deepEqual(oxResume(db, 1), r);
    assert.equal(oxPaid(db, 1, body, () => { throw Error('redraw'); }).id, r.id);

    db.exec('UPDATE sim_accounts SET tokens=0 WHERE user_id=2');
    assert.throws(() => oxPaid(db, 2, body, () => { throw Error('should not draw'); }), { status: 409 });
    assert.equal(db.prepare('SELECT tokens FROM sim_accounts WHERE user_id=2').get().tokens, 0);
  } finally {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// Binary protobuf/shuffle helpers matching Fortune Ox game 98 (sum = 17)
const vint = value => {
  let n = BigInt.asUintN(64, BigInt(value));
  const a = [];
  while (n >= 128n) { a.push(Number(n & 127n) | 128); n >>= 7n; }
  return [...a, Number(n)];
};
const cat = chunks => Uint8Array.from(chunks.flatMap(c => Array.from(c)));
const pack = fields => cat(fields.map(({ n, t, v }) => [...vint(n * 8 + t), ...(t === 0 ? vint(v) : t === 2 ? [...vint(v.length), ...v] : v)]));
function oxPrng(seed) {
  let a = BigInt(seed), b = a + 1n;
  return max => {
    let x = a, y = b; a = y;
    x ^= x << 23n; x ^= x >> 17n; x ^= y; x ^= y >> 26n; b = x;
    return Number((y + x) % BigInt(max));
  };
}
function shuffle17(input, key = 17) {
  const a = Array.from(input), r = oxPrng(key + 17);
  for (let i = a.length - 1; i > 0; i--) { const j = r(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  a.splice(17 % a.length, 0, key);
  return Uint8Array.from(a);
}
function parseWire(b) {
  let i = 0;
  const out = [];
  const read = () => {
    let n = 0n, s = 0n;
    while (i < b.length) {
      const x = b[i++]; n |= BigInt(x & 127) << s;
      if (x < 128) return n; s += 7n;
    }
    throw Error('Truncated varint');
  };
  while (i < b.length) {
    const tag = Number(read()), n = tag >> 3, t = tag & 7;
    let v;
    if (t === 0) v = read();
    else if (t === 1) { v = new DataView(b.buffer, b.byteOffset + i, 8).getFloat64(0, true); i += 8; }
    else if (t === 2) { const len = Number(read()); v = b.slice(i, i + len); i += len; }
    else throw Error('Bad wire type');
    out.push({ n, t, v });
  }
  return out;
}
function decode17(input, key = 17) {
  const a = Array.from(input);
  a.splice(17 % (a.length - 1), 1);
  const r = oxPrng(key + 17), order = new Array(a.length - 1);
  for (let i = a.length - 1; i > 0; i--) order[i - 1] = r(i + 1);
  for (let i = 1; i < a.length; i++) { const j = order[i - 1]; [a[i], a[j]] = [a[j], a[i]]; }
  return parseWire(Uint8Array.from(a));
}

function harness(fetcher, stored = {}) {
  class XHR extends EventTarget { open() {} send() {} abort() {} getResponseHeader() {} getAllResponseHeaders() {} }
  class Script {}
  const sandbox = {
    URL, URLSearchParams, Event, ProgressEvent: class extends Event {}, EventTarget,
    ArrayBuffer, Uint8Array, DataView, TextEncoder, TextDecoder,
    HTMLScriptElement: Script, XMLHttpRequest: XHR,
    crypto: { randomUUID: () => 'ox-stable-native-id', subtle: globalThis.crypto.subtle },
    location: { search: '?__token=test', href: 'https://test.invalid/98/', origin: 'https://test.invalid', host: 'test.invalid' },
    sessionStorage: { getItem: k => stored[k], setItem: (k, v) => { stored[k] = v; }, removeItem: k => { delete stored[k]; } },
    setTimeout, console: { error() {} },
    atob: v => Buffer.from(v, 'base64').toString('binary'),
    document: { getElementById() {}, createElement: () => ({}), body: { append() {}, appendChild() {} } },
    fetch: async (u, o) => {
      const path = String(u);
      if (path.startsWith('/offline/')) return Response.json(JSON.parse(fs.readFileSync('games/14-fortune-ox' + path)));
      return fetcher(path, o);
    },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync('games/14-fortune-ox/offline/bridge.js', 'utf8'), sandbox);
  const sendXhr = (path, body, responseType = 'arraybuffer') => {
    const x = new XHR();
    x.responseType = responseType;
    return new Promise((resolve, reject) => {
      x.addEventListener('load', () => resolve(responseType === 'arraybuffer' ? new Uint8Array(x.response) : x.response));
      x.addEventListener('error', () => reject(Error('native failure')));
      x.open('POST', path);
      x.send(body);
    });
  };
  return {
    sandbox,
    stored,
    request: async (path, sid = 'ox-native-first') => {
      const b = new Uint8Array(8);
      new DataView(b.buffer).setFloat64(0, 0.3, true);
      const req = shuffle17(pack([
        { n: 3, t: 0, v: 1 },
        { n: 5, t: 2, v: new TextEncoder().encode(sid) },
        { n: 21, t: 1, v: b },
        { n: 22, t: 0, v: 2 },
      ]));
      return sendXhr('/game-api/fortune-ox/v4/' + path, req, 'arraybuffer');
    },
    jsonRequest: (path) => sendXhr(path, '{}', 'json'),
  };
}

const saved = r => ({ id: 19, balance: Math.round((9994 + r.totalWin) * 100) / 100, win: r.totalWin, progress: 0, pending: r.nativeReplies.length > 1, result: r });

test('Ox actual binary adapter: verifySession HMAC-98, GameRule 96.75, lost paid response retry & respin steps', async () => {
  const r = oxDraw(fairRng(seedFor(x => x.nativeReplies.length >= 3), 'ox-v1', 0), stake);
  const o = saved(r), paid = [], steps = [];
  let attempt = 0;
  const h = harness(async (u, opts) => {
    if (u.includes('/start?')) return Response.json({ balance: 10000 });
    if (u.endsWith('/spin')) { paid.push(JSON.parse(opts.body)); if (!attempt++) throw Error('response lost'); return Response.json(o); }
    if (u.endsWith('/step')) { steps.push(JSON.parse(opts.body).step); return Response.json(o); }
    throw Error('Unexpected ' + u);
  });

  // Check verifySession host+98+token HMAC & GameRule/Get RTP 96.75
  const ver = await h.jsonRequest('/web-api/auth/session/v2/verifySession');
  const mockJson = JSON.parse(fs.readFileSync('games/14-fortune-ox/offline/mock-data.json', 'utf8'));
  const expectedHmac = crypto.createHmac('sha256', Buffer.from(mockJson.clientHmacKey, 'base64'))
    .update('test.invalid98offline-laboffline-lab').digest('hex').slice(0, 16);
  assert.equal(ver.dt.ioph, expectedHmac);
  const rule = await h.jsonRequest('/web-api/game-proxy/v2/GameRule/Get');
  assert.equal(rule.dt.rtp.Default.min, 96.75);

  const [a, b] = await Promise.all([h.request('Spin'), h.request('Spin')]);
  assert.deepEqual(a, b);
  assert.equal(paid.length, 2);
  assert.deepEqual(paid[0], paid[1]);

  for (let i = 1; i < r.nativeReplies.length; i++) {
    const bytes = await h.request('Spin', 'ox-step-' + i);
    const fields = decode17(bytes);
    const count = fields.find(f => f.n === 56);
    assert.equal(count.t, 2);
    assert.deepEqual(parseWire(count.v), [{ n: 1, t: 0, v: 4n }, { n: 2, t: 0, v: BigInt(i) }]);
    assert.equal(fields.find(f => f.n === 3).v, 4n);
    assert.equal(Number(fields.find(f => f.n === 106).v), i + 1);
  }
  const st = h.sandbox.__fortuneOxVisualLab.getState();
  assert.equal(st.spins, 1);
  assert.equal(st.pending, false);
  assert.deepEqual([...st.failures], []);
  assert.deepEqual(steps, Array.from({ length: r.nativeReplies.length - 1 }, (_, i) => i + 1));
  assert.equal(Object.keys(h.stored).length, 0);
});

test('Ox adapter reload replays pending cycle without new debit; lost intent recovered once; bridge fails closed', async () => {
  const r = oxDraw(fairRng(seedFor(x => x.feature === 'respin'), 'ox-v1', 0), stake);
  const o = saved(r);
  let paid = 0;
  const h = harness(async u => {
    if (u.includes('/start?')) return Response.json({ balance: o.balance, resume: { ...o, progress: 0 } });
    if (u.endsWith('/spin')) { paid++; throw Error('new debit'); }
    return Response.json(o);
  });
  await h.request('GameInfo/Get');
  for (let i = 1; i < r.nativeReplies.length; i++) await h.request('Spin', 'resume-ox-' + i);
  assert.equal(paid, 0);
  assert.equal(h.sandbox.__fortuneOxVisualLab.getState().pending, false);

  const normal = saved(oxDraw(mulberry32(1), stake));
  const intent = { ...stake, game: OX, requestId: 'ox-old-lost-request' };
  const store = { 'ox.intent.v1.test': JSON.stringify(intent) };
  const k = harness(async (u, opts) => {
    if (u.includes('/start?')) return Response.json({ balance: normal.balance });
    assert.deepEqual(JSON.parse(opts.body), intent);
    paid++;
    return Response.json(normal);
  }, store);
  await k.request('GameInfo/Get');
  assert.equal(paid, 1);
  assert.equal(Object.keys(store).length, 0);

  const calls = [];
  const f = harness(async u => {
    calls.push(u);
    if (u.includes('/start?')) return Response.json({ balance: 10000 });
    return Response.json({ message: 'Insufficient tokens' }, { status: 409 });
  });
  await assert.rejects(f.request('Spin'));
  assert.equal(f.sandbox.__fortuneOxVisualLab.getState().spins, 0);
  assert.equal(Object.keys(f.stored).length, 1);
  assert.equal(calls.filter(u => u.endsWith('/spin')).length, 1);
  assert.doesNotMatch(
    fs.readFileSync('games/14-fortune-ox/offline/bridge.js', 'utf8'),
    /Math\.random|AURUM_MULT|data\.wins|data\.losses|api\/sync\/(?:topup|settle)/
  );
});

test('Ox normalized protocol preserves feature state, deferred lines, exact wins and x10 multiplier', () => {
  for (let seed = 0; seed < 500; seed++) {
    const r = oxDraw(mulberry32(seed), stake);
    const rounds = normRounds(r);
    assert.equal(rounds.reduce((s, f) => s + Math.round(f.win * 100), 0), Math.round(r.totalWin * 100));
    for (const f of rounds) {
      assert.ok(f.ox);
      assert.equal(f.wins.reduce((s, w) => s + Math.round(w.pay * 100), 0), Math.round(f.win * 100));
      if (f.ox.pending) {
        assert.equal(f.win, 0);
        assert.equal(f.ox.multiplier, null);
      }
      for (const w of f.wins) assert.equal(w.cells.length, 3);
    }
  }
});
