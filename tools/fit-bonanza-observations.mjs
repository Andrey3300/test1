// Descriptive structural counts only: no winnings, return or target in this fit.
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const raw=fs.readFileSync(new URL('../reports/bonanza-fix-2026-11-29/recording.json',import.meta.url));
const es=JSON.parse(raw).entries,D=JSON.parse(fs.readFileSync(new URL('../lib/bonanza-data21.json',import.meta.url)));
const regular=()=>Array.from({length:5},()=>Array(13).fill(0));
const out={source:'756 paid cycles / 100 FS, structural counts only. No return fitting.',recordingSha256:crypto.createHash('sha256').update(raw).digest('hex'),paid:0,free:0,baseSetCounts:[0,0,0],baseScatterMasks:Array.from({length:3},()=>Array(32).fill(0)),baseRegular:regular(),freeRegular:regular(),baseFishValues:{},freeFishValues:{},collectedFishValues:{},freeRolePairs:{},batchCollectorCounts:{},collectorCountsByBatchOffset:Array(10).fill(0),freeFishPositions:Array(15).fill(0),freeCollectorPositions:Array(15).fill(0),compatibility:{base:{columns:0,matches:0},free:{columns:0,matches:0}}};
let free=false,batchCollectors=0,batchOffset=0;
const add=(o,k)=>o[k]=(o[k]||0)+1;
for(const [i,e]of es.entries()){
 assert.equal(e.sequence,i+1);assert.equal(e.httpStatus,200);assert.ok(!e.responseUnavailable);
 if(e.action!=='doSpin')continue;
 const r=e.response,flat=r.s.split(',').map(Number),set=Number(r.reel_set),kind=free?'free':'base';
 assert.equal(flat.length,15);assert.ok(flat.every(s=>s>=1&&s<=12));
 out[free?'free':'paid']++;
 for(let c=0;c<5;c++){
  const strip=D.reelSets[set][c];out.compatibility[kind].columns++;
  if(strip.some((_,i)=>flat[c]===strip[i]&&flat[c+5]===strip[(i+1)%strip.length]&&flat[c+10]===strip[(i+2)%strip.length]))out.compatibility[kind].matches++;
 }
 if(!free){
  assert.ok(set<3);out.baseSetCounts[set]++;
  let mask=0;flat.forEach((s,p)=>{if(s===1)mask|=1<<(p%5)});out.baseScatterMasks[set][mask]++;
 }else{
  assert.equal(set,3);const n=flat.filter(s=>s===2).length,f=flat.filter(s=>s===7).length;
  add(out.freeRolePairs,`${n},${f}`);
  batchCollectors+=n;out.collectorCountsByBatchOffset[batchOffset]+=n;batchOffset++;
  if(r.fsmore||'fs_total'in r){add(out.batchCollectorCounts,batchCollectors);batchCollectors=0;batchOffset=0;}
  flat.forEach((s,p)=>{if(s===2)out.freeCollectorPositions[p]++;if(s===7)out.freeFishPositions[p]++;});
 }
 for(let p=0;p<15;p++)if(![1,2].includes(flat[p])&&(!free||flat[p]!==7))out[free?'freeRegular':'baseRegular'][p%5][flat[p]]++;
 const mo=(r.mo||'').split(',').map(Number),types=(r.mo_t||'').split(',');
 for(let p=0;p<mo.length;p++)if(types[p]==='v'){
  add(out[free?'freeFishValues':'baseFishValues'],mo[p]);if(free&&flat.includes(2))add(out.collectedFishValues,mo[p]);
 }
 if(!free&&'fs'in r)free=true;
 if('fs_total'in r)free=false;
}
assert.equal(free,false);assert.equal(out.paid,756);assert.equal(out.free,100);
fs.writeFileSync(new URL('../lib/bonanza-observed21.json',import.meta.url),JSON.stringify(out,null,2)+'\n');
console.log(JSON.stringify(out,null,2));
