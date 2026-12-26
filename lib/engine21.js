import { tigerSpin } from './tiger21.js';
import { oxSpin } from './ox21.js';
import { wbsSpin } from './wbs21.js';
import { banditSpin } from './bandit21.js';
import { rabbitSpin } from './rabbit21.js';
import { streakSpin } from './streak21.js';
/* Server-side educational models for the 21 local slot demonstrations.
 * Extracted local reel data is used where available (17–19). Other games use
 * explicit, rule-shaped approximations from games21.js; there is no RTP
 * multiplier and the admin target never changes a spin result.
 */
import crypto from 'node:crypto';
import { MATH_ALL, mathGrade } from './games21.js';
import { AVIATOR23_ID } from './aviator-model23.js';
import { JETX_ID } from './jetx-model24.js';
import { MINES22_ID, minesSimSpin } from './mines22.js';
import { sim21ServerSpin, sim21Supports } from './sim21.js';
import { gatesSuperRound, gatesSuperCycle } from './gates-super21.js';
import { gates1000Round, gates1000Cycle } from './gates1000-21.js';
import { gatesOlympusRound, gatesOlympusCycle } from './gates-olympus21.js';
import { GATES_FREQUENCIES } from './gates-frequencies21.js';
import { splashSpin } from './splash21.js';
import { bonanzaSpin } from './bonanza21.js';
import { fallenSpin } from './fallen21.js';
import { bookSpin } from './book21.js';
import { walkingSpin } from './walking21.js';
import { hotSpin } from './hot21.js';
import { crownSpin } from './crown21.js';
import { coinsSpin } from './coins21.js';
import { eruptionSpin } from './eruption21.js';
import { sugarSpin } from './sugar21.js';
import { sweetSpin } from './sweet21.js';
import { zeusHadesSpin } from './zeus-hades21.js';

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

const GAMES = new Map(MATH_ALL.map(g => [g.id, g]));
const MODEL_CACHE = new Map();
const STRIP_CACHE = new Map();
const FEATURE = {
  '01-fortune-tiger': { respin: true, wild: 0 },
  '02-hot-hot-fruit': { scatterMin: 3, freeSpins: 8, hotFrames: true },
  '03-gates-olympus-1000': { scatterMin: 4, freeSpins: 15, orbs: true, orbMax: 1000 },
  '04-gates-olympus': { scatterMin: 4, freeSpins: 15, orbs: true, orbMax: 500 },
  '05-sugar-rush-1000': { scatterMin: 3, freeSpins: 10, persistentCells: true },
  // Without original feature reels, fishing hits use estimated per-game rates.
  '06-big-bass-splash': { scatterMin: 3, freeSpins: 10, wild: 0, fishing: true, fishingChance:0.08 },
  '07-fortune-rabbit-ka': { scatterMin: 99, scatterPayMin:3, freeSpins: 3, coinBonus: true },
  '08-gates-super-scatter': { scatterMin: 4, freeSpins: 15, orbs: true, orbMax: 500 },
  '09-sweet-bonanza-1000': { scatterMin: 4, freeSpins: 10, orbs: true, orbMax: 1000 },
  '10-big-bass-bonanza': { scatterMin: 3, freeSpins: 10, wild: 0, fishing: true, fishingChance:0.15 },
  '11-book-of-dead': { scatterMin: 3, freeSpins: 10, book: true },
  // Zeus/Hades has a separate native-rule module; never use generic tumble.
  '13-walking-dead-2': { scatterMin: 3, freeSpins: 10, walkers: true },
  '14-fortune-ox': { respin: true, wild: 0 },
  '15-wild-bounty-showdown': { scatterMin: 3, freeSpins: 8, waysMultiplier: true },
  '16-shining-crown': { jackpotCards: true, wild: 0 },
  // Cash Eruption feature-value range is estimated; local bonus strips are absent.
  '21-cash-eruption': { scatterMin: 3, freeSpins: 10, collection: true, collectionMin:2, collectionMax:11 },
};

const BASE_WEIGHTS = [0.48, 0.62, 0.78, 0.94, 1.12, 1.3, 1.48, 1.68, 1.9, 2.1];
// Synthetic reel-frequency profiles approximated per game against its public
// RTP reference. Positive values make higher-pay symbols more common; negative
// values make them rarer. These never scale a payout or read the admin target.
const MODEL_ALPHA = {
  '02-hot-hot-fruit':0.91, '03-gates-olympus-1000':-0.45, '04-gates-olympus':-0.45,
  '05-sugar-rush-1000':1.63, '06-big-bass-splash':0, '07-fortune-rabbit-ka':2.2,
  '08-gates-super-scatter':-0.45, '09-sweet-bonanza-1000':0.93, '10-big-bass-bonanza':-0.15,
  '11-book-of-dead':0.77, '13-walking-dead-2':1.25,
  '15-wild-bounty-showdown':1.39, '16-shining-crown':0.15,
  '21-cash-eruption':0.5,
};
function expandedSymbols(game) {
  const out = [];
  for (let i = 0; i < game.syms.length; i++) {
    const s = game.syms[i];
    const n = s.n;
    let copies = 1;
    if (/4 вида|4 цвета|4 kinds/i.test(n)) copies = 4;
    else if (/5 видов|5 вида|a\/k\/q\/j\/10/i.test(n)) copies = 5;
    else if (/2 вида|2 вида/i.test(n)) copies = 2;
    for (let k = 0; k < copies; k++) out.push({ id: `s${i}_${k}`, baseId: i, label: copies > 1 ? `${n} ${k + 1}` : n, pay: s.pay || [] });
  }
  return out;
}

