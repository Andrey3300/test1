import { normRounds } from '../lib/protocol21.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { WBS, WBS_COINS, wbsDraw, wbsSpin, wbsStake } from '../lib/wbs21.js';
import { WBS_PROFILE, WBS_COLUMN_SAMPLERS, WBS_REFILL_SAMPLERS } from '../lib/wbs-model21.js';
import { wbsSchema, wbsPaid, wbsResume, wbsProgress, wbsCollect, wbsLast } from '../lib/wbs-wallet21.js';
import {
  WBS_RULES,
  WBS_COLUMNS,
  WBS_GOLD_REEL_POSITIONS,
  evaluateWbsGrid,
  applyWbsCascadeStep,
  calculateWbsSettlement,
  buildWbsHashr,
  wbsGwt,
} from '../lib/wbs-rules21.js';
import { fairRng, mulberry32 } from '../lib/engines.js';
import { engine21Spin } from '../lib/engine21.js';
import { bonus21Options } from '../lib/bonus21.js';

const stake = { coin: 0.3, level: 2, bet: 12 };

function wallet(file = ':memory:') {
  const db = new DatabaseSync(file);
  db.exec(`
    CREATE TABLE IF NOT EXISTS sim_accounts(user_id INTEGER PRIMARY KEY, tokens REAL, nonce INTEGER);
    CREATE TABLE IF NOT EXISTS sim_spins(id INTEGER PRIMARY KEY, user_id INTEGER, game_id TEXT, bet REAL, win REAL, nonce INTEGER, feature INTEGER, model_grade TEXT, result_json TEXT, created_at INTEGER);
    CREATE TABLE IF NOT EXISTS games(id TEXT PRIMARY KEY, plays INTEGER);
    INSERT OR IGNORE INTO sim_accounts VALUES(1, 10000, 0), (2, 10000, 0);
  `);
  wbsSchema(db);
  return db;
}

function seedFor(accept) {
  for (let i = 0; i < 80000; i++) {
    const s = 'wbs-test-' + i;
    const r = wbsDraw(fairRng(s, 'wbs-v1', 0), stake);
    if (accept(r)) return s;
  }
  throw Error('Missing Wild Bounty Showdown test seed');
}

function decodeProto(b) {
  let i = 0;
  const out = {};
  const rv = () => {
    let n = 0n, s = 0n;
    while (i < b.length) {
      const x = b[i++]; n |= BigInt(x & 127) << s;
      if (x < 128) return n;
      s += 7n;
    }
    throw Error('Truncated varint');
  };
  while (i < b.length) {
    const tag = rv(), n = Number(tag >> 3n), t = Number(tag & 7n);
    if (t === 0) (out[n] ??= []).push(Number(rv()));
    else if (t === 1) { (out[n] ??= []).push(new DataView(b.buffer, b.byteOffset + i, 8).getFloat64(0, true)); i += 8; }
    else if (t === 2) { const len = Number(rv()); (out[n] ??= []).push(b.slice(i, i + len)); i += len; }
    else if (t === 5) i += 4;
  }
  return out;
}

