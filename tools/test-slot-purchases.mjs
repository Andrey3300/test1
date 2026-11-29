// HTTP acceptance test against a running server. Uses a new test account.
// Optional: SITE=http://127.0.0.1:8870 TEST_DB=/path/to/data/casino.db
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { fairRng } from '../lib/engines.js';
import { engine21Spin } from '../lib/engine21.js';
import { bonus21Options } from '../lib/bonus21.js';
import { MATH21 } from '../lib/games21.js';

const site = process.env.SITE || 'http://127.0.0.1:8870';
let token;
async function api(path, body) {
  const response = await fetch(site + path, {
    method:body ? 'POST' : 'GET',
    headers:{'Content-Type':'application/json', ...(token ? {Authorization:'Bearer '+token} : {})},
    ...(body ? {body:JSON.stringify(body)} : {}),
  });
  return {status:response.status, ...await response.json()};
}
const username = 'slot_' + Date.now().toString(36);
const reg = await api('/api/auth/register', {username, password:'regression-test'});
assert.equal(reg.status,200,JSON.stringify(reg));
token = reg.token;
assert.ok(token);
const db = new DatabaseSync(process.env.TEST_DB || new URL('../data/casino.db', import.meta.url), {readOnly:true});
try {
  const user = db.prepare('SELECT * FROM users WHERE username=?').get(username);
  assert.ok(user,'TEST_DB must point to the running server database');
  let checks = 0;
  for (const [game,type] of [['04-gates-olympus',0],['03-gates-olympus-1000',0],['08-gates-super-scatter',0],['08-gates-super-scatter',1],['06-big-bass-splash',0]]) {
    const before = await api('/api/sync/start?game='+game);
    const cost = ['03-gates-olympus-1000','04-gates-olympus'].includes(game)?200:1000, {stake,options} = bonus21Options(game,cost,true,type);
    const expected = engine21Spin(game,fairRng(user.server_seed,user.client_seed,before.nonce+1),stake,options);
    const spin = await api('/api/sync/spin',{game,bet:cost,buy:1,purchaseType:type});
    assert.equal(spin.status,200,JSON.stringify(spin));
    assert.equal(spin.bet,cost);
    assert.equal(spin.win,Math.round(expected.totalWin*100)/100);
    assert.ok(Math.abs(spin.balance-(before.balance-cost+spin.win))<0.011);
    assert.equal(spin.result.fs.awarded,game==='06-big-bass-splash'?10:15);
    if(['03-gates-olympus-1000','04-gates-olympus','08-gates-super-scatter'].includes(game)) {
      const syms=MATH21.find(g=>g.id===game).syms;
      let total=0;
      for(const [i,r] of spin.rounds.entries()) {
        const raw=expected.rounds[i];
        for(const key of ['retrigger','fsTotalBefore','multiplierBefore','multiplierAfter','appliedMultiplier'])assert.equal(r[key],raw[key],`API must preserve ${key}`);
        assert.equal(r.scatter.stepIndex,raw.scatter.stepIndex);
        assert.equal(r.scatter.superCount,raw.scatter.superCount);
        assert.deepEqual(r.scatter.superCells,raw.scatter.superCells);
        assert.equal(r.fsTotal,raw.fsTotal);
        for(const step of r.steps)for(const orb of step.orbs){
          assert.equal(step.grid[orb.c][orb.r],'orb');
          if(type===1&&r.mode==='fs')assert.ok(orb.value>=10);
        }
        if(r.win>0&&!r.maxWinReached)assert.ok(r.win>=0.25*stake-0.011);
        for(const step of r.steps)for(const w of step.wins) {
          const id=Number(w.symbol.match(/^s(\d+)_0$/)[1]);
          const band=w.count>=12?2:w.count>=10?1:0;
          assert.equal(w.uncappedPay??w.pay,Math.round(syms[id].pay[band]*stake*100)/100);
          if(w.uncappedPay!=null)assert.equal(r.maxWinReached,true);
        }
        total+=r.win;
      }
      assert.ok(Math.abs(total-spin.win)<0.011);
    }

    for(let n=1;n<spin.rounds.length;n++) {
      const step = await api('/api/sync/spin',{game,fs:true,fsIndex:n});
      assert.equal(step.status,200);
      assert.equal(step.balance,spin.balance);
      assert.deepEqual(step.rounds[0],spin.rounds[n]);
      checks++;
    }
    const settled = await api('/api/sync/settle',{id:spin.id,win:999999});
    assert.equal(settled.win,spin.win);
    assert.equal(settled.balance,spin.balance);
    console.log(`${game} type=${type} cost=${cost} stake=${stake} win=${spin.win} FS=${spin.result.fs.played}: OK`);
  }
  for(const game of ['03-gates-olympus-1000','04-gates-olympus','08-gates-super-scatter'])for(const ante of [false,true]){
    const before=await api('/api/sync/start?game='+game),bet=ante?(game==='08-gates-super-scatter'?3:2.5):2;
    const p=bonus21Options(game,bet,false,0,ante);
    const expected=engine21Spin(game,fairRng(user.server_seed,user.client_seed,before.nonce+1),p.stake,p.options);
    const spin=await api('/api/sync/spin',{game,bet,ante});assert.equal(spin.status,200);
    assert.equal(spin.win,Math.round(expected.totalWin*100)/100);
    assert.ok(Math.abs(spin.balance-(before.balance-bet+spin.win))<0.011);
    for(let n=1;n<spin.rounds.length;n++){
      const fs=await api('/api/sync/spin',{game,fs:true,fsIndex:n});
      assert.deepEqual(fs.rounds[0],spin.rounds[n]);assert.equal(fs.balance,spin.balance);checks++;
    }
    const settled=await api('/api/sync/settle',{id:spin.id,win:spin.win});assert.equal(settled.balance,spin.balance);
    console.log(`${game} ante=${ante} cost=${bet} mathStake=${p.stake} win=${spin.win}: OK`);
  }
  const game='04-gates-olympus';
  for(const bad of [
    {game:'08-gates-super-scatter',bet:100,buy:1,purchaseType:2},
    {game:'08-gates-super-scatter',bet:500,buy:1,purchaseType:1,ante:true},
    {game:'08-gates-super-scatter',bet:3,ante:'true'},
    {game,bet:200,buy:1,purchaseType:1},
    {game,bet:200,buy:1,ante:true},
    {game,bet:2.5,ante:'true'},
  ]){
    const before=await api('/api/sync/start?game='+bad.game);
    const invalid=await api('/api/sync/spin',bad);assert.equal(invalid.status,400);
    const after=await api('/api/sync/start?game='+bad.game);
    assert.equal(before.balance,after.balance);assert.equal(before.nonce,after.nonce);
  }
  console.log(`${checks} FS steps; debit/settle/invalid purchase: OK`);
} finally {
  db.close();
}
