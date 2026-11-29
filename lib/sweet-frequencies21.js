// Fixed estimated cell frequencies for the local Sweet demo. These are NOT
// provider reels or RNG. Only draws change; paytable amounts never get scaled.
export const SWEET_FREQUENCIES=Object.freeze({
  base:Object.freeze({weights:Object.freeze([1,1,1,1,1,1,2,2,3]),scatter:.0192,bomb:0}),
  ante:Object.freeze({weights:Object.freeze([.65,1,1,1,1,1,1,1,1]),scatter:.0279,bomb:0}),
  free:Object.freeze({weights:Object.freeze([1,1,1,1,1,1,2,2,3.5]),scatter:.025,bomb:.0525}),
  super:Object.freeze({weights:Object.freeze([1,1,1,1,1,1,2,2,3.5]),scatter:.025,bomb:.068}),
});
