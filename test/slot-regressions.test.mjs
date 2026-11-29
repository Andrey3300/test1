import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import { engine21Spin, mulberry32 } from '../lib/engine21.js';
import { bonus21Options } from '../lib/bonus21.js';

const BASS = '06-big-bass-splash', GATES = '08-gates-super-scatter';
const fixtures = id => JSON.parse(fs.readFileSync(new URL(`../games/${id}/offline/mock-data.json`, import.meta.url)));
const money = s => Number(String(s).replaceAll(',', ''));

// Execute the actual browser bridge, including its fetch interceptor. No server,
// browser dependencies, account data or tracked SQLite files are required.
function bridge(id, outcomes) {
  const data = fixtures(id), requests = [];
  let balance = 100000, current, next = 0;
  class XHR { open() {} send() {} abort() {} getResponseHeader() {} getAllResponseHeaders() {} }
  class Tag { get src() { return ''; } set src(_) {} }
  const sandbox = {
    console, URL, URLSearchParams, Response, TextEncoder, TextDecoder,
    ArrayBuffer, Event, setTimeout, navigator: {}, XMLHttpRequest: XHR,
    HTMLScriptElement: class extends Tag {}, HTMLIFrameElement: class extends Tag {}, HTMLImageElement: class extends Tag {},
    location: { search:`?__token=test&__site=http://local&__game=${id}`, href:'http://local/play/index.html', origin:'http://local', hostname:'local' },
    fetch: async (url, init) => {
      if (url === '/offline/mock-data.json') return Response.json(data);
      const body = init?.body ? JSON.parse(init.body) : {};
      requests.push({ url, body });
      if (url.includes('/start')) return Response.json({ balance, k:1 });
      if (url.includes('/settle')) return Response.json({ balance });
      if (url.includes('/spin')) {
        if (body.fs) {
          const r = current.rounds[body.fsIndex];
          assert.ok(r, 'bridge must not request FS outside the server session');
          return Response.json({ rounds:[r], total:current.rounds.slice(0,body.fsIndex+1).reduce((s,r)=>s+r.win,0) });
        }
        current = outcomes[next++];
        assert.ok(current, 'unexpected paid spin');
        balance += current.win - body.bet;
        return Response.json({ id:next, balance, k:current.win/body.bet, ...current });
      }
      throw Error('unexpected URL: ' + url);
    },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  const name = id === BASS ? 'bass' : 'super';
  vm.runInContext(fs.readFileSync(new URL(`../games/${id}/offline/${name}-bridge.js`, import.meta.url), 'utf8'), sandbox);
  return {
    requests,
    state: () => sandbox[`__${name}VisualLab`].getState(),
    call: async (action, extra={}) => {
      const body = new URLSearchParams({ action, c:'0.10', l:id===BASS?'10':'20', ...extra });
      const reply = await sandbox.fetch('http://local/gameService', { method:'POST', body:body.toString() });
      return Object.fromEntries(new URLSearchParams(await reply.text()));
    },
  };
}

function bassRound(scatterCount, win=0) {
  const grid = Array.from({length:5},()=>Array(3).fill('s4_0'));
  grid[3][0]='s0_0'; // fisherman must never render as a scatter
  grid[4][0]='s2_0';
  for(let i=0;i<scatterCount;i++)grid[i][1]='scatter';
  return {grid, win, wins:[], scatter:{count:scatterCount}};
}

test('Big Bass: visible scatter count agrees with the server trigger (0, 1, 2, 3)', async () => {
  for(const n of [0,1,2,3]) {
    const hasFs = n >= 3;
    const b = bridge(BASS,[{ win:0, fs:hasFs, rounds:[bassRound(n), ...(hasFs?[bassRound(0)]:[])] }]);
    await b.call('doInit');
    const reply = await b.call('doSpin');
    assert.equal(reply.s.split(',').filter(s=>s==='1').length,n);
    assert.ok(reply.s.split(',').includes('2'), 'fisherman has client ID 2');
    assert.equal(reply.na==='b',hasFs);
    assert.equal(b.state().pending!==null,hasFs);
    assert.equal(reply.is,undefined,'recorded transformation must not override server grid');
    assert.equal(reply.mo,undefined,'recorded fish must not overlap new symbols');
  }
});

test('Big Bass: complete bonuses of different lengths follow server rounds, not the recording', async () => {
  for(const count of [10,14,40]) {
    const rounds = [bassRound(3), ...Array.from({length:count},(_,i)=>bassRound(0,i===count-1?7:0))];
    const b=bridge(BASS,[{win:7,fs:true,rounds}]);
    await b.call('doInit');await b.call('doSpin');
    assert.equal((await b.call('doBonus')).fsmax,String(count));
    for(let n=1;n<=count;n++) {
      const reply=await b.call('doSpin');
      assert.equal(money(reply.tw),n===count?7:0);
      assert.equal(money(reply.w),n===count?7:0);
      assert.equal(reply.na,n===count?'c':'s');
      if(n===count)assert.equal(reply.fs_total,String(count));
    }
    await b.call('doCollect');
    assert.equal(b.state().pending,null);
    assert.equal(b.state().lastWin,7);
    const spins=b.requests.filter(r=>r.url.includes('/spin'));
    assert.equal(spins.filter(r=>!r.body.fs).length,1,'one debit per full bonus');
    assert.equal(spins.filter(r=>r.body.fs).length,count);
    assert.equal(b.requests.find(r=>r.url.includes('/settle')).body.win,7);
  }
});

test('Big Bass: bought bonus displays three scatters in its evaluated base grid', () => {
  for(let seed=0;seed<50;seed++) {
    const r=engine21Spin(BASS,mulberry32(seed),1,{forceFs:true});
    assert.equal(r.rounds[0].grid.flat().filter(s=>s==='scatter').length,3);
    assert.equal(r.rounds[0].scatter.count,3);
    assert.ok(r.fs);
    assert.equal(r.fs.awarded,10);
  }
});

test('purchase cost is not a per-spin stake; variants are validated', () => {
  assert.equal(bonus21Options(GATES,1000,true,0).stake,10);
  assert.equal(bonus21Options(GATES,1000,true,1).stake,2);
  assert.equal(bonus21Options(BASS,1000,true).stake,10);
  assert.deepEqual(bonus21Options(GATES,10,false),{stake:10,options:{}});
  for(const bad of [-1,2,0.5,'1',null])assert.throws(()=>bonus21Options(GATES,1000,true,bad));
});

test('Gates: fixed-seed purchases can lose; normalization is exactly linear, with 15 FS', () => {
  let losses=0;
  const wins=new Set();
  for(let seed=0;seed<100;seed++) {
    const {stake,options}=bonus21Options(GATES,1000,true);
    const r=engine21Spin(GATES,mulberry32(seed),stake,options);
    const oldStake=engine21Spin(GATES,mulberry32(seed),1000,options);
    assert.ok(Math.abs(oldStake.totalWin-r.totalWin*100)<1e-7);
    assert.equal(r.fs.awarded,15);
    assert.ok(Math.abs(r.totalWin-r.rounds.reduce((s,r)=>s+r.win,0))<1e-7);
    if(r.totalWin<1000)losses++;
    wins.add(r.totalWin);
  }
  assert.ok(losses>0&&losses<100,'do not guarantee profit or impose a payout cap');
  assert.ok(wins.size>80,'results must not be a fixed bonus award');
});

test('Gates bridge: both purchase variants, zero/small wins, cumulative totals and settlement', async () => {
  for(const type of [0,1])for(const win of [0,125]) {
    const b=bridge(GATES,[{win,fs:true,rounds:[]}]);
    await b.call('doInit');
    let reply=await b.call('doSpin',{pur:String(type)});
    assert.equal(reply.fsmax,'15');
    let sum=money(reply.w);
    for(let i=0;b.state().pending&&!b.state().pending.waitingCollect;i++) {
      assert.ok(i<100,'bonus must terminate');
      reply=await b.call('doSpin');sum+=money(reply.w);
    }
    assert.ok(Math.abs(money(reply.tw)-win)<0.011,`final win ${reply.tw} != ${win}`);
    // w is per-step, not the entire bonus repeated on each response.
    assert.ok(sum<win*2+0.1);
    await b.call('doCollect');
    const spin=b.requests.find(r=>r.url.includes('/spin'));
    assert.equal(spin.body.purchaseType,type);
    assert.equal(spin.body.bet,type===0?200:1000);
    assert.equal(b.requests.find(r=>r.url.includes('/settle')).body.win,win);
    assert.equal(b.state().lastWin,win);
  }
});

test('Big Bass: natural server bonuses require at least three actual scatters', () => {
  const rng=mulberry32(20261129);
  let bonuses=0;
  for(let i=0;i<1500;i++) {
    const result=engine21Spin(BASS,rng,1);
    const base=result.rounds[0];
    const count=base.grid.flat().filter(s=>s==='scatter').length;
    assert.equal(base.scatter.count,count);
    assert.equal(!!result.fs,count>=3);
    if(result.fs)bonuses++;
  }
  assert.ok(bonuses>0,'sample must include natural bonuses');
});
