import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import { engine21Spin, mulberry32 } from '../lib/engine21.js';
import { bonus21Options } from '../lib/bonus21.js';
import { MATH21 } from '../lib/games21.js';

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

const gatesPaytable=fixtures(GATES).init.paytable.split(';').map(row=>row.split(',').map(Number));

function checkGatesReply(reply,coin){
  const grid=reply.s?.split(',').map(Number);
  let symbolPaid=0,marked=[];
  for(const [key,value] of Object.entries(reply))if(/^l\d+$/.test(key)){
    const [,pay,...positions]=value.split('~');
    const cells=positions.map(Number),symbol=grid[cells[0]];
    assert.ok(cells.length>=8);
    assert.equal(new Set(cells).size,cells.length);
    assert.ok(cells.every(p=>grid[p]===symbol),'all winning cells must show the same symbol');
    const expected=gatesPaytable[symbol][30-cells.length]*coin;
    assert.ok(Math.abs(money(pay)-expected)<0.001,`symbol ${symbol}: ${pay} != paytable ${expected}`);
    assert.ok(money(pay)>=5*coin-1e-8,'no positive award below the client minimum');
    symbolPaid+=money(pay);marked.push(...cells);
  }
  if(marked.length){
    const actual=reply.s_mark.replace(/^tmb~/,'').split(',').map(v=>{const [symbol,p]=v.split(':').map(Number);assert.equal(grid[p],symbol);return p;}).sort((a,b)=>a-b);
    assert.deepEqual(actual,marked.sort((a,b)=>a-b),'tumble removal markers match winning cells');
  }
  if(money(reply.w)>0)assert.ok(money(reply.w)>=5*coin-1e-8,`subminimum step award: ${reply.w}`);
  if(symbolPaid>0)assert.ok(money(reply.w)>=symbolPaid-0.001);
}

test('Gates: all nine symbols and count bands match the bundled client paytable', () => {
  const game=MATH21.find(g=>g.id===GATES);
  assert.equal(game.syms.length,9);
  for(let i=0;i<9;i++)for(let count=8;count<=30;count++){
    const band=count>=12?2:count>=10?1:0;
    assert.equal(game.syms[i].pay[band],gatesPaytable[i+3][30-count]/20);
  }
});

test('Gates bridge: real server cascades, both 1000-cost purchases, retriggers and settlement', async () => {
  // type=1, c=0.10 is exactly the reported case: price 1000, stake 2.
  // Seeds include orbs and a retrigger, not only simple winning rounds.
  for(const type of [0,1])for(const seed of [0,1,13,42]){
    const coin=type===0?0.5:0.1;
    const {stake,options}=bonus21Options(GATES,1000,true,type);
    const result=engine21Spin(GATES,mulberry32(seed),stake,options);
    const b=bridge(GATES,[{win:result.totalWin,fs:true,rounds:result.rounds}]);
    await b.call('doInit');
    let reply=await b.call('doSpin',{pur:String(type),c:String(coin)});
    assert.equal(reply.fsmax,String(result.fs.played));
    assert.equal(reply.s.split(',').filter(s=>s==='1').length,4);
    let sum=0,previous=0,steps=0;
    while(true){
      checkGatesReply(reply,coin);
      sum+=money(reply.w);
      assert.ok(Math.abs(money(reply.tw)-sum)<0.001,'cumulative total equals step awards');
      assert.ok(money(reply.tw)>=previous);previous=money(reply.tw);
      if(b.state().pending.waitingCollect)break;
      assert.ok(++steps<600,'bonus must terminate');
      reply=await b.call('doSpin',{c:String(coin)});
    }
    assert.ok(Math.abs(sum-result.totalWin)<0.001);
    assert.equal(reply.fs_total,String(result.fs.played));
    assert.equal(reply.na,'c');
    await b.call('doCollect');
    const spin=b.requests.find(r=>r.url.includes('/spin'));
    assert.equal(spin.body.purchaseType,type);
    assert.equal(spin.body.bet,1000);
    assert.equal(b.requests.filter(r=>r.url.includes('/spin')).length,1,'no extra debit for cascades');
    assert.equal(b.requests.find(r=>r.url.includes('/settle')).body.win,Math.round(sum*100)/100);
    assert.equal(b.state().lastWin,Math.round(sum*100)/100);
    assert.equal(b.state().pending,null);
  }
});

