// Test-only engine reconstruction of complete recorded cycles, never production RNG.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {bonanzaRound,bonanzaCycle,bonanzaCash as cash}from '../lib/bonanza21.js';
export const money=v=>Number(String(v??0).replaceAll(',',''));
export function bonanzaRecordedCycles(file=new URL('../reports/bonanza-fix-2026-11-29/recording.json',import.meta.url)){
 const data=JSON.parse(fs.readFileSync(file)),cycles=[];let current=null,free=false;
 assert.equal(data.format,'pragmatic-game-extract/v1');
 for(const [i,e]of data.entries.entries()){
  assert.equal(e.sequence,i+1);assert.equal(e.httpStatus,200);assert.ok(e.response&&!e.responseUnavailable);assert.ok(!('pur'in e.request));
  const r=e.response;
  if(e.action==='doInit')continue;
  if(e.action==='doSpin'){
   if(!current){current={paidIndex:cycles.length+1,base:e,free:[],frames:[],complete:false};cycles.push(current);}
   if(free)current.free.push(e);current.frames.push(e);
   assert.equal(r.s.split(',').length,15);if(!free&&'fs'in r)free=true;
   if('fs_total'in r)free=false;
   if(!free&&r.na==='s'){current.complete=true;current=null;}
  }else if(e.action==='doCollect'){assert.ok(current&&!free);current.complete=true;current=null;}
  else throw Error('Unexpected Bonanza action');
 }
 assert.equal(current,null,'Recording ends mid-cycle');return cycles;
}
export function bonanzaReferenceCycle(cycle,bet=160){
 const play=(e,ctx)=>{
  const r=e.response;return bonanzaRound(()=>.5,bet,{...ctx,reelSet:Number(r.reel_set)},{initialGrid:r.s.split(',').map(Number),money:(r.mo||Array(15).fill(0).join(',')).split(',').map(Number),sa:r.sa.split(',').map(Number),sb:r.sb.split(',').map(Number)});
 };
 let n=0;const out=bonanzaCycle(play(cycle.base,{}),ctx=>play(cycle.free[n++],ctx),bet);
 assert.equal(n,cycle.free.length);return out;
}
export function bonanzaReferenceBonus(index=0,bet=160){return bonanzaReferenceCycle(bonanzaRecordedCycles().filter(c=>c.free.length)[index],bet);}
export function validateBonanzaRecording(file){
 const cycles=bonanzaRecordedCycles(file);let lines=0,collections=0,stake=0,total=0;
 for(const c of cycles){
  const bet=money(c.base.request.c)*money(c.base.request.l),out=bonanzaReferenceCycle(c,bet);stake=cash(stake+bet);total=cash(total+out.totalWin);
  assert.equal(out.rounds.length,c.frames.length);
  out.rounds.forEach((rd,i)=>{
   const r=c.frames[i].response;assert.equal(rd.win,money(r.w));
   const captured=Object.entries(r).filter(([k])=>/^l\d+$/.test(k));assert.equal(rd.wins.length,captured.length);
   for(const [,v]of captured){const [line,pay,...cells]=v.split('~');const w=rd.wins.find(w=>w.line===Number(line));assert.ok(w);assert.equal(w.pay,money(pay));assert.deepEqual(w.cells.map(([c,r])=>r*5+c),cells.map(Number));lines++;}
   if(i>0){
    assert.equal(r.accv,rd.bonanza.cp+';'+(rd.bonanza.level+1)+'~4');assert.equal(Number(r.fsmore||0),rd.retrigger);
    if(r.mo_tw){assert.equal(money(r.mo_tw),rd.bonanza.fishPay);assert.equal(money(r.mo_tv),rd.bonanza.collectionCoins);collections++;}
    if(r.mo)assert.equal(r.mo,rd.bonanza.mo.join(','));
   }
   assert.equal(money(r.tw),cash(out.rounds.slice(0,i+1).reduce((s,rd)=>s+rd.win,0)));
  });
  if(out.fs){const last=c.free.at(-1).response;assert.equal(out.fs.played,Number(last.fs_total));assert.equal(out.fs.win,money(last.fswin_total));}
 }
 return {paidCycles:cycles.length,freeSpins:cycles.reduce((n,c)=>n+c.free.length,0),bonuses:cycles.filter(c=>c.free.length).map(c=>({paidIndex:c.paidIndex,fs:c.free.length,win:money(c.free.at(-1).response.fswin_total)})),lines,collections,stake,total,observedReturn:total/stake};
}
