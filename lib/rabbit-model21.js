// Analytic model of the SAME reels the generator spins.
//
// The old version priced a per-cell marginal approximation; that is not what the
// game does. A spin is one stop per real reel, so the distribution of "how many
// cells on reel r show symbol s" is exactly the count of windows of the strip that
// contain k copies of s. Enumerating those windows gives the true probabilities, and
// the ways rule is then a finite walk over the five reels. Base, scatter, free-spin
// and coin numbers below all come from that single description, so the analytic RTP
// and a Monte-Carlo run of the generator must agree.
import { RABBIT_DATA, RABBIT_HEIGHTS, RABBIT_CELLS, RABBIT_PAYS, RABBIT_PAY_IDS,
  RABBIT_SCATTER, RABBIT_WILD, RABBIT_FS_AWARD, RABBIT_FS_MULTIPLIERS,
  RABBIT_COIN_MIN, RABBIT_COIN_CELLS, RABBIT_COIN_RESPINS, RABBIT_COIN_MEAN_PER_COIN, RABBIT_COIN_MEAN_FACE,
  RABBIT_COIN_MULTIPLIERS } from './rabbit-rules21.js';

export const RABBIT_PROFILE = Object.freeze({
  version: 'rabbit-reels-v2',
  targetRtp: 0.9675,
  acceptedRtpBand: Object.freeze([0.95, 0.97]),
  referenceUnitsPerBet: 30,
  fillProbability: 0.1,
  fsMultiplierWeights: Object.freeze([1, 1, 1]),
});

const STRIPS = (RABBIT_DATA.strips?.reels || []).map(r => [...r]);
if (STRIPS.length !== RABBIT_HEIGHTS.length) throw Error('Rabbit strips missing');
export const RABBIT_REELS = Object.freeze(STRIPS.map(r => Object.freeze([...r])));

const PAYING = RABBIT_PAY_IDS.filter(s => s !== RABBIT_SCATTER);

// Per-reel outcome for a paying symbol. A window either contains a wild (the whole
// reel nudges to wild, so the reel matches with way multiplicity = its height and
// shows no symbol cells), shows k>0 copies, or shows none. Counted exactly over the
// strip's 120 windows: this is what a real reel does, not a per-cell approximation.
function windowOutcome(r, symbol) {
  const strip = STRIPS[r], h = RABBIT_HEIGHTS[r], L = strip.length;
  let wild = 0;
  const counts = new Array(h + 1).fill(0);
  for (let off = 0; off < L; off++) {
    let hasWild = false, hits = 0;
    for (let j = 0; j < h; j++) {
      const v = strip[(off + j) % L];
      if (v === RABBIT_WILD) hasWild = true;
      else if (v === symbol) hits++;
    }
    if (hasWild) wild++; else counts[hits]++;
  }
  return { wild: wild / L, counts: counts.map(c => c / L) };
}

// Expected units for one paying symbol: walk the five reels. A wild reel matches with
// multiplicity = height, a reel showing k>0 copies matches with multiplicity k, and a
// reel showing none ends the run. Three or more covered reels pay.
function symbolUnits(symbol) {
  const D = STRIPS.map((_, r) => windowOutcome(r, symbol));
  const pay = RABBIT_PAYS[symbol];
  let ev = 0;
  const walk = (r, covered, ways, prob) => {
    if (r === STRIPS.length || covered === 5) {
      if (covered >= 3) ev += prob * pay[Math.min(covered, 5) - 1] * ways;
      return;
    }
    const { wild, counts } = D[r];
    if (wild > 0) walk(r + 1, covered + 1, ways * RABBIT_HEIGHTS[r], prob * wild);
    for (let k = 1; k < counts.length; k++) {
      if (counts[k] > 0) walk(r + 1, covered + 1, ways * k, prob * counts[k]);
    }
    if (counts[0] > 0 && covered >= 3) ev += prob * counts[0] * pay[Math.min(covered, 5) - 1] * ways;
  };
  walk(0, 0, 1, 1);
  return ev;
}

export const RABBIT_SYMBOL_UNITS = Object.freeze(PAYING.map(s => symbolUnits(s)));
export const RABBIT_BASE_UNITS = RABBIT_SYMBOL_UNITS.reduce((a, b) => a + b, 0);

// Count distribution of a special symbol inside one reel's window. A window showing a
// wild shows no scatter/coin of its own (the nudge covers the reel).
function windowDist(r, match) {
  const strip = STRIPS[r], h = RABBIT_HEIGHTS[r], L = strip.length;
  const dist = new Array(h + 1).fill(0);
  for (let off = 0; off < L; off++) {
    let k = 0;
    for (let j = 0; j < h; j++) {
      if (match(strip[(off + j) % L])) k++;
    }
    // A wild only affects LINE wins (it nudges over the paying symbols). Scatters and
    // coins still count in the window: the evaluator reads them off the pre-nudge grid,
    // and a wild sharing a window with a scatter does not remove it.
    dist[k]++;
  }
  return dist.map(c => c / L);
}

// Whole-grid count distribution of a special symbol: convolve the per-reel windows.
function gridCountDist(match) {
  let acc = [1];
  for (let r = 0; r < STRIPS.length; r++) {
    const d = windowDist(r, match);
    const next = new Array(acc.length + d.length - 1).fill(0);
    for (let i = 0; i < acc.length; i++) for (let j = 0; j < d.length; j++) next[i + j] += acc[i] * d[j];
    acc = next;
  }
  return acc;
}
export const RABBIT_SCATTER_COUNTS = Object.freeze(gridCountDist(v => v === RABBIT_SCATTER));
export const RABBIT_COIN_COUNTS = Object.freeze(gridCountDist(v => v >= RABBIT_COIN_MIN));

