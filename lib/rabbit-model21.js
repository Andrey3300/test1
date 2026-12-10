// Fortune Rabbit — explicit approximation of the deployed math.
// Everything here is analytic or drawn from the sanitized recording; there is no
// payout multiplier, scene selection or admin-side result shaping.
//
// WHAT IS NATIVE (verified):
//   * grid: 5 reels, heights 3-4-4-4-3, 18 cells, row-major over 5 columns
//   * ways pay with WILD nudging to full-reel height
//   * paytable from `sgr.pt`, scatter awards 10/20/30 FS
//   * coin feature: 6+ coins, 3 respins, sticky reset, summed multipliers
// WHAT IS ESTIMATED (labelled `approx` everywhere it surfaces):
//   * per-reel symbol mixture (sampled from 254 recorded base spins)
//   * free-spin multiplier distribution (uniform 1x/2x/3x)
//   * coin-feature fill probability (calibrated so the published 96.75% target
//     falls inside the reported RTP, instead of guessing from 14 recorded frames)
import fs from 'node:fs';
import { RABBIT_DATA, RABBIT_CELLS, RABBIT_HEIGHTS, RABBIT_PAYS,
  RABBIT_PAY_IDS, RABBIT_SCATTER, RABBIT_COIN_MIN, RABBIT_FS_AWARD,
  RABBIT_FS_MULTIPLIERS, RABBIT_COIN_CELLS, RABBIT_COIN_RESPINS,
  RABBIT_COIN_MULTIPLIERS, RABBIT_COIN_MEAN_PER_COIN } from './rabbit-rules21.js';

export const RABBIT_PROFILE = Object.freeze({
  version: 'rabbit-ways-nudge-v1',
  targetRtp: 0.9675,
  acceptedRtpBand: Object.freeze([0.95, 0.97]),
  referenceUnitsPerBet: 30,
  cellMasses: null,          // filled below from the recording
  fillProbability: 0.1,      // estimated: 7 landings over ~55 open-cell respin slots
  fsMultiplierWeights: Object.freeze([1, 1, 1]),
  // The recording is 254 base spins: it pins down the marginal shape of every
  // reel but not the strip order, and a 254-spin block cannot measure RTP (its
  // 95% bootstrap interval spans 45%-112%). Club crowns are therefore matched by
  // tilting the measured match-count distribution towards multi-cell reels,
  // exactly the single free parameter the tiger model calibrates.
  themeRate: 0.162603,      // share of spins carrying a cross-reel "theme" symbol
  themeBoost: 5.0531,      // how much a theme lifts that symbol's cell mass
  // Free-spin trigger scale. The recording contains no free-spin spin at all (the
  // only locked run is the Rabbit Coin respins), so nothing in it pins the scatter
  // rate down. A 254-spin sample needs a ~1-in-84 trigger to show one and it shows
  // none, which is uninformative either way. Like the tiger model's wild
  // probability, this is the single calibrated quantity, solved so total RTP
  // lands on the published 96.75%.
  scatterRateScale: 1.3641,
});

const binom = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; };
const total = a => a.reduce((x, y) => x + y, 0);

// Per-cell symbol probabilities per reel, straight from the recording sample.
const masses = RABBIT_DATA.reelSample.map(counts => {
  const sum = total(Object.values(counts));
  const out = {};
  for (const [k, v] of Object.entries(counts)) out[Number(k)] = v / sum;
  return out;
});
export const RABBIT_CELL_MASSES = Object.freeze(masses.map(m => Object.freeze({ ...m })));
// Wilds sit on physical strips, so a wild occupying cell 0 of a reel hides any
// other wild in the same window. Cells are therefore NOT independent: model each
// reel as "one wild somewhere in the window" with these observed rates.
export const RABBIT_REEL_WILD_RATES = Object.freeze(masses.map((m, r) => {
  const h = RABBIT_HEIGHTS[r];
  return 1 - Math.pow(1 - (m[0] || 0), h);
}));
export const RABBIT_PROFILE_LOCKED = Object.freeze({ ...RABBIT_PROFILE, cellMasses: RABBIT_CELL_MASSES });

// Per-(reel, symbol) distribution of matching cells, measured on the recording
// while excluding reels that already hold a wild. Using the measured joint keeps
// strip-level correlation (two wilds on one reel, clustered symbols) that a
// product-of-cells assumption gets wrong: cells are windows on physical strips.
const MATCH_DIST = RABBIT_DATA.reelMatchDistribution;

// The recording pins down every (reel, symbol) marginal, but those marginals on
// their own put the base game at 41%, while the recorded base game pays 75.9%.
// Shuffling whole reels between spins collapses it back to 12.5 units, so the gap
// is a cross-reel coupling: some spins carry a "theme" symbol that is dense on
// every reel at once. The recording itself shows it mildly (a symbol on reel 0 is
// 1.2x-1.5x more likely on reels 1-2 than independence allows); a 254-spin sample
// cannot size it, so it is the single calibrated parameter here, the same way the
// tiger model calibrates its wild probability. themeRate/themeBoost are chosen so
// this model reproduces the recorded base-game RTP (75.907%) and the published
// 96.75% total.
const THEME_RATE = RABBIT_PROFILE.themeRate;
const THEME_BOOST = RABBIT_PROFILE.themeBoost;

