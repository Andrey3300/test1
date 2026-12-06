// Independent exhaustive base enumeration + forward absorbing feature distribution.
// Run: node tools/tiger-rtp.mjs [simulation-count]. No wallet/database access.
import fs from'node:fs';import assert from'node:assert/strict';
import{TIGER_PROFILE as P,TIGER_BASE_EXPECTATION as B,TIGER_FEATURE_EXPECTATION as F,TIGER_WILD_PROBABILITY as W,TIGER_EXPECTED_RTP as R}from'../lib/tiger-model21.js';
import{tigerDraw}from'../lib/tiger21.js';import{mulberry32}from'../lib/engines.js';
const pays=[250,100,25,10,8,5,3],prob=B.cellProbabilities;
const line=(a,b,c)=>{const s=a||b||c;return[a,b,c].every(x=>!x||x===s)?pays[s]:0;};
const rows=[];for(let a=0;a<7;a++)for(let b=0;b<7;b++)for(let c=0;c<7;c++)rows.push({a,b,c,p:prob[a]*prob[b]*prob[c],w:line(a,b,c)});
let base=0,second=0,probability=0,max=0,enumerated=0;
for(const a of rows)for(const b of rows)for(const c of rows){const p=a.p*b.p*c.p,x=(a.w+b.w+c.w+line(a.a,b.b,c.c)+line(c.a,b.b,a.c))*(a.w&&b.w&&c.w?10:1)/5;base+=p*x;second+=p*x*x;probability+=p;max=Math.max(max,x);enumerated++;}
const masks=[[1,4,7],[0,3,6],[2,5,8],[0,4,8],[2,4,6]].map(a=>a.reduce((m,i)=>m|1<<i,0));
const pop=n=>n.toString(2).replaceAll('0','').length;
const reward=m=>{const hit=masks.map(l=>(l&m)===l);return hit.filter(Boolean).length*(hit.slice(0,3).every(Boolean)?10:1);};
let distribution=Array(512).fill(0);
for(const line of masks){const free=Array.from({length:9},(_,i)=>i).filter(i=>!(line&1<<i));for(const blank of free){const rest=free.filter(i=>i!==blank);for(const wild of[-1,...rest]){const other=rest.filter(i=>i!==wild);for(let bits=0;bits<1<<other.length;bits++){let mask=line|(wild<0?0:1<<wild);for(let j=0;j<other.length;j++)if(bits&1<<j)mask|=1<<other[j];const k=pop(bits);distribution[mask]+=(wild<0?1-P.initialWildProbability:P.initialWildProbability/5)/30*P.initialMatchProbability**k*(1-P.initialMatchProbability)**(other.length-k);}}}}
let featureUnits=0,terminalProbability=0,expectedSteps=0,partialProbability=0;
for(let step=1;step<=7;step++){
 const next=Array(512).fill(0);for(let m=0;m<511;m++)if(distribution[m]){expectedSteps+=distribution[m];const empty=511^m;for(let add=empty;;add=(add-1)&empty){const n=pop(empty),k=pop(add),q=distribution[m]*P.fillProbability**k*(1-P.fillProbability)**(n-k),to=m|add;if(!add||to===511){featureUnits+=q*reward(to);terminalProbability+=q;if(to!==511)partialProbability+=q;}else next[to]+=q;if(!add)break;}}distribution=next;
}
const meanPay=P.pays.reduce((s,p,i)=>s+p*P.featureWeights[i],0)/P.featureWeights.reduce((a,b)=>a+b,0),feature=featureUnits*meanPay/5,rtp=(1-P.featureProbability)*base+P.featureProbability*feature;
assert.ok(Math.abs(base-B.rtp)<1e-10);assert.ok(Math.abs(feature-F.rtp)<1e-10);assert.ok(Math.abs(rtp-R)<1e-10);assert.ok(Math.abs(terminalProbability-1)<1e-12);assert.ok(Math.abs(probability-1)<1e-8);assert.equal(max,2500);
const N=Number(process.argv[2]||1000000),rng=mulberry32(1269681);let sum=0,sum2=0,hits=0,features=0,sampleMax=0;
for(let i=0;i<N;i++){const r=tigerDraw(rng,{coin:.3,level:2,bet:3},{light:true}),x=r.totalWin/3;sum+=x;sum2+=x*x;hits+=x>0;features+=r.feature==='respin';sampleMax=Math.max(sampleMax,x);}
const se=Math.sqrt((sum2/N-(sum/N)**2)/N),report={model:P.version,grade:'approx; estimated probabilities, not original provider RNG',wildProbability:W,exhaustiveBase:{screens:enumerated,totalProbability:probability,rtp:base,secondMoment:second,max},forwardFeature:{terminalProbability,expectedSteps,partialProbability,rtp:feature,lineUnits:featureUnits},featureProbability:P.featureProbability,analyticRtp:rtp,targetRtp:.9681,allWildProbability:(1-P.featureProbability)*W**9,simulation:{seed:1269681,N,rtp:sum/N,standardError:se,zScore:(sum/N-R)/se,hits,features,max:sampleMax}};
assert.ok(Math.abs(report.simulation.zScore)<6,'Simulation differs by >6 standard errors');
fs.mkdirSync('reports/fortune-tiger-model',{recursive:true});fs.writeFileSync('reports/fortune-tiger-model/rtp.json',JSON.stringify(report,null,2)+'\n');console.log(report);
