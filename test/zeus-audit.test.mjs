import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { probeZeus, FACTORS, GAME } from '../tools/audit-zeus-hades.mjs';
import { engine21Spin, mulberry32 } from '../lib/engine21.js';
import { bonus21Options } from '../lib/bonus21.js';
import { normRounds } from '../lib/protocol21.js';
import { zeusLines, zeusRound, zeusHadesSpin, ZEUS_NATIVE, ZEUS_MULTIPLIERS } from '../lib/zeus-hades21.js';
const data=JSON.parse(fs.readFileSync(new URL(`../games/${GAME}/offline/mock-data.json`,import.meta.url)));
const empty=()=>Array.from({length:5},(_,c)=>Array(5).fill(8+c));
const cents=x=>Math.round(x*100)/100;

test('Zeus native extraction: all fifteen lines, paytable and nineteen reel sets match the bundled client', () => {
  const src=fs.readFileSync(new URL('../games/12-zeus-vs-hades/hub-demo/common/v3/games-html5/games/vs/vs15godsofwar/desktop/game/game000.json',import.meta.url),'utf8');
  const section=src.slice(src.indexOf('"componentType":"VS_LinesDefinitions"'));
  const lines=Array.from(section.slice(0,section.indexOf('"symbolSquares"')).matchAll(/"symbolIndices"\s*:\s*\[([^\]]+)\]/g),m=>m[1].match(/\d+/g).map(Number));
  assert.deepEqual(ZEUS_NATIVE.lines,lines);assert.equal(lines.length,15);
  assert.deepEqual(ZEUS_NATIVE.paytable,data.init.paytable.split(';').map(x=>x.split(',').map(Number)));
  for(let i=0;i<19;i++)assert.deepEqual(ZEUS_NATIVE.reels[i],data.init['reel_set'+i].split('~').map(r=>r.split(',').map(Number)));
  const purchases=vm.runInNewContext('('+data.init.purInit+')');
  assert.deepEqual(Array.from(purchases,x=>x.bet/10),FACTORS);
});

test('Zeus four purchases preserve stake, validate profile/type/range, and disallow ante', () => {
  for(let p=0;p<4;p++){
    const result=bonus21Options(GAME,2*FACTORS[p],true,p,false,p<2?0:1);
    assert.equal(result.stake,2);assert.equal(result.options.profile,p<2?0:1);
    assert.equal(result.options.purchaseType,p);assert.equal(result.options.forceFs,true);
    assert.throws(()=>bonus21Options(GAME,2*FACTORS[p],true,p,true));
    assert.throws(()=>bonus21Options(GAME,2*FACTORS[p],true,p,false,p<2?1:0));
  }
  for(const bad of [-1,4,999,.5,'1'])assert.throws(()=>bonus21Options(GAME,300,true,bad));
  for(const bad of [-1,2,'1',false,null])assert.throws(()=>bonus21Options(GAME,2,false,0,false,bad));
  // .6 is a native effective stake (.01 coin ×6 levels ×10 units); .61 is not.
  for(const stake of [0,NaN,.11,.61,251])assert.throws(()=>bonus21Options(GAME,stake,false));
});

test('Zeus native line awards: ten distinct symbols, three/four/five left-adjacent cells, highest win only', () => {
  for(let symbol=3;symbol<=12;symbol++)for(let count=3;count<=5;count++){
    const g=empty();for(let c=0;c<count;c++)g[c][0]=symbol;
    // Break the remaining part of line zero even when the selected symbol is low.
    for(let c=count;c<5;c++)g[c][0]=symbol===3?4:3;
    const w=zeusLines(g,.2).find(w=>w.line===0);
    assert.equal(w.pay,ZEUS_NATIVE.paytable[symbol][5-count]*.2);
    assert.equal(w.count,count);assert.equal(w.multiplier,1);
    g[0][0]=1;assert.equal(zeusLines(g,.2).find(w=>w.line===0),undefined,'no ways/anywhere wins');
  }
  const g=empty();g[0][0]=g[1][0]=g[2][0]=2;g[3][0]=8;g[4][0]=9;
  const w=zeusLines(g,1).find(w=>w.line===0);assert.equal(w.symbol,2);assert.equal(w.count,3);assert.equal(w.pay,20);
});

