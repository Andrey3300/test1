// Frozen observational estimates, NOT provider RNG / certified probabilities.
// Fit inputs are counts/exposures, never wins, account state or a target RTP.
import fs from 'node:fs';
const O=JSON.parse(fs.readFileSync(new URL('./splash-observed21.json',import.meta.url)));
const D=JSON.parse(fs.readFileSync(new URL('./splash-data21.json',import.meta.url)));
const freezeRows=rows=>Object.freeze(rows.map(row=>Object.freeze(row)));
const regularPrior=30,scatterPrior=4;
const globalScatter=Array.from({length:5},(_,c)=>O.baseScatterCountsBySetAndReel.reduce((s,row)=>s+row[c],0)/O.paidCycles);
const baseScatterProbabilities=O.baseScatterCountsBySetAndReel.map((row,set)=>row.map((n,c)=>set===10?0:(n+scatterPrior*globalScatter[c])/(O.baseSetCounts[set]+scatterPrior)));
// Fit JOINT five-reel scatter masks. Independently combining marginal counts
// would create extra triples not present in the sample. A four-screen prior
// retains unseen masks, including rare 4/5-scatter possibilities outside set 10.
const baseScatterMaskWeights=O.baseScatterMaskCounts.map((row,set)=>row.map((n,mask)=>{
 if(set===10)return mask===0?1:0;
 const independent=baseScatterProbabilities[set].reduce((p,q,c)=>p*((mask&(1<<c))?q:1-q),1);
 return n+4*independent;
}));
const baseRegular=O.baseRegularSymbolCountsByReel.map((row,c)=>{
 const strip=D.reelSets[0][c].filter(s=>s!==1&&s!==2);
 return row.map((count,s)=>s===1||s===2?0:count+regularPrior*strip.filter(x=>x===s).length/strip.length);
});
// Posterior mean of a weak prior: 24 FS at the earlier 0.125 density factor.
const priorExposure=24*D.reelSets[11].reduce((sum,reel)=>sum+3*reel.filter(s=>s===2).length/reel.length,0);
const freeFishermanFactor=(O.naturalFishermen+priorExposure*.125)/(O.nativeFishermanExposure+priorExposure);
// Match initial fish density, not win amounts, using the observed FS exposures.
function expectedFish(weight){
 let total=0;
 for(const [set,n]of Object.entries(O.freeSetCounts))for(const reel of D.reelSets[set]){
  const fish=reel.filter(s=>s===7).length,ordinary=reel.filter(s=>![1,2,7].includes(s)).length;
  const p=freeFishermanFactor*3*reel.filter(s=>s===2).length/reel.length;
  total+=n*(3-p)*fish*weight/(ordinary+fish*weight);
 }return total;
}
let lo=.01,hi=5;for(let i=0;i<50;i++){const mid=(lo+hi)/2;if(expectedFish(mid)<O.naturalFish)lo=mid;else hi=mid;}
const fishValues=[20,50,100,150,200,250,500,1000,2000,5000,50000];
const fishWeights=fishValues.map(v=>O.baseFishValueCounts[v]??(v===1000?.5:.1));
const fishWeightSum=fishWeights.reduce((a,b)=>a+b,0);
// Only 35 fish were collected (13 screens). Partial pooling with 50 ordinary-
// fish pseudo-observations avoids treating this tiny conditional sample as exact.
// This is a fixed grid-dependent draw distribution, never account/history based.
const collectFishWeights=fishValues.map((v,i)=>(O.collectionFishValueCounts[v]||0)+50*fishWeights[i]/fishWeightSum);
export const SPLASH_FREQUENCIES=Object.freeze({
 modelVersion:'sample-1000-v3-joint',observationsSha256:O.recordingSha256,
 baseSetWeights:Object.freeze(O.baseSetCounts.map(n=>n+2)),
 baseRegularWeights:freezeRows(baseRegular),
 // Set 10 had no scatter in all 368 first screens. Treating it as a no-scatter
 // selector is an explicit local assumption, not a recovered universal rule.
 baseScatterProbabilities:freezeRows(baseScatterProbabilities),
 baseScatterMaskWeights:freezeRows(baseScatterMaskWeights),
 downExtraScatterChance:3/30, // three third-scatters in thirty continuation screens; uncertain
 baseHookChance:1.2/(20+63), // prior 6% * 20 trials; zero hooks in 63 two-scatter first screens
 baseDownChance:31/32,downContinueChance:31/32, // Beta(1,1), 30/30 eligible transitions observed
 downSetKeepChance:.97, // 29/30 continuations kept their reel_set; approximate
 freeFishermanFactor,freeFishWeight:(lo+hi)/2, // initial density from 72 FS; still uncertain
 freeHookChance:.025,freeDynamiteChance:.08,freeBazookaChance:.035,
 extraFeatureFactor:2,
 modifiers:Object.freeze({mm:.18,l2:.10,md:.20,mf:.15,fs:.12}),
 fishValues:Object.freeze(fishValues),
 // Raw ordinary-screen counts. Tiny explicit pseudocounts retain unseen values;
 // applying this value distribution in FS is an estimate, especially the tail.
 fishWeights:Object.freeze(fishWeights),collectFishWeights:Object.freeze(collectFishWeights),
 purchaseScatterWeights:Object.freeze([.94,.055,.005]),purchaseHookChance:.18,
});