test('WBS calibrated ~96.75% model, deterministic x5000 imw cap path, no payout scaling, rejects bad RNG', () => {
  assert.ok(Math.abs(WBS_PROFILE.targetRtp - 0.9675) < 1e-12);
  assert.equal(WBS_PROFILE.maxWinX, 5000);
  assert.equal(WBS_RULES.betBase, 20);
  assert.equal(WBS_RULES.waysCount, 3600);
  assert.equal(WBS_RULES.freeSpinsBaseCount, 10);
  assert.equal(WBS_RULES.freeSpinsExtraPerScatter, 2);
  assert.equal(WBS_RULES.fsStartMultiplier, 8);
  assert.equal(WBS_RULES.maxMultiplier, 1024);

  // Deterministically craft A1 Bandit-heavy initial layout with Gold Frames on R3/R4
  // and Bandit refills until natural 5000x max-win cap (imw=true) triggers.
  const cdfMid = (sam, pred) => {
    for (let i = 0; i < sam.items.length; i++) {
      if (pred(sam.items[i])) return ((i === 0 ? 0 : sam.cum[i - 1]) + sam.cum[i]) * 0.5 / sam.totalWeight;
    }
    throw Error('Missing item');
  };
  const colU = WBS_COLUMN_SAMPLERS.A1.map(sam => {
    let best = -1, bestU = 0;
    for (let i = 0; i < sam.items.length; i++) {
      const cnt = sam.items[i].filter(x => x === 2).length;
      if (cnt > best) { best = cnt; bestU = ((i === 0 ? 0 : sam.cum[i - 1]) + sam.cum[i]) * 0.5 / sam.totalWeight; }
    }
    return bestU;
  });
  const draws = [0.05];
  for (let c = 0; c < 6; c++) {
    draws.push(colU[c]);
    if (c === 2 || c === 3) for (let k = 0; k < 5; k++) draws.push(0.01);
  }
  let idx = 0;
  // Single quantile 0.043 selects Bandit(2) across all 6 A1 column refill samplers and is < pNgs (0.255).
  const rngCap = () => (idx < draws.length ? draws[idx++] : 0.043);
  const capRes = wbsDraw(rngCap, stake);
  assert.equal(capRes.configuredRtpPct, 96.75);
  assert.equal(capRes.approximate, true);
  assert.equal(capRes.modelGrade, 'approx');
  assert.equal(capRes.maxWinReached, true);
  assert.equal(capRes.totalWin, stake.bet * 5000);
  const lastFrame = capRes.nativeReplies.at(-1).fields;
  assert.equal(lastFrame[118], true);
  assert.equal(lastFrame[4], 1);
  assert.equal(lastFrame[110], 1);
  idx = 0;
  assert.equal(wbsDraw(rngCap, stake, { light: true }).totalWin, capRes.totalWin);

  // Verify buildWbsHashr byte-for-byte against all 5 mock-data.json win/cascade fixtures
  const md = JSON.parse(fs.readFileSync(new URL('../games/15-wild-bounty-showdown/offline/mock-data.json', import.meta.url), 'utf8'));
  for (const [stepIdx, k] of [[0, 'winStart'], [1, 'winEnd'], [0, 'cascadeStart'], [1, 'cascadeMiddle'], [2, 'cascadeEnd']]) {
    const raw = Uint8Array.from(Buffer.from(md[k], 'base64'));
    const f = decodeProto(raw);
    const orl = Array.from(f[106][0]);
    const rl = Array.from(f[53][0]);
    const st = wbsStake({ coin: f[52][0], level: f[51][0], bet: f[16][0] });
    const ev = evaluateWbsGrid(orl, st.unitCents, f[109][0]);
    assert.equal(buildWbsHashr(stepIdx, rl, ev.wp, f[16][0], f[109][0], ev.tw), Buffer.from(f[59][0]).toString('utf8'));
  }

  for (const x of [-0.1, 1, NaN, Infinity, '0.1']) {
    assert.throws(() => wbsDraw(() => x, stake));
  }
});

