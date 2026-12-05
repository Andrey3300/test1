// Offline audit of cleaner JSON, not an importer or provider-math estimator.
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const path=process.argv[2];assert.ok(path,'Usage: node tools/audit-cash-intake.mjs <cleaned.json>');
const raw=fs.readFileSync(path);assert.ok(raw.length<=128*1024*1024);
const d=JSON.parse(raw);assert.equal(d.format,'igt-cash-eruption-intake/v1');assert.ok(Array.isArray(d.entries));
const arr=v=>Array.isArray(v)?v:v==null?[]:[v];
const requests=new Map(),transitions=[],stakes=new Set();
let init=0,paytable=0,game=0,pairs=0,base=0,bonus=0,free=0,open=null,unpaired=0,missingSymbolCoordinates=0,postBonusBaseReplies=0;
const missingPopulationTexts={};
let autoSpin=null,denomination=null;const closedBonuses=[];
for(const e of d.entries){
 const g=e.data;
 if(e.direction==='request'){requests.set(e.sequence,e);continue;}
 if(e.kind==='init'){init++;continue;}
 if(e.kind==='paytable'){paytable++;autoSpin=g.AutoSpinInfo?.['@enable']==='True'||g.AutoSpinInfo?.['@enable']==='true';denomination=Number(arr(g.DenominationList?.Denomination)[0]?.['#text']);continue;}
 if(e.kind!=='game')continue;game++;
 const q=requests.get(e.replyTo);if(!q||q.data?.ActionInput?.Action!=='play')unpaired++;else{pairs++;requests.delete(e.replyTo);}
 const o=g.OutcomeDetail;assert.ok(o&&['BaseGame','CashEruptionBonus','FreeSpin'].includes(o.Stage));assert.ok(['BaseGame','CashEruptionBonus','FreeSpin'].includes(o.NextStage));
 const b=Number(g.PatternSliderInput?.BetPerPattern)*Number(g.PatternSliderInput?.PatternsBet);assert.ok(Number.isFinite(b)&&b>0);stakes.add(b);
 const payout=Number(o.Payout);assert.ok(Number.isFinite(payout)&&payout>=0);
 const state={sequence:e.sequence,stage:o.Stage,nextStage:o.NextStage,payoutUnits:payout};transitions.push(state);
 if(o.Stage==='BaseGame'){base++;if(closedBonuses.length)postBonusBaseReplies++;}else if(o.Stage==='CashEruptionBonus')bonus++;else free++;
 if(o.Stage==='BaseGame'&&o.NextStage!=='BaseGame'){assert.equal(open,null);open={triggerSequence:e.sequence,stage:o.NextStage,followingReplies:0,stakeUnits:b};}
 else if(open){open.followingReplies++;if(o.NextStage==='BaseGame'){closedBonuses.push({...open,endSequence:e.sequence,payoutUnits:payout,multiple:payout/open.stakeUnits});open=null;}}
 for(const p of arr(g.PopulationOutcome)){
  if(!['BaseGame.Reels','BaseGame.AdditionalReels','BaseGame.NextSchema','FreeSpin.NextSchema','CashEruptionLoop.PositionsNew','CashEruptionLoop.PositionsNew1'].includes(p['@name']))continue;
  for(const r of arr(p.Entry))for(const c of arr(r.Cell))if(typeof c['#text']!=='string')missingPopulationTexts[p['@name']]=(missingPopulationTexts[p['@name']]||0)+1;
 }
 for(const p of arr(g.SymbolListOutcome))for(const s of arr(p.Symbol))if(!s['@cellName'])missingSymbolCoordinates++;
}
console.log(JSON.stringify({sourceSha256:crypto.createHash('sha256').update(raw).digest('hex'),cleanerVersion:d.version,counts:{init,paytable,gameReplies:game,pairedHttpPlayReplies:pairs,unpairedGameReplies:unpaired,unansweredRequests:requests.size,baseStageStarts:base,cashBonusStageReplies:bonus,freeSpinStageReplies:free,postBonusBaseReplies},stakeUnits:[...stakes],denominationFromPaytable:denomination,autoSpinEnabledInPaytable:autoSpin,closedBonuses,openBonusAtEnd:open,missingSymbolCoordinates,missingPopulationTexts,lastTransition:transitions.at(-1),reportedLosses:{unknownFields:d.stats?.unknownFieldsRemoved,rejectedValues:d.stats?.rejectedValues},limits:['Counts are stage starts/messages, not an RTP estimate.','A return-stage response is not evidence of a following normal spin.','Removed values cannot be recovered from this cleaned JSON; reprocess the same original HAR.','Native prize subtotals and jackpots may overlap. Do not sum them as separate credits.']},null,2));
