/* AURUM sync: кошелёк сайта через /api/sync (демо-привязка баланса к игре). */
const AURUM_MULT=1;
const AURUM=(()=>{const AURUM_FETCH=window.fetch.bind(window),q=new URLSearchParams(location.search),cfg=window.__AURUM_GAME_CONFIG||{},token=q.get('__token')||cfg.token,site=q.get('__site')||cfg.site,game=q.get('__game')||cfg.game||'';
if(!token||!site)return null;let lastId=null,acc=0,K=1,O=null,FAIL=null,LIVE=false;
const H={'Content-Type':'application/json','Authorization':'Bearer '+token};
const toR=v=>Math.round((v/AURUM_MULT+Number.EPSILON)*100)/100;
const fromR=v=>Math.round(v*AURUM_MULT*100)/100;
async function call(path,body){try{const r=await AURUM_FETCH(site+path,body?{method:'POST',headers:H,body:JSON.stringify(body)}:{headers:H});if(!r.ok){FAIL=r.status;return null}return await r.json()}catch(e){FAIL='net';return null}}
async function callRetry(path,body,retryNet=true){let j=await call(path,body);if(j==null&&((retryNet&&FAIL==='net')||FAIL===429)){await new Promise(r=>setTimeout(r,FAIL===429?1000:400));j=await call(path,body)}return j}
async function send(id,win){try{const j=await callRetry('/api/sync/settle',{id,win:toR(win)});if(!j&&LIVE)console.warn('[offline-bridge] settle failed: '+String(FAIL));return j&&typeof j.balance==='number'?fromR(j.balance):null}catch(e){console.warn('[offline-bridge] settle error: '+(e&&e.message||e));return null}}
return{k:()=>K,outcome:()=>O,async start(){const j=await callRetry('/api/sync/start?game='+encodeURIComponent(game));if(j)LIVE=true;if(j&&typeof j.k==='number'&&j.k>0)K=j.k;if(j)O={win:j.win!=null?fromR(j.win):0,fs:!!j.fs};return j&&typeof j.balance==='number'?fromR(j.balance):null},
async topup(def){try{const j=await call('/api/sync/topup',{amount:toR(def)});if(!j&&LIVE)console.warn('[offline-bridge] topup failed: '+String(FAIL));return j&&typeof j.balance==='number'?fromR(j.balance):null}catch(e){return null}},
async spin(bet,buy){acc=0;let j=null;try{j=await callRetry('/api/sync/spin',{game,bet:toR(bet),buy:buy?1:0},false)}catch(e){FAIL='net'}if(!j){O=null;if(LIVE)console.warn('[offline-bridge] spin failed: '+String(FAIL));return null}if(j&&j.error)console.warn('[offline-bridge] sync error: '+(j.message||JSON.stringify(j.error)));lastId=j&&j.id!=null?j.id:null;if(j&&typeof j.k==='number'&&j.k>0)K=j.k;if(j)O={win:j.win!=null?fromR(j.win):0,fs:!!j.fs};return j&&typeof j.balance==='number'?fromR(j.balance):null},
async settle(win){if(lastId==null)return null;acc=Math.round((acc+win)*100)/100;return send(lastId,acc)},
async settleAbs(win){if(lastId==null)return null;acc=win;return send(lastId,acc)}}})();
/* Book of the Fallen offline visual test: fixed demo examples in fictional credits.
   Not the provider's server, RNG, probabilities, RTP or complete game mathematics. */
