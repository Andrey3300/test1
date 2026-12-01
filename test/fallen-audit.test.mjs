import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import {DatabaseSync}from 'node:sqlite';
import {fallenRound,fallenSpin,fallenLines,fallenFlat,FALLEN_DATA as D,fallenCash as cash}from '../lib/fallen21.js';
import {engine21Spin,mulberry32}from '../lib/engine21.js';
import {bonus21Options}from '../lib/bonus21.js';
import {normRounds}from '../lib/protocol21.js';
import {fallenPaid,fallenChoose,fallenResume}from '../lib/fallen-wallet21.js';
import {fallenProbe,fallenTestDb,FALLEN}from '../tools/fallen-probe.mjs';
import {fallenRecordings,referenceRound,recordedCycles,referenceCycle,number}from '../tools/fallen-reference.mjs';
const quiet=()=>[7,8,9,10,11,8,9,10,11,7,9,10,11,7,8];
const captures=fallenRecordings();

test('Fallen independent replay: all 1230 screens, line prefixes, expansion geometry, scatter arithmetic reconcile',()=>{
 let screens=0,expansions=0,lines=0;
 for(const {entries}of captures)for(const e of entries){
  if(e.action!=='doSpin')continue;const r=e.response,g=r.s.split(',').map(Number),bet=number(r.c)*10,ref=referenceRound(r,bet);
  const actual=fallenRound(()=>.5,bet,{selected:r.ms?Number(r.ms):null,reelSet:Number(r.reel_set)},{initialGrid:g,sa:r.sa.split(',').map(Number),sb:r.sb.split(',').map(Number)});
  assert.equal(ref.win,number(r.w),`sequence ${e.sequence}`);assert.equal(actual.win,ref.win);assert.deepEqual(actual.wins,ref.wins);assert.deepEqual(actual.fallen,ref.fallen);
  assert.equal(actual.scatter.pay,ref.scatter.pay);
  const native=Object.entries(r).filter(([k])=>/^l\d+$/.test(k)).map(([,v])=>v.split('~'));
  assert.equal(native.length,actual.wins.length);
  actual.wins.forEach((w,i)=>{assert.equal(Number(native[i][0]),w.line);assert.equal(number(native[i][1]),w.pay);assert.deepEqual(native[i].slice(2).map(Number),w.cells.map(([c,row])=>row*5+c));lines++;});
  if(r.me){const m=r.me.split('~');assert.deepEqual(m[1].split(',').map(Number),actual.fallen.positions);assert.deepEqual(m[2].split(',').map(Number),actual.fallen.expanded);assert.deepEqual(r.mes.split('~')[1].split(',').map(Number),actual.fallen.expandedGrid);expansions++;}
  screens++;
 }
 assert.equal(screens,1230);assert.equal(expansions,107);assert.ok(lines>400);
});
test('Fallen captured cycle ledgers are complete; costs x1/x10/x100 are not payout targets',()=>{
 const expected=[[1000,104880,160000],[146,216560,233600],[4,78640,64000]];
 captures.forEach(({entries},i)=>{const cycles=recordedCycles(entries);assert.equal(cycles.length,expected[i][0]);let wins=0,cost=0;
  for(const c of cycles){const r=referenceCycle(c);wins=cash(wins+r.totalWin);cost+=i===0?160:i===1?1600:16000;assert.equal(r.totalWin,number(c.frames.at(-1).tw));if(r.fs)assert.equal(r.fs.played,number(c.frames.at(-1).fs_total));}
  assert.equal(wins,expected[i][1]);assert.equal(cost,expected[i][2]);
 });
});
test('Fallen uses first non-book identity, not most lucrative short wild prefix',()=>{
 const g=quiet();g[10]=1;g[6]=1;g[2]=9;const w=fallenLines(g,160).find(w=>w.line===4);assert.equal(w.pay,80);assert.equal(w.symbol,'9');assert.equal(w.count,3);
 const all=fallenRound(()=>.5,1,{}, {initialGrid:Array(15).fill(1)});assert.equal(all.win,5000);assert.equal(all.maxWinReached,true); // unobserved all-book convention, capped
});
test('Fallen expansion is non-adjacent distinct reels: high needs 2, low 3; ordinary lines paid before expansion',()=>{
 for(const selected of [3,6,7,11])for(const count of [1,2,3,4,5]){
  const g=quiet().map(s=>s===selected?8:s);for(let c=0;c<count;c++)g[c]=selected;
  const r=fallenRound(()=>.5,10,{selected},{initialGrid:g}),expected=D.paytable[selected][5-count]*10;
  assert.equal(r.fallen.expansionPay,Math.min(expected,50000-r.wins.reduce((s,w)=>s+w.pay,0)));assert.equal(!!r.fallen.expandedGrid,!!expected);
 }
 const g=quiet();g[0]=g[5]=6;const r=fallenRound(()=>.5,10,{selected:6},{initialGrid:g});assert.equal(r.fallen.expansionPay,0);
});
test('Fallen retrigger +10 on 3/4/5 books and scatter pays use base stake, not enhanced cost',()=>{
 for(let n=3;n<=5;n++){const g=quiet();for(let c=0;c<n;c++)g[c]=1;const r=fallenRound(()=>.5,2,{free:true,selected:11},{initialGrid:g});assert.equal(r.scatter.pay,[2,20,200][n-3]*2);}
 const c=recordedCycles(captures[2].entries)[0],r=referenceCycle(c);assert.equal(r.fs.played,20);assert.equal(r.rounds[4].retrigger,10);assert.equal(r.rounds[4].fsTotal,20);
});
test('Fallen every native local denomination accepted in all modes; invalid profile/mode/cost rejected',()=>{
 for(const c of D.coins){assert.equal(bonus21Options(FALLEN,c*10,false).stake,c*10);assert.equal(bonus21Options(FALLEN,c*100,false,0,false,3).stake,c*10);assert.equal(bonus21Options(FALLEN,c*1000,true,1).stake,c*10);}
 for(const args of [[1,true,0],[1,false,1],[1,false,0,true],[1,false,0,false,9],[1,true,1,false,2],[.11,false],[251,false]])assert.throws(()=>bonus21Options(FALLEN,...args),RangeError);
});
test('Fallen full/light, engine dispatch and protocol preserve results; account/target do not influence outcomes',()=>{
 for(const options of [{},{enhanced:true,ind:3},{forceFs:true,fsSymbol:9}]){
  const a=mulberry32(18),b=mulberry32(18),c=mulberry32(18);
  for(let i=0;i<100;i++){
   const x=engine21Spin(FALLEN,a,1,{...options,targetRtp:1,balance:0}),y=fallenSpin(b,1,{...options,light:true}),z=fallenSpin(c,1,{...options,targetRtp:200,balance:1e9});
   assert.deepEqual(x,z);for(const k of ['totalWin','baseWin','featureWin','fs','selected','maxWinReached'])assert.deepEqual(x[k],y[k]);
   assert.equal(x.totalWin,cash(x.rounds.reduce((s,r)=>s+r.win,0)));assert.ok(x.totalWin<=5000);assert.deepEqual(normRounds(x)[0].fallen,x.rounds[0].fallen);
  }assert.equal(a(),b());
 }
 assert.ok(Object.isFrozen(D)&&Object.isFrozen(D.profiles.base.roles));
});
test('Fallen wallet deferred choice has no hidden preselected symbol, debit once, credit bonus once; deterministic replay',()=>{
 const db=fallenTestDb(),b={bet:100,buy:1,purchaseType:1,requestId:'test-purchase-1'};
 const a=fallenPaid(db,1,b,()=> 'fixed');assert.equal(a.result.pendingChoice,true);assert.equal(a.rounds.length,1);assert.equal(a.result.selected,undefined);assert.equal(a.result.fs.played,0);
 assert.equal(a.balance,1000000-100+a.win);assert.deepEqual(fallenPaid(db,1,b),a);assert.equal(fallenResume(db,1).id,a.id);
 assert.throws(()=>fallenPaid(db,1,{...b,requestId:'new-purchase'}),/pending/);
 const chosen=fallenChoose(db,1,{id:a.id,ind:6});assert.equal(chosen.result.selected,9);assert.equal(chosen.balance,1000000-100+chosen.win);assert.equal(fallenResume(db,1),null);
 assert.deepEqual(fallenChoose(db,1,{id:a.id,ind:6}),chosen);assert.deepEqual(fallenPaid(db,1,b),chosen);
 assert.throws(()=>fallenChoose(db,1,{id:a.id,ind:7}),/already/);assert.throws(()=>fallenChoose(db,2,{id:a.id,ind:6}),/not found/);
 assert.equal(db.prepare('SELECT nonce FROM sim_accounts').get().nonce,1);assert.equal(db.prepare('SELECT COUNT(*) n FROM sim_spins').get().n,1);
 assert.ok(!JSON.stringify(chosen).includes('fixed'));db.close();
});
test('Fallen wallet rejects invalid inputs without debit; requestId mode collision rejected; choice affects actual math',()=>{
 const db=fallenTestDb(),before=db.prepare('SELECT * FROM sim_accounts').get();
 for(const b of [{},{bet:100,buy:1,purchaseType:0,requestId:'bad-buy-1'},{bet:.11,requestId:'bad-cost-1'},{bet:100,ind:9,requestId:'bad-ind-1'}])assert.throws(()=>fallenPaid(db,1,b));
 assert.deepEqual(db.prepare('SELECT * FROM sim_accounts').get(),before);
 const a=fallenPaid(db,1,{bet:100,buy:1,purchaseType:1,requestId:'one-request'},()=> 'shared-seed');
 assert.throws(()=>fallenPaid(db,1,{bet:200,buy:1,purchaseType:1,requestId:'one-request'}),/different/);
 const x=fallenChoose(db,1,{id:a.id,ind:0});assert.equal(x.result.selected,3);assert.ok(x.rounds.slice(1).every(r=>r.fallen.selected===3));
 const other=fallenTestDb(),bb=fallenPaid(other,1,{bet:100,buy:1,purchaseType:1,requestId:'one-request'},()=> 'shared-seed'),y=fallenChoose(other,1,{id:bb.id,ind:8});assert.deepEqual(x.rounds[0],y.rounds[0]);assert.notEqual(x.win,y.win);db.close();other.close();
});
test('Fallen actual bridge replays all 7 bonuses and every enhanced paid expansion from independent records',async()=>{
 let bonuses=0,expanded=0;
 for(const {entries}of captures)for(const c of recordedCycles(entries)){
  if(c.choice===null&&!c.frames.some(r=>r.me))continue;
  const out=referenceCycle(c,1),p=fallenProbe({scripted:[out]});await p.call('doInit');
  const extra={...(c.request.pur!==undefined?{pur:c.request.pur}:{}),...(c.request.ind!==undefined?{ind:c.request.ind}:{})};
  const replies=(await p.cycle(extra,c.choice??0)).filter(r=>r.s);assert.equal(replies.length,c.frames.length);
  replies.forEach((r,i)=>{const original=c.frames[i];
   for(const k of ['s','sa','sb','reel_set','me','mes','ms','fs','fsmax','fs_total','fsmore','na'])assert.equal(r[k],original[k],`${k}, frame ${i}`);
   for(const k of ['w','tw','fswin','fswin_total'])assert.equal(number(r[k]),cash(number(original[k])/160));
   if(r.me)expanded++;
  });
  if(c.choice!==null)bonuses++;assert.equal(p.state().pending,null);assert.equal(p.state().balance,p.balance());assert.equal(p.requests.filter(r=>r.url.endsWith('/spin')).length,1);p.db.close();
 }
 assert.equal(bonuses,7);assert.equal(expanded,107);
});
test('Fallen bridge x10 selected and x100 purchase carry real modes; fail closed, retry same paid request after committed response lost',async()=>{
 const p=fallenProbe();await p.call('doInit');p.loseNextSpin();await assert.rejects(()=>p.call('doSpin',{pur:'1'}),/lost committed/);
 assert.equal(p.db.prepare('SELECT COUNT(*) n FROM sim_spins').get().n,1);assert.equal(p.state().balance,1000000);
 await p.call('doSpin',{pur:'1'});assert.equal(p.db.prepare('SELECT COUNT(*) n FROM sim_spins').get().n,1);assert.equal(p.state().pending.nextAction,'doMysteryScatter');
 await assert.rejects(()=>p.call('doInit'),/Complete/);p.fail('/choice');await assert.rejects(()=>p.call('doMysteryScatter',{ind:'8'}),/unavailable/);assert.equal(p.state().pending.nextAction,'doMysteryScatter');p.fail(null);
 await p.call('doMysteryScatter',{ind:'8'});while(p.state().pending.nextAction==='doSpin')await p.call('doSpin');const balance=p.balance();p.fail('/settle');await assert.rejects(()=>p.call('doCollect'),/unavailable/);assert.equal(p.balance(),balance);p.fail(null);await p.call('doCollect');assert.equal(p.state().balance,p.balance());
 await p.cycle({pur:'0',ind:'3'});const req=p.requests.filter(r=>r.url.endsWith('/spin')).at(-1).body;assert.equal(req.bet,10);assert.equal(req.ind,3);assert.equal(req.buy,0);
 for(const extra of [{c:'.011'},{l:'20'},{pur:'0',ind:'9'},{pur:'3'}])await assert.rejects(()=>p.call('doSpin',extra));p.db.close();
});
test('Fallen bridge duplicate indexed native spin cached without a second debit',async()=>{
 const p=fallenProbe();await p.call('doInit');const a=await p.call('doSpin',{pur:'1',index:'1',counter:'1'}),b=await p.call('doSpin',{pur:'1',index:'1',counter:'1'});assert.deepEqual(a,b);assert.equal(p.requests.filter(r=>r.url.endsWith('/spin')).length,1);p.db.close();
});
test('Fallen frozen counts and rule implementation unchanged after audits',()=>{
 const f=JSON.parse(fs.readFileSync(new URL('../reports/fallen-fix-2026-11-29/frozen-model.json',import.meta.url)));
 for(const [path,hash]of Object.entries(f.files))assert.equal(crypto.createHash('sha256').update(fs.readFileSync(new URL('../'+path,import.meta.url))).digest('hex'),hash);
});


