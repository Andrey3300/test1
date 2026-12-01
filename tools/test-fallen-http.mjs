// Isolated SQLite + real HTTP only. Never points at the working wallet.
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {DatabaseSync}from 'node:sqlite';
import {fairRng}from '../lib/engines.js';
import {fallenSpin,fallenCash as cash}from '../lib/fallen21.js';
import {normRounds}from '../lib/protocol21.js';
const GAME='20-book-of-the-fallen',site=process.env.SITE,dbPath=process.env.TEST_DB;
assert.ok(site&&new URL(site).hostname==='127.0.0.1');assert.ok(dbPath&&fs.realpathSync(dbPath).startsWith('/tmp/'));
let token,serial=0;
async function request(path,body){const r=await fetch(site+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,...await r.json()};}
async function api(path,body){const r=await request(path,body);assert.equal(r.status,200,JSON.stringify(r));return r;}
const username='fallen_'+Date.now().toString(36);token=(await api('/api/auth/register',{username,password:'isolated-fallen-test'})).token;
const db=new DatabaseSync(dbPath),report={note:'Real HTTP + isolated database. No working wallet touched.',cases:[],rejects:[],resume:false,idempotency:false};
try{
 const user=db.prepare('SELECT * FROM users WHERE username=?').get(username);assert.ok(user);
 db.prepare('UPDATE sim_accounts SET tokens=? WHERE user_id=?').run(10000000,user.id);
 function expected(nonce,stake,opts){const seed=crypto.createHmac('sha256',user.server_seed).update(`fallen-v1:${user.client_seed}:${nonce}`).digest('hex');return fallenSpin(fairRng(seed,'fallen-v1',0),stake,opts);}
 const modes=[{bet:1,opts:{}},...Array.from({length:9},(_,ind)=>({bet:10,ind,opts:{enhanced:true,ind}})),...Array.from({length:9},(_,ind)=>({bet:100,buy:1,purchaseType:1,choice:ind,opts:{forceFs:true}}))];
 // Find a natural trigger in the fixed model for real two-stage endpoint checks.
 let natural=1;while(!expected(natural,1,{deferChoice:true}).pendingChoice)natural++;db.prepare('UPDATE sim_accounts SET nonce=? WHERE user_id=?').run(natural-1,user.id);
 for(const mode of modes){
  const {opts,choice,...body}=mode,before=await api('/api/sync/start?game='+GAME),payload={game:GAME,...body,requestId:'http-fallen-'+(++serial)},base=await api('/api/sync/spin',payload);
  assert.equal(base.balance,cash(before.balance-mode.bet+base.win));assert.equal(base.rounds.length,1);
  assert.deepEqual(base.rounds,JSON.parse(JSON.stringify(normRounds(expected(base.nonce,1,{...opts,deferChoice:true})))));
  let final=base;
  if(base.result.pendingChoice){
   assert.equal((await api('/api/sync/start?game='+GAME)).resume.id,base.id);report.resume=true;
   const bad=await request('/api/sync/fallen/choice',{id:base.id,ind:9});assert.equal(bad.status,400);
   const ind=choice??6;final=await api('/api/sync/fallen/choice',{id:base.id,ind});const ex=expected(base.nonce,1,{...opts,fsSymbol:ind+3});
   assert.equal(final.win,ex.totalWin);assert.deepEqual(final.rounds,JSON.parse(JSON.stringify(normRounds(ex))));assert.equal(final.balance,cash(before.balance-mode.bet+final.win));
   const twice=await api('/api/sync/fallen/choice',{id:base.id,ind});assert.equal(twice.balance,final.balance);assert.equal(twice.win,final.win);
   assert.equal((await request('/api/sync/fallen/choice',{id:base.id,ind:(ind+1)%9})).status,409);
  }
  const repeat=await api('/api/sync/spin',payload);assert.equal(repeat.id,base.id);assert.equal(repeat.balance,final.balance);assert.equal(repeat.nonce,base.nonce);
  for(let n=0;n<2;n++){const r=await api('/api/sync/settle',{id:base.id,win:999999});assert.equal(r.win,final.win);assert.equal(r.balance,final.balance);}
  report.cases.push({mode:final.result.mode,ind:mode.ind??choice,baseStake:1,cost:mode.bet,win:final.win,fs:final.result.fs?.played||0});
 }
 for(const extra of [{bet:100,buy:1,purchaseType:0},{bet:1,ante:true},{bet:1,ind:9},{bet:.11},{bet:1,ind:'3'},{bet:100,buy:1,purchaseType:1,ind:0}]){
  const before=await api('/api/sync/start?game='+GAME),bad=await request('/api/sync/spin',{game:GAME,...extra,requestId:'invalid-'+(++serial)});assert.equal(bad.status,400);const after=await api('/api/sync/start?game='+GAME);assert.equal(after.balance,before.balance);assert.equal(after.nonce,before.nonce);report.rejects.push(extra);
 }
 assert.equal(db.prepare('SELECT COUNT(*) n FROM sim_spins WHERE user_id=?').get(user.id).n,19);report.idempotency=true;
 console.log(JSON.stringify(report,null,2));
}finally{db.close();}
