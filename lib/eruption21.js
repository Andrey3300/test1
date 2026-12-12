// IGT Cash Eruption: explicit approximate finite whole-cycle model, not provider RNG.
import fs from 'node:fs';import crypto from 'node:crypto';
const bytes=fs.readFileSync(new URL('./eruption-observed21.json',import.meta.url));export const ERUPTION_DATA=JSON.parse(bytes);
export const ERUPTION_DISTRIBUTION=JSON.parse(fs.readFileSync(new URL('./eruption-frequencies21.json',import.meta.url)));
const shaMatch=(buf,exp)=>{const h=crypto.createHash('sha256').update(buf).digest('hex');return h===exp||(buf.includes(13)&&crypto.createHash('sha256').update(buf.toString('utf8').replace(/\r\n/g,'\n')).digest('hex')===exp);};
const F=ERUPTION_DISTRIBUTION;if(!shaMatch(bytes,F.sourceSha256)||F.weights.length!==ERUPTION_DATA.cycles.length)throw Error('Cash Eruption data hash mismatch');
let total=0;const cumulative=F.weights.map(w=>{if(!Number.isSafeInteger(w)||w<=0)throw Error('Invalid Cash weight');return total+=w;});if(total!==F.totalWeight||!Number.isSafeInteger(total))throw Error('Invalid Cash total weight');
export const ERUPTION_BETS=Object.freeze([1,2,3,4,5,6,7,8,9,10,15,20,25,30,40,50,70,90,120,160,200]);
export const eruptionCash=x=>Math.round((x+Number.EPSILON)*100)/100;
export const eruptionBetAllowed=bet=>typeof bet==='number'&&Number.isFinite(bet)&&ERUPTION_BETS.some(b=>Math.abs(bet-b/5)<1e-9);
function options(o){if(['buy','purchase','ante','fs','forceFs','featureBuy'].some(k=>o[k]!==undefined&&o[k]!==false&&o[k]!==0)||['win','profile','scenario','sampleIndex','fsIndex'].some(k=>o[k]!==undefined)||o.purchaseType!==undefined&&o.purchaseType!==0||o.lines!==undefined&&o.lines!==20)throw Object.assign(Error('Cash Eruption has no purchase, ante or forced outcomes'),{status:400});}
export function eruptionStake(body){options(body);if(!eruptionBetAllowed(body.bet)||!ERUPTION_BETS.includes(body.betPerPattern)||body.lines!==20||Math.abs(body.bet-body.betPerPattern/5)>1e-9)throw Object.assign(Error('Invalid native Cash Eruption stake'),{status:400});return {bet:eruptionCash(body.bet),betPerPattern:body.betPerPattern,lines:20};}
export function eruptionPick(n){if(typeof n!=='number'||!(n>=0&&n<1))throw RangeError('Invalid Cash RNG');const ticket=Math.floor(n*total);let lo=0,hi=cumulative.length-1;while(lo<hi){const mid=(lo+hi)>>>1;if(ticket<cumulative[mid])hi=mid;else lo=mid+1;}return lo;}
const BASE_BET=6,LINES=20;
function scaled(v,bet){if(v===''||v==null)return v;const n=Number(v)*bet/BASE_BET;if(!Number.isSafeInteger(n))throw Error('Non-integral native Cash amount');return String(n);}
const allPrizes=v=>v==null?[]:Array.isArray(v)?v:[v];
export function eruptionAdapt(g,bet){
  const o=g.OutcomeDetail;
  for(const k of ['Settled','Pending','Payout'])if(k in o)o[k]=scaled(o[k],bet);
  if(g.PatternSliderInput)g.PatternSliderInput.BetPerPattern=String(bet);
  for(const group of g.PrizeOutcome||[]){
   for(const k of ['@pay','@totalPay'])if(k in group)group[k]=scaled(group[k],bet);
   for(const prize of allPrizes(group.Prize)){
    const mult=Number(prize['@betMultiplier']||1);
    if('@totalPay' in prize)prize['@totalPay']=scaled(prize['@totalPay'],bet);
    // Pattern prize @pay is the unscaled line multiplier. Aggregate @pay is a credit amount.
    if('@pay' in prize && mult===1)prize['@pay']=scaled(prize['@pay'],bet);
    if(mult===BASE_BET)prize['@betMultiplier']=String(bet);
    else if(mult===BASE_BET*LINES)prize['@betMultiplier']=String(bet*LINES);
    if(typeof prize['@payName']==='string')prize['@payName']=prize['@payName'].replace(/\bBET 6\b/g,'BET '+bet);
   }
  }
  function changeWagers(x){
   if(Array.isArray(x)){for(const y of x)changeWagers(y);return}
   if(!x||typeof x!=='object')return;
   for(const [k,v] of Object.entries(x)){
    if(['@amount','@payout','@pending','@settled'].includes(k))x[k]=scaled(v,bet);
    else changeWagers(v);
   }
  }
  changeWagers(g.WagerOutcome||[]);
  // In the recorded bonus, some reel cells contain already-denominated fireball
  // values, while the similarly named *BG and *1 populations hold unscaled
  // pattern multipliers. Scale only the former, never symbols or reel indices.
  const cashValueList=v=>typeof v==='string'?v.split(',').map(s=>/^\d+$/.test(s)?scaled(s,bet):s).join(','):v;
  function scaleCellText(x){
   if(Array.isArray(x)){for(const y of x)scaleCellText(y);return}
   if(!x||typeof x!=='object')return;
   for(const [k,v] of Object.entries(x)){if(k==='#text')x[k]=cashValueList(v);else if(v&&typeof v==='object')scaleCellText(v)}
  }
  for(const p of g.PopulationOutcome||[]){
   const name=p['@name']||'';
   if(/^(?:BaseGame|FreeSpin)\.AdditionalReels2$/.test(name)||/^(?:FreeSpin)?CashEruption\.Reels$/.test(name)||/^(?:FreeSpin)?CashEruptionLoop\.(?:PositionsNew|FireBallValues)$/.test(name))scaleCellText(p.Entry);
  }
  for(const s of g.SymbolListOutcome||[]){
   if(!/^(?:FreeSpin)?CashEruption\.Reels\.FireballList$/.test(s['@name']||''))continue;
   for(const x of allPrizes(s.Symbol))if(x&&typeof x['@transforms']==='string')x['@transforms']=cashValueList(x['@transforms']);
  }
  // These maps are indexed by the line stake; values are reels/schemas/pay multipliers,
  // not money, and must remain unchanged. Prefer the recorded key if bet equals 1.
  for(const m of g.KeyValuePairOutcome||[]){
   if(!/BetReelSets|SchemaSet/.test(m['@name']||''))continue;
   let a=allPrizes(m.Mapping);if(!a.some(x=>x&&x['@key']==='6'))continue;
   if(Array.isArray(m.Mapping)&&bet===1)m.Mapping=m.Mapping.filter(x=>x['@key']!=='1');
   for(const x of allPrizes(m.Mapping))if(x&&x['@key']==='6')x['@key']=String(bet);
  }
  for(const t of g.TriggerOutcome||[]){
   for(const a of allPrizes(t.Trigger))if(a&&typeof a['@name']==='string')
    a['@name']=a['@name'].replace(/Bet6(?!\d)/g,'Bet'+bet).replace(/\bBET 6\b/g,'BET '+bet);
  }
 }
