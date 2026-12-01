import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {engine21Spin,mulberry32}from '../lib/engine21.js';
import {bonus21Options}from '../lib/bonus21.js';
import {normRounds}from '../lib/protocol21.js';
import {BONANZA_DATA as D,bonanzaLines,bonanzaRound,bonanzaCycle,bonanzaFlat,bonanzaCash as cash,bonanzaFsAward}from '../lib/bonanza21.js';
import {BONANZA_FREQUENCIES as F}from '../lib/bonanza-frequencies21.js';
import {bonanzaProbe,money,BONANZA}from '../tools/bonanza-probe.mjs';
import {bonanzaRecordedCycles,bonanzaReferenceCycle,bonanzaReferenceBonus,validateBonanzaRecording}from '../tools/bonanza-reference-replay.mjs';
const quiet=()=>[8,9,10,11,12,9,10,11,12,8,10,11,12,8,9];
function base(n=3,bet=1){const g=quiet();for(let c=0;c<n;c++)g[c]=1;return bonanzaRound(()=>.5,bet,{}, {initialGrid:g});}
function freeRound(ctx,n=1,bet=1){const g=quiet();for(let c=0;c<n;c++)g[c]=2;g[14]=7;const mo=Array(15).fill(0);mo[14]=20;return bonanzaRound(()=>.5,bet,ctx,{initialGrid:g,money:mo});}

