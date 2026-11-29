// Sweet Bonanza 1000 native paytable/rules;
// cell frequencies/refills and multiplier weights are LOCAL estimates.
// No payout scaling, account-dependent odds, or provider-RTP claim.
import fs from 'node:fs';
import { SWEET_FREQUENCIES } from './sweet-frequencies21.js';
export const SWEET_DATA=JSON.parse(fs.readFileSync(new URL('./sweet-data21.json',import.meta.url)));
export const SWEET_MAX_WIN_X=25000;
export const SWEET_BOMB_VALUES=[2,3,4,5,6,8,10,12,15,20,25,50,100,1000];
const WEIGHTS=[30,25,20,18,15,12,10,8,6,5,4,2,1,.03];
const LABELS=['Сердце','Синяя конфета','Зелёная конфета','Фиолетовая конфета','Яблоко','Арбуз','Слива','Виноград','Банан'];
export const SWEET_NAMES=Object.fromEntries([...LABELS.map((s,i)=>[String(i+3),s]),['1','Scatter'],['12','Multiplier']]);
export function sweetBombValue(rng,superMode=false){
  const choices=SWEET_BOMB_VALUES.map((v,i)=>[v,WEIGHTS[i]]).filter(([v])=>!superMode||v>=20);
  let x=rng()*choices.reduce((s,[,w])=>s+w,0);
  for(const [v,w]of choices){x-=w;if(x<0)return v;}return choices.at(-1)[0];
}
const cash=n=>Math.round((n+Number.EPSILON)*100)/100;

// hooks are deterministic rule-test inputs; never taken from HTTP options.
export function sweetRound(rng,bet,ctx={},hooks={}){
  const reelSet=ctx.forceFs?4:ctx.free?1:ctx.ante?2:0;
  const profile=ctx.free?(ctx.purchaseType===1?SWEET_FREQUENCIES.super:SWEET_FREQUENCIES.free):ctx.ante?SWEET_FREQUENCIES.ante:SWEET_FREQUENCIES.base;
  const cell=x=>typeof x==='object'?{...x}:{symbol:Number(x)};
  const decorate=x=>{const c=cell(x);if(c.symbol===12&&c.value==null)c.value=sweetBombValue(rng,ctx.purchaseType===1);return c;};
  const weightSum=profile.weights.reduce((s,w)=>s+w,0);
  const draw=c=>{
    if(hooks.draw)return decorate(hooks.draw(c));
    const event=rng();if(event<profile.scatter)return {symbol:1};
    if(event<profile.scatter+profile.bomb)return decorate(12);
    let x=rng()*weightSum;
    for(let i=0;i<9;i++){x-=profile.weights[i];if(x<0)return {symbol:3+i};}return {symbol:11};
  };
  let grid=hooks.initialGrid?hooks.initialGrid.map(col=>col.map(decorate)):Array.from({length:6},(_,c)=>Array.from({length:5},()=>draw(c)));
  if(ctx.forceFs){
    grid=grid.map(col=>col.map(c=>c.symbol===1?{symbol:11}:c));
    // Purchase help promises 4+ scatters, not a guaranteed positive FS award.
    for(let c=0;c<4;c++)grid[c][Math.floor(rng()*5)]={symbol:1};
  }
  const snapshot=()=>grid.map(col=>col.map(c=>String(c.symbol)));
  const bombs=()=>grid.flatMap((col,c)=>col.flatMap((x,r)=>x.symbol===12?[{c,r,value:x.value}]:[]));
  const steps=[];let symbolWin=0;
  const budget=cash(ctx.remainingWin??SWEET_MAX_WIN_X*bet);
  let symbolCap=false;
  // Bounded local cascade model. On the last iteration settle the actual screen;
  // do not invent an unexecuted refill or re-pay its combinations.
  for(let t=0;t<100;t++){
    const counts=new Map();grid.forEach((col,c)=>col.forEach((x,r)=>{if(x.symbol<3||x.symbol>11)return;if(!counts.has(x.symbol))counts.set(x.symbol,[]);counts.get(x.symbol).push([c,r]);}));
    const wins=[];
    for(const [symbol,cells]of counts){
      if(cells.length<8)continue;
      const nominal=cash(SWEET_DATA.pays[symbol][cells.length>=12?2:cells.length>=10?1:0]*bet);
      const pay=cash(Math.min(nominal,Math.max(0,budget-symbolWin-wins.reduce((s,w)=>s+w.pay,0))));
      if(pay>0)wins.push({symbol:String(symbol),label:SWEET_NAMES[symbol],cells,count:cells.length,pay,...(pay<nominal?{uncappedPay:nominal}:{})});
    }
    const win=cash(wins.reduce((s,w)=>s+w.pay,0));symbolWin=cash(symbolWin+win);
    if(!ctx.light)steps.push({grid:snapshot(),wins,win,orbs:bombs()});
    if(!wins.length)break;
    if(symbolWin>=budget){symbolCap=true;if(!ctx.light)steps.push({grid:snapshot(),wins:[],win:0,orbs:bombs()});break;}
    const remove=new Set(wins.flatMap(w=>w.cells.map(([c,r])=>c+':'+r)));
    for(let c=0;c<6;c++){
      const keep=grid[c].filter((_,r)=>!remove.has(c+':'+r));
      const fill=Array.from({length:5-keep.length},()=>draw(c));grid[c]=[...fill,...keep];
    }
    if(t===99&&!ctx.light)steps.push({grid:snapshot(),wins:[],win:0,orbs:bombs()});
  }
  const cells=grid.flatMap((col,c)=>col.flatMap((x,r)=>x.symbol===1?[[c,r]]:[]));
  const count=cells.length,orbSum=bombs().reduce((s,x)=>s+x.value,0);
  // Bombs apply to THIS free spin only. No Gates accumulated multiplier.
  const multiplier=ctx.free&&symbolWin>0&&orbSum>0?orbSum:1;
  const uplift=cash(Math.min(Math.max(0,budget-symbolWin),symbolWin*(multiplier-1)));
  const nominalScatter=count>=4?[3,5,100][Math.min(2,count-4)]*bet:0;
  const scatterPay=cash(Math.min(Math.max(0,budget-symbolWin-uplift),nominalScatter));
  const win=cash(symbolWin+uplift+scatterPay),maxWinReached=win>=budget;
  return {grid:ctx.light?null:steps[0].grid,steps,win,symbolWin,multiplierExtra:uplift,
    scatter:{count,cells,pay:scatterPay,stepIndex:ctx.light?undefined:steps.length-1},
    fs:!ctx.free&&count>=4&&!symbolCap?10:0,retrigger:!maxWinReached&&ctx.free&&count>=3?5:0,
    orbSum,appliedMultiplier:multiplier,maxWinReached,reelSet};
}

