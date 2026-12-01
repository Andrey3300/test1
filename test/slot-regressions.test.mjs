import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import { engine21Spin, mulberry32 } from '../lib/engine21.js';
import { bonus21Options } from '../lib/bonus21.js';
import { MATH21 } from '../lib/games21.js';
import { normRounds } from '../lib/protocol21.js';
import { gatesSuperRound, gatesSuperCycle, gatesOrbValue, GATES_ORB_VALUES, GATES_SUPER_SCATTER_PAYS, GATES_MAX_WIN_X } from '../lib/gates-super21.js';

import { gates1000Round, gates1000Cycle, gates1000OrbValue, GATES1000_ORB_VALUES, GATES1000_MAX_WIN_X } from '../lib/gates1000-21.js';

import { gatesOlympusRound, gatesOlympusCycle, gatesOlympusOrbValue, GATES_OLYMPUS_ORB_VALUES, GATES_OLYMPUS_MAX_WIN_X } from '../lib/gates-olympus21.js';

const GATES_CLASSIC='04-gates-olympus';
const GATES1000='03-gates-olympus-1000';
const BASS = '06-big-bass-splash', GATES = '08-gates-super-scatter';
const fixtures = id => JSON.parse(fs.readFileSync(new URL(`../games/${id}/offline/mock-data.json`, import.meta.url)));
const money = s => Number(String(s).replaceAll(',', ''));

// Execute the actual browser bridge, including its fetch interceptor. No server,
// browser dependencies, account data or tracked SQLite files are required.
function bridge(id, outcomes, startingBalance = 100000) {
  const data = fixtures(id), requests = [];
  let balance = startingBalance, current, next = 0;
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
  const name = id === BASS ? 'bass' : [GATES1000,GATES_CLASSIC].includes(id)?'gates':'super';
  vm.runInContext(fs.readFileSync(new URL(`../games/${id}/offline/${name}-bridge.js`, import.meta.url), 'utf8'), sandbox);
  return {
    requests,
    state: () => sandbox[id===GATES1000?'__gates1000VisualLab':`__${name}VisualLab`].getState(),
    call: async (action, extra={}) => {
      const body = new URLSearchParams({ action, c:'0.10', l:id===BASS?'10':'20', ...extra });
      const reply = await sandbox.fetch('http://local/gameService', { method:'POST', body:body.toString() });
      return Object.fromEntries(new URLSearchParams(await reply.text()));
    },
  };
}

// Current native Splash API schema; no legacy sN_0 symbol fallback.
function bassRound(scatterCount, win=0) {
  const grid = Array.from({length:5},()=>Array(3).fill('8'));
  grid[3][0]='2';grid[4][0]='5';
  for(let i=0;i<scatterCount;i++)grid[i][1]='1';
  return {mode:scatterCount>=3?'base':'fs',grid, win, wins:[], scatter:{count:scatterCount},fsTotal:10,
    splash:{reelSet:0,mo:Array(15).fill(0),sa:[8,9,10,11,12],sb:[8,9,10,11,12],modifiers:{},collectorCount:0,cp:0,level:0}};
}

test('Big Bass: visible scatter count agrees with the server trigger (0, 1, 2, 3)', async () => {
  for(const n of [0,1,2,3]) {
    const hasFs = n >= 3;
    const b = bridge(BASS,[{ win:0, fs:hasFs, rounds:[{...bassRound(n),mode:'base'}, ...(hasFs?[bassRound(0)]:[])] }]);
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
    const rounds = [{...bassRound(3),fsTotal:count}, ...Array.from({length:count},(_,i)=>({...bassRound(0,i===count-1?7:0),fsIndex:i+1,fsTotal:count}))];
    const b=bridge(BASS,[{win:7,fs:true,rounds}]);
    await b.call('doInit');await b.call('doSpin');
    assert.equal((await b.call('doBonus',{ind:'0'})).fsmax,String(count));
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
    assert.equal(spins.filter(r=>r.body.fs).length,0,'precomputed authoritative FS need no extra HTTP calls');
    assert.equal(b.requests.find(r=>r.url.includes('/settle')).body.win,7);
  }
});

