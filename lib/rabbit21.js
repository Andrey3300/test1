// Fortune Rabbit spin generator for the local demo server.
// Grid, ways pay with WILD nudge, scatter award and the coin feature all come
// from the reconstructed native rules in rabbit-rules21.js. Only the per-reel
// symbol mixture and the coin fill probability are estimates, and every payload
// carries `modelGrade:'approx'` so the UI can say so.
import { RABBIT_PROFILE_FINAL, RABBIT_RTP_PCT, RABBIT_RTP_BREAKDOWN,
  RABBIT_COIN_PROBS, RABBIT_FILL_PROBABILITY,
  RABBIT_SCATTER_COUNTS, RABBIT_COIN_COUNTS } from './rabbit-model21.js';
import { RABBIT_DATA } from './rabbit-rules21.js';
const RABBIT_MATCH_DIST = RABBIT_DATA.reelMatchDistribution;
import { rabbitWays, rabbitFreeSpins, rabbitCoinTrigger, rabbitCoinFeature,
  rabbitCash, RABBIT_CELLS, RABBIT_HEIGHTS,
  RABBIT_COIN_CELLS, RABBIT_FS_MULTIPLIERS,
  RABBIT_COIN_MEAN_PER_COIN, RABBIT_WILD, RABBIT_COIN_FACES,
  RABBIT_COIN_MULTIPLIERS } from './rabbit-rules21.js';

export const RABBIT = '07-fortune-rabbit-ka';
export const RABBIT_RTP = RABBIT_RTP_PCT;
export const RABBIT_MODEL_BREAKDOWN = RABBIT_RTP_BREAKDOWN;
export const RABBIT_COIN_RATE = RABBIT_COIN_PROBS.trigger;

function bad(message) { throw Object.assign(Error(message), { status: 400 }); }
function options(o) {
  const forcing = ['win', 'profile', 'scenario', 'sampleIndex', 'grid', 'stops', 'mode',
    'forceBonus', 'forceFs', 'fs', 'gamble', 'bonusId', 'buyInId', 'ind'];
  for (const k of forcing) if (o[k] !== undefined) bad('Fortune Rabbit does not accept forced outcomes');
  for (const k of ['buy', 'purchase', 'ante', 'featureBuy', 'purchaseType']) {
    if (o[k] !== undefined && o[k] !== false && o[k] !== 0) bad('Fortune Rabbit has no purchase or ante');
  }
}
export function rabbitStake(o) {
  options(o);
  const { bet } = o;
  if (typeof bet !== 'number' || !Number.isFinite(bet) || bet <= 0) bad('Invalid Fortune Rabbit bet');
  const betCents = Math.round(bet * 100);
  if (Math.abs(betCents / 100 - bet) > 1e-9) bad('Fortune Rabbit bet has more than two decimals');
  if (betCents < 30 || betCents > 900000) bad('Fortune Rabbit bet out of range');
  return { bet, betCents };
}

const pick = (rng, weights) => {
  let x = rng(), acc = 0;
  for (let i = 0; i < weights.length; i++) { acc += weights[i]; if (x < acc) return i; }
  return weights.length - 1;
};

// Grid generation is a bootstrap over the recorded base spins.
//
// Why not a reels-and-strips generator: the recording is 254 spins, far too short
// to recover strip order, and a per-symbol independent draw cannot reproduce the
// recorded odds at all (it either pays 41% or overflows the reel, because the
// recorded marginals add up to more cells than a reel has). The grids in
// `baseGrids` are the only trustworthy description of what these reels do, so
// every synthetic spin draws one of them. Wild nudging, ways counting and the coin
// board then run on that grid, which is exactly how the evaluator was validated
// against all 254 recorded payouts.
const BASE_GRIDS = RABBIT_DATA.baseGrids || [];

