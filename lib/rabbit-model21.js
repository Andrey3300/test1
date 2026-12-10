// Fortune Rabbit (KA Gaming) — exact analytic model of the native strips.
//
// No RNG and no sampling. The five reels are independent, each reel is a finite
// strip, and a stop shows `height` consecutive cells of it. Every component of
// the return is therefore a closed-form sum over the strips in
// rabbit-data21.json, so the RTP the game quotes is a property of the strips and
// not a tuning knob. lib/rabbit21.js draws from the same strips, and the test
// suite asserts that a Monte-Carlo run of the generator lands on these numbers.
//
// Model (as shipped):
//   * base spin  — drs[0..4], one independent stop per reel, wild nudge, ways
//   * Rabbit Coin — a normal reel symbol (strip id 33): it blocks a way and pays
//     nothing. It does NOT start a respin feature: on these strips six coins
//     land about once in 17 spins, which no coin board could pay for.
//   * free spins — 3/4/5 scatters pay 3x/12x/50x the total bet and award
//     10/20/30 spins on drs[5..9]; every winning free spin is multiplied by a
//     uniform x1/x2/x3. No retrigger.
import {
  RABBIT_BASE_STRIPS, RABBIT_FS_STRIPS, RABBIT_HEIGHTS, RABBIT_PAYS,
  RABBIT_WILD, RABBIT_SCATTER, RABBIT_COIN_SYMBOL, RABBIT_COIN_ID_MIN, RABBIT_COIN_ID_MAX,
  RABBIT_FS_AWARD, RABBIT_FS_MULTIPLIERS, RABBIT_REFERENCE_UNITS_PER_BET, rabbitScatterUnits,
} from './rabbit-rules21.js';

const isCoin = v => v === RABBIT_COIN_SYMBOL || (v >= RABBIT_COIN_ID_MIN && v <= RABBIT_COIN_ID_MAX);

/** Window statistics of one reel over every stop of its strip. */
function reelProfile(strip, height) {
  const stops = strip.length;
  const mean = new Array(12).fill(0); // E[copies of symbol s in the window, after the nudge]
  const miss = new Array(12).fill(0); // P[no copy of symbol s in the window]
  const scatter = new Array(height + 1).fill(0); // P[k scatters in the window]
  const coin = new Array(height + 1).fill(0); // P[k coins in the window]
  for (let o = 0; o < stops; o++) {
    const count = new Array(12).fill(0);
    let wild = false, sc = 0, co = 0;
    for (let k = 0; k < height; k++) {
      const v = strip[(o + k) % stops];
      if (v === RABBIT_WILD) wild = true;
      else if (v === RABBIT_SCATTER) sc++;
      else if (isCoin(v)) co++;
      else if (v >= 1 && v <= 11) count[v]++;
    }
    for (let s = 1; s <= 11; s++) {
      // A wild anywhere on the reel nudges the whole reel to wild.
      const m = wild ? height : count[s];
      mean[s] += m / stops;
      if (m === 0) miss[s] += 1 / stops;
    }
    scatter[sc] += 1 / stops;
    coin[co] += 1 / stops;
  }
  return { stops, mean, miss, scatter, coin };
}

function convolve(dists) {
  let out = [1];
  for (const d of dists) {
    const next = new Array(out.length + d.length - 1).fill(0);
    for (let i = 0; i < out.length; i++) for (let j = 0; j < d.length; j++) next[i + j] += out[i] * d[j];
    out = next;
  }
  return out;
}

/**
 * Expected ways win per spin, in units (1/30 of the total bet).
 * Reels are independent, so the expectation of the product of the per-reel
 * multiplicities factorises; the first reel that misses the symbol ends the way.
 */
function lineUnits(profiles) {
  let units = 0;
  for (let s = 1; s <= 11; s++) {
    const pay = RABBIT_PAYS[s];
    let ways = 1; // product of E[copies] over the reels that carry the symbol
    for (let r = 0; r < profiles.length; r++) {
      // reel r is the first one without the symbol: the way is r reels long
      if (r >= 3) units += (pay[r - 1] || 0) * ways * profiles[r].miss[s];
      ways *= profiles[r].mean[s];
    }
    units += (pay[4] || 0) * ways; // all five reels carry it
  }
  return units;
}

/** Expected scatter win per spin, in units (pt[12] is quoted in whole bets). */
function scatterUnits(profiles) {
  const p = convolve(profiles.map(r => r.scatter));
  let units = 0;
  for (let k = 3; k < p.length; k++) units += rabbitScatterUnits(k) * p[k];
  return units;
}

const profile = strips => strips.map((strip, i) => reelProfile(strip, RABBIT_HEIGHTS[i]));
const base = profile(RABBIT_BASE_STRIPS);
const free = profile(RABBIT_FS_STRIPS);

const baseLines = lineUnits(base);
const baseScatter = scatterUnits(base);
const freeSpinUnits = lineUnits(free) + scatterUnits(free);
const meanMultiplier = RABBIT_FS_MULTIPLIERS.reduce((a, b) => a + b, 0) / RABBIT_FS_MULTIPLIERS.length;

const baseScatterDist = convolve(base.map(r => r.scatter));
let freeSpinsUnits = 0, freeSpinsTrigger = 0;
for (let k = 3; k < baseScatterDist.length; k++) {
  const award = RABBIT_FS_AWARD[Math.min(k, RABBIT_FS_AWARD.length - 1)];
  freeSpinsUnits += baseScatterDist[k] * award * meanMultiplier * freeSpinUnits;
  freeSpinsTrigger += baseScatterDist[k];
}

const baseCoinDist = convolve(base.map(r => r.coin));
const coinsPerSpin = baseCoinDist.reduce((n, p, k) => n + k * p, 0);
const sixCoins = baseCoinDist.reduce((n, p, k) => (k >= 6 ? n + p : n), 0);

const UNITS = RABBIT_REFERENCE_UNITS_PER_BET;

/** Expected units won per paid spin, lines plus scatter (free spins excluded). */
export const RABBIT_BASE_UNITS = baseLines + baseScatter;
/** Expected units won per free spin before the multiplier. */
export const RABBIT_FREE_SPIN_UNITS = freeSpinUnits;

/** Components of the return as fractions of the total bet. */
export const RABBIT_RTP_BREAKDOWN = Object.freeze({
  base: baseLines / UNITS,
  scatter: baseScatter / UNITS,
  freeSpins: freeSpinsUnits / UNITS,
  coin: 0,
});

/** Exact RTP of the shipped strips, in percent. */
export const RABBIT_RTP_PCT = (baseLines + baseScatter + freeSpinsUnits) / UNITS * 100;

/** How often the features occur on the base strips. */
export const RABBIT_TRIGGER_ODDS = Object.freeze({
  freeSpins: freeSpinsTrigger,
  sixCoins,
});
export const RABBIT_COINS_PER_SPIN = coinsPerSpin;
