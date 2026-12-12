// Hot Hot Fruit: calibrated COMPLETE observed cycles, not provider RNG/reels.
// Outcomes stay internally consistent; never fit a scene to an unrelated win.
import fs from 'node:fs';import crypto from 'node:crypto';
const source=fs.readFileSync(new URL('./hot-observed21.json',import.meta.url));export const HOT_DATA=JSON.parse(source);
const F=JSON.parse(fs.readFileSync(new URL('./hot-frequencies21.json',import.meta.url)));
const shaMatch=(buf,exp)=>{const h=crypto.createHash('sha256').update(buf).digest('hex');return h===exp||(buf.includes(13)&&crypto.createHash('sha256').update(buf.toString('utf8').replace(/\r\n/g,'\n')).digest('hex')===exp);};
if(!shaMatch(source,F.sourceSha256)||F.cycleCount!==HOT_DATA.cycles.length)throw Error('Hot frequency/source mismatch');
const cycleWeights=Object.freeze(HOT_DATA.cycles.map(c=>c.frames.some(f=>f.wincash>0)?F.positiveCycleWeight:F.zeroCycleWeight));
if(cycleWeights.some(w=>!Number.isSafeInteger(w)||w<=0))throw Error('Invalid Hot weights');
let totalWeight=0;const cumulativeWeights=Object.freeze(cycleWeights.map(w=>totalWeight+=w));if(!Number.isSafeInteger(totalWeight))throw Error('Invalid Hot weight total');
export const HOT_DISTRIBUTION=Object.freeze({...F,cycleWeights,cumulativeWeights,totalWeight});
export const hotCash=n=>Math.round((n+Number.EPSILON)*100)/100;
export const HOT_COINS=Object.freeze([.01,.02,.05,.1,.2,.5,1,2,5,10,20]),HOT_LEVELS=Object.freeze([1,2,5,7,10]);
export const hotBetAllowed=bet=>typeof bet==='number'&&Number.isFinite(bet)&&HOT_COINS.some(c=>HOT_LEVELS.some(l=>Math.abs(bet-c*l*15)<1e-9));
function options(body){if(body.buy||body.purchase||body.ante||body.fs||body.forceFs||body.featureBuy||body.superBet||['fsIndex','win','ind','profile','scenario','sampleIndex'].some(k=>body[k]!==undefined)||body.purchaseType!==undefined&&body.purchaseType!==0||body.lines!==undefined&&body.lines!==15)throw Object.assign(Error('Hot has no purchase/ante/forced outcome'),{status:400});}
export function hotStake(body){
 options(body);const coin=HOT_COINS.find(c=>typeof body.coinValue==='number'&&Math.abs(c-body.coinValue)<1e-9);
 if(!coin||!HOT_LEVELS.includes(body.betLevel)||body.numLines!==15||typeof body.bet!=='number'||!Number.isFinite(body.bet)||Math.abs(body.bet-coin*body.betLevel*15)>1e-9)throw Object.assign(Error('Invalid native Hot stake'),{status:400});
 return {coinValue:coin,betLevel:body.betLevel,numLines:15,bet:hotCash(body.bet)};
}
export function hotPick(n){if(typeof n!=='number'||!(n>=0&&n<1))throw RangeError('Invalid Hot RNG');const ticket=Math.floor(n*totalWeight);let lo=0,hi=cumulativeWeights.length-1;while(lo<hi){const mid=(lo+hi)>>>1;if(ticket<cumulativeWeights[mid])hi=mid;else lo=mid+1;}return lo;}
const amounts=new Set('wincash totalwincash linewinscash scatterwinscash cascadetotalwincash'.split(' '));
function scale(v,ratio){if(Array.isArray(v))return v.map(x=>scale(x,ratio));if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,amounts.has(k)&&typeof x==='number'?hotCash(x*ratio):scale(x,ratio)]));return v;}
function round(p,i){return {mode:i?'fs':'base',fsIndex:i,fsTotal:p.numfreegames||p.winfreegames||0,grid:p.reels.map(c=>c.map(s=>String(s.symbolid))),win:p.wincash,
 wins:(p.linewins||[]).map(w=>({line:w.paylineindex-1,symbol:String(w.symbolid),pay:w.wincash,multiplier:w.multiplier,cells:w.winningwindows.map(c=>[c.reelindex,c.symbolindex])})),scatter:{count:0,cells:[],pay:p.scatterwinscash||0},
 hot:{reels:p.reels,virtualreels:p.virtualreels,locks:p.HotHotFruit_symbolLockMatrix||null,featureTriggered:!!p.featuretriggered,nextState:p.nextgamestate,gameDone:p.isgamedone}};}
export function hotCycle(c,bet,opts={}){
 if(!hotBetAllowed(bet))throw RangeError('Unsupported Hot stake');const frames=scale(c.frames,bet*100/c.stakeCents),totalWin=hotCash(frames.reduce((s,f)=>s+f.wincash,0)),feature=frames.length>1;
 return {stake:hotCash(bet),totalWin,baseWin:frames[0].wincash,featureWin:hotCash(totalWin-frames[0].wincash),fs:feature?{awarded:frames[0].winfreegames,played:frames.length-1,win:hotCash(totalWin-frames[0].wincash)}:null,
 rounds:opts.light?[]:frames.map(round),...(opts.light?{}:{nativeFrames:frames}),model:F.version,modelKind:F.kind,modelGrade:'approx',approximate:true,configuredRtpPct:F.targetRtpPct,modelMaxWinX:35,note:F.note};
}
export function hotSpin(rng,bet,opts={}){options(opts);return hotCycle(HOT_DATA.cycles[hotPick(rng())],bet,opts);}
