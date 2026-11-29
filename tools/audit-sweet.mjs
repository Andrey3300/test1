// Offline full-cycle diagnostics. No database, server, account or live tuning.
import fs from 'node:fs';
import {engine21Spin,mulberry32} from '../lib/engine21.js';
import {describe} from './audit-gates-matrix.mjs';
import {SWEET_FREQUENCIES}from '../lib/sweet-frequencies21.js';
const natural=Number(process.argv[2]||100000),buys=Number(process.argv[3]||10000);
if(![natural,buys].every(n=>Number.isSafeInteger(n)&&n>0&&n<=2000000))throw Error('Invalid audit counts');
const reports=[];
for(const spec of [{name:'natural',cost:1,n:natural,options:{}},{name:'ante',cost:1.25,n:natural,options:{ante:true}},{name:'buy100',cost:100,n:buys,options:{forceFs:true,purchaseType:0}},{name:'buy500',cost:500,n:buys,options:{forceFs:true,purchaseType:1}}].filter(s=>!process.argv.includes('--ante-only')||s.name==='ante')){
 const samples=[],perSeed=[];let base=0,feature=0,triggers=0,fsPlayed=0;
 for(const seed of (process.argv.includes('--ante-holdout')?[1234567,7654321,11235813,9876543]:process.argv.includes('--holdout')?[20261129,3307,8675309,424242]:[314159,271828,161803,141421])){
  const rng=mulberry32(seed),start=samples.length;let trigger=0;
  for(let i=0;i<spec.n;i++){
   const r=engine21Spin('09-sweet-bonanza-1000',rng,1,{...spec.options,light:true});
   if(!Number.isFinite(r.totalWin)||r.totalWin<0||r.totalWin>25000||Math.abs(r.totalWin-r.baseWin-r.featureWin)>1e-7)throw Error('Invalid cycle');
   samples.push(r.totalWin);base+=r.baseWin;feature+=r.featureWin;
   if(r.fs){trigger++;fsPlayed+=r.fs.played;}
  }
  triggers+=trigger;perSeed.push({seed,...describe(samples.slice(start),spec.cost),triggerRate:trigger/spec.n});
 }
 reports.push({...spec,n:samples.length,...describe(samples,spec.cost),baseContribution:base/(samples.length*spec.cost),fsContribution:feature/(samples.length*spec.cost),triggerRate:triggers/samples.length,averageFsPlayed:triggers?fsPlayed/triggers:0,perSeed});
 console.error(spec.name,reports.at(-1).returnPerCost);
}
console.log(JSON.stringify({note:'Estimated fixed cell frequencies, NOT provider RNG/RTP certification; confidence intervals are normal approximations.',frequencies:SWEET_FREQUENCIES,reports},null,2));
