// vs15godsofwar rules and paytable from the bundled native client.
// Reel-set mixtures and multiplier weights are fixed DEMO estimates, not the
// provider RNG. No runtime calibration, payout scaling or account-dependent math.
import fs from 'node:fs';
const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
export const ZEUS_NATIVE=freeze(JSON.parse(fs.readFileSync(new URL('./zeus-native21.json',import.meta.url))));
export const ZEUS_MAX_WIN_X=15000;
export const ZEUS_MULTIPLIERS=Object.freeze([2,3,4,5,6,7,8,9,10,20,25,50,100]);
export const ZEUS_FREQUENCIES=freeze({
  // ind 0 = Hades, ind 1 = Olympus/Zeus. Every selection is made before draws.
  base:[[[0,.68],[1,.32]],[[3,.67],[5,.33]]],
  featureChance:[.40,.36],
  superFeatureChance:[.25,.335],
  multiplierWeights:[35,24,18,12,8,5,4,3,2,1,.5,.2,.05],
});
const sample=(rng,values,weights)=>{
  let r=rng()*weights.reduce((a,b)=>a+b,0);
  for(let i=0;i<values.length;i++){r-=weights[i];if(r<0)return values[i];}return values.at(-1);
};
const multiplier=rng=>sample(rng,ZEUS_MULTIPLIERS,ZEUS_FREQUENCIES.multiplierWeights);
const clone=g=>g.map(c=>c.slice());

// Highest base award per line, BEFORE external wild multipliers (native rule).
export function zeusLines(grid,coin,reels=[]){
  const wins=[];
  for(let line=0;line<ZEUS_NATIVE.lines.length;line++){
    const positions=ZEUS_NATIVE.lines[line];let best=null;
    for(const symbol of [2,3,4,5,6,7,8,9,10,11,12]){
      let count=0;
      for(const p of positions){const s=grid[p%5][Math.floor(p/5)];if(s!==symbol&&s!==2)break;count++;}
      if(count<3)continue;
      const units=(symbol===2?ZEUS_NATIVE.wildPay:ZEUS_NATIVE.paytable[symbol])[5-count];
      if(units>0&&(!best||units>best.units||(units===best.units&&count>best.count)))best={symbol,count,units};
    }
    if(!best)continue;
    const cells=positions.slice(0,best.count).map(p=>[p%5,Math.floor(p/5)]);
    const sum=cells.reduce((s,[c])=>s+(reels[c]?.value??0),0),mult=Math.max(1,sum);
    wins.push({symbol:best.symbol,line,count:best.count,cells,basePay:best.units*coin,multiplier:mult,pay:best.units*coin*mult});
  }
  return wins;
}

