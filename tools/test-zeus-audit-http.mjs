// Acceptance integration test, ONLY against an isolated /tmp server database.
// SITE=http://127.0.0.1:18872 TEST_DB=/tmp/<copy>/data/casino.db node tools/test-zeus-audit-http.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { fairRng } from '../lib/engines.js';
import { engine21Spin } from '../lib/engine21.js';
import { bonus21Options } from '../lib/bonus21.js';
import { FACTORS, GAME } from './audit-zeus-hades.mjs';
const site=process.env.SITE,dbPath=process.env.TEST_DB;
assert.ok(site&&['127.0.0.1','localhost'].includes(new URL(site).hostname),'Explicit loopback SITE required');
assert.ok(dbPath&&fs.realpathSync(dbPath).startsWith('/tmp/'),'Only isolated /tmp TEST_DB allowed');
let token;
async function api(path,body){
  const r=await fetch(site+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});
  return {status:r.status,...await r.json()};
}
const cents=x=>Math.round(x*100)/100,username='zaudit_'+Date.now().toString(36);
const reg=await api('/api/auth/register',{username,password:'isolated-diagnostic'});assert.equal(reg.status,200);token=reg.token;
const db=new DatabaseSync(dbPath,{readOnly:true});
const report={note:'HTTP protocol/stake acceptance, not a statistical RTP estimate.',purchases:[],normal:[],fsSteps:0};
try{
  const user=db.prepare('SELECT * FROM users WHERE username=?').get(username);assert.ok(user,'TEST_DB must belong to SITE');
  for(const purchaseType of [0,1,2,3]){
    const before=await api('/api/sync/start?game='+GAME),cost=2*FACTORS[purchaseType];
    const p=bonus21Options(GAME,cost,true,purchaseType,false,purchaseType<2?0:1);
    const expected=engine21Spin(GAME,fairRng(user.server_seed,user.client_seed,before.nonce+1),p.stake,p.options);
    // Same explicit selection payload as the fixed browser bridge.
    const spin=await api('/api/sync/spin',{game:GAME,bet:cost,buy:1,purchaseType,ind:purchaseType<2?0:1});assert.equal(spin.status,200,JSON.stringify(spin));
    assert.equal(spin.win,cents(expected.totalWin));assert.equal(spin.balance,cents(before.balance-cost+spin.win));
    for(let n=1;n<spin.rounds.length;n++){
      const r=await api('/api/sync/spin',{game:GAME,fs:true,fsIndex:n});
      assert.equal(r.status,200);assert.deepEqual(r.rounds[0],spin.rounds[n]);assert.equal(r.balance,spin.balance);report.fsSteps++;
    }
    for(let repeat=0;repeat<2;repeat++){
      const settled=await api('/api/sync/settle',{id:spin.id,win:999999999});
      assert.equal(settled.status,200);assert.equal(settled.balance,spin.balance);assert.equal(settled.win,spin.win);
    }
    report.purchases.push({purchaseType,cost,expectedBaseStake:2,actualMathStake:p.stake,win:spin.win,fsPlayed:spin.result.fs?.played});
  }
  for(const ind of [0,1]){
    const before=await api('/api/sync/start?game='+GAME),p=bonus21Options(GAME,2,false,0,false,ind);
    const expected=engine21Spin(GAME,fairRng(user.server_seed,user.client_seed,before.nonce+1),p.stake,p.options);
    const spin=await api('/api/sync/spin',{game:GAME,bet:2,ind});assert.equal(spin.status,200);
    assert.equal(spin.win,cents(expected.totalWin));report.normal.push({ind,win:spin.win,mathReceivesProfile:true});
  }
  report.invalidRequests=[];
  for(const body of [
    {bet:300,buy:1,purchaseType:999,ind:0},
    {bet:300,buy:1,purchaseType:0,ind:1},
    {bet:600,buy:1,purchaseType:3,ind:0},
    {bet:300,buy:1,purchaseType:0,ind:0,ante:true},
    {bet:2,ind:'1'}, {bet:2,ind:null}, {bet:.11,ind:0}, {bet:251,ind:0},
  ]){
    const before=await api('/api/sync/start?game='+GAME),bad=await api('/api/sync/spin',{game:GAME,...body});
    assert.equal(bad.status,400,JSON.stringify(bad));
    const after=await api('/api/sync/start?game='+GAME);assert.equal(after.balance,before.balance);assert.equal(after.nonce,before.nonce);
    report.invalidRequests.push({request:body,status:bad.status});
  }
  report.simulationApi=[];
  for(const ind of [0,1]){
    const before=await api('/api/sim/account');
    const expected=engine21Spin(GAME,fairRng(user.server_seed,user.client_seed,before.nonce+1),2,{profile:ind});
    const spin=await api('/api/sim/spin',{game:GAME,bet:2,ind});
    assert.equal(spin.status,200);assert.equal(spin.win,cents(expected.totalWin));
    assert.equal(spin.tokens,cents(before.tokens-2+spin.win));assert.equal(spin.result.rounds[0].profile,ind);
    report.simulationApi.push({ind,win:spin.win});
  }
  for(const body of [{bet:.11,ind:0},{bet:251,ind:0},{bet:2,ind:3}]){
    const before=await api('/api/sim/account');
    assert.equal((await api('/api/sim/spin',{game:GAME,...body})).status,400);
    const after=await api('/api/sim/account');assert.equal(after.tokens,before.tokens);assert.equal(after.nonce,before.nonce);
  }
  console.log(JSON.stringify(report,null,2));
}finally{db.close();}