test('Bonanza native doInit table/stake/cap independent of Splash; complete captured pay rules reconcile',()=>{
 assert.equal(D.maxWinX,2100);assert.equal(D.declaredRtp,96.71);assert.deepEqual([0,1,2,3,4,5].map(bonanzaFsAward),[0,0,0,10,15,20]);
 const main=validateBonanzaRecording(new URL('../reports/bonanza-fix-2026-11-29/recording.json',import.meta.url));
 assert.equal(main.paidCycles,756);assert.equal(main.freeSpins,100);assert.equal(main.lines,164);assert.equal(main.collections,20);assert.equal(main.total,128080);
 const other=validateBonanzaRecording(new URL('../reports/bonanza-fix-2026-11-29/test100.json',import.meta.url));assert.equal(other.lines,12);assert.equal(other.total,2640);
});
test('Bonanza left-to-right best wild substitution; no scatter or standalone wild awards',()=>{
 const g=quiet();g[5]=2;g[6]=g[7]=3;
 const w=bonanzaLines(g,10).find(w=>w.line===0);assert.equal(w.pay,50);assert.equal(w.count,3);
 assert.equal(bonanzaLines(Array(15).fill(1),1).length,0);assert.equal(bonanzaLines(Array(15).fill(2),1).length,10); // wilds substitute best-paying regular symbol
 assert.equal(bonanzaLines(Array(15).fill(2),1)[0].symbol,'3');
});
test('Bonanza all native stakes accepted, purchase/ante/profile rejected including direct engine forcing',()=>{
 for(const c of D.coins)assert.equal(bonus21Options(BONANZA,c*10,false).stake,c*10);
 for(const args of [[2,true],[2,false,0,true],[2,false,0,false,0],[.11,false],[251,false]])assert.throws(()=>bonus21Options(BONANZA,...args),RangeError);
 assert.throws(()=>engine21Spin(BONANZA,mulberry32(1),1,{forceFs:true}),/no purchase/);
});
test('Bonanza base money fish do not collect; FS mma collector multiplies fish only and increments without fish',()=>{
 const g=quiet();g[0]=2;g[14]=7;const mo=Array(15).fill(0);mo[14]=150;
 const r=bonanzaRound(()=>.5,2,{free:true,activeLevel:2},{initialGrid:g,money:mo});assert.equal(r.bonanza.fishPay,90);assert.equal(r.bonanza.mo[0],3);assert.equal(r.bonanza.collectionCoins,450);
 const b=bonanzaRound(()=>.5,2,{}, {initialGrid:g,money:mo});assert.equal(b.bonanza.fishPay,0);
 const cycle=bonanzaCycle(base(),ctx=>{const g=quiet();g[0]=2;return bonanzaRound(()=>.5,1,ctx,{initialGrid:g});},1);assert.equal(cycle.rounds[1].bonanza.cp,1);assert.equal(cycle.rounds[1].bonanza.fishPay,0);
});
test('Bonanza fourth fisherman is banked; award at batch end; old multiplier on retrigger spin',()=>{
 let n=0;const o=bonanzaCycle(base(),ctx=>freeRound(ctx,n++<4?1:0),1);
 assert.equal(o.fs.played,20);assert.equal(o.rounds[4].bonanza.cp,4);assert.equal(o.rounds[4].retrigger,0);assert.equal(o.rounds[4].bonanza.level,0);
 assert.equal(o.rounds[10].retrigger,10);assert.equal(o.rounds[10].bonanza.level,1);assert.equal(o.rounds[10].bonanza.activeLevel,0);assert.equal(o.rounds[11].bonanza.multiplier,2);
});
test('Bonanza all levels x1/x2/x3/x10; banked excess sequentially opens blocks, never a fifth level',()=>{
 const o=bonanzaCycle(base(),ctx=>freeRound(ctx,1),1);assert.equal(o.fs.played,40);
 assert.deepEqual([1,11,21,31].map(i=>o.rounds[i].bonanza.multiplier),[1,2,3,10]);assert.deepEqual(o.rounds.filter(r=>r.retrigger).map(r=>r.fsIndex),[10,20,30]);
 for(const n of [3,4,5]){const x=bonanzaCycle(base(n),ctx=>freeRound(ctx,0),1);assert.equal(x.fs.played,bonanzaFsAward(n));}
});
test('Bonanza multi-fisherman payouts support distinct collectors without counting mma coins as fish',()=>{
 const r=freeRound({free:true,activeLevel:1},2);assert.equal(r.bonanza.fishCoins,20);assert.equal(r.bonanza.collectionCoins,80);assert.equal(r.bonanza.fishPay,8);assert.equal(r.bonanza.collectorCount,2);
});
test('Bonanza cap x2100 limits whole cycle, truncates line/fish pay and forfeits remaining FS',()=>{
 const b=base(),g=quiet(),mo=Array(15).fill(0);g[0]=2;g[14]=7;mo[14]=20000;
 const o=bonanzaCycle(b,ctx=>bonanzaRound(()=>.5,1,ctx,{initialGrid:g,money:mo}),1);assert.equal(o.totalWin,2100);assert.equal(o.fs.played,2);assert.equal(o.fs.forfeited,8);assert.equal(o.maxWinReached,true);
 const r=bonanzaRound(()=>.5,1,{remainingWin:12},{initialGrid:Array(15).fill(3)});assert.equal(r.win,12);assert.equal(r.wins.reduce((s,w)=>s+w.pay,0),12);
});
test('Bonanza round serializer retains authoritative progress, no dependency on account or target; light/full RNG match',()=>{
 const a=mulberry32(123),b=mulberry32(123),c=mulberry32(123);
 for(let n=0;n<600;n++){
  const x=engine21Spin(BONANZA,a,2,{balance:0,targetRtp:1}),y=engine21Spin(BONANZA,b,2,{light:true}),z=engine21Spin(BONANZA,c,2,{balance:1e9,targetRtp:200});assert.deepEqual(x,z);
  for(const k of ['totalWin','baseWin','featureWin','fs','maxWinReached'])assert.deepEqual(x[k],y[k]);
  assert.equal(x.totalWin,cash(x.rounds.reduce((s,r)=>s+r.win,0)));assert.ok(x.totalWin<=4200);assert.deepEqual(normRounds(x)[0].bonanza,x.rounds[0].bonanza);
 }assert.equal(a(),b());
});
test('Bonanza fixed counts/distributions have no payout-fit inputs; observed conditional tail and role density documented',()=>{
 assert.ok(Object.isFrozen(F)&&Object.isFrozen(F.baseRegular[0]));assert.equal(F.freeRolePairs.reduce((m,r)=>Math.max(m,r[0]),0),1);assert.ok(F.fishValues.includes(20000));assert.ok(F.collectFishWeights.at(-1)>0);
 const o=JSON.parse(fs.readFileSync(new URL('../lib/bonanza-observed21.json',import.meta.url)));assert.equal(o.paid,756);assert.equal(o.free,100);assert.equal(o.baseSetCounts[0],720);assert.ok(!('wins'in o));
});
test('Bonanza actual bridge replays every recorded bonus with exact native money/progress/lines, one debit and collect',async()=>{
 for(const c of bonanzaRecordedCycles().filter(c=>c.free.length)){
  const p=bonanzaProbe({outcomes:[bonanzaReferenceCycle(c,1)]});await p.call('doInit');const rs=(await p.cycle()).filter(r=>r.s);assert.equal(rs.length,c.frames.length);
  for(let i=0;i<rs.length;i++){
   const actual=rs[i],original=c.frames[i].response;
   for(const k of ['s','sa','sb','mo','mo_t','mo_c','mo_tv','accv','accm','acci','fs','fsmax','fs_total','fsmore'])assert.equal(actual[k],original[k],`paid ${c.paidIndex}, frame ${i}: ${k}`);
   for(const k of ['w','tw','mo_tw','fswin','fswin_total'])assert.equal(money(actual[k]||0),cash(money(original[k]||0)/160));
   for(const k of ['stf','trail','puri','purtr'])assert.equal(actual[k],undefined);
  }
  assert.equal(p.requests.filter(r=>r.url.includes('/spin')).length,1);assert.equal(p.state().pending,null);assert.equal(p.state().balance,p.balance());
 }
});
test('Bonanza bridge accepts entire stake range and rejects buys before any debit',async()=>{
 for(const coin of D.coins){const p=bonanzaProbe({seed:100});await p.call('doInit');await p.cycle({c:String(coin)});assert.equal(p.state().pending,null);}
 const p=bonanzaProbe();await p.call('doInit');for(const extra of [{pur:'0'},{buy:'1'},{bl:'1'},{c:'.011'},{l:'20'}])await assert.rejects(()=>p.call('doSpin',extra));assert.equal(p.requests.filter(r=>r.url.includes('/spin')).length,0);
});
test('Bonanza bridge fail-closed spin and retryable idempotent collect; no fixture scaling on live transport',async()=>{
 const p=bonanzaProbe({outcomes:[bonanzaReferenceBonus(0,1)]});await p.call('doInit');p.failSpin(true);await assert.rejects(()=>p.call('doSpin'),/server spin failed/);assert.equal(p.state().balance,1000000);p.failSpin(false);await p.call('doSpin');
 await assert.rejects(()=>p.call('doInit'),/Complete/);await assert.rejects(()=>p.call('doBonus'),/expected doSpin/);
 while(!p.state().pending.waitingCollect)await p.call('doSpin');
 const before=p.state().balance;p.failSettle(true);await assert.rejects(()=>p.call('doCollect'),/retry collect/);assert.equal(p.state().balance,before);assert.ok(p.state().pending);p.failSettle(false);await p.call('doCollect');assert.equal(p.state().pending,null);assert.equal(p.state().balance,p.balance());
 const bad=bonanzaProbe({outcomes:[{win:20,rounds:null}]});await bad.call('doInit');await assert.rejects(()=>bad.call('doSpin'),/rounds required/);
});


