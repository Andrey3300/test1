// Destructive test-account setup ONLY in an isolated /tmp server copy.
// HOST=0.0.0.0 PORT=18871 NO_OPEN=1 node /tmp/<copy>/server.js
// SITE=http://127.0.0.1:18871 TEST_DB=/tmp/<copy>/data/casino.db node tools/test-gates-http-range.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fairRng } from '../lib/engines.js';
import { engine21Spin } from '../lib/engine21.js';
import { bonus21Options } from '../lib/bonus21.js';

const site=process.env.SITE,dbPath=process.env.TEST_DB;
assert.ok(site&&['127.0.0.1','localhost'].includes(new URL(site).hostname),'Explicit isolated loopback SITE required');
assert.ok(dbPath&&fs.realpathSync(dbPath).startsWith('/tmp/'),'TEST_DB must resolve to an isolated /tmp database');
const cents=x=>Math.round(x*100)/100;
let token;
async function api(path,body){
  const r=await fetch(site+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const j=await r.json();assert.equal(r.status,200,JSON.stringify(j));return j;
}
const username='grange_'+Date.now().toString(36);
token=(await api('/api/auth/register',{username,password:'isolated-range-test'})).token;
const db=new DatabaseSync(dbPath);
let cases=0,fsSteps=0;
try{
  const user=db.prepare('SELECT * FROM users WHERE username=?').get(username);
  assert.ok(user,'TEST_DB must belong to SITE');
  // Only the newly registered isolated test account is funded.
  db.prepare('UPDATE sim_accounts SET tokens=? WHERE user_id=?').run(10000000,user.id);
  for(const game of ['04-gates-olympus','03-gates-olympus-1000','08-gates-super-scatter']){
    for(const baseStake of [.2,240])for(const mode of ['natural','ante','buy100',...(game==='08-gates-super-scatter'?['buy500']:[])]){
      const ante=mode==='ante',buy=mode.startsWith('buy'),purchaseType=mode==='buy500'?1:0;
      const cost=cents(baseStake*(buy?(purchaseType?500:100):ante?(game==='08-gates-super-scatter'?1.5:1.25):1));
      const p=bonus21Options(game,cost,buy,purchaseType,ante);
      assert.ok(Math.abs(p.stake-baseStake)<1e-9);
      let nonce=1,expected;
      // Exercise a NATURAL ante bonus at both stake endpoints, not just a loss.
      // Only an isolated test account's nonce is skipped; no forced API outcome.
      do{
        expected=engine21Spin(game,fairRng(user.server_seed,user.client_seed,nonce),p.stake,p.options);
        if(!ante||expected.fs)break;
        nonce++;
      }while(nonce<10000);
      if(ante)assert.ok(expected.fs,'find natural ante FS within search budget');
      db.prepare('UPDATE sim_accounts SET nonce=? WHERE user_id=?').run(nonce-1,user.id);
      const before=await api('/api/sync/start?game='+game);
      const spin=await api('/api/sync/spin',{game,bet:cost,buy:buy?1:0,purchaseType,ante});
      assert.equal(spin.bet,cost);assert.equal(spin.nonce,nonce);
      assert.equal(spin.win,cents(expected.totalWin));
      assert.equal(spin.balance,cents(before.balance-cost+spin.win));
      for(let n=1;n<spin.rounds.length;n++){
        const r=await api('/api/sync/spin',{game,fs:true,fsIndex:n});
        assert.deepEqual(r.rounds[0],spin.rounds[n]);assert.equal(r.balance,spin.balance);fsSteps++;
      }
      for(let repeat=0;repeat<2;repeat++){
        const settled=await api('/api/sync/settle',{id:spin.id,win:999999999});
        assert.equal(settled.win,spin.win);assert.equal(settled.balance,spin.balance);
      }
      assert.equal(db.prepare('SELECT tokens FROM sim_accounts WHERE user_id=?').get(user.id).tokens,spin.balance);
      console.log(JSON.stringify({game,mode,baseStake,cost,win:spin.win,fsPlayed:spin.result.fs?.played??0}));cases++;
    }
  }
  console.log(`${cases} endpoint cases; ${fsSteps} FS steps; natural ante / single debit / repeated settlement: OK`);
}finally{db.close();}
