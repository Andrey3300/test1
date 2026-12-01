// Independent replay arithmetic: no engine/data/model imports.
import fs from 'node:fs';
export const number=s=>Number(String(s??0).replaceAll(',',''));
const round=n=>Math.round(n*100)/100;
// Full paths completed from bundled native examples; every observed prefix checked.
const PATHS=['56789','01234','abcde','06c84','a628e','51239','5bcd9','017de','ab734','5b739'].map(s=>[...s].map(x=>parseInt(x,16)));
const TABLE={3:[0,0,10,100,1000,5000],4:[0,0,5,40,400,2000],5:[0,0,5,30,100,750],6:[0,0,5,30,100,750],7:[0,0,0,5,40,150],8:[0,0,0,5,40,150],9:[0,0,0,5,25,100],10:[0,0,0,5,25,100],11:[0,0,0,5,25,100]};
export function referenceRound(r,bet=number(r.c)*10){
 const g=r.s.split(',').map(Number),coin=bet/10,wins=[];
 for(let line=0;line<10;line++){
  const path=PATHS[line],symbols=path.map(p=>g[p]),s=symbols.find(s=>s!==1)??3;
  let n=symbols.findIndex(x=>x!==s&&x!==1);if(n<0)n=5;
  const pay=round(TABLE[s][n]*coin);if(pay)wins.push({line,symbol:String(s),count:n,cells:path.slice(0,n).map(p=>[p%5,Math.floor(p/5)]),pay});
 }
 const books=g.flatMap((s,p)=>s===1?[p]:[]),selected=r.ms?Number(r.ms):null,pos=g.flatMap((s,p)=>s===selected?[p]:[]);
 const columns=new Set(pos.map(p=>p%5)),coins=TABLE[selected]?.[columns.size]||0;
 const positions=coins?pos:[],expanded=coins?[...columns].flatMap(c=>[c,c+5,c+10]).filter(p=>g[p]!==selected):[];
 const expandedGrid=coins?g.map((s,p)=>columns.has(p%5)?selected:s):null;
 const scatterPay=round(([0,0,0,2,20,200][Math.min(books.length,5)])*bet),expansionPay=round(coins*bet),win=round(wins.reduce((s,w)=>s+w.pay,0)+scatterPay+expansionPay);
 return {grid:Array.from({length:5},(_,c)=>Array.from({length:3},(_,row)=>String(g[row*5+c]))),wins,win,featurePay:expansionPay,scatter:{count:books.length,cells:books.map(p=>[p%5,Math.floor(p/5)]),pay:scatterPay},maxWinReached:false,
  fallen:{selected,reelSet:Number(r.reel_set),sa:r.sa.split(',').map(Number),sb:r.sb.split(',').map(Number),positions,expanded,expandedGrid,expansionPay,nominalExpansion:expansionPay}};
}
export function fallenRecordings(){return ['recording.json','recording-enhanced-x10.json','recording-buy100.json'].map(file=>({file,entries:JSON.parse(fs.readFileSync(new URL('../reports/fallen-sample-1000-2026-11-29/'+file,import.meta.url))).entries}));}
export function recordedCycles(entries){
 const cycles=[];let cycle=null,free=false;
 for(const e of entries){
  if(e.action==='doMysteryScatter'){cycle.choice=Number(e.request.ind);cycle.choiceReply=e.response;free=true;}
  if(e.action==='doSpin'){
   if(!cycle)cycle={request:e.request,frames:[],choice:null};
   cycle.frames.push(e.response);
   if(!free&&e.response.na==='s'){cycles.push(cycle);cycle=null;}
  }
  if(e.action==='doCollect'){cycles.push(cycle);cycle=null;free=false;}
 }
 if(cycle)throw Error('Incomplete Fallen cycle');return cycles;
}
export function referenceCycle(c,bet=160){
 const rounds=c.frames.map(r=>referenceRound(r,bet)),base=rounds[0];let total=0,freeWin=0,count=c.choice===null?0:10;
 rounds.forEach((r,i)=>{
  r.mode=i?'fs':'base';r.fsIndex=i;r.fsTotalBefore=count;r.retrigger=i?number(c.frames[i].fsmore):0;count+=r.retrigger;r.fsTotal=count;
  total=round(total+r.win);if(i)freeWin=round(freeWin+r.win);
 });base.fsTotal=c.choice===null?0:10;
 return {rounds,totalWin:total,baseWin:base.win,featureWin:freeWin,stake:bet,mode:c.request.pur==='1'?'purchase':c.request.pur==='0'?'enhanced':'normal',ind:c.request.pur==='0'?Number(c.request.ind):null,selected:c.choice===null?null:c.choice+3,pendingChoice:false,fs:c.choice===null?null:{awarded:10,played:rounds.length-1,win:freeWin},modelGrade:'approx',approximate:true};
}
