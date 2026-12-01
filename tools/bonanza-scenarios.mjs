// Direct engine hooks for deterministic protocol/render acceptance ONLY.
import {bonanzaRound,bonanzaCycle}from '../lib/bonanza21.js';
import {bonanzaReferenceBonus}from './bonanza-reference-replay.mjs';
const quiet=()=>[8,9,10,11,12,9,10,11,12,8,10,11,12,8,9];
export function bonanzaScenario(name,bet=1){
 if(name==='reference')return bonanzaReferenceBonus(0,bet);
 const g=quiet();g[0]=g[1]=g[2]=1;
 const base=bonanzaRound(()=>.5,bet,{}, {initialGrid:g});let n=0;
 return bonanzaCycle(base,ctx=>{
  const flat=quiet(),mo=Array(15).fill(0);flat[0]=2;flat[13]=flat[14]=7;
  mo[13]=mo[14]=name==='cap'?20000:20;
  if(name==='levels'&&n++%10>=4)flat[0]=8;
  if(!['cap','levels'].includes(name))throw Error('Unknown Bonanza scenario');
  return bonanzaRound(()=>.5,bet,ctx,{initialGrid:flat,money:mo});
 },bet);
}
