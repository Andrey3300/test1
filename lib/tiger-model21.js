// Explicit local approximation: independent base cells + monotone hold/respin process.
// Analytic expectation, not provider strips/RNG or payout scaling. No captured scenes.
export const TIGER_PROFILE=Object.freeze({version:'tiger-independent-hold-v1',targetRtp:.9681,featureProbability:1/64,fillProbability:.3,initialMatchProbability:.2,initialWildProbability:.2,baseNonwildWeights:[491,556,526,772,1047,1243],featureWeights:[1,4,8,16,30,41],symbols:[2,3,4,5,6,7],pays:[100,25,10,8,5,3],lines:[[1,4,7],[0,3,6],[2,5,8],[0,4,8],[2,4,6]]});
const P=TIGER_PROFILE,pop=n=>{let c=0;while(n){n&=n-1;c++;}return c;};
export const TIGER_MASKS=P.lines.map(a=>a.reduce((m,i)=>m|1<<i,0));
const countLines=m=>TIGER_MASKS.reduce((n,l)=>n+((m&l)===l),0);
export function tigerFeatureExpectation(){
 const V=Array(512).fill(0),steps=Array(512).fill(0);V[511]=50;
 for(let m=510;m>=0;m--){const empty=511^m,n=pop(empty);V[m]=(1-P.fillProbability)**n*countLines(m);steps[m]=1;
  for(let a=empty;a;a=(a-1)&empty){const k=pop(a),q=P.fillProbability**k*(1-P.fillProbability)**(n-k),next=m|a;V[m]+=q*V[next];if(next!==511)steps[m]+=q*steps[next];}
 }
 let expected=0,expectedSteps=0,total=0;
 for(const line of TIGER_MASKS){const free=Array.from({length:9},(_,i)=>i).filter(i=>!(line&1<<i));
  for(const blank of free){const rest=free.filter(i=>i!==blank);
   for(const wild of[-1,...rest]){const qWild=wild===-1?1-P.initialWildProbability:P.initialWildProbability/5,other=rest.filter(i=>i!==wild);
    for(let a=0;a<1<<other.length;a++){let mask=line|(wild<0?0:1<<wild),k=0;for(let j=0;j<other.length;j++)if(a&1<<j){mask|=1<<other[j];k++;}const q=qWild/30*P.initialMatchProbability**k*(1-P.initialMatchProbability)**(other.length-k);expected+=q*V[mask];expectedSteps+=q*steps[mask];total+=q;}
   }
  }
 }
 const sum=P.featureWeights.reduce((a,b)=>a+b,0),meanPay=P.featureWeights.reduce((n,w,i)=>n+w*P.pays[i],0)/sum;
 return{normalizedLineUnits:expected,rtp:expected*meanPay/5,expectedSteps,totalProbability:total};
}
function lineMoments(probs){let winProbability=0,pay=0;const marginal=Array(7).fill(0),pays=[250,...P.pays];
 for(let a=0;a<7;a++)for(let b=0;b<7;b++)for(let c=0;c<7;c++){const non=[a,b,c].filter(x=>x!==0);if(non.some(x=>x!==non[0]))continue;const s=non[0]??0,q=probs[a]*probs[b]*probs[c];winProbability+=q;pay+=q*pays[s];marginal[a]+=q;}
 return{winProbability,pay,marginal};
}
export function tigerBaseExpectation(wild){const sum=P.baseNonwildWeights.reduce((a,b)=>a+b,0),probs=[wild,...P.baseNonwildWeights.map(w=>(1-wild)*w/sum)],m=lineMoments(probs),h=m.winProbability,conditional=m.marginal.map(v=>v/h),d=lineMoments(conditional).pay;
 // Rows are independent. Under three winning horizontals each diagonal samples
 // one independent marginal from each conditioned row. x10 adds nine line sums.
 return{rtp:(5*m.pay+9*(3*m.pay*h*h+2*h*h*h*d))/5,cellProbabilities:probs,horizontalHit:h};
}
export const TIGER_FEATURE_EXPECTATION=tigerFeatureExpectation();
let lo=0,hi=.3;for(let i=0;i<60;i++){const mid=(lo+hi)/2,rtp=(1-P.featureProbability)*tigerBaseExpectation(mid).rtp+P.featureProbability*TIGER_FEATURE_EXPECTATION.rtp;if(rtp<P.targetRtp)lo=mid;else hi=mid;}
export const TIGER_WILD_PROBABILITY=(lo+hi)/2;
export const TIGER_BASE_EXPECTATION=tigerBaseExpectation(TIGER_WILD_PROBABILITY);
export const TIGER_EXPECTED_RTP=(1-P.featureProbability)*TIGER_BASE_EXPECTATION.rtp+P.featureProbability*TIGER_FEATURE_EXPECTATION.rtp;
if(Math.abs(TIGER_EXPECTED_RTP-P.targetRtp)>1e-12)throw Error('Tiger model calibration outside range');