// Hooks are internal deterministic rule-test fixtures, never accepted by HTTP.
export function zeusRound(rng,bet,ctx={},hooks={}){
  const profile=ctx.profile??0,free=!!ctx.free,purchased=!!ctx.forceFs;
  let reelSet;
  if(free){
    const chance=(ctx.superPurchase?ZEUS_FREQUENCIES.superFeatureChance:ZEUS_FREQUENCIES.featureChance)[profile];
    reelSet=rng()<chance?(profile===0?7:13)+Math.floor(rng()*6):6;
  }else{
    const entries=ZEUS_FREQUENCIES.base[profile];
    // Bought entry uses the native trigger family, never a no-scatter duel set.
    // Otherwise an expanding cell could erase a forced trigger scatter.
    reelSet=purchased?(profile===0?0:4):sample(rng,entries.map(x=>x[0]),entries.map(x=>x[1]));
  }
  let grid=hooks.grid?clone(hooks.grid):ZEUS_NATIVE.reels[reelSet].map(strip=>{
    const stop=Math.floor(rng()*strip.length);return Array.from({length:5},(_,r)=>strip[(stop+r)%strip.length]);
  });
  // No scatters in FS and none on reels 2/4. Native strips already satisfy this;
  // guard custom/internal input as well. There is no scatter cash pay.
  grid=grid.map((col,c)=>col.map(s=>s===1&&(free||c%2===1)?12:s));
  if(purchased){
    grid=grid.map(col=>col.map(s=>s===1?12:s));
    for(const c of [0,2,4])grid[c][Math.floor(rng()*5)]=1;
  }
  const sticky=Array.from({length:5},(_,c)=>free&&ctx.sticky?.[c]?{...ctx.sticky[c]}:null);
  for(let c=0;c<5;c++)if(sticky[c])grid[c].fill(2);
  if(ctx.guaranteed){
    // Special purchase: one expanding symbol on the FIRST FS, not a cash floor.
    const available=[0,1,2,3,4].filter(c=>!sticky[c]);
    const c=available[Math.floor(rng()*available.length)];grid[c][Math.floor(rng()*5)]=13;
  }
  const initialGrid=clone(grid),expansions=[];
  const candidates=grid.flatMap((col,c)=>col.includes(13)&&!sticky[c]?[c]:[]);
  let canExpand=free;
  if(!free&&candidates.length){const preview=clone(grid);for(const c of candidates)preview[c].fill(2);canExpand=zeusLines(preview,1).length>0;}
  for(const c of candidates)if(canExpand){
    const value=hooks.multiplier?hooks.multiplier(c):multiplier(rng);
    let loser=hooks.loser?hooks.loser(c):multiplier(rng);
    if(loser===value)loser=ZEUS_MULTIPLIERS[(ZEUS_MULTIPLIERS.indexOf(value)+1)%ZEUS_MULTIPLIERS.length];
    const source=c+5*grid[c].indexOf(13);sticky[c]={value,loser};grid[c].fill(2);
    expansions.push({c,source,value,loser});
  }
  let wins=zeusLines(grid,bet/10,sticky),nominal=wins.reduce((s,w)=>s+w.pay,0);
  const budget=ctx.remainingWin??ZEUS_MAX_WIN_X*bet,maxWinReached=nominal>=budget;
  if(nominal>budget){let left=budget;wins=wins.flatMap(w=>{const pay=Math.min(left,w.pay);left=Math.max(0,left-pay);return pay>0?[{...w,pay,uncappedPay:w.pay}]:[];});}
  const win=Math.min(nominal,budget),cells=grid.flatMap((col,c)=>col.flatMap((s,r)=>s===1?[[c,r]]:[]));
  const round={mode:free?'fs':'base',profile,reelSet,grid:ctx.light?null:grid,initialGrid:ctx.light?null:initialGrid,
    wins:ctx.light?[]:wins,steps:[],scatter:{count:cells.length,cells,pay:0},win,
    fs:!free&&cells.length>=3?10:0,retrigger:0,expansions:ctx.light?[]:expansions,
    sticky:sticky.map(x=>x?{...x}:null),maxWinReached,uncappedWin:nominal>budget?nominal:undefined};
  if(!ctx.light)round.steps=[{grid,wins,win}];
  return round;
}

export function zeusHadesSpin(rng,bet,opts={},hooks={}){
  if(!Number.isFinite(bet)||bet<=0)throw new RangeError('Invalid Zeus stake');
  const profile=opts.profile??0;
  if(![0,1].includes(profile))throw new RangeError('Unsupported Zeus/Hades profile');
  const type=opts.purchaseType??(profile===0?0:2);
  if(opts.forceFs&&(!Number.isInteger(type)||type<0||type>3||(type<2?0:1)!==profile))throw new RangeError('Purchase/profile mismatch');
  const superPurchase=!!opts.forceFs&&(type===1||type===3),limit=ZEUS_MAX_WIN_X*bet;
  const play=(ctx,index)=>hooks.playRound?hooks.playRound(ctx,index):zeusRound(rng,bet,ctx);
  const base=play({profile,forceFs:!!opts.forceFs,remainingWin:limit,light:!!opts.light},0);
  base.mode='base';base.fsTotal=base.maxWinReached?0:base.fs;
  const rounds=opts.light?[]:[base];let total=base.win,feature=0,played=0,sticky=Array(5).fill(null);
  while(base.fs&&played<10&&total<limit){
    const r=play({profile,free:true,superPurchase,guaranteed:superPurchase&&played===0,sticky,remainingWin:limit-total,light:!!opts.light},played+1);
    sticky=r.sticky;played++;r.mode='fs';r.fsIndex=played;r.fsTotalBefore=10;r.fsTotal=r.maxWinReached?played:10;
    total+=r.win;feature+=r.win;if(!opts.light)rounds.push(r);
  }
  const maxWinReached=total>=limit;
  return {rounds,baseWin:base.win,featureWin:feature,totalWin:total,maxWinReached,
    fs:base.fs?{awarded:10,played,win:feature,mode:profile===0?'hades':'zeus',...(maxWinReached?{maxWinReached:true,forfeited:10-played}:{})}:null,
    modelGrade:'approx',model:'native rules/reels; estimated fixed set mixtures',approximate:true,
    symbolNames:opts.light?undefined:Object.fromEntries([1,2,3,4,5,6,7,8,9,10,11,12,13].map(s=>[s,String(s)]))};
}
