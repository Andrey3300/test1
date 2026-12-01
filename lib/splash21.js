// Big Bass Splash: native symbols/ten lines/coin paytable/feature protocol.
// Symbolic grids and event/money weights are fixed observational estimates.
import fs from 'node:fs';
import {SPLASH_FREQUENCIES as F}from './splash-frequencies21.js';
export const SPLASH_DATA=JSON.parse(fs.readFileSync(new URL('./splash-data21.json',import.meta.url)));
export const SPLASH_NAMES={'1':'Scatter','2':'Рыбак WILD','3':'Удочка','4':'Ящик','5':'Стрекоза','6':'Поплавок','7':'Денежная рыба','8':'A','9':'K','10':'Q','11':'J','12':'10'};
export const splashFsAward=n=>n<3?0:n===3?10:n===4?15:20;
export const splashCash=n=>Math.round((n+Number.EPSILON)*100)/100;
const cash=splashCash,cell=p=>[p%5,Math.floor(p/5)],grid=flat=>Array.from({length:5},(_,c)=>Array.from({length:3},(_,r)=>String(flat[r*5+c])));
export const splashFlat=g=>g[0].flatMap((_,r)=>g.map(c=>Number(c[r])));
const weighted=(rng,weights)=>{let x=rng()*weights.reduce((a,b)=>a+b,0);for(let i=0;i<weights.length;i++){x-=weights[i];if(x<0)return i;}return weights.length-1;};
const choose=(rng,list)=>list[Math.floor(rng()*list.length)];
const shuffle=(rng,list)=>{const a=list.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
export function splashLines(flat,bet){
 const wins=[];
 for(const [line,path]of SPLASH_DATA.lines.entries()){
  // Wild substitutes, but has no standalone pay; scatter never substitutes.
  let best=null;
  for(let symbol=3;symbol<=12;symbol++){
   let count=0;while(count<5&&(flat[path[count]]===symbol||flat[path[count]]===2))count++;
   const coins=count?SPLASH_DATA.paytable[symbol]?.[5-count]||0:0;
   if(coins>0&&(!best||coins>best.coins))best={symbol,count,coins};
  }
  if(best)wins.push({symbol:String(best.symbol),label:SPLASH_NAMES[best.symbol],line,count:best.count,cells:path.slice(0,best.count).map(cell),pay:cash(best.coins*bet/10)});
 }return wins;
}
// Client strips are visual/reference data, not recovered server stops: only
// 671/5000 ordinary and 41/360 FS columns in the unselected sample match any
// contiguous native window. Generate estimated symbolic columns instead of
// asserting that an impossible literal-stop model reproduces those screens.
const drawTables=new Map();
function regularWeights(set,c){
 if(set<11)return F.baseRegularWeights[c];
 const reel=SPLASH_DATA.reelSets[set][c],weights=Array(13).fill(0);
 for(const symbol of reel)if(symbol!==1&&symbol!==2)weights[symbol]+=symbol===7?F.freeFishWeight:1;
 return weights;
}
function regularSymbol(rng,set,c){
 const key=set+':'+c;
 if(!drawTables.has(key)){
  let sum=0;const cumulative=regularWeights(set,c).map(w=>sum+=w);
  drawTables.set(key,{cumulative,sum});
 }
 const {cumulative,sum}=drawTables.get(key),x=rng()*sum;
 let lo=0,hi=cumulative.length-1;
 while(lo<hi){const mid=(lo+hi)>>1;if(x<cumulative[mid])hi=mid;else lo=mid+1;}return lo;
}
const baseSet=rng=>weighted(rng,F.baseSetWeights);
function drawGrid(rng,set){
 const flat=Array(15),sa=[],sb=[];
 const mask=set<11?weighted(rng,F.baseScatterMaskWeights[set]):0;
 for(let c=0;c<5;c++){
  for(let r=0;r<3;r++)flat[5*r+c]=regularSymbol(rng,set,c);
  if(set<11){
   if(mask&(1<<c))flat[5*Math.floor(rng()*3)+c]=1;
  }else{
   const reel=SPLASH_DATA.reelSets[set][c];
   const chance=Math.min(1,F.freeFishermanFactor*3*reel.filter(s=>s===2).length/reel.length);
   if(rng()<chance)flat[5*Math.floor(rng()*3)+c]=2;
  }
  sa[c]=regularSymbol(rng,set,c);sb[c]=regularSymbol(rng,set,c);
 }return {flat,sa,sb};
}
function flatScatters(flat){return flat.flatMap((s,p)=>s===1?[p]:[]);}
const feature=(type,before,after)=>({type,changes:before.flatMap((s,p)=>s!==after[p]?[{position:p,from:s,to:after[p]}]:[])});
const trail=mods=>['mm','l2','md','mf','fs'].map(k=>k+'~'+(mods[k]?1:0)).join(';');
export function splashModifiers(rng){return Object.fromEntries(Object.entries(F.modifiers).map(([k,p])=>[k,rng()<p]));}
// Hooks supply deterministic grids/features for rules/replay tests ONLY. They are
// not reachable from HTTP game options and never change production draw odds.
// Native trail naming is non-obvious: mm adds fishermen (set 12), mf adds fish
// (set 13); both use set 14. Captures with mm=1,mf=0 confirm set 12.
export function splashRound(rng,bet,ctx={},hooks={}){
 const mods=ctx.modifiers||{},free=!!ctx.free,set=ctx.reelSet??(free?11+(mods.mm?1:0)+(mods.mf?2:0):baseSet(rng));
 const drawn=hooks.initialGrid?{flat:hooks.initialGrid.map(Number),sa:[8,9,10,11,12],sb:[8,9,10,11,12]}:drawGrid(rng,set);
 let flat=drawn.flat,initial=flat.slice(),stf=null;
 if(flat.length!==15||flat.some(x=>!Number.isInteger(x)||x<1||x>12))throw new Error('Splash requires 15 native symbols');
 if(ctx.forceFs){
  flat=flat.map(x=>x===1?8:x);
  const count=3+weighted(rng,F.purchaseScatterWeights),columns=shuffle(rng,[0,1,2,3,4]);
  for(let i=0;i<count;i++)flat[Math.floor(rng()*3)*5+columns[i]]=1;
  initial=flat.slice();
  if(count===3&&rng()<F.purchaseHookChance){const p=choose(rng,flatScatters(flat));initial[p]=8;stf=feature('add_scatter',initial,flat);}
 }else if(!free&&flatScatters(flat).length===2&&(hooks.feature==='add_scatter'||(!hooks.feature&&rng()<F.baseHookChance))){
  const columns=new Set(flatScatters(flat).map(p=>p%5));
  const p=choose(rng,flat.map((_,p)=>p).filter(p=>!columns.has(p%5)));flat=flat.slice();flat[p]=1;stf=feature('add_scatter',initial,flat);
 }
 if(free){
  const fish=flat.filter(x=>x===7).length,collectors=flat.filter(x=>x===2).length,factor=mods.md?F.extraFeatureFactor:1;
  let type=hooks.feature||null;
  if(!type&&collectors&&!fish){const u=rng();if(u<F.freeDynamiteChance*factor)type='post_dynamite';else if(u<(F.freeDynamiteChance+F.freeBazookaChance)*factor)type='post_bazooka';}
  else if(!type&&fish&&!collectors&&rng()<F.freeHookChance*factor)type='post_hook';
  if(type==='post_dynamite'&&collectors&&!fish){
   flat=flat.slice();const cells=shuffle(rng,flat.map((s,p)=>s!==2?p:-1).filter(p=>p>=0));
   const count=1+Math.floor(rng()*Math.min(5,cells.length));for(let i=0;i<count;i++)flat[cells[i]]=7;
   stf=feature(type,initial,flat);
  }else if(type==='post_bazooka'&&collectors&&!fish){
   const replacement=hooks.featureGrid||drawGrid(rng,set).flat;
   flat=flat.map((s,p)=>s===2?2:replacement[p]===2?8:replacement[p]);
   stf=feature(type,initial,flat);
  }else if(type==='post_hook'&&fish&&!collectors){
   // The real post_hook frame replaces a column, with a fisherman at its TOP.
   // HookedReels animates is+s, not necessarily a one-cell shift of old symbols.
   const replacement=hooks.featureGrid;
   const columns=replacement?[...new Set(initial.flatMap((s,p)=>s!==replacement[p]?[p%5]:[]))]:null;
   if(columns&&columns.length!==1)throw new Error('Splash hook must replace one column');
   const c=columns?columns[0]:Math.floor(rng()*5);flat=flat.slice();
   if(replacement){for(let r=0;r<3;r++)flat[5*r+c]=replacement[5*r+c];}
   else{
    for(let r=0;r<3;r++)flat[5*r+c]=regularSymbol(rng,set,c);
    flat[5*Math.floor(rng()*3)+c]=2;
   }
   if(!flat.some(s=>s===2))throw new Error('Splash hook must bring a fisherman');
   stf=feature(type,initial,flat);
  }
 }
 const collectors=free?flat.filter(x=>x===2).length:0;
 const moneyWeights=free&&collectors?F.collectFishWeights:F.fishWeights;
 const mo=hooks.money?hooks.money.slice():flat.map(s=>s===7?F.fishValues[weighted(rng,moneyWeights)]:0);
 const multiplier=free?[1,2,3,10][ctx.activeLevel||0]:1;
 const fishCoins=mo.reduce((a,b)=>a+b,0),nominalFish=cash(fishCoins*bet/10*multiplier*collectors);
 const budget=cash(ctx.remainingWin??5000*bet);let paid=0;
 const wins=splashLines(flat,bet).map(w=>{const pay=cash(Math.min(w.pay,Math.max(0,budget-paid)));paid=cash(paid+pay);return{...w,pay,...(pay<w.pay?{uncappedPay:w.pay}:{})};}).filter(w=>w.pay>0);
 const fishPay=cash(Math.min(nominalFish,Math.max(0,budget-paid))),win=cash(paid+fishPay),sc=flatScatters(flat);
 const fishPositions=flat.flatMap((s,p)=>s===7||s===2?[p]:[]);
 const splash={reelSet:set,initialGrid:stf?grid(initial):null,transform:stf,mo,sa:drawn.sa,sb:drawn.sb,
  collectorCount:collectors,fishCoins,multiplier,fishPay,nominalFish,fishPositions,trail:free?trail(mods):null};
 return {grid:grid(flat),wins,win,featurePay:fishPay,scatter:{count:sc.length,cells:sc.map(cell),pay:0},splash,maxWinReached:win>=budget};
}
export function splashBase(rng,bet,ctx={},hooks={}){
 const first=splashRound(rng,bet,ctx,hooks),steps=[first];let total=first.win;
 let scatters=flatScatters(splashFlat(first.grid));
 const canDown=()=>scatters.length===2&&scatters.every(p=>p<10);
 let go=!first.maxWinReached&&!ctx.forceFs&&!first.splash.transform&&canDown()&&(hooks.feature==='down'||(!hooks.feature&&rng()<F.baseDownChance));
 while(go){
  const previous=steps.at(-1),old=splashFlat(previous.grid);
  const set=rng()<F.downSetKeepChance?previous.splash.reelSet:baseSet(rng);
  const fresh=hooks.downGrids?.[steps.length-1]||drawGrid(rng,set).flat;
  const next=fresh.slice();
  // Condition a continuation on the two retained scatters. Drawing a fresh
  // unconditional mask and merging it with them would overcount third scatters.
  if(!hooks.downGrids?.[steps.length-1]){
   for(let p=0;p<15;p++)if(next[p]===1)next[p]=regularSymbol(rng,set,p%5);
   if(rng()<F.downExtraScatterChance){
    const held=new Set(scatters.map(p=>p%5)),columns=[0,1,2,3,4].filter(c=>!held.has(c));
    const c=choose(rng,columns);next[5*Math.floor(rng()*3)+c]=1;
   }
  }
  for(const c of new Set(scatters.map(p=>p%5))){next[c]=next[c]===1?regularSymbol(rng,set,c):next[c];next[5+c]=old[c];next[10+c]=old[5+c];}
  const removed=[...new Set(scatters.map(p=>10+p%5))];previous.splash.down=removed.map(position=>({position,symbol:old[position]}));
  const r=splashRound(rng,bet,{remainingWin:cash((ctx.remainingWin??5000*bet)-total),reelSet:set},{initialGrid:next,feature:'none'});
  steps.push(r);total=cash(total+r.win);scatters=flatScatters(next);
  go=!r.maxWinReached&&canDown()&&rng()<F.downContinueChance;
 }
 const last=steps.at(-1);return {...last,steps,win:total,wins:steps.flatMap(s=>s.wins),featurePay:0,fs:splashFsAward(last.scatter.count)};
}
export function splashCycle(base,mods,playRound,bet,opts={}){
 const rounds=[],limit=cash(5000*bet);
 let total=base.win,freeWin=0,played=0,cp=0,level=0,activeLevel=0;
 const initial=base.maxWinReached?0:base.fs+(base.fs&&mods.fs?2:0);
 let count=initial,batchEnd=initial;cp=mods.l2?4:0;level=activeLevel=mods.l2?1:0;
 base.mode='base';base.fsTotal=initial;base.splash={...base.splash,modifiers:mods};
 if(!opts.light)rounds.push(base);
 while(played<count&&total<limit){
  const before=count,r=playRound({free:true,modifiers:mods,activeLevel,remainingWin:cash(limit-total)}),oldLevel=level;
  cp+=r.splash.collectorCount;++played;
  // The sample crosses cp=4 on FS7, but lvl/fsmax/fsmore change only on FS10.
  // Bank excess progress; advance at most one level per completed batch.
  // Multiple banked thresholds are an explicit sequential-batch extrapolation.
  const boundary=played===batchEnd;
  const retrigger=!r.maxWinReached&&boundary&&activeLevel<3&&cp>=4*(activeLevel+1)?10+(mods.fs?2:0):0;
  if(retrigger){level=activeLevel+1;count+=retrigger;}
  r.mode='fs';r.fsIndex=played;r.fsTotalBefore=before;r.retrigger=retrigger;r.fsTotal=r.maxWinReached?played:count;
  r.splash={...r.splash,modifiers:mods,cp,level,activeLevel,levelBefore:oldLevel};
  total=cash(total+r.win);freeWin=cash(freeWin+r.win);if(!opts.light)rounds.push(r);
  if(retrigger){activeLevel=level;batchEnd=count;}
 }
 return{rounds,totalWin:total,baseWin:base.win,featureWin:freeWin,maxWinReached:total>=limit,
  fs:initial?{awarded:initial,played,win:freeWin,...(played<count?{forfeited:count-played}:{})}:null,
  approximate:true,modelGrade:'approx',model:'Splash native symbols/paytable/rules; smoothed sample-based grids and event/money estimates',symbolNames:opts.light?undefined:SPLASH_NAMES};
}

export function splashSpin(rng,bet,opts={}){
 const base=splashBase(rng,bet,{forceFs:!!opts.forceFs,remainingWin:cash(5000*bet)}),mods=base.fs?splashModifiers(rng):{};
 return splashCycle(base,mods,ctx=>splashRound(rng,bet,ctx),bet,opts);
}
