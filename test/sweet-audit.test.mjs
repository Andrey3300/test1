import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {sweetProbe,SWEET,money}from '../tools/sweet-probe.mjs';
import {engine21Spin,mulberry32}from '../lib/engine21.js';
import {bonus21Options}from '../lib/bonus21.js';
import {SWEET_DATA,SWEET_BOMB_VALUES,sweetBombValue,sweetRound,sweetCycle}from '../lib/sweet21.js';
const fixture=JSON.parse(fs.readFileSync(new URL(`../games/${SWEET}/offline/mock-data.json`,import.meta.url)));
const grid=()=>Array.from({length:6},(_,c)=>Array.from({length:5},(_,r)=>3+(c*5+r)%9));
function ruleRound({symbols=8,bombs=[3],scatters=0,free=true,budget=50000}={}){
 const g=grid();let n=0;
 // Dedicated distinct cells: all heart wins at the start, bombs/scatters at end.
 for(let p=0;p<symbols;p++)g[p%6][Math.floor(p/6)]=3;
 for(const value of bombs){const p=29-n++;g[p%6][Math.floor(p/6)]={symbol:12,value};}
 for(let j=0;j<scatters;j++){const p=29-n++;g[p%6][Math.floor(p/6)]=1;}
 let drawIndex=0;
 return sweetRound(mulberry32(123),2,{free,remainingWin:budget},{initialGrid:g,draw:c=>4+(drawIndex++%8)});
}

