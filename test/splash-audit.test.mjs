import test from'node:test';
import assert from'node:assert/strict';
import fs from'node:fs';
import vm from'node:vm';
import{splashSpin,splashRound,splashBase,splashCycle,splashLines,splashFlat,splashFsAward,SPLASH_DATA,splashCash as cash}from'../lib/splash21.js';
import{engine21Spin,mulberry32}from'../lib/engine21.js';
import{bonus21Options}from'../lib/bonus21.js';
import{splashProbe,SPLASH,money}from'../tools/splash-probe.mjs';
import {SAMPLE,splashReferenceBonus}from '../tools/splash-reference-replay.mjs';
import{SPLASH_FREQUENCIES as F}from '../lib/splash-frequencies21.js';
import {splashScenario}from '../tools/splash-scenarios.mjs';
const refs=[...JSON.parse(fs.readFileSync(new URL('../reports/splash-fix-2026-11-29/reference-frames.json',import.meta.url))),...SAMPLE];
const quiet=()=>[8,9,10,11,12,9,10,11,12,8,10,11,12,8,9];
const nativeGrid=s=>Array.from({length:5},(_,c)=>Array.from({length:3},(_,r)=>String(s[r*5+c])));
const flatGrid=(cells,symbol=2)=>{const g=quiet();for(const p of cells)g[p]=symbol;return g;};

