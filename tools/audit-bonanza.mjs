// Natural full cycles only. No bonus purchase, payout scaling or target tuning.
// node tools/audit-bonanza.mjs <cycles-per-seed> > report.json
import {engine21Spin,mulberry32}from '../lib/engine21.js';
import {BONANZA_FREQUENCIES as F}from '../lib/bonanza-frequencies21.js';
const n=Number(process.argv[2]||250000),seeds=(process.env.BONANZA_AUDIT_SEEDS||'20261129,731993,199337,974651').split(',').map(Number);
if(!Number.isInteger(n)||n<=0||!seeds.length)throw Error('Positive sample size required');
const summary=a=>{
 const mean=a.sum/a.n,variance=a.n>1?Math.max(0,(a.sq-a.n*mean*mean)/(a.n-1)):0,se=Math.sqrt(variance/a.n);
 return {...a,observedReturn:mean,normal95:[mean-1.959963984540054*se,mean+1.959963984540054*se],baseReturn:a.base/a.n,featureReturn:a.feature/a.n,triggerProbability:a.bonuses/a.n,averageFs:a.fs/a.bonuses};
};
const empty=()=>({n:0,sum:0,sq:0,base:0,feature:0,bonuses:0,fs:0,caps:0,maxWin:0,bonusLengthCounts:{}});
const runs=[],total=empty();
for(const seed of seeds){
 const rng=mulberry32(seed),a=empty();
 for(let i=0;i<n;i++){
  const r=engine21Spin('10-big-bass-bonanza',rng,1,{light:true}),v=r.totalWin;
  a.n++;a.sum+=v;a.sq+=v*v;a.base+=r.baseWin;a.feature+=r.featureWin;a.bonuses+=!!r.fs;a.fs+=r.fs?.played||0;a.caps+=r.maxWinReached;a.maxWin=Math.max(a.maxWin,v);
  if(r.fs)a.bonusLengthCounts[r.fs.played]=(a.bonusLengthCounts[r.fs.played]||0)+1;
 }
 for(const k of ['n','sum','sq','base','feature','bonuses','fs','caps'])total[k]+=a[k];total.maxWin=Math.max(total.maxWin,a.maxWin);
 for(const [k,v]of Object.entries(a.bonusLengthCounts))total.bonusLengthCounts[k]=(total.bonusLengthCounts[k]||0)+v;
 runs.push({seed,...summary(a)});
}
console.log(JSON.stringify({note:'Local estimated sampler only, not recovered provider RTP. Normal CI is an approximation for high-variance returns. Fresh RNG seeds are NOT an independent provider-data holdout.',model:F.version,seeds,runs,total:summary(total)},null,2));
