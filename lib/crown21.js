// Amusnet Crown visual-client adapter with an explicit recorded-scene model.
// Calibrated frequencies, NOT recovered provider RNG/reels or target payout fitting.
import fs from 'node:fs';import crypto from 'node:crypto';
const bytes=fs.readFileSync(new URL('./crown-observed21.json',import.meta.url));export const CROWN_DATA=JSON.parse(bytes);
const F=JSON.parse(fs.readFileSync(new URL('./crown-frequencies21.json',import.meta.url)));
const shaMatch=(buf,exp)=>{const h=crypto.createHash('sha256').update(buf).digest('hex');return h===exp||(buf.includes(13)&&crypto.createHash('sha256').update(buf.toString('utf8').replace(/\r\n/g,'\n')).digest('hex')===exp);};
if(!shaMatch(bytes,F.sourceSha256)||F.cycleCount!==CROWN_DATA.cycles.length)throw Error('Crown frequency/source mismatch');
let totalWeight=0;const cycleWeights=Object.freeze(CROWN_DATA.cycles.map(c=>c.winUnits>0?F.positiveCycleWeight:F.zeroCycleWeight)),cumulativeWeights=Object.freeze(cycleWeights.map(w=>{if(!Number.isSafeInteger(w)||w<=0)throw Error('Invalid Crown weight');return totalWeight+=w;}));if(!Number.isSafeInteger(totalWeight))throw Error('Invalid Crown weight total');
export const CROWN_DISTRIBUTION=Object.freeze({...F,cycleWeights,cumulativeWeights,totalWeight});
export const CROWN_DENOMINATIONS=Object.freeze([1,10,20,50,100,500,1000]),CROWN_LEVELS=Object.freeze([1,2,3,5,10,20]);
export const crownCash=n=>Math.round((n+Number.EPSILON)*100)/100;
export const crownBetAllowed=bet=>typeof bet==='number'&&Number.isFinite(bet)&&CROWN_DENOMINATIONS.some(d=>CROWN_LEVELS.some(l=>Math.abs(bet-d*l/10)<1e-9));
function options(o){if(['buy','purchase','ante','fs','forceFs','featureBuy'].some(k=>o[k]!==undefined&&o[k]!==false&&o[k]!==0)||['win','profile','scenario','sampleIndex','fsIndex'].some(k=>o[k]!==undefined)||o.purchaseType!==undefined&&o.purchaseType!==0||o.lines!==undefined&&o.lines!==10)throw Object.assign(Error('Crown has no purchase, forced outcome, gamble or jackpot model'),{status:400});}
export function crownStake(body){options(body);if(!crownBetAllowed(body.bet)||!CROWN_DENOMINATIONS.includes(body.denomination)||body.lines!==10||!CROWN_LEVELS.some(l=>Math.abs(body.bet-body.denomination*l/10)<1e-9))throw Object.assign(Error('Invalid native Crown stake'),{status:400});return {bet:crownCash(body.bet),denomination:body.denomination,lines:10};}
export function crownPick(n){if(typeof n!=='number'||!(n>=0&&n<1))throw RangeError('Invalid Crown RNG');const ticket=Math.floor(n*totalWeight);let lo=0,hi=cumulativeWeights.length-1;while(lo<hi){const mid=(lo+hi)>>>1;if(ticket<cumulativeWeights[mid])hi=mid;else lo=mid+1;}return lo;}
const cells=a=>Array.from({length:a.length/2},(_,i)=>a.slice(i*2,i*2+2));
export function crownCycle(c,bet,opts={}){
 if(!crownBetAllowed(bet))throw RangeError('Unsupported Crown stake');const ratio=bet*100/c.stakeUnits,amount=n=>{const v=n*ratio;if(Math.abs(v-Math.round(v))>1e-6)throw Error('Nonintegral Crown native payout');return Math.round(v);};
 const scene=structuredClone(c.scene);for(const l of [...scene.lines,...scene.scatters])l.winAmount=amount(l.winAmount);
 // No unobserved gamble odds. Settle all wins directly (observed idle-win path).
 for(const l of scene.scatters){const symbols=cells(l.cells).map(([col,row])=>scene.reels[col*5+row+1]);if(!symbols.length||!symbols.every(x=>x===symbols[0]))throw Error('Inconsistent Crown scatter cells');l.scatterName=symbols[0];}
 scene.gambles=0;const wireWin=amount(c.winUnits),win=crownCash(wireWin/100);
 const grid=Array.from({length:5},(_,i)=>scene.reels.slice(i*5+1,i*5+4).map(String));
 const round={mode:'base',grid,win,wins:scene.lines.map(l=>({line:l.line,symbol:String(l.card),pay:crownCash(l.winAmount/100),cells:cells(l.cells)})),scatter:{count:scene.scatters.reduce((s,l)=>s+l.cells.length/2,0),cells:scene.scatters.flatMap(l=>cells(l.cells)),pay:crownCash(scene.scatters.reduce((s,l)=>s+l.winAmount,0)/100)},crown:{reels:scene.reels,expand:scene.expand,specialExpand:scene.specialExpand}};
 return {stake:bet,totalWin:win,baseWin:win,fs:null,rounds:opts.light?[]:[round],...(opts.light?{}:{nativeFrames:[{command:'bet',complex:scene,state:'idle',winAmount:wireWin,msg:'success'}]}),model:F.version,modelKind:F.kind,modelGrade:'approx',approximate:true,configuredRtpPct:96.37,modelMaxWinX:38,note:F.note};
}
export function crownSpin(rng,bet,opts={}){options(opts);return crownCycle(CROWN_DATA.cycles[crownPick(rng())],bet,opts);}