test('Sweet native paytable has nine distinct symbols, exact 8/10/12 bands and x25000 cap',()=>{
 const rows=fixture.init.paytable.split(';').map(s=>s.split(',').map(Number));
 for(let id=3;id<=11;id++)for(const [i,n]of [8,10,12].entries())assert.equal(SWEET_DATA.pays[id][i],rows[id][30-n]/20);
 assert.deepEqual(SWEET_DATA.pays[3],[10,25,50]);assert.deepEqual(SWEET_DATA.pays[11],[.25,.75,2]);
 assert.equal(fixture.init.wl_i,'tbm~25000;tbm_a~20000');
});
test('Sweet purchase stake, super selection and ante surcharge are separate from math stake',()=>{
 for(const coin of fixture.init.sc.split(',').map(Number)){
  for(const [factor,buy,type,ante]of [[20,false,0,false],[25,false,0,true],[2000,true,0,false],[10000,true,1,false]]){
   const p=bonus21Options(SWEET,coin*factor,buy,type,ante);assert.ok(Math.abs(p.stake-coin*20)<1e-8);
   if(buy)assert.equal(p.options.purchaseType,type);
  }
 }
 for(const args of [[200,true,2],[200,true,'0'],[200,true,0,true],[2,false,0,'true'],[.21,false,0,false]])assert.throws(()=>bonus21Options(SWEET,...args));
});
test('Sweet bombs have native values, super minimum x20, no Gates accumulation',()=>{
 for(let seed=0;seed<3000;seed++){
  const value=sweetBombValue(mulberry32(seed));assert.ok(SWEET_BOMB_VALUES.includes(value));
  assert.ok(sweetBombValue(mulberry32(seed),true)>=20);
 }
 const r=ruleRound({bombs:[3,6]});assert.equal(r.orbSum,9);assert.equal(r.appliedMultiplier,9);
 assert.equal(r.win,Math.round((r.symbolWin*9+r.scatter.pay)*100)/100);
 const noBomb=ruleRound({bombs:[]});assert.equal(noBomb.appliedMultiplier,1);
});
test('Sweet scatters trigger only at 4 base, retrigger +5 at 3 FS, scatter award not multiplied',()=>{
 for(let n=0;n<=6;n++){
  const r=ruleRound({symbols:0,bombs:[],scatters:n,free:false});assert.equal(r.scatter.count,n);assert.equal(r.fs,n>=4?10:0);
  assert.equal(r.scatter.pay,n<4?0:[6,10,200][n-4]);
  const f=ruleRound({symbols:0,bombs:[20],scatters:n});assert.equal(f.retrigger,n>=3?5:0);assert.equal(f.fs,0);
 }
});
test('Sweet cycle retains +5 retriggers beyond old 40FS guard, resets bombs per FS and shares max budget',()=>{
 let i=0;
 const result=sweetCycle(ctx=>{
  i++;return {win:ctx.free?2:6,fs:ctx.free?0:10,retrigger:ctx.free&&i<=9?5:0,appliedMultiplier:1,maxWinReached:false};
 },2);
 assert.equal(result.fs.played,50);assert.equal(result.fs.win,100);assert.equal(result.totalWin,106);
 assert.ok(result.rounds.slice(1).every(r=>r.fsTotalBefore>=10));
 const capped=ruleRound({bombs:[1000],budget:100});assert.equal(capped.win,100);assert.equal(capped.maxWinReached,true);
 assert.equal(capped.retrigger,0);
});
test('Sweet light/full production cycles have identical money, features and RNG advancement',()=>{
 for(const opts of [{},{ante:true},{forceFs:true,purchaseType:0},{forceFs:true,purchaseType:1}]){
  const a=mulberry32(999),b=mulberry32(999);
  for(let i=0;i<100;i++){
   const full=engine21Spin(SWEET,a,2,opts),light=engine21Spin(SWEET,b,2,{...opts,light:true});
   for(const k of ['totalWin','baseWin','featureWin','fs','maxWinReached'])assert.deepEqual(full[k],light[k]);
   assert.ok(full.totalWin<=50000);
   assert.equal(full.totalWin,Math.round(full.rounds.reduce((s,r)=>s+r.win,0)*100)/100);
  }
  assert.equal(a(),b());
 }
});
test('Actual Sweet bridge sends both purchase variants and ante; sums steps without scaling',async()=>{
 for(const extra of [{},{bl:'1'},{pur:'0'},{pur:'1'}]){
  const b=sweetProbe();await b.call('doInit');const replies=await b.cycle(extra),result=b.results[0];
  const body=b.requests.find(r=>r.url.includes('/spin')).body;
  assert.equal(body.bet,extra.pur==='1'?1000:extra.pur==='0'?200:extra.bl==='1'?2.5:2);
  assert.equal(body.ante,extra.bl==='1');assert.equal(body.purchaseType,Number(extra.pur||0));
  assert.ok(Math.abs(replies.reduce((s,r)=>s+money(r.w||0),0)-result.win)<.011);
  assert.equal(b.state().balance,b.balance());assert.equal(b.state().pending,null);
  assert.equal(b.requests.filter(r=>r.url.includes('/spin')).length,1);
  const steps=result.rounds.flatMap(r=>r.steps);
  for(const [i,st]of steps.entries()){
   const wire=st.grid[0].map((_,r)=>st.grid.map(c=>c[r])).flat().join(',');assert.equal(replies[i].s,wire);
   for(const key of ['accv','accm','mo','tmb_res'])assert.equal(replies[i][key],undefined);
   const marked=replies[i].s_mark;
   if(marked)for(const entry of marked.slice(4).split(',')){const [id,p]=entry.split(':');assert.equal(replies[i].s.split(',')[p],id);}
  }
 }
});
test('Actual Sweet bridge handles the entire native stake range in regular/ante/both buys',async()=>{
 for(const coin of fixture.init.sc.split(',').map(Number))for(const extra of [{},{bl:'1'},{pur:'0'},{pur:'1'}]){
  const b=sweetProbe({seed:1});await b.call('doInit');await b.cycle({c:String(coin),...extra});assert.equal(b.state().pending,null);
 }
});
test('Sweet bridge fails closed on missing rounds and failed spin; no recorded fallback/local debit',async()=>{
 const b=sweetProbe();await b.call('doInit');b.failSpin(true);
 await assert.rejects(()=>b.call('doSpin'),/server spin failed/);assert.equal(b.state().balance,1000000);assert.equal(b.state().pending,null);
 const c=sweetProbe({outcomes:[{id:1,win:10,fs:false,rounds:null}]});await c.call('doInit');await assert.rejects(()=>c.call('doSpin'),/rounds required/);
});
test('Sweet collect failure is retryable, does not add cash or start another paid cycle',async()=>{
 const b=sweetProbe();await b.call('doInit');await b.call('doSpin',{pur:'1'});
 while(!b.state().pending.waitingCollect)await b.call('doSpin');
 const before=b.state().balance;b.failSettle(true);
 await assert.rejects(()=>b.call('doCollect'),/collect failed/);assert.equal(b.state().balance,before);assert.ok(b.state().pending);
 await assert.rejects(()=>b.call('doSpin'),/Waiting/);b.failSettle(false);await b.call('doCollect');
 assert.equal(b.state().balance,b.balance());assert.equal(b.state().pending,null);
 assert.equal(b.requests.filter(r=>r.url.includes('/spin')).length,1);
});

