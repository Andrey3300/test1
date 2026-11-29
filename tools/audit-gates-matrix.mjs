// Offline diagnostic only. Never tunes frequencies or changes live outcomes.
// GAME=04-gates-olympus node tools/audit-gates-matrix.mjs --natural=250000 --buys=10000 --output=reports/classic.json
// Counts are PER SEED. All natural cycles include every triggered FS.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { engine21Spin, mulberry32 } from '../lib/engine21.js';
import { bonus21Options } from '../lib/bonus21.js';

export const GAMES = ['04-gates-olympus','03-gates-olympus-1000','08-gates-super-scatter'];
export const SEEDS = [314159,271828,161803,141421]; // Holdouts, not the earlier tuning/audit seeds.

export function percentile(sorted, p) {
  if (!sorted.length) return null;
  const position=(sorted.length-1)*p,lo=Math.floor(position),hi=Math.ceil(position);
  return sorted[lo]+(sorted[hi]-sorted[lo])*(position-lo);
}
export function describe(samples, cost=1) {
  assert.ok(samples.length>0&&cost>0);
  const sorted=Array.from(samples).sort((a,b)=>a-b);
  let sum=0,square=0,losses=0,profits=0,even=0,zero=0;
  const bands={'0':0,'(0,15)x':0,'[15,40)x':0,'[40,100)x':0,'[100,500)x':0,'500x+':0};
  for(const x of samples){
    assert.ok(Number.isFinite(x)&&x>=0);
    sum+=x;square+=x*x;
    if(x<cost-1e-8)losses++;else if(x>cost+1e-8)profits++;else even++;
    if(x===0)zero++;
    bands[x===0?'0':x<15?'(0,15)x':x<40?'[15,40)x':x<100?'[40,100)x':x<500?'[100,500)x':'500x+']++;
  }
  const n=samples.length,mean=sum/n,variance=n>1?Math.max(0,(square-sum*sum/n)/(n-1)):0;
  const se=Math.sqrt(variance/n);
  return {n,meanAwardX:mean,medianAwardX:percentile(sorted,.5),returnPerCost:mean/cost,
    normalApprox95Return:[(mean-1.96*se)/cost,(mean+1.96*se)/cost],
    lossRate:losses/n,profitRate:profits/n,breakEvenRate:even/n,zeroRate:zero/n,
    awardQuantilesX:Object.fromEntries([.01,.1,.25,.5,.75,.9,.95,.99,.999].map(p=>[p,percentile(sorted,p)])),
    maxAwardX:sorted.at(-1),awardBandsBaseStakeX:bands};
}

// Probe the actual browser interceptor (not a hand-written approximation of its payload).
// Fake network and zero-win server rounds only; no account or database is used.
export async function probeAnte(game) {
  const data=JSON.parse(fs.readFileSync(new URL(`../games/${game}/offline/mock-data.json`,import.meta.url)));
  const requests=[];
  class XHR {open(){} send(){} abort(){} getResponseHeader(){} getAllResponseHeaders(){}}
  class Tag {get src(){return '';}set src(_) {}}
  const grid=Array.from({length:6},(_,c)=>Array.from({length:5},(_,r)=>`s${(c*5+r)%9}_0`));
  const sandbox={console,URL,URLSearchParams,Response,TextEncoder,TextDecoder,ArrayBuffer,Event,setTimeout,
    navigator:{},XMLHttpRequest:XHR,HTMLScriptElement:class extends Tag{},HTMLIFrameElement:class extends Tag{},HTMLImageElement:class extends Tag{},
    location:{search:`?__token=test&__site=http://audit&__game=${game}`,href:'http://local/play/index.html',origin:'http://local',hostname:'local'},
    fetch:async(url,init)=>{
      if(url==='/offline/mock-data.json')return Response.json(data);
      const body=init?.body?JSON.parse(init.body):{};requests.push({url,body});
      if(url.includes('/start'))return Response.json({balance:1000000,k:1});
      if(url.includes('/spin'))return Response.json({id:1,balance:1000000-body.bet,win:0,fs:false,rounds:[
        {mode:'base',grid,steps:[{grid,wins:[],win:0,orbs:[]}],win:0,scatter:{count:0,cells:[],pay:0},fsTotal:0},
      ]});
      throw new Error('Unexpected audit request '+url);
    }};
  sandbox.window=sandbox;vm.createContext(sandbox);
  const bridge=game==='08-gates-super-scatter'?'super':'gates';
  vm.runInContext(fs.readFileSync(new URL(`../games/${game}/offline/${bridge}-bridge.js`,import.meta.url),'utf8'),sandbox);
  for(const action of ['doInit','doSpin']){
    const body=new URLSearchParams({action,c:'0.10',l:'20',bl:'1'});
    await sandbox.fetch('http://local/gameService',{method:'POST',body:body.toString()});
  }
  const request=requests.find(r=>r.url.includes('/spin')).body;
  const actual=bonus21Options(game,request.bet,!!request.buy,request.purchaseType??0,request.ante??false);
  let apiSupportsAnte=true;
  try {bonus21Options(game,request.bet,false,0,true);} catch {apiSupportsAnte=false;}
  return {nativeBetLevels:data.init.bls,request,expectedBaseStake:2,actualMathStake:actual.stake,
    apiSupportsAnte,antePropagated:request.ante===true,
    valid:request.ante===true&&apiSupportsAnte&&Math.abs(actual.stake-2)<1e-8};
}