test('Big Bass: bought bonus evaluates 3–5 scatters and native modifier-adjusted FS', () => {
  for(let seed=0;seed<50;seed++) {
    const r=engine21Spin(BASS,mulberry32(seed),1,{forceFs:true});
    const base=r.rounds[0],count=base.grid.flat().filter(s=>s==='1').length;
    assert.ok(count>=3&&count<=5);assert.equal(base.scatter.count,count);
    assert.ok(r.fs);
    assert.equal(r.fs.awarded,(count===3?10:count===4?15:20)+(base.splash.modifiers.fs?2:0));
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
    const count=base.grid.flat().filter(s=>s==='1').length;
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

test('Gates natural, ante and purchase profiles do not leak through the strip cache', () => {
  // Purchase probabilities were intentionally revised after the matrix audit;
  // old cash snapshots are no longer the contract. Cache/mode isolation is.
  for(const type of [0,1])for(const seed of [0,64,99]){
    const opts={forceFs:true,purchaseType:type};
    const before=engine21Spin(GATES,mulberry32(seed),2,opts);
    engine21Spin(GATES,mulberry32(seed),2);
    engine21Spin(GATES,mulberry32(seed),2,{ante:true});
    engine21Spin(GATES,mulberry32(seed),2,{forceFs:true,purchaseType:1-type});
    assert.deepEqual(engine21Spin(GATES,mulberry32(seed),2,opts),before);
  }
});

const gates1000Game=MATH21.find(g=>g.id===GATES1000);
const gates1000Model={...gatesModel,game:gates1000Game};
const gates1000Table=fixtures(GATES1000).init.paytable.split(';').map(row=>row.split(',').map(Number));
function controlled1000(initialGrid,ctx={},refills=[]){
  let next=0;
  return gates1000Round(gates1000Model,mulberry32(42),2,ctx,{
    initialGrid,draw:()=>{const i=next++;return refills[i]??`s${i%8}_0`;},
  });
}
function check1000Reply(reply,coin,id=GATES1000){
  const table=id===GATES_CLASSIC?classicTable:gates1000Table;
  const allowed=id===GATES_CLASSIC?GATES_OLYMPUS_ORB_VALUES:GATES1000_ORB_VALUES;
  const grid=reply.s.split(',').map(Number),orbCells=[];
  for(const entry of reply.rmul?.split(';')||[]){
    const [id,positions,value]=entry.split('~');assert.equal(id,'12');
    assert.ok(allowed.includes(Number(value)));
    for(const p of positions.split(',').map(Number)){assert.equal(grid[p],12);orbCells.push(p);}
  }
  assert.deepEqual(orbCells.sort((a,b)=>a-b),grid.flatMap((id,p)=>id===12?[p]:[]),'all real orbs carry native rmul values');
  assert.equal(reply.mo,undefined,'this client does not use the Super Scatter mo protocol');
  assert.equal(reply.accm,'cp');assert.match(reply.accv,/^\d+$/);
  const marked=[];
  for(const [key,value]of Object.entries(reply))if(/^l\d+$/.test(key)){
    const [,pay,...positions]=value.split('~'),cells=positions.map(Number),symbol=grid[cells[0]];
    assert.ok(cells.length>=8);assert.equal(new Set(cells).size,cells.length);
    assert.ok(symbol>=3&&symbol<=11);assert.ok(cells.every(p=>grid[p]===symbol));
    if(!reply.wl_ta)assert.ok(Math.abs(money(pay)-table[symbol][30-cells.length]*coin)<0.001);
    marked.push(...cells);
  }
  const actual=reply.tmb?.split('~').map(pair=>{const [p,id]=pair.split(',').map(Number);assert.equal(grid[p],id);return p;})||[];
  assert.deepEqual(actual.sort((a,b)=>a-b),marked.sort((a,b)=>a-b));
  if(reply.psym){
    const [id,pay,positions]=reply.psym.split('~'),cells=positions.split(',').map(Number);
    assert.equal(id,'1');assert.ok(cells.every(p=>grid[p]===1));
    const expected=cells.length<4?0:[3,5,100][Math.min(cells.length-4,2)]*20*coin;
    if(!reply.wl_ta)assert.ok(Math.abs(money(pay)-expected)<0.001);
  }
}
async function run1000Bridge(result,extra={},id=GATES1000){
  const b=bridge(id,[{win:result.totalWin,fs:!!result.fs,rounds:normRounds(result)}]);
  await b.call('doInit');const replies=[];let reply=await b.call('doSpin',extra),sum=0;
  while(true){
    check1000Reply(reply,Number(extra.c||0.1),id);replies.push(reply);sum+=money(reply.w);
    assert.ok(Math.abs(money(reply.tw)-sum)<0.011);
    if(!b.state().pending||b.state().pending.waitingCollect)break;
    assert.ok(replies.length<1000);const {pur,...next}=extra;reply=await b.call('doSpin',next);
  }
  assert.ok(Math.abs(sum-result.totalWin)<0.011);
  if(b.state().pending){await b.call('doCollect');assert.equal(b.state().lastWin,Math.round(result.totalWin*100)/100);}
  assert.equal(b.requests.filter(r=>r.url.includes('/spin')).length,1,'one debit per complete paid cycle');
  return {b,replies};
}

test('Gates 1000 purchase: price 200 is stake 2, one legal option; ante cannot be bought', () => {
  assert.equal(fixtures(GATES1000).init.purInit,'[{type:"fsbl",bet:2000,bet_level:0}]');
  assert.deepEqual(bonus21Options(GATES1000,200,true),{stake:2,options:{forceFs:true,purchaseType:0}});
  assert.deepEqual(bonus21Options(GATES1000,2.5,false,0,true),{stake:2,options:{ante:true}});
  for(const type of [1,2,-1,'0'])assert.throws(()=>bonus21Options(GATES1000,200,true,type));
  assert.throws(()=>bonus21Options(GATES1000,200,true,0,true));
  assert.throws(()=>bonus21Options(GATES1000,2,false,0,'true'));
});

test('Gates 1000: every symbol/count matches the native paytable; actual limit is x15000, not x50000', () => {
  assert.equal(gates1000Game.syms.length,9);
  for(let i=0;i<9;i++)for(let count=8;count<=30;count++){
    const band=count>=12?2:count>=10?1:0;
    assert.equal(gates1000Game.syms[i].pay[band],gates1000Table[i+3][30-count]/20);
  }
  assert.equal(gates1000Game.maxWinX,15000);assert.equal(GATES1000_MAX_WIN_X,15000);
  assert.match(fixtures(GATES1000).init.wl_i,/tbm~15000;tbm_a~12000/);
  const expected=fixtures(GATES1000).init.prm.split('~')[1].split(',').map(Number);
  assert.deepEqual(GATES1000_ORB_VALUES,expected);
  assert.equal(gates1000OrbValue(()=>1-Number.EPSILON),1000);
});

test('Gates 1000 rules: scatter refills, exact +5 retrigger, x1000 and persistent FS multiplier', () => {
  for(const count of [0,1,2,3,4,5,6]){
    const r=controlled1000(gatesGrid({scatter:count}),{free:true});
    assert.equal(r.retrigger,count>=3?5:0);
    assert.equal(r.scatter.pay,count<4?0:[6,10,200][Math.min(count-4,2)]);
  }
  const r=controlled1000(gatesGrid({scatter:2,winning:true,orb:1000}),{free:true,totalMultiplier:25},['scatter','scatter']);
  assert.equal(r.scatter.count,4);assert.equal(r.scatter.pay,6);assert.equal(r.retrigger,5);
  assert.equal(r.multiplierAfter,1025);assert.equal(r.win,0.5*1025+6);
  const next=controlled1000(gatesGrid({winning:true}),{free:true,totalMultiplier:1025});
  assert.equal(next.multiplierAfter,1025);assert.equal(next.win,0.5,'no new orb means no multiplier use');
  const loss=controlled1000(gatesGrid({orb:1000}),{free:true,totalMultiplier:25});
  assert.equal(loss.win,0);assert.equal(loss.multiplierAfter,25);
  const ordinary=controlled1000(superGrid(3,1));
  assert.equal(ordinary.scatter.superCount,0);assert.equal(ordinary.scatter.pay,6,'no Super Scatter in this game');
});

test('Gates 1000: 1000 purchases can lose or profit; all combinations obey the unscaled table', () => {
  let losses=0,profits=0;
  for(let seed=0;seed<1000;seed++){
    const p=bonus21Options(GATES1000,200,true),r=engine21Spin(GATES1000,mulberry32(seed),p.stake,p.options);
    assert.equal(r.fs.awarded,15);assert.equal(r.rounds[0].grid.flat().filter(x=>x==='scatter').length,4);
    assert.ok(Math.abs(r.totalWin-r.rounds.reduce((s,r)=>s+r.win,0))<1e-7);
    if(r.totalWin<200)losses++;if(r.totalWin>200)profits++;
    for(const round of r.rounds){
      for(const step of round.steps){
        assert.ok(!step.grid.flat().includes('superScatter'));
        for(const orb of step.orbs){assert.equal(step.grid[orb.c][orb.r],'orb');assert.ok(GATES1000_ORB_VALUES.includes(orb.value));}
        for(const w of step.wins){
          const i=Number(w.symbol.match(/^s(\d+)_0$/)[1]),band=w.count>=12?2:w.count>=10?1:0;
          assert.equal(w.uncappedPay??w.pay,gates1000Game.syms[i].pay[band]*2);
        }
      }
      if(round.mode==='fs')assert.equal(round.retrigger,round.maxWinReached?0:round.scatter.count>=3?5:0);
    }
  }
  assert.ok(losses>0&&profits>0,'purchase has no profit floor or artificial loss guarantee');
});

test('Gates 1000 bridge: actual purchase, real rmul/tmb/cp protocol and four-scatter FS retrigger', async () => {
  const p=bonus21Options(GATES1000,200,true),r=engine21Spin(GATES1000,mulberry32(2),p.stake,p.options);
  const {b,replies}=await run1000Bridge(r,{pur:'0'});
  assert.equal(replies[0].fsmax,'15');assert.equal(replies[0].s.split(',').filter(x=>x==='1').length,4);
  assert.equal(replies.at(-1).fs_total,String(r.fs.played));
  const request=b.requests.find(x=>x.url.includes('/spin'));
  assert.equal(request.body.bet,200);assert.equal(request.body.purchaseType,0);
  const target=r.rounds.find(x=>x.mode==='fs'&&x.scatter.count>=4&&x.scatter.stepIndex>0);
  assert.ok(target);
  const event=replies.find(x=>x.fs===String(target.fsIndex+1)&&x.psym&&money(x.psym.split('~')[1])===target.scatter.pay);
  assert.ok(event);assert.equal(Number(event.fsmax),target.fsTotalBefore+5);
  for(const reply of replies){
    const index=reply.fs?Number(reply.fs)-1:r.rounds.length-1,raw=r.rounds[index];
    const terminal=reply.rs_t!=null||!Object.keys(reply).some(k=>/^l\d+$/.test(k));
    assert.equal(Number(reply.accv),raw.mode==='fs'?(terminal?raw.multiplierAfter:raw.multiplierBefore):0);
    if(reply.apwa){assert.equal(reply.apt,'tumbling_win_mul');assert.equal(Number(reply.apv),raw.appliedMultiplier);}
  }
});

test('Gates 1000 bridge: ordinary loss, paid orb, losing orb, natural FS and ante use real server rounds', async () => {
  for(const seed of [0,1,19,61]){
    const r=engine21Spin(GATES1000,mulberry32(seed),2);
    const {b,replies}=await run1000Bridge(r);
    assert.equal(b.requests.find(x=>x.url.includes('/spin')).body.bet,2);
    if(seed===1)assert.equal(replies[0].na,'s');
    if(seed===19){assert.ok(replies[0].rmul);assert.equal(money(replies[0].w),0);}
    if(seed===61)assert.ok(r.fs);
  }
  const p=bonus21Options(GATES1000,2.5,false,0,true),r=engine21Spin(GATES1000,mulberry32(0),p.stake,p.options);
  const {b}=await run1000Bridge(r,{bl:'1'});
  const request=b.requests.find(x=>x.url.includes('/spin'));
  assert.equal(request.body.bet,2.5);assert.equal(request.body.ante,true);
  for(const pur of ['1','2']){
    const bad=bridge(GATES1000,[]);await bad.call('doInit');
    await assert.rejects(bad.call('doSpin',{pur}),/Unsupported local bonus/);
    assert.equal(bad.requests.filter(x=>x.url.includes('/spin')).length,0);
  }
  const missing=bridge(GATES1000,[{win:5,fs:true}]);await missing.call('doInit');
  await assert.rejects(missing.call('doSpin'),/Server rounds required/);
});

test('Gates 1000: native client parser reads our tmb and rmul formats, including x1000', () => {
  const root=new URL('../games/03-gates-olympus-1000/hub-demo/common/v3/games-html5/games/vs/vs20olympx/desktop/',import.meta.url);
  const src=fs.readFileSync(new URL('build.js',root),'utf8');
  const sandbox={VSProtocolParser:{},_string:{IsNullOrEmpty:x=>!x},_number:{otoi:Number},
    GameProtocolCommonParser:{ParseIfExist:(s,k)=>s[k]},GameProtocolDictionary:{randomSymbolMultiplier:'rmul',Tumbling:'tmb'},
    VsRandomSymbolMultiplier:function(){this.symbolPositions=[];},VsTumblingData:function(){this.tumblingSymbols=[];}};
  sandbox.VsTumblingData.TumblingSymbol=function(){};vm.createContext(sandbox);
  for(const fn of ['ParseRandomSymbolMultipliers','ParseTumblingData']){
    const body=src.match(new RegExp('VSProtocolParser\\.'+fn+'=function\\(source\\)\\{[\\s\\S]*?return result\\};'));
    assert.ok(body,fn);vm.runInContext(body[0],sandbox);
  }
  const out=sandbox.VSProtocolParser.ParseRandomSymbolMultipliers({rmul:'12~29~1000;12~3~25'});
  assert.equal(out[0].multiplierValue,1000);assert.equal(out[0].symbolPositions[0],29);
  assert.equal(out[1].multiplierValue,25);
  const t=sandbox.VSProtocolParser.ParseTumblingData({tmb:'3,8~11,8'});
  assert.equal(t.tumblingSymbols[0].position,3);assert.equal(t.tumblingSymbols[0].id,8);
});

test('Gates 1000 max win: shared x15000 ends FS and signals the native cap', async () => {
  const r=gates1000Cycle(ctx=>{
    if(!ctx.free)return controlled1000(gatesGrid({scatter:4}),ctx);
    const grid=Array.from({length:6},()=>Array(5).fill('s0_0'));grid[5][4]={symbol:'orb',value:1000};
    return controlled1000(grid,ctx);
  },2);
  assert.equal(r.totalWin,30000);assert.equal(r.fs.played,1);assert.equal(r.fs.forfeited,14);
  const {replies}=await run1000Bridge(r,{pur:'0'});
  assert.equal(replies.at(-1).wl_ta,'30,000.00');assert.equal(replies.at(-1).fs_total,'1');
});

test('Gates 1000: full/light natural results and RNG progression match; broad frequency guard', () => {
  const a=mulberry32(78651),b=mulberry32(78651);
  for(let i=0;i<2000;i++){
    const x=engine21Spin(GATES1000,a,1),y=engine21Spin(GATES1000,b,1,{light:true});
    assert.equal(x.totalWin,y.totalWin);assert.deepEqual(x.fs,y.fs);
  }
  assert.equal(a(),b());
  let win=0,hits=0,fs=0;const n=100000,rng=mulberry32(45678);
  for(let i=0;i<n;i++){const r=engine21Spin(GATES1000,rng,1,{light:true});win+=r.totalWin;if(r.totalWin>0)hits++;if(r.fs)fs++;}
  assert.ok(win/n>0.65&&win/n<1.3,`measured return: ${win/n}`);
  assert.ok(hits/n>0.24&&hits/n<0.33);assert.ok(fs/n>0.0025&&fs/n<0.007);
});

test('Gates 1000 ante: paid surcharge is separate from payout stake, more scatters without a profit guarantee', () => {
  const plainRng=mulberry32(87654),anteRng=mulberry32(87654),n=100000;
  const ante=bonus21Options(GATES1000,1,false,0,true);
  let ordinaryFs=0,anteFs=0,win=0;
  for(let i=0;i<n;i++){
    const a=engine21Spin(GATES1000,plainRng,1,{light:true});
    const b=engine21Spin(GATES1000,anteRng,ante.stake,{...ante.options,light:true});
    if(a.fs)ordinaryFs++;if(b.fs)anteFs++;win+=b.totalWin;
  }
  assert.ok(anteFs>ordinaryFs*1.4&&anteFs<ordinaryFs*2.6,`FS counts: ${ordinaryFs}/${anteFs}`);
  assert.ok(win/n>0.65&&win/n<1.3,`ante measured return per wallet debit: ${win/n}`);
});

const cents=x=>Math.round(x*100)/100;
function selectableCoins(id){
  const coins=fixtures(id).init.sc.split(',').map(Number);
  assert.equal(coins[0]*20,0.2);assert.equal(coins.at(-1)*20,240);
  return coins;
}
test('All three Gates: every selectable stake 0.20–240.00 has identical outcomes and linear, cent-exact awards', () => {
  for(const id of [GATES1000,GATES_CLASSIC,GATES])for(const options of [{},{ante:true},{forceFs:true,purchaseType:0},...(id===GATES?[{forceFs:true,purchaseType:1}]:[])]){
    for(const seed of [0,2,64,141,25228]){
      const reference=engine21Spin(id,mulberry32(seed),2,options);
      for(const coin of selectableCoins(id)){
        const stake=cents(coin*20),ratio=stake/2,r=engine21Spin(id,mulberry32(seed),stake,options);
        assert.equal(r.fs?.played,reference.fs?.played);
        assert.ok(Math.abs(r.totalWin-reference.totalWin*ratio)<1e-7,`${id} ${stake}: result must scale with stake`);
        assert.equal(cents(r.totalWin),cents(r.rounds.reduce((s,x)=>s+x.win,0)));
        for(const [i,round]of r.rounds.entries()){
          assert.deepEqual(round.grid,reference.rounds[i].grid,'the bet must not affect symbol/orb probabilities');
          assert.equal(round.appliedMultiplier,reference.rounds[i].appliedMultiplier);
          assert.equal(round.scatter.count,reference.rounds[i].scatter.count);
          assert.ok(Math.abs(round.win-cents(round.win))<1e-7,'round total is representable in cents');
          const normalized=normRounds({rounds:[round]})[0];
          for(const step of normalized.steps)for(const w of step.wins){
            const index=Number(w.symbol.match(/^s(\d+)_0$/)[1]),band=w.count>=12?2:w.count>=10?1:0;
            const game=MATH21.find(g=>g.id===id);
            assert.equal(cents(w.uncappedPay??w.pay),cents(game.syms[index].pay[band]*stake));
          }
        }
        if(options.forceFs){
          const multiplier=options.purchaseType===1?500:100,cost=cents(stake*multiplier);
          const purchase=bonus21Options(id,cost,true,options.purchaseType);
          assert.ok(Math.abs(purchase.stake-stake)<1e-10);
        }
      }
    }
  }
});

test('All three Gates bridges: every native coin value, normal play and all purchases settle the same cent-exact server win', async () => {
  for(const id of [GATES1000,GATES_CLASSIC,GATES])for(const coin of selectableCoins(id)){
    for(const type of [null,0,...(id===GATES?[1]:[])]){
      const stake=cents(coin*20),options=type==null?{}:{forceFs:true,purchaseType:type};
      const seed=id===GATES1000?2:id===GATES_CLASSIC?17:64,result=engine21Spin(id,mulberry32(seed),stake,options);
      const b=bridge(id,[{win:result.totalWin,fs:!!result.fs,rounds:normRounds(result)}],1000000);
      await b.call('doInit');
      let reply=await b.call('doSpin',{c:String(coin),...(type==null?{}:{pur:String(type)})}),sum=0,frames=0;
      while(true){
        if(id===GATES)checkGatesReply(reply,coin);else check1000Reply(reply,coin,id);
        sum=cents(sum+money(reply.w));assert.equal(money(reply.tw),sum);
        if(!b.state().pending||b.state().pending.waitingCollect)break;
        assert.ok(++frames<1000);reply=await b.call('doSpin',{c:String(coin)});
      }
      assert.equal(sum,cents(result.totalWin));
      if(b.state().pending){await b.call('doCollect');assert.equal(b.state().lastWin,sum);}
      const spin=b.requests.find(x=>x.url.includes('/spin'));
      assert.equal(spin.body.bet,cents(stake*(type==null?1:type===1?500:100)));
      assert.equal(b.requests.filter(x=>x.url.includes('/spin')).length,1);
      const settled=b.requests.find(x=>x.url.includes('/settle'));
      if(settled)assert.equal(settled.body.win,sum);
    }
  }
});

test('All three Gates maximum limits scale correctly over the complete native stake range', () => {
  for(const id of [GATES1000,GATES_CLASSIC,GATES])for(const coin of selectableCoins(id)){
    const bet=cents(coin*20),limit=(id===GATES1000?15000:id===GATES_CLASSIC?5000:50000)*bet;
    let calls=0;
    const round=ctx=>{
      calls++;let n=0;
      const initialGrid=id===GATES?superGrid(0,4):!ctx.free?gatesGrid({scatter:4}):Array.from({length:6},()=>Array(5).fill('s0_0'));
      if(id!==GATES&&ctx.free)initialGrid[5][4]={symbol:'orb',value:id===GATES1000?1000:500};
      return (id===GATES1000?gates1000Round:id===GATES_CLASSIC?gatesOlympusRound:gatesSuperRound)(id===GATES1000?gates1000Model:id===GATES_CLASSIC?classicModel:gatesModel,mulberry32(42),bet,ctx,{
        initialGrid,draw:()=>`s${n++%8}_0`,
      });
    };
    const result=(id===GATES1000?gates1000Cycle:id===GATES_CLASSIC?gatesOlympusCycle:gatesSuperCycle)(round,bet);
    assert.ok(Math.abs(result.totalWin-limit)<1e-7);
    assert.equal(result.maxWinReached,true);
    assert.equal(calls,id===GATES?1:2);
    assert.equal(result.fs.played,id===GATES?0:1);
    assert.equal(cents(normRounds(result).reduce((sum,r)=>sum+r.win,0)),cents(limit));
  }
});

const classicGame=MATH21.find(g=>g.id===GATES_CLASSIC);
const classicModel={...gatesModel,game:classicGame};
const classicTable=fixtures(GATES_CLASSIC).init.paytable.split(';').map(row=>row.split(',').map(Number));
function controlledClassic(initialGrid,ctx={},bet=2){
  let n=0;const ids=[0,1,2,3,5,6,7];
  return gatesOlympusRound(classicModel,mulberry32(42),bet,ctx,{
    initialGrid,draw:()=>`s${ids[n++%ids.length]}_0`,
  });
}

test('Ordinary Gates: audited purchase price, native table, x500 maximum orb and x5000 cycle limit', () => {
  const init=fixtures(GATES_CLASSIC).init;
  assert.equal(init.purInit,'[{type:"fsbl",bet:2000,bet_level:0}]');
  assert.deepEqual(bonus21Options(GATES_CLASSIC,200,true),{stake:2,options:{forceFs:true,purchaseType:0}});
  assert.deepEqual(bonus21Options(GATES_CLASSIC,2.5,false,0,true),{stake:2,options:{ante:true}});
  for(const type of [1,2,-1,'0'])assert.throws(()=>bonus21Options(GATES_CLASSIC,200,true,type));
  assert.throws(()=>bonus21Options(GATES_CLASSIC,200,true,0,true));
  assert.equal(classicGame.syms.length,9);
  for(let i=0;i<9;i++)for(let count=8;count<=30;count++){
    const band=count>=12?2:count>=10?1:0;
    assert.equal(classicGame.syms[i].pay[band],classicTable[i+3][30-count]/20);
  }
  assert.deepEqual(GATES_OLYMPUS_ORB_VALUES,init.prm.split('~')[1].split(',').map(Number));
  assert.equal(gatesOlympusOrbValue(()=>1-Number.EPSILON),500);
  assert.ok(!GATES_OLYMPUS_ORB_VALUES.includes(1000));
  assert.equal(GATES_OLYMPUS_MAX_WIN_X,5000);assert.equal(classicGame.maxWinX,5000);
  assert.equal(init.wl_i,'tbm~5000;tbm_a~4000');
});

test('Ordinary Gates rules: 15 FS, exact +5, 31+5=36 and 2.50x36=90, losing/no-new orbs do not collect/apply', () => {
  for(const count of [0,1,2,3,4,5,6]){
    const base=controlledClassic(gatesGrid({scatter:count}));
    assert.equal(base.fs,count>=4?15:0);
    const free=controlledClassic(gatesGrid({scatter:count}),{free:true});
    assert.equal(free.retrigger,count>=3?5:0);
    assert.equal(free.scatter.pay,count<4?0:[6,10,200][Math.min(count-4,2)]);
  }
  const ids=[0,1,2,3,5,6,7];
  const grid=Array.from({length:6},(_,c)=>Array.from({length:5},(_,r)=>`s${ids[(c*5+r)%ids.length]}_0`));
  for(let p=0;p<16;p++)grid[Math.floor(p/5)][p%5]=p<8?'s8_0':'s4_0';
  for(let p=26;p<29;p++)grid[Math.floor(p/5)][p%5]='scatter';
  grid[5][4]={symbol:'orb',value:5};
  const win=controlledClassic(grid,{free:true,totalMultiplier:31});
  assert.equal(win.steps.reduce((sum,s)=>sum+s.win,0),2.5);
  assert.equal(win.multiplierAfter,36);assert.equal(win.win,90);assert.equal(win.retrigger,5);
  const next=controlledClassic(gatesGrid({winning:true}),{free:true,totalMultiplier:36});
  assert.equal(next.win,0.5);assert.equal(next.multiplierAfter,36);
  const loss=controlledClassic(gatesGrid({orb:500}),{free:true,totalMultiplier:36});
  assert.equal(loss.win,0);assert.equal(loss.multiplierAfter,36);
  const scatterOrb=controlledClassic(gatesGrid({scatter:4,orb:500}));
  assert.equal(scatterOrb.win,6,'scatter award is not multiplied');
});

test('Ordinary Gates: 1000 complete bought bonuses follow unscaled table, can lose or profit, with no x1000/Super symbol', () => {
  let losses=0,profits=0;
  for(let seed=0;seed<1000;seed++){
    const p=bonus21Options(GATES_CLASSIC,200,true),r=engine21Spin(GATES_CLASSIC,mulberry32(seed),p.stake,p.options);
    assert.equal(r.fs.awarded,15);assert.equal(r.rounds[0].grid.flat().filter(x=>x==='scatter').length,4);
    assert.ok(Math.abs(r.totalWin-r.rounds.reduce((s,x)=>s+x.win,0))<1e-7);
    assert.ok(r.totalWin<=10000);
    if(r.totalWin<200)losses++;if(r.totalWin>200)profits++;
    for(const round of r.rounds)for(const step of round.steps){
      assert.ok(!step.grid.flat().includes('superScatter'));
      for(const orb of step.orbs){assert.equal(step.grid[orb.c][orb.r],'orb');assert.ok(GATES_OLYMPUS_ORB_VALUES.includes(orb.value));}
      for(const w of step.wins){
        const index=Number(w.symbol.match(/^s(\d+)_0$/)[1]),band=w.count>=12?2:w.count>=10?1:0;
        assert.equal(w.uncappedPay??w.pay,classicGame.syms[index].pay[band]*2);
      }
      if(round.mode==='fs')assert.equal(round.retrigger,round.maxWinReached?0:round.scatter.count>=3?5:0);
    }
  }
  assert.ok(losses>0&&profits>0);
});

test('Ordinary Gates native bridge: actual purchase/FS retrigger, losing/paid orbs, natural bonus and paid ante', async () => {
  const p=bonus21Options(GATES_CLASSIC,200,true),r=engine21Spin(GATES_CLASSIC,mulberry32(17),p.stake,p.options);
  const {b,replies}=await run1000Bridge(r,{pur:'0'},GATES_CLASSIC);
  assert.equal(b.requests.find(x=>x.url.includes('/spin')).body.bet,200);
  assert.equal(replies[0].fsmax,'15');assert.equal(replies.at(-1).fs_total,String(r.fs.played));
  const target=r.rounds.find(x=>x.mode==='fs'&&x.scatter.count>=4&&x.scatter.stepIndex>0);assert.ok(target);
  const event=replies.find(x=>x.fs===String(target.fsIndex+1)&&x.psym&&money(x.psym.split('~')[1])===target.scatter.pay);
  assert.ok(event);assert.equal(Number(event.fsmax),target.fsTotalBefore+5);
  for(const reply of replies){
    const raw=r.rounds[reply.fs?Number(reply.fs)-1:r.rounds.length-1];
    const terminal=reply.rs_t!=null||!Object.keys(reply).some(k=>/^l\d+$/.test(k));
    assert.equal(Number(reply.accv),raw.mode==='fs'?(terminal?raw.multiplierAfter:raw.multiplierBefore):0);
    if(reply.apwa){assert.equal(reply.apt,'tumbling_win_mul');assert.equal(Number(reply.apv),raw.appliedMultiplier);}
  }
  for(const seed of [0,2,38,283]){
    const result=engine21Spin(GATES_CLASSIC,mulberry32(seed),2);
    const {replies}=await run1000Bridge(result,{},GATES_CLASSIC);
    if(seed===0){assert.equal(result.totalWin,0);assert.equal(replies[0].na,'s');}
    if(seed===2){assert.equal(result.totalWin,0);assert.ok(replies[0].rmul);}
    if(seed===38)assert.ok(replies.some(x=>money(x.apwa)>0));
    if(seed===283)assert.ok(result.fs);
  }
  const ante=bonus21Options(GATES_CLASSIC,2.5,false,0,true);
  const a=engine21Spin(GATES_CLASSIC,mulberry32(1),ante.stake,ante.options);
  const tested=await run1000Bridge(a,{bl:'1'},GATES_CLASSIC),request=tested.b.requests.find(x=>x.url.includes('/spin'));
  assert.equal(request.body.bet,2.5);assert.equal(request.body.ante,true);
  for(const extra of [{pur:'1'},{pur:'0',bl:'1'}]){
    const bad=bridge(GATES_CLASSIC,[]);await bad.call('doInit');await assert.rejects(bad.call('doSpin',extra));
    assert.equal(bad.requests.filter(x=>x.url.includes('/spin')).length,0);
  }
  const missing=bridge(GATES_CLASSIC,[{win:20,fs:true}]);await missing.call('doInit');
  await assert.rejects(missing.call('doSpin'),/Server rounds required/);
});

test('Ordinary Gates: full/light modes share exact results/RNG, natural and ante return smoke tests', () => {
  const fullRng=mulberry32(78651),lightRng=mulberry32(78651);
  for(let i=0;i<2000;i++){
    const full=engine21Spin(GATES_CLASSIC,fullRng,1),light=engine21Spin(GATES_CLASSIC,lightRng,1,{light:true});
    assert.equal(full.totalWin,light.totalWin);assert.deepEqual(full.fs,light.fs);
  }
  assert.equal(fullRng(),lightRng());
  const rng=mulberry32(45678),arng=mulberry32(45678),ante=bonus21Options(GATES_CLASSIC,1,false,0,true),n=100000;
  let sum=0,asum=0,hits=0,fs=0,afs=0;
  for(let i=0;i<n;i++){
    const a=engine21Spin(GATES_CLASSIC,rng,1,{light:true}),b=engine21Spin(GATES_CLASSIC,arng,ante.stake,{...ante.options,light:true});
    sum+=a.totalWin;asum+=b.totalWin;if(a.totalWin>0)hits++;if(a.fs)fs++;if(b.fs)afs++;
  }
  assert.ok(sum/n>0.65&&sum/n<1.3,`ordinary measured return: ${sum/n}`);
  assert.ok(asum/n>0.65&&asum/n<1.3,`ante measured return per wallet debit: ${asum/n}`);
  assert.ok(hits/n>0.24&&hits/n<0.33);assert.ok(fs/n>0.0025&&fs/n<0.007);
  assert.ok(afs>fs*1.4&&afs<fs*2.6);
});

test('Ordinary Gates: actual native parser supports rmul/tmb and cap termination uses wl_ta', async () => {
  const src=fs.readFileSync(new URL('../games/04-gates-olympus/hub-demo/common/v3/games-html5/games/vs/vs20olympgate/desktop/build.js',import.meta.url),'utf8');
  const sandbox={VSProtocolParser:{},_string:{IsNullOrEmpty:x=>!x},_number:{otoi:Number},
    GameProtocolCommonParser:{ParseIfExist:(s,k)=>s[k]},GameProtocolDictionary:{randomSymbolMultiplier:'rmul',Tumbling:'tmb'},
    VsRandomSymbolMultiplier:function(){this.symbolPositions=[];},VsTumblingData:function(){this.tumblingSymbols=[];}};
  sandbox.VsTumblingData.TumblingSymbol=function(){};vm.createContext(sandbox);
  for(const fn of ['ParseRandomSymbolMultipliers','ParseTumblingData']){
    const body=src.match(new RegExp('VSProtocolParser\\.'+fn+'=function\\(source\\)\\{[\\s\\S]*?return result\\};'));
    assert.ok(body,fn);vm.runInContext(body[0],sandbox);
  }
  const parsed=sandbox.VSProtocolParser.ParseRandomSymbolMultipliers({rmul:'12~29~500;12~3~5'});
  assert.equal(parsed[0].multiplierValue,500);assert.equal(parsed[0].symbolPositions[0],29);
  const t=sandbox.VSProtocolParser.ParseTumblingData({tmb:'3,8~11,8'});
  assert.equal(t.tumblingSymbols[0].position,3);assert.equal(t.tumblingSymbols[0].id,8);
  const capped=gatesOlympusCycle(ctx=>{
    if(!ctx.free)return controlledClassic(gatesGrid({scatter:4}),ctx);
    const grid=Array.from({length:6},()=>Array(5).fill('s0_0'));grid[5][4]={symbol:'orb',value:500};
    return controlledClassic(grid,ctx);
  },2);
  assert.equal(capped.totalWin,10000);assert.equal(capped.fs.played,1);assert.equal(capped.fs.forfeited,14);
  const {replies}=await run1000Bridge(capped,{pur:'0'},GATES_CLASSIC);
  assert.equal(replies.at(-1).wl_ta,'10,000.00');assert.equal(replies.at(-1).fs_total,'1');
  for(const coin of selectableCoins(GATES_CLASSIC)){
    const p=bonus21Options(GATES_CLASSIC,cents(coin*25),false,0,true),r=engine21Spin(GATES_CLASSIC,mulberry32(17),p.stake,p.options);
    const {b}=await run1000Bridge(r,{bl:'1',c:String(coin)},GATES_CLASSIC);
    assert.equal(b.requests.find(x=>x.url.includes('/spin')).body.bet,cents(coin*25));
  }
});

test('Super Scatter ante: all native stakes debit 30 coins but pay from 20, including natural FS and settlement', async () => {
  assert.deepEqual(bonus21Options(GATES,3,false,0,true),{stake:2,options:{ante:true}});
  for(const type of [0,1])assert.throws(()=>bonus21Options(GATES,1000,true,type,true));
  assert.throws(()=>bonus21Options(GATES,3,false,0,'true'));
  for(const coin of selectableCoins(GATES)){
    const cost=cents(coin*30),p=bonus21Options(GATES,cost,false,0,true);
    assert.ok(Math.abs(p.stake-coin*20)<1e-9);
    const r=engine21Spin(GATES,mulberry32(152),p.stake,p.options);
    assert.ok(r.fs,'exercise a natural ante bonus');
    const b=bridge(GATES,[{win:r.totalWin,fs:true,rounds:normRounds(r)}],1000000);
    await b.call('doInit');
    let reply=await b.call('doSpin',{c:String(coin),bl:'1'}),sum=0,frames=0;
    while(true){
      checkGatesReply(reply,coin);
      sum=cents(sum+money(reply.w));assert.equal(money(reply.tw),sum);
      if(!b.state().pending||b.state().pending.waitingCollect)break;
      assert.ok(++frames<1500);
      reply=await b.call('doSpin',{c:String(coin),bl:'1'});
    }
    assert.equal(sum,cents(r.totalWin));
    assert.ok(sum<=50000*p.stake+1e-7);
    await b.call('doCollect');
    const spins=b.requests.filter(x=>x.url.includes('/spin'));
    assert.equal(spins.length,1);assert.equal(spins[0].body.bet,cost);assert.equal(spins[0].body.ante,true);
    assert.equal(b.requests.find(x=>x.url.includes('/settle')).body.win,sum);
    assert.equal(b.state().lastWin,sum);
  }
  const b=bridge(GATES,[]);await b.call('doInit');
  await assert.rejects(b.call('doSpin',{bl:'1',pur:'1'}));
  assert.equal(b.requests.filter(x=>x.url.includes('/spin')).length,0);
});