export function sweetCycle(playRound,bet,opts={}){
  const limit=cash(SWEET_MAX_WIN_X*bet),rounds=[];
  const purchaseType=opts.forceFs?(opts.purchaseType??0):undefined;
  const base=playRound({forceFs:!!opts.forceFs,ante:!!opts.ante,purchaseType,remainingWin:limit});
  base.mode='base';base.fsTotal=base.maxWinReached?0:base.fs;
  if(!opts.light)rounds.push(base);
  let totalWin=base.win,fsWin=0,count=base.fs,played=0;
  while(played<count&&totalWin<limit){
    const r=playRound({free:true,purchaseType,remainingWin:cash(limit-totalWin)});
    r.mode='fs';r.fsIndex=++played;r.fsTotalBefore=count;count+=r.retrigger;
    totalWin=cash(totalWin+r.win);fsWin=cash(fsWin+r.win);r.fsTotal=r.maxWinReached?played:count;
    if(!opts.light)rounds.push(r);
    if(r.maxWinReached)break;
  }
  const maxWinReached=totalWin>=limit;
  return {rounds,totalWin,baseWin:base.win,featureWin:fsWin,maxWinReached,
    fs:base.fs?{awarded:base.fs,played,win:fsWin,...(maxWinReached?{maxWinReached:true,forfeited:count-played}:{})}:null};
}
export function sweetSpin(rng,bet,opts={}){
  const result=sweetCycle(ctx=>sweetRound(rng,bet,{...ctx,light:!!opts.light}),bet,opts);
  return {...result,approximate:true,modelGrade:'approx',model:'native paytable; estimated cell frequencies/multiplier weights',symbolNames:opts.light?undefined:SWEET_NAMES};
}
