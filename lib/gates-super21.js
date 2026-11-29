// Gates Super Scatter feature rules from the bundled game004.json and init.mo_v.
// Reel frequencies, orb hit rates and value weights remain explicit estimates;
// this is not the provider RNG or a calibrated RTP model.
import { gatesOrbChance } from './gates-frequencies21.js';

export const GATES_MAX_WIN_X = 50000;
export const GATES_SUPER_SCATTER_PAYS = [100,500,5000,50000];
// Estimated promotion probability per naturally drawn base-game scatter.
// This preserves the scatter hit rate; it is NOT a provider frequency.
const SUPER_SCATTER_CHANCE = 0.005;
const isScatter = symbol => symbol==='scatter'||symbol==='superScatter';

export const GATES_ORB_VALUES = [2,3,4,5,6,8,10,12,15,20,25,50,100,250,500];
// Orbs are now sampled at every cell, including losing screens, rather than
// only winning cells. Keep this estimated per-cell rate separate from payouts.
const ORB_WEIGHTS = [30,25,20,18,15,12,10,8,6,5,4,2,1,0.3,0.1];

export function gatesOrbValue(rng, superMode = false) {
  return sampleGatesOrb(rng,GATES_ORB_VALUES,ORB_WEIGHTS,superMode?10:0);
}

export function sampleGatesOrb(rng, allowed, weights, minimum = 0) {
  const values = allowed.map((value,i)=>({value,weight:weights[i]})).filter(x=>x.value>=minimum);
  let roll = rng()*values.reduce((sum,x)=>sum+x.weight,0);
  for (const item of values) { roll-=item.weight; if (roll<0) return item.value; }
  return values.at(-1).value;
}

// hooks are for deterministic rule tests only; engine21 never forwards user
// options into them. A cell carries its orb value through gravity/refills.
const SUPER_RULES={superScatter:true,maxWinX:GATES_MAX_WIN_X,orbValue:(rng,ctx)=>gatesOrbValue(rng,ctx.free&&ctx.purchaseType===1)};

export function gatesSuperRound(model,rng,bet,ctx={},hooks={}) {
  return gatesRound(model,rng,bet,ctx,hooks,SUPER_RULES);
}

