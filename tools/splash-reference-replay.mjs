// TEST ONLY: regenerate the complete natural bonus from paid spin 556 of the
// unselected recording. No recorded payout is injected into the engine.
import fs from 'node:fs';
import {splashBase,splashRound,splashCycle} from '../lib/splash21.js';
import {mulberry32} from '../lib/engine21.js';
export const SAMPLE=JSON.parse(fs.readFileSync(new URL('../reports/splash-sample-1000-2026-11-29/recording.json',import.meta.url))).entries;
export function splashReferenceBonus(bet=160){
 const rng=mulberry32(20261129),baseResponse=SAMPLE.find(e=>e.sequence===680).response;
 const base=splashBase(rng,bet,{reelSet:Number(baseResponse.reel_set)}, {initialGrid:baseResponse.s.split(',').map(Number),feature:'none'});
 const frames=SAMPLE.filter(e=>e.action==='doSpin'&&e.sequence>=682&&e.sequence<=701);let i=0;
 return splashCycle(base,{md:true,mf:true},ctx=>{
  const r=frames[i++].response;
  return splashRound(rng,bet,{...ctx,reelSet:Number(r.reel_set)},{initialGrid:(r.is||r.s).split(',').map(Number),feature:r.stf?.split(':')[0]||'none',featureGrid:r.s.split(',').map(Number),money:r.mo?r.mo.split(',').map(Number):Array(15).fill(0)});
 },bet);
}
