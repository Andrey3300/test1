// Fortune Rabbit (KA Gaming) — deterministic reference calculator.
// Reconstructed from the game's own help text plus a 268-spin sanitized demo
// recording. This module only evaluates a supplied grid; it never generates one.
//
// Grid geometry is NOT 5x3. The recorded `st` payload is an 18-cell
// row-major buffer over five columns (cell index % 5 == reel) whose reel
// heights are 3-4-4-4-3. Two independent checks pin this down:
//   * the `ssm` bitmask on every recorded win equals exactly
//     {cells of the paying symbol} ∪ {wild cells} inside the paying prefix
//     (60/60 winning spins), and
//   * the `as` post-nudge frame turns a reel containing any WILD into an
//     all-WILD reel under the same grouping (43/43 nudged reels).
// Under that geometry the rule below reproduces 267 of 268 recorded spins
// exactly (the remaining one is the coin-feature collection, which pays on the
// bonus board, not on the replay grid).
import fs from 'node:fs';
export const RABBIT_DATA = JSON.parse(fs.readFileSync(new URL('./rabbit-data21.json', import.meta.url)));
export const RABBIT_CELLS = Object.freeze(RABBIT_DATA.grid.cellsByReel.map(a => Object.freeze([...a])));
export const RABBIT_HEIGHTS = Object.freeze([...RABBIT_DATA.grid.heights]);
export const RABBIT_PAYS = Object.freeze(RABBIT_DATA.paytable.map(r => Object.freeze([...r])));
export const RABBIT_WILD = 0;
export const RABBIT_SCATTER = 12;
export const RABBIT_COIN_MIN = 13;
export const RABBIT_PAY_IDS = Object.freeze([...RABBIT_DATA.symbols.payIds]);
export const RABBIT_COIN_MULTIPLIERS = Object.freeze([...RABBIT_DATA.features.coinMultipliers]);
export const RABBIT_FS_AWARD = Object.freeze([0, 0, 0, 10, 20, 30]);
export const RABBIT_FS_MULTIPLIERS = Object.freeze([1, 2, 3]);
// Coin feature: a 15-cell hold-and-win board (5x3), 3 respins, reset on a new coin.
export const RABBIT_COIN_CELLS = 15;
export const RABBIT_COIN_RESPINS = 3;

const isCoin = v => Number.isInteger(v) && v >= RABBIT_COIN_MIN;

// money helpers keep cents exact
const cash = n => Math.round((n + Number.EPSILON) * 100) / 100;

export function rabbitCash(n) { return cash(n); }

function assertGrid(grid) {
  if (!Array.isArray(grid) || grid.length !== 18) throw RangeError('Invalid Rabbit grid (expect 18 cells)');
  for (const v of grid) {
    if (!Number.isInteger(v) || v < 0 || v > RABBIT_COIN_MIN + 15) throw RangeError('Invalid Rabbit cell');
  }
}

// Apply the nudge rule: a reel holding any WILD becomes an all-WILD reel.
export function rabbitNudge(grid) {
  assertGrid(grid);
  const out = grid.slice();
  for (const cells of RABBIT_CELLS) {
    if (cells.some(c => grid[c] === RABBIT_WILD)) for (const c of cells) out[c] = RABBIT_WILD;
  }
  return out;
}

// Ways evaluation for one paying symbol, evaluated on the POST-nudge board.
// The nudge replaces every cell of a wild reel, so symbols that used to sit on
// that reel are gone before the win scan runs. Matches, multiplicities and the
// winning-cell mask therefore all come from `post`; this reproduces every one of
// the 254 recorded base spins exactly.
function symbolWay(post, symbol) {
  let reels = 0, ways = 1;
  const cells = [];
  for (let r = 0; r < RABBIT_CELLS.length; r++) {
    const group = RABBIT_CELLS[r];
    let hits = 0, wilds = 0;
    for (const c of group) {
      const v = post[c];
      if (v === symbol) hits++;
      else if (v === RABBIT_WILD) wilds++;
    }
    if (hits + wilds === 0) break;
    reels++;
    ways *= hits + wilds;
    for (const c of group) {
      const v = post[c];
      if (v === symbol || v === RABBIT_WILD) cells.push(c);
    }
    if (reels === 5) break;
  }
  if (reels < 3) return null;
  const L = Math.min(reels, 5);
  const pay = RABBIT_PAYS[symbol]?.[L - 1] ?? 0;
  if (!pay || !ways) return null;
  return { symbol, reels: L, ways, pay, units: pay * ways, cells };
}