// --- «Приближённая к реальной» калибровка (near-real math) ---
// Вес символа обратно пропорционален его выплате (низкие символы чаще).
// Частота скаттеров подбирается под реальный хитрейт фриспинов игры (binomial CDF).
// Глобальный winScale докручивает общий RTP до публичного значения (rtpPub).
const FS_HIT = {
  '03-gates-olympus-1000':0.0033, '04-gates-olympus':0.0033, '08-gates-super-scatter':0.004,
  '09-sweet-bonanza-1000':0.005, '05-sugar-rush-1000':0.005, '06-big-bass-splash':0.008,
  '10-big-bass-bonanza':0.008, '20-book-of-the-fallen':0.008,
  '11-book-of-dead':0.008, '02-hot-hot-fruit':0.01, '07-fortune-rabbit-ka':0.012,
  '13-walking-dead-2':0.01, '15-wild-bounty-showdown':0.008, '16-shining-crown':0.02,
  '21-cash-eruption':0.01,
};
function symValue(sym){ if(!sym||!sym.pay||!sym.pay.length) return 1; const p=sym.pay.map(Number).filter(v=>v>0); return p.length?p.reduce((a,b)=>a+b,0)/p.length:1; }
function binomAtLeast(n,k,p){ let p0=Math.pow(1-p,n), sum=p0; for(let i=1;i<k;i++){ p0=p0*p/(1-p)*(n-i+1)/i; sum+=p0; } return 1-sum; }
function solveScatterP(n,min,hit){ let lo=0,hi=1; for(let it=0;it<46;it++){ const m=(lo+hi)/2; if(binomAtLeast(n,min,m)>hit) hi=m; else lo=m; } return (lo+hi)/2; }
function scatterPFor(game){
  if(!game.scatter) return 0;
  if(game.id==='16-shining-crown') return 0; // джекпот-карты, а не FS-скаттеры
  const [cols,rows]=String(game.grid).split('x').map(Number);
  const n=cols*rows, min=FEATURE[game.id]?.scatterMin||3;
  const hit=FS_HIT[game.id] ?? (game.rtpPub>97?0.004:0.006);
  return Math.max(0.002, Math.min(0.12, solveScatterP(n,min,hit)));
}
// Денежное значение «рыбы»/«ящика» во фриспинах рыболовных игр (×ставка).
function moneyFishValue(rng, bet){
  const vals=[2,5,10,15,20,25,50], w=[20,18,14,12,10,8,6];
  let t=w.reduce((a,b)=>a+b,0), r=rng()*t;
  for(let i=0;i<vals.length;i++){ r-=w[i]; if(r<=0) return vals[i]*bet; }
  return 2*bet;
}
const CALIB=new Map();
function quickModel(game,a,scatterP){
  const symbols=expandedSymbols(game);
  const strength=symbols.map(s=>Math.max(0.01, symValue(s)));
  const sb=Math.exp(strength.reduce((s,v)=>s+Math.log(v),0)/Math.max(1,strength.length));
  const weights=symbols.map((s,i)=>BASE_WEIGHTS[Math.min(s.baseId,BASE_WEIGHTS.length-1)]*Math.pow(strength[i]/sb,a)*(i>6?1.08:1));
  if(game.id==='01-fortune-tiger'||game.id==='14-fortune-ox') weights[0]*=0.22;
  if(game.id==='06-big-bass-splash'||game.id==='10-big-bass-bonanza') weights[0]*=0.5;
  return { game, symbols, weights, rule:FEATURE[game.id]||{}, scatter:game.scatter?'scatter':null, alpha:a, scatterP, winScale:1 };
}
function quickRtp(game,a,ws){
  const m=quickModel(game,a,scatterPFor(game));
  let total=0,n=40000;
  for(const seed of [0xC0FFEE, 0x1234ABCD, 0x55AA55AA, 0x0F0F0F0F]){
    const rng=mulberry32(seed ^ Math.floor(ws*1000));
    for(let i=0;i<n/4;i++){ const r=playApprox(m,rng,1,{light:true}); total+=(r.totalWin||0)*ws; }
  }
  return total/n;
}
function calibrate(game){
  if(CALIB.has(game.id)) return CALIB.get(game.id);
  const target=(game.rtpPub||96)/100;
  const a=MODEL_ALPHA[game.id] ?? 0.8;
  const base=quickRtp(game,a,1);
  let ws=base>0?target/base:1; ws=Math.max(0.05,Math.min(20,ws));
  const res={a,winScale:ws,scatterP:scatterPFor(game)};
  CALIB.set(game.id,res); return res;
}

