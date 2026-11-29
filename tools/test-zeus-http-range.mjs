// Run ONLY against an isolated /tmp copy of the server and database.
// SITE=http://127.0.0.1:18873 TEST_DB=/tmp/<copy>/data/casino.db node tools/test-zeus-http-range.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fairRng } from '../lib/engines.js';
import { engine21Spin } from '../lib/engine21.js';
import { bonus21Options } from '../lib/bonus21.js';
import { normRounds } from '../lib/protocol21.js';
import { GAME, FACTORS } from './audit-zeus-hades.mjs';
const site=process.env.SITE,dbPath=process.env.TEST_DB;
assert.ok(site&&['127.0.0.1','localhost'].includes(new URL(site).hostname),'Explicit loopback SITE required');
assert.ok(dbPath&&fs.realpathSync(dbPath).startsWith('/tmp/'),'Only isolated /tmp TEST_DB allowed');
const cents=x=>Math.round(x*100)/100;
let token;
async function api(path,body){
  const r=await fetch(site+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const j=await r.json();assert.equal(r.status,200,JSON.stringify(j));return j;
}
const username='zrange_'+Date.now().toString(36);
token=(await api('/api/auth/register',{username,password:'isolated-range-test'})).token;
const db=new DatabaseSync(dbPath);
const report={note:'Isolated HTTP acceptance, not an RTP estimate. Only a new /tmp test account was funded/nonce-searched.',cases:[],fsSteps:0};
try{
  const user=db.prepare('SELECT * FROM users WHERE username=?').get(username);assert.ok(user,'SITE and TEST_DB must belong together');
  db.prepare('UPDATE sim_accounts SET tokens=? WHERE user_id=?').run(100000000,user.id);
  for(const profile of [0,1])for(const stake of [.1,250])for(const mode of ['normal','natural-bonus',...(profile===0?['buy0','buy1']:['buy2','buy3'])]){
    const bought=mode.startsWith('buy'),type=bought?Number(mode.at(-1)):0,cost=cents(stake*(bought?FACTORS[type]:1));
    const p=bonus21Options(GAME,cost,bought,type,false,profile);
    assert.ok(Math.abs(p.stake-stake)<1e-9);
    let expected,nonce=1;
    do{
      expected=engine21Spin(GAME,fairRng(user.server_seed,user.client_seed,nonce),p.stake,p.options);
      if(mode!=='natural-bonus'||expected.fs)break;
      nonce++;
    }while(nonce<20000);
    if(mode==='natural-bonus')assert.ok(expected.fs,'find a natural trigger within the diagnostic budget');
    db.prepare('UPDATE sim_accounts SET nonce=? WHERE user_id=?').run(nonce-1,user.id);
    const before=await api('/api/sync/start?game='+GAME);
    const spin=await api('/api/sync/spin',{game:GAME,bet:cost,buy:bought?1:0,purchaseType:type,ind:profile});
    assert.equal(spin.bet,cost);assert.equal(spin.win,cents(expected.totalWin));assert.equal(spin.balance,cents(before.balance-cost+spin.win));
    assert.deepEqual(spin.rounds,JSON.parse(JSON.stringify(normRounds(expected))));
    assert.ok(spin.win<=15000*stake+.011);
    if(expected.fs){assert.equal(expected.fs.awarded,10);assert.equal(expected.fs.played,10);}
    for(let n=1;n<spin.rounds.length;n++){
      const r=await api('/api/sync/spin',{game:GAME,fs:true,fsIndex:n});
      assert.deepEqual(r.rounds[0],spin.rounds[n]);assert.equal(r.balance,spin.balance);report.fsSteps++;
    }
    for(let repeat=0;repeat<2;repeat++){
      const settled=await api('/api/sync/settle',{id:spin.id,win:999999999});
      assert.equal(settled.win,spin.win);assert.equal(settled.balance,spin.balance);
    }
    assert.equal(db.prepare('SELECT tokens FROM sim_accounts WHERE user_id=?').get(user.id).tokens,spin.balance);
    report.cases.push({profile,mode,baseStake:stake,cost,win:spin.win,fsPlayed:spin.result.fs?.played??0});
  }
  console.log(JSON.stringify(report,null,2));
}finally{db.close();}
