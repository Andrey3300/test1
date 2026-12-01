// Entire intermediate native stake ladder through real isolated HTTP wallet.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {DatabaseSync}from 'node:sqlite';
import {nativeEffectiveCoins}from '../lib/native-stakes21.js';
const site=process.env.SITE,dbPath=process.env.TEST_DB;assert.ok(site&&new URL(site).hostname==='127.0.0.1');assert.ok(dbPath&&fs.realpathSync(dbPath).startsWith('/tmp/'));
const db=new DatabaseSync(dbPath),cash=n=>Math.round(n*100)/100,results=[];
try{
 for(const [game,profile,lines,modes]of [
  ['05-sugar-rush-1000','twenty',20,[{}, {buy:1,purchaseType:0,factor:100},{buy:1,purchaseType:1,factor:500}]],
  ['09-sweet-bonanza-1000','twenty',20,[{}, {ante:true,factor:1.25},{buy:1,purchaseType:0,factor:100},{buy:1,purchaseType:1,factor:500}]],
  ['06-big-bass-splash','ten',10,[{}, {buy:1,purchaseType:0,factor:100}]],
  ['10-big-bass-bonanza','ten',10,[{}]],
  ['12-zeus-vs-hades','ten',10,[{ind:0},...[150,300,75,300].map((factor,purchaseType)=>({buy:1,purchaseType,ind:purchaseType<2?0:1,factor}))]],
  ['20-book-of-the-fallen','ten',10,[{}, {ind:3,factor:10},{buy:1,purchaseType:1,factor:100}]],
 ]){
  const username='pr_'+results.length+'_'+Date.now().toString(36);
  const login=await(await fetch(site+'/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password:'isolated-range-test'})})).json();assert.ok(login.token,JSON.stringify(login));
  const user=db.prepare('SELECT id FROM users WHERE username=?').get(username);assert.ok(user);db.prepare('UPDATE sim_accounts SET tokens=? WHERE user_id=?').run(1e9,user.id);
  const account=()=>db.prepare('SELECT * FROM sim_accounts WHERE user_id=?').get(user.id);
  async function request(path,body,status=200){const r=await fetch(site+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+login.token},body:JSON.stringify(body)}),j=await r.json();assert.equal(r.status,status,JSON.stringify({game,body,status:r.status,...j}));return j;}
  let cases=0,free=0;const examples=[];
  for(const coin of nativeEffectiveCoins(profile))for(const mode of modes){
   const {factor=1,...options}=mode,stake=cash(coin*lines),cost=cash(stake*factor),before=account();
   const result=await request('/api/sync/spin',{game,bet:cost,...options,requestId:'range-'+cases+'-'+Date.now().toString(36)});let final=result;
   assert.equal(result.balance,cash(before.tokens-cost+result.win));assert.equal(result.nonce,before.nonce+1);
   if(result.result.pendingChoice){final=await request('/api/sync/fallen/choice',{id:result.id,ind:3});assert.equal(final.balance,cash(before.tokens-cost+final.win));}
   assert.equal(cash(final.rounds.reduce((s,r)=>s+r.win,0)),final.win);
   const settled=await request('/api/sync/settle',{id:result.id,win:final.win});assert.equal(settled.balance,final.balance);assert.equal(settled.win,final.win);
   if(stake===50||coin===.06||coin===2.5)examples.push({stake,cost,mode:options,win:final.win,free:final.result.fs?.played||0});free+=final.result.fs?.played||0;cases++;
  }
  const before=account();for(const body of [{bet:.11},{bet:0},{bet:1,buy:1,purchaseType:99}])await request('/api/sync/spin',{game,...body,requestId:'invalid-'+Date.now().toString(36)},400);
  assert.deepEqual(account(),before);assert.equal(db.prepare('SELECT COUNT(*) n FROM sim_spins WHERE user_id=?').get(user.id).n,cases);
  results.push({game,effectiveCoins:nativeEffectiveCoins(profile).length,modes:modes.length,paidCycles:cases,freeSpins:free,invalidInputsNoDebit:3,examples});console.error('HTTP PASS',game,cases);
 }
 console.log(JSON.stringify({note:'Real HTTP/SQLite, isolated test users/DB only. Complete effective ladder plus backwards-compatible sc. No evaluator/frequency changes.',paidCycles:results.reduce((s,r)=>s+r.paidCycles,0),results},null,2));
}finally{db.close();}
