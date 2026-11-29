// Gates Super Scatter feature rules from the bundled game004.json and init.mo_v.
// Reel frequencies, orb hit rates and value weights remain explicit estimates;
// this is not the provider RNG or a calibrated RTP model.
export const GATES_ORB_VALUES = [2,3,4,5,6,8,10,12,15,20,25,50,100,250,500];
// Orbs are now sampled at every cell, including losing screens, rather than
// only winning cells. Keep this estimated per-cell rate separate from payouts.
const ORB_CHANCE = {base:0.004,free:0.002};
const ORB_WEIGHTS = [30,25,20,18,15,12,10,8,6,5,4,2,1,0.3,0.1];

export function gatesOrbValue(rng, superMode = false) {
  const values = GATES_ORB_VALUES.map((value,i)=>({value,weight:ORB_WEIGHTS[i]})).filter(x=>!superMode||x.value>=10);
  let roll = rng()*values.reduce((sum,x)=>sum+x.weight,0);
  for (const item of values) { roll-=item.weight; if (roll<0) return item.value; }
  return values.at(-1).value;
}

// hooks are for deterministic rule tests only; engine21 never forwards user
// options into them. A cell carries its orb value through gravity/refills.
export function gatesSuperRound(model, rng, bet, ctx = {}, hooks = {}) {
  const {game,symbols,strips} = model;
  const [cols,rows] = game.grid.split('x').map(Number);
  const cell = x => typeof x==='string' ? {symbol:x} : {...x};
  const draw = c => cell(hooks.draw ? hooks.draw(c) : rng()<(ctx.free?ORB_CHANCE.free:ORB_CHANCE.base)
    ? {symbol:'orb',value:gatesOrbValue(rng,ctx.free&&ctx.purchaseType===1)}
    : {symbol:strips[c][Math.floor(rng()*strips[c].length)]});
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
      if(x.symbol==='scatter'||x.symbol==='orb') return;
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
  const cells = grid.flatMap((col,c)=>col.flatMap((x,r)=>x.symbol==='scatter'?[[c,r]]:[]));
  const count = cells.length;
  const scatterPay = count>=4 ? Number(game.scatter.pay[Math.min(count-4,game.scatter.pay.length-1)])*bet : 0;
  const retrigger = ctx.free&&count>=3 ? 5 : 0;
  const orbs = visibleOrbs();
  const orbSum = orbs.reduce((sum,o)=>sum+o.value,0);
  const multiplierBefore = ctx.free ? Number(ctx.totalMultiplier||0) : 0;
  const collected = basePay>0&&orbSum>0;
  const multiplierAfter = multiplierBefore+(collected?orbSum:0);
  // During FS the accumulated multiplier applies only when a new orb lands
  // and the tumble sequence has a symbol win. Scatter awards are not multiplied.
  const appliedMultiplier = collected ? (ctx.free?multiplierAfter:orbSum) : 1;
  return {
    grid:initialGrid,steps,win:basePay*appliedMultiplier+scatterPay,
    scatter:{count,cells,pay:scatterPay,stepIndex:ctx.light?undefined:steps.length-1},
    fs:!ctx.free&&count>=4?15:0,retrigger,orbSum,
    multiplierBefore,multiplierAfter,appliedMultiplier,
  };
}
