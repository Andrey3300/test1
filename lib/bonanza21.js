// Big Bass Bonanza: separate native rules/protocol; no Splash modifiers/buy.
import fs from 'node:fs';
import {BONANZA_FREQUENCIES as F} from './bonanza-frequencies21.js';
export const BONANZA_DATA=JSON.parse(fs.readFileSync(new URL('./bonanza-data21.json',import.meta.url)));
export const BONANZA_NAMES={'1':'Scatter','2':'Рыбак WILD','3':'Удочка','4':'Ящик','5':'Стрекоза','6':'Поплавок','7':'Денежная рыба','8':'A','9':'K','10':'Q','11':'J','12':'10'};
export const bonanzaCash=n=>Math.round((n+Number.EPSILON)*100)/100;
const cash=bonanzaCash,cell=p=>[p%5,Math.floor(p/5)];
export const bonanzaFlat=g=>g[0].flatMap((_,r)=>g.map(c=>Number(c[r])));
const grid=flat=>Array.from({length:5},(_,c)=>Array.from({length:3},(_,r)=>String(flat[r*5+c])));
export const bonanzaFsAward=n=>n<3?0:n===3?10:n===4?15:20;
function weighted(rng,weights){let x=rng()*weights.reduce((a,b)=>a+b,0);for(let i=0;i<weights.length;i++){x-=weights[i];if(x<0)return i;}return weights.length-1;}
const position=(rng,weights,excluded)=>weighted(rng,weights.map((w,p)=>excluded.has(p)?0:w));
export function bonanzaLines(flat,bet){
 const wins=[];
 for(const [line,path]of BONANZA_DATA.lines.entries()){
  let best=null;
  for(let symbol=3;symbol<=12;symbol++){
   let count=0;while(count<5&&(flat[path[count]]===symbol||flat[path[count]]===2))count++;
   const coins=count?BONANZA_DATA.paytable[symbol]?.[5-count]||0:0;
   if(coins>0&&(!best||coins>best.coins))best={symbol,count,coins};
  }
  if(best)wins.push({symbol:String(best.symbol),label:BONANZA_NAMES[best.symbol],line,count:best.count,cells:path.slice(0,best.count).map(cell),pay:cash(best.coins*bet/10)});
 }return wins;
}
// Direct deterministic hooks are only for tests/replay. HTTP never accepts them.
export function bonanzaRound(rng,bet,ctx={},hooks={}){
 const free=!!ctx.free,set=ctx.reelSet??(free?3:weighted(rng,F.baseSetWeights));
 const ordinary=free?F.freeRegular:F.baseRegular;
 let flat;
 if(hooks.initialGrid)flat=hooks.initialGrid.map(Number);
 else{
  flat=Array.from({length:15},(_,p)=>weighted(rng,ordinary[p%5]));
  if(free){
   const pairs=ctx.collectorPresent===undefined?F.freeRolePairs:F.freeRolePairs.filter(p=>p[0]===Number(ctx.collectorPresent));
   const [collectors,fish]=pairs[weighted(rng,pairs.map(v=>v[2]))],used=new Set();
   for(let n=0;n<collectors;n++){const p=position(rng,F.freeCollectorPositions,used);flat[p]=2;used.add(p);}
   for(let n=0;n<fish;n++){const p=position(rng,F.freeFishPositions,used);flat[p]=7;used.add(p);}
  }else{
   const mask=weighted(rng,F.baseScatterMasks[set]);
   for(let c=0;c<5;c++)if(mask&(1<<c))flat[5*Math.floor(rng()*3)+c]=1;
  }
 }
 if(flat.length!==15||flat.some(s=>!Number.isInteger(s)||s<1||s>12))throw new Error('Bonanza requires fifteen native symbols');
 if(free&&flat.includes(1))throw new Error('No FS scatters in Bonanza model');
 const collectors=free?flat.filter(s=>s===2).length:0,multiplier=free?[1,2,3,10][ctx.activeLevel??0]:1;
 const fishWeights=free?(collectors?F.collectFishWeights:F.freeFishWeights):F.baseFishWeights;
 // Native values are displayed ordered by row-major fish position in this sample.
 const values=hooks.money?null:flat.filter(s=>s===7).map(()=>F.fishValues[weighted(rng,fishWeights)]).sort((a,b)=>a-b);let j=0;
 const mo=hooks.money?hooks.money.slice():flat.map(s=>s===7?values[j++]:s===2&&free?multiplier:0);
 if(mo.length!==15||mo.some(v=>!Number.isFinite(v)||v<0))throw new Error('Invalid Bonanza money');
 // Fish labels are denomination coins; collector labels are multipliers (mma).
 for(let p=0;p<15;p++)if(flat[p]===2)mo[p]=free?multiplier:0;
 const fishCoins=flat.reduce((s,v,p)=>s+(v===7?mo[p]:0),0),nominalFish=cash(fishCoins*multiplier*collectors*bet/10);
 const budget=cash(ctx.remainingWin??BONANZA_DATA.maxWinX*bet);let paid=0;
 const wins=bonanzaLines(flat,bet).map(w=>{const pay=cash(Math.min(w.pay,Math.max(0,budget-paid)));paid=cash(paid+pay);return{...w,pay,...(pay<w.pay?{uncappedPay:w.pay}:{})};}).filter(w=>w.pay>0);
 const fishPay=cash(Math.min(nominalFish,Math.max(0,budget-paid))),win=cash(paid+fishPay),sc=flat.flatMap((s,p)=>s===1?[p]:[]);
 const sa=hooks.sa||Array.from({length:5},(_,c)=>weighted(rng,ordinary[c])),sb=hooks.sb||Array.from({length:5},(_,c)=>weighted(rng,ordinary[c]));
 return {grid:grid(flat),wins,win,featurePay:fishPay,scatter:{count:sc.length,cells:sc.map(cell),pay:0},maxWinReached:win>=budget,
  bonanza:{reelSet:set,mo,sa,sb,collectorCount:collectors,multiplier,fishCoins,fishPay,nominalFish,collectionCoins:fishCoins*multiplier*collectors}};
}
export function bonanzaCycle(base,playRound,bet,opts={}){
 const rounds=[],limit=cash(BONANZA_DATA.maxWinX*bet);let total=base.win,freeWin=0,played=0,cp=0,level=0;
 const initial=base.maxWinReached?0:bonanzaFsAward(base.scatter.count);let count=initial,batchEnd=initial,batchStart=0;
 base.mode='base';base.fsTotal=initial;if(!opts.light)rounds.push(base);
 while(played<count&&total<limit){
  const before=count,activeLevel=level,r=playRound({free:true,activeLevel,batchSize:batchEnd-batchStart,batchOffset:played-batchStart,remainingWin:cash(limit-total)});cp+=r.bonanza.collectorCount;played++;
  // Bank fishermen during the batch. Wire level changes at its final spin, but
  // that spin still pays with the OLD multiplier. No further award at level 4.
  const retrigger=!r.maxWinReached&&played===batchEnd&&level<3&&cp>=4*(level+1)?10:0;
  if(retrigger){level++;count+=10;batchStart=played;batchEnd=count;}
  r.mode='fs';r.fsIndex=played;r.fsTotalBefore=before;r.retrigger=retrigger;r.fsTotal=r.maxWinReached?played:count;
  r.bonanza={...r.bonanza,cp,level,activeLevel};total=cash(total+r.win);freeWin=cash(freeWin+r.win);if(!opts.light)rounds.push(r);
 }
 return {rounds,totalWin:total,baseWin:base.win,featureWin:freeWin,maxWinReached:total>=limit,
  fs:initial?{awarded:initial,played,win:freeWin,...(played<count?{forfeited:count-played}:{})}:null,
  approximate:true,modelGrade:'approx',model:'Bonanza native paytable/rules; fixed estimated symbolic grids/conditional fish values; not provider RNG',symbolNames:opts.light?undefined:BONANZA_NAMES};
}
export function bonanzaSpin(rng,bet,opts={}){
 if(opts.forceFs||opts.purchaseType!==undefined||opts.ante||opts.profile!==undefined)throw new RangeError('Bonanza has no purchase, ante or profile');
 if(!Number.isFinite(bet)||bet<=0)throw new RangeError('Invalid Bonanza stake');
 const base=bonanzaRound(rng,bet);let schedule;
 return bonanzaCycle(base,ctx=>{
  if(ctx.batchOffset===0){
   // Fixed local batch-count estimate, not a provider quota claim. Recomputed
   // inside this one paid cycle, never based on wallet/account/history/results.
   const target=weighted(rng,F.batchCollectorWeights)*ctx.batchSize/10;
   const n=Math.min(ctx.batchSize,Math.floor(target)+(rng()<target%1?1:0));schedule=new Set();
   const positions=Array.from({length:ctx.batchSize},(_,i)=>F.collectorOffsetWeights[Math.min(i,9)]);
   for(let i=0;i<n;i++)schedule.add(position(rng,positions,schedule));
  }
  return bonanzaRound(rng,bet,{...ctx,collectorPresent:schedule.has(ctx.batchOffset)});
 },bet,opts);
}