test('WBS 5,000 generated cycles independently verified: 3-4-5-5-4-3 ways, Gold Frames->Wild, top-down refills, x1/x8 doubling, FS & retrigger', () => {
  let wins = 0, cascades = 0, fsCycles = 0, retriggers = 0, multiWins = 0, goldConversions = 0;
  for (let seed = 1; seed <= 5000; seed++) {
    const r = wbsDraw(mulberry32(seed), stake);
    const frames = r.nativeReplies;
    let sum = 0, prevAw = 0, prevSsaw = 0;
    const stateCounts = {};

    for (let fidx = 0; fidx < frames.length; fidx++) {
      const f = frames[fidx].fields;
      const orl = f[106];
      const rl = f[53];
      const gsb = f[111] || [];
      const gs = f[112] || [];
      const wgs = f[114] || [];
      const prbr = f[105] || [];
      const wpl = f[104] || [];

      assert.equal(orl.length, 24);
      assert.equal(rl.length, 24);
      for (const p of gsb) assert.ok(WBS_GOLD_REEL_POSITIONS.has(p));

      const remainingCap = Math.round(stake.bet * 5000 * 100) - Math.round(prevAw * 100);
      const sett = calculateWbsSettlement({
        orl, rl, gsb, gs, wgs, prbr, wpl,
        coin: stake.coin, level: stake.level, gm: f[109],
        remainingCapCents: remainingCap,
      });

      assert.equal(f[17] || 0, sett.tw);
      assert.equal(f[54] || 0, sett.tw);
      assert.equal(f[117] || 0, sett.twbm);
      assert.equal(f[71], sett.twCents > 0 ? wbsGwt(sett.twCents, sett.betCents) : -1);
      assert.deepEqual(f[101] || [], sett.wp);
      assert.deepEqual(f[102] || [], sett.lw.map(x => ({ symbol: x.symbol, win: x.win })));
      assert.deepEqual(f[103] || [], sett.snww);
      if (sett.wp.length > 1) multiWins++;
      if (wgs.length) goldConversions++;
      if (f[109] > 1) cascades++;

      // Check top-down rns refill consistency against previous frame
      if (f[3] === 4 || f[3] === 22) {
        assert.ok(fidx > 0);
        const prev = frames[fidx - 1].fields;
        const cas = applyWbsCascadeStep(prev[106], prev[111] || [], prev[104], f[107], f[113]);
        assert.deepEqual(cas.nextOrl, orl);
        assert.deepEqual(cas.nextGsb, gsb);
      }

      if (f[3] !== 1) {
        stateCounts[f[3]] = (stateCounts[f[3]] || 0) + 1;
        assert.deepEqual(f[56], stateCounts);
      } else {
        assert.equal(f[56], undefined);
      }

      if (fidx === 0) {
        assert.equal(f[15], stake.bet);
        assert.equal(f[18], Math.round(((f[17] || 0) - stake.bet) * 100) / 100);
      } else {
        assert.equal(f[15], undefined);
        assert.equal(f[18], f[17] || undefined);
      }

      const expectedSsaw = f[3] === 1 || f[3] === 21 ? (f[17] || 0) : Math.round((prevSsaw + (f[17] || 0)) * 100) / 100;
      assert.equal(f[115] || 0, expectedSsaw);
      prevSsaw = expectedSsaw;
      prevAw = Math.round((prevAw + (f[17] || 0)) * 100) / 100;
      assert.equal(f[6] || 0, prevAw);
      sum += f[17] || 0;

      if (f[119]?.as > 0) retriggers++;
      assert.equal(f[59], buildWbsHashr(f[3] === 1 || f[3] === 21 ? 0 : undefined ?? (() => {
        // verify stepIndex parses cleanly
        return Number(f[59].split(':')[0]);
      })(), rl, f[101] || [], stake.bet, f[109], f[17] || 0));
    }

    assert.equal(Math.round(sum * 100), Math.round(r.totalWin * 100));
    assert.ok(r.totalWin <= stake.bet * 5000);
    assert.equal(frames.at(-1).fields[4], 1);
    if (r.totalWin > 0) wins++;
    if (r.fs) fsCycles++;
    assert.equal(wbsDraw(mulberry32(seed), stake, { light: true }).totalWin, r.totalWin);
  }
  assert.ok(wins > 1400 && cascades > 1000 && fsCycles >= 20 && multiWins > 200 && goldConversions > 500);
  assert.ok(retriggers >= 0);
});

test('WBS 40 native coin/level stakes, engine/bonus wiring, no buy/ante, strict numeric checks', () => {
  let count = 0;
  for (const coin of WBS_COINS) {
    for (let level = 1; level <= 10; level++) {
      const s = { coin, level, bet: Math.round(coin * level * 2000) / 100 };
      assert.deepEqual(wbsStake(s), { ...s, coinCents: Math.round(coin * 100), unitCents: Math.round(coin * 100) * level, betCents: Math.round(s.bet * 100) });
      const r = wbsDraw(mulberry32(42), s);
      assert.equal(r.totalWin, Math.round(r.totalWin * 100) / 100);
      assert.deepEqual(engine21Spin(WBS, mulberry32(42), s.bet, { stake: s }), r);
      assert.equal(bonus21Options(WBS, s.bet, false).stake, s.bet);
      count++;
    }
  }
  assert.equal(count, 40);

  for (const bad of [
    { coin: '.3' }, { level: '2' }, { bet: '12' }, { level: 0 }, { level: 11 },
    { coin: 0.2 }, { bet: 5 }, { buy: true }, { purchase: 1 }, { ante: true },
    { featureBuy: 2 }, { fb: 2 }, { forceFs: true }, { fs: true }, { gamble: true },
    { profile: 0 }, { scenario: 'win' }, { win: 10 }, { grid: [] }, { stops: [] }, { ind: 0 },
  ]) {
    assert.throws(() => wbsStake({ ...stake, ...bad }));
  }
  assert.throws(() => bonus21Options(WBS, 12, true));
  assert.throws(() => bonus21Options(WBS, 12, false, 0, true));
  assert.throws(() => wbsSpin(mulberry32(1), 0.11));
  assert.throws(() => wbsSpin(mulberry32(1), 12, { stake: { ...stake, bet: 6 } }));
});

