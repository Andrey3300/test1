import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import { engine21Spin, mulberry32 } from '../lib/engine21.js';
import { bonus21Options } from '../lib/bonus21.js';
import { MATH21 } from '../lib/games21.js';
import { normRounds } from '../lib/protocol21.js';
import { gatesSuperRound, gatesSuperCycle, gatesOrbValue, GATES_ORB_VALUES, GATES_SUPER_SCATTER_PAYS, GATES_MAX_WIN_X } from '../lib/gates-super21.js';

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
  if(grid){
    const values=reply.mo?.split(',').map(Number)||Array(30).fill(0);
    const types=reply.mo_t?.split(',')||Array(30).fill('r');
    grid.forEach((id,p)=>{
      if(id===12){assert.equal(types[p],'m');assert.ok(GATES_ORB_VALUES.includes(values[p]));}
      else {assert.equal(values[p],0);assert.equal(types[p],'r');}
    });
  }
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
    assert.equal(reply.fsmax,'15');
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
    let total=0,expectedSpins=15,totalMultiplier=0;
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
      const final=r.steps.at(-1);
      assert.equal(final.grid.flat().filter(s=>s==='scatter').length,r.scatter.count);
      const visibleSum=final.orbs.reduce((n,o)=>n+o.value,0);
      assert.equal(r.orbSum,visibleSum,'a persistent orb must not be counted again on each tumble');
      if(r.mode==='fs'){
        assert.equal(r.fsTotalBefore,expectedSpins);
        assert.equal(r.retrigger,r.scatter.count>=3?5:0);
        expectedSpins+=r.retrigger;
        assert.equal(r.fsTotal,expectedSpins);
        assert.equal(r.multiplierBefore,totalMultiplier);
        if(base>0)totalMultiplier+=visibleSum;
        assert.equal(r.multiplierAfter,totalMultiplier);
      }
      const expectedFactor=base>0&&visibleSum>0?(r.mode==='fs'?totalMultiplier:visibleSum):1;
      assert.equal(r.appliedMultiplier,expectedFactor);
      for(const step of r.steps){assert.ok(!step.grid.flat().includes('superScatter'));}
      for(const step of r.steps)for(const o of step.orbs){
        assert.equal(step.grid[o.c][o.r],'orb');
        assert.ok(GATES_ORB_VALUES.includes(o.value));
        if(r.mode==='fs')assert.ok(o.value>=10,'Super FS native orbs start at x10');
        assert.ok(!step.wins.some(w=>w.cells.some(([c,row])=>c===o.c&&row===o.r)));
      }
      const multiplier=r.appliedMultiplier;
      assert.ok(Math.abs(r.win-(base*multiplier+r.scatter.pay))<1e-8);
      if(r.win===0)zeroRounds++;
      else assert.ok(r.win>=0.5-1e-8);
      total+=r.win;
    }
    assert.equal(result.fs.played,expectedSpins);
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
  // These seeds exercise a base win / natural bonus with the separate base profile.
  for(const seed of [3,141]){
    const result=engine21Spin(GATES,mulberry32(seed),2);
    assert.ok(result.totalWin>0);
    if(seed===141)assert.ok(result.fs);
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

const gatesGame=MATH21.find(g=>g.id===GATES);
const gatesModel={
  game:gatesGame,
  symbols:gatesGame.syms.map((s,i)=>({id:`s${i}_0`,label:s.n,pay:s.pay})),
  strips:Array.from({length:6},()=>['s0_0','s1_0']),
};
function gatesGrid({scatter=0,winning=false,orb=0}={}){
  const grid=Array.from({length:6},(_,c)=>Array.from({length:5},(_,r)=>`s${(c*5+r)%8}_0`));
  if(winning)for(let p=0;p<8;p++)grid[Math.floor(p/5)][p%5]='s8_0';
  for(let i=0;i<scatter;i++){const p=28-i;grid[Math.floor(p/5)][p%5]='scatter';}
  if(orb)grid[5][4]={symbol:'orb',value:orb};
  return grid;
}
function controlledGatesRound(initialGrid,ctx={},refills=[]){
  let next=0;
  return gatesSuperRound(gatesModel,mulberry32(42),2,ctx,{
    initialGrid,draw:()=>{const i=next++;return refills[i]??`s${i%8}_0`;},
  });
}

test('Gates rules: 3+ FS scatters add exactly five spins; 4+ also pay the scatter table', () => {
  for(const count of [0,1,2,3,4,5,6]){
    const result=controlledGatesRound(gatesGrid({scatter:count}),{free:true});
    assert.equal(result.scatter.count,count);
    assert.equal(result.fs,0,'a retrigger must not start a second bonus game');
    assert.equal(result.retrigger,count>=3?5:0);
    const pay=count>=4?[6,10,200][Math.min(count-4,2)]:0;
    assert.equal(result.scatter.pay,pay);
    assert.equal(result.win,pay);
    assert.equal(result.scatter.stepIndex,0);
  }
});

test('Gates rules: scatter refills pay/retrigger once at settlement, and orb values follow gravity', () => {
  let draws=0;
  const result=gatesSuperRound(gatesModel,mulberry32(1),2,{free:true},{
    initialGrid:gatesGrid({scatter:2,winning:true,orb:25}),
    draw:()=>draws++<2?'scatter':`s${draws%8}_0`,
  });
  assert.equal(result.grid.flat().filter(x=>x==='scatter').length,2);
  assert.equal(result.scatter.count,4);
  assert.equal(result.retrigger,5);
  assert.equal(result.scatter.pay,6);
  assert.equal(result.steps.length,2);
  assert.equal(result.scatter.stepIndex,1);
  assert.equal(result.win,0.5*25+6);
  for(const step of result.steps){
    assert.equal(step.orbs.length,1);
    const o=step.orbs[0];assert.equal(o.value,25);assert.equal(step.grid[o.c][o.r],'orb');
  }
});

test('Gates rules: FS multipliers accumulate only on symbol wins and require a new orb to apply', () => {
  const first=controlledGatesRound(gatesGrid({winning:true,orb:25}),{free:true,totalMultiplier:0});
  assert.equal(first.win,12.5);assert.equal(first.multiplierAfter,25);
  const second=controlledGatesRound(gatesGrid({winning:true,orb:10}),{free:true,totalMultiplier:25});
  assert.equal(second.win,17.5);assert.equal(second.multiplierAfter,35);assert.equal(second.appliedMultiplier,35);
  const noOrb=controlledGatesRound(gatesGrid({winning:true}),{free:true,totalMultiplier:35});
  assert.equal(noOrb.win,0.5);assert.equal(noOrb.multiplierAfter,35);assert.equal(noOrb.appliedMultiplier,1);
  const noWin=controlledGatesRound(gatesGrid({orb:50}),{free:true,totalMultiplier:35});
  assert.equal(noWin.win,0);assert.equal(noWin.multiplierAfter,35);
  assert.equal(noWin.steps[0].orbs[0].value,50,'losing-spin orbs remain visible');
});

test('Gates rules: native orb values match client mo_v, Super purchase minimum is x10', () => {
  assert.deepEqual(GATES_ORB_VALUES,fixtures(GATES).init.mo_v.split(',').map(Number));
  for(const superMode of [false,true]){
    const seen=new Set();
    for(let i=0;i<10000;i++)seen.add(gatesOrbValue(()=>(i+0.5)/10000,superMode));
    assert.deepEqual([...seen],GATES_ORB_VALUES.filter(v=>!superMode||v>=10));
    assert.ok(seen.has(25));assert.ok(seen.has(50));assert.ok(!seen.has(35));
  }
});

test('Gates bridge: four scatters arriving in FS tumbles pay and increase fsmax by five exactly once', async () => {
  const result=engine21Spin(GATES,mulberry32(64),2,{forceFs:true,purchaseType:1});
  const target=result.rounds.find(r=>r.mode==='fs'&&r.scatter.count>=4);
  assert.ok(target,'fixture seed must contain a four-scatter FS retrigger');
  const b=bridge(GATES,[{win:result.totalWin,fs:true,rounds:result.rounds}]);
  await b.call('doInit');
  let reply=await b.call('doSpin',{pur:'1'}),sum=0,limit=0;
  const events=[];let previousMax=15,seen25=false,seenLosingOrb=false;
  while(true){
    checkGatesReply(reply,0.1);
    sum+=money(reply.w);
    if(reply.mo?.split(',').some(v=>Number(v)===25))seen25=true;
    if(money(reply.w)===0&&reply.mo)seenLosingOrb=true;
    if(reply.accv){
      const index=reply.fs?Number(reply.fs)-1:result.rounds.length-1;
      const raw=result.rounds[index];
      const terminal=reply.rs_t!=null||!Object.keys(reply).some(k=>/^l\d+$/.test(k));
      const expected=terminal?`${raw.multiplierAfter}~${raw.multiplierAfter-raw.multiplierBefore}`:`${raw.multiplierBefore}~0`;
      assert.equal(reply.accv,expected,'the client sees the server accumulated multiplier');
    }

    if(reply.fsmax){
      const max=Number(reply.fsmax);
      if(max>previousMax){
        assert.equal(max-previousMax,5);
        assert.ok(reply.psym,'a visible scatter event must accompany +5 spins');
        events.push({index:Number(reply.fs)-1,pay:money(reply.psym.split('~')[1])});
      }
      previousMax=max;
    }
    if(b.state().pending.waitingCollect)break;
    assert.ok(++limit<1000);
    reply=await b.call('doSpin');
  }
  assert.equal(events.length,result.rounds.filter(r=>r.retrigger>0).length);
  assert.deepEqual(events.find(e=>e.index===target.fsIndex),{index:target.fsIndex,pay:target.scatter.pay});
  assert.ok(seen25);assert.ok(seenLosingOrb);
  assert.equal(reply.fs_total,String(15+5*events.length));
  assert.ok(Math.abs(sum-result.totalWin)<0.001);
  await b.call('doCollect');
  assert.equal(b.requests.filter(r=>r.url.includes('/spin')).length,1);
});

function superGrid(normalCount,superCount,opts={}){
  const grid=gatesGrid(opts);
  let p=29;
  for(let i=0;i<superCount;i++,p--)grid[Math.floor(p/5)][p%5]='superScatter';
  for(let i=0;i<normalCount;i++,p--)grid[Math.floor(p/5)][p%5]='scatter';
  return grid;
}

test('Super Scatter: mixed 4+ triggers pay x100/x500/x5000/x50000 instead of ordinary scatters', () => {
  assert.deepEqual(GATES_SUPER_SCATTER_PAYS,[100,500,5000,50000]);
  for(const superCount of [1,2,3,4,5]){
    const r=controlledGatesRound(superGrid(Math.max(0,4-superCount),superCount));
    assert.equal(r.scatter.superCount,superCount);
    assert.equal(r.scatter.superCells.length,superCount);
    assert.equal(r.scatter.count,Math.max(4,superCount));
    assert.equal(r.scatter.pay,GATES_SUPER_SCATTER_PAYS[Math.min(superCount,4)-1]*2);
    assert.equal(r.win,r.scatter.pay);
    assert.equal(r.fs,15);
    for(const step of r.steps)assert.equal(step.wins.length,0,'a Super Scatter is not a regular paying symbol');
  }
  for(const [normal,supers] of [[0,1],[0,2],[0,3],[1,1],[1,2],[2,1]]){
    const r=controlledGatesRound(superGrid(normal,supers));
    assert.equal(r.win,0);assert.equal(r.fs,0);
    assert.equal(r.scatter.superCount,supers,'non-triggering Super Scatter remains on the field');
  }
});

test('Super Scatter: base refills join the scatter group once and do not get orb-multiplied', () => {
  // Two regular + one Super initially; the fourth scatter comes in a tumble.
  let n=0;
  const initialGrid=superGrid(2,1,{winning:true});
  initialGrid[3][4]={symbol:'orb',value:25};
  const r=gatesSuperRound(gatesModel,mulberry32(3),2,{}, {
    initialGrid,draw:()=>n++===0?'scatter':`s${n%8}_0`,
  });
  assert.equal(r.orbSum,25);assert.equal(r.appliedMultiplier,25);
  assert.equal(r.scatter.count,4);assert.equal(r.scatter.superCount,1);
  assert.equal(r.scatter.pay,200);assert.equal(r.fs,15);
  assert.equal(r.scatter.stepIndex,r.steps.length-1);
  assert.equal(r.steps[0].grid.flat().filter(s=>s==='scatter'||s==='superScatter').length,3);
  assert.equal(r.win,r.steps.reduce((sum,s)=>sum+s.win,0)*r.appliedMultiplier+200);
});

test('Super Scatter can arrive during a base tumble, remain visible, and trigger with regular scatters', () => {
  let n=0;
  const result=gatesSuperRound(gatesModel,mulberry32(7),2,{}, {
    initialGrid:gatesGrid({scatter:3,winning:true}),
    draw:()=>n++===0?'superScatter':`s${n%8}_0`,
  });
  assert.equal(result.grid.flat().includes('superScatter'),false);
  assert.equal(result.steps.at(-1).grid.flat().includes('superScatter'),true);
  assert.equal(result.scatter.superCount,1);assert.equal(result.scatter.count,4);
  assert.equal(result.scatter.pay,200);assert.equal(result.fs,15);
});

test('Super Scatter: real draw path can generate ID 13, but FS and purchases never promote scatters', () => {
  const model={...gatesModel,strips:Array.from({length:6},()=>['scatter'])};
  const sequence=()=>{let i=0;return ()=>[0.5,0,0][i++%3];};
  const base=gatesSuperRound(model,sequence(),2);
  assert.ok(base.grid.flat().includes('superScatter'));
  for(const ctx of [{free:true},{forceFs:true,purchaseType:0},{forceFs:true,purchaseType:1}]){
    const round=gatesSuperRound(model,sequence(),2,ctx);
    assert.ok(round.steps.every(step=>!step.grid.flat().includes('superScatter')));
  }
  const resource=fs.readFileSync(new URL('../games/08-gates-super-scatter/hub-demo/common/v3/games-html5/games/vs/vs20olympgold/desktop/game/game003.json',import.meta.url),'utf8');
  assert.match(resource,/"symbolId":13/);
});

test('Super Scatter: native bridge preserves mixed sprite IDs, pays once, and runs the natural FS', async () => {
  const result=engine21Spin(GATES,mulberry32(25228),2);
  assert.ok(result.rounds[0].scatter.superCount>0);
  assert.equal(result.rounds[0].scatter.pay,200);
  assert.ok(result.fs);
  const b=bridge(GATES,[{win:result.totalWin,fs:true,rounds:result.rounds}]);
  await b.call('doInit');
  let reply=await b.call('doSpin'),sum=0,events=0,frames=0,seenSuper=false;
  while(true){
    checkGatesReply(reply,0.1);sum+=money(reply.w);
    const grid=reply.s.split(',').map(Number);
    if(reply.fs&&Number(reply.fs)>1)assert.ok(!grid.includes(13),'Super Scatter is base-only');
    if(grid.includes(13))seenSuper=true;
    if(reply.psym&&money(reply.psym.split('~')[1])===200){
      events++;
      const [id,,positions]=reply.psym.split('~');
      assert.equal(id,'1','client common scatter bucket drives the FS transition');
      const cells=positions.split(',').map(Number);
      assert.ok(cells.length>=4&&cells.every(p=>grid[p]===1||grid[p]===13));
      assert.equal(cells.filter(p=>grid[p]===13).length,1);
    }
    if(b.state().pending.waitingCollect)break;
    assert.ok(++frames<1000);
    reply=await b.call('doSpin');
  }
  assert.ok(seenSuper);assert.equal(events,1);
  assert.ok(Math.abs(sum-result.totalWin)<0.001);
  await b.call('doCollect');
  assert.equal(b.requests.filter(r=>r.url.includes('/spin')).length,1);
});

test('Super Scatter: x50000 ends the cycle and forfeits all 15 awarded FS without extra credit', async () => {
  let calls=0;
  const result=gatesSuperCycle(ctx=>{calls++;return controlledGatesRound(superGrid(0,4),ctx);},2);
  assert.equal(calls,1);assert.equal(result.totalWin,GATES_MAX_WIN_X*2);
  assert.equal(result.maxWinReached,true);
  assert.equal(result.fs.played,0);assert.equal(result.fs.forfeited,15);
  assert.equal(result.rounds[0].fsTotal,0);
  const b=bridge(GATES,[{win:result.totalWin,fs:true,rounds:result.rounds}]);
  await b.call('doInit');
  const reply=await b.call('doSpin');
  assert.equal(money(reply.w),100000);assert.equal(money(reply.tw),100000);
  assert.equal(reply.s.split(',').filter(s=>s==='13').length,4);
  assert.equal(reply.fs,undefined);assert.equal(reply.fsmax,undefined);
  assert.equal(reply.na,'c','no fake free spin after the maximum win');
  await b.call('doCollect');
  assert.equal(b.state().lastWin,100000);
  assert.equal(b.requests.find(r=>r.url.includes('/settle')).body.win,100000);
});

test('Gates maximum is shared across base + FS, with light/full consistency and partial cap exception only', async () => {
  function run(light){
    let calls=0;
    const result=gatesSuperCycle(ctx=>{
      calls++;
      if(!ctx.free)return controlledGatesRound(superGrid(1,3),{...ctx,light});
      const grid=Array.from({length:6},()=>Array(5).fill('s0_0'));
      grid[5][4]={symbol:'orb',value:500};
      return controlledGatesRound(grid,{...ctx,light});
    },2,{light});
    assert.equal(calls,3);
    return result;
  }
  const full=run(false),light=run(true);
  assert.equal(full.baseWin,10000);
  assert.equal(full.totalWin,100000);assert.equal(light.totalWin,full.totalWin);
  assert.equal(full.fs.played,2);assert.equal(full.fs.forfeited,13);
  assert.equal(full.rounds[2].win,40000);
  assert.equal(full.rounds[2].maxWinReached,true);
  assert.equal(full.rounds.reduce((s,r)=>s+r.win,0),full.totalWin);
  const b=bridge(GATES,[{win:full.totalWin,fs:true,rounds:full.rounds}]);
  await b.call('doInit');let reply=await b.call('doSpin'),sum=0,n=0;
  while(true){sum+=money(reply.w);if(b.state().pending.waitingCollect)break;assert.ok(++n<100);reply=await b.call('doSpin');}
  assert.equal(sum,100000);assert.equal(reply.fs_total,'2');await b.call('doCollect');
  const partial=controlledGatesRound(gatesGrid({winning:true}),{free:true,remainingWin:0.2});
  assert.equal(partial.win,0.2);assert.equal(partial.maxWinReached,true);
  assert.equal(partial.steps[0].wins[0].pay,0.2);
  assert.equal(partial.steps[0].wins[0].uncappedPay,0.5);
  assert.equal(partial.steps.reduce((s,r)=>s+r.win,0)+partial.scatter.pay,0.2);
});

test('Super Scatter API normalization keeps capped zero FS and all Super Scatter positions', async () => {
  const cap=gatesSuperCycle(ctx=>controlledGatesRound(superGrid(0,4),ctx),2);
  const rounds=normRounds(cap);
  assert.equal(rounds.length,1);assert.equal(rounds[0].fsTotal,0);
  assert.equal(rounds[0].maxWinReached,true);
  assert.equal(rounds[0].scatter.superCount,4);
  assert.deepEqual(rounds[0].scatter.superCells,cap.rounds[0].scatter.superCells);
  const b=bridge(GATES,[{win:cap.totalWin,fs:true,rounds}]);
  await b.call('doInit');const response=await b.call('doSpin');
  assert.equal(response.fs,undefined);assert.equal(response.na,'c');
  assert.equal(money(response.w),100000);await b.call('doCollect');
  const partial=controlledGatesRound(gatesGrid({winning:true}),{free:true,remainingWin:0.2});
  partial.mode='fs';partial.fsTotal=1;
  const normalized=normRounds({rounds:[partial],fs:{awarded:15,played:1}})[0];
  assert.equal(normalized.steps[0].wins[0].uncappedPay,0.5);
  assert.equal(normalized.steps[0].wins[0].pay,0.2);
  assert.equal(normalized.maxWinReached,true);
});

test('Four Super Scatters plus ordinary/orb wins still settle once at x50000, without scaling combinations', async () => {
  const grid=superGrid(0,4,{winning:true});grid[3][4]={symbol:'orb',value:25};
  const result=gatesSuperCycle(ctx=>controlledGatesRound(grid,ctx),2);
  const base=result.rounds[0];
  assert.equal(base.steps[0].wins[0].pay,0.5,'normal combination remains its paytable amount');
  assert.equal(base.scatter.uncappedPay,100000);
  assert.equal(base.scatter.pay,99987.5);
  assert.equal(base.uncappedWin,100012.5);
  assert.equal(result.totalWin,100000);
  const b=bridge(GATES,[{win:result.totalWin,fs:true,rounds:normRounds(result)}]);
  await b.call('doInit');let reply=await b.call('doSpin'),sum=money(reply.w);
  while(!b.state().pending.waitingCollect){reply=await b.call('doSpin');sum+=money(reply.w);}
  assert.equal(sum,100000);assert.equal(money(reply.psym.split('~')[1]),99987.5);
  assert.equal(money(reply.apwa),12);await b.call('doCollect');assert.equal(b.state().lastWin,100000);
});

test('Gates natural frequencies: broad 100k-cycle guard catches the former ~490% return', () => {
  // Statistical smoke test, NOT a claim of exact provider RTP. All triggered FS
  // belong to their paid cycle. Wide bounds tolerate tails but reject the old
  // bonus-frequency profile mistakenly used in ordinary play (~82.5% hit rate).
  let total=0,hits=0,triggers=0;
  const seeds=[111,222,333,444], perSeed=25000;
  for(const seed of seeds){
    const rng=mulberry32(seed);
    for(let i=0;i<perSeed;i++){
      const r=engine21Spin(GATES,rng,1,{light:true});
      total+=r.totalWin;
      if(r.totalWin>0)hits++;
      if(r.fs)triggers++;
    }
  }
  const n=seeds.length*perSeed, rtp=total/n;
  assert.ok(rtp>0.7&&rtp<1.25,`natural-cycle return smoke test: ${rtp}`);
  assert.ok(hits/n>0.24&&hits/n<0.33,`hit rate: ${hits/n}`);
  assert.ok(triggers/n>0.0025&&triggers/n<0.007,`FS trigger rate: ${triggers/n}`);
});

test('Gates frequency audit light mode exactly matches actual full natural outcomes and RNG progression', () => {
  const fullRng=mulberry32(91357),lightRng=mulberry32(91357);
  for(let i=0;i<2000;i++){
    const full=engine21Spin(GATES,fullRng,2),light=engine21Spin(GATES,lightRng,2,{light:true});
    assert.equal(light.totalWin,full.totalWin);
    assert.equal(light.baseWin,full.baseWin);
    assert.equal(light.featureWin,full.featureWin);
    assert.deepEqual(light.fs,full.fs);
  }
  assert.equal(fullRng(),lightRng());
});

test('Gates separate natural profile does not change purchased bonus outcomes or feature frequency profiles', () => {
  // Recorded before the natural-base fix. Natural/cache use must not leak into
  // purchased entry or FS, for either purchase type. No profit floor is applied.
  const expected=[
    {type:0,seed:0,win:830.7,played:20},
    {type:0,seed:64,win:220.9,played:25},
    {type:0,seed:99,win:87.2,played:25},
    {type:1,seed:0,win:1681.5,played:20},
    {type:1,seed:64,win:477.5,played:25},
    {type:1,seed:99,win:105.6,played:25},
  ];
  for(const {type,seed,win,played} of expected){
    const r=engine21Spin(GATES,mulberry32(seed),2,{forceFs:true,purchaseType:type});
    assert.ok(Math.abs(r.totalWin-win)<1e-7);
    assert.equal(r.fs.played,played);
  }
});
