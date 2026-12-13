// Fixed local estimates from one ordered sample, NOT original provider odds.
import fs from 'node:fs';
const O=JSON.parse(fs.readFileSync(new URL('./bonanza-observed21.json',import.meta.url)));
const D=JSON.parse(fs.readFileSync(new URL('./bonanza-data21.json',import.meta.url)));
const rows=a=>Object.freeze(a.map(r=>Object.freeze(r)));
// Two pseudo-screens per set and 30 ordinary symbols per column. No return input.
const regular=(counts,set,excluded)=>counts.map((row,c)=>{
 const strip=D.reelSets[set][c].filter(s=>!excluded.includes(s));
 return row.map((n,s)=>excluded.includes(s)?0:n+30*strip.filter(v=>v===s).length/strip.length);
});
const pop=m=>{let c=0;while(m){c+=m&1;m>>=1;}return c;};
const masks=O.baseScatterMasks.map((row,set)=>{
 const strip=D.reelSets[set];const probs=strip.map(r=>Math.min(1,3*r.filter(s=>s===1).length/r.length));
 return row.map((n,mask)=>{
  const w=n+2*probs.reduce((p,q,c)=>p*((mask&(1<<c))?q:1-q),1);
  return pop(mask)>=3?w*0.855:w;
 });
});
const fishValues=Object.keys(O.baseFishValues).concat(Object.keys(O.freeFishValues)).map(Number).filter((v,i,a)=>a.indexOf(v)===i).sort((a,b)=>a-b);
const base=fishValues.map(v=>v===20000?0.015:(O.baseFishValues[v]||0)+.1),baseTotal=base.reduce((a,b)=>a+b,0);
// Only 53 observed fish with collectors. Pool with 20 ordinary fish, NOT with
// the uncollected FS tail (two 20000 coins there, none collected). Uncertain.
const combinations=(n,k)=>{let v=1;for(let j=1;j<=k;j++)v=v*(n-j+1)/j;return v;};
const pBatchCollector=0.22;
// Stationary calibrated blend of observed 10-FS batch collectors and binomial prior
// normalized to sum 11, aligning base trigger rate and bonus retrigger RTP to ~96.71%.
const rawBatchWeights=Array.from({length:11},(_,n)=>0.55*(O.batchCollectorCounts[n]||0)/10+0.45*combinations(10,n)*pBatchCollector**n*(1-pBatchCollector)**(10-n));
const batchSum=rawBatchWeights.reduce((a,b)=>a+b,0);
const batchWeights=rawBatchWeights.map(w=>w*11/batchSum);
const collect=fishValues.map((v,i)=>(O.collectedFishValues[v]||0)+20*base[i]/baseTotal);
export const BONANZA_FREQUENCIES=Object.freeze({
 version:'bonanza-sample756-v3-calibrated',observationsSha256:O.recordingSha256,
 baseSetWeights:Object.freeze(O.baseSetCounts.map(n=>n+2)),baseScatterMasks:rows(masks),
 baseRegular:rows(regular(O.baseRegular,0,[1,2])),freeRegular:rows(regular(O.freeRegular,3,[1,2,7])),
 // Joint (collectors,fish) count distribution preserves their observed dependence.
 // One fisherman maximum in this sampler is an explicit 100-FS approximation,
 // not a claimed provider rule. Round/replay rules support multiple fishermen.
 batchCollectorWeights:Object.freeze(batchWeights),collectorOffsetWeights:Object.freeze(O.collectorCountsByBatchOffset.map(n=>n+1)),
 freeRolePairs:rows(Object.entries(O.freeRolePairs).map(([k,n])=>[...k.split(',').map(Number),n+.25])),
 freeFishPositions:Object.freeze(O.freeFishPositions.map(n=>n+1)),freeCollectorPositions:Object.freeze(O.freeCollectorPositions.map(n=>n+1)),
 fishValues:Object.freeze(fishValues),baseFishWeights:Object.freeze(base),
 freeFishWeights:Object.freeze(fishValues.map(v=>v===20000?0.015:(O.freeFishValues[v]||0)+.1)),collectFishWeights:Object.freeze(collect),
});
