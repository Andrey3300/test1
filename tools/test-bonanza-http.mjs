// Explicit isolated /tmp database only. Never production wallet.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {DatabaseSync}from 'node:sqlite';
import {fairRng}from '../lib/engines.js';
import {engine21Spin}from '../lib/engine21.js';
import {normRounds}from '../lib/protocol21.js';
const GAME='10-big-bass-bonanza',site=process.env.SITE,dbPath=process.env.TEST_DB;
assert.ok(site&&new URL(site).hostname==='127.0.0.1');assert.ok(dbPath&&fs.realpathSync(dbPath).startsWith('/tmp/'));
let token;
async function request(path,body){const r=await fetch(site+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,...await r.json()};}
async function api(path,body){const r=await request(path,body);assert.equal(r.status,200,JSON.stringify(r));return r;}
const username='bonanza_'+Date.now().toString(36);token=(await api('/api/auth/register',{username,password:'isolated-bonanza-test'})).token;
const db=new DatabaseSync(dbPath),cases=[],cash=x=>Math.round(x*100)/100;let fsSteps=0;
try{
 const user=db.prepare('SELECT * FROM users WHERE username=?').get(username);assert.ok(user);
 db.prepare('UPDATE sim_accounts SET tokens=? WHERE user_id=?').run(10000000,user.id);
 for(const stake of [.1,1,250]){
  let nonce=1,expected;
  do{expected=engine21Spin(GAME,fairRng(user.server_seed,user.client_seed,nonce),stake);if(expected.fs&&(stake!==1||expected.fs.played>=20))break;nonce++;}while(nonce<30000);
  assert.ok(expected.fs);db.prepare('UPDATE sim_accounts SET nonce=? WHERE user_id=?').run(nonce-1,user.id);
  const before=await api('/api/sync/start?game='+GAME),spin=await api('/api/sync/spin',{game:GAME,bet:stake,buy:0});
  assert.equal(spin.win,expected.totalWin);assert.equal(spin.balance,cash(before.balance-stake+spin.win));assert.deepEqual(spin.rounds,JSON.parse(JSON.stringify(normRounds(expected))));
  for(let n=1;n<spin.rounds.length;n++){const r=await api('/api/sync/spin',{game:GAME,fs:true,fsIndex:n});assert.deepEqual(r.rounds[0],spin.rounds[n]);assert.equal(r.balance,spin.balance);fsSteps++;}
  for(let n=0;n<2;n++){const r=await api('/api/sync/settle',{id:spin.id,win:999999999});assert.equal(r.win,spin.win);assert.equal(r.balance,spin.balance);}
  // The next ordinary debit remains playable after the complete bonus.
  const next=await api('/api/sync/spin',{game:GAME,bet:stake});assert.equal(next.balance,cash(spin.balance-stake+next.win));
  cases.push({stake,win:spin.win,fs:expected.fs.played,nonce});
 }
 const rejected=[];
 for(const extra of [{bet:100,buy:1},{bet:100,purchase:1},{bet:2,ante:true},{bet:2,ante:'true'},{bet:2,ind:0},{bet:.11},{bet:251}]){
  const before=await api('/api/sync/start?game='+GAME),bad=await request('/api/sync/spin',{game:GAME,...extra});assert.equal(bad.status,400);
  const after=await api('/api/sync/start?game='+GAME);assert.equal(after.balance,before.balance);assert.equal(after.nonce,before.nonce);rejected.push(extra);
 }
 console.log(JSON.stringify({note:'Isolated real HTTP wallet checks; deterministic natural triggers, no purchase.',cases,fsSteps,rejected,repeatSettle:'idempotent, server amount authoritative'},null,2));
}finally{db.close()}
