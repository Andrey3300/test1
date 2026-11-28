import crypto from 'node:crypto';
import { PAYTABLES, WEIGHTS, PAYLINES } from './games.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedFrom(serverSeed, clientSeed, nonce) {
  const h = crypto.createHash('sha256').update(`${serverSeed}:${clientSeed}:${nonce}`).digest('hex');
  return parseInt(h.slice(0, 8), 16);
}

export function fairRng(serverSeed, clientSeed, nonce) {
  let cursor = 0;
  return () => {
    const bytes = crypto.createHmac('sha256', String(serverSeed)).update(`${clientSeed}:${nonce}:${cursor++}`).digest();
    return Number(bytes.readBigUInt64BE(0) >> 11n) / 9007199254740992;
  };
}

export function randomServerSeed() { return crypto.randomBytes(16).toString('hex'); }
export function hashSeed(s) { return crypto.createHash('sha256').update(s).digest('hex'); }

function pickWeighted(rng, weights) {
  let total = 0;
  for (const k in weights) total += weights[k];
  let r = rng() * total;
  for (const k in weights) { r -= weights[k]; if (r < 0) return k; }
  return Object.keys(weights)[0];
}

function hash32(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

function linePatterns(game) {
  if (Array.isArray(game.paylines) && game.paylines.length >= game.lineCount) return game.paylines;
  const out = [], cols = game.cols, rows = game.rows;
  const add = line => { if (!out.some(x => x.join(',') === line.join(','))) out.push(line); };
  if (cols === 5 && rows === 3) for (const line of PAYLINES) add(line.slice(0, cols));
  for (let r = 0; r < rows; r++) add(Array(cols).fill(r));
  const current = [];
  const walk = c => {
    if (out.length >= game.lineCount) return;
    if (c === cols) { add(current.slice()); return; }
    for (let r = 0; r < rows && out.length < game.lineCount; r++) { current[c] = r; walk(c + 1); }
  };
  walk(0);
  return out;
}

const ORB_VALUES = [2, 2, 2, 2, 3, 3, 3, 4, 4, 5, 5, 6, 8, 10, 15, 20, 25, 50];
const FS_AWARD = { 3: 8, 4: 12, 5: 15 };
const FS_SCATTER = { 4: 15, 5: 15, 6: 15 };
const FS_CLUSTER = { 3: 10, 4: 12, 5: 15 };

function buildStrips(game, fs, rng) {
  const WILD = game.wildId || 'wild';
  const w = { ...(game.weights || WEIGHTS[game.paytable]) };
  if (game.features.noScatter) { delete w.star; delete w.crown; }
  if (game.cols === 3) delete w[WILD];
  if (fs && game.features.extraWilds && w[WILD]) w[WILD] += 3;
  const key = JSON.stringify([game.id || game.name, fs, w]);
  if (game.__stripCache?.key === key) return game.__stripCache.strips;
  const strips = [];
  for (let c = 0; c < game.cols; c++) {
    const rw = { ...w };
    if (game.cols === 5 && (c === 0 || c === 4) && !game.features.expandWild) delete rw[WILD];
    const strip = [];
    for (const k in rw) for (let i = 0; i < rw[k]; i++) strip.push(k);
    const stripRng = mulberry32(hash32(`${key}:${c}`));
    for (let i = strip.length - 1; i > 0; i--) {
      const j = Math.floor(stripRng() * (i + 1));
      [strip[i], strip[j]] = [strip[j], strip[i]];
    }
    strips.push(strip);
  }
  game.__stripCache = { key, strips };
  return strips;
}

function scatterId(game) {
  if (game.scatter) return game.scatter;
  if (game.set === 'fruit') return 'star';
  if (game.set === 'gem') return 'crown';
  if (game.set === 'olympus') return 'ob_scatter';
  return 'lollipop';
}

function linesRound(game, strips, rng, bet, ctx) {
  const pt = game.paytableData || PAYTABLES[game.paytable];
  const WILD = game.wildId || 'wild';
  const grid = [];
  for (let c = 0; c < game.cols; c++) {
    const stop = Math.floor(rng() * strips[c].length);
    const col = [];
    for (let r = 0; r < game.rows; r++) col.push(strips[c][(stop + r) % strips[c].length]);
    grid.push(col);
  }
  const scId = scatterId(game);
  let expanded = null;
  if (game.features.expandWild) {
    const cols = [];
    grid.forEach((col, c) => {
      if (col.includes(WILD)) { grid[c] = col.map(s => (s === scId ? s : WILD)); cols.push(c); }
    });
    if (cols.length) expanded = cols;
  }
  const betPerLine = bet / game.lineCount;
  const wins = [];
  const paylines = linePatterns(game);
  for (let li = 0; li < game.lineCount; li++) {
    const line = paylines[li];
    const seq = line.slice(0, game.cols).map((r, c) => grid[c][r]);
    let paySym = null;
    for (const s of seq) { if (s !== WILD && s !== scId) { paySym = s; break; } }
    if (!paySym) paySym = WILD;
    if (paySym === scId && scId !== WILD) continue;
    if (paySym === WILD) paySym = Object.keys(pt).find(s => s !== scId);
    let len = 0;
    for (const s of seq) { if (s === paySym || s === WILD || (game.scatterIsWild && s === scId)) len++; else break; }
    if (len < 3) continue;
    let pay = (pt[paySym][len] || 0) * betPerLine;
    let mult = 1;
    if (ctx.fs && game.features.wildMult && seq.slice(0, len).includes(WILD)) {
      mult = rng() < 0.5 ? 2 : 3;
      pay *= mult;
    }
    if (ctx.fs && ctx.fsMult > 1) pay *= ctx.fsMult;
    wins.push({ line: li, symbol: paySym, len, mult, pay, cells: line.slice(0, len).map((r, c) => [c, r]) });
  }
  let scatter = null;
  if (!game.features.noScatter) {
    const cells = [];
    grid.forEach((col, c) => col.forEach((s, r) => { if (s === scId) cells.push([c, r]); }));
    if (cells.length >= 3) {
      const n = Math.min(cells.length, 5);
      const awards = game.fsAwards || FS_AWARD;
      scatter = { count: cells.length, cells, pay: (pt[scId]?.[n] || 0) * bet, fs: ctx.fs ? 5 : awards[n] };
    }
  }
  let expand = null;
  if (ctx.fs && ctx.expandSymbol) {
    const sym = ctx.expandSymbol;
    const reels = [];
    grid.forEach((col, c) => { if (col.includes(sym)) reels.push(c); });
    const min = ['ring', 'hourglass', 'chalice', 'bell', 'seven', 'watermelon'].includes(sym) ? 2 : 3;
    if (reels.length >= min && pt[sym][reels.length]) {
      const pay = pt[sym][reels.length] * bet * (ctx.fsMult || 1);
      expand = { symbol: sym, reels, pay, cells: reels.flatMap(c => [0, 1, 2].map(r => [c, r])) };
      wins.push({ line: -1, symbol: sym, len: reels.length, mult: ctx.fsMult || 1, pay, cells: expand.cells, expand: true });
    }
  }
  const win = wins.reduce((a, w) => a + w.pay, 0) + (scatter ? scatter.pay : 0);
  return { grid, wins, scatter, expand, expanded, win };
}

function playLines(game, rng, bet, opts) {
  const strips = buildStrips(game, false, rng);
  const base = linesRound(game, strips, rng, bet, { fs: false, fsMult: 1 });
  base.mode = 'base';
  const rounds = [base];
  let fs = null;
  if (base.scatter && base.scatter.fs) {
    let count = base.scatter.fs;
    let fsMult = 1, expandSymbol = null;
    if (game.features.fsChoice) {
      const m = opts.mode === 'underworld' ? { spins: 5, mult: 5 } : { spins: 10, mult: 2 };
      count = m.spins; fsMult = m.mult;
    }
    if (game.features.book || game.features.expanding) {
      const candidates = Object.keys(PAYTABLES[game.paytable]).filter(s => s !== (game.wildId || 'wild') && s !== scatterId(game));
      expandSymbol = candidates[Math.floor(rng() * candidates.length)];
    }
    const fsStrips = buildStrips(game, true, rng);
    let played = 0, fsWin = 0, guard = 0;
    while (played < count && guard < 150) {
      const r = linesRound(game, fsStrips, rng, bet, { fs: true, fsMult, expandSymbol });
      r.mode = 'fs'; r.fsIndex = played + 1; r.fsTotal = count;
      rounds.push(r);
      fsWin += r.win; played++; guard++;
      if (r.scatter && r.scatter.fs) count = Math.min(count + r.scatter.fs, 100);
    }
    fs = { awarded: base.scatter.fs, played, win: fsWin, mult: fsMult, expandSymbol, mode: opts.mode || null };
  }
  return { rounds, fs, totalWin: rounds.reduce((a, r) => a + r.win, 0) };
}

function tumbleGame(game, rng, bet, ctx, cluster) {
  const pt = PAYTABLES[game.paytable];
  const weights = WEIGHTS[game.paytable];
  const scId = scatterId(game);
  const cols = game.cols, rows = game.rows, N = cols * rows;
  let grid = Array.from({ length: N }, () => pickWeighted(rng, weights));
  const steps = [];
  let seqWin = 0, orbSum = 0, scatterCount = 0, mult = ctx.startMult || 1, tumbles = 0;
  const orbChance = ctx.fs ? 0.008 : 0.004;
  const rollOrbs = (indices) => {
    if (!game.features.orbs) return [];
    const orbs = [];
    for (const i of indices) if (rng() < orbChance) orbs.push({ idx: i, value: ORB_VALUES[Math.floor(rng() * ORB_VALUES.length)] });
    return orbs;
  };
  const findWins = (g) => {
    const wins = [];
    if (cluster) {
      const seen = new Set();
      for (let i = 0; i < N; i++) {
        if (seen.has(i) || g[i] === scId) continue;
        const sym = g[i], stack = [i], cells = [];
        seen.add(i);
        while (stack.length) {
          const cur = stack.pop(); cells.push(cur);
          const c = cur % cols, r = Math.floor(cur / cols);
          for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nc = c + dc, nr = r + dr;
            if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
            const ni = nr * cols + nc;
            if (!seen.has(ni) && g[ni] === sym) { seen.add(ni); stack.push(ni); }
          }
        }
        if (cells.length >= 5) {
          const tier = cells.length >= 12 ? 12 : cells.length >= 10 ? 10 : cells.length >= 8 ? 8 : cells.length >= 6 ? 6 : 5;
          wins.push({ symbol: sym, count: cells.length, cells, pay: (pt[sym][tier] || 0) * bet * mult });
        }
      }
    } else {
      const bySym = {};
      g.forEach((s, i) => { if (s !== scId) (bySym[s] ||= []).push(i); });
      const minC = game.minCount || 8;
      for (const sym in bySym) {
        const cells = bySym[sym];
        if (cells.length >= minC) {
          const tier = cells.length >= 12 ? 12 : cells.length >= 10 ? 10 : cells.length >= 8 ? 8 : minC;
          wins.push({ symbol: sym, count: cells.length, cells, pay: (pt[sym][tier] || 0) * bet * mult });
        }
      }
    }
    return wins;
  };
  let orbs = rollOrbs([...Array(N).keys()]);
  scatterCount = grid.filter(s => s === scId).length;
  while (tumbles < 20) {
    const wins = findWins(grid);
    steps.push({ grid: [...grid], wins, orbs, mult });
    orbSum += orbs.reduce((a, o) => a + o.value, 0);
    if (!wins.length) break;
    seqWin += wins.reduce((a, w) => a + w.pay, 0);
    const removed = new Set(wins.flatMap(w => w.cells));
    scatterCount += 0;
    const next = new Array(N).fill(null);
    const newCells = [];
    for (let c = 0; c < cols; c++) {
      const kept = [];
      for (let r = rows - 1; r >= 0; r--) { const i = r * cols + c; if (!removed.has(i)) kept.push(grid[i]); }
      for (let r = rows - 1; r >= 0; r--) {
        const i = r * cols + c;
        const fromBottom = rows - 1 - r;
        if (fromBottom < kept.length) next[i] = kept[fromBottom];
        else { next[i] = pickWeighted(rng, weights); newCells.push(i); if (next[i] === scId) scatterCount++; }
      }
    }
    grid = next;
    orbs = rollOrbs(newCells);
    if (cluster) mult += 1;
    tumbles++;
  }
  let win = seqWin;
  if (game.features.orbs && orbSum > 0) win = seqWin * orbSum;
  let fs = 0;
  const scTable = cluster ? FS_CLUSTER : FS_SCATTER;
  const scMin = cluster ? 3 : 4;
  if (scatterCount >= scMin) fs = ctx.fs ? 5 : scTable[Math.min(scatterCount, cluster ? 5 : 6)];
  const scatterPay = scatterCount >= scMin && pt[scId] ? (pt[scId][Math.min(scatterCount, cluster ? 5 : 6)] || 0) * bet : 0;
  win += scatterPay;
  return { steps, win, orbSum, scatterCount, scatterPay, fs, finalMult: mult };
}