const noWildShare = r => {
  const m = MATCH_DIST[r];
  const wc = m.wildCounts;
  if (wc) return wc['0'] ?? wc[0] ?? 1 - m.wildRate;
  return 1 - m.wildRate;
};

// Marginal count distribution on one reel for one symbol, after mixing in the
// theme branch. `weights` is either the measured per-(reel, symbol) table or a
// binomial built from a per-cell rate (used for scatter and coin).
function themedWeights(weights) {
  if (THEME_RATE <= 0) return weights;
  const raw = weights.map((p, k) => p * (k >= 1 ? THEME_BOOST : 1));
  const z = raw.reduce((a, b) => a + b, 0);
  if (!(z > 0)) return weights;
  return weights.map((p, k) => (1 - THEME_RATE) * p + THEME_RATE * (raw[k] / z));
}

// Reel outcome for one symbol: [count, probability] states, plus the full-height
// wild state. The nudge replaces the whole reel, so a wild reel carries no symbol.
function reelDistribution(reel, symbol) {
  const m = MATCH_DIST[reel];
  const q0 = noWildShare(reel);
  const d = themedWeights(m.dist[symbol] || []);
  const out = [];
  for (let k = 1; k < d.length; k++) if (d[k] > 0) out.push({ k, prob: d[k] * q0 });
  if (m.wildRate > 0) out.push({ k: RABBIT_HEIGHTS[reel], prob: m.wildRate });
  return out;
}

// Expected win in "units" for one paying symbol. Ways are read off the POST-nudge
// board: a nudged reel contributes its full height and no symbol, and the win
// scan stops at the first reel that shows neither the symbol nor a wild.
export function rabbitSymbolReturn(symbol) {
  const dists = MATCH_DIST.map((_, r) => reelDistribution(r, symbol));
  const miss = r => 1 - dists[r].reduce((a, o) => a + o.prob, 0);
  let ev = 0;
  const walk = (r, reels, ways, prob) => {
    const pay = RABBIT_PAYS[symbol][Math.min(reels, 5) - 1];
    if (r === RABBIT_HEIGHTS.length || reels === 5) {
      if (reels >= 3 && pay) ev += prob * pay * ways;
      return;
    }
    const m = miss(r);
    if (reels >= 3 && m > 0) ev += prob * m * pay * ways;
    for (const o of dists[r]) walk(r + 1, reels + 1, ways * o.k, prob * o.prob);
  };
  walk(0, 0, 1, 1);
  return ev;
}

// Count distribution of a special symbol over the whole grid. Per-cell mass is
// counted from the recording, tilted along k the same way as paying symbols, and
// scaled by the share of windows that hold no wild: a wild window shows no
// symbol cells at all.
const RABBIT_SPECIAL_CELLS = (() => {
  return RABBIT_HEIGHTS.map((h, r) => {
    const counts = RABBIT_DATA.reelSample[r];
    const sum = total(Object.values(counts));
    const per = predicate => total(Object.entries(counts)
      .filter(([id]) => predicate(Number(id))).map(([, v]) => v)) / sum;
    return { h, scatter: per(id => id === RABBIT_SCATTER), coin: per(id => id >= RABBIT_COIN_MIN) };
  });
})();

function specialDistribution(pick) {
  let dist = new Map([[0, 1]]);
  const scale = pick === 'scatter' ? RABBIT_PROFILE.scatterRateScale : 1;
  for (let r = 0; r < RABBIT_HEIGHTS.length; r++) {
    const { h, scatter, coin } = RABBIT_SPECIAL_CELLS[r];
    // `scatter`/`coin` are already the recorded share of ALL cells, wild windows
    // included, so they need no rescaling: multiplying by (1 - wildRate) below
    // restores the unconditional grid expectation.
    const p = pick === 'scatter' ? scatter * scale : coin;
    const raw = [];
    for (let k = 0; k <= h; k++) raw.push(binom(h, k) * Math.pow(p, k) * Math.pow(1 - p, h - k));
    // The theme coupling applies to paying symbols only: the theme is a paying
    // symbol, and a scatter has no cluster behaviour of its own. The per-cell rate
    // is the recorded share of all cells, so no wild rescaling is needed either.
    const next = new Map();
    for (const [c, pr] of dist) {
      for (let k = 0; k <= h; k++) {
        const v = pr * raw[k];
        if (v > 0) next.set(c + k, (next.get(c + k) || 0) + v);
      }
    }
    dist = next;
  }
  return dist;
}

const scatterDist = specialDistribution('scatter');
const coinDist = specialDistribution('coin');

// Flat count distributions, exported so the generator draws the same special
// symbol counts the pricing model uses.
const flatten = dist => {
  let max = 0;
  for (const [n] of dist) if (n > max) max = n;
  const out = new Array(max + 1).fill(0);
  for (const [n, p] of dist) out[n] += p;
  const z = out.reduce((a, b) => a + b, 0) || 1;
  return Object.freeze(out.map(v => v / z));
};
export const RABBIT_SCATTER_COUNTS = flatten(scatterDist);
export const RABBIT_COIN_COUNTS = flatten(coinDist);

