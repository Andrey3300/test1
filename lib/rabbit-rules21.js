// Fortune Rabbit (KA Gaming) — deterministic reference calculator.
//
// EVERYTHING here comes from the game's own payload, not from guesswork:
//   * `drs` and `pt` are lifted verbatim from the `startGame` response in
//     games/07-fortune-rabbit-ka/game.min.2101.js (byte-identical to
//     games/07-fortune-rabbit-ka/rabbit-mock-data.js).
//   * Cell geometry, symbol ids and pay values are then verified against the
//     sanitized 268-spin recording: this evaluator reproduces **254/254** base
//     spins' `tw` exactly at the recorded 240c bet (see reports/fortune-rabbit-model).
//   * The recorded coin feature (6+ coins, three respins, board pays sum(faces) x
//     total bet) is priced here for replay, but the shipped generator treats
//     Rabbit Coin as a plain blocking symbol — see lib/rabbit21.js.
//
// Grid geometry is NOT 5x3. The `st` payload is an 18-cell buffer over five
// columns whose reel heights are 3-4-4-4-3:
//     reel 0 -> cells 0,5,10        reel 3 -> cells 3,8,13,17
//     reel 1 -> cells 1,6,11,15     reel 4 -> cells 4,9,14
//     reel 2 -> cells 2,7,12,16
import fs from 'node:fs';

export const RABBIT_DATA = JSON.parse(fs.readFileSync(new URL('./rabbit-data21.json', import.meta.url)));

export const RABBIT_CELLS = Object.freeze(RABBIT_DATA.grid.cellsByReel.map(a => Object.freeze([...a])));
export const RABBIT_HEIGHTS = Object.freeze([...RABBIT_DATA.grid.heights]);
export const RABBIT_PAYS = Object.freeze(RABBIT_DATA.paytable.map(r => Object.freeze([...r])));
export const RABBIT_BASE_STRIPS = Object.freeze(RABBIT_DATA.strips.base.map(a => Object.freeze([...a])));
export const RABBIT_FS_STRIPS = Object.freeze(RABBIT_DATA.strips.fs.map(a => Object.freeze([...a])));

export const RABBIT_WILD = 0;
export const RABBIT_SCATTER = 12;
/** Rabbit Coin as it sits on the strips (the payload's id 33). */
export const RABBIT_COIN_SYMBOL = 33;
/** Coin faces, id = 14 + index (verified: 23 * 240c = 5520c = the recorded `tw`). */
export const RABBIT_COIN_FACES = Object.freeze([...RABBIT_DATA.coinFaces]);
export const RABBIT_COIN_ID_MIN = 14;
export const RABBIT_COIN_ID_MAX = 31;

/** Scatters pay in WHOLE BETS: pt[12] = [0,0,3,12,50] -> 3x / 12x / 50x the total bet. */
export const RABBIT_SCATTER_IS_WHOLE_BETS = true;

export const RABBIT_FS_AWARD = Object.freeze([0, 0, 0, 10, 20, 30]);
export const RABBIT_FS_MULTIPLIERS = Object.freeze([1, 2, 3]);

/** Coin feature: 18-cell board, three respins, counter resets on every new coin. */
export const RABBIT_COIN_CELLS = 18;
export const RABBIT_COIN_RESPINS = 3;
export const RABBIT_COIN_TRIGGER = 6;
/** Ways-bet quantum: a total bet is 30 units (verified on all 254 base spins). */
export const RABBIT_REFERENCE_UNITS_PER_BET = 30;

const isCoinId = v => Number.isInteger(v) && v >= RABBIT_COIN_ID_MIN && v <= RABBIT_COIN_ID_MAX;
const isCoinIdOrSymbol = v => v === RABBIT_COIN_SYMBOL || isCoinId(v);
export const rabbitCoinFaceOf = id => (isCoinId(id) ? RABBIT_COIN_FACES[id - RABBIT_COIN_ID_MIN] : null);

function assertGrid(grid) {
  if (!Array.isArray(grid) || grid.length !== 18) throw RangeError('Invalid Rabbit grid (expect 18 cells)');
  for (const v of grid) {
    if (!Number.isInteger(v) || v < 0) throw RangeError('Invalid Rabbit cell');
  }
}

