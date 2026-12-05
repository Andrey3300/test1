// Isolated real HTTP/SQLite only. Never modifies repository DB.
import assert from 'node:assert/strict';import fs from 'node:fs';import crypto from 'node:crypto';import {DatabaseSync}from 'node:sqlite';import {hotSpin,hotCash as cash}from '../lib/hot21.js';import {fairRng}from '../lib/engines.js';
const site=process.env.SITE,dbPath=process.env.TEST_DB,GAME='02-hot-hot-fruit';assert.ok(site&&new URL(site).hostname==='127.0.0.1'&&dbPath&&fs.realpathSync(dbPath).startsWith('/tmp/'));
let token;async function req(p,body){const r=await fetch(site+p,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,...await r.json()};}async function api(p,body){const j=await req(p,body);assert.equal(j.status,200,JSON.stringify(j));return j;}
const username='wh_'+Date.now().toString(36);token=(await api('/api/auth/register',{username,password:'isolated-hot-test'})).token;
const db=new DatabaseSync(dbPath),u=db.prepare('SELECT * FROM users WHERE username=?').get(username),report={cases:[],rejects:0};db.prepare('UPDATE sim_accounts SET tokens=1000000 WHERE user_id=?').run(u.id);
function expected(n,bet){const seed=crypto.createHmac('sha256',u.server_seed).update(`hot-v1:${u.client_seed}:${n}`).digest('hex');return hotSpin(fairRng(seed,'hot-v1',0),bet);}
try{
 for(const [i,[coinValue,betLevel]]of [[.01,1],[.5,1],[20,10]].entries()){
  const bet=Math.round(coinValue*betLevel*15*100)/100;
  let nonce=i*1000+1;while(!expected(nonce,bet).fs)nonce++;db.prepare('UPDATE sim_accounts SET nonce=? WHERE user_id=?').run(nonce-1,u.id);
  const before=await api('/api/sync/start?game='+GAME),body={game:GAME,bet,coinValue,betLevel,numLines:15,requestId:'http-hot-'+i},o=await api('/api/sync/spin',body);assert.deepEqual(o.result,expected(nonce,bet));assert.equal(o.balance,cash(before.balance-bet+o.win));
  assert.equal((await api('/api/sync/spin',body)).id,o.id);assert.equal((await api('/api/sync/start?game='+GAME)).resume.id,o.id);
  assert.equal((await req('/api/sync/spin',{...body,requestId:'other-pending-'+i})).status,409);assert.equal((await req('/api/sync/hot/step',{id:o.id,step:2})).status,409);
  for(let step=1;step<o.result.nativeFrames.length;step++){const j=await api('/api/sync/hot/step',{id:o.id,step}),r=await api('/api/sync/hot/step',{id:o.id,step});assert.equal(j.balance,o.balance);assert.deepEqual(j,r);}
  assert.equal((await req('/api/sync/hot/finish',{id:o.id,win:999999})).status,400);assert.equal((await api('/api/sync/hot/finish',{id:o.id})).balance,o.balance);assert.equal((await api('/api/sync/hot/finish',{id:o.id})).balance,o.balance);
  const forged=await api('/api/sync/settle',{id:o.id,win:999999});assert.equal(forged.balance,o.balance);assert.equal(forged.win,o.win);
  report.cases.push({bet,win:o.win,steps:o.result.nativeFrames.length-1});
 }
 for(const extra of [{bet:1.01},{bet:'7.5'},{coinValue:.03},{betLevel:3},{numLines:10},{buy:1},{purchase:1},{ante:true},{purchaseType:1},{profile:0},{fs:true},{forceFs:true},{win:999},{sampleIndex:57},{scenario:'coin'}]){const b=await api('/api/sync/start?game='+GAME);assert.equal((await req('/api/sync/spin',{game:GAME,bet:7.5,coinValue:.5,betLevel:1,numLines:15,requestId:'invalid-hot-'+report.rejects,...extra})).status,400);const a=await api('/api/sync/start?game='+GAME);assert.equal(a.balance,b.balance);assert.equal(a.nonce,b.nonce);report.rejects++;}
 db.prepare('UPDATE sim_accounts SET tokens=0 WHERE user_id=?').run(u.id);assert.equal((await req('/api/sync/spin',{game:GAME,bet:7.5,coinValue:.5,betLevel:1,numLines:15,requestId:'insufficient-hot'})).status,409);assert.equal((await api('/api/sync/start?game='+GAME)).balance,0);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM sim_spins WHERE user_id=?').get(u.id).n,3);report.passed=true;console.log(JSON.stringify(report,null,2));
}finally{db.close();}