function playTumble(game, rng, bet, opts, cluster) {
  const base = tumbleGame(game, rng, bet, { fs: false, startMult: 1 }, cluster);
  base.mode = 'base';
  const rounds = [base];
  let fs = null;
  if (base.fs) {
    let count = base.fs, played = 0, fsWin = 0, guard = 0;
    let persist = game.features.persistMult ? 2 : 1;
    while (played < count && guard < 120) {
      const r = tumbleGame(game, rng, bet, { fs: true, startMult: persist }, cluster);
      r.mode = 'fs'; r.fsIndex = played + 1; r.fsTotal = count;
      rounds.push(r);
      fsWin += r.win; played++; guard++;
      if (game.features.persistMult) persist = Math.min(r.finalMult, 12);
      if (r.fs) count = Math.min(count + r.fs, 100);
    }
    fs = { awarded: base.fs, played, win: fsWin, persistMult: game.features.persistMult || false };
  }
  return { rounds, fs, totalWin: rounds.reduce((a, r) => a + r.win, 0) };
}

export function playSpin(game, rng, bet, opts = {}) {
  return game.engine === 'lines' ? playLines(game, rng, bet, opts) : playTumble(game, rng, bet, opts, game.engine === 'cluster');
}

export function simulate(game, seed, spins, bet = 1) {
  const rng = mulberry32(seed);
  let total = 0, hits = 0, maxWin = 0, fsCount = 0, fsSpins = 0;
  const buckets = { '0': 0, '0-1': 0, '1-5': 0, '5-20': 0, '20-100': 0, '100+': 0 };
  const curve = [];
  let bankroll = 0;
  for (let i = 0; i < spins; i++) {
    const res = playSpin(game, rng, bet, {});
    const w = res.totalWin;
    total += w; bankroll += w - bet;
    if (w > 0) hits++;
    if (w > maxWin) maxWin = w;
    if (res.fs) { fsCount++; fsSpins += res.fs.played; }
    const x = w / bet;
    if (x === 0) buckets['0']++;
    else if (x < 1) buckets['0-1']++;
    else if (x < 5) buckets['1-5']++;
    else if (x < 20) buckets['5-20']++;
    else if (x < 100) buckets['20-100']++;
    else buckets['100+']++;
    if (i % Math.max(1, Math.floor(spins / 200)) === 0) curve.push(bankroll);
  }
  return {
    spins, bet, rtp: total / (spins * bet), hitRate: hits / spins,
    maxWinX: maxWin / bet, fsEvery: fsCount ? spins / fsCount : 0, fsSpins,
    buckets, curve,
  };
}
