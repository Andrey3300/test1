/* AURUM sync: кошелёк сайта через /api/sync (демо-привязка баланса к игре). */
const AURUM_MULT=1;
const AURUM=(()=>{const AURUM_FETCH=window.fetch.bind(window),q=new URLSearchParams(location.search),cfg=window.__AURUM_GAME_CONFIG||{},token=q.get('__token')||cfg.token,site=q.get('__site')||cfg.site,game=q.get('__game')||cfg.game||'';
if(!token||!site)return null;let lastId=null,acc=0,K=1,O=null,FAIL=null,LIVE=false,FSR=null;
const H={'Content-Type':'application/json','Authorization':'Bearer '+token};
const toR=v=>Math.round((v/AURUM_MULT+Number.EPSILON)*100)/100;
const fromR=v=>Math.round(v*AURUM_MULT*100)/100;
async function call(path,body){try{const r=await AURUM_FETCH(site+path,body?{method:'POST',headers:H,body:JSON.stringify(body)}:{headers:H});if(!r.ok){FAIL=r.status;return null}return await r.json()}catch(e){FAIL='net';return null}}
async function callRetry(path,body,retryNet=true){let j=await call(path,body);if(j==null&&((retryNet&&FAIL==='net')||FAIL===429)){await new Promise(r=>setTimeout(r,FAIL===429?1000:400));j=await call(path,body)}return j}
async function send(id,win){try{const j=await callRetry('/api/sync/settle',{id,win:toR(win)});if(!j&&LIVE)console.warn('[offline-bridge] settle failed: '+String(FAIL));return j&&typeof j.balance==='number'?fromR(j.balance):null}catch(e){console.warn('[offline-bridge] settle error: '+(e&&e.message||e));return null}}
return{k:()=>K,outcome:()=>O,fsR:()=>FSR,async fsStep(n){const j=await callRetry('/api/sync/spin',{game,fs:true,fsIndex:n},false);if(!j||j.error){if(LIVE&&j&&j.error)console.warn('[offline-bridge] fsStep '+n+': '+(j.message||j.error));return null}FSR=j;return j},async start(){const j=await callRetry('/api/sync/start?game='+encodeURIComponent(game));if(j)LIVE=true;if(j&&typeof j.k==='number'&&j.k>0)K=j.k;if(j)O={win:j.win!=null?fromR(j.win):0,fs:!!j.fs,rounds:null,symbolNames:null};FSR=null;return j&&typeof j.balance==='number'?fromR(j.balance):null},
async topup(def){try{const j=await call('/api/sync/topup',{amount:toR(def)});if(!j&&LIVE)console.warn('[offline-bridge] topup failed: '+String(FAIL));return j&&typeof j.balance==='number'?fromR(j.balance):null}catch(e){return null}},
async spin(bet,buy){acc=0;let j=null;try{j=await callRetry('/api/sync/spin',{game,bet:toR(bet),buy:buy?1:0},false)}catch(e){FAIL='net'}if(!j){O=null;if(LIVE)console.warn('[offline-bridge] spin failed: '+String(FAIL));return null}if(j&&j.error)console.warn('[offline-bridge] sync error: '+(j.message||JSON.stringify(j.error)));lastId=j&&j.id!=null?j.id:null;if(j&&typeof j.k==='number'&&j.k>0)K=j.k;if(j)O={win:j.win!=null?fromR(j.win):0,fs:!!j.fs,rounds:Array.isArray(j.rounds)?j.rounds:null,symbolNames:(j.result&&j.result.symbolNames)||null};return j&&typeof j.balance==='number'?fromR(j.balance):null},
async settle(win){if(lastId==null)return null;acc=Math.round((acc+win)*100)/100;return send(lastId,acc)},
async settleAbs(win){if(lastId==null)return null;acc=win;return send(lastId,acc)}}})();
/* Big Bass Splash offline visual experiment: fixed, deterministic example scenes.
   This is not the provider's server, original RNG, game math or real wagering. */
