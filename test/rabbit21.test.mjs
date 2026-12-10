import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { RABBIT, rabbitDraw, rabbitStake, rabbitSpin, rabbitBetAllowed } from '../lib/rabbit21.js';
import {
  RABBIT_RTP_PCT, RABBIT_RTP_BREAKDOWN, RABBIT_BASE_UNITS, RABBIT_FREE_SPIN_UNITS,
  RABBIT_TRIGGER_ODDS, RABBIT_COINS_PER_SPIN,
} from '../lib/rabbit-model21.js';
import {
  rabbitWays, rabbitGridWinCents, rabbitCoinFaceOf, rabbitCoinBoardWinBets, rabbitCoinTrigger,
  RABBIT_BASE_STRIPS, RABBIT_FS_STRIPS, RABBIT_PAYS, RABBIT_CELLS, RABBIT_HEIGHTS,
  RABBIT_COIN_SYMBOL, RABBIT_COIN_FACES, RABBIT_REFERENCE_UNITS_PER_BET,
} from '../lib/rabbit-rules21.js';
import { rabbitSchema, rabbitPaid, rabbitResume, rabbitProgress, rabbitCollect, rabbitLast } from '../lib/rabbit-wallet21.js';
import { mulberry32, fairRng } from '../lib/engines.js';
import { engine21Spin } from '../lib/engine21.js';

const STAKE = { bet: 2.4 };
const GAME_DIR = new URL('../games/07-fortune-rabbit-ka/', import.meta.url);
const RECORDING = new URL('../reports/fortune-rabbit-model/recorded-base-spins.json', import.meta.url);

function readJson(url) { return JSON.parse(fs.readFileSync(url, 'utf8')); }
/** The game's own startGame payload, as shipped in the client folder. */
function payload() {
  const src = fs.readFileSync(new URL('rabbit-mock-data.js', GAME_DIR), 'utf8');
  return JSON.parse(src.slice(src.indexOf('{'), src.lastIndexOf('}') + 1));
}

