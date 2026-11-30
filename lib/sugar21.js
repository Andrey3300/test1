// Sugar Rush 1000: native 7x7 cluster pays and persistent multiplier spots.
// Cell frequencies and purchase-scatter weights are explicit local estimates.
import fs from 'node:fs';
import {SUGAR_FREQUENCIES}from './sugar-frequencies21.js';
export const SUGAR_DATA=JSON.parse(fs.readFileSync(new URL('./sugar-data21.json',import.meta.url)));
export const SUGAR_MAX_WIN_X=25000;
export const SUGAR_NAMES={'1':'Scatter','3':'Красный мишка','4':'Фиолетовый мишка','5':'Оранжевый мишка','6':'Зелёная конфета','7':'Розовая конфета','8':'Фиолетовая конфета','9':'Жёлтая конфета'};
export const sugarFsAward=count=>count<3?0:[10,12,15,20,30][Math.min(4,count-3)];
const cash=n=>Math.round((n+Number.EPSILON)*100)/100;
const neighbours=Array.from({length:49},(_,p)=>[p%7>0?p-1:-1,p%7<6?p+1:-1,p>=7?p-7:-1,p<42?p+7:-1].filter(x=>x>=0));
export function sugarClusters(grid){
 const seen=new Uint8Array(49),groups=[];
 for(let p=0;p<49;p++){
  if(seen[p]||grid[p]<3||grid[p]>9)continue;
  const symbol=grid[p],cells=[],stack=[p];seen[p]=1;
  while(stack.length){const q=stack.pop();cells.push(q);for(const n of neighbours[q])if(!seen[n]&&grid[n]===symbol){seen[n]=1;stack.push(n);}}
  if(cells.length>=5)groups.push({symbol,cells:cells.sort((a,b)=>a-b)});
 }return groups;
}
export function sugarSpots(memory){
 const marked=[],positions=[],values=[];
 for(let p=0;p<49;p++)if(memory[p]===1)marked.push(p);else if(memory[p]>=2){positions.push(p);values.push(2**(memory[p]-1));}
 return {marked,positions,values};
}
// hooks are rule-test inputs only; the HTTP dispatcher does not pass them.
export function sugarRound(rng,bet,ctx={},hooks={}){
 const profile=ctx.free?(ctx.purchaseType===1?SUGAR_FREQUENCIES.super:SUGAR_FREQUENCIES.free):SUGAR_FREQUENCIES.base;
 const weightSum=profile.weights.reduce((s,w)=>s+w,0);
 const draw=c=>{
  if(hooks.draw)return Number(hooks.draw(c));
  if(rng()<profile.scatter)return 1;
  let x=rng()*weightSum;for(let i=0;i<7;i++){x-=profile.weights[i];if(x<0)return i+3;}return 9;
 };
 let grid=hooks.initialGrid?hooks.initialGrid.map(Number):Array.from({length:49},(_,p)=>draw(p%7));
 let memory=ctx.memory?Array.from(ctx.memory):Array(49).fill(ctx.free&&ctx.purchaseType===1?2:0);
 if(grid.length!==49||memory.length!==49)throw new Error('Sugar requires 49 grid/memory cells');
 if(ctx.forceFs){
  grid=grid.map(s=>s===1?9:s);
  let roll=rng(),count=7;
  for(let i=0;i<5;i++){roll-=SUGAR_FREQUENCIES.purchaseScatters[i];if(roll<0){count=i+3;break;}}
  const positions=Array.from({length:49},(_,p)=>p);
  for(let i=0;i<count;i++){const j=i+Math.floor(rng()*(49-i));[positions[i],positions[j]]=[positions[j],positions[i]];grid[positions[i]]=1;}
 }
 const snapshot=()=>Array.from({length:7},(_,c)=>Array.from({length:7},(_,r)=>String(grid[r*7+c])));
 const initialGrid=ctx.light?null:snapshot(),steps=[];
 const budget=cash(ctx.remainingWin??SUGAR_MAX_WIN_X*bet);let total=0;
 // Every paid cluster consumes positive cash from a finite cycle budget. This
 // avoids silently discarding a still-winning screen at a fixed tumble count.
 for(;;){
  const groups=sugarClusters(grid),wins=[];
  for(const group of groups){
   const multiplier=Math.max(1,group.cells.reduce((s,p)=>s+(memory[p]>=2?2**(memory[p]-1):0),0));
   const basePay=cash(SUGAR_DATA.pays[group.symbol][group.cells.length]*bet);
   const nominal=cash(basePay*multiplier),pay=cash(Math.min(nominal,Math.max(0,budget-total-wins.reduce((s,w)=>s+w.pay,0))));
   if(pay>0)wins.push({symbol:String(group.symbol),label:SUGAR_NAMES[group.symbol],count:group.cells.length,cells:group.cells.map(p=>[p%7,Math.floor(p/7)]),basePay,multiplier,pay,...(pay<nominal?{uncappedPay:nominal}:{})});
  }
  const win=cash(wins.reduce((s,w)=>s+w.pay,0));
  if(!ctx.light)steps.push({grid:snapshot(),spots:sugarSpots(memory),wins,win});
  total=cash(total+win);
  if(!wins.length)break;
  const removed=new Set(wins.flatMap(w=>w.cells.map(([c,r])=>r*7+c)));
  for(const p of removed)memory[p]=Math.min(11,memory[p]+1);
  if(total>=budget){if(!ctx.light)steps.push({grid:snapshot(),spots:sugarSpots(memory),wins:[],win:0});break;}
  const next=Array(49);
  for(let c=0;c<7;c++){
   const keep=[];for(let r=0;r<7;r++)if(!removed.has(r*7+c))keep.push(grid[r*7+c]);
   const col=[...Array.from({length:7-keep.length},()=>draw(c)),...keep];for(let r=0;r<7;r++)next[r*7+c]=col[r];
  }grid=next;
 }
 const cells=grid.flatMap((s,p)=>s===1?[[p%7,Math.floor(p/7)]]:[]),count=cells.length;
 const maxWinReached=total>=budget;
 return {grid:initialGrid,steps,win:total,memory,scatter:{count,cells,pay:0,stepIndex:ctx.light?undefined:steps.length-1},
  fs:!ctx.free?sugarFsAward(count):0,retrigger:ctx.free&&!maxWinReached?sugarFsAward(count):0,maxWinReached};
}
export function sugarCycle(playRound,bet,opts={}){
 const limit=cash(SUGAR_MAX_WIN_X*bet),rounds=[],purchaseType=opts.forceFs?(opts.purchaseType??0):undefined;
 const base=playRound({forceFs:!!opts.forceFs,purchaseType,remainingWin:limit});base.mode='base';base.fsTotal=base.maxWinReached?0:base.fs;
 if(!opts.light)rounds.push(base);
 let totalWin=base.win,fsWin=0,count=base.fs,played=0;
 // Base marks expire at the end of its tumble sequence. FS starts clean;
 // the super purchase preloads x2 spots instead. Only FS carries FS memory.
 let memory=Array(49).fill(purchaseType===1?2:0);
 while(played<count&&totalWin<limit){
  const r=playRound({free:true,purchaseType,memory,remainingWin:cash(limit-totalWin)});
  memory=r.memory;r.mode='fs';r.fsIndex=++played;r.fsTotalBefore=count;count+=r.retrigger;
  totalWin=cash(totalWin+r.win);fsWin=cash(fsWin+r.win);r.fsTotal=r.maxWinReached?played:count;
  if(!opts.light)rounds.push(r);if(r.maxWinReached)break;
 }
 const maxWinReached=totalWin>=limit;
 return {rounds,totalWin,baseWin:base.win,featureWin:fsWin,maxWinReached,
  fs:base.fs?{awarded:base.fs,played,win:fsWin,...(maxWinReached?{maxWinReached:true,forfeited:count-played}:{})}:null};
}
export function sugarSpin(rng,bet,opts={}){
 return {...sugarCycle(ctx=>sugarRound(rng,bet,{...ctx,light:!!opts.light}),bet,opts),approximate:true,modelGrade:'approx',model:'native cluster paytable and spot rules; estimated cell frequencies',symbolNames:opts.light?undefined:SUGAR_NAMES};
}
