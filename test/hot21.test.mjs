import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {DatabaseSync}from 'node:sqlite';
import {HOT_DATA as D,HOT_DISTRIBUTION as F,HOT_COINS,HOT_LEVELS,hotStake,hotSpin,hotCycle,hotPick}from '../lib/hot21.js';import {hotSchema,hotPaid,hotProgress,hotCollect,hotResume}from '../lib/hot-wallet21.js';import {fairRng}from '../lib/engines.js';import {engine21Spin,mulberry32}from '../lib/engine21.js';import {bonus21Options}from '../lib/bonus21.js';import {normRounds}from '../lib/protocol21.js';
const cents=x=>Math.round(x*100),sum=xs=>xs.reduce((s,x)=>s+x,0),base={coinValue:.5,betLevel:1,numLines:15,bet:7.5};
function* objects(v){if(v&&typeof v==='object'){yield v;for(const x of Object.values(v))yield*objects(x);}}
test('Hot pool retains500 paid /512 replies and both complete6FS bonuses, no diagnostic-only second recording or identities',()=>{
 assert.equal(D.cycles.length,500);assert.equal(sum(D.cycles.map(c=>c.frames.length)),512);assert.deepEqual(D.cycles.filter(c=>c.frames.length>1).map(c=>[c.frames.length,c.frames.at(-1).totalwincash]),[[7,25],[7,262.5]]);
 for(const c of D.cycles){assert.equal(c.stakeCents,750);assert.ok(c.frames.at(-1).isgamedone);let total=0;for(const [i,p]of c.frames.entries()){total+=cents(p.wincash);assert.equal(cents(p.totalwincash),total);assert.equal(p.isgamedone,i===c.frames.length-1);assert.equal(p.reels.length,5);assert.ok(p.reels.every(r=>r.length===3));assert.equal(cents(p.linewinscash),sum((p.linewins||[]).map(w=>cents(w.wincash))));}}
 for(const o of objects(D))for(const k of Object.keys(o))assert.doesNotMatch(k,/token|session|balance|player|cookie|header|url|pssid|gssid|friendlyid|timestamp/i);
});
test('Hot native55 stake combinations preserve all500 frame mechanics, exact payouts/totals and95% expectation',()=>{
 for(const coinValue of HOT_COINS)for(const betLevel of HOT_LEVELS){const bet=cents(coinValue*betLevel*15)/100;assert.deepEqual(hotStake({coinValue,betLevel,numLines:15,bet}),{coinValue,betLevel,numLines:15,bet});let weighted=0;
  for(const [index,c]of D.cycles.entries()){const r=hotCycle(c,bet);weighted+=cents(r.totalWin)*F.cycleWeights[index];let total=0;
   for(const [i,p]of r.nativeFrames.entries()){const raw=c.frames[i];total+=cents(p.wincash);assert.equal(cents(p.totalwincash),total);assert.equal(cents(p.wincash),Math.round(cents(raw.wincash)*bet/7.5));assert.deepEqual(p.reels,raw.reels);assert.deepEqual(p.virtualreels,raw.virtualreels);assert.deepEqual(p.HotHotFruit_symbolLockMatrix,raw.HotHotFruit_symbolLockMatrix);assert.equal(cents(p.linewinscash),sum((p.linewins||[]).map(w=>cents(w.wincash))));}
   assert.equal(cents(r.totalWin),total);
  }assert.equal(weighted*100,cents(bet)*F.totalWeight*95);
 }
});
test('Hot selection keeps every coherent recorded cycle, boundaries and immutable relative frequencies, not a payout multiplier',()=>{
 let start=0;for(let i=0;i<500;i++){const end=F.cumulativeWeights[i];assert.equal(hotPick((start+.5)/F.totalWeight),i);assert.equal(hotPick((end-.5)/F.totalWeight),i);assert.deepEqual(hotSpin(()=>(start+(end-start)/2)/F.totalWeight,7.5).nativeFrames,D.cycles[i].frames);start=end;}
 assert.equal(hotPick(0),0);assert.equal(hotPick(1-Number.EPSILON),499);for(const n of [-1,1,NaN,'0.5'])assert.throws(()=>hotPick(n));
 assert.deepEqual(hotSpin(mulberry32(2),7.5,{targetRtp:1}),hotSpin(mulberry32(2),7.5,{targetRtp:99}));assert.deepEqual(engine21Spin('02-hot-hot-fruit',mulberry32(3),7.5),hotSpin(mulberry32(3),7.5));
});
test('Hot refuses purchases/ante/profile/forced result, invalid coin/level/lines and inconsistent full stake',()=>{
 for(const extra of [{coinValue:.03},{coinValue:'0.5'},{betLevel:3},{numLines:10},{bet:1},{bet:'7.5'},{buy:1},{featureBuy:1},{superBet:1},{purchase:1},{ante:true},{forceFs:true},{fs:true},{fsIndex:2},{win:999},{profile:0},{scenario:'bonus'},{sampleIndex:19}])assert.throws(()=>hotStake({...base,...extra}));
 assert.throws(()=>bonus21Options('02-hot-hot-fruit',7.5,true));assert.throws(()=>hotSpin(()=>.1,7.5,{forceFs:true}));
});
test('Hot normalized rounds retain HOT HOT/locks and original line coordinates; max35x is explicit, no invented5m tail',()=>{
 const c=D.cycles[152],r=hotCycle(c,7.5);assert.equal(r.fs.played,6);assert.equal(r.totalWin,262.5);assert.equal(r.featureWin,70);assert.equal(r.baseWin,192.5);assert.equal(r.modelMaxWinX,35);
 const normalized=normRounds(r);assert.deepEqual(normalized[0].hot.reels,c.frames[0].reels);assert.deepEqual(normalized[3].hot.locks,c.frames[3].HotHotFruit_symbolLockMatrix);assert.equal(normalized[3].win,15);
 assert.equal(Math.max(...D.cycles.map(c=>c.frames.at(-1).totalwincash/(c.stakeCents/100))),35);
});
function wallet(){const db=new DatabaseSync(':memory:');db.exec(`CREATE TABLE sim_accounts(user_id INTEGER PRIMARY KEY,tokens REAL,nonce INTEGER);CREATE TABLE sim_spins(id INTEGER PRIMARY KEY,user_id INTEGER,game_id TEXT,bet REAL,win REAL,nonce INTEGER,feature INTEGER,model_grade TEXT,result_json TEXT,created_at INTEGER);CREATE TABLE games(id TEXT PRIMARY KEY,plays INTEGER);INSERT INTO sim_accounts VALUES(1,100000,0),(2,100000,0);`);hotSchema(db);return db;}
function bonusSeed(){for(let n=0;n<5000;n++){const seed='hot-wallet-'+n;if(hotSpin(fairRng(seed,'hot-v1',0),7.5).fs)return seed;}throw Error('missing test seed');}
test('Hot wallet atomically charges once,6 free steps never charge/credit, retry/pending/ownership/forged-win protections',()=>{
 const db=wallet();try{const seed=bonusSeed(),body={...base,requestId:'hot-test-paid'},p=hotPaid(db,1,body,()=>seed),balance=p.balance;assert.ok(p.pending);assert.equal(p.balance,100000-7.5+p.win);
 const duplicate=hotPaid(db,1,body,()=>{throw Error('retry RNG');});assert.equal(duplicate.id,p.id);assert.equal(duplicate.balance,balance);assert.equal(hotResume(db,1).id,p.id);assert.throws(()=>hotPaid(db,1,{...body,requestId:'pending-another'},()=>seed),{status:409});assert.throws(()=>hotPaid(db,1,{...body,coinValue:1,bet:15},()=>seed),{status:409});
 assert.throws(()=>hotProgress(db,2,{id:p.id,step:1}),{status:404});assert.throws(()=>hotProgress(db,1,{id:p.id,step:2}),{status:409});assert.throws(()=>hotProgress(db,1,{id:p.id,step:1,win:999}),{status:400});
 for(let step=1;step<=6;step++){const a=hotProgress(db,1,{id:p.id,step}),b=hotProgress(db,1,{id:p.id,step});assert.deepEqual(a,b);assert.equal(a.balance,balance);assert.equal(a.progress,step);}
 assert.equal(hotResume(db,1),null);assert.equal(hotCollect(db,1,{id:p.id}).balance,balance);assert.throws(()=>hotCollect(db,1,{id:p.id,win:999}),{status:400});assert.equal(db.prepare('SELECT COUNT(*) n FROM sim_spins').get().n,1);
 }finally{db.close();}
});
test('Hot reload releases already-paid visual lock once; zero balance never auto-refills',()=>{
 const db=wallet();try{const p=hotPaid(db,1,{...base,requestId:'hot-reload-test'},bonusSeed);assert.ok(p.pending);assert.equal(hotCollect(db,1,{id:p.id}).balance,p.balance);assert.equal(hotCollect(db,1,{id:p.id}).balance,p.balance);assert.equal(hotResume(db,1),null);db.prepare('UPDATE sim_accounts SET tokens=0 WHERE user_id=1').run();assert.throws(()=>hotPaid(db,1,{...base,requestId:'no-balance-test'},bonusSeed),{status:409});assert.equal(db.prepare('SELECT tokens FROM sim_accounts WHERE user_id=1').get().tokens,0);}finally{db.close();}
});
test('Hot bridge removed every free-step-bet fallback, sample fitting, random spin and implicit topup/settle',()=>{
 const s=fs.readFileSync('games/02-hot-hot-fruit/offline/hot-bridge.js','utf8');assert.doesNotMatch(s,/Math\.random|bet-params-fallback|low-balance-reset|AURUM\.k|api\/sync\/(?:settle|topup)|o\.win\/rawTotal|state\.lastBet \/ 15/);assert.match(s,/gameMode==='free'&&state.pending/);assert.match(s,/nativeFrames/);assert.match(s,/showFailure/);
});

