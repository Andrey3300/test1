// Diagnostic only: no production math, bridge, account or DB changes.
// node tools/audit-zeus-hades.mjs --natural=250000 --buys=10000 --output=reports/zeus-hades-audit/results.json
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { engine21Spin, mulberry32 } from '../lib/engine21.js';
import { bonus21Options } from '../lib/bonus21.js';
import { normRounds } from '../lib/protocol21.js';
import { describe } from './audit-gates-matrix.mjs';

export const GAME='12-zeus-vs-hades';
export const FACTORS=[150,300,75,300];
export const SEEDS=[27182818,31415926,16180339,14142135];
const fixturePath=new URL(`../games/${GAME}/offline/mock-data.json`,import.meta.url);
const bridgePath=new URL(`../games/${GAME}/offline/zeus-bridge.js`,import.meta.url);
const money=x=>Number(String(x).replaceAll(',',''));
const cents=x=>Math.round(x*100)/100;

// Runs the actual interceptor. The fake network has the real engine's result
// unless serverWin is supplied for a controlled display-consistency test.
export async function probeZeus({profile=0,purchaseType=null,coin=.2,seed=1,serverWin,serverResult,missingRounds=false,includeFrames=false,serverFailure=false,bridgeSource}={}){
  const data=JSON.parse(fs.readFileSync(fixturePath));
  const requests=[],frames=[];
  let balance=1e9,actual;
  class XHR{open(){}send(){}abort(){}getResponseHeader(){}getAllResponseHeaders(){}}
  class Tag{get src(){return '';}set src(_) {}}
  const sandbox={console,URL,URLSearchParams,Response,TextEncoder,TextDecoder,ArrayBuffer,Event,setTimeout,navigator:{},
    XMLHttpRequest:XHR,HTMLScriptElement:class extends Tag{},HTMLIFrameElement:class extends Tag{},HTMLImageElement:class extends Tag{},
    location:{search:`?__token=audit&__site=http://audit&__game=${GAME}`,href:'http://local/play/index.html',hostname:'local',origin:'http://local'},
    fetch:async(url,init)=>{
      if(url==='/offline/mock-data.json')return Response.json(data);
      const body=init?.body?JSON.parse(init.body):{};requests.push({url,body});
      if(url.includes('/start'))return Response.json({balance,k:1});
      if(url.includes('/spin')){
        if(serverFailure)return Response.json({error:'test-unavailable'},{status:503});
        const p=bonus21Options(GAME,body.bet,!!body.buy,body.purchaseType??0,false,body.ind);
        const r=serverResult??engine21Spin(GAME,mulberry32(seed),p.stake,p.options);
        const win=cents(serverWin??r.totalWin);balance=cents(balance-body.bet+win);
        actual={mathStake:p.stake,win,fs:!!r.fs,fsPlayed:r.fs?.played??0};
        return Response.json({id:1,balance,k:win/body.bet,win,fs:!!r.fs,rounds:missingRounds?null:normRounds(r)});
      }
      if(url.includes('/settle'))return Response.json({balance,win:actual.win});
      throw new Error('Unexpected audit URL '+url);
    }};
  sandbox.window=sandbox;vm.createContext(sandbox);
  vm.runInContext(bridgeSource??fs.readFileSync(bridgePath,'utf8'),sandbox);
  async function call(action){
    const body=new URLSearchParams({action,c:String(coin),l:'15',ind:String(profile),...(purchaseType!==null&&action==='doSpin'&&frames.length===0?{pur:String(purchaseType)}:{})});
    const response=await sandbox.fetch('http://local/gameService',{method:'POST',body:body.toString()});
    return Object.fromEntries(new URLSearchParams(await response.text()));
  }
  await call('doInit');
  frames.push(await call('doSpin'));
  for(let i=0;sandbox.__zeusVisualLab.getState().pending;i++){
    assert.ok(i<200,'bridge must finish the scenario');
    const next=sandbox.__zeusVisualLab.getState().pending.nextAction;
    const reply=await call(next);
    if(next==='doSpin')frames.push(reply);
  }
  const request=requests.find(r=>r.url.includes('/spin')).body;
  const settle=requests.find(r=>r.url.includes('/settle'))?.body;
  const displayed=money(frames.at(-1).tw),sum=cents(frames.reduce((sum,r)=>sum+money(r.w),0));
  const table=data.init.paytable.split(';').map(row=>row.split(',').map(Number));
  let combinations=0,paytableMismatches=0;const examples=[];
  for(const reply of frames){
    const grid=reply.s.split(',').map(Number),lines=reply.lmi?.split(',').map(Number)||[],mults=reply.lmv?.split(',').map(Number)||[];
    for(const[key,value]of Object.entries(reply))if(/^l\d+$/.test(key)){
      const [line,pay,...positions]=value.split('~'),cells=positions.map(Number),symbols=cells.map(p=>grid[p]);
      const symbol=symbols.find(s=>s!==2)??2;
      const multiplier=mults[lines.indexOf(Number(line))]??1;
      const unscaled=(symbol===2?[200,100,20,0,0]:table[symbol])?.[5-cells.length]*coin*multiplier;
      if(!Number.isFinite(unscaled))continue;
      combinations++;
      if(Math.abs(money(pay)-cents(unscaled))>.011){paytableMismatches++;if(examples.length<2)examples.push({line:Number(line),cells,symbol,multiplier,shown:money(pay),nativePay:cents(unscaled)});}
    }
  }
  return {profile,purchaseType,coin,expectedBaseStake:cents(coin*10),
    expectedDebit:cents(coin*10*(purchaseType===null?1:FACTORS[purchaseType])),request,...actual,
    displayedTotal:displayed,displayedSum:sum,displayMatchesWallet:Math.abs(displayed-actual.win)<.011,
    displayToWalletRatio:actual.win?displayed/actual.win:null,settleClientWin:settle?.win??null,
    finalBalance:sandbox.__zeusVisualLab.getState().balance,serverBalance:balance,
    frames:frames.length,combinations,paytableMismatches,paytableMismatchExamples:examples,
    ...(includeFrames?{replies:frames}: {})};
}

