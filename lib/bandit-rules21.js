import fs from 'node:fs';
import { STRIPS21 } from './strips21.js';

export const BANDIT = '17-le-bandit';
export const BANDIT_RULES = Object.freeze(
  JSON.parse(fs.readFileSync(new URL('./bandit-rules21.json', import.meta.url), 'utf8'))
);

export const BANDIT_COLS = BANDIT_RULES.cols;
export const BANDIT_ROWS = BANDIT_RULES.rows;
export const BANDIT_CELLS = BANDIT_RULES.cells;
export const BANDIT_BASE_BET = BANDIT_RULES.baseBetLevel;
export const BANDIT_MAX_WIN_X = BANDIT_RULES.maxWinX;
export const BANDIT_DEFAULT_BET = BANDIT_RULES.defaultBetLevel;

const stripEntry = STRIPS21[BANDIT];
if (!stripEntry || !Array.isArray(stripEntry.strips) || !Array.isArray(stripEntry.fsStrips)) {
  throw Error('Missing 17-le-bandit reel strips in strips21.js');
}

export const BANDIT_DEFAULT_REELS = Object.freeze(stripEntry.strips.map(r => Object.freeze(r.slice())));
export const BANDIT_FS_REELS = Object.freeze(stripEntry.fsStrips.map(r => Object.freeze(r.slice())));

export const BANDIT_BET_LEVELS = Object.freeze([...BANDIT_RULES.betLevels]);
const BET_LEVEL_SET = new Set(BANDIT_BET_LEVELS);
export const BANDIT_BONUS_MODES = Object.freeze(Object.keys(BANDIT_RULES.bonusGames));
const BONUS_MODE_SET = new Set(BANDIT_BONUS_MODES);

export const BANDIT_SYMBOL_NAMES = Object.freeze({ ...BANDIT_RULES.symbols });
export const BANDIT_CASH_VALUES = Object.freeze(
  Object.fromEntries(Object.entries(BANDIT_RULES.cashValues).map(([k, v]) => [Number(k), v]))
);

export const banditCash = cents => Math.round(Number(cents) || 0) / 100;

export function banditCashVal(symId) {
  return BANDIT_CASH_VALUES[symId] || 0;
}

export function bandKey(count) {
  if (count >= 13) return '_13_inf';
  if (count >= 11) return '_11_12';
  if (count >= 9) return '_9_10';
  return '_' + count;
}

export function encodeBanditGrid(grid) {
  let out = String.fromCharCode(40 + BANDIT_COLS) + String.fromCharCode(40 + BANDIT_ROWS);
  for (let i = 0; i < BANDIT_CELLS; i++) out += String.fromCharCode(40 + grid[i]);
  return out;
}

export function decodeBanditGrid(str) {
  if (typeof str !== 'string' || str.length !== 2 + BANDIT_CELLS) {
    throw RangeError('Invalid Le Bandit grid string');
  }
  const out = new Int32Array(BANDIT_CELLS);
  for (let i = 0; i < BANDIT_CELLS; i++) out[i] = str.charCodeAt(i + 2) - 40;
  return out;
}

export function maskOfPositions(flags) {
  let s = '';
  for (let i = 0; i < BANDIT_CELLS; i++) s += flags[i] ? '1' : '0';
  return s;
}

export function gridToMatrix(grid) {
  const cols = Array.from({ length: BANDIT_COLS }, () => new Array(BANDIT_ROWS));
  for (let r = 0; r < BANDIT_ROWS; r++) {
    for (let c = 0; c < BANDIT_COLS; c++) {
      cols[c][r] = grid[r * BANDIT_COLS + c];
    }
  }
  return cols;
}