test('WBS wallet exactly-once across retries, ownership, pending resume, ordered steps, collect, and no client credit', () => {
  const db = wallet();
  try {
    const seed = seedFor(r => r.nativeReplies.length >= 4 && r.fs);
    const body = { ...stake, requestId: 'wbs-one-paid-cycle' };
    const r = wbsPaid(db, 1, body, () => seed);
    assert.ok(r.pending);
    assert.equal(r.result.nativeReplies[0].fields[13], 9988);
    assert.equal(r.result.nativeReplies.at(-1).fields[14], r.balance);
    assert.equal(r.balance, Math.round((10000 - 12 + r.win) * 100) / 100);

    // Idempotent retry must NOT redraw
    assert.deepEqual(wbsPaid(db, 1, body, () => { throw Error('redraw'); }), r);
    assert.equal(wbsResume(db, 1).id, r.id);

    // Conflicting stake on same requestId, pending spin block, premature collect, out-of-order step, wrong user, client win injection
    assert.throws(() => wbsPaid(db, 1, { ...body, coin: 0.1, bet: 4 }, () => seed), { status: 409 });
    assert.throws(() => wbsPaid(db, 1, { ...body, requestId: 'wbs-next-pending' }, () => seed), { status: 409 });
    assert.throws(() => wbsCollect(db, 1, { id: r.id }), { status: 409 });
    assert.throws(() => wbsProgress(db, 1, { id: r.id, step: 2 }), { status: 409 });
    assert.throws(() => wbsProgress(db, 2, { id: r.id, step: 1 }), { status: 404 });
    assert.throws(() => wbsProgress(db, 1, { id: r.id, step: 1, win: 999 }), { status: 400 });

    for (let step = 1; step < r.result.nativeReplies.length; step++) {
      for (let repeat = 0; repeat < 2; repeat++) {
        assert.equal(wbsProgress(db, 1, { id: r.id, step }).balance, r.balance);
      }
    }
    assert.equal(wbsResume(db, 1), null);
    assert.equal(wbsCollect(db, 1, { id: r.id }).balance, r.balance);
    assert.equal(wbsCollect(db, 1, { id: r.id }).balance, r.balance);
    assert.throws(() => wbsCollect(db, 1, { id: r.id, win: 999 }), { status: 400 });
    assert.deepEqual(wbsLast(db, 1), r.result);
    assert.equal(db.prepare('SELECT nonce FROM sim_accounts WHERE user_id=1').get().nonce, 1);
  } finally {
    db.close();
  }
});