test('Zeus expanding wilds: base needs a possible win; FS collects even losing reels; sticky multipliers add', () => {
  const losing=empty();losing[2][3]=13;
  const base=zeusRound(mulberry32(1),2,{profile:0},{grid:losing,multiplier:()=>3,loser:()=>5});
  assert.equal(base.expansions.length,0);assert.equal(base.win,0);
  const free=zeusRound(mulberry32(1),2,{profile:0,free:true},{grid:losing,multiplier:()=>3,loser:()=>5});
  assert.equal(free.expansions.length,1);assert.equal(free.win,0);assert.ok(free.grid[2].every(s=>s===2));assert.equal(free.sticky[2].value,3);
  const next=zeusRound(mulberry32(2),2,{profile:0,free:true,sticky:free.sticky},{grid:empty()});
  assert.equal(next.expansions.length,0);assert.equal(next.sticky[2].value,3);assert.ok(next.grid[2].every(s=>s===2));
  const g=empty();g[0].fill(2);g[1].fill(2);g[2].fill(2);
  const wins=zeusLines(g,1,[{value:3},{value:4}]);assert.equal(wins[0].multiplier,7);assert.equal(wins[0].pay,140,'sum, not product, no extra multiplier for plain wild');
});

test('Zeus FS rules: exactly ten, no retrigger/scatters; special buys guarantee an expanded reel on first FS', () => {
  for(let p=0;p<4;p++)for(let seed=0;seed<100;seed++){
    const o=bonus21Options(GAME,FACTORS[p],true,p),r=engine21Spin(GAME,mulberry32(seed),1,o.options);
    assert.equal(r.fs.awarded,10);assert.equal(r.fs.played,r.maxWinReached?r.fs.played:10);
    assert.equal(r.fs.win,r.featureWin);assert.ok(Math.abs(r.baseWin+r.featureWin-r.totalWin)<1e-7);
    assert.ok(r.totalWin<=15000+1e-7);
    for(const round of r.rounds.slice(1)){
      assert.equal(round.scatter.count,0);assert.equal(round.retrigger,0);
      for(const x of round.sticky.filter(Boolean))assert.ok(ZEUS_MULTIPLIERS.includes(x.value));
    }
    if(p===1||p===3)assert.ok(r.rounds[1].expansions.length>=1,'first-FS guarantee is a real expanding cell');
  }
});

function capResult(bet=1){
  return zeusHadesSpin(mulberry32(1),bet,{profile:0,forceFs:true,purchaseType:0},{playRound:ctx=>{
    if(!ctx.free){const g=empty();for(const c of [0,2,4])g[c][0]=1;return zeusRound(mulberry32(1),bet,ctx,{grid:g});}
    return zeusRound(mulberry32(1),bet,{...ctx,sticky:Array.from({length:5},()=>({value:100,loser:2}))},{grid:empty()});
  }});
}
test('Zeus cap: shared 15000x cycle budget, partial final line explicit, remaining FS forfeited', async () => {
  for(const stake of [.1,1,250]){
    const r=capResult(stake);assert.equal(r.totalWin,15000*stake);assert.equal(r.maxWinReached,true);
    assert.equal(r.fs.played,1);assert.equal(r.fs.forfeited,9);
    assert.equal(cents(normRounds(r).reduce((s,r)=>s+r.win,0)),cents(r.totalWin));
    assert.ok(r.rounds[1].wins.some(w=>w.uncappedPay>w.pay));
  }
  const result=capResult(2),r=await probeZeus({profile:0,purchaseType:0,serverResult:result});
  assert.equal(r.win,30000);assert.equal(r.displayedTotal,30000);assert.equal(r.frames,2);
});

