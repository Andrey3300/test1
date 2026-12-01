// Explicit independent local estimates. Native strips/paytable are known, but
// stop weights, modifiers, money weights and feature chances are NOT recovered.
// No account, balance, outcome-history or live target-RTP input is used.
export const SPLASH_FREQUENCIES=Object.freeze({
 scatterStopWeight:.193, fishermanStopWeight:.125,
 baseHookChance:.06, baseDownChance:.22, downContinueChance:1,
 freeHookChance:.025, freeDynamiteChance:.08, freeBazookaChance:.035,
 extraFeatureFactor:2,
 modifiers:Object.freeze({mm:.18,l2:.10,md:.20,mf:.15,fs:.12}),
 fishValues:Object.freeze([20,50,100,150,200,250,500,1000,2000,5000]),
 fishWeights:Object.freeze([65,20,10,2.5,1.2,.8,.35,.1,.04,.01]),
 purchaseScatterWeights:Object.freeze([.94,.055,.005]),
 purchaseHookChance:.18,
});
