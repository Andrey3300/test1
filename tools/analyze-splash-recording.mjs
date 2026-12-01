// Read a previously sanitized, ordered recording. Never accepts/exports raw HAR.
// node tools/analyze-splash-recording.mjs <sanitized.json> <output.json>
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {splashLines,splashCash as cash} from '../lib/splash21.js';
const [input,output]=process.argv.slice(2);
assert.ok(input&&output,'Input sanitized JSON and output report paths required');
const data=JSON.parse(fs.readFileSync(input,'utf8'));
assert.equal(data.format,'pragmatic-game-extract/v1');
const entries=data.entries;
assert.ok(Array.isArray(entries)&&entries.length>0);
const money=n=>Number(String(n??0).replaceAll(',',''));
const counts=values=>values.reduce((o,v)=>(o[v]=(o[v]||0)+1,o),{});
const sum=values=>cash(values.reduce((a,b)=>a+b,0));
const wilson=(k,n)=>{
 const z=1.959963984540054,p=k/n,d=1+z*z/n,mid=(p+z*z/(2*n))/d;
 const half=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d;return [mid-half,mid+half];
};
const cycles=[],features=[],fsFrames=[],baseFrames=[],issues=[],checks={lineAwards:0,moneyCollections:0,transformationCells:0};
let current=null,previousSequence=0;
for(const e of entries){
 assert.equal(e.sequence,previousSequence+1,'Non-contiguous recording sequence');previousSequence=e.sequence;
 assert.equal(e.httpStatus,200);assert.ok(!e.responseUnavailable);assert.ok(e.response);
 const r=e.response,q=e.request||{};
 assert.ok(!('pur'in q)&&!('puri'in r)&&!('purtr'in r),'Purchase found');
 if(e.action==='doSpin'){
  if(!current){current={paidIndex:cycles.length+1,startSequence:e.sequence,phase:'base',base:[],free:[],bonus:null,collects:0};cycles.push(current);}
  assert.ok(['base','down','free'].includes(current.phase),'Unexpected spin');
  const free=current.phase==='free';
  assert.equal('fs'in r||'fs_total'in r,free,'FS fields disagree with action chain');
  const flat=r.s.split(',').map(Number);assert.equal(flat.length,15);assert.ok(flat.every(n=>Number.isInteger(n)&&n>=1&&n<=12));
  const stake=money(q.c)*money(q.l);assert.ok(stake>0);assert.equal(money(r.c)*money(r.l),stake);
  current.stake??=stake;assert.equal(current.stake,stake);
  const wins=splashLines(flat,stake);
  const captured=Object.entries(r).filter(([k])=>/^l\d+$/.test(k)).map(([,v])=>{const [line,pay,...cells]=v.split('~');return {line:Number(line),pay:money(pay),cells:cells.map(Number)};});
  assert.equal(wins.length,captured.length);
  for(const c of captured){const w=wins.find(w=>w.line===c.line);assert.ok(w);assert.equal(w.pay,c.pay);assert.deepEqual(w.cells.map(([c,r])=>r*5+c),c.cells);checks.lineAwards++;}
  const fishPay=money(r.mo_tw),mo=(r.mo||Array(15).fill(0).join(',')).split(',').map(Number),collectors=flat.filter(n=>n===2).length;
  if(r.mo_tw!==undefined){
   assert.equal(mo.length,15);assert.equal(money(r.mo_tv),sum(mo));
   // Observed mo_m is the aggregate collection multiplier, including multiple
   // fishermen. mo_c is 1 in this corpus, NOT the number of visible fishermen.
   assert.equal(fishPay,cash(sum(mo)*money(r.c)*money(r.mo_m??1)));checks.moneyCollections++;
  }
  assert.equal(money(r.w),sum([...wins.map(w=>w.pay),fishPay]),'Line + money payout mismatch');
  if(r.stf){
   const [type,parts]=r.stf.split(':'),before=r.is.split(',').map(Number),changes=parts.split(';').map(v=>{const [from,to,position]=v.split('~').map(Number);assert.equal(before[position],from);assert.equal(flat[position],to);return {from,to,position};});
   assert.deepEqual(before.flatMap((v,p)=>v===flat[p]?[]:[p]).sort((a,b)=>a-b),changes.map(c=>c.position).sort((a,b)=>a-b));
   checks.transformationCells+=changes.length;features.push({sequence:e.sequence,paidIndex:current.paidIndex,type,initial:before,final:flat,changes});
  }
  const frame={sequence:e.sequence,paidIndex:current.paidIndex,stake,flat,mo,response:r,collectors};
  (free?fsFrames:baseFrames).push(frame);(free?current.free:current.base).push(frame);
  const total=sum([...current.base,...current.free].map(f=>money(f.response.w)));
  assert.equal(money(r.tw),total,'Cycle cumulative payout mismatch');
  if(r.na==='b'){assert.ok(!free);current.phase='bonus';}
  else if(r.na==='c')current.phase='collect';
  else {assert.equal(r.na,'s');if(free)current.phase='free';else if('rs_p'in r)current.phase='down';else {current.endSequence=e.sequence;current.complete=true;current=null;}}
 }else if(e.action==='doBonus'){
  assert.equal(current?.phase,'bonus');assert.equal(q.ind,'0');current.bonus={sequence:e.sequence,initialFs:Number(r.fsmax),trail:r.trail};current.phase='free';
 }else if(e.action==='doCollect'){
  assert.equal(current?.phase,'collect');current.collects++;current.endSequence=e.sequence;current.complete=true;current=null;
 }else throw Error('Unexpected action '+e.action);
}
assert.equal(current,null,'Recording ends inside a paid cycle');
const bonuses=cycles.filter(c=>c.bonus),stakes=[...new Set(cycles.map(c=>c.stake))];
assert.equal(stakes.length,1,'This report requires a constant stake');const stake=stakes[0];
for(const c of bonuses){assert.equal(Number(c.free.at(-1).response.fs_total),c.free.length);assert.equal(money(c.free.at(-1).response.fswin_total),sum(c.free.map(f=>money(f.response.w))));}
const paidStake=stake*cycles.length,basePaid=sum(baseFrames.map(f=>money(f.response.w))),freePaid=sum(fsFrames.map(f=>money(f.response.w)));
const baseFirst=cycles.map(c=>c.base[0]),scatterCount=f=>f.flat.filter(s=>s===1).length;
const eligible=baseFirst.filter(f=>scatterCount(f)===2&&f.flat.every((s,p)=>s!==1||p<10));
const downCycles=cycles.filter(c=>c.base.length>1),indices=bonuses.map(c=>c.paidIndex);
const valueCounts=frames=>counts(frames.flatMap(f=>f.mo.filter(v=>v>0)));
const report={
 note:'Ordered user-supplied sanitized sample; no deduplication and no gameplay probability changes. Empirical returns are not theoretical/provider RTP.',
 integrity:{inputFormat:data.format,entries:entries.length,sequenceContinuous:true,httpErrors:0,missingOrUnreadableResponses:0,allCyclesComplete:true,purchases:0,actions:counts(entries.map(e=>e.action)),sanitizerStats:data.stats,omittedResponseFields:data.unknownFieldNames?.response||[]},
 counts:{paidCycles:cycles.length,baseScreens:baseFrames.length,extraDownRespinScreens:baseFrames.length-cycles.length,freeSpins:fsFrames.length,bonusEntrances:bonuses.length,downCycles:downCycles.length,downCyclesTriggeringBonus:downCycles.filter(c=>c.bonus).length,directBonusEntrances:bonuses.filter(c=>c.base.length===1).length,collectRequests:cycles.reduce((s,c)=>s+c.collects,0)},
 payouts:{coin:stake/10,stake,paidStake,basePaid,freePaid,totalPaid:cash(basePaid+freePaid),net:cash(basePaid+freePaid-paidStake),observedReturn:(basePaid+freePaid)/paidStake,baseContribution:basePaid/paidStake,freeContribution:freePaid/paidStake},
 bonusFrequency:{observed:bonuses.length/cycles.length,oneIn:cycles.length/bonuses.length,wilson95:wilson(bonuses.length,cycles.length),paidIndices:indices,gapsBetweenEntrances:indices.slice(1).map((n,i)=>n-indices[i]),averageFreeSpins:fsFrames.length/bonuses.length},
 base:{firstScreenScatters:counts(baseFirst.map(scatterCount)),reelSets:counts(baseFirst.map(f=>f.response.reel_set)),downEligibleFirstScreens:eligible.length,downStartsAmongEligible:downCycles.filter(c=>eligible.includes(c.base[0])).length,fishValues:valueCounts(baseFirst),cyclesWithPositiveBasePay:cycles.filter(c=>c.base.some(f=>money(f.response.w)>0)).length},
 free:{reelSets:counts(fsFrames.map(f=>f.response.reel_set)),fishValues:valueCounts(fsFrames),totalFishermen:fsFrames.reduce((s,f)=>s+f.collectors,0),screensWithFisherman:fsFrames.filter(f=>f.collectors>0).length,multipleFishermanScreens:fsFrames.filter(f=>f.collectors>1).map(f=>({sequence:f.sequence,visibleFishermen:f.collectors,mo_c:f.response.mo_c,mo_m:f.response.mo_m,mo_tv:f.response.mo_tv,mo_tw:f.response.mo_tw})),features:counts(features.filter(f=>fsFrames.some(g=>g.sequence===f.sequence)).map(f=>f.type))},
 bonuses:bonuses.map(c=>({paidIndex:c.paidIndex,startSequence:c.startSequence,entrySequence:c.base.at(-1).sequence,bonusSequence:c.bonus.sequence,endSequence:c.endSequence,viaDown:c.base.length>1,entryScatters:scatterCount(c.base.at(-1)),initialFs:c.bonus.initialFs,playedFs:c.free.length,trail:c.bonus.trail,win:sum(c.free.map(f=>money(f.response.w))),winX:sum(c.free.map(f=>money(f.response.w)))/stake,progress:c.free.map((f,i)=>({sequence:f.sequence,spin:i+1,fsmax:f.response.fsmax,fs_total:f.response.fs_total,accv:f.response.accv,accm:f.response.accm,mo_c:f.response.mo_c,mo_m:f.response.mo_m,collectors:f.collectors}))})),
 features,checks,
 limitations:['Only 6 bonus entrances: frequencies and modifier odds remain uncertain.','The recording is stated by the user to be 1000 consecutive ordinary spins; protocol confirms 1000 complete paid cycles, but sanitized data has no timestamps and cannot prove external selection independence.','Original fsmore was omitted by the older sanitizer; its value cannot be recovered.','Do not multiply native mo_m again by collector count when replaying provider fields.']
};
fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({counts:report.counts,payouts:report.payouts,bonusFrequency:report.bonusFrequency,base:report.base,free:report.free,checks},null,2));