test('Zeus bridge: actual server rounds, one debit, equal wallet/display, no recorded scaling, all native stakes', async () => {
  for(const coin of data.init.sc.split(',').map(Number))for(let p=0;p<4;p++){
    const r=await probeZeus({profile:p<2?0:1,purchaseType:p,coin});
    assert.equal(r.mathStake,cents(coin*10));assert.equal(r.request.purchaseType,p);assert.equal(r.request.ind,p<2?0:1);
    assert.equal(r.displayedTotal,r.win);assert.equal(r.displayedSum,r.win);assert.equal(r.finalBalance,r.serverBalance);
    assert.equal(r.paytableMismatches,0);assert.equal(r.frames,11);assert.equal(r.settleClientWin,r.win);
  }
  await assert.rejects(probeZeus({purchaseType:1,profile:0,missingRounds:true}),/Server rounds required/);
  await assert.rejects(probeZeus({purchaseType:0,profile:0,serverWin:123456}),/cycle total mismatch/);
  await assert.rejects(probeZeus({purchaseType:0,profile:0,serverFailure:true}),/Server spin failed; refusing a recorded fallback/);
  const wrongProfile=engine21Spin(GAME,mulberry32(1),2,{profile:1,forceFs:true,purchaseType:2});
  await assert.rejects(probeZeus({purchaseType:0,profile:0,serverResult:wrongProfile}),/Server profile mismatch/);
});

test('Zeus full/light preserve results and RNG in both normal profiles and all four purchases', () => {
  for(const profile of [0,1])for(const type of [null,...(profile===0?[0,1]:[2,3])]){
    const opts={profile,...(type===null?{}:{forceFs:true,purchaseType:type})},a=mulberry32(515151),b=mulberry32(515151);
    for(let i=0;i<300;i++){
      const x=engine21Spin(GAME,a,1,opts),y=engine21Spin(GAME,b,1,{...opts,light:true});
      for(const key of ['baseWin','featureWin','totalWin','fs','maxWinReached'])assert.deepEqual(y[key],x[key]);
    }
    assert.equal(a(),b());
  }
});

test('Zeus native parser reads emitted expanding/sticky wilds and line multiplier metadata', () => {
  const src=fs.readFileSync(new URL('../games/12-zeus-vs-hades/hub-demo/common/v3/games-html5/games/vs/vs15godsofwar/desktop/build.js',import.meta.url),'utf8');
  const sandbox={BonusGame_ZeusVsHades:function(){},_number:{otoi:Number},_string:{Trim:x=>x.trim()},VsStickySymbol:function(){},GameProtocolDictionary:{stickySymbols:'sty'}};
  vm.createContext(sandbox);
  for(const fn of ['ParseStickyWilds','ParseStfVar','ParseTrailVar']){
    const start=src.indexOf('BonusGame_ZeusVsHades.prototype.'+fn+'=function'),end=src.indexOf('};',start)+2;
    assert.ok(start>=0);vm.runInContext(src.slice(start,end),sandbox);
  }
  const x=new sandbox.BonusGame_ZeusVsHades();x.stickySymbolsData=[];
  x.ParseStickyWilds({sty:'2,2~7,-1'});assert.equal(x.stickySymbolsData[0].currentPosition,2);assert.equal(x.stickySymbolsData[1].endPosition,-1);
  const expanded=[],trail=[];x.ParseStfVar(['w_exp','8~2~2;13~2~7'],expanded);x.ParseTrailVar(['wr','0,2,4'],trail);
  assert.deepEqual(Array.from(expanded),[2,7]);assert.deepEqual(Array.from(trail),[0,2,4]);
});

test('Zeus all native stakes: linear cent-exact awards and identical grids/RNG, all six modes', () => {
  for(const profile of [0,1])for(const type of [null,...(profile===0?[0,1]:[2,3])])for(const seed of [1,2,88,400]){
    const opts={profile,...(type===null?{}:{forceFs:true,purchaseType:type})};
    const ref=engine21Spin(GAME,mulberry32(seed),1,opts);
    for(const coin of data.init.sc.split(',').map(Number)){
      const stake=cents(coin*10),r=engine21Spin(GAME,mulberry32(seed),stake,opts);
      assert.ok(Math.abs(r.totalWin-ref.totalWin*stake)<1e-7);
      assert.ok(r.totalWin<=15000*stake+1e-7);
      assert.ok(Math.abs(cents(r.totalWin)-r.totalWin)<1e-7);
      assert.equal(r.fs?.played,ref.fs?.played);
      for(let i=0;i<r.rounds.length;i++)assert.deepEqual(r.rounds[i].grid,ref.rounds[i].grid);
    }
  }
});