test('Splash reference corpus: exact lines and fish money match original server without rescaling',()=>{
 let lines=0,collects=0,features=0;
 for(const e of refs){
  const r=e.response;if(!r.s||!r.c)continue;const flat=r.s.split(',').map(Number),bet=Number(r.c)*Number(r.l),wins=splashLines(flat,bet);
  const captured=Object.entries(r).filter(([k])=>/^l\d+$/.test(k)).map(([,v])=>{const [line,pay,...cells]=v.split('~');return{line:Number(line),pay:money(pay),cells:cells.map(Number)};});
  assert.equal(wins.length,captured.length,`${e.source} #${e.sequence} number of lines`);
  for(const c of captured){const w=wins.find(w=>w.line===c.line);assert.ok(w);assert.equal(w.pay,c.pay);assert.deepEqual(w.cells.map(([c,r])=>r*5+c),c.cells);lines++;}
  if(r.mo_tw){const mo=r.mo.split(',').map(Number),collectors=flat.filter(s=>s===2).length;
   assert.equal(Number(r.mo_c),1);assert.ok(collectors>0);assert.equal(Number(r.mo_tv),mo.reduce((a,b)=>a+b,0));
   assert.equal(cash(Number(r.mo_tv)*Number(r.c)*Number(r.mo_m||1)),money(r.mo_tw));collects++;
  }
  if(r.stf){
   const before=r.is.split(',').map(Number);for(const part of r.stf.split(':')[1].split(';')){const [old,symbol,p]=part.split('~').map(Number);assert.equal(before[p],old);assert.equal(flat[p],symbol);}features++;
  }
  assert.equal(cash(wins.reduce((n,w)=>n+w.pay,0)+money(r.mo_tw||0)),money(r.w||0),`${e.source} #${e.sequence} win sum`);
 }
 assert.ok(lines>15&&collects>15&&features===4);
});
test('Splash purchase is x100 not math stake; native coins; no unknown purchase or ante',()=>{
 for(const coin of SPLASH_DATA.coins){
  for(const buy of[false,true]){const p=bonus21Options(SPLASH,coin*(buy?1000:10),buy,0);assert.ok(Math.abs(p.stake-coin*10)<1e-8);}
 }
 for(const args of[[100,true,1],[100,true,'0'],[1,false,0,true],[1,false,0,'false'],[.11,false]])assert.throws(()=>bonus21Options(SPLASH,...args));
});
test('Splash scatter awards 3/4/5 => 10/15/20, purchased triggers evaluate the real grid',()=>{
 for(const [n,fs]of[[0,0],[2,0],[3,10],[4,15],[5,20]])assert.equal(splashFsAward(n),fs);
 for(let seed=0;seed<200;seed++){
  const r=splashSpin(mulberry32(seed),2,{forceFs:true}),base=r.rounds[0],count=base.grid.flat().filter(s=>s==='1').length;
  assert.ok(count>=3&&count<=5);assert.equal(base.fs,splashFsAward(count));assert.equal(r.fs.awarded,base.fs+(base.splash.modifiers.fs?2:0));
 }
});
test('Splash bazooka reference replay preserves fisherman and exactly reproduces line+fish x2',()=>{
 const ref=refs.find(e=>e.response.stf?.startsWith('post_bazooka:')).response;
 const r=splashRound(mulberry32(123),160,{free:true,activeLevel:1,remainingWin:800000},{initialGrid:ref.is.split(',').map(Number),feature:'post_bazooka',featureGrid:ref.s.split(',').map(Number),money:ref.mo.split(',').map(Number)});
 assert.equal(r.splash.transform.changes.length,14);assert.equal(splashFlat(r.grid)[10],2);assert.equal(r.splash.fishPay,8640);assert.equal(r.win,8800);assert.equal(r.splash.collectorCount,1);
});
test('Splash dynamite preserves collectors and adds only fish; hook replaces one column and supplies collector at any row',()=>{
 const initial=flatGrid([3]),r=splashRound(mulberry32(99),2,{free:true,remainingWin:10000},{initialGrid:initial,feature:'post_dynamite'});
 assert.equal(splashFlat(r.grid)[3],2);assert.ok(r.splash.transform.changes.every(c=>c.to===7&&c.from!==2));assert.ok(r.splash.fishPay>0);
 const fish=flatGrid([7],7),h=splashRound(mulberry32(1),2,{free:true,remainingWin:10000},{initialGrid:fish,feature:'post_hook'}),after=splashFlat(h.grid);
 assert.equal(h.splash.collectorCount,1);const pos=after.indexOf(2),c=pos%5;assert.ok(h.splash.transform.changes.every(ch=>ch.position%5===c));for(let p=0;p<15;p++)if(p%5!==c)assert.equal(after[p],fish[p]);
});
test('Splash two-scatter down-respins retain/scatter-shift columns and finish at bottom with no forced trigger',()=>{
 const g=flatGrid([1,2],1),r=splashBase(mulberry32(1),2,{remainingWin:10000},{initialGrid:g,feature:'down',downGrids:[quiet(),quiet()]});
 assert.equal(r.steps.length,3);assert.equal(r.fs,0);
 for(const [i,st]of r.steps.entries())assert.deepEqual(st.scatter.cells,[[1,i],[2,i]]);
 assert.deepEqual(r.steps[0].splash.down.map(x=>x.position),[11,12]);assert.equal(r.win,cash(r.steps.reduce((n,s)=>n+s.win,0)));
 const b=splashBase(mulberry32(1),2,{remainingWin:10000},{initialGrid:flatGrid([11,12],1),feature:'down'});assert.equal(b.steps.length,1);
 const triggerGrid=quiet();triggerGrid[4]=1;
 const triggered=splashBase(mulberry32(1),2,{remainingWin:10000},{initialGrid:g,feature:'down',downGrids:[triggerGrid]});assert.equal(triggered.fs,10);assert.equal(triggered.steps.length,2);
});
function fakeRound(collectors,ctx){return{win:ctx.activeLevel+1,wins:[],splash:{collectorCount:collectors},scatter:{count:0,cells:[],pay:0}};}
test('Splash fourth fisherman awards extra batch, but that spin still uses old multiplier',()=>{
 let i=0;const r=splashCycle({win:0,fs:10,splash:{}},{},ctx=>{i++;return fakeRound([1,7,8,10].includes(i)?1:0,ctx);},2);
 assert.equal(r.fs.played,20);assert.equal(r.rounds[10].splash.activeLevel,0);assert.equal(r.rounds[10].retrigger,10);assert.equal(r.rounds[11].splash.activeLevel,1);assert.equal(r.rounds[10].fsTotal,20);
});
test('Splash multiple thresholds queue sequential x1/x2/x3/x10 batches, +2 and start-level modifiers',()=>{
 let i=0;const r=splashCycle({win:0,fs:20,splash:{}},{fs:true},ctx=>fakeRound(++i===1?12:0,ctx),2);
 assert.equal(r.fs.awarded,22);assert.equal(r.fs.played,58);assert.equal(r.rounds[1].retrigger,0);assert.equal(r.rounds[22].retrigger,12);assert.equal(r.rounds[34].retrigger,12);assert.equal(r.rounds[46].retrigger,12);
 assert.equal(r.rounds[22].splash.activeLevel,0);assert.equal(r.rounds[23].splash.activeLevel,1);assert.equal(r.rounds[35].splash.activeLevel,2);assert.equal(r.rounds[47].splash.activeLevel,3);
 const started=splashCycle({win:0,fs:10,splash:{}},{l2:true},ctx=>fakeRound(0,ctx),2);assert.equal(started.rounds[1].splash.cp,4);assert.equal(started.rounds[1].splash.activeLevel,1);
});
test('Splash collector counts even without fish and cap is shared across lines, fish, base, all FS',()=>{
 const r=splashRound(mulberry32(5),2,{free:true,remainingWin:1},{initialGrid:flatGrid([0]),feature:'none'});assert.equal(r.splash.collectorCount,1);assert.equal(r.splash.fishPay,0);
 const money=Array(15).fill(5000),f=Array(15).fill(7);f[0]=2;money[0]=0;
 const capped=splashRound(mulberry32(1),2,{free:true,activeLevel:3,remainingWin:123},{initialGrid:f,money,feature:'none'});assert.equal(capped.win,123);assert.ok(capped.splash.nominalFish>123);assert.equal(capped.maxWinReached,true);
 const cycle=splashCycle({win:9990,fs:10,splash:{}},{},ctx=>({...fakeRound(1,ctx),win:ctx.remainingWin,maxWinReached:true}),2);assert.equal(cycle.totalWin,10000);assert.equal(cycle.fs.played,1);assert.equal(cycle.fs.forfeited,9);
});
test('Splash light/full preserve RNG and all totals; account state cannot tune outcomes',()=>{
 for(const forceFs of[false,true]){
  const a=mulberry32(20261130),b=mulberry32(20261130),c=mulberry32(20261130);
  for(let i=0;i<200;i++){
   const full=engine21Spin(SPLASH,a,2,{forceFs,balance:0,targetRtp:1}),light=engine21Spin(SPLASH,b,2,{forceFs,light:true}),other=engine21Spin(SPLASH,c,2,{forceFs,balance:999999,targetRtp:200});
   assert.deepEqual(full,other);for(const k of['totalWin','baseWin','featureWin','fs','maxWinReached'])assert.deepEqual(full[k],light[k]);
   assert.equal(full.totalWin,cash(full.rounds.reduce((s,r)=>s+r.win,0)));assert.ok(full.totalWin<=10000);
  }const next=a();assert.equal(next,b());assert.equal(next,c());
 }
});
test('Splash actual bridge serializes native steps, features, money and both phases with one debit',async()=>{
 for(const extra of[{}, {pur:'0'}]){
  const p=splashProbe({seed:26});await p.call('doInit');const rs=await p.cycle(extra),o=p.results[0],steps=o.rounds.flatMap(rd=>rd.mode==='base'?rd.steps:[rd]);
  const rendered=rs.filter(r=>r.s);assert.equal(rendered.length,steps.length);
  for(let i=0;i<steps.length;i++){
   const r=rendered[i],st=steps[i];assert.equal(r.s,splashFlat(st.grid).join(','));assert.equal(money(r.w),st.win);assert.equal(r.mo,st.splash.mo.some(x=>x)?st.splash.mo.join(','):undefined);
   if(st.splash.transform)assert.equal(r.stf,st.splash.transform.type+':'+st.splash.transform.changes.map(c=>`${c.from}~${c.to}~${c.position}`).join(';'));
  }
  assert.equal(cash(rs.reduce((s,r)=>s+money(r.w||0),0)),o.win);assert.equal(p.state().balance,p.balance());assert.equal(p.state().pending,null);assert.equal(p.requests.filter(r=>r.url.includes('/spin')).length,1);
 }
});
test('Splash all native denominations finish normal and buy100; invalid inputs do not debit',async()=>{
 for(const coin of SPLASH_DATA.coins)for(const buy of[false,true]){
  const p=splashProbe({seed:1});await p.call('doInit');await p.cycle({c:String(coin),...(buy?{pur:'0'}:{})});assert.equal(p.state().pending,null);
 }
 const p=splashProbe();await p.call('doInit');for(const extra of[{c:'.011'},{pur:'1'},{bl:'1'},{buy:'1'}])await assert.rejects(()=>p.call('doSpin',extra));assert.equal(p.requests.filter(r=>r.url.includes('/spin')).length,0);
});
test('Splash bridge fail closed and retry collect without advancing or double-crediting',async()=>{
 const p=splashProbe();await p.call('doInit');p.failSpin(true);await assert.rejects(()=>p.call('doSpin'),/server spin failed/);assert.equal(p.state().balance,1000000);p.failSpin(false);await p.call('doSpin',{pur:'0'});
 await assert.rejects(()=>p.call('doInit'),/Complete/);await assert.rejects(()=>p.call('doSpin'),/expected doBonus/);await assert.rejects(()=>p.call('doBonus',{ind:'1'}),/choice/);
 while(!p.state().pending.waitingCollect)await p.call(p.state().pending.nextAction,{ind:'0'});
 const before=p.state().balance;p.failSettle(true);await assert.rejects(()=>p.call('doCollect'),/retry collect/);assert.equal(p.state().balance,before);assert.ok(p.state().pending);p.failSettle(false);await p.call('doCollect');assert.equal(p.state().pending,null);assert.equal(p.balance(),p.state().balance);await p.cycle();assert.equal(p.state().spins,2);
 const b=splashProbe({outcomes:[{win:10,rounds:null}]});await b.call('doInit');await assert.rejects(()=>b.call('doSpin'),/rounds required/);
});