import vm from 'node:vm';
function bridgeHarness(fetcher){
 class Element{constructor(){this.attrs={};}getAttribute(k){return this.attrs[k]??null;}setAttribute(k,v){this.attrs[k]=String(v);}}
 class Script extends Element{}Object.defineProperty(Script.prototype,'src',{configurable:true,get(){return this.attrs.src||'';},set(v){this.attrs.src=new URL(v,'https://test.invalid/game/').href;}});
 class XHR{}for(const name of ['open','send','abort','getResponseHeader','getAllResponseHeaders'])XHR.prototype[name]=()=>{};
 const s={URL,URLSearchParams,crypto:{randomUUID:()=> 'repeatable-test-id'},TextDecoder,TextEncoder,ArrayBuffer,Response,console,XMLHttpRequest:XHR,Element,HTMLScriptElement:Script,location:{search:'?__token=test-token&__site=https%3A%2F%2Ftest.invalid',href:'https://test.invalid/game/',origin:'https://test.invalid'},document:{readyState:'complete',body:{append(){}},getElementById:()=>null,createElement:()=>({style:{},setAttribute(){}})},fetch:fetcher};s.window=s;vm.createContext(s);vm.runInContext(fs.readFileSync('games/02-hot-hot-fruit/offline/hot-bridge.js','utf8'),s);return s;
}
test('Hot actual bridge: lost paid/free replies retry same id/step; free requests without stake stay free, no scene fitting or double credit',async()=>{
 const templates=JSON.parse(fs.readFileSync('games/02-hot-hot-fruit/offline/mock-data.json')),r=hotCycle(D.cycles[152],7.5),calls=[];let paidCalls=0,stepCalls=0;
 templates.init.header.player.gamesymbol='T';templates.win.header.player.gamesymbol='T';
 const s=bridgeHarness(async(url,opts)=>{
  if(url==='/offline/mock-data.json')return Response.json(templates);const body=opts?.body?JSON.parse(opts.body):null;calls.push({url,body});
  if(url.endsWith('/api/sync/start?game=02-hot-hot-fruit'))return Response.json({balance:10000});
  if(url.endsWith('/api/sync/spin')){if(++paidCalls===1)throw Error('lost paid response after commit');return Response.json({id:10,balance:10255,bet:7.5,result:r,pending:true});}
  if(url.endsWith('/api/sync/hot/step')){if(++stepCalls===1)throw Error('lost free reply');return Response.json({balance:10255,result:r});}throw Error('Unexpected request '+url);
 });
 const pf=async(action,p)=>JSON.parse(await(await s.fetch('/pf',{method:'POST',body:JSON.stringify({game:{action},portmessage:JSON.stringify(p)})})).text());
 const init=await pf('init',{});assert.equal(init.header.player.displaybalance,10000);assert.equal(init.header.player.gamesymbol,'$');let o=await pf('game',{gameMode:'base',coinValue:.5,betLevel:1,numLines:15});assert.deepEqual(o.portmessage,r.nativeFrames[0]);assert.equal(o.header.player.gamesymbol,'$');assert.equal(o.header.player.displaybalance,Math.round((10000-7.5+r.nativeFrames[0].totalwincash)*100)/100);
 for(let step=1;step<=6;step++){o=await pf('game',{gameMode:'free'});assert.deepEqual(o.portmessage,r.nativeFrames[step]);assert.equal(o.header.player.displaybalance,Math.round((10000-7.5+r.nativeFrames[step].totalwincash)*100)/100);}
 assert.equal(o.header.player.displaybalance,10255);
 const paid=calls.filter(c=>c.url.endsWith('/api/sync/spin'));assert.equal(paid.length,2);assert.deepEqual(paid[0].body,paid[1].body);const steps=calls.filter(c=>c.url.endsWith('/api/sync/hot/step'));assert.equal(steps.length,7);assert.deepEqual(steps[0].body,steps[1].body);assert.deepEqual(steps.map(c=>c.body.step),[1,1,2,3,4,5,6]);const state=s.__hotFruitVisualLab.getState();assert.equal(state.spins,1);assert.equal(state.freeSteps,6);assert.equal(state.pending,null);assert.equal(state.lastTotalWin,262.5);assert.deepEqual(Array.from(state.failures),[]);
});
test('Hot actual bridge: reload completes visual lock without a paid spin; script registration keeps real relative key; failed sync never fabricates an outcome',async()=>{
 const templates=JSON.parse(fs.readFileSync('games/02-hot-hot-fruit/offline/mock-data.json')),calls=[];
 const s=bridgeHarness(async(url,opts)=>{if(url==='/offline/mock-data.json')return Response.json(templates);calls.push(url);if(url.includes('/api/sync/start'))return Response.json({balance:10255,resume:{id:10}});if(url.includes('/api/sync/hot/finish'))return Response.json({balance:10255});return new Response('{}',{status:409});});
 await s.fetch('/pf',{body:JSON.stringify({game:{action:'init'}})});assert.ok(s.__hotFruitVisualLab.getState().events.includes('recovered-settled-cycle'));assert.equal(calls.length,2);
 const script=new s.HTMLScriptElement;script.src='../libs/PIXI7.js?bust=test';assert.equal(script.getAttribute('src'),'../libs/PIXI7.js?bust=test');assert.equal(script.src,'https://test.invalid/libs/PIXI7.js?bust=test');script.setAttribute('src','../libs/test.js');assert.equal(script.getAttribute('src'),'../libs/test.js');
 await assert.rejects(()=>s.fetch('/pf',{body:JSON.stringify({game:{action:'game'},portmessage:{gameMode:'base',coinValue:.5,betLevel:1,numLines:15}})}),/Hot sync 409/);const state=s.__hotFruitVisualLab.getState();assert.equal(state.spins,0);assert.equal(state.lastWin,0);assert.equal(state.balance,10255);assert.equal(state.failures.length,1);
});
