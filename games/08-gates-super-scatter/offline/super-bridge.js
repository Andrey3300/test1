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
/* Gates of Olympus Super Scatter offline visual experiment: deterministic sample scenes.
   This is not the provider's server, original RNG, game math or real wagering. */
(() => {
 'use strict';
 // Synthetic, dynamically generated local context. No provider session/token is used.
 // The original engine publishes Vars after this bridge is loaded; attach a local
 // byte array as it is assigned. The details match this browser and this host.
 let localEngineVars;
 Object.defineProperty(window, 'Vars', {
  configurable:true, enumerable:true,
  get(){return localEngineVars},
  set(value){
   localEngineVars=value;
   if(value && typeof value==='object') Object.defineProperty(value,'LocalVisualSession',{
    configurable:true,
    get(){return Array.from(new TextEncoder().encode(JSON.stringify({serverHostname:location.hostname,serverSeconds:Math.floor(Date.now()/1000),userAgent:navigator.userAgent})))}
   });
  }
 });
 // Enough fictional credit for even the largest advertised Super purchase.
 const START_BALANCE=250000;
 const state={balance:START_BALANCE,spins:0,replies:0,pending:null,lastBet:0,lastWin:0,events:[],failures:[],blocked:[]};
 const nativeFetch=window.fetch.bind(window);
 const fixtures=nativeFetch('/offline/mock-data.json').then(r=>{if(!r.ok)throw new Error('Offline examples missing');return r.json()});
 const round=n=>Math.round((n+Number.EPSILON)*100)/100;
 // Captured amounts may contain thousands separators, e.g. "1,363.60".
 const numeric=value=>{const n=Number(String(value).replace(/,/g,''));if(!Number.isFinite(n))throw new Error('Invalid monetary amount in local scenario');return n};
 const amount=n=>round(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 const balanceString=amount;
 const copy=x=>JSON.parse(JSON.stringify(x));
 function requestBody(body) {
  if(typeof body==='string')return body;
  if(body instanceof URLSearchParams)return body.toString();
  if(body instanceof ArrayBuffer||ArrayBuffer.isView(body))return new TextDecoder().decode(body);
  if(body==null)return '';
  throw new Error('Unexpected offline request body');
 }
 const encodeResponse=obj=>Object.entries(obj).map(([k,v])=>k+'='+String(v)).join('&');
 function setCommon(reply,q) {
  reply.index=q.get('index')||'0'; reply.counter=String((Number(q.get('counter'))||0)+1);
  reply.stime=String(Date.now()); reply.balance=balanceString(state.balance);reply.balance_cash=reply.balance;
  reply.balance_bonus='0.00';reply.ntp=amount(state.balance-START_BALANCE);state.replies++;
 }
 function scaleReply(reply,scale,ratio) {
  for(const k of ['w','tw','tmb_win','tmb_res','fswin','fsres','fswin_total','fsres_total','apwa','rs_iw','rs_win','pw'])if(k in reply)reply[k]=amount(numeric(reply[k])*scale);
  if('mo'in reply&&Number.isFinite(ratio)){const types=String(reply.mo_t||'').split(',');reply.mo=String(reply.mo).split(',').map((v,i)=>{const n=Number(v);if(!Number.isFinite(n)||types[i]==='m')return v;return String(Math.round(n*ratio))}).join(',');}
  // Symbol wins and scatter awards contain a monetary amount in field 2.
  for(const k of Object.keys(reply))if(/^l\d+$/.test(k)||k==='psym') {
   reply[k]=reply[k].split(';').map(part=>{let fields=part.split('~');if(fields.length>1)fields[1]=amount(numeric(fields[1])*scale);return fields.join('~')}).join(';');
  }
 }
 async function gameService(body) {
  const q=new URLSearchParams(requestBody(body)),data=await fixtures,action=q.get('action');let reply;
  if(action==='doInit') {
   state.balance=(AURUM?await AURUM.start():null)??START_BALANCE;state.spins=0;state.pending=null;state.lastBet=0;state.lastWin=0;
   reply=copy(data.init);setCommon(reply,q);state.events.push('init');
  } else if(action==='doSpin') {
   let coin=Number(q.get('c')),lines=Number(q.get('l')),bl=Number(q.get('bl')||0);const purchase=q.has('pur'),purchaseType=purchase?q.get('pur'):null;
   // c is the effective coin value after the client's bet multiplier.
   if(!Number.isFinite(coin)||coin<=0||coin>12||lines!==20||![0,1].includes(bl)){
     const fb=0.1;console.warn('[super-bridge] unsupported stake c='+q.get('c')+' l='+q.get('l')+' bl='+q.get('bl')+' → default '+fb);
     coin=fb;lines=20;bl=[0,1].includes(bl)?bl:0;
   }
   if(q.has('buy')||q.has('purchase')||(purchase&&!['0','1'].includes(purchaseType)))throw new Error('Unsupported local bonus request.');
   let scenario,phase,scale;
   if(state.pending) {
    const pending=state.pending;if(pending.waitingCollect||purchase)throw new Error('Waiting for the local scenario to complete.');
    if(pending.coin!==coin||pending.bl!==bl)throw new Error('Stake changed during a test cascade or bonus.');
    scenario=pending.scenario;phase=pending.phase;scale=pending.scale;
    const list=data[scenario];reply=copy(list[phase]);pending.phase++;
    if(pending.phase===list.length-1)pending.waitingCollect=true;
   } else {
    if(purchase&&bl!==0)throw new Error('Switch double chance off before starting a sample bonus.');
    const bet=round(coin*(purchase?(purchaseType==='0'?2000:10000):(bl===1?30:20)));
    const twM=n=>Array.isArray(data[n])&&data[n].length>1?numeric((data[n].at(-2).reply||data[n].at(-2)).tw):0;
    const pickScene=(list,test)=>{const ok=list.filter(x=>!test||test(x[1]));let r=Math.random(),s=0;for(const x of ok){s+=x[0];if(r<s)return x[1]}return ok.length?ok[ok.length-1][1]:'loss'};
    const clsFor=m=>{let best='loss',bd=Infinity;for(const n of ['single','double','single2','orb']){const t=twM(n);if(!(t>0))continue;const d=Math.abs(Math.log(m/(t/bet)));if(d<bd){bd=d;best=n}}return best};
    if(state.balance<bet){state.balance=(AURUM?await AURUM.topup(START_BALANCE):null)??START_BALANCE;state.events.push('low-balance-reset')}
    state.balance=round(state.balance-bet);if(AURUM){const _b=await AURUM.spin(bet,purchase?1:0);if(_b!=null)state.balance=_b;}state.lastBet=bet;state.lastWin=0;
    const count=++state.spins;const o=AURUM?AURUM.outcome():null;scenario=purchase?(purchaseType==='0'?'bonus':'super'):(o&&o.fs&&data.natural)?'natural':(o&&o.win>0)?clsFor(o.win/bet):(!o)?pickScene([[1/150,'natural'],[.20,'single'],[.12,'double'],[.12,'single2'],[.06,'orb']],n=>!!data[n]):'loss';phase=0;scale=coin/0.1;if(scenario!=='loss'&&o&&o.win>0)scale=o.win/twM(scenario);
    reply=copy(scenario==='loss'?data.losses[(count-1)%data.losses.length]:data[scenario][0]);
    if(scenario!=='loss')state.pending={scenario,phase:1,coin,bl,scale,waitingCollect:false,payout:round(numeric(data[scenario][data[scenario].length-2].tw)*scale)};
   }
   scaleReply(reply,scale,scale/(coin/0.1));reply.c=amount(coin);reply.bl=String(bl);reply.l=String(bl===1?30:20);{const ow=AURUM?AURUM.outcome():null;if(ow&&scenario!=='loss'){reply.w=amount(ow.win)}}setCommon(reply,q);
   state.events.push(`spin:${state.spins}:${scenario}:${phase}`);
  } else if(action==='doCollect') {
   if(!state.pending||!state.pending.waitingCollect)throw new Error('Unexpected local test collect.');
   const pending=state.pending;reply=copy(data[pending.scenario][data[pending.scenario].length-1]);
   state.balance=round(state.balance+pending.payout);if(AURUM){const _s=await AURUM.settle(pending.payout);if(_s!=null)state.balance=_s;}state.lastWin=pending.payout;state.pending=null;setCommon(reply,q);
   state.events.push(`collect:${state.spins}:${pending.scenario}`);
  } else throw new Error('Unsupported local game action: '+String(action));
  return {type:'text/plain; charset=utf-8',body:encodeResponse(reply)};
 }
 const settings=new Map();
 async function handle(method,path,body) {
  if(/\/gameService$/i.test(path))return gameService(body);
  if(/\/saveSettings\.do$/i.test(path)) {
   const q=new URLSearchParams(requestBody(body)),id=q.get('id')||'default';
   if(q.has('settings'))settings.set(id,q.get('settings'));
   return {type:'text/plain; charset=utf-8',body:settings.get(id)||''};
  }
  if(/\/announcements\/unread\/?$/i.test(path))return {type:'application/xml; charset=utf-8',body:'<EmptyGetUnreadAnnouncementsResponseDTO><error>0</error><description>OK</description><announcements/></EmptyGetUnreadAnnouncementsResponseDTO>'};
  if(/\/promo\/frb\/available\/?$/i.test(path))return {type:'application/xml; charset=utf-8',body:'<PromoDisabledResponse><error>4</error><description>Promo system is disabled</description></PromoDisabledResponse>'};
  if(/\/(stats\.do|stats|regulation|clientLog\.do|reloadBalance\.do)/i.test(path))return {type:'application/json; charset=utf-8',body:'{"error":0,"description":"OK"}'};
  return {type:'text/plain; charset=utf-8',body:''};
 }
 const external=u=>u && /^https?:$/.test(u.protocol)&&u.origin!==location.origin;
 const intercepted=u=>u && (/\/gameService$/i.test(u.pathname)||/\/saveSettings\.do$/i.test(u.pathname)||/\/announcements\/unread\/?$/i.test(u.pathname)||/\/promo\/frb\/available\/?$/i.test(u.pathname)||/\/offline\/(stats|regulation)$/i.test(u.pathname)||/\/(clientLog|reloadBalance|stats)\.do$/i.test(u.pathname));
 const proto=XMLHttpRequest.prototype,nativeOpen=proto.open,nativeSend=proto.send,nativeAbort=proto.abort,nativeHeader=proto.getResponseHeader,nativeHeaders=proto.getAllResponseHeaders;
 const props=['readyState','status','statusText','response','responseText','responseURL'];
 proto.open=function(method,url,...rest) {
  if(this.__superOffline)for(const k of props){try{delete this[k]}catch(_){}}
  this.__superOffline=null;let u;try{u=new URL(String(url),location.href)}catch(_){}
  if(external(u)||intercepted(u)) {
   const blocked=external(u);if(blocked)state.blocked.push(u.origin+u.pathname);
   this.__superOffline={method:String(method),path:blocked?'/offline/blocked':u.pathname,cancelled:false,ready:false,type:''};
   return nativeOpen.call(this,method,'/offline/no-network',...rest);
  }
  return nativeOpen.call(this,method,url,...rest);
 };
 proto.getResponseHeader=function(name){const m=this.__superOffline;if(!m)return nativeHeader.call(this,name);return m.ready&&String(name).toLowerCase()==='content-type'?m.type:null};
 proto.getAllResponseHeaders=function(){const m=this.__superOffline;if(!m)return nativeHeaders.call(this);return m.ready?'content-type: '+m.type+'\r\n':''};
 proto.abort=function(){if(this.__superOffline){this.__superOffline.cancelled=true;return}return nativeAbort.call(this)};
 proto.send=function(body){
  const m=this.__superOffline;if(!m)return nativeSend.apply(this,arguments);const xhr=this;
  Promise.resolve().then(()=>handle(m.method,m.path,body)).then(result=>{
   if(m.cancelled||xhr.__superOffline!==m)return;const text=result.body,bytes=new TextEncoder().encode(text),raw=bytes.buffer;
   let response=xhr.responseType==='arraybuffer'?raw:xhr.responseType==='json'?JSON.parse(text||'null'):text;
   for(const [name,value] of Object.entries({readyState:4,status:200,statusText:'OK',response,responseText:text,responseURL:location.origin+m.path}))Object.defineProperty(xhr,name,{configurable:true,enumerable:true,get:()=>value});
   m.type=result.type;m.ready=true;xhr.dispatchEvent(new Event('readystatechange'));xhr.dispatchEvent(new ProgressEvent('load',{lengthComputable:true,loaded:bytes.length,total:bytes.length}));xhr.dispatchEvent(new ProgressEvent('loadend',{lengthComputable:true,loaded:bytes.length,total:bytes.length}));
  }).catch(error=>{if(m.cancelled)return;state.failures.push(String(error?.message||error));console.error('[Super Scatter offline test]',error);xhr.dispatchEvent(new ProgressEvent('error'));xhr.dispatchEvent(new ProgressEvent('loadend'))});
 };
 window.fetch=function(input,options={}){let u;try{u=new URL(typeof input==='string'?input:input.url,location.href)}catch(_){}
  if(external(u)){state.blocked.push(u.origin+u.pathname);return Promise.resolve(new Response(null,{status:204}))}
  if(intercepted(u))return handle(options.method||'GET',u.pathname,options.body).then(r=>new Response(r.body,{status:200,headers:{'Content-Type':r.type}}));
  return nativeFetch(input,options);
 };
 function localizeElement(proto,fallback){let d=Object.getOwnPropertyDescriptor(proto,'src');if(!d?.get||!d?.set)return;Object.defineProperty(proto,'src',{...d,set(value){try{let u=new URL(String(value),location.href);if(external(u)){state.blocked.push(u.origin+u.pathname);value=fallback}}catch(_){}d.set.call(this,value)}})}
 localizeElement(HTMLScriptElement.prototype,'/offline/noop.js');
 localizeElement(HTMLIFrameElement.prototype,'/offline/blank.html');
 localizeElement(HTMLImageElement.prototype,'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==');
 try{navigator.sendBeacon=()=>true}catch(_){}
 window.__superVisualLab=Object.freeze({getState:()=>({balance:state.balance,spins:state.spins,replies:state.replies,lastBet:state.lastBet,lastWin:state.lastWin,pending:state.pending?{scenario:state.pending.scenario,phase:state.pending.phase,waitingCollect:state.pending.waitingCollect}:null,events:state.events.slice(),failures:state.failures.slice(),blocked:state.blocked.slice()}),note:'Offline fixed visual scenarios; no real money or original server mathematics.'});
})();