test('Zeus actual native ParseVars consumes all emitted FS frames without protocol mismatches', async () => {
  const src=fs.readFileSync(new URL('../games/12-zeus-vs-hades/hub-demo/common/v3/games-html5/games/vs/vs15godsofwar/desktop/build.js',import.meta.url),'utf8');
  const sandbox={BonusGame_ZeusVsHades:function(){},_number:{otoi:Number},_string:{Trim:x=>x.trim()},VsStickySymbol:function(){},
    GameProtocolDictionary:{stickySymbols:'sty',slotHeight:'sh'},ServerOptions:{isReplay:false},
    GameProtocolCommonParser:{ParseIntList:(d,k)=>d[k].split(',').map(Number)}};
  vm.createContext(sandbox);
  for(const name of ['Keys','STFTypes','TrailTypes']){
    const str=src.match(new RegExp('BonusGame_ZeusVsHades\\.'+name+'=\\{[^}]+\\}'));
    assert.ok(str);vm.runInContext(str[0],sandbox);
  }
  for(const fn of ['ParseStickyWilds','ParseStfVar','ParseTrailVar','ParseVars']){
    const start=src.indexOf('BonusGame_ZeusVsHades.prototype.'+fn+'=function'),end=src.indexOf('};',start)+2;
    vm.runInContext(src.slice(start,end),sandbox);
  }
  for(let p=0;p<4;p++){
    const r=await probeZeus({profile:p<2?0:1,purchaseType:p,seed:42,includeFrames:true});
    for(const reply of r.replies){
      const obj=new sandbox.BonusGame_ZeusVsHades();
      for(const k of ['stickySymbolsData','slm_mv_List','slm_mp_List','lmv_List','lmi_List','stf_w_exp_List','trail_wild_dst_List','trail_wild_src_List','trail_wr_List','trail_loser_multipliers_List','ch_h_List','ch_k_List','ch_v_List'])obj[k]=[];
      obj.ParseVars(reply,true);
      assert.equal(obj.trail_p,p<2?0:1);assert.equal(obj.iFeatureBoughtIdx,p);
      assert.equal(obj.slm_mv_List.length,obj.slm_mp_List.length);
      assert.equal(obj.lmv_List.length,obj.lmi_List.length);
      assert.equal(obj.stickySymbolsData.length,obj.slm_mp_List.length);
      const grid=reply.s.split(',').map(Number);
      for(const pos of obj.slm_mp_List)assert.equal(grid[pos],2);
      assert.equal(obj.stf_w_exp_List.length,5*obj.trail_wild_dst_List.length);
    }
  }
});

test('Zeus bridge normal zero/nonzero and naturally triggered FS render exact engine grids/lines', async () => {
  for(const profile of [0,1]){
    const found={};
    for(let seed=1;seed<20000&&Object.keys(found).length<3;seed++){
      const r=engine21Spin(GAME,mulberry32(seed),2,{profile});
      const kind=r.fs?'natural':r.totalWin?'win':'zero';
      found[kind]??={seed,result:r};
    }
    assert.deepEqual(Object.keys(found).sort(),['natural','win','zero']);
    for(const [kind,{seed,result}]of Object.entries(found)){
      const r=await probeZeus({profile,seed,includeFrames:true});
      assert.equal(r.displayedTotal,cents(result.totalWin));assert.equal(r.displayedSum,r.win);
      assert.equal(r.paytableMismatches,0);assert.equal(r.finalBalance,r.serverBalance);
      assert.equal(r.replies.length,result.rounds.length);
      for(let i=0;i<r.replies.length;i++){
        const frame=r.replies[i],round=result.rounds[i];
        assert.deepEqual(frame.s.split(',').map(Number),Array.from({length:25},(_,p)=>round.grid[p%5][Math.floor(p/5)]));
        assert.equal(Object.keys(frame).filter(k=>/^l\d+$/.test(k)).length,round.wins.length);
      }
      if(kind==='zero'){assert.equal(r.settleClientWin,null);assert.equal(r.replies[0].na,'s');}
      if(kind==='natural'){assert.equal(r.fsPlayed,10);assert.equal(r.replies[0].fs,'1');assert.equal(r.replies.at(-1).fs_total,'10');}
    }
  }
});

