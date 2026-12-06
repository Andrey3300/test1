// Own event frequencies. Nominals/collection rules from the bundled native help.
// Profiles bound event counts BEFORE drawing symbols; no payout rescaling/clipping/rejection.
export const TREASURY_RULES=Object.freeze({version:'royal-treasury-rules-v2',maxWinX:2500,
 values:[1,2,5,10,15,25,50,150],valueWeights:[5000,2400,1400,700,300,140,50,10],
 familyWeights:[9880,100,20],initialCollectors:[90,9,1],extraWaves:[40,35,20,5],
 ultraCounts:[98,2],ultraExtraRegular:[1,1],twoCollectorExtras:[50,25,15,10]});
export const GENERATOR_SLOT=72;
const gcd=(a,b)=>b?gcd(b,a%b):a;
export const Q=(a,b=1n)=>{a=BigInt(a);b=BigInt(b);const g=gcd(a,b);return[a/g,b/g];};
export const add=(a,b)=>Q(a[0]*b[1]+b[0]*a[1],a[1]*b[1]),mul=(a,b)=>Q(a[0]*b[0],a[1]*b[1]),sub=(a,b)=>add(a,[-b[0],b[1]]),div=(a,b)=>mul(a,[b[1],b[0]]);
export function treasuryMoments(){const R=TREASURY_RULES,mu=Q(R.values.reduce((s,v,i)=>s+v*R.valueWeights[i],0),10000),m2=Q(R.values.reduce((s,v,i)=>s+v*v*R.valueWeights[i],0),10000),variance=sub(m2,mul(mu,mu));let mean=Q(0),second=Q(0);
 function term(p,a,b,constant=0){const m=add(mul(mu,Q(a)),Q(constant)),s=add(mul(variance,Q(b)),mul(m,m));mean=add(mean,mul(p,m));second=add(second,mul(p,s));}
 for(let k=1;k<=3;k++)for(let n=0;n<=3;n++){
  const p=mul(Q(R.initialCollectors[k-1],100),Q(R.extraWaves[n],100));
  function walk(j,cur,a,b,prob){if(j===n){term(prob,a,b);return;}if(cur===3)walk(j+1,3,a+3,b+9,prob);else{walk(j+1,cur,a+cur,b+cur*cur,mul(prob,Q(3,4)));walk(j+1,cur+1,a+cur+1,b+(cur+1)**2,mul(prob,Q(1,4)));}}
  walk(0,k,2*k,2*k*k,mul(p,Q(R.familyWeights[0],10000)));
 }
 for(let u=1;u<=2;u++)for(let extra=0;extra<=1;extra++)term(mul(Q(R.familyWeights[1],10000),mul(Q(R.ultraCounts[u-1],100),Q(1,2))),2+extra,2+extra,1000*u);
 for(let mask=0;mask<16;mask++){const x=2*(1150+R.twoCollectorExtras.reduce((s,v,i)=>s+((mask>>i)&1)*v,0)),p=Q(R.familyWeights[2],160000);mean=add(mean,mul(p,Q(x)));second=add(second,mul(p,Q(x*x)));}
 return{meanX:mean,secondX:second,meanCredits:mul(mean,Q(5)),secondCredits:mul(second,Q(25))};
}
