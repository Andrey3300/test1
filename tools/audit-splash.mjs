// Full independent cycles; never touches a wallet or database.
import{engine21Spin,mulberry32}from'../lib/engine21.js';
import{SPLASH_FREQUENCIES}from'../lib/splash-frequencies21.js';
import{describe}from'./audit-gates-matrix.mjs';
const natural=Number(process.argv[2]||250000),buys=Number(process.argv[3]||100000);
if(![natural,buys].every(x=>Number.isSafeInteger(x)&&x>0&&x<=2000000))throw Error('Invalid counts');
const seeds=process.env.SPLASH_AUDIT_SEEDS?process.env.SPLASH_AUDIT_SEEDS.split(',').map(Number):[20261130,11235813,7654321,445566];
if(seeds.length!==4||!seeds.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=0xffffffff)||new Set(seeds).size!==4)throw Error('Four distinct uint32 seeds required');
const reports=[];
for(const forceFs of[false,true]){
 const samples=[],perSeed=[];let triggers=0,fsPlayed=0,base=0,feature=0;
 for(const seed of seeds){
  const rng=mulberry32(seed),n=forceFs?buys:natural,start=samples.length;let tr=0;
  for(let i=0;i<n;i++){
   const r=engine21Spin('06-big-bass-splash',rng,1,{forceFs,light:true});
   if(!Number.isFinite(r.totalWin)||r.totalWin<0||r.totalWin>5000||Math.abs(r.totalWin-r.baseWin-r.featureWin)>1e-7)throw Error('Bad cycle');
   samples.push(r.totalWin);base+=r.baseWin;feature+=r.featureWin;if(r.fs){tr++;fsPlayed+=r.fs.played;}
  }
  triggers+=tr;perSeed.push({seed,...describe(samples.slice(start),forceFs?100:1),triggerRate:tr/n});
 }
 reports.push({mode:forceFs?'buy100':'natural',...describe(samples,forceFs?100:1),triggerRate:triggers/samples.length,averageFs:fsPlayed/(triggers||1),baseContribution:base/samples.length/(forceFs?100:1),featureContribution:feature/samples.length/(forceFs?100:1),perSeed});
 console.error(reports.at(-1).mode,reports.at(-1).returnPerCost);
}
console.log(JSON.stringify({note:'Native coin paytable/rules; frozen sample-smoothed symbolic grids and event/money weights. Not certified provider RTP or volatility. Normal CIs approximate.',frequencies:SPLASH_FREQUENCIES,reports},null,2));