test('Fallen pending choice persists through SQLite close/reopen; completing it twice credits once',()=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'fallen-reopen-')),file=path.join(folder,'test.db');let db=fallenTestDb(file);
 try{
  const a=fallenPaid(db,1,{bet:100,buy:1,purchaseType:1,requestId:'restart-1'},()=> 'persist-seed');db.close();db=new DatabaseSync(file);
  assert.equal(fallenResume(db,1).id,a.id);const b=fallenChoose(db,1,{id:a.id,ind:5});db.close();db=new DatabaseSync(file);
  const c=fallenChoose(db,1,{id:a.id,ind:5});assert.deepEqual(c,b);assert.equal(c.balance,cash(1000000-100+c.win));
 }finally{db.close();fs.rmSync(folder,{recursive:true,force:true});}
});
test('Fallen actual bridge covers all local denominations and choice range; failure before debit never uses recorded scenarios',async()=>{
 for(const c of D.coins){const p=fallenProbe();await p.call('doInit');await p.cycle({c:String(c),pur:'1'},8);assert.equal(p.state().lastBet,cash(c*1000));assert.equal(p.state().balance,p.balance());p.db.close();}
 const p=fallenProbe();await p.call('doInit');p.fail('/spin');await assert.rejects(()=>p.call('doSpin'),/unavailable/);assert.equal(p.state().rounds,0);assert.equal(p.balance(),1000000);assert.equal(p.state().pending,null);p.db.close();
});
test('Fallen cap partitions line/scatter/expansion awards, preserving geometry and nominal amount',()=>{
 const r=fallenRound(()=>.5,1,{selected:3,remainingWin:12},{initialGrid:Array(15).fill(3)});
 assert.equal(r.win,12);assert.equal(r.maxWinReached,true);assert.equal(r.wins.reduce((s,w)=>s+w.pay,0)+r.scatter.pay+r.featurePay,12);assert.equal(r.fallen.expansionPay,0);assert.equal(r.fallen.nominalExpansion,5000);assert.ok(r.wins[0].uncappedPay>12);assert.equal(r.fallen.expandedGrid.length,15);
});
