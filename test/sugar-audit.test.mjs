import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import{sugarProbe,SUGAR,money}from'../tools/sugar-probe.mjs';
import{engine21Spin,mulberry32}from'../lib/engine21.js';
import{bonus21Options}from'../lib/bonus21.js';
import{sugarRound,sugarCycle,sugarClusters,sugarFsAward,SUGAR_DATA}from'../lib/sugar21.js';
const fixture=JSON.parse(fs.readFileSync(new URL(`../games/${SUGAR}/offline/mock-data.json`,import.meta.url)));
const cash=n=>Math.round(n*100)/100;
const quiet=()=>Array.from({length:49},(_,p)=>3+(p%7+Math.floor(p/7))%7);
function ruleRound({memory,free=false,scatter=0,budget=50000,cluster=true}={}){
 const g=quiet();if(cluster)for(let p=0;p<5;p++)g[p]=9;
 for(let n=0;n<scatter;n++)g[48-n]=1;
 let i=0;
 return sugarRound(mulberry32(123),2,{free,memory,remainingWin:budget},{initialGrid:g,draw:c=>3+(c+ ++i)%6});
}
test('Sugar has exact seven native count-indexed paytables and x25000 cap',()=>{
 const rows=fixture.init.paytable.split(';').map(r=>r.split(',').map(Number));
 for(let id=3;id<=9;id++)for(let n=1;n<=49;n++)assert.equal(SUGAR_DATA.pays[id][n],rows[id][49-n]/20);
 assert.equal(SUGAR_DATA.pays[3][5],1);assert.equal(SUGAR_DATA.pays[3][15],150);assert.equal(SUGAR_DATA.pays[9][5],.2);
 assert.match(fixture.init.wl_i,/tbm~25000/);
});
test('Sugar pays adjacent orthogonal clusters, not anywhere, diagonals or row wrapping',()=>{
 const g=quiet();for(const p of [0,8,16,24,32])g[p]=9;assert.equal(sugarClusters(g).length,0);
 const h=quiet();for(const p of [5,6,7,8,9])h[p]=9;assert.equal(sugarClusters(h).length,0);
 const j=quiet();for(const p of [0,1,2,3,4,46,47,48,41,34])j[p]=9;
 const clusters=sugarClusters(j).filter(c=>c.symbol===9);assert.equal(clusters.length,2);assert.ok(clusters.every(c=>c.cells.length===5));
});
test('Sugar spots: mark first, x2 second, double to x1024; use sum BEFORE explosion',()=>{
 const first=ruleRound();assert.equal(first.steps[0].wins[0].multiplier,1);
 assert.deepEqual(first.steps[1].spots.marked.slice(0,5),[0,1,2,3,4]);
 const memory=Array(49).fill(0);for(let p=0;p<5;p++)memory[p]=1;
 const second=ruleRound({memory});assert.equal(second.steps[0].wins[0].multiplier,1);assert.deepEqual(second.steps[1].spots.values.slice(0,5),[2,2,2,2,2]);
 memory[0]=2;memory[1]=3;
 const mixed=ruleRound({memory});assert.equal(mixed.steps[0].wins[0].multiplier,6);assert.equal(mixed.steps[0].wins[0].pay,2.4);
 memory.fill(11);const capped=ruleRound({memory});assert.equal(capped.steps[0].wins[0].multiplier,5120);assert.ok(capped.memory.every(x=>x<=11));
 assert.equal(capped.steps[1].spots.values[0],1024);
});
test('Sugar native recorded awards agree with cluster pays and sum of participating spots',()=>{
 let checked=0;
 for(const scene of ['single','double','single2','double2','bonus','super'])for(const r of fixture[scene]){
  if(!r.s)continue;const grid=r.s.split(',').map(Number),positions=(r.slm_mp||'').split(',').filter(Boolean).map(Number),values=(r.slm_mv||'').split(',').map(Number);
  for(const [key,line]of Object.entries(r))if(/^l\d+$/.test(key)){
   const [index,paid,...cells]=line.split('~'),pp=cells.map(Number),symbol=grid[pp[0]],cluster=sugarClusters(grid).find(g=>g.symbol===symbol&&pp.every(p=>g.cells.includes(p)));
   assert.ok(cluster,`${scene} ${key}`);assert.equal(cluster.cells.length,pp.length);
   const multiplier=Math.max(1,pp.reduce((s,p)=>s+(positions.includes(p)?values[positions.indexOf(p)]:0),0));
   assert.equal(money(paid),cash(SUGAR_DATA.pays[symbol][pp.length]*Number(r.c)*20*multiplier));checked++;
  }
 }
 assert.ok(checked>30);
});
test('Sugar scatter 3/4/5/6/7+ gives 10/12/15/20/30 FS and identical FS retriggers, no scatter cash',()=>{
 for(let n=0;n<=8;n++){
  const expected=n<3?0:[10,12,15,20,30][Math.min(n-3,4)];assert.equal(sugarFsAward(n),expected);
  const base=ruleRound({cluster:false,scatter:n});assert.equal(base.fs,expected);assert.equal(base.scatter.pay,0);
  const free=ruleRound({cluster:false,scatter:n,free:true});assert.equal(free.retrigger,expected);
 }
});
test('Sugar cycle resets base spots, carries FS memory, super starts with all x2; no 40FS cut',()=>{
 for(const purchaseType of [0,1]){
  let i=0;
  const r=sugarCycle(ctx=>{
   if(!ctx.free)return{win:0,fs:10,memory:Array(49).fill(11)};
   assert.equal(ctx.memory[1],purchaseType?2:0);assert.equal(ctx.memory[0],i?3:purchaseType?2:0);i++;
   const memory=ctx.memory.slice();memory[0]=3;
   return{win:1,fs:0,retrigger:i<=4?10:0,memory};
  },2,{forceFs:true,purchaseType});
  assert.equal(r.fs.played,50);assert.equal(r.totalWin,50);
 }
 const r=ruleRound({memory:Array(49).fill(11),budget:100});assert.equal(r.win,100);assert.equal(r.maxWinReached,true);assert.equal(r.retrigger,0);assert.equal(r.steps.at(-1).wins.length,0);
});
test('Sugar purchase debit is separate from game stake; every native coin and invalid inputs',()=>{
 for(const c of fixture.init.sc.split(',').map(Number))for(const [factor,buy,type]of [[20,false,0],[2000,true,0],[10000,true,1]]){
  const p=bonus21Options(SUGAR,c*factor,buy,type);assert.ok(Math.abs(p.stake-c*20)<1e-8);if(buy)assert.equal(p.options.purchaseType,type);
 }
 for(const args of [[200,true,2],[200,true,'0'],[2,false,0,true],[2,false,0,'false'],[.21,false],[241,false]])assert.throws(()=>bonus21Options(SUGAR,...args));
});
test('Sugar light/full cycles preserve payout, FS and RNG advancement',()=>{
 for(const opts of [{},{forceFs:true,purchaseType:0},{forceFs:true,purchaseType:1}]){
  const a=mulberry32(123456),b=mulberry32(123456);
  for(let i=0;i<150;i++){
   const r=engine21Spin(SUGAR,a,2,opts),l=engine21Spin(SUGAR,b,2,{...opts,light:true});
   for(const k of ['totalWin','baseWin','featureWin','fs','maxWinReached'])assert.deepEqual(r[k],l[k]);
   assert.ok(r.totalWin<=50000);assert.equal(r.totalWin,cash(r.rounds.reduce((s,r)=>s+r.win,0)));
   for(const rd of r.rounds)assert.equal(rd.win,cash(rd.steps.reduce((s,st)=>s+st.win,0)));
  }assert.equal(a(),b());
 }
});
test('Actual Sugar bridge sends purchase variant; serializes every grid/cluster/spot without scaling',async()=>{
 for(const extra of [{},{pur:'0'},{pur:'1'}]){
  const p=sugarProbe({seed:42});await p.call('doInit');const replies=await p.cycle(extra),result=p.results[0],steps=result.rounds.flatMap(r=>r.steps),request=p.requests.find(r=>r.url.includes('/spin')).body;
  assert.equal(request.bet,extra.pur==='1'?1000:extra.pur==='0'?200:2);assert.equal(request.purchaseType,Number(extra.pur||0));assert.equal(request.ante,false);
  assert.equal(cash(replies.reduce((s,r)=>s+money(r.w||0),0)),result.win);
  assert.equal(p.state().balance,p.balance());assert.equal(p.state().pending,null);assert.equal(p.requests.filter(r=>r.url.includes('/spin')).length,1);
  for(const [i,st]of steps.entries()){
   const wire=st.grid[0].flatMap((_,r)=>st.grid.map(c=>c[r])).join(',');assert.equal(replies[i].s,wire);
   assert.equal(replies[i].slm_mp,st.spots.positions.length?st.spots.positions.join(','):undefined);
   assert.equal(replies[i].slm_mv,st.spots.values.length?st.spots.values.join(','):undefined);
   for(const [n,w]of st.wins.entries())assert.equal(replies[i]['l'+n],`${n}~${Number(w.pay).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}~${w.cells.map(([c,r])=>r*7+c).join('~')}`);
   for(const key of ['rmul','accv','accm','tmb_res'])assert.equal(replies[i][key],undefined);
  }
 }
});
test('Actual Sugar bridge legacy init.sc denominations: normal / buy100 / buy500 completes',async()=>{
 for(const c of fixture.init.sc.split(',').map(Number))for(const extra of [{},{pur:'0'},{pur:'1'}]){
  const p=sugarProbe({seed:1});await p.call('doInit');await p.cycle({c:String(c),...extra});assert.equal(p.state().pending,null);
 }
});
test('Sugar bridge fails closed on transport/missing rounds and preserves pending on failed collect',async()=>{
 const p=sugarProbe();await p.call('doInit');p.failSpin(true);await assert.rejects(()=>p.call('doSpin'),/server spin failed/);assert.equal(p.state().balance,1000000);
 const b=sugarProbe({outcomes:[{win:10,rounds:null}]});await b.call('doInit');await assert.rejects(()=>b.call('doSpin'),/rounds required/);
 const c=sugarProbe();await c.call('doInit');await c.call('doSpin',{pur:'1'});while(!c.state().pending.waitingCollect)await c.call('doSpin');
 c.failSettle(true);await assert.rejects(()=>c.call('doCollect'),/collect failed/);assert.ok(c.state().pending);
 c.failSettle(false);await c.call('doCollect');assert.equal(c.state().pending,null);await assert.rejects(()=>c.call('doCollect'),/Unexpected/);
});
test('Sugar bridge rejects stake changes/unsupported ante and allows next paid spin after collect',async()=>{
 const p=sugarProbe();await p.call('doInit');
 for(const extra of [{bl:'1'},{c:'.015'},{pur:'2'},{buy:'1'}])await assert.rejects(()=>p.call('doSpin',extra));
 assert.equal(p.requests.filter(r=>r.url.includes('/spin')).length,0);
 await p.call('doSpin',{pur:'1'});await assert.rejects(()=>p.call('doSpin',{c:'.2'}),/Stake changed/);await assert.rejects(()=>p.call('doInit'),/Complete/);
 while(!p.state().pending.waitingCollect)await p.call('doSpin');await p.call('doCollect');await p.cycle();assert.equal(p.state().spins,2);
});
test('Sugar independent full-step invariants: pays, fixed spots and column gravity',()=>{
 for(const options of [{},{forceFs:true,purchaseType:0},{forceFs:true,purchaseType:1}]){
  const rng=mulberry32(20261129);
  for(let n=0;n<150;n++){
   const a=engine21Spin(SUGAR,rng,2,{...options,balance:0,targetRtp:1});
   let memory=Array(49).fill(0);
   for(const rd of a.rounds){
    if(rd.mode==='fs'&&rd.fsIndex===1)memory=Array(49).fill(options.purchaseType===1?2:0);
    for(let si=0;si<rd.steps.length;si++){
     const st=rd.steps[si],flat=st.grid[0].flatMap((_,r)=>st.grid.map(col=>Number(col[r]))),isCapTerminal=rd.maxWinReached&&si===rd.steps.length-1;
     const expectedSpots={marked:[],positions:[],values:[]};
     for(let p=0;p<49;p++)if(memory[p]===1)expectedSpots.marked.push(p);else if(memory[p]>=2){expectedSpots.positions.push(p);expectedSpots.values.push(2**(memory[p]-1));}
     assert.deepEqual(st.spots,expectedSpots);
     if(isCapTerminal)continue;
     const clusters=sugarClusters(flat);assert.equal(st.wins.length,clusters.length);
     for(const w of st.wins){
      const cells=w.cells.map(([c,r])=>r*7+c),multiplier=Math.max(1,cells.reduce((sum,p)=>sum+(memory[p]>=2?2**(memory[p]-1):0),0));
      assert.equal(w.multiplier,multiplier);assert.equal(w.basePay,cash(SUGAR_DATA.pays[w.symbol][w.count]*2));
      assert.equal(w.uncappedPay??w.pay,cash(w.basePay*multiplier));
     }
     const removed=new Set(st.wins.flatMap(w=>w.cells.map(([c,r])=>r*7+c)));
     for(const p of removed)memory[p]=Math.min(11,memory[p]+1);
     const next=rd.steps[si+1];
     if(next&&!rd.maxWinReached)for(let c=0;c<7;c++){
      const keep=st.grid[c].filter((_,r)=>!removed.has(r*7+c));assert.deepEqual(next.grid[c].slice(7-keep.length),keep);
     }
    }
   }
  }
 }
});
test('Sugar account/admin targets cannot change fixed draws and awards',()=>{
 for(const options of [{},{forceFs:true,purchaseType:0},{forceFs:true,purchaseType:1}]){
  const a=mulberry32(424242),b=mulberry32(424242);
  for(let n=0;n<30;n++)assert.deepEqual(engine21Spin(SUGAR,a,2,{...options,balance:0,targetRtp:1}),engine21Spin(SUGAR,b,2,{...options,balance:1e9,targetRtp:200}));
 }
});
test('Sugar zero-award FS still plays and collects; final native markers cover all FS',async()=>{
 const rounds=Array.from({length:11},(_,i)=>{
  const flat=quiet();if(i===0)for(let p=0;p<3;p++)flat[p]=1;
  const grid=Array.from({length:7},(_,c)=>Array.from({length:7},(_,r)=>String(flat[r*7+c])));
  const spots=i===0?{marked:[],positions:[],values:[]}:{marked:[],positions:Array.from({length:49},(_,p)=>p),values:Array(49).fill(2)};
  return{mode:i?'fs':'base',fsIndex:i,fsTotal:10,fsTotalBefore:10,win:0,steps:[{grid,spots,wins:[],win:0}]};
 });
 const p=sugarProbe({outcomes:[{totalWin:0,fs:{awarded:10,played:10,win:0},rounds}]});await p.call('doInit');const replies=await p.cycle({pur:'1'});
 assert.equal(replies.length,12);assert.ok(replies.slice(0,-1).every(r=>money(r.w)===0));assert.equal(replies.at(-2).fs_total,'10');assert.equal(replies.at(-2).fsend_total,'1');
 assert.equal(p.state().balance,999000);assert.equal(p.state().lastWin,0);
});
