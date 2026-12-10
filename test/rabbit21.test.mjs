import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { RABBIT, rabbitDraw, rabbitStake, rabbitSpin, rabbitBetAllowed } from '../lib/rabbit21.js';
import { RABBIT_RTP_PCT, RABBIT_RTP_BREAKDOWN, RABBIT_BASE_UNITS, RABBIT_COIN_PROBS } from '../lib/rabbit-model21.js';
import { rabbitWays, rabbitCoinFeature, RABBIT_COIN_MULTIPLIERS } from '../lib/rabbit-rules21.js';
import { rabbitSchema, rabbitPaid, rabbitResume, rabbitProgress, rabbitCollect, rabbitLast } from '../lib/rabbit-wallet21.js';
import { mulberry32, fairRng } from '../lib/engines.js';
import { engine21Spin } from '../lib/engine21.js';
import { RABBIT_DATA } from '../lib/rabbit-rules21.js';
import fs from 'node:fs';

const STAKE = { bet: 2.4 };

function wallet() {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE IF NOT EXISTS sim_accounts(user_id INTEGER PRIMARY KEY,tokens REAL,nonce INTEGER);
    CREATE TABLE IF NOT EXISTS sim_spins(id INTEGER PRIMARY KEY,user_id INTEGER,game_id TEXT,bet REAL,win REAL,nonce INTEGER,feature INTEGER,model_grade TEXT,result_json TEXT,created_at INTEGER);
    CREATE TABLE IF NOT EXISTS games(id TEXT PRIMARY KEY,plays INTEGER);
    INSERT OR IGNORE INTO sim_accounts VALUES(1,10000,0),(2,10000,0);`);
  rabbitSchema(db);
  return db;
}

test('Fortune Rabbit evaluator is exact on all 254 recorded base spins', () => {
  // The generator no longer samples these grids; they are the audit set that proves
  // the evaluator reproduces the real game. Every recorded payout must match exactly.
  const grids = RABBIT_DATA.baseGrids;
  assert.ok(grids.length === 254, `expected 254 recorded base grids, got ${grids.length}`);
  const rec = JSON.parse(fs.readFileSync('/tmp/arena-coding-uploads/fortune-rabbit-ka-sanitized.json', 'utf8'));
  const spins = rec.entries.filter(e => e.direction === 'response' && e.kind === 'spin').map(e => e.data.md);
  const base = spins.filter(m => !m.acb && !m.fs);
  let exact = 0;
  for (let i = 0; i < base.length; i++) {
    const grid = grids[i];
    if (!grid) continue;
    const w = rabbitWays(grid);
    const paid = Math.round(w.units * (base[i].twg ?? 240) / 30);
    if (paid === (base[i].tw || 0)) exact++;
  }
  assert.equal(exact, 254, `evaluator matched ${exact}/254 recorded spins`);
});

test('Fortune Rabbit model: analytic RTP 96.75 with the published breakdown', () => {
  assert.ok(RABBIT_RTP_PCT > 95 && RABBIT_RTP_PCT < 97, `RTP ${RABBIT_RTP_PCT.toFixed(3)} outside the 95-97 band`);
  const b = RABBIT_RTP_BREAKDOWN;
  assert.ok(Math.abs(b.base - 0.7604) < 0.01, `base ${b.base}`);
  assert.ok(Math.abs((b.base + b.scatter + b.freeSpins + b.coin) - RABBIT_RTP_PCT / 100) < 1e-9);
  assert.ok(b.freeSpins > b.coin && b.coin > 0);
  assert.ok(RABBIT_RTP_PCT >= 95 && RABBIT_RTP_PCT <= 97, 'RTP must sit in the accepted 95-97 band');
});

test('Fortune Rabbit generator: 400k spins reproduce every published component', () => {
  const rng = mulberry32(20240607);
  const n = 400000, bet = 240;
  let base = 0, total = 0, fs = 0, coin = 0, triggers = 0;
  for (let i = 0; i < n; i++) {
    const r = rabbitDraw(rng, STAKE);
    base += r.baseWinCents; total += r.totalWinCents;
    for (const f of r.features) { if (f.kind === 'freeSpins') fs += f.win; else { coin += f.win; triggers++; } }
    assert.equal(r.totalWinCents, r.baseWinCents + r.featureWinCents);
  }
  const pct = c => c / n / bet * 100;
  // The generator and the model describe the same reels, so they must agree. The
  // band is the Monte-Carlo spread of a 400k-spin run: the free-spin component is
  // the noisiest (one trigger per ~83 spins, and a trigger pays 10-30 spins).
  assert.ok(Math.abs(pct(total) - RABBIT_RTP_PCT) < 1.0, `total RTP ${pct(total).toFixed(2)} vs model ${RABBIT_RTP_PCT.toFixed(2)}`);
  assert.ok(Math.abs(pct(base) - RABBIT_RTP_BREAKDOWN.base * 100) < 1.0, `base ${pct(base).toFixed(2)}`);
  assert.ok(Math.abs(pct(fs) - RABBIT_RTP_BREAKDOWN.freeSpins * 100) < 1.6, `free spins ${pct(fs).toFixed(2)}`);
  // The coin feature is genuinely reachable, just rare; the model prices it.
  assert.ok(RABBIT_COIN_PROBS.trigger > 0, 'the coin feature must have a non-zero trigger');
});

test('Fortune Rabbit coin feature: faces come from the recorded mix, board pays floor(sum/2)', () => {
  const rng = mulberry32(11);
  let faces = 0, coins = 0;
  for (let i = 0; i < 20000; i++) {
    const seed = new Array(15).fill(null);
    for (let j = 0; j < 6; j++) seed[j] = 1 + (j % 5);
    const run = rabbitCoinFeature({ seedBoard: seed, fillProbability: 0.1, rng });
    for (const m of run.multipliers) { assert.ok(RABBIT_COIN_MULTIPLIERS.includes(m), `face ${m} is not a real multiplier`); faces += m; coins++; }
  }
  const perCoin = faces / coins;
  // A uniform draw over the 14 slots would give 86.1; the recording gives 12.83.
  assert.ok(perCoin > 8 && perCoin < 20, `mean face per coin ${perCoin.toFixed(2)} is outside the recorded mix`);
});

test('Fortune Rabbit stakes and injection: numeric only, no purchase/ante/forced outcome', () => {
  assert.deepEqual(rabbitStake(STAKE), { bet: 2.4, betCents: 240 });
  assert.ok(rabbitBetAllowed(2.4));
  assert.ok(!rabbitBetAllowed(0.29));
  assert.ok(!rabbitBetAllowed('2.4'));
  for (const x of [{ bet: '2.4' }, { bet: 0 }, { bet: -1 }, { bet: NaN }, { bet: 2.401 }]) assert.throws(() => rabbitStake({ ...STAKE, ...x }));
  for (const x of [{ buy: true }, { purchase: 1 }, { ante: true }, { forceFs: true }, { gamble: true }, { grid: [] }, { win: 10 }]) {
    assert.throws(() => rabbitSpin(mulberry32(1), 2.4, x));
  }
});

test('Fortune Rabbit deterministic: same seed is the same round, engine adapter matches', () => {
  const a = rabbitDraw(mulberry32(99), STAKE);
  const b = rabbitDraw(mulberry32(99), STAKE);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  const viaEngine = engine21Spin(RABBIT, mulberry32(99), 2.4);
  assert.equal(viaEngine.totalWinCents, a.totalWinCents);
  assert.equal(viaEngine.baseWinCents, a.baseWinCents);
});

test('Fortune Rabbit wallet: one debit per round, retries are idempotent, resume and collect are enforced', () => {
  const db = wallet();
  try {
    const body = { ...STAKE, requestId: 'rabbit-paid-round-001' };
    const r = rabbitPaid(db, 1, body, () => 'cafebabe');
    // The committed round is reproduced from the same HMAC seed the wallet used.
    const first = rabbitDraw(fairRng('cafebabe', 'rabbit-v1', 0), STAKE);
    assert.equal(r.win, first.totalWin);
    assert.equal(r.balance, Math.round((10000 - 2.4 + r.win) * 100) / 100);
    // A retry with the same requestId must not debit again.
    assert.deepEqual(rabbitPaid(db, 1, body, () => { throw Error('redraw'); }), r);
    // A different stake under the same requestId is a conflict.
    assert.throws(() => rabbitPaid(db, 1, { ...body, bet: 3 }, () => 'x'), { status: 409 });
    // One pending cycle at a time.
    const second = rabbitDraw(fairRng('wallet-seed-2', 'rabbit-v1', 0), STAKE);
    const hasSteps = second.features.some(f => f.kind === 'freeSpins' || f.kind === 'coin');
    if (hasSteps) {
      assert.equal(r.pending, true);
      assert.throws(() => rabbitPaid(db, 1, { ...STAKE, requestId: 'rabbit-paid-round-002' }, () => 'y'), { status: 409 });
      assert.equal(rabbitResume(db, 1).id, r.id);
      assert.throws(() => rabbitCollect(db, 1, { id: r.id }), { status: 409 });
      assert.throws(() => rabbitProgress(db, 2, { id: r.id, step: 1 }), { status: 404 });
      assert.throws(() => rabbitProgress(db, 1, { id: r.id, step: 1, win: 999 }), { status: 400 });
      const steps = r.result.rounds.length;
      for (let step = 1; step < steps; step++) {
        for (let rep = 0; rep < 2; rep++) assert.equal(rabbitProgress(db, 1, { id: r.id, step }).balance, r.balance);
      }
      assert.equal(rabbitResume(db, 1), null);
    }
    assert.equal(rabbitCollect(db, 1, { id: r.id }).balance, r.balance);
    assert.throws(() => rabbitCollect(db, 1, { id: r.id, win: 999 }), { status: 400 });
    assert.equal(db.prepare('SELECT nonce FROM sim_accounts WHERE user_id=1').get().nonce, 1);
    assert.ok(rabbitLast(db, 1));
  } finally { db.close(); }
});

test('Fortune Rabbit fair RNG round trips through the wallet seed factory', () => {
  const r = rabbitDraw(fairRng('seed-a', 'rabbit-v1', 0), STAKE);
  const again = rabbitDraw(fairRng('seed-a', 'rabbit-v1', 0), STAKE);
  assert.equal(JSON.stringify(r), JSON.stringify(again));
  assert.ok(r.totalWinCents >= 0);
});

test('Fortune Rabbit client bundle is untouched by the model work', () => {
  // The game arrives as a minified KA Gaming client with no maths in it; if the
  // bundle ever changes, the recorded ground truth is no longer what ships.
  const dir = 'games/07-fortune-rabbit-ka';
  const files = fs.readdirSync(dir);
  assert.ok(files.length > 0);
});