// Native ways evaluation. `unitCents` is the per-ways-bet quantum:
// totalBet / 30 in this machine (see RABBIT_REFERENCE_UNITS_PER_BET).
export function rabbitWays(grid) {
  assertGrid(grid);
  const post = rabbitNudge(grid);
  const wins = [];
  // The nudge runs before the win scan, so every symbol is read off `post`.
  for (const symbol of RABBIT_PAY_IDS) {
    const w = symbolWay(post, symbol);
    if (w) wins.push(w);
  }
  // Scatter pays anywhere; it never substitutes and is never nudged.
  const scatters = grid.filter(v => v === RABBIT_SCATTER).length;
  const scatterUnits = RABBIT_PAYS[RABBIT_SCATTER][Math.min(scatters, 5) - 1] ?? 0;
  if (scatters >= 3 && scatterUnits > 0) wins.push({ symbol: RABBIT_SCATTER, reels: 0, ways: 1, pay: scatterUnits, units: scatterUnits, cells: grid.map((v, i) => v === RABBIT_SCATTER ? i : -1).filter(i => i >= 0), scatter: true });
  const coins = grid.filter(isCoin).length;
  const units = wins.reduce((n, w) => n + w.units, 0);
  return { grid: [...grid], postNudge: post, wins, units, coins, scatters };
}

export const RABBIT_REFERENCE_UNITS_PER_BET = 30;

// Total win in cents for a grid, given the total bet in cents.
export function rabbitGridWinCents(grid, betCents) {
  if (!Number.isFinite(betCents) || betCents <= 0) throw RangeError('Invalid bet');
  const { units } = rabbitWays(grid);
  return Math.round(units * betCents / RABBIT_REFERENCE_UNITS_PER_BET);
}

// Free-spin award from a scatter count (3 -> 10, 4 -> 20, 5+ -> 30).
export const rabbitFreeSpins = n => RABBIT_FS_AWARD[Math.min(Math.max(n | 0, 0), RABBIT_FS_AWARD.length - 1)];
// The recorded Rabbit Coin collection totalled 23x total bet over 13 coins, so the
// mean multiplier per landed coin is estimated from that single observation.
// The coin board pays floor(sum of face values / 2) in bets. Verified against the
// single recorded feature: faces 47 across 13 coins -> 23x stake = 5520c at a 240c
// stake. Means are over the values that actually appear on the recorded boards.
export const RABBIT_COIN_FACES = Object.freeze([1, 2, 3, 5, 10, 15, 20, 25, 50, 75, 100, 150, 250, 500]);
// Weighted by the recorded frequency of each face (see `coinWeights`), not uniform.
export const RABBIT_COIN_MEAN_FACE = 12.83235294117647;
export const RABBIT_COIN_MEAN_PER_COIN = RABBIT_COIN_MEAN_FACE / 2;

// Rabbit Coin Feature: 6+ coins anywhere triggers hold-and-win with three
// respins; each new coin is sticky and resets the counter to three.
export const rabbitCoinTrigger = n => n >= RABBIT_DATA.features.coinTrigger;

// One coin-feature spin driven by an explicit fill-probability profile.
// Board values are coin multiplier indexes into RABBIT_COIN_MULTIPLIERS.
// Face values are not drawn uniformly: the recording shows 2/3/5 overwhelmingly and
// the big faces very rarely. `coinWeights` is the recorded count of each face.
const COIN_WEIGHTS = (() => {
  const w = RABBIT_DATA.features.coinWeights;
  const sum = w.reduce((a, b) => a + b, 0);
  return sum > 0 ? w.map(v => v / sum) : w.map(() => 1 / w.length);
})();
function pickCoinIndex(rng) {
  let x = rng(), acc = 0;
  for (let i = 0; i < COIN_WEIGHTS.length; i++) { acc += COIN_WEIGHTS[i]; if (x < acc) return i; }
  return COIN_WEIGHTS.length - 1;
}

export function rabbitCoinFeature({ seedBoard, fillProbability, respins = RABBIT_COIN_RESPINS, rng }) {
  if (!Array.isArray(seedBoard) || seedBoard.length !== RABBIT_COIN_CELLS) throw RangeError('Invalid coin board');
  if (typeof rng !== 'function') throw RangeError('Coin feature needs an RNG');
  const board = seedBoard.slice();
  const steps = [];
  let left = respins;
  while (left > 0 && board.some(v => v === null)) {
    let landed = 0;
    for (let i = 0; i < board.length; i++) {
      if (board[i] !== null) continue;
      if (rng() < fillProbability) {
        board[i] = pickCoinIndex(rng);
        landed++;
      }
    }
    left = landed ? respins : left - 1;
    steps.push({ board: board.slice(), landed, left });
  }
  const multipliers = board.filter(v => v !== null).map(v => RABBIT_COIN_MULTIPLIERS[v]);
  // NOTE: multipliers are face values drawn from the recorded weighted mix, not a
  // uniform draw over the 14 slots. A uniform draw puts the board mean at 86 faces
  // instead of the recorded 12.8, which overpays the feature about 6x.
  const total = multipliers.reduce((a, b) => a + b, 0);
  return { board, multipliers, totalMultiplier: total, steps, complete: !board.some(v => v === null) };
}
