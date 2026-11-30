// Exploratory independent-cell base-frequency sweep, no production edits.
import{mulberry32}from'../lib/engine21.js';
import{sugarRound,sugarCycle}from'../lib/sugar21.js';
const n=Number(process.argv[2]||250000);
for(const weight of [2.65,2.7,2.75]){
 const rng=mulberry32(8675309);let sum=0,sum2=0,base=0,triggers=0;
 for(let i=0;i<n;i++){
  const r=sugarCycle(ctx=>sugarRound(rng,1,{...ctx,light:true},!ctx.free?{draw:()=>{
   if(rng()<.005)return 1;const x=rng()*(6+weight);return x<6?Math.floor(x)+3:9;
  }}:{}),1,{light:true});
  sum+=r.totalWin;sum2+=r.totalWin**2;base+=r.baseWin;triggers+=!!r.fs;
 }
 const mean=sum/n,se=Math.sqrt((sum2/n-mean**2)/n);
 console.log(JSON.stringify({weight,n,mean,ci:[mean-1.96*se,mean+1.96*se],base:base/n,triggerRate:triggers/n}));
}