function simulate(spec,count,seeds){
  const p=bonus21Options(GAME,spec.cost,!!spec.bought,spec.purchaseType??0,false,spec.profile);
  const samples=new Float64Array(count*seeds.length),perSeed=[];
  let n=0,base=0,feature=0,triggers=0,fsPlayed=0,capViolations=0;
  for(const seed of seeds){
    const rng=mulberry32(seed),start=n;let seedTriggers=0;
    for(let i=0;i<count;i++){
      const r=engine21Spin(GAME,rng,p.stake,{...p.options,light:true});
      assert.ok(Number.isFinite(r.totalWin)&&r.totalWin>=0);
      assert.ok(Math.abs(r.baseWin+r.featureWin-r.totalWin)<1e-7);
      assert.ok(r.totalWin<=15000*p.stake+1e-7,'native cycle cap');
      if(spec.bought)assert.ok(r.fs,'every purchase must trigger FS');
      if(r.fs){assert.equal(r.fs.awarded,10);assert.equal(r.fs.win,r.featureWin);if(!r.maxWinReached)assert.equal(r.fs.played,10);}
      samples[n++]=r.totalWin;base+=r.baseWin;feature+=r.featureWin;
      if(r.fs){triggers++;seedTriggers++;fsPlayed+=r.fs.played;}
      if(r.totalWin>15000+1e-7)capViolations++;
    }
    perSeed.push({seed,...describe(samples.subarray(start,n),spec.cost),fsTriggerRate:seedTriggers/count});
  }
  return {...spec,mathStake:p.stake,awardUnit:'UI base stake = 1',...describe(samples,spec.cost),
    baseContribution:base/(n*spec.cost),fsContribution:feature/(n*spec.cost),
    fsTriggerRate:triggers/n,oneFsPerPaidCycles:triggers?n/triggers:null,meanFsPlayed:triggers?fsPlayed/triggers:null,
    observedOver15000UiBaseStake:capViolations,perSeed};
}