// Evaluates 5+ orthogonal clusters of symbols 1..10 (with 0=WILD joining any pay symbol)
// and computes Hacksaw's Super Cascade removal mask (all winning symbol instances + cluster wilds).
export function evalBanditClusters(grid) {
  const seen = new Uint8Array(BANDIT_CELLS);
  const visitedSym = new Uint8Array(BANDIT_CELLS);
  const clusters = [];
  const winningSyms = new Set();
  const removeFlags = new Uint8Array(BANDIT_CELLS);
  let winUnits = 0;

  for (let p = 0; p < BANDIT_CELLS; p++) {
    const sym = grid[p];
    if (sym < 1 || sym > 10 || seen[p]) continue;
    visitedSym.fill(0);
    const stack = [p];
    const cells = [];
    visitedSym[p] = 1;
    while (stack.length) {
      const cur = stack.pop();
      const v = grid[cur];
      if (v === sym) seen[cur] = 1;
      cells.push(cur);
      const r = (cur / BANDIT_COLS) | 0;
      const c = cur % BANDIT_COLS;
      if (r > 0) {
        const up = cur - BANDIT_COLS;
        if (!visitedSym[up] && (grid[up] === sym || grid[up] === 0)) { visitedSym[up] = 1; stack.push(up); }
      }
      if (r < BANDIT_ROWS - 1) {
        const dn = cur + BANDIT_COLS;
        if (!visitedSym[dn] && (grid[dn] === sym || grid[dn] === 0)) { visitedSym[dn] = 1; stack.push(dn); }
      }
      if (c > 0) {
        const lt = cur - 1;
        if (!visitedSym[lt] && (grid[lt] === sym || grid[lt] === 0)) { visitedSym[lt] = 1; stack.push(lt); }
      }
      if (c < BANDIT_COLS - 1) {
        const rt = cur + 1;
        if (!visitedSym[rt] && (grid[rt] === sym || grid[rt] === 0)) { visitedSym[rt] = 1; stack.push(rt); }
      }
    }
    if (cells.length >= BANDIT_RULES.clusterMin) {
      const pay = BANDIT_RULES.pays[String(sym)]?.[bandKey(cells.length)] || 0;
      winUnits += pay;
      winningSyms.add(sym);
      const cFlags = new Uint8Array(BANDIT_CELLS);
      for (const idx of cells) {
        cFlags[idx] = 1;
        removeFlags[idx] = 1;
      }
      clusters.push({
        symbol: sym,
        count: cells.length,
        winUnits: pay,
        cells,
        mask: maskOfPositions(cFlags),
      });
    }
  }

  if (winningSyms.size > 0) {
    for (let i = 0; i < BANDIT_CELLS; i++) {
      if (winningSyms.has(grid[i])) removeFlags[i] = 1;
    }
  }

  return {
    winUnits,
    clusters,
    removeFlags,
    removeMask: maskOfPositions(removeFlags),
  };
}

// Applies column-wise gravity and wraps stops upward cleanly, calling refillOverlay(pos, sym, col, row)
// for each freshly dropped cell from the top of the reel.
export function applyBanditGravity(grid, stops, removeFlags, strips, refillOverlay) {
  for (let c = 0; c < BANDIT_COLS; c++) {
    const survivors = [];
    for (let r = BANDIT_ROWS - 1; r >= 0; r--) {
      const p = r * BANDIT_COLS + c;
      if (!removeFlags[p]) survivors.push(grid[p]);
    }
    const remCount = BANDIT_ROWS - survivors.length;
    if (remCount <= 0) continue;
    const strip = strips[c];
    const len = strip.length;
    const newStop = ((stops[c] - remCount) % len + len) % len;
    stops[c] = newStop;
    for (let i = 0; i < survivors.length; i++) {
      const r = BANDIT_ROWS - 1 - i;
      grid[r * BANDIT_COLS + c] = survivors[i];
    }
    for (let r = 0; r < remCount; r++) {
      const p = r * BANDIT_COLS + c;
      const baseSym = strip[(newStop + r) % len];
      grid[p] = refillOverlay ? refillOverlay(p, baseSym, c, r) : baseSym;
    }
  }
}

const ALLOWED_REQUEST_KEYS = new Set(['game', 'betAmount', 'buyBonus', 'requestId']);

export function banditStake(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw Object.assign(Error('Invalid Le Bandit request payload'), { status: 400 });
  }
  for (const k of Object.keys(body)) {
    if (!ALLOWED_REQUEST_KEYS.has(k)) {
      throw Object.assign(Error(`Unsupported Le Bandit parameter: ${k}`), { status: 400 });
    }
  }
  const betCents = body.betAmount;
  if (typeof betCents !== 'number' || !Number.isSafeInteger(betCents) || !BET_LEVEL_SET.has(betCents)) {
    throw Object.assign(Error('Unsupported Le Bandit betAmount'), { status: 400 });
  }
  let buyBonus = null;
  let multiplier = 1;
  if (body.buyBonus !== undefined && body.buyBonus !== null) {
    if (typeof body.buyBonus !== 'string' || !BONUS_MODE_SET.has(body.buyBonus)) {
      throw Object.assign(Error('Unsupported Le Bandit buyBonus mode'), { status: 400 });
    }
    buyBonus = body.buyBonus;
    multiplier = BANDIT_RULES.bonusGames[buyBonus].betCostMultiplier;
  }
  const totalCostCents = betCents * multiplier;
  return {
    betCents,
    totalCostCents,
    bet: banditCash(betCents),
    totalCost: banditCash(totalCostCents),
    buyBonus,
    multiplier,
  };
}

export function banditBetAllowed(bet) {
  return (
    typeof bet === 'number' &&
    Number.isFinite(bet) &&
    BANDIT_BET_LEVELS.some(c => Math.abs(c / 100 - bet) < 1e-8)
  );
}
