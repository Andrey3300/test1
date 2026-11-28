/* Локальные данные барабанов и выплат игр 17/18/19 (lib/strips21.js).
   Триггерные ленты бонусов 17/19 в проекте отсутствуют. Их частота оценена по
   базовой отдаче извлечённых лент, примерной выплате бонуса и публичному RTP.
   Это оценка частоты события, не множитель выплаты; в интерфейсе она помечена. */
import { STRIPS21 } from './strips21.js';
import { mulberry32 } from './engines.js';

const LINES5 = [
  [[0, 1], [1, 1], [2, 1]],
  [[0, 0], [1, 0], [2, 0]],
  [[0, 2], [1, 2], [2, 2]],
  [[0, 0], [1, 1], [2, 2]],
  [[0, 2], [1, 1], [2, 0]],
];

export const sim21Supports = id => !!STRIPS21[id];

function window3x3(strips, pos) {
  const w = [[], [], []];
  for (let r = 0; r < 3; r++) for (let y = 0; y < 3; y++) w[r][y] = strips[r][(pos[r] + y) % strips[r].length];
  return w;
}

function evalLines(w, pays) {
  let win = 0; const hits = [];
  for (let n = 0; n < 5; n++) {
    const a = w[LINES5[n][0][0]][LINES5[n][0][1]], b = w[LINES5[n][1][0]][LINES5[n][1][1]], c = w[LINES5[n][2][0]][LINES5[n][2][1]];
    if (a === b && b === c && pays[a]) { win += pays[a]; hits.push({ line: n + 1, sym: a, win: pays[a] }); }
  }
  const fs = w[0].every((v, i) => i === 0 ? true : v === w[0][0]) && w[1].every(v => v === w[0][0]) && w[2].every(v => v === w[0][0]);
  if (fs && pays[w[0][0]]) { win += pays[w[0][0]] * 5; hits.push({ line: 0, sym: w[0][0], win: pays[w[0][0]] * 5 }); }
  return { win, hits, full: fs };
}

function linesGame(id, spins, seed) {
  const d = STRIPS21[id], pays = d.pays, strips = d.strips;
  const totalLines = 5;
  if (id === '18-lucky-streak-3') {
    const combos = strips[0].length * strips[1].length * strips[2].length;
    let winSum = 0, hitCombos = 0, fullCount = 0;
    for (let p0 = 0; p0 < strips[0].length; p0++)
      for (let p1 = 0; p1 < strips[1].length; p1++)
        for (let p2 = 0; p2 < strips[2].length; p2++) {
          const { win, full } = evalLines(window3x3(strips, [p0, p1, p2]), pays);
          winSum += win; if (win > 0) hitCombos++; if (full) fullCount++;
        }
    return { engine: 'lines 3x3 (перебор)', exact: true, combos, baseRtp: winSum / (combos * totalLines) * 100, hitPct: hitCombos / combos * 100, fullPct: fullCount / combos * 100 };
  }
  const rng = mulberry32(seed >>> 0);
  let winSum = 0, hitSpins = 0, fullCount = 0;
  for (let i = 0; i < spins; i++) {
    const pos = [Math.floor(rng() * strips[0].length), Math.floor(rng() * strips[1].length), Math.floor(rng() * strips[2].length)];
    const { win, full } = evalLines(window3x3(strips, pos), pays);
    winSum += win; if (win > 0) hitSpins++; if (full) fullCount++;
  }
  return { engine: 'lines 3x3 (Monte Carlo)', exact: false, spins, baseRtp: winSum / (spins * totalLines) * 100, hitPct: hitSpins / spins * 100, fullPct: fullCount / spins * 100 };
}

/* ---- 17 Le Bandit ---- */
const UNIT17 = 10; // baseBetLevel: выплата (×ставка) = value / 10
const BAND = (size) => size >= 13 ? '_13_inf' : size >= 11 ? '_11_12' : size >= 9 ? '_9_10' : '_' + size;

