// Only run against an explicitly isolated /tmp server/database.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {DatabaseSync}from 'node:sqlite';
import {fairRng}from '../lib/engines.js';
import {engine21Spin}from '../lib/engine21.js';
import {bonus21Options}from '../lib/bonus21.js';
const GAME='05-sugar-rush-1000',site=process.env.SITE,dbPath=process.env.TEST_DB;
assert.ok(site&&new URL(site).hostname==='127.0.0.1');assert.ok(dbPath&&fs.realpathSync(dbPath).startsWith('/tmp/'));
let token;
async function request(path,body){const r=await fetch(site+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,...await r.json()};}
async function api(path,body){const r=await request(path,body);assert.equal(r.status,200,JSON.stringify(r));return r;}
const username='sugar_'+Date.now().toString(36);token=(await api('/api/auth/register',{username,password:'isolated-sugar-test'})).token;
const db=new DatabaseSync(dbPath),cases=[];let fsSteps=0;
const cash=x=>Math.round(x*100)/100;
try{
 const user=db.prepare('SELECT * FROM users WHERE username=?').get(username);assert.ok(user,'DB must belong to SITE');
 db.prepare('UPDATE sim_accounts SET tokens=? WHERE user_id=?').run(10000000,user.id);
 for(const stake of [.2,2,240])for(const mode of ['normal','buy100','buy500']){
  const ante=mode==='ante',buy=mode.startsWith('buy'),purchaseType=mode==='buy500'?1:0,cost=cash(stake*(buy?(purchaseType?500:100):ante?1.25:1));
  const p=bonus21Options(GAME,cost,buy,purchaseType,ante);let nonce=1,expected;
  do{expected=engine21Spin(GAME,fairRng(user.server_seed,user.client_seed,nonce),p.stake,p.options);if(buy||expected.fs)break;nonce++;}while(nonce<20000);
  assert.ok(expected.fs,'natural trigger within budget');db.prepare('UPDATE sim_accounts SET nonce=? WHERE user_id=?').run(nonce-1,user.id);
  const before=await api('/api/sync/start?game='+GAME);
  const spin=await api('/api/sync/spin',{game:GAME,bet:cost,buy:buy?1:0,purchaseType,ante});
  assert.equal(spin.win,cash(expected.totalWin));assert.equal(spin.balance,cash(before.balance-cost+spin.win));
  assert.ok([10,12,15,20,30].includes(spin.result.fs.awarded));
  for(let n=1;n<spin.rounds.length;n++){const r=await api('/api/sync/spin',{game:GAME,fs:true,fsIndex:n});assert.deepEqual(r.rounds[0],spin.rounds[n]);assert.equal(r.balance,spin.balance);fsSteps++;}
  for(let n=0;n<2;n++){const r=await api('/api/sync/settle',{id:spin.id,win:999999999});assert.equal(r.win,spin.win);assert.equal(r.balance,spin.balance);}
  cases.push({stake,mode,cost,win:spin.win,fs:spin.result.fs.played});
 }
 const rejected=[];
 for(const extra of [{bet:200,buy:1,purchaseType:2},{bet:1000,buy:1,purchaseType:1,ante:true},{bet:2,ante:'true'},{bet:.21},{bet:241},{bet:200,buy:1,purchaseType:'0'}]){
  const before=await api('/api/sync/start?game='+GAME),bad=await request('/api/sync/spin',{game:GAME,...extra});assert.equal(bad.status,400);
  const after=await api('/api/sync/start?game='+GAME);assert.equal(after.balance,before.balance);assert.equal(after.nonce,before.nonce);rejected.push(extra);
 }
 console.log(JSON.stringify({note:'Isolated HTTP acceptance, not provider math certification',cases,fsSteps,rejected,repeatSettle:'idempotent; authoritative amount'},null,2));
}finally{db.close()}
