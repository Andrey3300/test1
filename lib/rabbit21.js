// Fortune Rabbit (KA Gaming) spin generator for the local demo server.
//
// The reels are the game's OWN strips, lifted verbatim from the `startGame`
// payload (lib/rabbit-data21.json): base spins use drs[0..4], free spins use
// drs[5..9]. Nothing is bootstrapped from the recording and nothing is replayed —
// every spin is drawn live from the strips by the server RNG, so every
// combination the machine can produce is reachable and is paid by the rules in
// rabbit-rules21.js.
//
// Mechanics verified against the sanitized 268-spin recording:
//   * ways evaluation, wild nudge and scatter pay reproduce **254/254** base spins
//   * scatter pays in whole bets (pt[12] = 3 / 12 / 50 x total bet)
//   * Rabbit Coin is a normal reel symbol: it blocks a way and pays nothing
//
// The RTP is not a tuning knob. lib/rabbit-model21.js prices these strips in
// closed form; the test suite asserts that a Monte-Carlo run of this generator
// lands on that number.
import {
  rabbitWays, rabbitFreeSpins, rabbitCash, rabbitNudgeMask,
  RABBIT_BASE_STRIPS, RABBIT_FS_STRIPS, RABBIT_HEIGHTS, RABBIT_CELLS,
  RABBIT_FS_MULTIPLIERS, RABBIT_REFERENCE_UNITS_PER_BET,
} from './rabbit-rules21.js';
import { RABBIT_RTP_PCT } from './rabbit-model21.js';

export const RABBIT = '07-fortune-rabbit-ka';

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

export const RABBIT_STRIPS = RABBIT_BASE_STRIPS;

/** One independent stop per reel: the window shows `height` consecutive strip cells. */
function spinReels(rng, strips) {
  const grid = new Array(18).fill(0);
  for (let r = 0; r < RABBIT_HEIGHTS.length; r++) {
    const strip = strips[r], len = strip.length;
    const offset = Math.floor(rng() * len);
    const cells = RABBIT_CELLS[r];
    for (let k = 0; k < cells.length; k++) grid[cells[k]] = strip[(offset + k) % len];
  }
  return grid;
}

export function rabbitGrid(rng) {
  return spinReels(rng, RABBIT_BASE_STRIPS);
}

/**
 * Split a spin's win between its parts in whole cents.
 * A part is `units * betCents / 30`; the parts add up to `total`, the amount the
 * round actually pays, so a client can show every win without drifting from it.
 */
function splitWinCents(wins, betCents, total) {
  if (!wins.length) return [];
  const perBet = RABBIT_REFERENCE_UNITS_PER_BET;
  const numer = wins.map(w => w.units * betCents);
  const parts = numer.map(n => Math.floor(n / perBet));
  let rest = total - parts.reduce((a, b) => a + b, 0);
  // Largest remainder first (ties by position); `rest` can be negative, because
  // `total` is rounded once for the whole spin: the part with the smallest
  // remainder gives the cent back. Every part is then within one cent of
  // `units * betCents / 30`, except on a x3 free spin, where `total` itself is
  // rounded before the multiplier and can sit 1.5c off the exact sum.
  const order = numer.map((n, i) => [n % perBet, i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0; rest > 0; k++, rest--) parts[order[k % order.length][1]]++;
  for (let k = 0; rest < 0; k++, rest++) parts[order[order.length - 1 - (k % order.length)][1]]--;
  return parts;
}

/**
 * One spin as a client has to show it: the drawn grid, the board after the wild
 * nudge, every winning way with its cells, and what each way pays in whole cents.
 * The way amounts add up to the spin's win, so the screen can list them all and
 * still land on the amount the round actually pays.
 */
function spinRound(mode, grid, evaluated, multiplier, winCents, betCents) {
  const parts = splitWinCents(evaluated.wins, betCents * multiplier, winCents);
  const wins = evaluated.wins.map((w, i) => ({
    symbol: w.symbol, reels: w.reels, ways: w.ways, pay: w.pay, units: w.units,
    cells: [...w.cells], scatter: !!w.scatter, winCents: parts[i],
  }));
  const step = {
    grid: [...grid], display: [...evaluated.postNudge], nudge: rabbitNudgeMask(grid),
    wins, multiplier, winCents, win: rabbitCash(winCents / 100),
  };
  return { mode, grid: [...grid], multiplier, winCents, steps: [step], win: rabbitCash(winCents / 100) };
}

export function rabbitDraw(rng, stake, { roundId = '9000000000000000000' } = {}) {
  const s = rabbitStake(stake);
  const random = () => {
    const v = rng();
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v >= 1) throw RangeError('Invalid Fortune Rabbit RNG');
    return v;
  };
  const unitCents = s.betCents / RABBIT_REFERENCE_UNITS_PER_BET;

  const grid = spinReels(random, RABBIT_BASE_STRIPS);
  const base = rabbitWays(grid);
  const baseCents = Math.round(base.units * unitCents);
  const features = [];

  // ---- Free spins: 3/4/5 scatters, 10/20/30 spins, x1/x2/x3 on any winning spin ----
  let fsCents = 0, fsRun = null;
  const award = rabbitFreeSpins(base.scatters);
  if (award > 0) {
    const spins = [];
    for (let i = 0; i < award; i++) {
      const g = spinReels(random, RABBIT_FS_STRIPS);
      const w = rabbitWays(g);
      const mult = RABBIT_FS_MULTIPLIERS[Math.floor(random() * RABBIT_FS_MULTIPLIERS.length)];
      const cents = w.units > 0 ? Math.round(w.units * unitCents) * mult : 0;
      spins.push({ grid: g, evaluated: w, units: w.units, multiplier: mult, winCents: cents });
      fsCents += cents;
    }
    fsRun = { awarded: award, spins };
    features.push({ kind: 'freeSpins', awarded: award, win: fsCents });
  }

  const totalCents = baseCents + fsCents;
  const cash = rabbitCash;

  const rounds = [spinRound('base', grid, base, 1, baseCents, s.betCents)];
  if (fsRun) {
    for (const spin of fsRun.spins) {
      rounds.push(spinRound('free', spin.grid, spin.evaluated, spin.multiplier, spin.winCents, s.betCents));
    }
  }

  return {
    game: RABBIT,
    roundId: String(roundId),
    bet: s.bet,
    betCents: s.betCents,
    totalWinCents: totalCents,
    totalWin: cash(totalCents / 100),
    baseWinCents: baseCents,
    baseWin: cash(baseCents / 100),
    featureWinCents: fsCents,
    featureWin: cash(fsCents / 100),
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
    fs: fsRun ? {
      kind: 'freeSpins', awarded: fsRun.awarded, played: fsRun.spins.length, win: cash(fsCents / 100),
      // Per-spin wins and multipliers; the boards and the ways are in `rounds`.
      spins: fsRun.spins.map(({ grid: g, units, multiplier, winCents }) => ({ grid: g, units, multiplier, winCents })),
    } : null,
    coin: null,
    model: 'native-strips-v1',
    modelGrade: 'native',
    approximate: false,
    reportedRtpPct: Math.round(RABBIT_RTP_PCT * 100) / 100,
    symbolNames: {
      0: 'WILD', 1: 'Денежное дерево', 2: 'Мешок золота', 3: 'Слиток', 4: 'Свиток',
      5: 'Редис', 6: 'Барабан', 7: 'A', 8: 'K', 9: 'Q', 10: 'J', 11: '10',
      12: 'SCATTER', 33: 'RABBIT COIN',
    },
    gridShape: { reels: 5, heights: RABBIT_HEIGHTS, cells: 18 },
  };
}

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
