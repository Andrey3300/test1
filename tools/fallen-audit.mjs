// Seeded estimate of THIS frozen model, not a provider RTP measurement.
import fs from 'node:fs';
import crypto from 'node:crypto';
import {fallenSpin,FALLEN_DATA} from '../lib/fallen21.js';
import {mulberry32} from '../lib/engine21.js';
const folder=new URL('../reports/fallen-fix-2026-11-29/',import.meta.url),frozen=JSON.parse(fs.readFileSync(new URL('frozen-model.json',folder)));
for(const [file,hash]of Object.entries(frozen.files))if(crypto.createHash('sha256').update(fs.readFileSync(new URL('../'+file,import.meta.url))).digest('hex')!==hash)throw Error('Frozen model changed: '+file);
const fresh=process.argv.includes('--fresh'),n=Number(process.env.FALLEN_AUDIT_N||100000),baseSeed=fresh?0x7f602e91:0x16da2e81;
const modes=[{name:'normal',cost:1,n:n*10,options:{}},...Array.from({length:9},(_,ind)=>({name:'enhanced-'+ind,cost:10,n,options:{enhanced:true,ind}})),...Array.from({length:9},(_,ind)=>({name:'purchase-'+ind,cost:100,n,options:{forceFs:true,fsSymbol:ind+3}}))];
const results=[];
for(const [i,mode]of modes.entries()){
 const seed=(baseSeed+i*0x9e3779b9)>>>0,rng=mulberry32(seed);let total=0,sum2=0,base=0,feature=0,hits=0,entries=0,fs=0,retriggers=0,maximum=0,caps=0;
 for(let k=0;k<mode.n;k++){
  const r=fallenSpin(rng,10,{...mode.options,light:true}),x=r.totalWin/10;total+=x;sum2+=x*x;base+=r.baseWin/10;feature+=r.featureWin/10;hits+=x>0?1:0;entries+=r.fs?1:0;fs+=r.fs?.played||0;retriggers+=r.fs?(r.fs.played-10)/10:0;maximum=Math.max(maximum,x);caps+=r.maxWinReached?1:0;
 }
 const mean=total/mode.n,sd=Math.sqrt((sum2-mode.n*mean*mean)/(mode.n-1)),se=sd/Math.sqrt(mode.n)/mode.cost;
 const row={mode:mode.name,seed,paidCycles:mode.n,costX:mode.cost,return:mean/mode.cost,approximate95ci:[mean/mode.cost-1.96*se,mean/mode.cost+1.96*se],sdPerCost:sd/mode.cost,baseReturn:base/mode.n/mode.cost,featureReturn:feature/mode.n/mode.cost,hitRate:hits/mode.n,bonusEntries:entries,freeSpins:fs,retriggers,maxObservedWinX:maximum,caps};results.push(row);console.log(mode.name,(100*row.return).toFixed(5)+'%', 'n='+mode.n);
}
fs.writeFileSync(new URL(fresh?'distribution-fresh.json':'distribution.json',folder),JSON.stringify({model:FALLEN_DATA.version,policy:'Fixed model, no retuning. Normal FS choices uniform 0..8 only for audit; native users choose. CI is Monte Carlo only, ignores model error. Finite observed role masks omit unobserved tails. SD is measured for this estimate, not confirmation of advertised Medium.',manifest:frozen.files,fresh,results},null,2)+'\n');