(() => {
 'use strict';
 let localEngineVars;
 Object.defineProperty(window,'Vars',{configurable:true,enumerable:true,get(){return localEngineVars},set(value){localEngineVars=value;if(value&&typeof value==='object')Object.defineProperty(value,'LocalVisualSession',{configurable:true,get(){return Array.from(new TextEncoder().encode(JSON.stringify({serverHostname:location.hostname,serverSeconds:Math.floor(Date.now()/1000),userAgent:navigator.userAgent})))}})}});
 const START_BALANCE=250000,BASE_COIN=0.20;
 const state={balance:START_BALANCE,normalSpins:0,superSpins:0,purchases:0,rounds:0,superCounts:Array(9).fill(0),replies:0,pending:null,lastBet:0,lastWin:0,events:[],failures:[],blocked:[]};
 const nativeFetch=window.fetch.bind(window);
 const fixtures=nativeFetch('/offline/mock-data.json').then(r=>{if(!r.ok)throw new Error('Offline examples missing');return r.json()});
 const round=n=>Math.round((n+Number.EPSILON)*100)/100;
 const numeric=value=>{const n=Number(String(value).replace(/,/g,''));if(!Number.isFinite(n))throw new Error('Invalid monetary amount in local example');return n};
 const amount=n=>round(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 const copy=x=>JSON.parse(JSON.stringify(x));
 const pickScene=(list,test)=>{const ok=list.filter(x=>!test||test(x[1]));let r=Math.random(),s=0;for(const x of ok){s+=x[0];if(r<s)return x[1]}return ok.length?ok[ok.length-1][1]:'loss'};
 function record(event){state.events.push(event);if(state.events.length>1000)state.events.shift()}
 function requestBody(body){if(typeof body==='string')return body;if(body instanceof URLSearchParams)return body.toString();if(body instanceof ArrayBuffer||ArrayBuffer.isView(body))return new TextDecoder().decode(body);if(body==null)return '';throw new Error('Unexpected offline request body')}
 const encodeResponse=obj=>Object.entries(obj).map(([k,v])=>k+'='+String(v)).join('&');
 function setCommon(reply,q){reply.index=q.get('index')||'0';reply.counter=String((Number(q.get('counter'))||0)+1);reply.stime=String(Date.now());reply.balance=amount(state.balance);reply.balance_cash=reply.balance;reply.balance_bonus='0.00';reply.ntp=amount(state.balance-START_BALANCE);state.replies++}
 function scaleReply(reply,scale){
  for(const k of ['w','tw','fswin','fsres','fswin_total','fsres_total'])if(k in reply)reply[k]=amount(numeric(reply[k])*scale);
  for(const k of Object.keys(reply))if(/^l\d+$/.test(k)||k==='psym')reply[k]=reply[k].split(';').map(part=>{const fields=part.split('~');if(fields.length>1)fields[1]=amount(numeric(fields[1])*scale);return fields.join('~')}).join(';');
 }
 function validCoin(q,data){let coin=Number(q.get('c')),lines=Number(q.get('l'));let allowed=new Set(data.init.sc.split(',').map(Number));if(!Number.isFinite(coin)||!allowed.has(coin)||lines!==10){const fb=allowed.has(0.2)?0.2:Number([...allowed][0]);console.warn('[fallen-bridge] unsupported stake c='+q.get('c')+' l='+q.get('l')+' → default '+fb);coin=fb}return coin}
 function setStake(reply,coin){if('c'in reply)reply.c=amount(coin);if('l'in reply)reply.l='10'}
 async function gameService(body){
  const q=new URLSearchParams(requestBody(body)),data=await fixtures,action=q.get('action');let reply;
  if(action==='doInit'){
   Object.assign(state,{balance:START_BALANCE,normalSpins:0,superSpins:0,purchases:0,rounds:0,superCounts:Array(9).fill(0),pending:null,lastBet:0,lastWin:0,events:[],failures:[]});
   if(AURUM){const _b=await AURUM.start();if(_b!=null)state.balance=_b;}
   reply=copy(data.init);setCommon(reply,q);record('init');
  }else if(action==='doSpin'&&!state.pending){
   const coin=validCoin(q,data),pur=q.has('pur')?q.get('pur'):null;let choice=q.get('ind');
   if(q.has('buy')||q.has('purchase')||(pur!==null&&!['0','1'].includes(pur)))throw new Error('Unsupported local mode.');
   if(pur==='0'&&!/^[0-8]$/.test(choice||'')){const alt=q.get('symbol');choice=/^[0-8]$/.test(alt||'')?alt:'0';console.warn('[fallen-bridge] super spin symbol missing, fallback → '+choice)}
   const bet=round(coin*(pur==='1'?1000:pur==='0'?100:10));
   if(state.balance<bet)throw new Error('Insufficient fictional credits.');
   state.balance=round(state.balance-bet);if(AURUM){const _b=await AURUM.spin(bet,pur==='1'?1:0);if(_b!=null)state.balance=_b;}state.lastBet=bet;state.lastWin=0;state.rounds++;
   let scale=coin/BASE_COIN*(AURUM?AURUM.k():1);let scenario,seq=null;
   const o=AURUM?AURUM.outcome():null;
   if(pur==='1'){
    state.purchases++;scenario='purchase';reply=copy(data.purchaseTrigger);
    state.pending={scenario,mode:'purchase',phase:0,coin,scale,nextAction:'doMysteryScatter',choice:null,list:null,payout:null};
   }else if(pur==='0'){
    state.superSpins++;scenario='super-'+choice;const choices=data.superChoices[choice];seq=choices[state.superCounts[Number(choice)]++%choices.length];reply=copy(seq[0].reply);
    if(seq.length>1)state.pending={scenario,phase:1,coin,scale,nextAction:seq[1].action,choice,list:seq,payout:round(numeric(seq.at(-2).reply.tw)*scale)};
   }else{
    const n=++state.normalSpins;
    const twM=x=>Array.isArray(data[x])?numeric(data[x].at(-2).reply.tw):0;
    const clsFor=m=>{let best='loss',bd=Infinity;for(const x of ['winA','winB','winC','winD']){const t=twM(x);if(!(t>0))continue;const d=Math.abs(Math.log(m/(t/(10*BASE_COIN))));if(d<bd){bd=d;best=x}}return best};
    scenario=(o&&o.fs&&data.naturalTrigger)?'natural':(o&&o.win>0)?clsFor(o.win/bet):(!o)?pickScene([[1/150,'natural'],[.16,'winA'],[.12,'winB'],[.12,'winC'],[.07,'winD']],x=>x==='natural'?!!data.naturalTrigger:!!data[x]):'loss';
    if(scenario==='natural'){
     reply=copy(data.naturalTrigger);state.pending={scenario,mode:'natural',phase:0,coin,scale,srvWin:o&&o.fs?o.win:0,nextAction:'doMysteryScatter',choice:null,list:null,payout:null};
    }else if(scenario==='loss')reply=copy(data.losses[(n-1)%data.losses.length]);
    else{seq=data[scenario];reply=copy(seq[0].reply);if(o&&o.win>0){const t=numeric(seq.at(-2).reply.tw);if(t>0)scale=o.win/t;}state.pending={scenario,phase:1,coin,scale,nextAction:seq[1].action,choice:null,list:seq,payout:round(numeric(seq.at(-2).reply.tw)*scale)}}
   }
   scaleReply(reply,scale);setStake(reply,coin);setCommon(reply,q);record(`spin:${state.rounds}:${scenario}:0`);
  }else if(state.pending&&['doMysteryScatter','doSpin','doCollect'].includes(action)){
   const pending=state.pending;
   if(action!==pending.nextAction)throw new Error('Unexpected local feature action: '+action);
   if(action==='doMysteryScatter'){
    const choice=q.get('ind');if(!/^[0-8]$/.test(choice||''))throw new Error('Invalid expanding symbol.');
    pending.choice=choice;pending.list=data.branches[choice][pending.mode];pending.phase=0;
    const bt=numeric(pending.list.at(-2).reply.tw);
    if(pending.srvWin>0&&bt>0)pending.scale=pending.srvWin/bt;
    pending.payout=pending.srvWin>0?pending.srvWin:round(bt*pending.scale);
   }else if(action==='doSpin'){
    const coin=validCoin(q,data);if(coin!==pending.coin||q.has('pur'))throw new Error('Stake changed during the local feature.');
   }
   const step=pending.list?.[pending.phase];if(!step||step.action!==action)throw new Error('Invalid fixed feature sequence.');
   reply=copy(step.reply);scaleReply(reply,pending.scale);setStake(reply,pending.coin);pending.phase++;pending.nextAction=pending.list[pending.phase]?.action||null;
   if(action==='doCollect'){
    if(pending.phase!==pending.list.length)throw new Error('Unexpected early collect.');
    state.balance=round(state.balance+pending.payout);if(AURUM){const _s=await AURUM.settle(pending.payout);if(_s!=null)state.balance=_s;}state.lastWin=pending.payout;state.pending=null;record(`collect:${state.rounds}:${pending.scenario}`);
   }else record(`${action==='doMysteryScatter'?'choose':'spin'}:${state.rounds}:${pending.scenario}:${pending.phase}`);
   setCommon(reply,q);
  }else throw new Error('Unsupported local game action: '+String(action));
  return {type:'text/plain; charset=utf-8',body:encodeResponse(reply)};
 }
 const settings=new Map();
 async function handle(method,path,body){
  if(/\/gameService$/i.test(path))return gameService(body);
  if(/\/saveSettings\.do$/i.test(path)){
   const q=new URLSearchParams(requestBody(body)),id=q.get('id')||'default';if(q.has('settings'))settings.set(id,q.get('settings'));
   return {type:'text/plain; charset=utf-8',body:settings.get(id)||''};
  }
  if(/\/announcements\/unread\/?$/i.test(path))return {type:'application/xml; charset=utf-8',body:'<EmptyGetUnreadAnnouncementsResponseDTO><error>0</error><description>OK</description><announcements/></EmptyGetUnreadAnnouncementsResponseDTO>'};
  if(/\/promo\/frb\/available\/?$/i.test(path))return {type:'application/xml; charset=utf-8',body:'<PromoDisabledResponse><error>4</error><description>Promo system is disabled</description></PromoDisabledResponse>'};
  if(/\/(stats\.do|stats|regulation|clientLog\.do|reloadBalance\.do|closeGame\.do|jackpot\/reload\.do)/i.test(path))return {type:'application/json; charset=utf-8',body:'{"error":0,"description":"OK"}'};
  return {type:'text/plain; charset=utf-8',body:''};
 }
 const external=u=>u&&/^https?:$/.test(u.protocol)&&u.origin!==location.origin;
 const intercepted=u=>u&&(/\/gameService$/i.test(u.pathname)||/\/saveSettings\.do$/i.test(u.pathname)||/\/announcements\/unread\/?$/i.test(u.pathname)||/\/promo\/frb\/available\/?$/i.test(u.pathname)||/\/offline\/(stats|regulation)$/i.test(u.pathname)||/\/(clientLog|reloadBalance|stats|closeGame)\.do$/i.test(u.pathname)||/\/jackpot\/reload\.do$/i.test(u.pathname));
 const proto=XMLHttpRequest.prototype,nativeOpen=proto.open,nativeSend=proto.send,nativeAbort=proto.abort,nativeHeader=proto.getResponseHeader,nativeHeaders=proto.getAllResponseHeaders;
 const props=['readyState','status','statusText','response','responseText','responseURL'];
 proto.open=function(method,url,...rest){
  if(this.__fallenOffline)for(const k of props){try{delete this[k]}catch(_){}}
  this.__fallenOffline=null;let u;try{u=new URL(String(url),location.href)}catch(_){}
  if(external(u)||intercepted(u)){
   const blocked=external(u);if(blocked)state.blocked.push(u.origin+u.pathname);
   this.__fallenOffline={method:String(method),path:blocked?'/offline/blocked':u.pathname,cancelled:false,ready:false,type:''};
   return nativeOpen.call(this,method,'/offline/no-network',...rest);
  }
  return nativeOpen.call(this,method,url,...rest);
 };
 proto.getResponseHeader=function(name){const m=this.__fallenOffline;if(!m)return nativeHeader.call(this,name);return m.ready&&String(name).toLowerCase()==='content-type'?m.type:null};
 proto.getAllResponseHeaders=function(){const m=this.__fallenOffline;if(!m)return nativeHeaders.call(this);return m.ready?'content-type: '+m.type+'\r\n':''};
 proto.abort=function(){if(this.__fallenOffline){this.__fallenOffline.cancelled=true;return}return nativeAbort.call(this)};
 proto.send=function(body){
  const m=this.__fallenOffline;if(!m)return nativeSend.apply(this,arguments);const xhr=this;
  Promise.resolve().then(()=>handle(m.method,m.path,body)).then(result=>{
   if(m.cancelled||xhr.__fallenOffline!==m)return;const text=result.body,bytes=new TextEncoder().encode(text),raw=bytes.buffer;
   const response=xhr.responseType==='arraybuffer'?raw:xhr.responseType==='json'?JSON.parse(text||'null'):text;
   for(const [name,value] of Object.entries({readyState:4,status:200,statusText:'OK',response,responseText:text,responseURL:location.origin+m.path}))Object.defineProperty(xhr,name,{configurable:true,enumerable:true,get:()=>value});
   m.type=result.type;m.ready=true;xhr.dispatchEvent(new Event('readystatechange'));xhr.dispatchEvent(new ProgressEvent('load',{lengthComputable:true,loaded:bytes.length,total:bytes.length}));xhr.dispatchEvent(new ProgressEvent('loadend',{lengthComputable:true,loaded:bytes.length,total:bytes.length}));
  }).catch(error=>{if(m.cancelled)return;state.failures.push(String(error?.message||error));console.error('[Book of the Fallen offline test]',error);xhr.dispatchEvent(new ProgressEvent('error'));xhr.dispatchEvent(new ProgressEvent('loadend'))});
 };
 window.fetch=function(input,options={}){let u;try{u=new URL(typeof input==='string'?input:input.url,location.href)}catch(_){}
  if(external(u)){state.blocked.push(u.origin+u.pathname);return Promise.resolve(new Response(null,{status:204}))}
  if(intercepted(u))return handle(options.method||'GET',u.pathname,options.body).then(r=>new Response(r.body,{status:200,headers:{'Content-Type':r.type}}));
  return nativeFetch(input,options);
 };
 function localizeElement(proto,fallback){let d=Object.getOwnPropertyDescriptor(proto,'src');if(!d?.get||!d?.set)return;Object.defineProperty(proto,'src',{...d,set(value){try{let u=new URL(String(value),location.href);if(external(u)){state.blocked.push(u.origin+u.pathname);value=fallback}}catch(_){}d.set.call(this,value)}})}
 localizeElement(HTMLScriptElement.prototype,'/offline/noop.js');localizeElement(HTMLIFrameElement.prototype,'/offline/blank.html');
 localizeElement(HTMLImageElement.prototype,'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==');
 try{navigator.sendBeacon=()=>true}catch(_){}
 window.__fallenVisualLab=Object.freeze({getState:()=>({balance:state.balance,spins:state.normalSpins,superSpins:state.superSpins,purchases:state.purchases,rounds:state.rounds,replies:state.replies,lastBet:state.lastBet,lastWin:state.lastWin,pending:state.pending?{scenario:state.pending.scenario,phase:state.pending.phase,nextAction:state.pending.nextAction,choice:state.pending.choice}:null,events:state.events.slice(),failures:state.failures.slice(),blocked:state.blocked.slice()}),note:'Offline fixed visual scenarios; no real money or original server mathematics.'});
})();