function modelFor(game) {
  const cacheKey = game.id;
  if (MODEL_CACHE.has(cacheKey)) return MODEL_CACHE.get(cacheKey);
  // Gates awards must remain the client paytable amounts. RTP calibration by
  // scaling cash breaks both the minimum award and per-combination accounting.
  const c = ['03-gates-olympus-1000','04-gates-olympus','08-gates-super-scatter'].includes(game.id)
    ? { a:MODEL_ALPHA[game.id], scatterP:scatterPFor(game), winScale:1 }
    : calibrate(game);
  const model = quickModel(game, c.a, c.scatterP);
  model.winScale = c.winScale;
  MODEL_CACHE.set(cacheKey, model);
  return model;
}

function hash32(text) { let h=2166136261; for(let i=0;i<text.length;i++) h=Math.imul(h^text.charCodeAt(i),16777619); return h>>>0; }
// Gates needs a separate natural-base frequency profile: reusing the bonus
// profile (-0.45) overconcentrated cheap gems and returned ~490% in 400k cycles.
// Fixed offline estimate with the current full rules, NOT provider reel data,
// payout scaling, an admin target, or any account/balance-dependent adjustment.
const GATES_BASE_ALPHA = 0.10;
function makeStrips(model, _rng, free = false, purchased = false, ante = false) {
  const { game, symbols, rule } = model;
  const naturalGatesBase = ['03-gates-olympus-1000','04-gates-olympus','08-gates-super-scatter'].includes(game.id)&&!free&&!purchased;
  const anteGates = naturalGatesBase&&ante;
  // Paid ante has more scatters and per-game calibrated strip alphas.
  const anteAlpha = GATES_FREQUENCIES.anteAlpha?.[game.id] ?? (game.id==='08-gates-super-scatter'?GATES_FREQUENCIES.superAnteAlpha:0.13);
  const naturalAlpha = GATES_FREQUENCIES.naturalAlpha?.[game.id] ?? GATES_BASE_ALPHA;
  const alpha = naturalGatesBase ? (anteGates?anteAlpha:naturalAlpha) : model.alpha;
  const key=`${game.id}:${alpha}:${free?1:0}${anteGates?':ante':''}`;
  if(STRIP_CACHE.has(key)) return STRIP_CACHE.get(key);
  const weights = naturalGatesBase ? quickModel(game,alpha,model.scatterP).weights : model.weights;
  const [cols, rows] = String(game.grid).split('x').map(Number);
  const scatterP = anteGates ? solveScatterP(cols*rows,4,FS_HIT[game.id]*2) : model.scatterP;
  const scatterMean = model.scatter ? ((rule.scatterPayMin || rule.scatterMin || 3) >= 4 ? 0.55 : 0.35) : 0;
  const strips = [];
  const tag=`${game.id}:${free?1:0}`;
  const shuffleRng=mulberry32(hash32(`${tag}:symbols`));
  const scatterRng=mulberry32(hash32(`${tag}:scatters`));
  const targetStops=240;
  for (let c = 0; c < cols; c++) {
    const strip = [];
    const reelWeights=symbols.map((_,s)=>weights[s] * (free && rule.walkers && s === 0 ? 1.2 : 1));
    const weightTotal=reelWeights.reduce((sum,w)=>sum+w,0);
    const exactCounts=reelWeights.map(w=>targetStops*w/weightTotal);
    const counts=exactCounts.map(Math.floor);
    let remainder=targetStops-counts.reduce((sum,n)=>sum+n,0);
    const order=exactCounts.map((n,i)=>({i,frac:n-counts[i]})).sort((a,b)=>b.frac-a.frac);
    for(let i=0;i<remainder;i++) counts[order[i].i]++;
    for(let s=0;s<symbols.length;s++) for(let n=0;n<counts[s];n++) strip.push(symbols[s].id);
    const scatterN = scatterP > 0 ? Math.round(scatterP * targetStops) : 0;
    for(let i=0;i<scatterN;i++) strip.push('scatter');
    for (let i = strip.length - 1; i > 0; i--) { const j = Math.floor(shuffleRng() * (i + 1)); [strip[i], strip[j]] = [strip[j], strip[i]]; }
    strips.push(strip);
  }
  STRIP_CACHE.set(key,strips);
  return strips;
}

function reelGrid(strips, rows, rng) {
  return strips.map(strip => {
    const stop = Math.floor(rng() * strip.length);
    return Array.from({ length: rows }, (_, r) => strip[(stop + r) % strip.length]);
  });
}

function payAt(symbol, count) {
  if (!symbol) return 0;
  const ix = count - 3;
  return ix >= 0 ? Number(symbol.pay[ix] || 0) : 0;
}

function lineSet(cols, rows, count) {
  const out = [];
  const add = line => { if (line.length === cols && !out.some(x => x.join(',') === line.join(','))) out.push(line); };
  if (cols === 3 && rows === 3) [[1,1,1],[0,0,0],[2,2,2],[0,1,2],[2,1,0]].forEach(add);
  if (cols === 5 && rows === 3) {
    const common = [[1,1,1,1,1],[0,0,0,0,0],[2,2,2,2,2],[0,1,2,1,0],[2,1,0,1,2],[0,0,1,0,0],[2,2,1,2,2],[1,0,0,0,1],[1,2,2,2,1],[0,1,1,1,0]];
    common.forEach(add);
  }
  const line = [];
  const walk = c => {
    if (out.length >= count) return;
    if (c === cols) { add(line.slice()); return; }
    for (let r = 0; r < rows && out.length < count; r++) { line[c] = r; walk(c + 1); }
  };
  walk(0);
  return out.slice(0, count);
}