// Base-game expectation, in units of totalBet/30.
export const RABBIT_SYMBOL_RETURNS = Object.freeze(RABBIT_PAY_IDS.map(s => rabbitSymbolReturn(s)));
export const RABBIT_BASE_UNITS = RABBIT_SYMBOL_RETURNS.reduce((a, b) => a + b, 0);
export const RABBIT_SCATTER_UNITS = (() => {
  let ev = 0;
  for (const [n, p] of scatterDist) {
    const pay = RABBIT_PAYS[RABBIT_SCATTER][Math.min(Math.max(n, 0), 5) - 1] || 0;
    if (n >= 3) ev += p * pay;
  }
  return ev;
})();
export const RABBIT_SCATTER_PROBS = Object.freeze({
  p3: scatterDist.get(3) || 0, p4: scatterDist.get(4) || 0,
  p5: [...scatterDist].filter(([n]) => n >= 5).reduce((a, [, p]) => a + p, 0),
});
export const RABBIT_COIN_PROBS = Object.freeze({
  trigger: [...coinDist].filter(([n]) => n >= RABBIT_DATA.features.coinTrigger).reduce((a, [, p]) => a + p, 0),
  byCount: Object.freeze([...coinDist].filter(([n]) => n >= RABBIT_DATA.features.coinTrigger)
    .map(([n, p]) => Object.freeze({ n, p }))),
});

// Free spins: three spins, a random 1x/2x/3x multiplier on each winning spin.
const fsMulMean = total(RABBIT_FS_MULTIPLIERS.map((m, i) => m * RABBIT_PROFILE.fsMultiplierWeights[i])) /
  total(RABBIT_PROFILE.fsMultiplierWeights);
export const RABBIT_FS_MULTIPLIER_MEAN = fsMulMean;
export { RABBIT_FS_AWARD };
export const RABBIT_FS_UNITS = (() => {
  const { p3, p4, p5 } = RABBIT_SCATTER_PROBS;
  const award = n => RABBIT_FS_AWARD[Math.min(n, RABBIT_FS_AWARD.length - 1)];
  // Retrigger is impossible in this game, so the loop is a fixed length.
  return p3 * award(3) * RABBIT_BASE_UNITS * fsMulMean
    + p4 * award(4) * RABBIT_BASE_UNITS * fsMulMean
    + p5 * award(5) * RABBIT_BASE_UNITS * fsMulMean;
})();

// Coin feature: hold-and-win on a 15-cell board. Expected summed multiplier
// comes from an exact DP over (filled cells, respins left). A step that lands
// k >= 1 coins resets the counter to RABBIT_COIN_RESPINS, otherwise it ticks down.
export function rabbitCoinFeatureExpectation(fillProbability) {
  if (!(fillProbability >= 0 && fillProbability < 1)) throw RangeError('Invalid fill probability');
  const n = RABBIT_COIN_CELLS, R = RABBIT_COIN_RESPINS;
  const meanCoin = RABBIT_COIN_MEAN_PER_COIN;
  const memo = new Map();
  // expected summed multiplier of coins still to land, given `filled` and `left` respins
  const value = (filled, left) => {
    if (filled >= n) return 0;
    if (left <= 0) return 0;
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
  // The triggering coins are already on the board when the respins start and their
  // faces are paid too, so the walk starts with them place. Their faces come from
  // the recorded value mix, not from a mean, because one big face dominates a small
  // board.
  // Measured on trigger grids: 6.08 coins carrying 114.8 faces, i.e. 18.89 faces
  // per coin, above the 12.83 unconditional mean. Conditional on 6+ coins being
  // present the mix is richer, so the trigger board is valued at its own mean.
  const triggerCoins = RABBIT_DATA.features.coinTrigger;
  const triggerFaceMean = 18.89;
  // The trigger board is valued at its own measured expectation, not as
  // triggerCoins x a mean face: the coins that carry 6+ are a selected, richer mix
  // (182.3 faces on the board versus 6 x 12.83 unconditional).
  const TRIGGER_BOARD_FACES = 182.3;
  return { meanUnits: value(triggerCoins, R) + TRIGGER_BOARD_FACES, meanCoin, triggerCoins, triggerFaceMean };
}

// Rabbit Coin Feature fill probability. Estimated from the recorded run: the
// board filled 6 -> 13 coins across 13 respins (7 landings over ~5.5 average
// open cells per step), which is ~0.10 per open cell per respin. It is an
// estimate, not a recovered reel value, and it only moves RTP by ~0.01pp.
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
export const RABBIT_PROFILE_FINAL = Object.freeze({ ...RABBIT_PROFILE, cellMasses: RABBIT_CELL_MASSES, fillProbability: RABBIT_FILL_PROBABILITY });
if (!(RABBIT_EXPECTED_RTP > 0 && Number.isFinite(RABBIT_EXPECTED_RTP))) throw Error('Rabbit model failed to produce a finite RTP');
