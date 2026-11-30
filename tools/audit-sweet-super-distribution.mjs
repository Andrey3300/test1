// Read-only diagnostic for the super-purchase complaint. No DB/server/tuning.
// node tools/audit-sweet-super-distribution.mjs [purchases-per-seed=50000]
import assert from 'node:assert/strict';
import * as fsModule from 'node:fs';
import crypto from 'node:crypto';
import {sweetRound,sweetCycle}from '../lib/sweet21.js';
import {engine21Spin,mulberry32}from '../lib/engine21.js';
import {describe}from './audit-gates-matrix.mjs';
const n=Number(process.argv[2]||50000);
assert.ok(Number.isSafeInteger(n)&&n>0&&n<=500000);
const stake=2,cost=1000,seeds=[330033,112233,445566];
const opts={forceFs:true,purchaseType:1,light:true};
// Verify the diagnostic uses the same money and RNG path as the public engine.
const a=mulberry32(998877),b=mulberry32(998877);
for(let i=0;i<40;i++){
 const diagnostic=sweetCycle(ctx=>sweetRound(a,stake,{...ctx,light:true}),stake,opts);
 const actual=engine21Spin('09-sweet-bonanza-1000',b,stake,opts);
 assert.equal(diagnostic.totalWin,actual.totalWin);assert.deepEqual(diagnostic.fs,actual.fs);
}assert.equal(a(),b());
const thresholds=[670.5,1000,1110,1500,2000,3000];
const counts=Object.fromEntries(thresholds.map(x=>[x,0]));
const fs={count:0,winning:0,withBombs:0,winningWithBombs:0,sumAtLeast200:0,sumAtLeast250:0,winningSumAtLeast200:0,winningSumAtLeast250:0,bombSumTotal:0,maxBombSum:0};
const triples={count:0,atLeastTwoProfitable:0,totalAtLeast3280_5:0,firstAtLeast1500SecondAtLeast1110:0,firstAtLeast1500SecondAtLeast1110ThirdAtLeast670_5:0};
const samples=[],perSeed=[];let any200=0,any250=0;
for(const seed of seeds){
 const rng=mulberry32(seed),start=samples.length;let group=[];
 for(let i=0;i<n;i++){
  let seen200=false,seen250=false;
  const r=sweetCycle(ctx=>{
   const round=sweetRound(rng,stake,{...ctx,light:true});
   if(ctx.free){
    fs.count++;fs.bombSumTotal+=round.orbSum;fs.maxBombSum=Math.max(fs.maxBombSum,round.orbSum);
    if(round.symbolWin>0)fs.winning++;
    if(round.orbSum>0)fs.withBombs++;
    if(round.orbSum>0&&round.symbolWin>0)fs.winningWithBombs++;
    if(round.orbSum>=200){fs.sumAtLeast200++;if(round.symbolWin>0){fs.winningSumAtLeast200++;seen200=true;}}
    if(round.orbSum>=250){fs.sumAtLeast250++;if(round.symbolWin>0){fs.winningSumAtLeast250++;seen250=true;}}
   }
   return round;
  },stake,opts);
  assert.ok(r.totalWin>=0&&r.totalWin<=25000*stake);
  if(seen200)any200++;if(seen250)any250++;
  samples.push(r.totalWin);for(const threshold of thresholds)if(r.totalWin>=threshold)counts[threshold]++;
  group.push(r.totalWin);
  if(group.length===3){
   triples.count++;
   if(group.filter(x=>x>cost).length>=2)triples.atLeastTwoProfitable++;
   if(group.reduce((s,x)=>s+x,0)>=3280.5)triples.totalAtLeast3280_5++;
   if(group[0]>=1500&&group[1]>=1110){triples.firstAtLeast1500SecondAtLeast1110++;if(group[2]>=670.5)triples.firstAtLeast1500SecondAtLeast1110ThirdAtLeast670_5++;}
   group=[];
  }
 }
 perSeed.push({seed,...moneyDistribution(samples.slice(start),cost)});
}
const total=samples.length,p=threshold=>counts[threshold]/total;
console.log(JSON.stringify({note:'Current local model only, not provider distribution or replay of the user rounds. No parameters changed. Threshold events, not exact-value probabilities. Triples are non-overlapping independent seeded purchase groups.',stake,cost,n:total,seeds,
 sourceSha256:Object.fromEntries(['lib/sweet21.js','lib/sweet-frequencies21.js','lib/sweet-data21.json'].map(p=>[p,crypto.createHash('sha256').update(fsRead(p)).digest('hex')])),
 distribution:moneyDistribution(samples,cost),thresholdRates:Object.fromEntries(thresholds.map(t=>[t,{count:counts[t],rate:p(t)}])),
 independentModelProbabilities:{firstAtLeast1500SecondAtLeast1110:p(1500)*p(1110),firstAtLeast1500SecondAtLeast1110ThirdAtLeast670_5:p(1500)*p(1110)*p(670.5)},
 fs:{...fs,averageSumAllFS:fs.bombSumTotal/fs.count,sumAtLeast200RateAllFS:fs.sumAtLeast200/fs.count,sumAtLeast250RateAllFS:fs.sumAtLeast250/fs.count,winningSumAtLeast200RateAmongWinningFS:fs.winningSumAtLeast200/fs.winning,winningSumAtLeast250RateAmongWinningFS:fs.winningSumAtLeast250/fs.winning},
 perPurchase:{anyWinningFsSumAtLeast200:any200/total,anyWinningFsSumAtLeast250:any250/total},
 triples:{...triples,rates:Object.fromEntries(Object.entries(triples).filter(([k])=>k!=='count').map(([k,v])=>[k,v/triples.count]))},perSeed},null,2));
function fsRead(p){return fsModule.readFileSync(new URL('../'+p,import.meta.url));}

// describe() uses X-suffixed names for its original stake=1 audits. Here the
// inputs are currency amounts at stake=2, so publish unambiguous money fields.
function moneyDistribution(samples,cost){
 const {meanAwardX,medianAwardX,awardQuantilesX,maxAwardX,awardBandsBaseStakeX,...rest}=describe(samples,cost);
 return {...rest,meanAward:meanAwardX,medianAward:medianAwardX,awardQuantiles:awardQuantilesX,maxAward:maxAwardX};
}
