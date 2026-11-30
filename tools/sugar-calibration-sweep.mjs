// Exploratory local frequency sweep; does not change production parameters.
import{mulberry32}from'../lib/engine21.js';
import{sugarRound,sugarCycle}from'../lib/sugar21.js';
const n=Number(process.argv[2]||10000);
for(const superMode of [false,true])for(const weight of superMode?[2.45,2.5,2.55]:[2.62,2.65,2.68]){
 const rng=mulberry32(8675309);let sum=0,sum2=0,caps=0;
 for(let i=0;i<n;i++){
  const r=sugarCycle(ctx=>sugarRound(rng,1,{...ctx,light:true},ctx.free?{draw:()=>{
   if(rng()<.009)return 1;const x=rng()*(6+weight);return x<6?Math.floor(x)+3:9;
  }}:{}),1,{forceFs:true,purchaseType:superMode?1:0,light:true});
  sum+=r.totalWin;sum2+=r.totalWin**2;caps+=r.maxWinReached?1:0;
 }
 const mean=sum/n,se=Math.sqrt((sum2/n-mean**2)/n);
 console.log(JSON.stringify({superMode,weight,n,mean,ci:[mean-1.96*se,mean+1.96*se],caps}));
}