function makeGrid(strips, pos) {
  return strips.map((s, r) => Array.from({ length: 5 }, (_, y) => s[(pos[r] + y) % s.length]));
}

/* Кластеры 5+ (flood-fill, wild=0 join), каскады; scale переводит value в ×ставки. Возврат в ×ставки. */
function cascadeWin(grid, pos, strips, syms, scale) {
  const R = strips.length, ROWS = 5;
  let win = 0, guard = 0;
  while (guard++ < 50) {
    const seen = Array.from({ length: R }, () => new Array(ROWS).fill(false));
    let found = false;
    for (let r = 0; r < R && !found; r++) for (let y = 0; y < ROWS && !found; y++) {
      if (seen[r][y] || grid[r][y] >= 12) continue;
      const target = grid[r][y] === 0 ? null : grid[r][y];
      const stack = [[r, y]], cells = [];
      const localSeen = Array.from({ length: R }, () => new Array(ROWS).fill(false));
      while (stack.length) {
        const [cr, cy] = stack.pop();
        if (cr < 0 || cy < 0 || cr >= R || cy >= ROWS || localSeen[cr][cy] || seen[cr][cy]) continue;
        const v = grid[cr][cy];
        if (v >= 12) continue;
        if (target !== null && v !== target && v !== 0) continue;
        if (target === null && v !== 0) continue;
        localSeen[cr][cy] = true; cells.push([cr, cy]);
        stack.push([cr + 1, cy], [cr - 1, cy], [cr, cy + 1], [cr, cy - 1]);
      }
      if (cells.length >= 5) {
        found = true;
        for (const [cr, cy] of cells) seen[cr][cy] = true;
        const payId = target === null ? 0 : target;
        win += ((syms[payId]?.pays || {})[BAND(cells.length)] || 0) * scale;
        for (const [cr, cy] of cells) grid[cr][cy] = null;
        for (let r2 = 0; r2 < R; r2++) {
          const col = [];
          for (let y2 = ROWS - 1; y2 >= 0; y2--) if (grid[r2][y2] !== null) col.push(grid[r2][y2]);
          let y2 = ROWS - 1;
          for (const v of col) grid[r2][y2--] = v;
          while (y2 >= 0) { pos[r2] = (pos[r2] - 1 + strips[r2].length) % strips[r2].length; grid[r2][y2--] = strips[r2][pos[r2]]; }
        }
      }
    }
    if (!found) break;
  }
  return win;
}

const CASH17 = [[2, 30], [5, 25], [10, 20], [20, 15], [30, 12], [40, 10], [50, 8], [100, 6], [150, 4], [200, 3], [250, 2], [500, 1.5], [1000, 1], [2500, 0.4], [5000, 0.1]];
const CASH17_TOT = CASH17.reduce((s, [, w]) => s + w, 0);
function sampleCash17(rng) {
  let t = rng() * CASH17_TOT;
  for (const [v, w] of CASH17) { t -= w; if (t <= 0) return v / UNIT17; }
  return CASH17[0][0] / UNIT17;
}

/* Один FS-раунд бандита: 8/12/12 спинов (три бонуса по сценам), реальные fs-ленты,
   множители-«руки» суммируются, кэш-символы собираются в конце. Возврат в ×ставки. */
function fsRound17(rng, d) {
  const strips = d.fsStrips || d.strips, syms = d.syms;
  const nSpins = [8, 12, 12][Math.floor(rng() * 3)];
  let mult = 1, cash = 0, win = 0;
  for (let s = 0; s < nSpins; s++) {
    const pos = strips.map(t => Math.floor(rng() * t.length));
    const grid = makeGrid(strips, pos);
    if (rng() < 0.35) mult += 1 + Math.floor(rng() * 10); // ×2…×10
    if (rng() < 0.30) cash += sampleCash17(rng);
    win += cascadeWin(grid, pos, strips, syms, 1 / UNIT17) * mult;
  }
  return win + cash;
}