test('Splash bridge serializes all three FS transformations, banked vs active levels, and native cap',async()=>{
 for(const scenario of ['features','cap']){
  const outcome=splashScenario(scenario,1),p=splashProbe({outcomes:[outcome]});
  await p.call('doInit');const replies=await p.cycle({pur:'0'});
  assert.equal(p.state().balance,p.balance());
  if(scenario==='features')assert.deepEqual(replies.filter(r=>r.stf).map(r=>r.stf.split(':')[0]),['post_dynamite','post_bazooka','post_hook']);
  else{assert.equal(outcome.totalWin,5000);const cap=replies.find(r=>r.wl_ta);assert.ok(cap);assert.equal(money(cap.wl_ta),5000);assert.equal(cap.fs_total,'1');assert.equal(cap.fswin_total,'5,000.00');assert.equal(cap.na,'c');}
 }
});

test('Splash native modifier naming: mm adds fishermen, mf adds fish; corpus reelsets agree',()=>{
 const count=(set,s)=>SPLASH_DATA.reelSets[set].flat().filter(x=>x===s).length;
 assert.ok(count(12,2)>count(11,2));assert.equal(count(12,7),count(11,7));
 assert.ok(count(13,7)>count(11,7));assert.equal(count(13,2),count(11,2));
 for(const [mods,set]of[[{},11],[{mm:true},12],[{mf:true},13],[{mm:true,mf:true},14]]){
  assert.equal(splashRound(mulberry32(1),1,{free:true,modifiers:mods}).splash.reelSet,set);
 }
 let trail;
 for(const e of refs){const r=e.response;if(r.trail)trail=Object.fromEntries(r.trail.split(';').map(v=>v.split('~')));
  if(r.s&&(r.fs||r.fs_total)&&trail)assert.equal(Number(r.reel_set),11+(Number(trail.mm)||0)+2*(Number(trail.mf)||0));
 }
});


