// Actual bridge in a VM; fake authoritative transport only. Never opens a DB.
import vm from 'node:vm';
import fs from 'node:fs';
import {engine21Spin,mulberry32} from '../lib/engine21.js';
import {bonus21Options} from '../lib/bonus21.js';
import {normRounds} from '../lib/protocol21.js';
export const BONANZA='10-big-bass-bonanza';
export const money=s=>Number(String(s).replaceAll(',',''));
export function bonanzaProbe({seed=26,outcomes,source,balance:initial=1000000}={}){
 const data=JSON.parse(fs.readFileSync(new URL(`../games/${BONANZA}/offline/mock-data.json`,import.meta.url)));
 const requests=[],results=[];let balance=initial,next=0,current,failSpin=false,failSettle=false;
 class XHR{open(){}send(){}abort(){}getResponseHeader(){}getAllResponseHeaders(){}}
 class Tag{get src(){return ''}set src(_) {}}
 const rng=mulberry32(seed);
 const sandbox={console,URL,URLSearchParams,Response,TextEncoder,TextDecoder,ArrayBuffer,Event,setTimeout,navigator:{},XMLHttpRequest:XHR,
  HTMLScriptElement:class extends Tag{},HTMLIFrameElement:class extends Tag{},HTMLImageElement:class extends Tag{},
  location:{search:`?__token=test&__site=http://local&__game=${BONANZA}`,href:'http://local/play/index.html',origin:'http://local',hostname:'local'},
  fetch:async(url,init)=>{
   if(url==='/offline/mock-data.json')return Response.json(data);
   const body=init?.body?JSON.parse(init.body):{};requests.push({url,body});
   if(url.includes('/start'))return Response.json({balance,k:1});
   if(url.includes('/settle'))return failSettle?Response.json({error:'unavailable'},{status:503}):Response.json({balance,win:current?.win});
   if(url.includes('/spin')){
    if(failSpin)return Response.json({error:'unavailable'},{status:503});
    const math=bonus21Options(BONANZA,body.bet,!!body.buy,body.purchaseType??0,body.ante??false);
    const r=outcomes?outcomes[next]:engine21Spin(BONANZA,rng,math.stake,math.options);
    if(!r)throw Error('No scripted outcome');next++;
    current=r.rounds?{id:next,win:r.totalWin,fs:!!r.fs,rounds:normRounds(r)}:r;
    balance=Math.round((balance-body.bet+current.win)*100)/100;results.push(current);
    return Response.json({id:next,balance,k:current.win/body.bet,...current});
   }
   throw Error('Unexpected Bonanza URL '+url);
  }};
 sandbox.window=sandbox;vm.createContext(sandbox);
 vm.runInContext(source??fs.readFileSync(new URL(`../games/${BONANZA}/offline/bonanza-bridge.js`,import.meta.url),'utf8'),sandbox);
 const call=async(action,extra={})=>{
  const reply=await sandbox.fetch('http://local/gameService',{method:'POST',body:new URLSearchParams({action,c:'.10',l:'10',...extra}).toString()});
  return Object.fromEntries(new URLSearchParams(await reply.text()));
 };
 return {requests,results,sandbox,call,state:()=>sandbox.__bonanzaVisualLab.getState(),balance:()=>balance,
  failSpin:v=>{failSpin=v},failSettle:v=>{failSettle=v},
  async cycle(extra={}){
   const replies=[await call('doSpin',extra)];let i=0;
   while(this.state().pending&&!this.state().pending.waitingCollect){if(++i>5000)throw Error('Bonanza cycle hung');replies.push(await call(this.state().pending.nextAction,{...Object.fromEntries(Object.entries(extra).filter(([k])=>k!=='pur')),ind:'0'}));}
   if(this.state().pending)replies.push(await call('doCollect'));
   return replies;
  }};
}