function lineRound(model, rng, bet, ctx = {}) {
  const { game, symbols, rule, scatter } = model;
  const [cols, rows] = game.grid.split('x').map(Number);
  const strips = makeStrips(model, rng, !!ctx.free);
  let grid = reelGrid(strips, rows, rng);
  if (ctx.forceFs && game.id === '06-big-bass-splash') {
    grid = grid.map(col => col.map(s => s === 'scatter' ? symbols[1].id : s));
    for (let c = 0; c < rule.scatterMin; c++) grid[c][Math.floor(rng() * rows)] = 'scatter';
  }
  if (rule.hotFrames && rng() < 0.08) {
    const c = 1 + Math.floor(rng() * Math.max(1, cols - 2));
    const r = Math.floor(rng() * rows);
    const copy = grid[c][r];
    if (r + 1 < rows) grid[c][r + 1] = copy;
  }
  if (ctx.expandSymbol && Number.isInteger(ctx.expandReel) && grid[ctx.expandReel]?.includes(ctx.expandSymbol)) {
    grid[ctx.expandReel] = grid[ctx.expandReel].map(s => s === 'scatter' ? s : ctx.expandSymbol);
  }
  if (ctx.walker && rng() < 0.07) {
    const c = Math.floor(rng() * cols);
    grid[c] = Array(rows).fill(symbols[rule.wild || 0].id);
  }
  const wild = rule.wild == null ? null : symbols[rule.wild]?.id;
  const bookWild = rule.book ? 'scatter' : null;
  const paylines = lineSet(cols, rows, Number(game.lines || game.ways || 5));
  const wins = [];
  if (game.engine === 'ways') {
    const totalWays = Math.pow(rows, cols);
    for (const sym of symbols) {
      let length = 0, ways = 1;
      for (let c = 0; c < cols; c++) {
        const n = grid[c].filter(x => x === sym.id || x === wild).length;
        if (!n) break;
        length++; ways *= n;
      }
      const pay = payAt(sym, length);
      if (pay > 0) wins.push({ symbol: sym.id, label: sym.label, count: length, ways, pay: pay * bet * ways / totalWays, cells: [] });
    }
  } else {
    const betPerLine = bet / paylines.length;
    for (let li = 0; li < paylines.length; li++) {
      const cells = paylines[li].map((r, c) => [c, r]);
      const seq = cells.map(([c, r]) => grid[c][r]);
      let best = null, len = 0;
      for (const sym of symbols) {
        let n = 0;
        for (const s of seq) { if (s === sym.id || s === wild || s === bookWild) n++; else break; }
        if (n >= 3 && payAt(sym, n) > (best ? payAt(best, len) : 0)) { best = sym; len = n; }
      }
      if (best) {
        const winningCells = cells.slice(0, len);
        const pay = payAt(best, len) * betPerLine * (ctx.mult || 1);
        wins.push({ line: li + 1, symbol: best.id, label: best.label, count: len, pay, cells: winningCells });
      }
    }
  }
  const scatterCells = [];
  if (scatter) grid.forEach((col, c) => col.forEach((s, r) => { if (s === scatter) scatterCells.push([c, r]); }));
  const scatterMin = rule.scatterMin || 3;
  const scatterN = scatterCells.length;
  const scatterPayMin = rule.scatterPayMin || scatterMin;
  const scatterPay = scatterN >= scatterPayMin ? (Number(game.scatter?.pay?.[Math.min(game.scatter.pay.length - 1, scatterN - scatterPayMin)] || 0) * bet) : 0;
  let fs = scatterN >= scatterMin ? (rule.freeSpins || 10) : 0;
  let featurePay = 0;
  let fishingRetrigger = false;
  if (rule.jackpotCards && scatterN >= 3) featurePay = [5, 10, 25, 100][Math.floor(rng() * 4)] * bet;
  if (rule.respin && rng() < 0.025 && wins.length) {
    const mult = 2 + Math.floor(rng() * 9);
    const bonusGrid = reelGrid(strips, rows, rng);
    const extra = evalSimpleLines(model, bonusGrid, bet, paylines, mult);
    featurePay += extra.win;
  }
  if (rule.coinBonus && !ctx.free && rng() < 0.003) {
    fs = 3;
    featurePay += (10 + Math.floor(rng() * 90)) * bet;
  }
  if (ctx.free && rule.fishing) {
    const moneyId = symbols.find(s => /рыб|box|fish|money|снаст/i.test(s.label))?.id || symbols[3]?.id;
    const fisherId = rule.wild != null ? symbols[rule.wild]?.id : null;
    let hasFisher = false, collected = 0, fishN = 0;
    for (const col of grid) for (const s of col) {
      if (fisherId && s === fisherId) hasFisher = true;
      if (s === moneyId) { fishN++; collected += moneyFishValue(rng, bet); }
    }
    if (hasFisher && fishN > 0) featurePay += collected * ((ctx.fishing && ctx.fishing.mult) || 1);
    if (ctx.fishing && hasFisher) {
      ctx.fishing.hits++;
      if (ctx.fishing.hits % 4 === 0) { ctx.fishing.level++; ctx.fishing.mult = Math.min(10, ctx.fishing.level + 1); fishingRetrigger = true; }
    }
  }
  if (ctx.free && rule.coinBonus && rng() < 0.25) featurePay += (1 + Math.floor(rng() * 15)) * bet;
  if (ctx.free && rule.collection) {
    const min=rule.collectionMin ?? 2, max=rule.collectionMax ?? 26;
    featurePay += (min + Math.floor(rng() * (max - min + 1))) * bet;
  }
  const win = wins.reduce((s, x) => s + x.pay, 0) + scatterPay + featurePay;
  if (ctx.free && rule.waysMultiplier) win *= ctx.mult || 1;
  const out = { grid, wins, scatter: { count: scatterN, cells: scatterCells, pay: scatterPay }, featurePay, win, fs, paylines, fishingRetrigger:false };
  return out;
}

