// Explicit local import of a v2 SANITIZED capture only. Never accepts/persists HAR,
// transport envelopes, startup credentials or original filenames.
import fs from 'node:fs';import assert from 'node:assert/strict';
const input=process.argv[2];assert.ok(input,'Pass a locally cleaned v2 JSON');
const x=JSON.parse(fs.readFileSync(input));assert.equal(x.version,'walking-cleaner-2-zlib');assert.equal(x.source,'har');
for(const k of ['packedFailures','emptyGameDataReplies','unmatchedGameResponses','unansweredGameRequests'])assert.equal(x.stats[k],0,k);
const requests=new Map(),cycles=[];let cycle=null;
for(const e of x.entries){
 const d=e.data,g=d.gameData;
 if(e.direction==='request'){requests.set(e.sequence,d);continue;}
 const req=requests.get(e.replyTo);if(!req||!g)continue;
 const id=req.gameData?.ID;if(![40021,48775].includes(id))continue;
 if(id===40021){assert.equal(cycle,null);assert.equal(req.betType,'default');assert.equal(req.featureType,'default');assert.equal(req.gameData.parameters,null);cycle={stakeCents:req.betCost,replies:[]};}
 assert.ok(cycle);assert.equal(g.stake,cycle.stakeCents);assert.ok(g.playStack?.length);
 // Copy reviewed game content only. References are local synthetic IDs in v2.
 const reply={gameData:structuredClone(g),stakeAmount:d.stakeAmount,betCost:d.betCost,winAmount:d.winAmount,betType:'default',gameRoundClosed:d.gameRoundClosed,featureType:'default',_type:'com.pt.casino.platform.game.GameCommand'};
 cycle.replies.push(reply);
 assert.equal(g.totalWinAmount,cycle.replies.reduce((s,r)=>s+r.winAmount,0));
 if(d.gameRoundClosed){assert.equal(g.nextRound,'BET_END_STATE_IDENTIFIER');cycles.push(cycle);cycle=null;}
}
assert.equal(cycle,null);assert.equal(cycles.length,x.stats.spinRequests);
const d={version:'walking-observed-cycles-v1',grade:'empirical-replay',note:'Uniform resampling of complete observed cycles, NOT recovered provider RNG, paytable evaluator or theoretical RTP. Legacy feature examples are not part of this distribution.',cycles};
fs.writeFileSync('lib/walking-observed21.json',JSON.stringify(d)+'\n');
const stake=cycles.reduce((s,c)=>s+c.stakeCents,0),win=cycles.reduce((s,c)=>s+c.replies.reduce((a,r)=>a+r.winAmount,0),0);
console.log(JSON.stringify({cycles:cycles.length,replies:cycles.reduce((s,c)=>s+c.replies.length,0),bonusCycles:cycles.filter(c=>c.replies.length>1).length,stakeCents:stake,winCents:win,sampleReturnPct:100*win/stake},null,2));