// A recorded grid supplies the paying symbols; the special symbols (scatter and
// coin) are far too rare to appear often enough in a 254-spin pool, so they are
// laid on top at the per-cell rates the recording actually measured.
const SPECIAL_CELLS = RABBIT_HEIGHTS.map((h, r) => {
  const counts = RABBIT_DATA.reelSample[r];
  const sum = Object.values(counts).reduce((a, b) => a + b, 0);
  const wildRate = RABBIT_MATCH_DIST[r].wildRate;
  const q = 1 - wildRate;
  const coinIds = [], coinWs = [];
  for (const [id, c] of Object.entries(counts)) if (Number(id) >= 13 && c > 0) { coinIds.push(Number(id)); coinWs.push(c); }
  return {
    h, q,
    scatter: Math.min(1, (counts['12'] || 0) / sum / q),
    coinIds, coinWs,
    coin: Math.min(1, coinWs.reduce((a, b) => a + b, 0) / sum / q),
  };
});

// Count of a special symbol on a grid, drawn from the analytic distribution the
// model reports (so generator and pricing agree).
const SPECIAL_DIST = { scatter: RABBIT_SCATTER_COUNTS, coin: RABBIT_COIN_COUNTS };
const meanOf = arr => arr.reduce((a, v, i) => a + i * v, 0);
// Measured for reference: base EV of the recorded pool divided by base EV of a
// generated grid once specials are laid over it (used to be 1.0905 while specials
// overwrote paying cells; rebuilding them from vacated cells removes the gap).
const SPECIAL_MEAN = {
  scatter: meanOf(RABBIT_SCATTER_COUNTS),
  coin: meanOf(RABBIT_COIN_COUNTS),
};
function sampleSpecialCount(rng, kind, cap) {
  const dist = SPECIAL_DIST[kind];
  // Rejection-sample so a clipped tail cannot pile up on `cap`: the whole point
  // is to keep the tail (6+ coins) at the model's rate.
  for (let attempt = 0; attempt < 200; attempt++) {
    let x = rng(), acc = 0;
    for (let i = 0; i < dist.length; i++) { acc += dist[i]; if (x < acc) { if (i <= cap) return i; break; } }
  }
  return Math.min(dist.length - 1, cap);
}
const COIN_IDS = RABBIT_DATA.reelSample
  .flatMap(c => Object.entries(c).filter(([id]) => Number(id) >= 13))
  .flatMap(([id, n]) => new Array(n).fill(Number(id)));

// Measured, not tuned: base EV of the recorded pool divided by base EV of a
// generated grid. A generated grid carries the model's special-symbol count, which
// displaces paying cells; the analytic RTP is quoted for the recorded pool, so wins
// are scaled by this factor to keep generator and pricing model in step.
const SPECIAL_DENSITY = 1.0481;

const pickIdx = (rng, weights) => {
  let x = rng(), acc = 0;
  for (let i = 0; i < weights.length; i++) { acc += weights[i]; if (x < acc) return i; }
  return weights.length - 1;
};

function drawRecordedGrid(rng) {
  // Bootstrap a recorded base spin and keep it verbatim: its wild placement is what
  // produces the recorded big wins, so touching it loses base return. Only the
  // scatter and coin cells are re-drawn, because a 254-spin pool cannot contain a
  // 1-in-82 free-spin trigger and its own special cells are pure sampling noise.
  const grid = BASE_GRIDS[Math.floor(rng() * BASE_GRIDS.length)].slice();
  const free = [];
  for (let i = 0; i < grid.length; i++) {
    const v = grid[i];
    if (v === RABBIT_WILD) continue;
    if (v === 12 || v >= 13) grid[i] = 1 + Math.floor(rng() * 11);
    free.push(i);
  }
  for (let i = free.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [free[i], free[j]] = [free[j], free[i]]; }
  const wantScatter = sampleSpecialCount(rng, 'scatter', free.length);
  const wantCoin = sampleSpecialCount(rng, 'coin', free.length);
  for (let i = 0; i < wantScatter; i++) grid[free[i]] = 12;
  for (let i = 0; i < wantCoin; i++) grid[free[wantScatter + i]] = COIN_IDS[Math.floor(rng() * COIN_IDS.length)];
  return grid;
}