// Shared tumble mechanics; each game supplies its own audited feature rules.
export function gatesRound(model, rng, bet, ctx, hooks, rules) {
  const {game,symbols,strips} = model;
  const [cols,rows] = game.grid.split('x').map(Number);
  const orbChance = gatesOrbChance(game.id,ctx);
  const cell = x => {
    const value = typeof x==='string' ? {symbol:x} : {...x};
    // Neither FS nor the triggering spin of a purchase uses Super Scatters.
    if((!rules.superScatter||ctx.free||ctx.forceFs)&&value.symbol==='superScatter')value.symbol='scatter';
    return value;
  };
  const draw = c => {
    const value = cell(hooks.draw ? hooks.draw(c) : rng()<orbChance
      ? {symbol:'orb',value:rules.orbValue(rng,ctx)}
      : {symbol:strips[c][Math.floor(rng()*strips[c].length)]});
    if(rules.superScatter&&!hooks.draw&&!ctx.free&&!ctx.forceFs&&value.symbol==='scatter'&&rng()<SUPER_SCATTER_CHANCE)value.symbol='superScatter';
    return value;
  };
  let grid = hooks.initialGrid ? hooks.initialGrid.map(col=>col.map(cell))
    : Array.from({length:cols},(_,c)=>Array.from({length:rows},()=>draw(c)));
  if (ctx.forceFs) {
    grid = grid.map(col=>col.map(x=>x.symbol==='scatter'?{symbol:symbols.at(-1).id}:x));
    for(let c=0;c<4;c++) grid[c][Math.floor(rng()*rows)]={symbol:'scatter'};
  }
  const snapshot = () => grid.map(col=>col.map(x=>x.symbol));
  const visibleOrbs = () => grid.flatMap((col,c)=>col.flatMap((x,r)=>x.symbol==='orb'?[{c,r,value:x.value}]:[]));
  const initialGrid = ctx.light ? null : snapshot();
  const steps = [];
  let basePay = 0;
  // Same bounded synthetic cascade budget as the other local tumble models.
  for(let tumble=0;tumble<12;tumble++) {
    const counts = new Map();
    grid.forEach((col,c)=>col.forEach((x,r)=>{
      if(isScatter(x.symbol)||x.symbol==='orb') return;
      if(!counts.has(x.symbol)) counts.set(x.symbol,[]);
      counts.get(x.symbol).push([c,r]);
    }));
    const wins = [];
    for(const [symbol,cells] of counts) {
      if(cells.length<8) continue;
      const def = symbols.find(s=>s.id===symbol);
      const band = cells.length>=12?2:cells.length>=10?1:0;
      const pay = Number(def?.pay[band]||0)*bet;
      if(pay>0) wins.push({symbol,label:def.label,count:cells.length,cells,pay});
    }
    const win = wins.reduce((sum,w)=>sum+w.pay,0);
    if(!ctx.light) steps.push({grid:snapshot(),wins,win,orbs:visibleOrbs(),multiplier:1});
    basePay+=win;
    if(!wins.length) break;
    const removed = new Set(wins.flatMap(w=>w.cells.map(([c,r])=>`${c}:${r}`)));
    for(let c=0;c<cols;c++) {
      const keep = grid[c].filter((_,r)=>!removed.has(`${c}:${r}`));
      grid[c] = [...Array.from({length:rows-keep.length},()=>draw(c)),...keep];
    }
    if(tumble===11&&!ctx.light) steps.push({grid:snapshot(),wins:[],win:0,orbs:visibleOrbs(),multiplier:1});
  }
  // Scatters and orbs persist through tumbles. Evaluate the final screen once,
  // including symbols that arrived in a refill, not once per displayed frame.
  const cells = grid.flatMap((col,c)=>col.flatMap((x,r)=>isScatter(x.symbol)?[[c,r]]:[]));
  const superCells = grid.flatMap((col,c)=>col.flatMap((x,r)=>x.symbol==='superScatter'?[[c,r]]:[]));
  const count = cells.length, superCount = superCells.length;
  // The Super Scatter award replaces (does not stack with) the normal award.
  const scatterPay = count<4 ? 0 : superCount>0
    ? GATES_SUPER_SCATTER_PAYS[Math.min(superCount,4)-1]*bet
    : Number(game.scatter.pay[Math.min(count-4,game.scatter.pay.length-1)])*bet;
  const retrigger = ctx.free&&count>=3 ? 5 : 0;
  const orbs = visibleOrbs();
  const orbSum = orbs.reduce((sum,o)=>sum+o.value,0);
  const multiplierBefore = ctx.free ? Number(ctx.totalMultiplier||0) : 0;
  const collected = basePay>0&&orbSum>0;
  const multiplierAfter = multiplierBefore+(collected?orbSum:0);
  // During FS the accumulated multiplier applies only when a new orb lands
  // and the tumble sequence has a symbol win. Scatter awards are not multiplied.
  const appliedMultiplier = collected ? (ctx.free?multiplierAfter:orbSum) : 1;
  const result = {
    grid:initialGrid,steps,win:basePay*appliedMultiplier+scatterPay,
    scatter:{count,cells,superCount,superCells,pay:scatterPay,stepIndex:ctx.light?undefined:steps.length-1},
    fs:!ctx.free&&count>=4?15:0,retrigger,orbSum,
    multiplierBefore,multiplierAfter,appliedMultiplier,
  };
  return capGatesRound(result,Math.max(0,ctx.remainingWin??rules.maxWinX*bet),basePay);
}