function wallet() {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE IF NOT EXISTS sim_accounts(user_id INTEGER PRIMARY KEY,tokens REAL,nonce INTEGER);
    CREATE TABLE IF NOT EXISTS sim_spins(id INTEGER PRIMARY KEY,user_id INTEGER,game_id TEXT,bet REAL,win REAL,nonce INTEGER,feature INTEGER,model_grade TEXT,result_json TEXT,created_at INTEGER);
    CREATE TABLE IF NOT EXISTS games(id TEXT PRIMARY KEY,plays INTEGER);
    INSERT OR IGNORE INTO sim_accounts VALUES(1,10000,0),(2,10000,0);`);
  rabbitSchema(db);
  return db;
}

test('Fortune Rabbit payload: the reels and the paytable are the game\'s own drs/pt, untouched', () => {
  const sgr = payload().start.sgr;
  assert.equal(RABBIT_BASE_STRIPS.length, 5);
  assert.equal(RABBIT_FS_STRIPS.length, 5);
  for (let r = 0; r < 5; r++) {
    assert.deepEqual([...RABBIT_BASE_STRIPS[r]], sgr.drs[r], `base reel ${r} differs from drs[${r}]`);
    assert.deepEqual([...RABBIT_FS_STRIPS[r]], sgr.drs[5 + r], `free-spin reel ${r} differs from drs[${5 + r}]`);
  }
  assert.deepEqual(RABBIT_PAYS.map(row => [...row]), sgr.pt);
  // Scatter is quoted in whole bets; everything else in thirtieths of the bet.
  assert.deepEqual([...RABBIT_PAYS[12]], [0, 0, 3, 12, 50]);
  assert.equal(RABBIT_REFERENCE_UNITS_PER_BET, 30);
});

test('Fortune Rabbit evaluator is exact on all 254 recorded base spins', () => {
  const rec = readJson(RECORDING);
  assert.equal(rec.baseSpins.length, 254);
  let exact = 0;
  for (const row of rec.baseSpins) {
    const grid = row.slice(0, 18), twg = row[18], tw = row[19];
    const paid = Math.round(rabbitWays(grid).units * twg / RABBIT_REFERENCE_UNITS_PER_BET);
    if (paid === tw) exact++;
  }
  assert.equal(exact, 254, `evaluator matched ${exact}/254 recorded spins`);
});

test('Fortune Rabbit recorded coin board pays sum(faces) x total bet', () => {
  // Reference rule for the one recorded feature. The shipped generator does not
  // trigger it (a coin is a plain blocking symbol), but the arithmetic must stay
  // true to the recording: 13 coins, faces 1+3+1+3+5+2+1+1+1+1+1+1+2 = 23, 240c bet -> 5520c.
  const { st, twg, tw } = readJson(RECORDING).coinFeature;
  const faces = st.map(rabbitCoinFaceOf).filter(v => v !== null);
  assert.equal(faces.length, 13);
  assert.equal(rabbitCoinBoardWinBets(faces), 23);
  assert.equal(rabbitCoinBoardWinBets(faces) * twg, tw);
  assert.ok(rabbitCoinTrigger(faces.length));
  assert.equal(RABBIT_COIN_FACES.length, 18);
  assert.deepEqual([...RABBIT_COIN_FACES], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 30, 50, 100, 200, 300, 500]);
});

test('Fortune Rabbit model: closed-form RTP of the strips is 92.70% and its parts add up', () => {
  const b = RABBIT_RTP_BREAKDOWN;
  assert.ok(Math.abs(RABBIT_RTP_PCT - 92.7015) < 0.001, `RTP ${RABBIT_RTP_PCT}`);
  assert.ok(Math.abs((b.base + b.scatter + b.freeSpins + b.coin) * 100 - RABBIT_RTP_PCT) < 1e-9);
  assert.equal(b.coin, 0, 'a coin blocks a way and pays nothing');
  assert.ok(b.base > 0.8 && b.base < 0.9 && b.scatter > 0 && b.freeSpins > 0.03);
  assert.ok(Math.abs(RABBIT_BASE_UNITS / 30 - (b.base + b.scatter)) < 1e-12);
  assert.ok(RABBIT_FREE_SPIN_UNITS > RABBIT_BASE_UNITS, 'free-spin strips carry no coins, so they return more');
  // Features as the strips produce them: free spins about once in 558 spins, six
  // or more coins about once in 17 — which is exactly why coins cannot pay.
  assert.ok(Math.abs(1 / RABBIT_TRIGGER_ODDS.freeSpins - 558) < 1, `free spins 1 in ${1 / RABBIT_TRIGGER_ODDS.freeSpins}`);
  assert.ok(Math.abs(1 / RABBIT_TRIGGER_ODDS.sixCoins - 17.2) < 0.1, `six coins 1 in ${1 / RABBIT_TRIGGER_ODDS.sixCoins}`);
  assert.ok(Math.abs(RABBIT_COINS_PER_SPIN - 2.515) < 0.005);
  const r = rabbitDraw(mulberry32(5), STAKE);
  assert.equal(r.reportedRtpPct, 92.7);
  assert.equal(r.modelGrade, 'native');
  assert.equal(r.approximate, false);
});

test('Fortune Rabbit generator: 2M spins land on the closed-form model', () => {
  const rng = mulberry32(20240607);
  const n = 2000000, bet = 240;
  let base = 0, total = 0, fs = 0, triggers = 0, coins = 0, six = 0, broken = 0;
  let baseSq = 0, fsSq = 0, totalSq = 0;
  for (let i = 0; i < n; i++) {
    const r = rabbitDraw(rng, STAKE);
    if (r.totalWinCents !== r.baseWinCents + r.featureWinCents || r.coin !== null) broken++;
    base += r.baseWinCents; total += r.totalWinCents; coins += r.coins;
    if (r.coins >= 6) {
      six++;
      // Six or more coins are common on these strips (1 in 17) and must never
      // start a respin feature or pay anything.
      if (!r.features.every(f => f.kind === 'freeSpins')) broken++;
    }
    const b = r.baseWinCents / bet, t = r.totalWinCents / bet;
    baseSq += b * b; totalSq += t * t;
    if (r.fs) { fs += r.featureWinCents; triggers++; const f = r.featureWinCents / bet; fsSq += f * f; }
  }
  assert.equal(broken, 0, 'a round must be base + free spins, and coins must never pay');
  const pct = c => c / n / bet * 100;
  const se = (sum, sq) => Math.sqrt(Math.max(sq / n - (sum / n / bet) ** 2, 0) / n) * 100;
  const model = RABBIT_RTP_BREAKDOWN;
  assert.ok(Math.abs(pct(total) - RABBIT_RTP_PCT) < 3.5 * se(total, totalSq), `total ${pct(total).toFixed(3)} vs ${RABBIT_RTP_PCT.toFixed(3)}`);
  assert.ok(Math.abs(pct(base) - (model.base + model.scatter) * 100) < 3.5 * se(base, baseSq), `base ${pct(base).toFixed(3)}`);
  assert.ok(Math.abs(pct(fs) - model.freeSpins * 100) < 3.5 * se(fs, fsSq), `free spins ${pct(fs).toFixed(3)} vs ${(model.freeSpins * 100).toFixed(3)}`);
  assert.ok(Math.abs(triggers / n - RABBIT_TRIGGER_ODDS.freeSpins) < 3.5 * Math.sqrt(RABBIT_TRIGGER_ODDS.freeSpins / n), `free-spin rate 1 in ${(n / triggers).toFixed(1)}`);
  assert.ok(Math.abs(coins / n - RABBIT_COINS_PER_SPIN) < 0.01, `coins per spin ${(coins / n).toFixed(4)}`);
  assert.ok(Math.abs(n / six - 1 / RABBIT_TRIGGER_ODDS.sixCoins) < 0.3, `six coins 1 in ${(n / six).toFixed(2)}`);
});

test('Fortune Rabbit coin is a normal reel symbol: it blocks a way and pays nothing', () => {
  const flat = symbol => new Array(18).fill(symbol);
  // Symbol 7 on every reel: 3*4*4*4*3 = 576 ways at 18 units.
  const full = flat(7);
  assert.equal(rabbitWays(full).units, 18 * 3 * 4 * 4 * 4 * 3);
  assert.equal(rabbitWays(full).coins, 0);

  const oneCoin = flat(7); oneCoin[RABBIT_CELLS[0][0]] = RABBIT_COIN_SYMBOL;
  const w1 = rabbitWays(oneCoin);
  assert.equal(w1.coins, 1);
  assert.equal(w1.units, 18 * 2 * 4 * 4 * 4 * 3, 'a coin removes one way, it is not transparent');
  assert.ok(w1.wins.every(w => !w.cells.includes(RABBIT_CELLS[0][0])));

  // A face id (14..31), which is what recorded spins carry, behaves the same.
  const faceCoin = flat(7); faceCoin[RABBIT_CELLS[0][0]] = 14;
  assert.equal(rabbitWays(faceCoin).units, w1.units);
  assert.equal(rabbitWays(faceCoin).coins, 1);

  const reelOfCoins = flat(7);
  for (const c of RABBIT_CELLS[2]) reelOfCoins[c] = RABBIT_COIN_SYMBOL;
  const w2 = rabbitWays(reelOfCoins);
  assert.equal(w2.coins, RABBIT_HEIGHTS[2]);
  assert.equal(w2.units, 0, 'a full reel of coins breaks every way');

  assert.equal(rabbitGridWinCents(oneCoin, 240), Math.round(w1.units * 240 / 30));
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
    // This seed lands on free spins, so the round is a multi-step cycle.
    const seed = 'wallet-fs-54';
    const body = { ...STAKE, requestId: 'rabbit-paid-round-001' };
    const r = rabbitPaid(db, 1, body, () => seed);
    // The committed round is reproduced from the same HMAC seed the wallet used.
    const first = rabbitDraw(fairRng(seed, 'rabbit-v1', 0), STAKE);
    assert.ok(first.fs, 'the fixture seed must produce free spins');
    assert.equal(r.win, first.totalWin);
    assert.equal(r.balance, Math.round((10000 - 2.4 + r.win) * 100) / 100);
    assert.equal(r.result.modelGrade, 'native');
    assert.equal(db.prepare('SELECT model_grade FROM sim_spins WHERE id=?').get(r.id).model_grade, 'native');
    assert.equal(db.prepare('SELECT feature FROM sim_spins WHERE id=?').get(r.id).feature, 1);
    // A retry with the same requestId must not debit again.
    assert.deepEqual(rabbitPaid(db, 1, body, () => { throw Error('redraw'); }), r);
    // A different stake under the same requestId is a conflict.
    assert.throws(() => rabbitPaid(db, 1, { ...body, bet: 3 }, () => 'x'), { status: 409 });
    // One pending cycle at a time.
    assert.equal(r.pending, true);
    assert.throws(() => rabbitPaid(db, 1, { ...STAKE, requestId: 'rabbit-paid-round-002' }, () => 'y'), { status: 409 });
    assert.equal(rabbitResume(db, 1).id, r.id);
    assert.throws(() => rabbitCollect(db, 1, { id: r.id }), { status: 409 });
    assert.throws(() => rabbitProgress(db, 2, { id: r.id, step: 1 }), { status: 404 });
    assert.throws(() => rabbitProgress(db, 1, { id: r.id, step: 1, win: 999 }), { status: 400 });
    assert.throws(() => rabbitProgress(db, 1, { id: r.id, step: 2 }), { status: 409 });
    const steps = r.result.rounds.length;
    assert.equal(steps, first.rounds.length);
    for (let step = 1; step < steps; step++) {
      for (let rep = 0; rep < 2; rep++) assert.equal(rabbitProgress(db, 1, { id: r.id, step }).balance, r.balance);
    }
    assert.equal(rabbitResume(db, 1), null);
    assert.equal(rabbitCollect(db, 1, { id: r.id }).balance, r.balance);
    assert.throws(() => rabbitCollect(db, 1, { id: r.id, win: 999 }), { status: 400 });
    assert.equal(db.prepare('SELECT nonce FROM sim_accounts WHERE user_id=1').get().nonce, 1);
    assert.ok(rabbitLast(db, 1));
    // With the cycle closed the next round is accepted again.
    const next = rabbitPaid(db, 1, { ...STAKE, requestId: 'rabbit-paid-round-002' }, () => 'cafebabe');
    assert.equal(next.pending, false);
    assert.equal(next.result.coin, null);
    assert.equal(db.prepare('SELECT nonce FROM sim_accounts WHERE user_id=1').get().nonce, 2);
  } finally { db.close(); }
});

test('Fortune Rabbit per-line amounts: every win adds up to the spin win at any stake', () => {
  // The client lists each winning way with its own amount; the amounts are split
  // from the spin's win, never rounded one by one. `total` is rounded for the whole
  // spin, so the split sometimes has to take a cent back from a part (the case that
  // used to loop forever): random stakes and free-spin multipliers must all settle.
  const stakes = mulberry32(7);
  let steps = 0, takenBack = 0, overOneCent = 0, worst = 0;
  for (let i = 0; i < 40000; i++) {
    const bet = (30 + Math.floor(stakes() * 3000)) / 100;
    const r = rabbitDraw(mulberry32(1000 + i), { bet });
    for (const round of r.rounds) for (const step of round.steps) {
      steps++;
      assert.equal(step.wins.reduce((n, w) => n + w.winCents, 0), step.winCents, 'parts add up to the spin win');
      const floors = step.wins.reduce((n, w) => n + Math.floor(w.units * r.betCents * step.multiplier / RABBIT_REFERENCE_UNITS_PER_BET), 0);
      if (floors > step.winCents) takenBack++;
      for (const w of step.wins) {
        assert.ok(Number.isInteger(w.winCents) && w.winCents >= 0, 'a part is whole, non-negative cents');
        const off = Math.abs(w.winCents - w.units * r.betCents * step.multiplier / RABBIT_REFERENCE_UNITS_PER_BET);
        worst = Math.max(worst, off);
        if (off > 1.0001) { overOneCent++; assert.equal(step.multiplier, 3, 'only a x3 step can be more than a cent off'); }
      }
    }
  }
  assert.ok(steps > 40000);
  assert.ok(takenBack > 0, 'the split had to take a cent back at least once');
  assert.ok(overOneCent > 0 && worst <= 1.5, `x3 parts can be up to 1.5c off, worst here ${worst}`);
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
  const manifest = fs.readFileSync(new URL('MANIFEST.sha256', GAME_DIR), 'utf8');
  const expected = manifest.split('\n').find(l => l.endsWith('  game.min.2101.js')).split(' ')[0];
  const actual = crypto.createHash('sha256').update(fs.readFileSync(new URL('game.min.2101.js', GAME_DIR))).digest('hex');
  assert.equal(actual, expected);
});