const scatterDist = RABBIT_SCATTER_COUNTS;
const coinDist = RABBIT_COIN_COUNTS;

export const RABBIT_SCATTER_PROBS = Object.freeze({
  p3: scatterDist[3] || 0,
  p4: scatterDist[4] || 0,
  p5: scatterDist.slice(5).reduce((a, b) => a + b, 0),
});
export const RABBIT_SCATTER_UNITS = (() => {
  const pay = RABBIT_PAYS[RABBIT_SCATTER];
  let ev = 0;
  for (let n = 3; n < scatterDist.length; n++) ev += (scatterDist[n] || 0) * (pay[Math.min(n, 5) - 1] || 0);
  return ev;
})();
export const RABBIT_COIN_PROBS = Object.freeze({
  trigger: coinDist.slice(RABBIT_DATA.features.coinTrigger).reduce((a, b) => a + b, 0),
  byCount: Object.freeze(coinDist.map((p, n) => Object.freeze({ n, p })).filter(x => x.n >= RABBIT_DATA.features.coinTrigger && x.p > 0)),
});

// Free spins: the award for 3/4/5 scatters, each free spin paying the base game with
// a uniformly random x1/x2/x3 multiplier.
const fsMulMean = RABBIT_FS_MULTIPLIERS.reduce((a, b) => a + b, 0) / RABBIT_FS_MULTIPLIERS.length;
export const RABBIT_FS_MULTIPLIER_MEAN = fsMulMean;
export const RABBIT_FS_UNITS = (() => {
  const award = n => RABBIT_FS_AWARD[Math.min(n, RABBIT_FS_AWARD.length - 1)];
  let ev = 0;
  for (let n = 3; n < scatterDist.length; n++) ev += (scatterDist[n] || 0) * award(n) * RABBIT_BASE_UNITS * fsMulMean;
  return ev;
})();

// Rabbit Coin: the triggering coins stay on a 15-cell board and three respins run,
// each resetting when at least one coin lands. The board pays floor(sum of faces / 2).
const binom = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; };
export function rabbitCoinFeatureExpectation(fillProbability) {
  if (!(fillProbability >= 0 && fillProbability < 1)) throw RangeError('Invalid fill probability');
  const n = RABBIT_COIN_CELLS, R = RABBIT_COIN_RESPINS, meanCoin = RABBIT_COIN_MEAN_PER_COIN;
  const memo = new Map();
  const value = (filled, left) => {
    if (filled >= n || left <= 0) return 0;
    const key = filled * 16 + left;
    if (memo.has(key)) return memo.get(key);
    const free = n - filled;
    let ev = 0;
    for (let k = 0; k <= free; k++) {
      const q = binom(free, k) * Math.pow(fillProbability, k) * Math.pow(1 - fillProbability, free - k);
      if (q === 0) continue;
      ev += q * (k > 0 ? k * meanCoin + value(filled + k, R) : value(filled, left - 1));
    }
    memo.set(key, ev);
    return ev;
  };
  // The triggering coins are already on the board and are paid with the rest.
  const triggerCoins = RABBIT_DATA.features.coinTrigger;
  const boardFaces = triggerCoins * RABBIT_COIN_MEAN_FACE;
  return { meanUnits: value(triggerCoins, R) + boardFaces, meanCoin, triggerCoins };
}

export const RABBIT_FILL_PROBABILITY = 0.1;
export const RABBIT_COIN_EXPECTATION = Object.freeze(rabbitCoinFeatureExpectation(RABBIT_FILL_PROBABILITY));
export const RABBIT_COIN_UNITS = RABBIT_COIN_PROBS.trigger * RABBIT_COIN_EXPECTATION.meanUnits;
export const RABBIT_EXPECTED_UNITS = RABBIT_BASE_UNITS + RABBIT_SCATTER_UNITS + RABBIT_FS_UNITS + RABBIT_COIN_UNITS;
export const RABBIT_EXPECTED_RTP = RABBIT_EXPECTED_UNITS / RABBIT_PROFILE.referenceUnitsPerBet;
export const RABBIT_RTP_PCT = RABBIT_EXPECTED_RTP * 100;
export const RABBIT_RTP_BREAKDOWN = Object.freeze({
  base: RABBIT_BASE_UNITS / RABBIT_PROFILE.referenceUnitsPerBet,
  scatter: RABBIT_SCATTER_UNITS / RABBIT_PROFILE.referenceUnitsPerBet,
  freeSpins: RABBIT_FS_UNITS / RABBIT_PROFILE.referenceUnitsPerBet,
  coin: RABBIT_COIN_UNITS / RABBIT_PROFILE.referenceUnitsPerBet,
});
export const RABBIT_PROFILE_FINAL = Object.freeze({ ...RABBIT_PROFILE, fillProbability: RABBIT_FILL_PROBABILITY });
if (!(RABBIT_EXPECTED_RTP > 0 && Number.isFinite(RABBIT_EXPECTED_RTP))) throw Error('Rabbit model failed to produce a finite RTP');
export { RABBIT_FS_AWARD };