function evalSimpleLines(model, grid, bet, paylines, mult) {
  const { game, symbols, rule } = model;
  const wild = rule.wild == null ? null : symbols[rule.wild]?.id;
  let win = 0;
  for (const line of paylines) {
    const seq = line.map((r,c) => grid[c][r]);
    const sym = symbols.find(s => s.id === seq.find(x => x !== wild));
    if (!sym) continue;
    let n = 0; for (const x of seq) { if (x === sym.id || x === wild) n++; else break; }
    if (n >= 3) win += payAt(sym, n) * bet / paylines.length * mult;
  }
  return { win };
}

function bandIndex(labels, count) {
  for (let i = 0; i < labels.length; i++) {
    const m = String(labels[i]).match(/^(\d+)(?:-(\d+)|\+)?$/);
    if (!m) continue;
    const lo = Number(m[1]), hi = m[2] ? Number(m[2]) : Infinity;
    if (count >= lo && count <= hi) return i;
  }
  return -1;
}

function waysRound(model, rng, bet, ctx = {}) {
  const { game, symbols, rule } = model;
  const [cols, rows] = game.grid.split('x').map(Number);
  const strips = makeStrips(model, rng, !!ctx.free);
  let grid = reelGrid(strips, rows, rng);
  const initialGrid = grid.map(col => col.slice());
  const scatterCells = [];
  grid.forEach((col,c) => col.forEach((s,r) => { if (s === 'scatter') scatterCells.push([c,r]); }));
  const scatterN = scatterCells.length;
  const scatterMin = rule.scatterMin || 3;
  const scatterPayMin = rule.scatterPayMin || scatterMin;
  const scatterPay = scatterN >= scatterPayMin ? Number(game.scatter?.pay?.[Math.min(game.scatter.pay.length - 1, scatterN - scatterPayMin)] || 0) * bet : 0;
  const fs = scatterN >= scatterMin ? (rule.freeSpins || 8) : 0;
  const wild = rule.wild == null ? null : symbols[rule.wild]?.id;
  const steps = [];
  const totalWays = Math.pow(rows, cols);
  let total = 0, multiplier = ctx.mult || 1, tumbleNo = 0;
  while (tumbleNo < 12) {
    const wins = [], removed = new Set();
    for (const sym of symbols) {
      let length = 0, ways = 1;
      const cells = [];
      for (let c = 0; c < cols; c++) {
        const positions = [];
        for (let r = 0; r < rows; r++) if (grid[c][r] === sym.id || (wild && grid[c][r] === wild)) positions.push(r);
        if (!positions.length) break;
        length++; ways *= positions.length;
        for (const r of positions) cells.push([c,r]);
      }
      const pay = payAt(sym, length);
      if (pay > 0) {
        wins.push({ symbol:sym.id, label:sym.label, count:length, ways, cells, pay:pay * bet * ways / totalWays * multiplier });
        for (const [c,r] of cells) removed.add(`${c}:${r}`);
      }
    }
    const stepWin = wins.reduce((sum, item) => sum + item.pay, 0);
    if (!ctx.light) steps.push({ grid:grid.map(col=>col.slice()), wins, orbs:[], multiplier, win:stepWin });
    if (!wins.length) break;
    total += stepWin;
    const next = Array.from({length:cols},()=>Array(rows).fill(null));
    for (let c=0;c<cols;c++) {
      const keep=[];
      for (let r=rows-1;r>=0;r--) if (!removed.has(`${c}:${r}`)) keep.push(grid[c][r]);
      let r=rows-1;
      for (const s of keep) next[c][r--]=s;
      while (r>=0) next[c][r--]=strips[c][Math.floor(rng()*strips[c].length)];
    }
    grid=next; tumbleNo++;
    if (rule.waysMultiplier) multiplier=Math.min(5,multiplier+1);
  }
  return { grid:ctx.light?null:initialGrid, steps, wins:steps.find(step=>step.wins.length)?.wins||[], scatter:{count:scatterN,cells:scatterCells,pay:scatterPay}, win:total+scatterPay, fs, finalMultiplier:multiplier };
}