(() => {
 'use strict';
 // Synthetic local context for the original renderer; no provider session is used.
 let localEngineVars;
 Object.defineProperty(window,'Vars',{
  configurable:true,enumerable:true,
  get(){return localEngineVars},
  set(value){localEngineVars=value;if(value&&typeof value==='object')Object.defineProperty(value,'LocalVisualSession',{
   configurable:true,get(){return Array.from(new TextEncoder().encode(JSON.stringify({serverHostname:location.hostname,serverSeconds:Math.floor(Date.now()/1000),userAgent:navigator.userAgent})))}
  })}
 });
 const START_BALANCE=100000,BASE_COIN=0.20;
 const state={balance:START_BALANCE,spins:0,replies:0,pending:null,lastBet:0,lastWin:0,events:[],failures:[],blocked:[]};
 const nativeFetch=window.fetch.bind(window);
 const fixtures=nativeFetch('/offline/mock-data.json').then(r=>{if(!r.ok)throw new Error('Offline examples missing');return r.json()});
 const round=n=>Math.round((n+Number.EPSILON)*100)/100;
 const numeric=value=>{const n=Number(String(value).replace(/,/g,''));if(!Number.isFinite(n))throw new Error('Invalid monetary amount in local scenario');return n};
 const amount=n=>round(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 const copy=x=>JSON.parse(JSON.stringify(x));
 const pickScene=(list,test)=>{const ok=list.filter(x=>!test||test(x[1]));let r=Math.random(),s=0;for(const x of ok){s+=x[0];if(r<s)return x[1]}return ok.length?ok[ok.length-1][1]:'loss'};
 function requestBody(body){
  if(typeof body==='string')return body;
  if(body instanceof URLSearchParams)return body.toString();
  if(body instanceof ArrayBuffer||ArrayBuffer.isView(body))return new TextDecoder().decode(body);
  if(body==null)return '';
  throw new Error('Unexpected offline request body');
 }
 const encodeResponse=obj=>Object.entries(obj).map(([k,v])=>k+'='+String(v)).join('&');
 function setCommon(reply,q){
  reply.index=q.get('index')||'0';reply.counter=String((Number(q.get('counter'))||0)+1);
  reply.stime=String(Date.now());reply.balance=amount(state.balance);reply.balance_cash=reply.balance;
  reply.balance_bonus='0.00';reply.ntp=amount(state.balance-START_BALANCE);state.replies++;
 }
 function scaleReply(reply,scale,ratio){
  // mo — денежные значения money-symbol: рендер уже умножает их на ставку,
  // поэтому масштабируем только относительным коэффициентом server/fixture (ratio).
  for(const k of ['w','tw','mo_tw','fswin','fsres','fswin_total','fsres_total'])if(k in reply)reply[k]=amount(numeric(reply[k])*scale);
  if('mo'in reply&&Number.isFinite(ratio)){const types=String(reply.mo_t||'').split(',');reply.mo=String(reply.mo).split(',').map((v,i)=>{const n=Number(v);if(!Number.isFinite(n)||types[i]==='m')return v;return String(Math.round(n*ratio))}).join(',');}
  for(const k of Object.keys(reply))if(/^l\d+$/.test(k)||k==='psym'){
   reply[k]=reply[k].split(';').map(part=>{const fields=part.split('~');if(fields.length>1)fields[1]=amount(numeric(fields[1])*scale);return fields.join('~')}).join(';');
  }
 }
 /* --- Блок 3.2: сетка/тикеры/win из серверного результата (rounds[]) ---
    Клиент читает поле s (row-major: индекс = row*5+col, парсер ParseWinScreenSymbols),
    тикеры l{idx}=lineId~win~позиции (позиции — те же плоские индексы), lineId —
    0-based индекс linesDef из game001.json. Старые per-cell mo/is/stf удаляются:
    движок не отдаёт денежные значения по ячейкам, подставлять их из записи нельзя. */
 // Client init.scatters identifies 1 as scatter; captured FS uses 2 for fisherman, 7 for money-fish.
 const WIRE={s0_0:'2',s1_0:'4',s2_0:'5',s3_0:'6',s4_0:'8',scatter:'1'};
 const CLIENT_LINES=[[5,6,7,8,9],[0,1,2,3,4],[10,11,12,13,14],[5,1,2,3,9],[5,11,12,13,9],[10,6,2,8,14],[0,6,12,8,4],[10,11,7,3,4],[0,1,7,13,14],[10,6,7,8,4]];
 const gridToWire=grid=>{const rows=(grid[0]||[]).length,cols=grid.length,out=[];for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)out.push(WIRE[grid[c][r]]??'8');return out.join(',')};
 const lineIdFor=cells=>{const flat=cells.map(([c,r])=>r*5+c);
  for(let i=0;i<CLIENT_LINES.length;i++){const L=CLIENT_LINES[i];if(L.length>=flat.length&&flat.every((p,k)=>L[k]===p))return i}
  let best=-1,bs=0;for(let i=0;i<CLIENT_LINES.length;i++){const s=flat.filter(p=>CLIENT_LINES[i].includes(p)).length;if(s>bs){bs=s;best=i}}
  return bs>0?best:null};
 function injectRound(reply,round,cum){
  if(!round||!Array.isArray(round.grid)||!round.grid.length)return false;
  reply.s=gridToWire(round.grid);
  for(const k of ['is','stf','mo','mo_t','mo_tv','mo_tw','mo_wpos','mo_c'])delete reply[k];
  for(const k of Object.keys(reply))if(/^l\d+$/.test(k))delete reply[k];
  let li=0;
  for(const w of (round.wins||[])){
   if(w.line==null||!Array.isArray(w.cells)||!w.cells.length)continue;
   const id=lineIdFor(w.cells);if(id==null)continue;
   reply['l'+(li++)]=id+'~'+amount(Number(w.pay)||0)+'~'+w.cells.map(([c,r])=>r*5+c).join('~');
  }
  if(Number.isFinite(Number(round.win)))reply.w=amount(Number(round.win));
  if(cum!=null&&Number.isFinite(Number(cum)))reply.tw=amount(Number(cum));
  return true;
 }
 // Recorded scenes only supply the renderer's protocol envelope. The number
 // of spins and all monetary totals come from the server, not the recording.
 function bonusSequence(data,o){
  if(!o||!o.fs||!Array.isArray(o.rounds)||o.rounds.length<2)return null;
  const source=data.natural, fsRounds=o.rounds.slice(1), total=fsRounds.length;
  const clean=reply=>{for(const k of Object.keys(reply))if(/^fs/.test(k)||/^mo/.test(k)||/^l\d+$/.test(k)||['is','stf','psym','g','bw','purtr','puri'].includes(k))delete reply[k];return reply};
  const base=clean(copy(source[0].reply));
  base.na='b';base.bw='1';base.g=source[0].reply.g;
  injectRound(base,o.rounds[0],o.rounds[0].win);
  const start=copy(source[1].reply);start.fsmax=String(total);start.fs='1';
  start.fswin=start.fsres='0.00';
  const seq=[{action:'doSpin',reply:base},{action:'doBonus',reply:start}];
  let cum=Number(o.rounds[0].win)||0;
  fsRounds.forEach((r,i)=>{
   const reply=clean(copy(source[2].reply));cum+=Number(r.win)||0;
   injectRound(reply,r,cum);reply.na=i===total-1?'c':'s';
   if(i===total-1){reply.fs_total=String(total);reply.fsend_total='1';reply.fsmul_total='1';reply.fswin_total=reply.fsres_total=amount(cum-Number(o.rounds[0].win||0));}
   else {reply.fs=String(i+2);reply.fsmax=String(total);reply.fsmul='1';reply.fswin=reply.fsres=amount(cum-Number(o.rounds[0].win||0));}
   seq.push({action:'doSpin',reply});
  });
  seq.push({action:'doCollect',reply:copy(source.at(-1).reply)});
  return seq;
 }
 function validCoin(q){const coin=Number(q.get('c')),lines=Number(q.get('l'));if(!Number.isFinite(coin)||coin<0.01||coin>25||lines!==10)throw new Error('Unsupported local test stake.');return coin}
 async function gameService(body){
  const q=new URLSearchParams(requestBody(body)),data=await fixtures,action=q.get('action');let reply;
  if(action==='doInit'){
   state.balance=(AURUM?await AURUM.start():null)??START_BALANCE;state.spins=0;state.pending=null;state.lastBet=0;state.lastWin=0;
   reply=copy(data.init);setCommon(reply,q);state.events.push('init');
  }else if(action==='doSpin'&&!state.pending){
   const coin=validCoin(q),purchase=q.has('pur'),pur=purchase?q.get('pur'):null;
   if(q.has('buy')||q.has('purchase')||(purchase&&!['0','1'].includes(pur)))throw new Error('Unsupported local bonus request.');
   const bet=round(coin*(purchase?1000:10));
   if(state.balance<bet){state.balance=(AURUM?await AURUM.topup(START_BALANCE):null)??START_BALANCE;state.events.push('low-balance-reset')}
   state.balance=round(state.balance-bet);if(AURUM){const _b=await AURUM.spin(bet,purchase?1:0);if(_b!=null)state.balance=_b;}state.lastBet=bet;state.lastWin=0;
   const count=++state.spins;let scale=coin/BASE_COIN*(AURUM?AURUM.k():1);
   const twM=n=>Array.isArray(data[n])?numeric(data[n].at(-2).reply.tw):0;
   const o=AURUM?AURUM.outcome():null;
   const clsFor=m=>{let best='loss',bd=Infinity;for(const n of ['winA','winB','winC','winD']){const t=twM(n);if(!(t>0))continue;const d=Math.abs(Math.log(m/(t/(10*BASE_COIN))));if(d<bd){bd=d;best=n}}return best};
   const scenario=purchase?'bonus':(o&&o.fs&&data.natural)?'natural':(o&&o.win>0)?clsFor(o.win/bet):(!o)?pickScene([[1/150,'natural'],[.16,'winA'],[.12,'winB'],[.12,'winC'],[.07,'winD']],n=>!!data[n]):'loss';
   if(!purchase&&scenario!=='loss'&&o&&o.win>0){const t=twM(scenario);if(t>0)scale=o.win/t;}
   if(purchase&&o&&Number.isFinite(o.win)){const t=twM(scenario);if(t>0)scale=o.win/t;}
   if(scenario==='loss')reply=copy(data.losses[(count-1)%data.losses.length]);
   else{
    const serverBonus=bonusSequence(data,o);
    const list=serverBonus||data[scenario];if(!Array.isArray(list)||list[0].action!=='doSpin'||list.at(-1).action!=='doCollect')throw new Error('Invalid local scenario');
    reply=copy(list[0].reply);
    const payout=o&&Number.isFinite(Number(o.win))?round(Number(o.win)):round(numeric(list.at(-2).reply.tw)*scale);
    state.pending={scenario,phase:1,coin,scale:serverBonus?1:scale,list:serverBonus,nextAction:list[1].action,payout,fsN:0,o:o||null};
    if(serverBonus)scale=1;
   }
   scaleReply(reply,scale,scale/(coin/BASE_COIN));{const ow=AURUM?AURUM.outcome():null;if(ow&&scenario!=='loss'){reply.w=amount(ow.win)}}if('c'in reply)reply.c=amount(coin);if('l'in reply)reply.l='10';
   // Блок 3.2: базовый раунд — сетка/тикеры/win из серверного rounds[0]
   if(o&&Array.isArray(o.rounds)&&o.rounds[0])injectRound(reply,o.rounds[0],o.rounds[0].win);
   setCommon(reply,q);
   state.events.push(`spin:${count}:${scenario}:0`);
  }else if(state.pending&&['doSpin','doBonus','doCollect'].includes(action)){
   const pending=state.pending,list=pending.list||data[pending.scenario],step=list[pending.phase];
   if(!step||step.action!==action)throw new Error('Unexpected local scenario action: '+action);
   if(action==='doSpin'){
    const coin=validCoin(q);if(q.has('pur')||coin!==pending.coin)throw new Error('Stake changed during a local bonus.');
   }
   reply=copy(step.reply);scaleReply(reply,pending.scale,pending.scale/(pending.coin/BASE_COIN));
   if('c'in reply)reply.c=amount(pending.coin);if('l'in reply)reply.l='10';
   // Блок 3.3: каждый фриспин-шаг — серверный раунд (fs-сессия, фолбэк на rounds[] из спин-ответа)
   if(action==='doSpin'&&pending.o&&pending.o.fs&&Array.isArray(pending.o.rounds)&&pending.o.rounds.length){
    const n=++pending.fsN;
    let round=pending.o.rounds[n]||null,cum=null;
    if(AURUM&&AURUM.fsStep){
     const j=await AURUM.fsStep(n);
     if(j&&j.rounds&&j.rounds[0]){round=j.rounds[0];cum=Number(j.total);}
    }
    if(round){
     if(cum==null)cum=Number(pending.o.rounds[0].win||0)+pending.o.rounds.slice(1,n+1).reduce((s,r)=>s+(Number(r.win)||0),0);
     injectRound(reply,round,cum);
     state.events.push(`fsstep:${state.spins}:${n}`);
    }
   }
   const phase=pending.phase++;pending.nextAction=list[pending.phase]?.action||null;
   if(action==='doCollect'){
    if(pending.phase!==list.length)throw new Error('Unexpected early collect.');
    state.balance=round(state.balance+pending.payout);if(AURUM){const _s=await AURUM.settle(pending.payout);if(_s!=null)state.balance=_s;}state.lastWin=pending.payout;state.pending=null;
    state.events.push(`collect:${state.spins}:${pending.scenario}`);
   }else state.events.push(`${action==='doBonus'?'bonus':'spin'}:${state.spins}:${pending.scenario}:${phase}`);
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
  if(this.__bassOffline)for(const k of props){try{delete this[k]}catch(_){}}
  this.__bassOffline=null;let u;try{u=new URL(String(url),location.href)}catch(_){}
  if(external(u)||intercepted(u)){
   const blocked=external(u);if(blocked)state.blocked.push(u.origin+u.pathname);
   this.__bassOffline={method:String(method),path:blocked?'/offline/blocked':u.pathname,cancelled:false,ready:false,type:''};
   return nativeOpen.call(this,method,'/offline/no-network',...rest);
  }
  return nativeOpen.call(this,method,url,...rest);
 };
 proto.getResponseHeader=function(name){const m=this.__bassOffline;if(!m)return nativeHeader.call(this,name);return m.ready&&String(name).toLowerCase()==='content-type'?m.type:null};
 proto.getAllResponseHeaders=function(){const m=this.__bassOffline;if(!m)return nativeHeaders.call(this);return m.ready?'content-type: '+m.type+'\r\n':''};
 proto.abort=function(){if(this.__bassOffline){this.__bassOffline.cancelled=true;return}return nativeAbort.call(this)};
 proto.send=function(body){
  const m=this.__bassOffline;if(!m)return nativeSend.apply(this,arguments);const xhr=this;
  Promise.resolve().then(()=>handle(m.method,m.path,body)).then(result=>{
   if(m.cancelled||xhr.__bassOffline!==m)return;const text=result.body,bytes=new TextEncoder().encode(text),raw=bytes.buffer;
   const response=xhr.responseType==='arraybuffer'?raw:xhr.responseType==='json'?JSON.parse(text||'null'):text;
   for(const [name,value] of Object.entries({readyState:4,status:200,statusText:'OK',response,responseText:text,responseURL:location.origin+m.path}))Object.defineProperty(xhr,name,{configurable:true,enumerable:true,get:()=>value});
   m.type=result.type;m.ready=true;xhr.dispatchEvent(new Event('readystatechange'));xhr.dispatchEvent(new ProgressEvent('load',{lengthComputable:true,loaded:bytes.length,total:bytes.length}));xhr.dispatchEvent(new ProgressEvent('loadend',{lengthComputable:true,loaded:bytes.length,total:bytes.length}));
  }).catch(error=>{if(m.cancelled)return;state.failures.push(String(error?.message||error));console.error('[Big Bass Splash offline test]',error);xhr.dispatchEvent(new ProgressEvent('error'));xhr.dispatchEvent(new ProgressEvent('loadend'))});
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
 window.__bassVisualLab=Object.freeze({getState:()=>({balance:state.balance,spins:state.spins,replies:state.replies,lastBet:state.lastBet,lastWin:state.lastWin,pending:state.pending?{scenario:state.pending.scenario,phase:state.pending.phase,nextAction:state.pending.nextAction}:null,events:state.events.slice(),failures:state.failures.slice(),blocked:state.blocked.slice()}),note:'Offline fixed visual scenarios; no real money or original server mathematics.'});
})();