test('Bonanza batch sampler preserves observed count correlations with weak prior; does not assert a provider quota',()=>{
 const o=JSON.parse(fs.readFileSync(new URL('../lib/bonanza-observed21.json',import.meta.url)));
 assert.deepEqual(o.batchCollectorCounts,{'1':3,'2':1,'3':4,'4':2});
 assert.ok(Math.abs(F.batchCollectorWeights.reduce((a,b)=>a+b,0)-11)<1e-10);
 assert.ok(F.batchCollectorWeights[0]>0&&F.batchCollectorWeights[10]>0);
 assert.equal(o.collectorCountsByBatchOffset.reduce((a,b)=>a+b,0),25);
});

test('Bonanza bridge native cap and x1/x2/x3/x10 final level serialize without purchase or double multiplier',async()=>{
 const {bonanzaScenario}=await import('../tools/bonanza-scenarios.mjs');
 for(const name of ['cap','levels']){
  const out=bonanzaScenario(name),p=bonanzaProbe({outcomes:[out]});await p.call('doInit');const rs=await p.cycle();assert.equal(p.state().balance,p.balance());
  if(name==='cap'){assert.equal(out.totalWin,2100);assert.equal(out.fs.played,1);const end=rs.find(r=>r.fs_total);assert.equal(end.fs_total,'1');assert.equal(money(end.wl_ta),2100);}
  else{
   assert.equal(out.fs.played,40);assert.deepEqual(rs.filter(r=>r.fsmore).map(r=>r.accv.split(';')[1]),['2~4','3~4','4~4']);
   for(const r of rs.filter(r=>r.mo_t?.includes('mma'))){const mo=r.mo.split(',').map(Number),types=r.mo_t.split(',');const mult=mo[types.indexOf('mma')],fish=mo.reduce((s,v,p)=>s+(types[p]==='v'?v:0),0);assert.equal(Number(r.mo_tv),fish*mult);assert.equal(money(r.mo_tw),cash(fish*mult*.1));}
  }
 }
});