function tumbleRound(model, rng, bet, ctx = {}) {
  const { game, symbols, rule } = model;
  const [cols, rows] = game.grid.split('x').map(Number);
  const strips = makeStrips(model, rng, !!ctx.free, !!ctx.forceFs, !!ctx.ante);
  if(game.id==='04-gates-olympus') return gatesOlympusRound({game,symbols,strips},rng,bet,ctx);
  if(game.id==='03-gates-olympus-1000') return gates1000Round({game,symbols,strips},rng,bet,ctx);
  if(game.id==='08-gates-super-scatter') return gatesSuperRound({game,symbols,strips},rng,bet,ctx);
  let grid = reelGrid(strips, rows, rng);
  const scatterCells = [];
  grid.forEach((col,c) => col.forEach((s,r) => { if (s === 'scatter') scatterCells.push([c,r]); }));
  const scatterN = scatterCells.length;
  const scatterMin = rule.scatterMin || 4;
  const scatterPayMin = rule.scatterPayMin || scatterMin;
  const scatterPay = scatterN >= scatterPayMin ? Number(game.scatter?.pay?.[Math.min(game.scatter.pay.length - 1, scatterN - scatterPayMin)] || 0) * bet : 0;
  const fs = scatterN >= scatterMin ? (rule.freeSpins || 10) : 0;
  const mem = ctx.memory || Array.from({ length: cols }, () => Array(rows).fill(0));
  const steps = [];
  let total = 0, tumbleNo = 0, orbSum = 0;
  let multiplier = ctx.mult || 1;
  while (tumbleNo < 12) {
    const groups = [];
    if (game.engine === 'cluster') {
      const seen = new Set();
      for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
        const key = `${c}:${r}`, sym = grid[c][r];
        if (seen.has(key) || sym === 'scatter') continue;
        const stack = [[c,r]], cells = []; seen.add(key);
        while (stack.length) {
          const [x,y] = stack.pop(); cells.push([x,y]);
          for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
            const nx=x+dx, ny=y+dy, nk=`${nx}:${ny}`;
            if (nx>=0 && nx<cols && ny>=0 && ny<rows && !seen.has(nk) && grid[nx][ny]===sym) { seen.add(nk); stack.push([nx,ny]); }
          }
        }
        const ix = bandIndex(game.bandLabels || ['5-6','7-8','9+'], cells.length);
        if (ix >= 0 && cells.length >= (game.clusterMin || 5)) {
          const symDef = symbols.find(s => s.id === sym);
          const pay = Number(symDef?.pay?.[ix] || 0) * bet;
          if (pay > 0) groups.push({ symbol:sym, label:symDef.label, count:cells.length, cells, pay });
        }
      }
    } else {
      const counts = new Map();
      grid.forEach((col,c) => col.forEach((sym,r) => { if (sym !== 'scatter') { if (!counts.has(sym)) counts.set(sym, []); counts.get(sym).push([c,r]); } }));
      for (const [sym,cells] of counts) {
        const ix = bandIndex(game.bandLabels || ['8-9','10-11','12+'], cells.length);
        if (ix >= 0) {
          const def = symbols.find(s => s.id === sym);
          const pay = Number(def?.pay?.[ix] || 0) * bet;
          if (pay > 0) groups.push({ symbol:sym, label:def.label, count:cells.length, cells, pay });
        }
      }
    }
    const stepBase = groups.reduce((s,w)=>s+w.pay,0);
    let stepWin = stepBase * multiplier;
    if (rule.persistentCells) {
      for (const w of groups) {
        const cellMult = w.cells.reduce((s,[c,r])=>s+mem[c][r],0);
        w.multiplier = Math.max(1,cellMult); w.pay = Number(symbols.find(x=>x.id===w.symbol)?.pay?.[bandIndex(game.bandLabels,w.count)] || 0) * bet * Math.max(1,cellMult);
      }
      stepWin = groups.reduce((s,w)=>s+w.pay,0);
    }
    const removed = new Set(groups.flatMap(w=>w.cells.map(([c,r])=>`${c}:${r}`)));
    const orbs = [];
    if (groups.length && rule.orbs) {
      for (const [c,r] of groups.flatMap(w=>w.cells)) if (rng() < 0.003) {
      const roll = rng();
        const value = roll < 0.88 ? 2 + Math.floor(rng() * 4)
        : roll < 0.98 ? 6 + Math.floor(rng() * 10)
        : roll < 0.998 ? 16 + Math.floor(rng() * Math.min(85, Number(rule.orbMax || 100) - 15))
        : Math.min(Number(rule.orbMax || 100), 100 + Math.floor(rng() * Math.max(1, Number(rule.orbMax || 100) - 99)));
        orbs.push({ c,r,value }); orbSum += value;
      }
    }
    if (!ctx.light) steps.push({ grid: grid.map(c=>c.slice()), wins: groups, orbs, multiplier, win: stepWin });
    if (!groups.length) break;
    total += stepWin;
    if (rule.persistentCells) for (const w of groups) for (const [c,r] of w.cells) mem[c][r] = Math.min(1024, Math.max(2, mem[c][r] * 2));
    const next = Array.from({length:cols},()=>Array(rows).fill(null));
    for (let c=0;c<cols;c++) {
      const keep=[];
      for (let r=rows-1;r>=0;r--) if (!removed.has(`${c}:${r}`)) keep.push(grid[c][r]);
      let r=rows-1;
      for (const s of keep) next[c][r--]=s;
      while (r>=0) next[c][r--]=strips[c][Math.floor(rng()*strips[c].length)];
    }
    grid=next; tumbleNo++;
    if (rule.waysMultiplier) multiplier=Math.min(5,multiplier+1);
  }
  if (rule.orbs && orbSum > 0) total *= Math.max(1, Math.min(Number(rule.orbMax), orbSum));
  const collectionMin=rule.collectionMin ?? 2, collectionMax=rule.collectionMax ?? 26;
  const featurePay = rule.collection && fs ? bet * (collectionMin + Math.floor(rng()*(collectionMax-collectionMin+1))) : 0;
  if (featurePay) total += featurePay;
  return { grid: steps[0]?.grid || (ctx.light ? null : grid), steps, scatter:{count:scatterN,cells:scatterCells,pay:scatterPay}, featurePay, win: total + scatterPay, fs, finalMultiplier:multiplier, orbSum, memory:mem };
}

