// Wild Bounty Showdown deterministic evaluator and settlement verifier (game 135).
// Grid: 3-4-5-5-4-3 (24 column-major slots, 3,600 fixed ways),
// Gold Frames on R3/R4 converting to Wild (0) on winning elimination,
// progressive doubling multiplier (x1 base / x8 FS up to x1024),
// and shared 5000x bet maximum win cap.
import fs from 'node:fs';

const native = JSON.parse(fs.readFileSync(new URL('./wbs-rules21.json', import.meta.url), 'utf8'));

export const WBS_RULES = native;
export const WBS_COINS = Object.freeze([...native.coins]);
export const WBS_COLUMNS = Object.freeze(native.columns.map(c => Object.freeze([...c])));
export const WBS_PAYS = Object.freeze(
  Object.fromEntries(Object.entries(native.paytable).map(([s, t]) => [Number(s), Object.freeze({ ...t })]))
);
export const WBS_SYMBOL_NAMES = Object.freeze(
  Object.fromEntries(Object.entries(native.symbols).map(([s, n]) => [Number(s), n]))
);
export const WBS_PAY_SYMBOLS = Object.freeze([2, 3, 4, 5, 6, 7, 8, 9]);
export const WBS_GOLD_REEL_POSITIONS = new Set([...native.columns[2], ...native.columns[3]]);

// Map each flat index 0..23 -> [col, row]
export const WBS_POS_COORD = Object.freeze(
  (() => {
    const out = new Array(24);
    for (let c = 0; c < WBS_COLUMNS.length; c++) {
      for (let r = 0; r < WBS_COLUMNS[c].length; r++) {
        out[WBS_COLUMNS[c][r]] = Object.freeze([c, r]);
      }
    }
    return out;
  })()
);

// Visual row-major layout used by PG Soft hashr (f59): rows 0..4 (widths 6,6,6,4,2).
const HASHR_ROWS = Object.freeze([
  [0, 3, 7, 12, 17, 21],
  [1, 4, 8, 13, 18, 22],
  [2, 5, 9, 14, 19, 23],
  [6, 10, 15, 20],
  [11, 16],
]);

export const wbsCash = cents => (cents === 0 ? 0 : Math.round(cents) / 100);

export function wbsStake(coin, level) {
  if (
    typeof coin !== 'number' ||
    !Number.isFinite(coin) ||
    coin <= 0 ||
    coin > 1000000 ||
    Math.abs(coin * 100 - Math.round(coin * 100)) > 1e-7 ||
    !Number.isInteger(level) ||
    level < native.minLevel ||
    level > native.maxLevel
  ) {
    throw RangeError('Invalid Wild Bounty Showdown stake');
  }
  const coinCents = Math.round(coin * 100);
  if (![3, 10, 30, 90].includes(coinCents)) {
    throw RangeError('Invalid Wild Bounty Showdown coin size');
  }
  const unitCents = coinCents * level;
  const betCents = unitCents * native.betBase;
  return { coin, level, unitCents, betCents, bet: wbsCash(betCents) };
}

export function wbsGwt(twCents, betCents) {
  if (!(twCents > 0) || !(betCents > 0)) return -1;
  const x = twCents / betCents;
  if (x < 3 - 1e-9) return -1;
  if (x < 5 - 1e-9) return 1;
  if (x < 15 - 1e-9) return 2;
  if (x < 35 - 1e-9) return 3;
  return 4;
}

export function assertValidWbsGrid(grid) {
  if (!Array.isArray(grid) || grid.length !== 24) {
    throw RangeError('Invalid Wild Bounty Showdown 24-slot reel layout');
  }
  for (let i = 0; i < 24; i++) {
    const s = grid[i];
    if (!Number.isInteger(s) || s < 0 || s > 9) {
      throw RangeError('Invalid Wild Bounty Showdown symbol at index ' + i);
    }
  }
}

export function assertValidWbsGoldPositions(grid, goldPositions) {
  const seen = new Set();
  for (const p of goldPositions) {
    if (!Number.isInteger(p) || !WBS_GOLD_REEL_POSITIONS.has(p) || seen.has(p)) {
      throw RangeError('Invalid gold frame position ' + p);
    }
    if (grid[p] === native.wild || grid[p] === native.scatter) {
      throw RangeError('Gold frame cannot sit on Wild or Scatter at ' + p);
    }
    seen.add(p);
  }
}