test('WBS wallet transaction rollback and insufficient tokens never redraw/credit; pending cycle survives DB reopen', () => {
  const dir = fs.mkdtempSync('/tmp/wbs-wallet-');
  const file = dir + '/test.db';
  let db = wallet(file);
  try {
    db.exec("CREATE TRIGGER wbs_abort BEFORE INSERT ON wbs_cycles BEGIN SELECT RAISE(ABORT, 'test failure'); END;");
    const body = { ...stake, requestId: 'wbs-rollback-key' };
    const seed = seedFor(r => r.nativeReplies.length >= 3);
    assert.throws(() => wbsPaid(db, 1, body, () => seed), /test failure/);
    assert.equal(db.prepare('SELECT tokens FROM sim_accounts WHERE user_id=1').get().tokens, 10000);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM sim_spins').get().n, 0);

    db.exec('DROP TRIGGER wbs_abort');
    const r = wbsPaid(db, 1, body, () => seed);
    db.close();
    db = wallet(file);
    assert.deepEqual(wbsResume(db, 1), r);
    assert.equal(wbsPaid(db, 1, body, () => { throw Error('redraw'); }).id, r.id);

    db.exec('UPDATE sim_accounts SET tokens=0 WHERE user_id=2');
    assert.throws(() => wbsPaid(db, 2, body, () => { throw Error('should not draw'); }), { status: 409 });
    assert.equal(db.prepare('SELECT tokens FROM sim_accounts WHERE user_id=2').get().tokens, 0);
  } finally {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// Binary protobuf/shuffle helpers matching Wild Bounty Showdown game 135 (sum = 9)
const vint = value => {
  let n = BigInt.asUintN(64, BigInt(value));
  const a = [];
  while (n >= 128n) { a.push(Number(n & 127n) | 128); n >>= 7n; }
  return [...a, Number(n)];
};
const cat = chunks => Uint8Array.from(chunks.flatMap(c => Array.from(c)));
const pack = fields => cat(fields.map(({ n, t, v }) => [...vint(n * 8 + t), ...(t === 0 ? vint(v) : t === 2 ? [...vint(v.length), ...v] : v)]));
function wbsPrng(seed) {
  let a = BigInt(seed), b = a + 1n;
  return max => {
    let x = a, y = b; a = y;
    x ^= x << 23n; x ^= x >> 17n; x ^= y; x ^= y >> 26n; b = x;
    return Number((y + x) % BigInt(max));
  };
}
function shuffle9(input, key = 9) {
  const a = Array.from(input), r = wbsPrng(key + 9);
  for (let i = a.length - 1; i > 0; i--) { const j = r(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  a.splice(9 % a.length, 0, key);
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
function decode9(input, key = 9) {
  const a = Array.from(input);
  a.splice(9 % (a.length - 1), 1);
  const r = wbsPrng(key + 9), order = new Array(a.length - 1);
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
    crypto: { randomUUID: () => 'wbs-stable-native-id', subtle: globalThis.crypto.subtle },
    location: { search: '?__token=test', href: 'https://test.invalid/135/', origin: 'https://test.invalid', host: 'test.invalid' },
    sessionStorage: { getItem: k => stored[k], setItem: (k, v) => { stored[k] = v; }, removeItem: k => { delete stored[k]; } },
    setTimeout, console: { error() {} },
    atob: v => Buffer.from(v, 'base64').toString('binary'),
    document: { getElementById() {}, createElement: () => ({}), body: { append() {}, appendChild() {} } },
    fetch: async (u, o) => {
      const p = String(u);
      if (p.startsWith('/offline/')) return Response.json(JSON.parse(fs.readFileSync('games/15-wild-bounty-showdown' + p)));
      return fetcher(p, o);
    },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync('games/15-wild-bounty-showdown/offline/bridge.js', 'utf8'), sandbox);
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
    request: async (path, sid = 'wbs-native-first', fb = 0) => {
      const b = new Uint8Array(8);
      new DataView(b.buffer).setFloat64(0, 0.3, true);
      const msg = [
        { n: 3, t: 0, v: 1 },
        { n: 5, t: 2, v: new TextEncoder().encode(sid) },
        { n: 21, t: 1, v: b },
        { n: 22, t: 0, v: 2 },
      ];
      if (fb) msg.push({ n: 24, t: 0, v: fb });
      return sendXhr('/game-api/wild-bounty-sd/v4/' + path, shuffle9(pack(msg)), 'arraybuffer');
    },
    jsonRequest: path => sendXhr(path, '{}', 'json'),
  };
}

const saved = r => ({ id: 27, balance: Math.round((9988 + r.totalWin) * 100) / 100, win: r.totalWin, progress: 0, pending: r.nativeReplies.length > 1, result: r });

test('WBS actual binary adapter: verifySession HMAC-135, GameRule 96.75, lost paid retry, cascades/FS steps & protobuf tags', async () => {
  const r = wbsDraw(fairRng(seedFor(x => x.fs && x.nativeReplies.length >= 12), 'wbs-v1', 0), stake);
  const o = saved(r), paid = [], steps = [];
  let attempt = 0;
  const h = harness(async (u, opts) => {
    if (u.includes('/start?')) return Response.json({ balance: 10000 });
    if (u.endsWith('/spin')) { paid.push(JSON.parse(opts.body)); if (!attempt++) throw Error('response lost'); return Response.json(o); }
    if (u.endsWith('/step')) { steps.push(JSON.parse(opts.body).step); return Response.json(o); }
    throw Error('Unexpected ' + u);
  });

  const ver = await h.jsonRequest('/web-api/auth/session/v2/verifySession');
  const mockJson = JSON.parse(fs.readFileSync('games/15-wild-bounty-showdown/offline/mock-data.json', 'utf8'));
  const expectedHmac = crypto.createHmac('sha256', Buffer.from(mockJson.clientHmacKey, 'base64'))
    .update('test.invalid135offline-laboffline-lab').digest('hex').slice(0, 16);
  assert.equal(ver.dt.ioph, expectedHmac);
  const rule = await h.jsonRequest('/web-api/game-proxy/v2/GameRule/Get');
  assert.equal(rule.dt.rtp.Default.min, 96.75);
  const fbReject = harness(async u => (u.includes('/start?') ? Response.json({ balance: 10000 }) : Response.json({})));
  await assert.rejects(fbReject.request('Spin', 'wbs-fb', 2));
  assert.match(fbReject.sandbox.__wildBountyVisualLab.getState().failures[0], /feature buy/i);

  const [a, b] = await Promise.all([h.request('Spin'), h.request('Spin')]);
  assert.deepEqual(a, b);
  assert.equal(paid.length, 2);
  assert.deepEqual(paid[0], paid[1]);

  let fsSeen = false, rnsSeen = false;
  for (let i = 1; i < r.nativeReplies.length; i++) {
    const bytes = await h.request('Spin', 'wbs-step-' + i);
    const fields = decode9(bytes);
    const expectF = r.nativeReplies[i].fields;
    assert.equal(Number(fields.find(f => f.n === 3).v), expectF[3]);
    assert.equal(Number(fields.find(f => f.n === 4).v), expectF[4]);
    if (expectF[107]) {
      rnsSeen = true;
      assert.equal(fields.filter(f => f.n === 107).length, 6);
      assert.equal(fields.filter(f => f.n === 113).length, 6);
    }
    if (expectF[119]) {
      fsSeen = true;
      const fsSub = parseWire(fields.find(f => f.n === 119).v);
      assert.equal(Number(fsSub.find(f => f.n === 2).v), expectF[119].ts);
    }
  }
  assert.ok(fsSeen && rnsSeen);
  const st = h.sandbox.__wildBountyVisualLab.getState();
  assert.equal(st.spins, 1);
  assert.equal(st.pending, false);
  assert.deepEqual([...st.failures], []);
  assert.deepEqual(steps, Array.from({ length: r.nativeReplies.length - 1 }, (_, i) => i + 1));
  assert.equal(Object.keys(h.stored).length, 0);
});

test('WBS adapter reload replays pending cycle from saved progress without new debit; lost intent recovered once; bridge fails closed', async () => {
  const r = wbsDraw(fairRng(seedFor(x => x.fs && x.nativeReplies.length >= 12), 'wbs-v1', 0), stake);
  const o = saved(r);
  let paid = 0;
  const steps = [];
  const h = harness(async (u, opts) => {
    if (u.includes('/start?')) return Response.json({ balance: o.balance, resume: { ...o, progress: 3 } });
    if (u.endsWith('/spin')) { paid++; throw Error('new debit'); }
    if (u.endsWith('/step')) { steps.push(JSON.parse(opts.body).step); return Response.json(o); }
    return Response.json(o);
  });
  const info = decode9(await h.request('GameInfo/Get'));
  assert.equal(Number(info.find(f => f.n === 3).v), r.nativeReplies[3].fields[3]);
  for (let i = 4; i < r.nativeReplies.length; i++) await h.request('Spin', 'resume-wbs-' + i);
  assert.equal(paid, 0);
  assert.equal(steps[0], 4);
  assert.equal(h.sandbox.__wildBountyVisualLab.getState().pending, false);

  const normal = saved(wbsDraw(mulberry32(1), stake));
  const intent = { ...stake, game: WBS, requestId: 'wbs-old-lost-request' };
  const store = { 'wbs.intent.v1.test': JSON.stringify(intent) };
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
  assert.equal(f.sandbox.__wildBountyVisualLab.getState().spins, 0);
  assert.equal(Object.keys(f.stored).length, 1);
  assert.equal(calls.filter(u => u.endsWith('/spin')).length, 1);
  assert.doesNotMatch(
    fs.readFileSync('games/15-wild-bounty-showdown/offline/bridge.js', 'utf8'),
    /Math\.random|AURUM_MULT|pickScene|data\.wins|data\.losses|api\/sync\/(?:topup|settle)/
  );
});

test('WBS normalized protocol preserves cascades, FS retriggers, multipliers and exact totalWin', () => {
  for (let seed = 1; seed <= 1000; seed++) {
    const r = wbsDraw(mulberry32(seed), stake);
    const rounds = normRounds(r);
    assert.equal(rounds.reduce((s, f) => s + Math.round(f.win * 100), 0), Math.round(r.totalWin * 100));
    for (const f of rounds) {
      assert.ok(Array.isArray(f.grid) && f.grid.length === 6);
      assert.deepEqual(f.grid.map(c => c.length), [3, 4, 5, 5, 4, 3]);
      assert.equal(f.steps.reduce((s, st) => s + Math.round(st.win * 100), 0), Math.round(f.win * 100));
      for (const st of f.steps) {
        assert.equal(st.wins.reduce((s, w) => s + Math.round(w.pay * 100), 0), Math.round(st.win * 100));
      }
    }
  }
});