// Load the original game's patcher, not a reimplementation of its behaviour.
function nativePatcher(){
 const source=fs.readFileSync(new URL(`../games/${SWEET}/hub-demo/common/v3/games-html5/games/vs/vs20fruitswx/desktop/build.js`,import.meta.url),'utf8');
 const name='TumblingDataPatcher_SweetBonanza1000';
 const constructor=source.match(new RegExp('function '+name+'\\(\\)\\{[\\s\\S]*?\\}'+name+'\\.prototype.HandleInitResponse'))[0].replace(name+'.prototype.HandleInitResponse','');
 const start=source.indexOf(name+'.prototype.PatchTmbData=function('),end=source.indexOf(';goog.require',start);
 const sandbox={FOXLink:function(){},XTLink:function(){},_string:{IsNullOrEmpty:s=>!s},_number:{otoi:money,otod:money}};vm.createContext(sandbox);
 vm.runInContext(constructor+';'+source.slice(start,end)+';',sandbox);return vm.runInContext('new '+name+'()',sandbox);
}
test('Actual native Sweet patcher reads marked positions, unmultipled win and terminal bomb uplift',async()=>{
 const b=sweetProbe();await b.call('doInit');const replies=await b.cycle({pur:'1'});const patcher=nativePatcher();
 let marked=0,bomb=0;
 for(const r of replies){
  const copy={...r};patcher.PatchTmbData(copy);
  if(r.s_mark){marked++;assert.ok(copy.tmb);for(const v of copy.tmb.split('~')){const [p,id]=v.split(',');assert.equal(r.s.split(',')[p],id);}}
  if(r.apwa){bomb++;assert.equal(money(copy.w),0);assert.ok(money(copy.tmb_win)>0);assert.equal(r.apt,'ma');assert.ok(money(r.apwa)>0);}
 }
 assert.ok(marked>0);assert.ok(bomb>0);
});
test('Negative control: restoring old payload drops ante and purchaseType',async()=>{
 const current=fs.readFileSync(new URL(`../games/${SWEET}/offline/sweet-bridge.js`,import.meta.url),'utf8');
 const source=current.replace('{game,bet:toR(bet),buy:buy?1:0,purchaseType,ante}', '{game,bet:toR(bet),buy:buy?1:0}');assert.notEqual(source,current);
 const b=sweetProbe({source});await b.call('doInit');await assert.rejects(()=>b.call('doSpin',{bl:'1'}));
 const body=b.requests.find(r=>r.url.includes('/spin')).body;assert.equal(body.ante,undefined);assert.equal(body.purchaseType,undefined);
});

test('Sweet fixed odds ignore balance/admin targets and never rescale native combination awards',()=>{
 for(const options of [{},{ante:true},{forceFs:true,purchaseType:0},{forceFs:true,purchaseType:1}]){
  const a=mulberry32(20261129),b=mulberry32(20261129);
  for(let n=0;n<100;n++){
   const r=engine21Spin(SWEET,a,2,{...options,balance:0,targetRtp:1});
   assert.deepEqual(r,engine21Spin(SWEET,b,2,{...options,balance:1e9,targetRtp:200}));
   for(const rd of r.rounds)for(const step of rd.steps)for(const w of step.wins){
    assert.equal(w.pay,w.uncappedPay==null?SWEET_DATA.pays[w.symbol][w.count>=12?2:w.count>=10?1:0]*2:w.pay);
   }
  }
 }
});

test('Sweet zero-award FS keep their zero values and exact server length, including bombs on losses',async()=>{
 const makeRound=(index)=>{
  const g=grid().map(c=>c.map(String));if(index>0)g[5][4]='12';
  else for(let c=0;c<4;c++)g[c][0]='1';
  const orbs=index>0?[{c:5,r:4,value:20}]:[];
  return {mode:index?'fs':'base',fsIndex:index,fsTotal:10,fsTotalBefore:10,grid:g,
   steps:[{grid:g,wins:[],win:0,orbs}],scatter:{count:index?0:4,cells:index?[]:[[0,0],[1,0],[2,0],[3,0]],pay:index?0:6,stepIndex:0},win:index?0:6};
 };
 const result={totalWin:6,fs:{awarded:10,played:10,win:0},rounds:Array.from({length:11},(_,i)=>makeRound(i))};
 const b=sweetProbe({outcomes:[result]});await b.call('doInit');const replies=await b.cycle({pur:'1'});
 assert.equal(replies.length,12);assert.equal(money(replies[0].w),6);
 for(const reply of replies.slice(1,-1)){assert.equal(money(reply.w),0);assert.equal(reply.apwa,undefined);}
 assert.equal(replies.at(-2).fs_total,'10');assert.equal(money(replies.at(-2).fswin_total),0);
 assert.equal(b.state().lastWin,6);assert.equal(b.state().balance,999006);
});

test('Sweet ante approximately doubles observed full-cycle feature triggers, not the paytable stake',()=>{
 const n=100000,counts=[];
 for(const ante of [false,true]){
  const rng=mulberry32(314159);let triggers=0;
  for(let i=0;i<n;i++)if(engine21Spin(SWEET,rng,1,{ante,light:true}).fs)triggers++;
  counts.push(triggers);
 }
 const ratio=counts[1]/counts[0];assert.ok(ratio>1.7&&ratio<2.3,JSON.stringify({counts,ratio}));
});
