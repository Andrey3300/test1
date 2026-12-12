// Crown Coins / Endorphina. Own base-replay + rule-generated Treasury model, not provider RNG.
import {GENERATOR_SLOT}from './coins-treasury-rules21.js';
import {treasuryPlan,encodeTreasury}from './coins-treasury21.js';
import fs from'node:fs';import crypto from'node:crypto';
const bytes=fs.readFileSync(new URL('./coins-observed21.json',import.meta.url));export const COINS_DATA=JSON.parse(bytes);export const COINS_DISTRIBUTION=JSON.parse(fs.readFileSync(new URL('./coins-frequencies21.json',import.meta.url)));const F=COINS_DISTRIBUTION;
const normLf=b=>b.includes(13)?Buffer.from(b.toString('utf8').replace(/\r\n/g,'\n'),'utf8'):b;
const shaMatch=(buf,exp)=>{const h=crypto.createHash('sha256').update(buf).digest('hex');return h===exp||(buf.includes(13)&&crypto.createHash('sha256').update(normLf(buf)).digest('hex')===exp);};
const codeFiles=['./coins-treasury-rules21.js','./coins-treasury21.js'].map(p=>fs.readFileSync(new URL(p,import.meta.url)));
const digestList=list=>{const h=crypto.createHash('sha256');for(const b of list)h.update(b);return h.digest('hex');};
if(F.generatorCodeSha256!==digestList(codeFiles)&&F.generatorCodeSha256!==digestList(codeFiles.map(normLf)))throw Error('Coins generator frequency/code mismatch');
if(!shaMatch(bytes,F.sourceSha256)||F.weights.length!==COINS_DATA.cycles.length)throw Error('Coins source hash mismatch');let total=0;const cumulative=F.weights.map(w=>{if(!Number.isSafeInteger(w)||w<=0)throw Error('Invalid Coins weight');return total+=w;});if(total!==F.totalWeight||!Number.isSafeInteger(total))throw Error('Invalid Coins weight total');
export const COINS_BETS=Object.freeze(COINS_DATA.paytable.bets_set),COINS_DENOMS=Object.freeze(COINS_DATA.paytable.denoms_set.map(Number));export const coinsCash=x=>Math.round((x+Number.EPSILON)*100)/100;
export function coinsBetAllowed(bet){return typeof bet==='number'&&Number.isFinite(bet)&&bet<=Number(COINS_DATA.paytable.maxbet_in_money)&&COINS_BETS.some(b=>COINS_DENOMS.some(d=>Math.abs(bet-b*d*5)<1e-9));}
function options(o){if(['buy','purchase','ante','fs','forceFs','featureBuy','gamble'].some(k=>o[k]!==undefined&&o[k]!==false&&o[k]!==0)||['win','profile','scenario','sampleIndex','fsIndex','heapLevel','ind','bonusId','buyInId','mode','forceBonus'].some(k=>o[k]!==undefined)||o.purchaseType!==undefined&&o.purchaseType!==0||o.lines!==undefined&&o.lines!==5)throw Object.assign(Error('Crown Coins: no purchase, ante, gamble or forced outcomes'),{status:400});}
export function coinsStake(body){options(body);const b=body.betPerLine,d=body.denomination;if(!coinsBetAllowed(body.bet)||!COINS_BETS.includes(b)||!COINS_DENOMS.includes(d)||body.lines!==5||Math.abs(body.bet-b*d*5)>1e-9)throw Object.assign(Error('Invalid native Crown Coins stake'),{status:400});return{bet:coinsCash(body.bet),betPerLine:b,denomination:d,lines:5};}
export function coinsPick(n){if(typeof n!=='number'||!(n>=0&&n<1))throw RangeError('Invalid Coins RNG');const ticket=Math.floor(n*total);let lo=0,hi=cumulative.length-1;while(lo<hi){const mid=(lo+hi)>>>1;if(ticket<cumulative[mid])hi=mid;else lo=mid+1;}return lo;}
export function coinsSetHeap(x,level){if(!x||typeof x!=='object')return;if(x['@type']==='logic.api.paytable.slot.extensions.HeapExtensionState'){x.level=level;if(Array.isArray(x.levels))x.levels=x.levels.map(()=>level);}for(const v of Object.values(x))if(v&&typeof v==='object')coinsSetHeap(v,level);}
export function coinsCycle(c,stake,level=0,light=false){
 const {bet,betPerLine:b,denomination:d}=coinsStake(stake);if(!Number.isInteger(level)||level<0||level>8)throw RangeError('Invalid Coins heap');const first=c.frames[0].payload.data,slot=first.features[0],charge=slot.last_step?.reaction?.spin_result?.items?.some(i=>i.bonus_id==='HEAP_CHARGE');
 // Explicit model approximation: visual heap progression is independent of outcome probabilities.
 const nextLevel=Math.min(8,level+(charge?1:0)),win=coinsCash(c.winCredits*b*d),basic={stake:bet,totalWin:win,baseWin:c.kind==='base'?win:0,featureWin:c.kind==='treasury'?win:0,feature:c.kind,fs:null,heapBefore:level,heapAfter:nextLevel,configuredRtpPct:96.06,modelMaxWinX:2500,reportedProviderMaxX:2500,model:F.version,modelKind:F.kind,modelGrade:'approx',approximate:true,note:F.note,...(c.generated?{generated:light?{version:c.generated.version,family:c.generated.family}:c.generated}:{})};if(light)return{...basic,rounds:[]};
 const replies=structuredClone(c.frames);function adapt(x){if(!x||typeof x!=='object')return;
  for(const [key,v]of Object.entries(x)){
   if(key==='current_win'||key==='dropWin'){if(typeof v==='number')x[key]=v*b;}
   else if(key==='win'&&x['@type']==='logic.api.paytable.slot.spinresult.Spin_Result_Item'&&typeof v==='number')x[key]=v*b;
   else if(key==='betting_param')x[key]={'@type':'logic.api.gamelogic.slot.Slot_Betting_Parameters',denom:String(d),bet_per_line:b,num_of_lines:5,extra_bet:0,bonusId:'',buyInId:null};
   else if(v&&typeof v==='object')adapt(v);
  }
 }
 for(const r of replies){adapt(r.payload);coinsSetHeap(r.payload,nextLevel);}
 // Only first paid response carries previous heap state. Monetary Rabbits_Field wins
 // and reaction wins remain total-bet multipliers, never scaled by b or RTP.
 coinsSetHeap(replies[0].payload.data.features[0].prev_current_state,level);
 const grid=slot.last_step.reaction.spin_result.drum.map(col=>col.map(String));return{...basic,nativeReplies:replies,rounds:[{mode:'base',grid,win,wins:[],scatter:{count:0,cells:[],pay:0},coins:{kind:c.kind,heapBefore:level,heapAfter:nextLevel}}]};
}
export function coinsSpin(rng,bet,opts={}){options(opts);let stake=opts.stake;if(!stake){outer:for(const b of COINS_BETS)for(const d of COINS_DENOMS)if(Math.abs(b*d*5-bet)<1e-9){stake={bet,betPerLine:b,denomination:d,lines:5};break outer;}}if(!stake)throw RangeError('Unsupported Coins stake');return coinsDraw(rng,stake,0,!!opts.light);}

export function coinsDraw(rng,stake,level=0,light=false){const index=coinsPick(rng()),template=COINS_DATA.cycles[index];if(index!==GENERATOR_SLOT)return coinsCycle(template,stake,level,light);const plan=treasuryPlan(rng),c=light?{...template,winCredits:plan.winX*5,generated:{version:plan.version,family:plan.family}}:encodeTreasury(COINS_DATA.cycles.find(c=>c.kind==='treasury'&&c.origin==='pilot-v2'),plan);return coinsCycle(c,stake,level,light);}