const A=allPrizes;
export function eruptionGrid(g){const stage=g.OutcomeDetail.Stage,name=stage==='CashEruptionBonus'?'CashEruption.CurrentReels':stage==='FreeSpin'?'FreeSpin.Reels':'BaseGame.Reels';const pop=A(g.PopulationOutcome).find(p=>p['@name']===name);return pop?A(pop.Entry).map(e=>A(e.Cell).map(c=>c['#text'])):null;}
function round(g){const o=g.OutcomeDetail;return {mode:o.Stage==='FreeSpin'?'fs':o.Stage==='CashEruptionBonus'?'cash':'base',grid:eruptionGrid(g),win:Number(o.Payout)/100,wins:[],scatter:{count:0,cells:[],pay:0},eruption:{stage:o.Stage,nextStage:o.NextStage,freeSpin:g.FreeSpinOutcome,ladders:g.LadderOutcome}};}
export function eruptionCycle(c,bet,opts={}){
 if(!eruptionBetAllowed(bet))throw RangeError('Unsupported Cash stake');const b=Math.round(bet*5),winUnits=c.winUnits*b/6;if(!Number.isSafeInteger(winUnits))throw Error('Nonintegral Cash cycle');
 const totalWin=winUnits/100,feature=c.frames.length>1;
 const basic={stake:eruptionCash(bet),totalWin,baseWin:feature?0:totalWin,featureWin:feature?totalWin:0,feature:c.kind,fs:c.kind==='free'?{awarded:6,played:c.frames.length-1,win:totalWin}:null,model:F.version,modelKind:F.kind,modelGrade:'approx',approximate:true,configuredRtpPct:96,modelMaxWinX:1000,note:F.note};
 if(opts.light)return {...basic,rounds:[]};
 const nativeReplies=structuredClone(c.frames);for(const g of nativeReplies)eruptionAdapt(g,b);
 return {...basic,nativeReplies,rounds:nativeReplies.map(round)};
}
export function eruptionSpin(rng,bet,opts={}){options(opts);return eruptionCycle(ERUPTION_DATA.cycles[eruptionPick(rng())],bet,opts);}