function playApprox(model, rng, bet, opts = {}) {
  const { game, rule } = model;
  const rounds = [];
  const playRound = ctx => game.engine === 'ways'
    ? waysRound(model, rng, bet, { ...ctx, light:!!opts.light })
    : game.engine === 'tumble' || game.engine === 'cluster'
      ? tumbleRound(model, rng, bet, { ...ctx, light:!!opts.light })
      : lineRound(model, rng, bet, ctx);
  if(['03-gates-olympus-1000','04-gates-olympus','08-gates-super-scatter'].includes(game.id)){
    const cycle=game.id==='04-gates-olympus'?gatesOlympusCycle:game.id==='03-gates-olympus-1000'?gates1000Cycle:gatesSuperCycle;
    const result=cycle(playRound,bet,opts);
    return {...result,modelGrade:mathGrade(game),model:game.source,approximate:true,
      symbolNames:opts.light?undefined:{...Object.fromEntries(model.symbols.map(s=>[s.id,s.label])),scatter:'Scatter',superScatter:'Super Scatter',orb:'Multiplier'}};
  }
  let base = playRound({ forceFs:!!opts.forceFs, purchaseType:opts.purchaseType });
  // Покупка фичи (buy>0): сервер считает полный бонус принудительно —
  // базовый раунд + freespins, как будто скаттеры уже выпали.
  if (opts.forceFs && !base.fs) base.fs = rule.freeSpins || 10;
  if (!base.steps && !opts.light) base.steps = [{ grid:base.grid, wins:base.wins || [], win:base.win }];
  if (!opts.light) { base.mode = 'base'; rounds.push(base); }
  let totalWin = base.win;
  let fs = null;
  if (base.fs) {
    let count = base.fs, played = 0, fsWin = 0;
    let mult = 1;
    let memory = base.memory;
    const fish = { hits:0, level:1, mult:1 };
    while (played < count && played < 40) {
      const expandSymbol = rule.book ? model.symbols[Math.floor(rng()*model.symbols.length)].id : null;
      const cols = Number(game.grid.split('x')[0]);
      const expandReel = rule.book ? Math.floor(rng() * cols) : null;
      const ctx = { free:true, mult, expandSymbol, expandReel, walker:rule.walkers, memory, fishing:fish, light:!!opts.light };
      const r = playRound(ctx);
      if (!r.steps && !opts.light) r.steps = [{ grid:r.grid, wins:r.wins || [], win:r.win }];
      if (!opts.light) { r.mode='fs'; r.fsIndex=played+1; r.fsTotal=count; rounds.push(r); }
      fsWin+=r.win; played++;
      if (rule.persistentCells && r.memory) memory=r.memory;
      if (r.fishingRetrigger) count = Math.min(40, count + 10);
      if (r.scatter?.count >= (rule.scatterMin||3)) count = Math.min(40, count + (rule.fishing ? 10 : 3));
      if (rule.waysMultiplier && game.engine !== 'ways') mult=Math.min(5,mult+1);
    }
    fs = { awarded:base.fs, played, win:fsWin, mode:opts.mode || null };
    totalWin += fsWin;
  }
  if (rule.respin && !fs && base.featurePay > 0) fs={ awarded:0, played:1, win:base.featurePay, feature:'respin' };
  const ws = model.winScale || 1;
  if (ws !== 1) {
    base.win *= ws;
    if (base.steps) for (const st of base.steps) st.win *= ws;
    for (const r of rounds) if (r.mode === 'fs') { r.win *= ws; if (r.steps) for (const st of r.steps) st.win *= ws; }
  }
  const featureWin = fs?.feature==='respin' ? fs.win*ws : (Number(base.featurePay)||0)*ws + (Number(fs?.win)||0)*ws;
  const totalOut = opts.light ? totalWin*ws : rounds.reduce((s,r)=>s+r.win,0);
  return { rounds, fs, baseWin:base.win, featureWin, totalWin: totalOut, modelGrade:mathGrade(game), model:game.source, approximate:true, symbolNames:opts.light ? undefined : Object.fromEntries(model.symbols.map(s=>[s.id,s.label])) };
}

