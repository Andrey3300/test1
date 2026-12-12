// User-calibrated frequencies of COMPLETE observed cycles. Not provider RNG/math.
// No payout multiplier, forced bonus, nearest-win scene or independent payout.
import fs from 'node:fs';
import crypto from 'node:crypto';
const source=fs.readFileSync(new URL('./walking-observed21.json',import.meta.url));
export const WALKING_DATA=JSON.parse(source);
const frequencies=JSON.parse(fs.readFileSync(new URL('./walking-frequencies21.json',import.meta.url)));
const shaMatch=(buf,exp)=>{const h=crypto.createHash('sha256').update(buf).digest('hex');return h===exp||(buf.includes(13)&&crypto.createHash('sha256').update(buf.toString('utf8').replace(/\r\n/g,'\n')).digest('hex')===exp);};
if(!shaMatch(source,frequencies.sourceSha256)||frequencies.cycleCount!==WALKING_DATA.cycles.length)throw Error('Walking frequency data does not match observed cycles');
const cycleWeights=Object.freeze(WALKING_DATA.cycles.map(c=>c.replies.some(r=>r.winAmount>0)?frequencies.positiveCycleWeight:frequencies.zeroCycleWeight));
if(cycleWeights.some(w=>!Number.isSafeInteger(w)||w<=0))throw Error('Invalid Walking frequency weight');
let cumulative=0;const cumulativeWeights=Object.freeze(cycleWeights.map(w=>cumulative+=w));
if(!Number.isSafeInteger(cumulative))throw Error('Invalid Walking frequency total');
export const WALKING_DISTRIBUTION=Object.freeze({...frequencies,cycleWeights,cumulativeWeights,totalWeight:cumulative});
export function walkingPick(n){
 if(!(n>=0&&n<1))throw RangeError('Invalid Walking RNG');
 const ticket=Math.floor(n*cumulative);let lo=0,hi=cumulativeWeights.length-1;
 while(lo<hi){const mid=(lo+hi)>>>1;if(ticket<cumulativeWeights[mid])hi=mid;else lo=mid+1;}return lo;
}
export const walkingCash=n=>Math.round((n+Number.EPSILON)*100)/100;
export const WALKING_BETS=Object.freeze([1,2,3,4,5,6,8,10,15,20,25,30,40,50,80,100,150,200,500,1000,1500,2000,3000,5000,7000,10000].map(x=>x/20));
export const walkingBetAllowed=n=>typeof n==='number'&&Number.isFinite(n)&&WALKING_BETS.some(v=>Math.abs(n-v)<1e-9);
export function walkingStake(body){
 if(!walkingBetAllowed(body.bet)||body.buy||body.purchase||body.ante||body.fs||body.forceFs||['fsIndex','win','ind','profile','scenario','sampleIndex','parameters'].some(k=>body[k]!==undefined)||body.purchaseType!==undefined&&body.purchaseType!==0)throw Object.assign(Error('Unsupported Walking stake/mode; normal test spins only'),{status:400});
 return {bet:walkingCash(body.bet)};
}
const amounts=new Set('stake stakeAmount betCost winAmount totalWinAmount featureWinAmount gameWinAmount playWinAmount payoutWinAmount'.split(' '));
function scale(v,ratio){
 if(Array.isArray(v))return v.map(x=>scale(x,ratio));
 if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,amounts.has(k)&&typeof x==='number'?Math.round(x*ratio):scale(x,ratio)]));
 return v;
}
function round(reply,i){
 const stack=reply.gameData.playStack,updates=stack.flatMap(p=>p.lastPlayInModeData?.slotsData?.actions||[]).flatMap(a=>a.transforms||[]).find(t=>t.ref==='spin')?.symbolUpdates||[];
 const grid=Array.from({length:5},()=>Array(3).fill(null));for(const s of updates)if(s.reelIndex<5&&s.positionOnReel<3)grid[s.reelIndex][s.positionOnReel]=String(s.symbol);
 return {mode:i?'fs':'base',grid,wins:[],win:reply.winAmount/100,walking:{native:true,playIndex:reply.gameData.playIndex,nextRound:reply.gameData.nextRound,playStack:stack}};
}
export function walkingCycle(cycle,bet,{light=false}={}){
 if(!walkingBetAllowed(bet))throw RangeError('Unsupported Walking stake');
 const replies=scale(cycle.replies,bet*100/cycle.stakeCents),totalWin=walkingCash(replies.reduce((s,r)=>s+r.winAmount,0)/100),feature=replies.length>1;
 return {stake:bet,totalWin,baseWin:replies[0].winAmount/100,featureWin:walkingCash(totalWin-replies[0].winAmount/100),fs:feature?{played:replies.length-1,awarded:replies.length-1,win:walkingCash(totalWin-replies[0].winAmount/100)}:null,
  rounds:light?[]:replies.map(round),...(light?{}:{nativeReplies:replies}),model:frequencies.version,modelGrade:'approx',approximate:true,modelKind:frequencies.kind,configuredRtpPct:frequencies.targetRtpPct,note:frequencies.note};
}
export function walkingSpin(rng,bet,opts={}){
 walkingStake({bet,...opts});
 return walkingCycle(WALKING_DATA.cycles[walkingPick(rng())],bet,opts);
}