test('Gates: every engine combination obeys paytable, without payout scaling or minimum clamps', () => {
  const rng=mulberry32(20261130);
  let awards=0,zeroRounds=0,minimumAwards=0;
  for(let i=0;i<1000;i++){
    const result=engine21Spin(GATES,rng,2,{forceFs:true,purchaseType:1});
    let total=0;
    for(const r of result.rounds){
      let base=0;
      for(const step of r.steps){
        let paid=0;
        for(const w of step.wins){
          const id=Number(w.symbol.match(/^s(\d+)_0$/)[1])+3;
          const expected=gatesPaytable[id][30-w.count]*0.1;
          assert.ok(Math.abs(w.pay-expected)<1e-8);
          assert.ok(w.pay>=0.5);
          if(w.pay===0.5)minimumAwards++;
          paid+=w.pay;awards++;
        }
        assert.ok(Math.abs(paid-step.win)<1e-8);
        base+=paid;
      }
      const multiplier=Math.max(1,Math.min(500,r.orbSum));
      assert.ok(Math.abs(r.win-(base*multiplier+r.scatter.pay))<1e-8);
      if(r.win===0)zeroRounds++;
      else assert.ok(r.win>=0.5-1e-8);
      total+=r.win;
    }
    assert.ok(Math.abs(total-result.totalWin)<1e-8);
    assert.ok(Math.abs(result.fs.win-result.rounds.slice(1).reduce((n,r)=>n+r.win,0))<1e-8);
    if(i<10){
      const light=engine21Spin(GATES,mulberry32(i),2,{forceFs:true,light:true});
      const full=engine21Spin(GATES,mulberry32(i),2,{forceFs:true});
      assert.ok(Math.abs(light.totalWin-full.totalWin)<1e-8);
    }
  }
  assert.ok(awards>1000);assert.ok(minimumAwards>100);assert.ok(zeroRounds>100);
});

test('Gates bridge: no-win ordinary spins stay zero and missing rounds never replay a scaled recording', async () => {
  const grid=Array.from({length:6},(_,c)=>Array.from({length:5},(_,r)=>`s${(c+r)%9}_0`));
  const rounds=[{mode:'base',grid,steps:[{grid,wins:[],win:0}],win:0,scatter:{pay:0,cells:[]}}];
  const b=bridge(GATES,[{win:0,fs:false,rounds}]);
  await b.call('doInit');
  const reply=await b.call('doSpin');
  assert.equal(money(reply.w),0);assert.equal(money(reply.tw),0);
  assert.equal(reply.na,'s');assert.equal(b.state().pending,null);
  const broken=bridge(GATES,[{win:0.01,fs:true,rounds:[]}]);
  await broken.call('doInit');
  await assert.rejects(broken.call('doSpin',{pur:'1'}),/Server rounds required/);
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

test('Gates bridge: ordinary winning spins and natural bonuses use the same paytable protocol', async () => {
  for(const seed of [1,853]){
    const result=engine21Spin(GATES,mulberry32(seed),2);
    assert.ok(result.totalWin>0);
    if(seed===853)assert.ok(result.fs);
    const b=bridge(GATES,[{win:result.totalWin,fs:!!result.fs,rounds:result.rounds}]);
    await b.call('doInit');
    let reply=await b.call('doSpin'),sum=0,steps=0;
    while(true){
      checkGatesReply(reply,0.1);sum+=money(reply.w);
      assert.ok(Math.abs(money(reply.tw)-sum)<0.001);
      if(!b.state().pending||b.state().pending.waitingCollect)break;
      assert.ok(++steps<600);
      reply=await b.call('doSpin');
    }
    assert.ok(Math.abs(sum-result.totalWin)<0.001);
    await b.call('doCollect');
    assert.equal(b.state().pending,null);
    assert.equal(b.requests.find(r=>r.url.includes('/spin')).body.bet,2);
  }
});
