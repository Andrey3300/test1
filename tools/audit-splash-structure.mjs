// Independent generated cycles; compare structural observables, not only return.
import fs from 'node:fs';
import {engine21Spin,mulberry32} from '../lib/engine21.js';
const n=Number(process.argv[2]||100000);
if(!Number.isSafeInteger(n)||n<1000||n>1000000)throw Error('Invalid cycle count');
const rng=mulberry32(81726399),sets=Array(11).fill(0),scatters=Array(6).fill(0),values={},collectedValues={},features={};
let down=0,downSteps=0,eligible=0,triggers=0,free=0,fish=0,fishermen=0,basePay=0,freePay=0,caps=0;
const bump=(o,key)=>{o[key]=(o[key]||0)+1};
for(let i=0;i<n;i++){
 const r=engine21Spin('06-big-bass-splash',rng,1),b=r.rounds[0],first=b.steps[0];
 sets[first.splash.reelSet]++;scatters[first.scatter.count]++;
 eligible+=first.scatter.count===2&&first.scatter.cells.every(([,row])=>row<2);
 if(b.steps.length>1){down++;downSteps+=b.steps.length-1;}
 triggers+=!!r.fs;basePay+=r.baseWin;freePay+=r.featureWin;caps+=r.maxWinReached;
 for(const v of first.splash.mo)if(v)bump(values,v);
 for(const f of r.rounds.slice(1)){
  free++;fishermen+=f.splash.collectorCount;fish+=f.splash.mo.filter(v=>v>0).length;
  if(f.splash.transform)bump(features,f.splash.transform.type);
  if(f.splash.collectorCount)for(const v of f.splash.mo)if(v)bump(collectedValues,v);
 }
}
const sample=JSON.parse(fs.readFileSync(new URL('../reports/splash-sample-1000-2026-11-29/analysis.json',import.meta.url)));
console.log(JSON.stringify({note:'Observations were used for fitting. This is a generated-model structural check, not out-of-sample validation against the provider.',n,generated:{sets,set10Rate:sets[10]/n,scatterCounts:scatters,downCycles:down,extraRespinScreens:downSteps,eligibleFirstScreens:eligible,triggerRate:triggers/n,averageFs:free/triggers,fishPerFs:fish/free,fishermenPerFs:fishermen/free,baseReturn:basePay/n,featureReturn:freePay/n,capCycles:caps,ordinaryFishValues:values,collectedFsFishValues:collectedValues,features},observed:{paidCycles:1000,set10Rate:.368,firstScreenScatters:sample.base.firstScreenScatters,downCycles:25,extraRespinScreens:30,eligibleFirstScreens:25,triggerRate:.006,averageFs:12,fishPerFs:218/72,fishermenPerFs:15/72,baseReturn:.2466,featureReturn:.3435},limitations:['One thousand paid spins and six bonuses do not identify theoretical RTP, conditional server rules or rare tail odds.','Only 35 fish on 13 collection screens inform the partially pooled collected-value weights.','Large seeded runs verify the fixed local model; additional independent original recordings are needed for provider calibration.']},null,2));
