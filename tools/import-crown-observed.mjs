// Import only reviewed SCJSlot paid scenes; never commit the uploaded envelope.
import fs from 'node:fs';import assert from 'node:assert/strict';import {pathToFileURL}from 'node:url';
const int=n=>Number.isSafeInteger(n)&&n>=0;
const keys=(o,allowed)=>{assert.ok(o&&typeof o==='object'&&!Array.isArray(o));for(const k of Object.keys(o))assert.ok(allowed.includes(k),'Unsupported scene field');};
function scene(raw){
 keys(raw,['reels','lines','scatters','expand','specialExpand','gambles','freespins','jackpot','gameCommand']);
 assert.equal(raw.gameCommand,'bet');assert.ok(int(raw.gambles)&&raw.gambles<=4);assert.equal(raw.reels.length,25);assert.ok(raw.reels.every(n=>int(n)&&n<=10));assert.equal(raw.freespins,0);assert.equal(raw.jackpot,false);assert.equal(raw.specialExpand.length,0);
 for(const k of ['expand','specialExpand'])assert.ok(Array.isArray(raw[k])&&raw[k].every(int));
 const lines=raw.lines.map(l=>{keys(l,['line','winAmount','cells','freespins','card']);assert.ok(int(l.line)&&l.line<10&&int(l.card)&&l.card<=10&&int(l.winAmount));assert.equal(l.freespins,0);assert.ok(l.cells.length%2===0&&l.cells.every((n,i)=>int(n)&&n<(i%2?3:5)));return {line:l.line,winAmount:l.winAmount,cells:[...l.cells],freespins:0,card:l.card};});
 const scatters=raw.scatters.map(l=>{keys(l,['cells','winAmount','freespins']);assert.ok(int(l.winAmount));assert.equal(l.freespins,0);assert.ok(l.cells.length%2===0&&l.cells.every((n,i)=>int(n)&&n<(i%2?3:5)));return {cells:[...l.cells],winAmount:l.winAmount,freespins:0};});
 return {reels:[...raw.reels],lines,scatters,expand:[...raw.expand],specialExpand:[],gambles:raw.gambles,freespins:0,jackpot:false,gameCommand:'bet'};
}
export function importCrown(x){
 assert.equal(x.format,'shining-crown-intake/v1');assert.ok(x.entries.length>0);const streams=new Map();
 for(const e of x.entries){assert.equal(e.transport,'websocket');assert.ok(Number.isSafeInteger(e.connection));if(!streams.has(e.connection))streams.set(e.connection,[]);streams.get(e.connection).push(e);}
 const cycles=[];let ignoredStarterScenes=0;
 const action=d=>d.complex?.gameCommand??d.gameCommand??d.command;
 for(const entries of streams.values()){
  let pending=null,open=null;
  for(const e of entries){const d=e.data,a=action(d);
   if(a===undefined){assert.equal(e.direction,'response');ignoredStarterScenes++;continue;}
   assert.ok(['bet','collect'].includes(a),'Unreviewed command');
   if(e.direction==='request'){assert.equal(pending,null,'Overlapping request');if(a==='bet')assert.equal(open,null,'Unsettled win');pending=d;continue;}
   assert.equal(e.direction,'response');assert.ok(pending,'Orphan reply');assert.equal(action(pending),a);
   if(a==='bet'){
    assert.ok(int(pending.bet)&&pending.bet>0);const complex=scene(d.complex);assert.ok(int(d.winAmount));assert.equal(d.winAmount,[...complex.lines,...complex.scatters].reduce((s,l)=>s+l.winAmount,0));
    const cycle={stakeUnits:pending.bet,winUnits:d.winAmount,scene:complex};
    if(d.state==='idle')cycles.push(cycle);else{assert.equal(d.state,'gamble');assert.ok(d.winAmount>0);open=cycle;}
   }else{assert.ok(open);assert.equal(d.winAmount,open.winUnits);assert.equal(d.state,'idle');cycles.push(open);open=null;}
   pending=null;
  }
  assert.equal(pending,null,'Unanswered request');assert.equal(open,null,'Unsettled win');
 }
 assert.equal(cycles.length,x.stats.betRequests);return {version:'crown-observed-scenes-v1',kind:'calibrated-empirical-replay',note:'Reviewed coherent paid scenes only. No original provider probabilities, unseen jackpot, gamble or rare tail. Startup scenes omitted. Idle positive win closes without collect.',ignoredStarterScenes,cycles};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){assert.ok(process.argv[2],'Pass sanitized capture');const out=importCrown(JSON.parse(fs.readFileSync(process.argv[2])));fs.writeFileSync('lib/crown-observed21.json',JSON.stringify(out)+'\n');console.log({cycles:out.cycles.length,ignoredStarterScenes:out.ignoredStarterScenes});}