/* Estimated event rates for features whose trigger symbols are absent from the
   extracted base strips. Replace these with extracted feature reels when found. */
const FEATURE_TRIGGER_17 = 0.0271;
const FEATURE_TRIGGER_19 = 0.0240;

export function sim21Run(id, { spins = 100000, seed = 12345 } = {}) {
  if (!STRIPS21[id]) return null;
  const started = Date.now(), n = Math.max(1, Math.min(500000, Math.floor(spins)));
  const rng = mulberry32(seed >>> 0);
  let total = 0, hits = 0, features = 0, maxWinX = 0;
  for (let i = 0; i < n; i++) {
    const result = sim21ServerSpin(id, rng, 1);
    total += result.totalWin;
    if (result.totalWin > 0) hits++;
    if (result.fs) features++;
    if (result.totalWin > maxWinX) maxWinX = result.totalWin;
  }
  const rtp = total / n * 100;
  return { engine:'server model', exact:false, spins:n, baseRtp:rtp, totalRtp:rtp, hitPct:hits/n*100, fsPct:features/n*100, maxWinX, ms:Date.now()-started, gameId:id };
}

/* Один спин на сервере: rng — ГСЧ сессии (provably fair), bet — ставка игрока.
   Возврат: totalWin в тех же единицах что bet, fs — {win} если сработал бонус. */
export function sim21ServerSpin(id, rng, bet, opts = {}) {
  const d = STRIPS21[id];
  if (!d) return null;
  if (id === '17-le-bandit') {
    const pos = d.strips.map(s => Math.floor(rng() * s.length));
    const grid = makeGrid(d.strips, pos);
    const displayGrid = grid.map(col => col.slice());
    const win = cascadeWin(grid, pos, d.strips, d.syms, 1 / UNIT17);
    let total = win, fs = null;
    if (rng() < FEATURE_TRIGGER_17) { const fw = fsRound17(rng, d); total += fw; fs = { win: fw * bet, approximate:true }; }
    return { grid: opts.light ? undefined : displayGrid, baseWin:win*bet, totalWin: total * bet, fs };
  }
  if (id === '19-crown-coins') {
    const pos = [0, 1, 2].map(r => Math.floor(rng() * d.strips[r].length));
    const grid = window3x3(d.strips, pos);
    const { win } = evalLines(grid, d.pays);
    let mult = win / 5, fs = null; // выплаты в ×линейной ставки, общая ставка = 5 линий
    if (rng() < FEATURE_TRIGGER_19) { const bw = rng() < 0.5 ? 55 : 7; mult += bw; fs = { win: bw * bet, approximate:true }; }
    return { grid: opts.light ? undefined : grid, baseWin:win / 5 * bet, totalWin: mult * bet, fs };
  }
  const pos = [0, 1, 2].map(r => Math.floor(rng() * d.strips[r].length));
  const grid = window3x3(d.strips, pos);
  const { win } = evalLines(grid, d.pays);
  return { grid: opts.light ? undefined : grid, baseWin:win / 5 * bet, totalWin: win / 5 * bet, fs: null };
}

export function sim21Spin(id, seed) {
  const d = STRIPS21[id];
  if (!d) return null;
  const rng = mulberry32(seed >>> 0);
  if (id === '17-le-bandit') {
    const pos = d.strips.map(s => Math.floor(rng() * s.length));
    const grid = makeGrid(d.strips, pos);
    const win = cascadeWin(grid, pos, d.strips, d.syms, 1 / UNIT17);
    return { grid, totalWin: win, note: 'кластеры 5+ с каскадами; выплата = value/10 ×ставки (baseBetLevel); без бонусов' };
  }
  const pos = [0, 1, 2].map(r => Math.floor(rng() * d.strips[r].length));
  const w = window3x3(d.strips, pos);
  const { win, hits, full } = evalLines(w, d.pays);
  return { grid: w, hits, totalWinLines: win, full, note: 'выплаты ×линейная ставка при общей ставке 5 линий' };
}