test('Zeus sticky lifetime: native reel manager holds old expanded FS reels until the final frame', async () => {
  const src=fs.readFileSync(new URL('../games/12-zeus-vs-hades/hub-demo/common/v3/games-html5/games/vs/vs15godsofwar/desktop/build.js',import.meta.url),'utf8');
  const sandbox={BonusGame_ZeusVsHades:function(){},VsStickySymbol:function(){},_number:{otoi:Number},_string:{Trim:x=>x.trim()},
    GameProtocolDictionary:{stickySymbols:'sty'},Vars:{SpinRoutineQueue:'spinQueue'},XT:{GetObject:()=>({})}};
  sandbox.BonusGame_ZeusVsHades.GameModes={FS:1};vm.createContext(sandbox);
  for(const name of ['ParseStickyWilds','HaveStickyWilds','OnBeforeSpinStart']){
    const start=src.indexOf('BonusGame_ZeusVsHades.prototype.'+name+'=function'),end=src.indexOf('};',start)+2;
    vm.runInContext(src.slice(start,end),sandbox);
  }
  const check=(frames,requireRetained=true)=>{
    const obj=new sandbox.BonusGame_ZeusVsHades();obj.currentGameMode=1;obj.stickySymbolsData=[];obj.stickyReelsList=[];
    obj.rm={reels:Array(5).fill(null),validateReelSpin:Array(5).fill(true)};
    let retained=0;
    for(const [i,frame]of frames.entries()){
      obj.ParseStickyWilds(frame);obj.rm.validateReelSpin.fill(true);obj.OnBeforeSpinStart();
      const cols=[...new Set((frame.slm_mp?.split(',').map(Number)||[]).map(p=>p%5))];
      const keep=i>0&&i<frames.length-1;
      assert.deepEqual(Array.from(obj.rm.validateReelSpin),Array.from({length:5},(_,c)=>!(keep&&cols.includes(c))),`FS frame ${i}: sty must retain the big wild, not redraw five small symbols`);
      if(keep&&cols.length&&!frame.stf)retained++;
      for(const x of obj.stickySymbolsData)assert.equal(x.endPosition,keep?x.currentPosition:-1);
    }
    if(requireRetained)assert.ok(retained>0,'test must exercise an existing reel without a new expansion');
  };
  // Captured native responses establish persistence/release semantics independently.
  for(const p of [1,3])check(data.purchases[p].filter(f=>f.action==='doSpin').map(f=>f.reply));
  for(const p of [0,1,2,3]){
    const r=await probeZeus({profile:p<2?0:1,purchaseType:p,includeFrames:true});check(r.replies,p===1||p===3);
  }
  // Reproduction of the reported low super bonus: rightmost reel is x4,
  // cannot itself pay a left-to-right line; total remains exactly 1.20.
  const low=await probeZeus({profile:0,purchaseType:1,seed:26,includeFrames:true});
  assert.equal(low.win,1.2);assert.equal(low.displayedTotal,1.2);check(low.replies);
  assert.ok(low.replies.slice(1).every(f=>f.slm_mv.split(',').every(v=>v==='4')));
  // Negative control: reproduce the old new-expansion-only flag in memory.
  // It releases the same x4 reel after FS2, causing the native manager to spin it.
  const fixed=fs.readFileSync(new URL('../games/12-zeus-vs-hades/offline/zeus-bridge.js',import.meta.url),'utf8');
  const broken=await probeZeus({profile:0,purchaseType:1,seed:26,includeFrames:true,
    bridgeSource:fixed.replace('(keepSticky?p:-1)','(expanded.some(e=>e.c===p%5)?p:-1)')});
  assert.throws(()=>check(broken.replies),/FS frame 2: sty must retain/);
  assert.equal(broken.win,low.win,'visual fix must not change the server award');
});

test('Zeus five WILD award is horizontal per payline, not per vertical column or total count', () => {
  const g=empty();g[4].fill(2);assert.equal(zeusLines(g,.2).length,0,'a full last reel is not a five-WILD line');
  g[0].fill(2);g[3].fill(2);
  assert.ok(zeusLines(g,.2).every(w=>w.symbol!==2),'15 WILD cells on reels 1/4/5 are not three five-WILD combinations');
  const horizontal=empty();for(let c=0;c<5;c++)horizontal[c][0]=2;
  assert.equal(zeusLines(horizontal,.2).find(w=>w.line===0).pay,40,'five left-to-right WILD on one line at total stake 2 pay 40 before multipliers');
});
