// Reproducible estimate of THIS approximate model, not provider RTP.
import {bookSpin}from '../lib/book21.js';import {mulberry32}from '../lib/engine21.js';
const n=Number(process.argv[2]||1000000),seed=Number(process.argv[3]||20261129);if(!Number.isInteger(n)||n<1||n>10000000)throw Error('Unsupported simulation count');
const rng=mulberry32(seed);let sum=0,sq=0,base=0,fs=0,bonuses=0,retriggered=0,max=0,hits=0,caps=0;
for(let i=0;i<n;i++){const r=bookSpin(rng,1,{light:true}),w=r.totalWin;sum+=w;sq+=w*w;base+=r.baseWin;fs+=r.fs?.played||0;bonuses+=!!r.fs;retriggered+=(r.fs?.played||0)>10;max=Math.max(max,w);hits+=w>0;caps+=r.maxWinReached?1:0;}
const mean=sum/n,se=Math.sqrt(Math.max(0,(sq-n*mean*mean)/(n-1))/n);
console.log(JSON.stringify({note:'Fixed observational approximation. No RTP fitting, no provider-RNG or exact-RTP claim. Identity-preserving v2: uniform selection affects expansion only; same estimated screen distribution in base/FS. No pooled selected-symbol overlay.',spins:n,seed,stake:1,returnPercent:100*mean,standardErrorPercentagePoints:100*se,approx95PercentInterval:[100*(mean-1.96*se),100*(mean+1.96*se)],baseReturnPercent:100*base/n,freeReturnPercent:100*(sum-base)/n,bonuses,freeSpins:fs,retriggeredCycles:retriggered,hitPercent:100*hits/n,maxCycleWinX:max,cappedCycles:caps},null,2));