function scenarios(game, probe) {
  return [
    {mode:'natural',cost:1,bought:false,ante:false},
    probe.valid?{mode:'ante',cost:game==='08-gates-super-scatter'?1.5:1.25,bought:false,ante:true}:
      {mode:'ui-ante-legacy',cost:1.5,bought:false,ante:false,
        warning:'Actual UI request omits ante. API treats the surcharge as stake; this is NOT a correctly implemented ante mode.'},
    {mode:'buy100',cost:100,bought:true,ante:false,purchaseType:0},
    ...(game==='08-gates-super-scatter'?[{mode:'buy500',cost:500,bought:true,ante:false,purchaseType:1}]:[]),
  ];
}
function runScenario(game, spec, count, maxWinX, seeds) {
  const {stake,options}=bonus21Options(game,spec.cost,spec.bought,spec.purchaseType??0,spec.ante);
  const samples=new Float64Array(count*seeds.length),perSeed=[],allGaps=[];
  let index=0,base=0,feature=0,triggers=0,played=0,caps=0;
  for(const seed of seeds){
    const rng=mulberry32(seed),start=index;let seedBase=0,seedFeature=0,seedTriggers=0,lastTrigger=null,seedCaps=0;
    for(let i=0;i<count;i++){
      const r=engine21Spin(game,rng,stake,{...options,light:true});
      assert.ok(Number.isFinite(r.totalWin)&&r.totalWin>=0);
      assert.ok(Math.abs(r.totalWin-r.baseWin-r.featureWin)<1e-7,'base + FS must equal the cycle total');
      assert.ok(r.totalWin<=maxWinX*stake+1e-7,'cycle cap');
      if(r.fs){
        assert.equal(r.fs.awarded,15);assert.ok(Number.isInteger(r.fs.played)&&r.fs.played>=0);
        assert.ok(Math.abs(r.fs.win-r.featureWin)<1e-7);
        if(!r.maxWinReached)assert.equal((r.fs.played-15)%5,0,'only exact +5 retriggers');
        if(lastTrigger!=null)allGaps.push(i-lastTrigger);
        lastTrigger=i;seedTriggers++;played+=r.fs.played;
      }
      if(spec.bought)assert.ok(r.fs,'purchase must trigger the feature');
      samples[index++]=r.totalWin;seedBase+=r.baseWin;seedFeature+=r.featureWin;
      if(r.maxWinReached)seedCaps++;
    }
    base+=seedBase;feature+=seedFeature;triggers+=seedTriggers;caps+=seedCaps;
    const distribution=describe(samples.subarray(start,index),spec.cost);
    perSeed.push({seed,...distribution,baseContribution:seedBase/(count*spec.cost),fsContribution:seedFeature/(count*spec.cost),
      ...(spec.bought?{}:{fsTriggerRate:seedTriggers/count,oneFsPerPaidCycles:seedTriggers?count/seedTriggers:null}),capCount:seedCaps});
  }
  const n=samples.length,distribution=describe(samples,spec.cost);
  const gaps=allGaps.sort((a,b)=>a-b);
  const baseContribution=base/(n*spec.cost),fsContribution=feature/(n*spec.cost);
  assert.ok(Math.abs(baseContribution+fsContribution-distribution.returnPerCost)<1e-7);
  return {...spec,mathStake:stake,awardUnit:'amount per one UI base stake (base stake = 1)',maxWinX,
    ...distribution,baseContribution,fsContribution,baseShareOfReturn:base/(base+feature),fsShareOfReturn:feature/(base+feature),
    ...(spec.bought?{}:{fsTriggerRate:triggers/n,oneFsPerPaidCycles:triggers?n/triggers:null,
      conditionalMeanFsAwardX:triggers?feature/triggers:null,
      observedGapQuantiles:{n:gaps.length,median:percentile(gaps,.5),p95:percentile(gaps,.95),max:gaps.at(-1)??null}}),
    meanFsPlayed:triggers?played/triggers:null,capCount:caps,perSeed};
}