/** A reel holding any WILD becomes an all-WILD reel ("wilds always nudge to cover their reel"). */
export function rabbitNudge(grid) {
  assertGrid(grid);
  const out = grid.slice();
  for (const cells of RABBIT_CELLS) {
    if (cells.some(c => grid[c] === RABBIT_WILD)) for (const c of cells) out[c] = RABBIT_WILD;
  }
  return out;
}

/** Bit per reel that holds a WILD, i.e. the reels the nudge expands (bit r = reel r). */
export function rabbitNudgeMask(grid) {
  assertGrid(grid);
  let mask = 0;
  for (let r = 0; r < RABBIT_CELLS.length; r++) {
    if (RABBIT_CELLS[r].some(c => grid[c] === RABBIT_WILD)) mask |= 1 << r;
  }
  return mask;
}

// Ways evaluation for one paying symbol on the POST-nudge board.
// The nudge replaces every cell of a wild reel before the win scan, so symbols
// that used to sit on that reel are gone. Matches and multiplicities come from
// `post`; this reproduces all 254 recorded base spins.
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

/** Scatter pay in units (units are 1/30 of a bet, scatter is quoted in whole bets). */
export function rabbitScatterUnits(scatters) {
  if (scatters < 3) return 0;
  const wholeBets = RABBIT_PAYS[RABBIT_SCATTER][Math.min(scatters, 5) - 1] ?? 0;
  return wholeBets * RABBIT_REFERENCE_UNITS_PER_BET;
}

/** Scatter pay in whole bets (3/4/5 -> 3x/12x/50x total bet). */
export const rabbitScatterBets = scatters =>
  scatters < 3 ? 0 : (RABBIT_PAYS[RABBIT_SCATTER][Math.min(scatters, 5) - 1] ?? 0);

/**
 * Native ways evaluation of one 18-cell grid.
 * Rabbit Coin is a normal reel symbol: it is NOT a wild and it BLOCKS a way
 * (verified — treating it as transparent breaks 52 of 254 recorded spins).
 */
export function rabbitWays(grid) {
  assertGrid(grid);
  const post = rabbitNudge(grid);
  const wins = [];
  for (let symbol = 1; symbol <= 11; symbol++) {
    const w = symbolWay(post, symbol);
    if (w) wins.push(w);
  }
  const scatters = grid.filter(v => v === RABBIT_SCATTER).length;
  const scatterUnits = rabbitScatterUnits(scatters);
  if (scatterUnits > 0) {
    wins.push({
      symbol: RABBIT_SCATTER, reels: 0, ways: 1, pay: scatterUnits, units: scatterUnits,
      cells: grid.map((v, i) => (v === RABBIT_SCATTER ? i : -1)).filter(i => i >= 0), scatter: true
    });
  }
  const coins = grid.filter(isCoinIdOrSymbol).length; // informational: coins never pay
  const units = wins.reduce((n, w) => n + w.units, 0);
  return { grid: [...grid], postNudge: post, wins, units, coins, scatters };
}

/** Round to whole cents without float drift. */
export const rabbitCash = n => Math.round((n + Number.EPSILON) * 100) / 100;

/** Total win in cents for a grid at a given total bet in cents. */
export function rabbitGridWinCents(grid, betCents) {
  if (!Number.isFinite(betCents) || betCents <= 0) throw RangeError('Invalid bet');
  const { units } = rabbitWays(grid);
  return Math.round((units * betCents) / RABBIT_REFERENCE_UNITS_PER_BET);
}

/** Free-spin award from a scatter count (3 -> 10, 4 -> 20, 5+ -> 30). */
export const rabbitFreeSpins = n =>
  RABBIT_FS_AWARD[Math.min(Math.max(n | 0, 0), RABBIT_FS_AWARD.length - 1)];

// ---- Recorded coin feature (reference rules only) ---------------------------
// The recording shows the feature exactly once: six coins trigger it, three
// respins follow, every new coin sticks and resets the counter, the board is the
// 18 cells and it pays sum(faces) x total bet (13 coins, faces 23, 240c bet ->
// 5520c). The shipped generator does not trigger it: Rabbit Coin is a normal
// reel symbol there, so these helpers exist to price recorded rounds, not to
// generate new ones.

export const rabbitCoinTrigger = n => n >= RABBIT_COIN_TRIGGER;

/** Coin-feature payout in whole bets: the sum of faces, multiplied by the total bet. */
export const rabbitCoinBoardWinBets = faces => faces.reduce((a, b) => a + b, 0);