test('Splash ordered bonus replay: cp5 on FS7 waits until FS10; hook and two-fisherman fields match original',async()=>{
 const outcome=splashReferenceBonus();assert.deepEqual(splashScenario('reference',160),outcome);assert.equal(outcome.totalWin,18112);assert.equal(outcome.fs.played,20);
 const early=outcome.rounds[7];assert.equal(early.splash.cp,5);assert.equal(early.splash.level,0);assert.equal(early.retrigger,0);assert.equal(early.fsTotal,10);
 assert.equal(outcome.rounds[10].retrigger,10);assert.equal(outcome.rounds[10].splash.collectorCount,0);assert.equal(outcome.rounds[10].splash.level,1);assert.equal(outcome.rounds[10].splash.activeLevel,0);
 const p=splashProbe({outcomes:[splashReferenceBonus(10)]});await p.call('doInit');const replies=await p.cycle({c:'1'});
 const rendered=replies.filter(r=>r.s),original=SAMPLE.filter(e=>e.action==='doSpin'&&e.sequence>=680&&e.sequence<=701);
 assert.equal(rendered.length,original.length);
 for(let i=0;i<original.length;i++){
  const expected=original[i].response,actual=rendered[i];
  for(const key of ['s','is','stf','mo','mo_t','mo_c','mo_m','mo_tv','mo_wpos','accm','accv','fs','fsmax','fs_total'])assert.equal(actual[key],expected[key],`seq ${original[i].sequence} ${key}`);
  for(const key of ['w','tw','mo_tw','fswin','fswin_total'])assert.equal(money(actual[key]||0),cash(money(expected[key]||0)/16));
  if(i>0&&i!==10)assert.equal(actual.fsmore,undefined,'do not announce a banked threshold before batch end');
 }
 assert.equal(rendered[10].fsmore,'10'); // original sanitizer dropped the source value
 const hook=outcome.rounds[6];assert.equal(splashFlat(hook.grid)[1],2);assert.equal(hook.splash.fishPay,5920);
 assert.equal(rendered[7].mo_c,'1');assert.equal(rendered[7].mo_m,'2');assert.equal(money(rendered[7].mo_tw),80);
});

