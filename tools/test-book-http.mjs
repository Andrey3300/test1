// Real HTTP + isolated DB only, never the repository wallet.
import fs from 'node:fs';import assert from 'node:assert/strict';import crypto from 'node:crypto';import {DatabaseSync}from 'node:sqlite';import {bookSpin,bookCash as cash}from '../lib/book21.js';import {fairRng}from '../lib/engines.js';
const site=process.env.SITE,dbPath=process.env.TEST_DB,GAME='11-book-of-dead';assert.ok(site&&new URL(site).hostname==='127.0.0.1'&&dbPath&&fs.realpathSync(dbPath).startsWith('/tmp/'));
let token;async function request(p,body){const r=await fetch(site+p,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,...await r.json()};}async function api(p,body){const r=await request(p,body);assert.equal(r.status,200,JSON.stringify(r));return r;}
const name='bh_'+Date.now().toString(36);token=(await api('/api/auth/register',{username:name,password:'isolated-book-test'})).token;assert.ok(token);
const db=new DatabaseSync(dbPath),u=db.prepare('SELECT * FROM users WHERE username=?').get(name),report={cases:[],rejects:0,idempotency:false,resume:false,forgedSettleSafe:false};db.prepare('UPDATE sim_accounts SET tokens=? WHERE user_id=?').run(1000000,u.id);
function expected(n,bet,lines){const seed=crypto.createHmac('sha256',u.server_seed).update(`book-v1:${u.client_seed}:${n}`).digest('hex');return bookSpin(fairRng(seed,'book-v1',0),bet,{lines});}
let nonce=1;while(!expected(nonce,1,10).fs)nonce++;db.prepare('UPDATE sim_accounts SET nonce=? WHERE user_id=?').run(nonce-1,u.id);
try{
 for(const [i,stake]of [{coin:5,lines:10,denom:2,bet:1},{coin:1,lines:1,denom:1,bet:.01},{coin:5,lines:10,denom:200,bet:100},{coin:3,lines:7,denom:5,bet:1.05}].entries()){
  const before=await api('/api/sync/start?game='+GAME),body={game:GAME,...stake,requestId:'http-book-'+i},o=await api('/api/sync/spin',body);
  assert.deepEqual(o.result,expected(o.nonce,stake.bet,stake.lines));assert.equal(o.balance,cash(before.balance-stake.bet+o.win));
  const duplicate=await api('/api/sync/spin',body);assert.equal(duplicate.id,o.id);assert.equal(duplicate.balance,o.balance);report.idempotency=true;
  if(o.pending){assert.equal((await api('/api/sync/start?game='+GAME)).resume.id,o.id);report.resume=true;assert.equal((await request('/api/sync/spin',{...body,requestId:'pending-another-'+i})).status,409);}
  if(o.result.fs){await api('/api/sync/book/progress',{id:o.id,step:o.result.fs.played});await api('/api/sync/book/progress',{id:o.id,step:0});assert.equal((await api('/api/sync/start?game='+GAME)).resume.progress,o.result.fs.played);}
  assert.equal((await request('/api/sync/book/collect',{id:o.id,win:99999})).status,400);
  const c=await api('/api/sync/book/collect',{id:o.id}),c2=await api('/api/sync/book/collect',{id:o.id});assert.equal(c.balance,o.balance);assert.equal(c2.balance,o.balance);
  const forged=await api('/api/sync/settle',{id:o.id,win:999999});assert.equal(forged.win,o.win);assert.equal(forged.balance,o.balance);report.forgedSettleSafe=true;
  report.cases.push({stake,win:o.win,free:o.result.fs?.played||0});
 }
 for(const extra of [{bet:1.01},{buy:1},{purchase:1},{ante:true},{purchaseType:1},{ind:0},{coin:6},{lines:11},{denom:6},{fs:true},{forceFs:true},{win:999}]){
  const before=await api('/api/sync/start?game='+GAME);assert.equal((await request('/api/sync/spin',{game:GAME,coin:5,lines:10,denom:2,bet:1,requestId:'reject-'+report.rejects,...extra})).status,400);const after=await api('/api/sync/start?game='+GAME);assert.equal(after.balance,before.balance);assert.equal(after.nonce,before.nonce);report.rejects++;
 }
 // Negative/low balance must never trigger an automatic refill.
 db.prepare('UPDATE sim_accounts SET tokens=0 WHERE user_id=?').run(u.id);assert.equal((await request('/api/sync/spin',{game:GAME,coin:5,lines:10,denom:2,bet:1,requestId:'insufficient-book'})).status,409);assert.equal((await api('/api/sync/start?game='+GAME)).balance,0);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM sim_spins WHERE user_id=?').get(u.id).n,4);console.log(JSON.stringify(report,null,2));
}finally{db.close();}
