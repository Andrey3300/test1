// TEST-ONLY authoritative scenarios. Not imported by the server/production engine.
import {splashBase,splashRound,splashCycle} from '../lib/splash21.js';
import {mulberry32} from '../lib/engine21.js';
import {splashReferenceBonus} from './splash-reference-replay.mjs';
const quiet=()=>[8,9,10,11,12,9,10,11,12,8,10,11,12,8,9];
export function splashScenario(name,bet){
 if(name==='reference')return splashReferenceBonus(bet);
 const rng=mulberry32(888),flat=quiet();flat[0]=flat[6]=flat[12]=1;
 let base=splashBase(rng,bet,{}, {initialGrid:flat,feature:'none'});
 if(name==='down-retrigger'){
  const start=quiet();start[1]=start[2]=1;const finish=quiet();finish[4]=1;
  base=splashBase(rng,bet,{}, {initialGrid:start,feature:'down',downGrids:[quiet(),finish]});
  let i=0;
  return splashCycle(base,{l2:true,fs:true},ctx=>{
   const g=quiet();if(i<4||i===12){g[3]=2;g[7]=7;}
   i++;return splashRound(rng,bet,ctx,{initialGrid:g,feature:'none',money:g.map(s=>s===7?20:0)});
  },bet);
 }
 if(name==='cap'){
  const fish=quiet();fish[3]=2;fish[7]=7;
  return splashCycle(base,{l2:true},ctx=>splashRound(rng,bet,ctx,{initialGrid:fish,feature:'none',money:fish.map(s=>s===7?50000:0)}),bet);
 }
 if(name==='features'){
  let i=0;
  return splashCycle(base,{},ctx=>{
   const g=quiet();let hooks={initialGrid:g,feature:'none'};
   if(i===0){g[3]=2;hooks.feature='post_dynamite';}
   if(i===1){g[10]=2;const replacement=quiet();replacement[2]=replacement[4]=replacement[7]=7;hooks={initialGrid:g,feature:'post_bazooka',featureGrid:replacement};}
   if(i===2){g[4]=7;hooks.feature='post_hook';}
   i++;return splashRound(rng,bet,ctx,hooks);
  },bet);
 }
 throw Error('Unknown test scenario');
}