export function engine21Supports(id) { return id !== AVIATOR23_ID && id !== JETX_ID && (GAMES.has(id) || sim21Supports(id)); }

export function engine21Spin(id, rng, bet, opts = {}) {
  if (id === AVIATOR23_ID || id === JETX_ID) return { rounds:[], fs:null, totalWin:0, modelGrade:'approx', approximate:true, unsupported:true };
  const game = GAMES.get(id);
  if (!game) return { rounds:[], fs:null, totalWin:0, modelGrade:'approx', approximate:true };
  if (id === MINES22_ID) return minesSimSpin(rng, bet, opts);
  if (id==='01-fortune-tiger') return tigerSpin(rng,bet,opts);
  if (id==='14-fortune-ox') return oxSpin(rng,bet,opts);
  if (id==='15-wild-bounty-showdown') return wbsSpin(rng,bet,opts);
  if (id==='17-le-bandit') return banditSpin(rng,bet,opts);
  if (id==='07-fortune-rabbit-ka') return rabbitSpin(rng,bet,opts);
  if (id==='06-big-bass-splash') return splashSpin(rng,bet,opts);
  if (id==='10-big-bass-bonanza') return bonanzaSpin(rng,bet,opts);
  if (id==='20-book-of-the-fallen') return fallenSpin(rng,bet,opts);
  if (id==='11-book-of-dead') return bookSpin(rng,bet,opts);
  if (id==='13-walking-dead-2') return walkingSpin(rng,bet,opts);
  if (id==='02-hot-hot-fruit') return hotSpin(rng,bet,opts);
  if (id==='16-shining-crown') return crownSpin(rng,bet,opts);
  if (id==='18-lucky-streak-3') return streakSpin(rng,bet,opts);
  if (id==='19-crown-coins') return coinsSpin(rng,bet,opts);
  if (id==='21-cash-eruption') return eruptionSpin(rng,bet,opts);
  if (id==='05-sugar-rush-1000') return sugarSpin(rng,bet,opts);
  if (id==='09-sweet-bonanza-1000') return sweetSpin(rng,bet,opts);
  if (id==='12-zeus-vs-hades') return zeusHadesSpin(rng,bet,opts);
  if (sim21Supports(id) && !opts.forceFs) {
    const exact = sim21ServerSpin(id, rng, bet, opts);
    if (exact) {
      const names = expandedSymbols(game);
      const symbolNames = Object.fromEntries(names.map(s=>[s.id,s.label]));
      const grid = (exact.grid || []).map(col => col.map(s => {
        if (s === 'scatter') return s;
        if (typeof s === 'number') { const item=names[s]; if (item) return item.id; const id=`raw${s}`; symbolNames[id]=`Символ ${s}`; return id; }
        return s;
      }));
      return {
        rounds: opts.light ? [] : [{ mode:'base', grid, steps:[{ grid, wins:exact.hits || [], win:exact.baseWin ?? exact.totalWin }], win:exact.baseWin ?? exact.totalWin }],
        fs: exact.fs || null, baseWin:exact.baseWin ?? exact.totalWin, totalWin: exact.totalWin,
        modelGrade: mathGrade(game), model: game.source, exactSim: true,
        approximateFeature: id === '17-le-bandit' || id === '19-crown-coins', approximate: id === '17-le-bandit' || id === '19-crown-coins',
        symbolNames: opts.light ? undefined : symbolNames,
      };
    }
  }
  return playApprox(modelFor(game), rng, bet, opts);
}

export function engine21Sim(id, spins, bet = 1, seed = 12345) {
  const rng = mulberry32(seed >>> 0);
  const n = Math.max(1, Math.min(500000, Math.floor(spins)));
  let total = 0, totalSq = 0, hits = 0, maxWin = 0, fs = 0;
  const buckets = { '0':0, '0-1x':0, '1-5x':0, '5-20x':0, '20-100x':0, '100x+':0 };
  for (let i = 0; i < n; i++) {
    const r = engine21Spin(id, rng, bet, { light:true });
    const win = r.totalWin || 0, x = win / bet;
    total += win; totalSq += x*x; if (win > 0) hits++; if (win > maxWin) maxWin = win; if (r.fs) fs++;
    if (!x) buckets['0']++; else if (x < 1) buckets['0-1x']++; else if (x < 5) buckets['1-5x']++; else if (x < 20) buckets['5-20x']++; else if (x < 100) buckets['20-100x']++; else buckets['100x+']++;
  }
  const rtp = total / (n * bet);
  const variance = Math.max(0, totalSq/n - rtp*rtp);
  const se = Math.sqrt(variance/n);
  return { spins:n, rtp, hit:hits/n, fsFreq:fs/n, maxWinX:maxWin/bet, buckets, confidence95:[Math.max(0,rtp-1.96*se),rtp+1.96*se], featureRateEstimated:id==='17-le-bandit'||id==='19-crown-coins' };
}
