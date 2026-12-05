// Local reviewed fixtures + latest cumulative cleaned pilot, never raw HAR.
import fs from 'node:fs';import vm from 'node:vm';import crypto from 'node:crypto';import assert from 'node:assert/strict';import{pathToFileURL}from'node:url';
const A=v=>Array.isArray(v)?v:v==null?[]:[v];
export function importEruption(pilot){
 const localBytes=fs.readFileSync('games/21-cash-eruption/offline/mock-data.json'),local=JSON.parse(localBytes);
 const core=vm.runInNewContext(fs.readFileSync('tools/cash-eruption-har-sanitizer/core.js','utf8')+';CashEruptionHarSanitizer',{TextDecoder,Uint8Array,atob,URLSearchParams});
 function clean(g){const out=core.extract({log:{entries:[{response:{content:{text:JSON.stringify({RGSResponse:{GameLogicResponse:g}})}}}]}});assert.equal(out.output.stats.rejectedValues,0,'Unreviewed native value');const z=JSON.parse(JSON.stringify(out.output.entries[0].data));
  const strip=v=>{if(v&&typeof v==='object')for(const k of Object.keys(v)){if(k==='TransactionId')delete v[k];else strip(v[k]);}};strip(z);return z;}
 const cycles=[];
 function add(frames,origin){frames=frames.map(g=>clean(g));assert.equal(frames[0].OutcomeDetail.Stage,'BaseGame');assert.equal(frames.at(-1).OutcomeDetail.NextStage,'BaseGame');let prev='BaseGame';
  for(const [i,g]of frames.entries()){assert.equal(g.OutcomeDetail.Stage,prev);prev=g.OutcomeDetail.NextStage;assert.equal(Number(g.PatternSliderInput.BetPerPattern),6);assert.equal(Number(g.PatternSliderInput.PatternsBet),20);if(i<frames.length-1)assert.notEqual(prev,'BaseGame');}
  const winUnits=Number(frames.at(-1).OutcomeDetail.Payout);assert.ok(Number.isSafeInteger(winUnits)&&winUnits>=0&&winUnits%6===0);assert.equal(frames.reduce((s,g)=>s+Number(g.OutcomeDetail.Payout),0),winUnits);
  const kind=frames[0].OutcomeDetail.NextStage==='FreeSpin'?'free':frames.length>1?'cash':'base';
  cycles.push({origin,kind,stakeUnits:120,winUnits,frames});
 }
 for(const g of [...local.losses,...local.wins])add([g.RGSResponse.GameLogicResponse],'local-recording');
 for(const seq of [...local.cash,...local.free])add(seq.map(r=>r.RGSResponse.GameLogicResponse),'local-recording');
 assert.equal(pilot.format,'igt-cash-eruption-intake/v1');assert.equal(pilot.version,'cash-eruption-cleaner-3');assert.equal(pilot.stats.rejectedValues,0);assert.equal(pilot.stats.missingHttpGameReplies,0);assert.equal(pilot.stats.orphanHttpGameReplies,0);
 const pending=new Map();let open=null,count=0;
 for(const e of pilot.entries){if(e.direction==='request'){pending.set(e.sequence,e);continue;}if(e.kind!=='game')continue;const q=pending.get(e.replyTo);assert.ok(q&&q.data.ActionInput.Action==='play');pending.delete(e.replyTo);const g=e.data;assert.equal(g.OutcomeDetail.Stage,open?open.at(-1).OutcomeDetail.NextStage:'BaseGame');if(!open)open=[];open.push(g);if(g.OutcomeDetail.NextStage==='BaseGame'){add(open,'pilot-v3');count++;open=null;}}
 assert.equal(open,null);assert.equal(pending.size,0);assert.equal(count,17);
 // One transparent rule-constructed tail: the paytable screenshot's pattern.
 // Not an observed spin and NOT the maximum of the original game.
 const pattern=structuredClone(cycles.find(c=>c.kind==='base'&&c.winUnits>0).frames[0]);
 const symbols=Array.from({length:5},(_,c)=>Array(3).fill(c===0?'s01':'w01'));
 for(const p of pattern.PopulationOutcome){if(!['BaseGame.Reels','BaseGame.AdditionalReels'].includes(p['@name']))continue;p.Entry=symbols.map((col,c)=>({'@name':'Reel'+c,'@stripIndex':'0',Cell:col.map((symbol,r)=>({'@name':`L0C${c}R${r}`,'@stripIndex':String(r),'@usid':String(c*3+r+1),'#text':symbol}))}));}
 for(const p of pattern.PrizeOutcome){for(const k of ['@pay','@totalPay'])if(p[k]!=='')p[k]='0';delete p.Prize;}
 const total=n=>({'@betMultiplier':'1','@multiplier':'1','@name':'Total','@pay':String(n),'@payName':'','@position':'0','@symbolCount':'0','@totalPay':String(n),'@ways':'0'});
 for(const p of pattern.PrizeOutcome){if(['Game.Total','Game.Total.Partial','BaseGame.Lines'].includes(p['@name'])){p['@pay']=p['@totalPay']='120000';p.Prize=total(120000);}}
 const line=pattern.PrizeOutcome.find(p=>p['@name']==='BaseGame.Lines');line.Prize={'@betMultiplier':'120','@multiplier':'1','@name':'Line 1','@pay':'1000','@payName':'patternPay','@position':'0','@symbolCount':'15','@totalPay':'120000','@ways':'0'};
 for(const p of pattern.HighlightOutcome){delete p.Highlight;if(p['@name']==='BaseGame.Lines')p.Highlight={'@name':'Line 1','@type':'',Cell:symbols.flatMap((col,c)=>col.map((_,r)=>({'@name':`L0C${c}R${r}`,'@type':''})))};}
 for(const t of pattern.TriggerOutcome)delete t.Trigger;
 pattern.OutcomeDetail.Payout='120000';cycles.push({origin:'rule-constructed-paytable-pattern',kind:'pattern',stakeUnits:120,winUnits:120000,frames:[pattern]});
 return {version:'eruption-reviewed-cycles-v1',sourceLocalSha256:crypto.createHash('sha256').update(localBytes).digest('hex'),sourcePilotSha256:crypto.createHash('sha256').update(JSON.stringify(pilot)).digest('hex'),note:'Complete recorded cycles plus one explicitly constructed paytable pattern. Approximate finite support, NOT IGT math. No GRAND, unobserved retriggers or nested FS hold bonus generation.',cycles};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const pilot=JSON.parse(fs.readFileSync(process.argv[2]));const d=importEruption(pilot);fs.writeFileSync(process.argv[3]||'lib/eruption-observed21.json',JSON.stringify(d)+'\n');console.log(d.cycles.length,'cycles',Object.fromEntries(['base','cash','free','pattern'].map(k=>[k,d.cycles.filter(c=>c.kind===k).length])));}