// Cap a cycle's remaining cash budget explicitly, never by multiplying payouts.
// Normal symbol awards are paid as shown, then the orb uplift, then scatters.
function capGatesRound(result, budget, base) {
  const nominal = result.win;
  if(nominal<budget) return result;
  result.maxWinReached=true;
  result.retrigger=0; // all remaining features are forfeited at the maximum
  if(nominal===budget) return result;
  result.uncappedWin=nominal;
  result.win=budget;
  // Light simulations omit steps, but must use identical money and RNG paths.
  if(!result.steps.length){
    const left=Math.max(0,budget-Math.min(base,budget)-Math.max(0,nominal-base-result.scatter.pay));
    result.scatter={...result.scatter,uncappedPay:result.scatter.pay,pay:Math.min(result.scatter.pay,left)};
    return result;
  }
  let left=budget;
  const kept=[];
  for(const step of result.steps) {
    if(!step.wins.length){kept.push(step);continue;}
    const wins=[];
    for(const w of step.wins){
      const pay=Math.min(w.pay,left);
      if(pay>0)wins.push(pay<w.pay?{...w,uncappedPay:w.pay,pay}:w);
      left=Math.max(0,left-pay);
    }
    kept.push({...step,wins,win:wins.reduce((sum,w)=>sum+w.pay,0)});
    if(left===0){
      // Reaching the limit mid-combination is the only partial paytable award.
      kept.push({...step,wins:[],win:0});
      const end=step.grid;
      const cells=[],superCells=[];
      end.forEach((col,c)=>col.forEach((symbol,r)=>{
        if(isScatter(symbol))cells.push([c,r]);
        if(symbol==='superScatter')superCells.push([c,r]);
      }));
      result.steps=kept;
      result.orbSum=step.orbs.reduce((sum,o)=>sum+o.value,0);
      result.multiplierAfter=result.multiplierBefore+(budget>0?result.orbSum:0);
      result.appliedMultiplier=budget>0&&result.orbSum>0?result.multiplierAfter:1;
      result.scatter={count:cells.length,cells,superCount:superCells.length,superCells,pay:0,uncappedPay:result.scatter.pay,stepIndex:kept.length-1};
      return result;
    }
  }
  const uplift=Math.max(0,nominal-base-result.scatter.pay);
  left=Math.max(0,left-uplift);
  result.scatter={...result.scatter,uncappedPay:result.scatter.pay,pay:Math.min(result.scatter.pay,left)};
  return result;
}

// A single paid cycle shares the x50000 limit across the base and every FS.
// The callback is supplied by engine21; tests can use scripted rounds without
// adding any forced-outcome option to the HTTP API.
export function gatesSuperCycle(playRound, bet, opts = {}) {
  return gatesCycle(playRound,bet,opts,GATES_MAX_WIN_X);
}

export function gatesCycle(playRound, bet, opts, maxWinX) {
  const limit=maxWinX*bet, rounds=[];
  const purchaseType=opts.forceFs?(opts.purchaseType??0):undefined;
  const base=playRound({forceFs:!!opts.forceFs,purchaseType,ante:!!opts.ante,remainingWin:limit});
  base.mode='base';base.fsTotal=base.maxWinReached?0:base.fs;
  if(!opts.light)rounds.push(base);
  let totalWin=base.win,fsWin=0,played=0,count=base.fs,totalMultiplier=0;
  while(played<count&&totalWin<limit){
    const r=playRound({free:true,purchaseType,totalMultiplier,remainingWin:limit-totalWin});
    r.mode='fs';r.fsIndex=++played;r.fsTotalBefore=count;
    totalMultiplier=r.multiplierAfter;count+=r.retrigger;
    totalWin=Math.min(limit,totalWin+r.win);fsWin+=r.win;
    r.fsTotal=r.maxWinReached?played:count;
    if(!opts.light)rounds.push(r);
    if(r.maxWinReached)break;
  }
  const maxWinReached=totalWin>=limit;
  const fs=base.fs?{awarded:base.fs,played,win:fsWin,mode:opts.mode||null,
    ...(maxWinReached?{maxWinReached:true,forfeited:count-played}:{})}:null;
  return {rounds,fs,baseWin:base.win,featureWin:fsWin,totalWin,maxWinReached};
}