export async function main(args=process.argv.slice(2)){
  const opts={natural:250000,buys:10000};let output;let seeds=SEEDS;
  for(const arg of args){
    if(arg.startsWith('--seeds=')){seeds=arg.slice(8).split(',').map(Number);assert.ok(seeds.length&&seeds.every(Number.isSafeInteger));continue;}
    if(arg.startsWith('--output=')){output=arg.slice(9);continue;}
    const m=arg.match(/^--(natural|buys)=(\d+)$/);assert.ok(m,'Unknown argument '+arg);opts[m[1]]=Number(m[2]);
  }
  for(const n of Object.values(opts))assert.ok(Number.isSafeInteger(n)&&n>0&&n<=2000000);
  const data=JSON.parse(fs.readFileSync(fixturePath));
  const files=['lib/engine21.js','lib/games21.js','lib/bonus21.js','lib/zeus-hades21.js','lib/zeus-native21.json','lib/protocol21.js',`games/${GAME}/offline/zeus-bridge.js`,`games/${GAME}/offline/mock-data.json`];
  const report={createdAt:new Date().toISOString(),commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),
    note:'Independent model measurement, NOT provider RTP. Natural cycles include triggered FS; purchases use purchase cost as denominator. This tool does not change math or databases.',
    productionSha256:Object.fromEntries(files.map(f=>[f,crypto.createHash('sha256').update(fs.readFileSync(new URL('../'+f,import.meta.url))).digest('hex')])),
    seeds,countsPerSeed:opts,complete:false,native:{purInit:data.init.purInit,lineBetUnits:Number(data.init.l),cap:data.init.wl_i,coins:data.init.sc},
    bridgeProbes:[],scenarios:[]};
  const save=()=>{if(output){fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');}};
  for(const profile of [0,1]){
    const spec={mode:'natural',profile,cost:1,bought:false};
    const r=simulate(spec,opts.natural,seeds);report.scenarios.push(r);console.log(JSON.stringify({mode:r.mode,profile,n:r.n,rtp:r.returnPerCost,base:r.baseContribution,fs:r.fsContribution,fsEvery:r.oneFsPerPaidCycles}));save();
  }
  for(const purchaseType of [0,1,2,3]){
    const spec={mode:'purchase'+purchaseType,profile:purchaseType<2?0:1,cost:FACTORS[purchaseType],bought:true,purchaseType};
    const r=simulate(spec,opts.buys,seeds);report.scenarios.push(r);console.log(JSON.stringify({mode:r.mode,n:r.n,rtp:r.returnPerCost,mean:r.meanAwardX,median:r.medianAwardX,loss:r.lossRate}));save();
  }
  for(const coin of data.init.sc.split(',').map(Number)){
    for(const profile of [0,1])report.bridgeProbes.push(await probeZeus({profile,coin}));
    for(const purchaseType of [0,1,2,3])report.bridgeProbes.push(await probeZeus({profile:purchaseType<2?0:1,purchaseType,coin}));
  }
  // Regression observation: profiles must no longer collapse to the same
  // deterministic outcomes even when the underlying base stake is identical.
  let same=true;
  for(let seed=0;seed<100;seed++){
    const a=bonus21Options(GAME,150,true,0),b=bonus21Options(GAME,300,true,3);
    const x=engine21Spin(GAME,mulberry32(seed),a.stake,{...a.options,light:true});
    const y=engine21Spin(GAME,mulberry32(seed),b.stake,{...b.options,light:true});
    if(JSON.stringify(x)!==JSON.stringify(y))same=false;
  }
  report.purchaseTypesIdenticalFor100PairedSeeds=same;
  report.complete=true;save();return report;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