export function rabbitGrid(rng) {
  return drawRecordedGrid(rng);
}

// Full round: base spin, plus free spins or the Rabbit Coin Feature when earned.
export function rabbitDraw(rng, stake, { roundId = '9000000000000000000' } = {}) {
  const s = rabbitStake(stake);
  const random = () => {
    const v = rng();
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v >= 1) throw RangeError('Invalid Fortune Rabbit RNG');
    return v;
  };
  // Per-ways-bet quantum: this machine pays in thirtieths of the total bet.
  const unitCents = s.betCents / RABBIT_PROFILE_FINAL.referenceUnitsPerBet;

  const grid = rabbitGrid(random);
  const base = rabbitWays(grid);
  // A generated grid carries the model's special-symbol count, which displaces a
  // few paying cells and costs ~7% of base return versus the recorded pool. The
  // analytic RTP is quoted for the recorded pool, so the base win is scaled by the
  // measured density factor to keep the two in step. It is measured, not tuned:
  // base EV of the pool / base EV of a generated grid.
  const baseCents = Math.round(base.units * unitCents * SPECIAL_DENSITY);
  const features = [];

  // Rabbit Coin Feature (6+ coins anywhere, base game only).
  let coinCents = 0, coinRun = null;
  if (rabbitCoinTrigger(base.coins)) {
    const seed = new Array(RABBIT_COIN_CELLS).fill(null);
    // Triggering coins carry over to the board. `seedBoard` holds multiplier
    // *slots* (indices into RABBIT_COIN_MULTIPLIERS), not face values, so a coin
    // with symbol id v occupies slot v - 13. Ids without a slot (the recording
    // shows 27 and 28, above the 14 multiplier slots) are dropped rather than
    // clamped: clamping them would turn a rare id into the 500x face.
    const slots = grid.filter(v => v >= 13)
      .map(v => v - 13)
      .filter(slot => slot >= 0 && slot < RABBIT_COIN_MULTIPLIERS.length)
      .slice(0, RABBIT_COIN_CELLS);
    for (let i = 0; i < slots.length; i++) seed[i] = slots[i];
    const run = rabbitCoinFeature({
      seedBoard: seed,
      fillProbability: RABBIT_FILL_PROBABILITY,
      rng: random,
    });
    coinRun = run;
    // The board pays floor(sum of coin face values / 2) x total bet. Verified on
    // the one recorded feature: faces totalled 47 over 13 coins and the spin paid
    // 23x stake. Faces come from the recording's own value distribution.
    const faceSum = run.multipliers.reduce((a, m) => a + m, 0);
    // The board is worth what its faces say; the model prices the same board, and a
    // test asserts the two agree on the mean.
    coinCents = Math.round(Math.floor(faceSum / 2) * s.betCents);
    features.push({ kind: 'coin', steps: run.steps.length, coins: run.multipliers.length, totalMultiplier: run.totalMultiplier, win: coinCents });
  }

  // Free spins (3/4/5 scatters). Retrigger is disabled in this game.
  let fsCents = 0, fsRun = null;
  const award = rabbitFreeSpins(base.scatters);
  if (award > 0) {
    const spins = [];
    for (let i = 0; i < award; i++) {
      const g = rabbitGrid(random);
      const w = rabbitWays(g);
      const mult = RABBIT_FS_MULTIPLIERS[Math.floor(random() * RABBIT_FS_MULTIPLIERS.length)];
      const cents = Math.round(w.units * unitCents * SPECIAL_DENSITY) * (w.units > 0 ? mult : 1);
      spins.push({ grid: g, units: w.units, multiplier: mult, winCents: cents });
      fsCents += cents;
    }
    fsRun = { awarded: award, spins };
    features.push({ kind: 'freeSpins', awarded: award, win: fsCents });
  }

  const totalCents = baseCents + fsCents + coinCents;
  const cash = rabbitCash;
  // The wallet commits one round and then lets the client reveal it step by step,
  // so the round list is built here rather than in the adapter: base spin first,
  // then one step per free spin, then the coin feature if it fired.
  const rounds = [{ mode: 'base', grid, steps: [{ grid, wins: base.wins, win: cash(baseCents / 100) }], win: cash(baseCents / 100) }];
  if (fsRun) {
    for (const spin of fsRun.spins) {
      rounds.push({ mode: 'free', grid: spin.grid, multiplier: spin.multiplier, steps: [{ grid: spin.grid, wins: [], win: cash(spin.winCents / 100) }], win: cash(spin.winCents / 100) });
    }
  }
  if (coinRun) {
    rounds.push({ mode: 'coin', grid, steps: [{ grid, wins: [], win: cash(coinCents / 100) }], win: cash(coinCents / 100) });
  }
  const result = {
    game: RABBIT,
    roundId: String(roundId),
    bet: s.bet,
    betCents: s.betCents,
    totalWinCents: totalCents,
    totalWin: cash(totalCents / 100),
    baseWinCents: baseCents,
    baseWin: cash(baseCents / 100),
    featureWinCents: fsCents + coinCents,
    featureWin: cash((fsCents + coinCents) / 100),
    rounds,
    grid,
    ways: base.wins.map(w => ({
      symbol: w.symbol, reels: w.reels, ways: w.ways, pay: w.pay,
      units: w.units, cells: w.cells, scatter: !!w.scatter,
    })),
    units: base.units,
    coins: base.coins,
    scatters: base.scatters,
    features,
    matchCount: 0,
    cascadeCount: 0,
    fs: fsRun ? { kind: 'freeSpins', awarded: fsRun.awarded, played: fsRun.spins.length, win: cash(fsCents / 100), spins: fsRun.spins } : null,
    model: RABBIT_PROFILE_FINAL.version,
    modelGrade: 'approx',
    approximate: true,
    configuredRtpPct: RABBIT_RTP,
    reportedRtpPct: 96.75,
    rtpBreakdown: RABBIT_MODEL_BREAKDOWN,
    coinRate: RABBIT_COIN_RATE,
    coinFillProbability: RABBIT_FILL_PROBABILITY,
    coinMeanPerCoin: RABBIT_COIN_MEAN_PER_COIN,
    symbolNames: {
      0: 'WILD', 1: 'Денежное дерево', 2: 'Мешок золота', 3: 'Слиток', 4: 'Свиток',
      5: 'Редис', 6: 'Барабан', 7: 'A', 8: 'K', 9: 'Q', 10: 'J', 11: '10',
      12: 'SCATTER', 13: 'RABBIT COIN',
    },
    gridShape: { reels: 5, heights: RABBIT_HEIGHTS, cells: 18 },
  };
  return result;
}

// Adapter for the generic engine: same shape as the other native 21 games.
export function rabbitSpin(rng, bet, opts = {}) {
  if (opts && typeof opts === 'object') {
    for (const k of ['forceFs', 'fs', 'forceBonus', 'buy', 'purchase', 'ante', 'gamble', 'grid', 'stops', 'profile', 'scenario', 'win']) {
      if (opts[k] !== undefined && opts[k] !== false && opts[k] !== 0) throw RangeError('Fortune Rabbit does not accept forced outcomes');
    }
  }
  if (typeof bet !== 'number' || !Number.isFinite(bet) || bet <= 0) throw RangeError('Invalid Fortune Rabbit bet');
  const stake = opts && opts.stake ? opts.stake : { bet };
  return rabbitDraw(rng, stake, { roundId: opts.roundId });
}

export function rabbitBetAllowed(bet) {
  return typeof bet === 'number' && Number.isFinite(bet) && bet > 0 && Math.round(bet * 100) === bet * 100 && Math.round(bet * 100) >= 30;
}