export function evaluateWbsGrid(grid, unitCents, multiplier, remainingCapCents = Infinity) {
  assertValidWbsGrid(grid);
  if (!Number.isInteger(unitCents) || unitCents <= 0) throw RangeError('Invalid unitCents');
  if (!Number.isInteger(multiplier) || multiplier < 1 || multiplier > native.maxMultiplier) {
    throw RangeError('Invalid multiplier');
  }

  const wp = [];
  const lw = [];
  const snww = [];
  const rwsp = {};
  const wpl = [];
  const wplSet = new Set();
  let twbmCents = 0;
  let scatterCount = 0;
  const scatterPositions = [];

  for (let p = 0; p < 24; p++) {
    if (grid[p] === native.scatter) {
      scatterCount++;
      scatterPositions.push(p);
    }
  }

  for (const sym of WBS_PAY_SYMBOLS) {
    let length = 0;
    let ways = 1;
    const matchedCols = [];
    for (let c = 0; c < 6; c++) {
      const col = WBS_COLUMNS[c];
      const hits = [];
      for (let k = 0; k < col.length; k++) {
        const p = col[k];
        if (grid[p] === sym || grid[p] === native.wild) hits.push(p);
      }
      if (!hits.length) break;
      length++;
      ways *= hits.length;
      matchedCols.push(hits);
    }
    if (length < 3) continue;

    const payUnit = WBS_PAYS[sym][length];
    const winCents = payUnit * ways * unitCents;
    const positions = [];
    for (const colHits of matchedCols) {
      for (const p of colHits) {
        positions.push(p);
        if (!wplSet.has(p)) {
          wplSet.add(p);
          wpl.push(p);
        }
      }
    }
    twbmCents += winCents;
    wp.push({ symbol: sym, positions });
    lw.push({ symbol: sym, winCents, win: wbsCash(winCents) });
    snww.push({ symbol: sym, ways });
    rwsp[String(sym)] = payUnit;
  }

  const uncappedTwCents = twbmCents * multiplier;
  const capCents = Number.isFinite(remainingCapCents) ? Math.max(0, remainingCapCents) : uncappedTwCents;
  const twCents = Math.min(uncappedTwCents, capCents);
  const capped = Number.isFinite(remainingCapCents) && uncappedTwCents >= capCents && uncappedTwCents > 0;

  return {
    wp,
    lw,
    snww,
    rwsp,
    wpl,
    twbmCents,
    twbm: wbsCash(twbmCents),
    uncappedTwCents,
    twCents,
    tw: wbsCash(twCents),
    capped,
    scatterCount,
    scatterPositions,
  };
}

export function applyWbsCascadeStep(orl, gsb, wpl, rnsCols, ngsCols) {
  const gsbSet = new Set(gsb);
  const wgs = [];
  const prbr = [];
  const rl = orl.slice();
  const wgsSet = new Set();

  for (const p of wpl) {
    if (gsbSet.has(p)) {
      wgs.push(p);
      wgsSet.add(p);
      rl[p] = native.wild;
    } else {
      prbr.push(p);
    }
  }
  const gs = gsb.filter(p => !wgsSet.has(p));

  const nextOrl = new Array(24);
  const nextGs = [];
  const prbrSet = new Set(prbr);
  const gsSet = new Set(gs);

  for (let c = 0; c < 6; c++) {
    const col = WBS_COLUMNS[c];
    const L = col.length;
    const keptSym = [];
    const keptGs = [];
    for (let k = 0; k < L; k++) {
      const p = col[k];
      if (!prbrSet.has(p)) {
        keptSym.push(rl[p]);
        keptGs.push(gsSet.has(p) ? 1 : 0);
      }
    }
    const need = L - keptSym.length;
    const dropSyms = rnsCols[c];
    const dropNgs = ngsCols[c];
    if (!Array.isArray(dropSyms) || dropSyms.length !== need || dropNgs.length !== need) {
      throw RangeError(`Invalid cascade drop length for reel ${c}: expected ${need}`);
    }
    for (let k = 0; k < need; k++) {
      const p = col[k];
      const sym = dropSyms[k];
      const isGold = dropNgs[k] ? 1 : 0;
      if (isGold && (!WBS_GOLD_REEL_POSITIONS.has(p) || sym === native.wild || sym === native.scatter)) {
        throw RangeError(`Invalid cascade gold frame on reel ${c} sym ${sym}`);
      }
      nextOrl[p] = sym;
      if (isGold) nextGs.push(p);
    }
    for (let k = 0; k < keptSym.length; k++) {
      const p = col[need + k];
      nextOrl[p] = keptSym[k];
      if (keptGs[k]) nextGs.push(p);
    }
  }
  nextGs.sort((a, b) => a - b);
  return { rl, wgs, prbr, gs, nextOrl, nextGsb: nextGs };
}

function fmtHashNum(n) {
  const r = Math.round(n * 100) / 100;
  return r === 0 ? '0' : Number.isInteger(r) ? r.toFixed(1) : String(r);
}

export function buildWbsHashr(stepIndex, rl, wp, tb, gm, tw) {
  const rows = HASHR_ROWS.map(row => row.map(p => rl[p]).join(';')).join('#');
  const wins = wp
    .map(w => `#R#${w.symbol}#${w.positions.map(p => `${WBS_POS_COORD[p][0]}${WBS_POS_COORD[p][1]}`).join('')}`)
    .join('');
  return `${stepIndex}:${rows}${wins}#MV#${fmtHashNum(tb)}#MT#${gm}#MG#${fmtHashNum(tw)}#`;
}

export function calculateWbsSettlement({ orl, rl, gsb, gs, wgs, prbr, wpl, coin, level, gm, remainingCapCents }) {
  const stake = wbsStake(coin, level);
  assertValidWbsGrid(orl);
  assertValidWbsGrid(rl);
  assertValidWbsGoldPositions(orl, gsb);
  assertValidWbsGoldPositions(rl, gs);

  const ev = evaluateWbsGrid(orl, stake.unitCents, gm, remainingCapCents);
  const wgsSet = new Set(wgs);
  const prbrSet = new Set(prbr);
  const gsbSet = new Set(gsb);
  if (wpl.length !== ev.wpl.length) throw RangeError('wpl length mismatch');
  for (const p of wpl) {
    if (gsbSet.has(p) && !wgsSet.has(p)) throw RangeError('Missing gold transformation in wgs');
    if (!gsbSet.has(p) && !prbrSet.has(p)) throw RangeError('Missing broken position in prbr');
    if (wgsSet.has(p) && rl[p] !== native.wild) throw RangeError('wgs position must be Wild in rl');
  }
  const expectedGs = gsb.filter(p => !wgsSet.has(p));
  if (expectedGs.length !== gs.length || expectedGs.some((p, i) => gs[i] !== p)) {
    throw RangeError('gs must equal gsb minus wgs');
  }
  return { ...stake, ...ev };
}
