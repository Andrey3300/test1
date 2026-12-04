import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {DatabaseSync}from 'node:sqlite';
import {WALKING_DATA as D,WALKING_DISTRIBUTION as F,walkingPick,WALKING_BETS,walkingCycle,walkingSpin,walkingStake}from '../lib/walking21.js';
import {walkingSchema,walkingPaid,walkingProgress,walkingCollect,walkingResume}from '../lib/walking-wallet21.js';
import {engine21Spin,mulberry32}from '../lib/engine21.js';import {bonus21Options}from '../lib/bonus21.js';
const sum=xs=>xs.reduce((s,x)=>s+x,0);
function* objects(v){if(v&&typeof v==='object'){yield v;for(const x of Object.values(v))yield*objects(x);}}
test('Walking observed pool contains 183 complete cycles / 197 replies, both recovered bonuses and no transport/credentials',()=>{
 assert.equal(D.cycles.length,183);assert.equal(sum(D.cycles.map(c=>c.replies.length)),197);assert.deepEqual(D.cycles.filter(c=>c.replies.length>1).map(c=>[c.replies.length,c.replies.at(-1).gameData.totalWinAmount]),[[11,2280],[5,4520]]);
 for(const c of D.cycles){assert.equal(c.stakeCents,200);assert.ok(c.replies.at(-1).gameRoundClosed);let total=0;
  for(const [i,r]of c.replies.entries()){total+=r.winAmount;assert.equal(r.gameData.totalWinAmount,total);assert.equal(r.gameData.playIndex,i+1);assert.equal(r.stakeAmount,i?0:200);assert.equal(r.gameRoundClosed,i===c.replies.length-1);assert.ok(r.gameData.playStack.length);}
 }
 for(const o of objects(D))for(const k of Object.keys(o))assert.doesNotMatch(k,/token|session|balance|correlation|cookie|header|url|timestamp|sequence|replyTo/i);
});
test('Walking scales native monetary units only, retains every symbol/update/payout and exact totals at every supported stake',()=>{
 for(const bet of WALKING_BETS)for(const c of D.cycles){const r=walkingCycle(c,bet);assert.equal(r.nativeReplies.length,c.replies.length);let total=0;
  for(const [i,reply]of r.nativeReplies.entries()){total+=reply.winAmount;assert.equal(reply.gameData.totalWinAmount,total);assert.equal(reply.winAmount,Math.round(c.replies[i].winAmount*bet/2));
   const original=[...objects(c.replies[i])].filter(z=>Object.hasOwn(z,'symbol')),actual=[...objects(reply)].filter(z=>Object.hasOwn(z,'symbol'));assert.deepEqual(actual,original);
   for(const z of objects(reply))if(Object.hasOwn(z,'payoutWinAmount'))assert.ok(Number.isSafeInteger(z.payoutWinAmount));
  }assert.equal(r.totalWin,total/100);
 }
});
test('Walking calibrated frequency expectation is95% at all26 stakes, historical uniform56.5% is not the active model',()=>{
 const wins=D.cycles.map(c=>walkingCycle(c,2,{light:true}).totalWin);assert.equal(Math.round(sum(wins)*100),20680);assert.ok(Math.abs(sum(wins)/366*100-56.50273224043716)<1e-9);
 assert.equal(F.targetRtpPct,95);assert.equal(F.kind,'calibrated-empirical-replay');
 for(const bet of WALKING_BETS){const cents=D.cycles.map(c=>Math.round(walkingCycle(c,bet,{light:true}).totalWin*100));assert.equal(sum(cents.map((w,i)=>w*F.cycleWeights[i]))*100,Math.round(bet*100)*F.totalWeight*95);}
 assert.deepEqual(walkingSpin(mulberry32(4),2,{targetRtp:1}),walkingSpin(mulberry32(4),2,{targetRtp:99}));assert.deepEqual(engine21Spin('13-walking-dead-2',mulberry32(1),2),walkingSpin(mulberry32(1),2));
});
test('Walking weighted selector preserves every native cycle and exact integer ticket intervals without payout changes',()=>{
 let start=0;for(let i=0;i<D.cycles.length;i++){
  const end=F.cumulativeWeights[i],weight=F.cycleWeights[i];assert.equal(end-start,weight);
  assert.equal(walkingPick((start+.5)/F.totalWeight),i);assert.equal(walkingPick((end-.5)/F.totalWeight),i);
  assert.deepEqual(walkingSpin(()=>(start+weight/2)/F.totalWeight,2).nativeReplies,D.cycles[i].replies);start=end;
 }
 assert.equal(start,F.totalWeight);assert.equal(walkingPick(0),0);assert.equal(walkingPick(1-Number.EPSILON),182);
 for(const n of [-1,1,NaN,Infinity])assert.throws(()=>walkingPick(n));
 // All positive outcomes keep the same relative frequency, as do all losses.
 const weights={win:new Set(),loss:new Set()};for(let i=0;i<183;i++)weights[D.cycles[i].replies.some(r=>r.winAmount>0)?'win':'loss'].add(F.cycleWeights[i]);assert.equal(weights.win.size,1);assert.equal(weights.loss.size,1);
});
test('Walking refuses arbitrary stakes, purchases, ante, client outcomes and forced cycle selection',()=>{
 for(const bet of WALKING_BETS)assert.equal(walkingStake({bet}).bet,bet);
 for(const opts of [{bet:0},{bet:1.01},{bet:Infinity},{bet:'2'},{buy:1},{purchase:1},{ante:true},{forceFs:true},{fs:true},{fsIndex:1},{win:2},{sampleIndex:57},{scenario:'coin'},{profile:0},{parameters:{}},{purchaseType:1}])assert.throws(()=>walkingStake({bet:2,...opts}));
 assert.throws(()=>bonus21Options('13-walking-dead-2',2,true));assert.throws(()=>walkingSpin(()=>1,2));
});
function wallet(){const db=new DatabaseSync(':memory:');db.exec(`CREATE TABLE sim_accounts(user_id INTEGER PRIMARY KEY,tokens REAL,nonce INTEGER);CREATE TABLE sim_spins(id INTEGER PRIMARY KEY,user_id INTEGER,game_id TEXT,bet REAL,win REAL,nonce INTEGER,feature INTEGER,model_grade TEXT,result_json TEXT,created_at INTEGER);CREATE TABLE games(id TEXT PRIMARY KEY,plays INTEGER);INSERT INTO sim_accounts VALUES(1,100000,0),(2,100000,0);`);walkingSchema(db);return db;}
test('Walking wallet debits/credits once, stable request retry, ordered bonus progress/retry, ownership and no forged credit',()=>{
 const db=wallet();let n=0,p;
 try{
  do{const key='walking-test-'+n;p=walkingPaid(db,1,{bet:2,requestId:key},()=>String(++n));const duplicate=walkingPaid(db,1,{bet:2,requestId:key},()=>{throw Error('duplicate rng');});assert.equal(duplicate.id,p.id);}while(!p.pending&&n<3000);
  assert.ok(p.pending);assert.equal(walkingResume(db,1).id,p.id);assert.throws(()=>walkingPaid(db,1,{bet:2,requestId:'pending-another'},()=>''),{status:409});
  assert.throws(()=>walkingProgress(db,2,{id:p.id,step:1}),{status:404});assert.throws(()=>walkingProgress(db,1,{id:p.id,step:2}),{status:409});assert.throws(()=>walkingProgress(db,1,{id:p.id,step:1,win:99999}),{status:400});
  for(let step=1;step<p.result.nativeReplies.length;step++){const a=walkingProgress(db,1,{id:p.id,step}),b=walkingProgress(db,1,{id:p.id,step});assert.equal(a.balance,p.balance);assert.deepEqual(a,b);}
  assert.equal(walkingResume(db,1),null);assert.equal(walkingCollect(db,1,{id:p.id}).balance,p.balance);assert.throws(()=>walkingCollect(db,1,{id:p.id,win:999}),{status:400});
  const rows=db.prepare('SELECT bet,win FROM sim_spins WHERE user_id=1').all();assert.equal(p.balance,Math.round((100000+sum(rows.map(r=>r.win-r.bet)))*100)/100);
  db.prepare('UPDATE sim_accounts SET tokens=0 WHERE user_id=1').run();assert.throws(()=>walkingPaid(db,1,{bet:2,requestId:'empty-balance'},()=>''),{status:409});assert.equal(db.prepare('SELECT tokens FROM sim_accounts WHERE user_id=1').get().tokens,0);
 }finally{db.close();}
});
test('Walking reload/finish releases already-credited cycle idempotently, does not create a replacement outcome',()=>{
 const db=wallet();try{let n=0,p;do{p=walkingPaid(db,1,{bet:2,requestId:'reload-test-'+n},()=>String(++n));}while(!p.pending&&n<3000);
 assert.ok(p.pending);const a=walkingCollect(db,1,{id:p.id}),b=walkingCollect(db,1,{id:p.id});assert.equal(a.balance,b.balance);assert.equal(a.balance,p.balance);assert.equal(walkingResume(db,1),null);
 }finally{db.close();}
});
test('Walking bridge has no sample matching, payout fitting, random selection, auto top-up or client settlement',()=>{
 const s=fs.readFileSync('games/13-walking-dead-2/offline/walking-bridge.js','utf8');assert.doesNotMatch(s,/Math\.random|scaleOverride|SAMPLE_BET|settleAbs|api\/sync\/(?:settle|topup)|chooseBase|prepareForTest/);assert.match(s,/nativeReplies/);assert.match(s,/crypto.randomUUID/);assert.match(s,/showFailure/);
});
