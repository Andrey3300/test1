// Return-only audit: exact model payout cache and same native wallet HMAC/draw.
// No browser, SQLite writes or bankroll limit. Each paid cycle includes its bonus.
import fs from 'node:fs';import crypto from 'node:crypto';import assert from 'node:assert/strict';
import {WALKING_DATA as D,WALKING_DISTRIBUTION as F,walkingCycle,walkingSpin,walkingPick}from '../lib/walking21.js';import {fairRng}from '../lib/engines.js';
const spins=Number(process.env.SPINS||5000000),runs=Number(process.env.RUNS||3),bet=2,betCents=200;
assert.ok(Number.isSafeInteger(spins)&&spins>0&&spins<=20000000&&Number.isSafeInteger(runs)&&runs>0&&runs<=10);
const pool=D.cycles.map(c=>({cents:Math.round(walkingCycle(c,bet,{light:true}).totalWin*100),bonus:c.replies.length>1,steps:c.replies.length-1}));
const expectedPct=pool.reduce((s,c,i)=>s+c.cents*F.cycleWeights[i],0)/(F.totalWeight*betCents)*100;
assert.equal(expectedPct,F.targetRtpPct);
const report={model:F.version,kind:F.kind,bet,expectedPct,sourceSha256:F.sourceSha256,method:'Cached exact whole-cycle payouts; same nested HMAC/nonce path and exported weighted selector as native wallet. First1000 draws/run cross-checked with actual walkingSpin. No SQLite/browser/bankroll limit. 3m checkpoint is a prefix of5m, not additional spins.',runs:[]};
let aggregateWin=0;const start=Date.now();
for(let run=1;run<=runs;run++){
 const seed='walking-return-audit-fixed-seed-'+run,client='walking-return-audit',checkpoints=[];let wins=0,bonus=0,steps=0;
 for(let nonce=1;nonce<=spins;nonce++){
  const s=crypto.createHmac('sha256',seed).update(`walking-v1:${client}:${nonce}`).digest('hex'),n=fairRng(s,'walking-v1',0)(),c=pool[walkingPick(n)];
  if(nonce<=1000)assert.equal(Math.round(walkingSpin(()=>n,bet).totalWin*100),c.cents);
  wins+=c.cents;bonus+=Number(c.bonus);steps+=c.steps;
  if(nonce===3000000||nonce===spins)checkpoints.push({paidCycles:nonce,stakeCents:nonce*betCents,winCents:wins,returnPct:100*wins/(nonce*betCents),bonusCycles:bonus,bonusContinuations:steps});
 }
 aggregateWin+=wins;report.runs.push({seed,checkpoints});console.error('Walking return run',run,checkpoints.map(c=>[c.paidCycles,c.returnPct]));
}
report.aggregate={paidCycles:runs*spins,stakeCents:runs*spins*betCents,winCents:aggregateWin,returnPct:100*aggregateWin/(runs*spins*betCents)};
report.verifiedActualModelDraws=runs*Math.min(1000,spins);report.elapsedSeconds=(Date.now()-start)/1000;
if(process.env.OUTPUT)fs.writeFileSync(process.env.OUTPUT,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