export async function main(args=process.argv.slice(2)) {
  const opts={natural:250000,buys:10000};let output;let seeds=SEEDS;let modes;
  const save=report=>{if(output){fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');}};
  for(const arg of args){
    if(arg.startsWith('--modes=')){modes=arg.slice(8).split(',');continue;}
    if(arg.startsWith('--seeds=')){seeds=arg.slice(8).split(',').map(Number);continue;}
    if(arg.startsWith('--output=')){output=arg.slice(9);continue;}
    const m=arg.match(/^--(natural|buys)=(\d+)$/);
    if(!m)throw new Error('Unknown argument: '+arg);
    opts[m[1]]=Number(m[2]);
  }
  for(const value of Object.values(opts))assert.ok(Number.isSafeInteger(value)&&value>0&&value<=2000000);
  assert.ok(seeds.length>0&&seeds.every(s=>Number.isSafeInteger(s)&&s>=0&&s<=0xffffffff)&&new Set(seeds).size===seeds.length,'Distinct uint32 seeds required');
  const games=process.env.GAME?[process.env.GAME]:GAMES;
  assert.ok(games.every(g=>GAMES.includes(g)));
  const files=['lib/engine21.js','lib/bonus21.js','lib/gates-super21.js','lib/gates1000-21.js','lib/gates-olympus21.js','lib/gates-frequencies21.js','lib/games21.js'];
  const report={createdAt:new Date().toISOString(),commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),
    workingTreeStatus:execFileSync('git',['status','--short'],{encoding:'utf8'}).trim(),
    productionMathSha256:Object.fromEntries(files.map(f=>[f,crypto.createHash('sha256').update(fs.readFileSync(new URL('../'+f,import.meta.url))).digest('hex')])),
    bridgeSha256:Object.fromEntries(games.map(g=>{const f=`games/${g}/offline/${g==='08-gates-super-scatter'?'super':'gates'}-bridge.js`;return [f,crypto.createHash('sha256').update(fs.readFileSync(new URL('../'+f,import.meta.url))).digest('hex')];})),
    complete:false,
    countsPerSeed:opts,seeds,
    note:'Diagnostic runner does not change math; hashes identify the measured working tree. All paid natural cycles include all triggered FS. Purchases are separate experiments and are NEVER added to natural RTP. Intervals are normal approximations, not proofs about rare tails or provider RTP.',games:[]};
  for(const game of games){
    const probe=await probeAnte(game),init=JSON.parse(fs.readFileSync(new URL(`../games/${game}/offline/mock-data.json`,import.meta.url))).init;
    const maxWinX=Number(init.wl_i.match(/(?:^|;)tbm~(\d+)/)[1]);
    const item={game,anteProbe:probe,scenarios:[]};report.games.push(item);
    const selected=scenarios(game,probe).filter(s=>!modes||modes.includes(s.mode));
    assert.ok(selected.length>0,'No matching scenarios');
    for(const spec of selected){
      const r=runScenario(game,spec,spec.bought?opts.buys:opts.natural,maxWinX,seeds);item.scenarios.push(r);save(report);
      console.log(JSON.stringify({game,mode:r.mode,n:r.n,rtp:r.returnPerCost,base:r.baseContribution,fs:r.fsContribution,
        fsEvery:r.oneFsPerPaidCycles,meanX:r.meanAwardX,medianX:r.medianAwardX,loss:r.lossRate,caps:r.capCount}));
    }
  }
  report.complete=true;save(report);
  return report;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