test('Splash full payout cap supports observed 50000 coin fish without turning ordinary fish into instant wins',()=>{
 assert.ok(F.fishValues.includes(50000));assert.ok(F.fishWeights.at(-1)>0&&F.collectFishWeights.at(-1)>0);
 const flat=quiet();flat[0]=7;const mo=Array(15).fill(0);mo[0]=50000;
 const base=splashRound(mulberry32(1),160,{}, {initialGrid:flat,feature:'none',money:mo});assert.equal(base.splash.fishPay,0);
 flat[1]=2;const free=splashRound(mulberry32(1),160,{free:true}, {initialGrid:flat,feature:'none',money:mo});assert.equal(free.win,800000);assert.equal(free.maxWinReached,true);
});

test('Splash empirical set/scatter/value estimates are frozen and reproducible, not account/RTP fitted',()=>{
 assert.ok(F.baseSetWeights[10]>5*F.baseSetWeights[0]);assert.ok(F.baseDownChance>.9);
 assert.deepEqual(F.baseScatterProbabilities[10],[0,0,0,0,0]);
 assert.ok(F.fishWeights[1]>F.fishWeights[0]);
 assert.equal(F.fishWeights.slice(0,7).reduce((a,b)=>a+b,0),2901);
 assert.ok(Object.isFrozen(F)&&Object.isFrozen(F.baseRegularWeights[0]));
 const rng=mulberry32(302331);let n10=0,n20=0,n50=0;
 for(let i=0;i<10000;i++){const r=splashRound(rng,1,{}, {feature:'none'});n10+=r.splash.reelSet===10;n20+=r.splash.mo.filter(v=>v===20).length;n50+=r.splash.mo.filter(v=>v===50).length;}
 assert.ok(n10>3300&&n10<4000);assert.ok(n50>n20);
});


test('Splash banked progress beyond twelve cannot index outside the native trail',async()=>{
 const rng=mulberry32(293),g=flatGrid([0,6,12],1),base=splashBase(rng,1,{}, {initialGrid:g,feature:'none'});
 const outcome=splashCycle(base,{},ctx=>splashRound(rng,1,ctx,{initialGrid:flatGrid([0,6,12]),feature:'none'}),1);
 assert.ok(outcome.rounds.some(r=>r.splash.cp>12));
 const p=splashProbe({outcomes:[outcome]});await p.call('doInit');const rs=await p.cycle();
 const native=fs.readFileSync(new URL('../games/06-big-bass-splash/hub-demo/common/v3/games-html5/games/vs/vs10txbigbass/desktop/build.js',import.meta.url),'utf8');
 const source=native.match(/FsFeature_BBS\.prototype\.ShootParticle=(function\(param\)\{[\s\S]*?\});/)[1];
 const shot=vm.runInNewContext('('+source+')',{XT:{GetObject:()=>[]},Vars:{}});
 const receiver={trailIcons:Array.from({length:12},()=>({activeSelf:true}))};
 for(const r of rs.filter(r=>r.accv)){
  const [cp,,,sc]=r.accv.split('~').map(Number);assert.ok(cp<=12);assert.equal(sc,3);
  for(let i=0;i<sc;i++)shot.call(receiver,[0,cp-sc+i]);
 }
 assert.throws(()=>shot.call(receiver,[0,12]),/activeSelf/,'negative control: original native method throws beyond twelve icons');
 assert.equal(p.state().lastWin,outcome.totalWin);assert.equal(p.state().balance,p.balance());
});
