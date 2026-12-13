// Frozen observational estimates, NOT provider RNG / certified probabilities.
// Fit inputs are counts/exposures, never wins, account state or a target RTP.
import fs from 'node:fs';
const O=JSON.parse(fs.readFileSync(new URL('./splash-observed21.json',import.meta.url)));
const D=JSON.parse(fs.readFileSync(new URL('./splash-data21.json',import.meta.url)));
const freezeRows=rows=>Object.freeze(rows.map(row=>Object.freeze(row)));
const regularPrior=30,scatterPrior=4;
const globalScatter=Array.from({length:5},(_,c)=>O.baseScatterCountsBySetAndReel.reduce((s,row)=>s+row[c],0)/O.paidCycles);
const baseScatterProbabilities=O.baseScatterCountsBySetAndReel.map((row,set)=>row.map((n,c)=>set===10?0:(n+scatterPrior*globalScatter[c])/(O.baseSetCounts[set]+scatterPrior)));
const pop = m => { let c = 0; while (m) { c += m & 1; m >>= 1; } return c; };
// Fit JOINT five-reel scatter masks. Independently combining marginal counts
// would create extra triples not present in the sample. A four-screen prior
// retains unseen masks, including rare 4/5-scatter possibilities outside set 10.
const baseScatterMaskWeights=O.baseScatterMaskCounts.map((row,set)=>row.map((n,mask)=>{
 if(set===10)return mask===0?1:0;
 const independent=baseScatterProbabilities[set].reduce((p,q,c)=>p*((mask&(1<<c))?q:1-q),1);
 const w=n+4*independent;
 return pop(mask)>=3?w*0.935:w;
}));
const baseRegular=O.baseRegularSymbolCountsByReel.map((row,c)=>{
 const strip=D.reelSets[0][c].filter(s=>s!==1&&s!==2);
 return row.map((count,s)=>s===1||s===2?0:count+regularPrior*strip.filter(x=>x===s).length/strip.length);
});
// Stationary calibrated density factor and money fish weight to align base and 100x purchase RTP (~96.5%)
// without relying on extreme 5000x jackpot tail flukes.
const freeFishermanFactor=0.1650;
const freeFishWeight=0.662;
const fishValues=[20,50,100,150,200,250,500,1000,2000,5000,50000];
const tailFishWeights=[1.5,1.5,0.25,0.015];
const fishWeights=fishValues.map((v,i)=>i<7?O.baseFishValueCounts[v]:tailFishWeights[i-7]);
const fishWeightSum=fishWeights.reduce((a,b)=>a+b,0);
// Only 35 fish were collected (13 screens). Partial pooling with 50 ordinary-
// fish pseudo-observations avoids treating this tiny conditional sample as exact.
// This is a fixed grid-dependent draw distribution, never account/history based.
const collectFishWeights=fishValues.map((v,i)=>(O.collectionFishValueCounts[v]||0)+50*fishWeights[i]/fishWeightSum);
export const SPLASH_FREQUENCIES=Object.freeze({
 modelVersion:'sample-1000-v4-calibrated',observationsSha256:O.recordingSha256,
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
 freeFishermanFactor,freeFishWeight,
 freeHookChance:.025,freeDynamiteChance:.08,freeBazookaChance:.035,
 extraFeatureFactor:2,
 modifiers:Object.freeze({mm:.18,l2:.10,md:.20,mf:.15,fs:.12}),
 fishValues:Object.freeze(fishValues),
 // Raw ordinary-screen counts. Tiny explicit pseudocounts retain unseen values;
 // applying this value distribution in FS is an estimate, especially the tail.
 fishWeights:Object.freeze(fishWeights),collectFishWeights:Object.freeze(collectFishWeights),
 purchaseScatterWeights:Object.freeze([.94,.055,.005]),purchaseHookChance:.18,
});
