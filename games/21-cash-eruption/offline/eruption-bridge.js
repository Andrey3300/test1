/* Server-authoritative IGT native cycle adapter. No local wallet fallback, forced
   bonus, implicit topup, fitted server-win replacement or client settlement. */
(() => {
 'use strict';
 const nativeFetch=window.fetch.bind(window),cfg=window.__AURUM_GAME_CONFIG||{},q=new URLSearchParams(location.search),token=q.get('__token')||cfg.token;
 const fixtures=nativeFetch('/offline/mock-data.json').then(r=>{if(!r.ok)throw Error('Native templates missing');return r.json();});
 const copy=structuredClone,state={balanceCents:0,displayCents:0,spins:0,replies:0,lastId:'LOCAL-0',lastWinCents:0,lastBetCents:0,cycle:null,cursor:0,ready:false,failed:false,events:[],failures:[],blocked:[]};
 let cachedSig=null,cachedReply=null,inFlight=null,inFlightSig=null,initPromise=null,lastNonce=null;
 const credits=n=>(n/100).toFixed(2);
 function syncHeader(tokens,nonce){
  try{
   if(typeof window!=='undefined'&&typeof window.__AURUM_SYNC_HEADER==='function')window.__AURUM_SYNC_HEADER(tokens,nonce);
   else if(typeof window!=='undefined'&&window.parent&&window.parent!==window)window.parent.postMessage({type:'sim-balance',tokens:Number(tokens),nonce},location.origin);
  }catch(_){}
 }
 if(typeof window!=='undefined'&&typeof window.__AURUM_ON_BALANCE_SYNC==='function'){
  window.__AURUM_ON_BALANCE_SYNC(msg=>{
   const bal=Number(msg&&typeof msg==='object'?(msg.tokens??msg.balance):msg);
   if(state.failed||state.cycle||!Number.isFinite(bal))return;
   state.balanceCents=Math.round(bal*100);state.displayCents=state.balanceCents;
  });
 }
 function note(s){state.events.push(s);if(state.events.length>200)state.events.shift();}
 function fail(error){state.failed=true;const message=String(error?.message||'Connection failed');state.failures.push(message);console.error('[Cash Eruption]',message);if(document.getElementById('eruption-error'))return;const panel=document.createElement('div');panel.id='eruption-error';Object.assign(panel.style,{position:'fixed',inset:'20%',padding:'24px',background:'#25150f',color:'#fff',zIndex:2147483647,border:'2px solid #dbad58',font:'16px sans-serif'});const text=document.createElement('p');text.textContent='Unable to confirm the game step. Do not repeat the bet: your balance and any unfinished bonus are saved on the server. Reload the game to restore. '+message;const button=document.createElement('button');button.textContent='Reload';button.onclick=()=>location.reload();panel.append(text,button);document.body.append(panel);}
 async function call(path,body){if(!token)throw Error('Open Cash Eruption from the catalog after signing in.');const init={headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},...(body?{method:'POST',body:JSON.stringify(body)}:{})};
  // Retry exactly the same idempotent request after a lost response or 429, never a new spin.
  let r;for(let i=0;i<3;i++){try{r=await nativeFetch(path,init);if(r.status===429&&i<2){await new Promise(res=>setTimeout(res,600+i*500));continue;}break;}catch(e){if(i===2)throw e;}}
  if(!r?.ok){const j=await r?.json?.().catch(()=>({}))||{};throw Object.assign(Error(j.message||'Server rejected the request ('+(r?.status||'network')+').'),{status:r?.status,code:j.error,balance:j.balance,serverMessage:j.message});}return r.json();
 }
 function bodyText(b){if(typeof b==='string')return b;if(b instanceof URLSearchParams)return b.toString();if(b instanceof ArrayBuffer||ArrayBuffer.isView(b))return new TextDecoder().decode(b);if(b==null)return '';throw Error('Unsupported request body');}
 function parse(body){const text=bodyText(body);let v;try{v=JSON.parse(text);}catch{const p=new URLSearchParams(text);v={gamePayload:JSON.parse(p.get('gamePayload'))};}if(typeof v.gamePayload==='string')v.gamePayload=JSON.parse(v.gamePayload);return v.gamePayload?.GameLogicRequest||v.GameLogicRequest||v;}
 function account(j){if(!Number.isFinite(j.tokens)||!Number.isInteger(j.nonce))throw Error('Invalid server account');lastNonce=j.nonce;state.balanceCents=Math.round(j.tokens*100);}
 function setBalance(g){g.OutcomeDetail.Balance=credits(state.displayCents);g.Balances={'@totalBalance':credits(state.displayCents),Balance:{'@name':'FREE','#text':credits(state.displayCents)}};}
 async function initialize(data){const j=await call('/api/sync/start?game=21-cash-eruption');account(j);state.cycle=j.resume||null;state.cursor=0;state.displayCents=state.cycle?Math.max(0,state.balanceCents-Math.round((Number(state.cycle.win)||0)*100)):state.balanceCents;const init=copy(data.init),g=init.RGSResponse.GameLogicResponse;g.OutcomeDetail.TransactionId=state.lastId;if(state.cycle)g.PatternSliderInput.BetPerPattern=String(state.cycle.stake.betPerPattern);setBalance(g);syncHeader(state.displayCents/100,lastNonce);state.ready=true;note(state.cycle?'resume-queued':'init');return init;}
 if(typeof window!=='undefined'&&typeof document!=='undefined'&&typeof MutationObserver==='function'){
  let igtObs=false;
  const watchIGT=()=>{
   if(igtObs||!document.documentElement)return;
   igtObs=true;
   const obs=new MutationObserver(()=>{
    if(typeof window.__AURUM_SHOW_LOW_BALANCE!=='function')return;
    const boxes=document.querySelectorAll('.MB_overlay, div[style*="z-index: 9999"]');
    for(const box of boxes){
     if(box.__aurumHandled||box.style.display==='none'||box.style.visibility==='hidden')continue;
     const txt=box.textContent||'';
     if(!/insufficient|9050|cd-109/i.test(txt))continue;
     box.__aurumHandled=true;
     box.style.opacity='0';box.style.pointerEvents='none';
     const btns=Array.from(box.querySelectorAll('.MB_Button, button, div[style*="cursor: pointer"]'));
     const abortBtn=btns.find(b=>/abort/i.test(b.textContent||''))||btns[0];
     if(abortBtn)setTimeout(()=>{try{abortBtn.click();}catch(_){}setTimeout(()=>{try{box.style.opacity='';box.style.pointerEvents='';box.__aurumHandled=false;}catch(_){}},60);},0);
     syncHeader(state.displayCents/100,lastNonce);
     if(!document.getElementById('aurum-low-balance-modal')){
      window.__AURUM_SHOW_LOW_BALANCE({game:'21-cash-eruption',balance:state.displayCents/100,bet:state.lastBetCents?state.lastBetCents/100:undefined,onTopup:'reload'});
     }
     break;
    }
   });
   obs.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['style']});
  };
  if(document.documentElement)watchIGT();
  else if(typeof document.addEventListener==='function')document.addEventListener('DOMContentLoaded',watchIGT,{once:true});
 }
 async function consume(req,data){
  if(state.failed||!state.ready)throw Error('Game is not ready');if(req.ActionInput?.Action!=='play')throw Error('Unsupported action');
  const bet=Number(req.PatternSliderInput?.BetPerPattern),lines=Number(req.PatternSliderInput?.PatternsBet),previous=String(req.TransactionId||'');
  if(!Number.isInteger(bet)||!data.bets.includes(bet)||lines!==20)throw Error('Invalid native stake');if(previous!==state.lastId)throw Error('Out-of-sequence native transaction');
  if(!state.cycle){
   const betCents=bet*20,hasLowUI=typeof window!=='undefined'&&typeof window.__AURUM_SHOW_LOW_BALANCE==='function';
   const lowEx=msg=>{
    syncHeader(state.displayCents/100,lastNonce);
    if(hasLowUI&&(typeof document==='undefined'||!document.getElementById('aurum-low-balance-modal'))){
     window.__AURUM_SHOW_LOW_BALANCE({game:'21-cash-eruption',balance:state.displayCents/100,bet:betCents/100,message:msg,onTopup:'reload'});
    }
    const g=copy(data.init.RGSResponse.GameLogicResponse);
    g.TransactionId='';
    g.OutcomeDetail.TransactionId=state.lastId;
    g.OutcomeDetail.Stage='BaseGame';
    g.OutcomeDetail.NextStage='BaseGame';
    g.OutcomeDetail.GameStatus='Initial';
    g.OutcomeDetail.Payout='0.00';
    if(g.PatternSliderInput){g.PatternSliderInput.BetPerPattern=String(bet);g.PatternSliderInput.PatternsBet=String(lines);}
    setBalance(g);
    return {RGSResponse:{GameLogicResponse:g}};
   };
   if(hasLowUI&&betCents>state.displayCents)return lowEx();
   let j;
   try{j=await call('/api/sync/spin',{game:'21-cash-eruption',requestId:crypto.randomUUID(),bet:bet/5,betPerPattern:bet,lines:20});}
   catch(e){
    if(e&&e.code==='insufficient_balance'&&Number.isFinite(Number(e.balance))){
     state.balanceCents=Math.round(Number(e.balance)*100);state.displayCents=state.balanceCents;
     if(hasLowUI)return lowEx(e.serverMessage);
    }
    throw e;
   }
   account(j);if(!j.result?.nativeReplies?.length)throw Error('Missing native cycle');state.cycle=j;state.cursor=0;state.spins++;state.lastBetCents=betCents;
  }
  const cycle=state.cycle;if(cycle.stake.betPerPattern!==bet)throw Error('Stake locked during bonus');const index=state.cursor;
  if(index>=cycle.result.nativeReplies.length)throw Error('Native cycle exhausted');
  if(index>0){const j=await call('/api/sync/eruption/step',{id:cycle.id,step:index});account(j);}
  const g=copy(cycle.result.nativeReplies[index]);if(!g.OutcomeDetail)throw Error('Missing native outcome');
  const lastStep=index===cycle.result.nativeReplies.length-1;
  state.displayCents=lastStep?state.balanceCents:Math.max(0,state.balanceCents-Math.round((Number(cycle.win)||0)*100));
  g.TransactionId=previous;state.lastId='LOCAL-'+(++state.replies);g.OutcomeDetail.TransactionId=state.lastId;setBalance(g);syncHeader(state.displayCents/100,lastNonce);state.cursor++;
  const o=g.OutcomeDetail;note('play:'+cycle.id+':'+index+':'+o.Stage+'>'+o.NextStage+':'+o.Payout);
  if(state.cursor===cycle.result.nativeReplies.length){if(o.NextStage!=='BaseGame')throw Error('Unclosed native cycle');state.lastWinCents=Math.round(cycle.win*100);state.cycle=null;state.cursor=0;}
  return {RGSResponse:{GameLogicResponse:g}};
 }
 async function play(req,data){const sig=JSON.stringify(req);if(sig===cachedSig)return copy(cachedReply);if(inFlight){if(sig===inFlightSig)return copy(await inFlight);throw Error('Overlapping native requests');}inFlightSig=sig;inFlight=consume(req,data);try{const r=await inFlight;if(r?.RGSResponse?.GameLogicResponse&&r.RGSResponse.GameLogicResponse.TransactionId){cachedSig=sig;cachedReply=copy(r);}return r;}finally{inFlight=null;inFlightSig=null;}}
 async function handle(method,path,body){const data=await fixtures,ep=path.split(';')[0].replace(/\/$/,'');if(/^\/extern\/v1\/competitions\/(?:visibleCpt|publishCpt)$/.test(ep))return {status:'DISABLED',competitions:[]};if(String(method).toUpperCase()!=='POST')throw Error('Unsupported service method');
  if(ep==='/skb/authenticate')return copy(data.auth);if(ep==='/skb/currency')return copy(data.currency);
  if(ep==='/skb/initstate'){if(!initPromise)initPromise=initialize(data);return copy(await initPromise);}
  if(ep==='/skb/paytable')return copy(data.paytable);if(ep==='/skb/play')return play(parse(body),data);
  if(ep==='/skb/playerbalance')return {RGSResponse:{Balances:{'@totalBalance':credits(state.displayCents),Balance:{'@name':'FREE','#text':credits(state.displayCents)}}}};
  if(['/skb/close','/skb/keepalive','/skb/heartbeat'].includes(ep))return {RGSResponse:{Status:'Success'}};throw Error('Unsupported local service');
 }
 const external=u=>u&&/^https?:$/.test(u.protocol)&&u.origin!==location.origin;
 const intercepted=u=>u&&(/^\/skb\/(authenticate|currency|initstate|paytable|play|playerbalance|close|keepalive|heartbeat)(?:;[^/]*)?\/?$/.test(u.pathname)||/^\/extern\/v1\/competitions\/(?:visibleCpt|publishCpt)$/.test(u.pathname));
 const proto=XMLHttpRequest.prototype,open=proto.open,send=proto.send,abort=proto.abort,header=proto.getResponseHeader,headers=proto.getAllResponseHeaders;
 const props=['readyState','status','statusText','response','responseText','responseURL'];
 proto.open=function(method,url,...rest){
  if(this.__eruptionOffline)for(const k of props){try{delete this[k]}catch(_){}}
  this.__eruptionOffline=null;let u;try{u=new URL(String(url),location.href)}catch(_){}
  if(external(u)||intercepted(u)){
   const blocked=external(u);if(blocked)state.blocked.push(u.origin+u.pathname);
   this.__eruptionOffline={method:String(method),path:blocked?'/offline/blocked':u.pathname,blocked,cancelled:false,ready:false};
   return open.call(this,method,'/offline/no-network',...rest);
  }
  return open.call(this,method,url,...rest);
 };
 proto.getResponseHeader=function(n){const m=this.__eruptionOffline;if(!m)return header.call(this,n);return m.ready&&String(n).toLowerCase()==='content-type'?'application/json; charset=utf-8':null};
 proto.getAllResponseHeaders=function(){const m=this.__eruptionOffline;if(!m)return headers.call(this);return m.ready?'content-type: application/json; charset=utf-8\r\n':''};
 proto.abort=function(){if(this.__eruptionOffline){this.__eruptionOffline.cancelled=true;return}return abort.call(this)};
 proto.send=function(body){
  const m=this.__eruptionOffline;if(!m)return send.apply(this,arguments);const xhr=this;
  Promise.resolve().then(()=>m.blocked?{}:handle(m.method,m.path,body)).then(result=>{
   if(m.cancelled||xhr.__eruptionOffline!==m)return;
   const text=JSON.stringify(result),bytes=new TextEncoder().encode(text);
   const response=xhr.responseType==='arraybuffer'?bytes.buffer:xhr.responseType==='json'?result:text;
   for(const [name,value] of Object.entries({readyState:4,status:200,statusText:'OK',response,responseText:text,responseURL:location.origin+m.path}))Object.defineProperty(xhr,name,{configurable:true,enumerable:true,get:()=>value});
   m.ready=true;xhr.dispatchEvent(new Event('readystatechange'));xhr.dispatchEvent(new ProgressEvent('load',{lengthComputable:true,loaded:bytes.length,total:bytes.length}));xhr.dispatchEvent(new ProgressEvent('loadend',{lengthComputable:true,loaded:bytes.length,total:bytes.length}));
  }).catch(error=>{if(m.cancelled)return;fail(error);xhr.dispatchEvent(new ProgressEvent('error'));xhr.dispatchEvent(new ProgressEvent('loadend'))});
 };
 window.fetch=function(input,options={}){
  let u;try{u=new URL(typeof input==='string'?input:input.url,location.href)}catch(_){}
  if(external(u)){state.blocked.push(u.origin+u.pathname);return Promise.resolve(new Response(null,{status:204}))}
  if(intercepted(u))return handle(options.method||'GET',u.pathname,options.body).then(r=>new Response(JSON.stringify(r),{status:200,headers:{'Content-Type':'application/json; charset=utf-8'}})).catch(e=>{fail(e);throw e;});
  return nativeFetch(input,options);
 };
 function localize(proto,fallback){let d=Object.getOwnPropertyDescriptor(proto,'src');if(!d?.get||!d?.set)return;Object.defineProperty(proto,'src',{...d,set(value){try{let u=new URL(String(value),location.href);if(external(u)){state.blocked.push(u.origin+u.pathname);value=fallback}}catch(_){}d.set.call(this,value)}})}
 localize(HTMLScriptElement.prototype,'/offline/noop.js');localize(HTMLIFrameElement.prototype,'/offline/blank.html');localize(HTMLImageElement.prototype,'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==');
 try{navigator.sendBeacon=()=>true}catch(_){}

 window.__eruptionVisualLab=Object.freeze({getState:()=>({balanceCents:state.balanceCents,spins:state.spins,replies:state.replies,lastId:state.lastId,lastWinCents:state.lastWinCents,lastBetCents:state.lastBetCents,ready:state.ready,failed:state.failed,cycleId:state.cycle?.id||null,feature:state.cycle?{kind:state.cycle.result.feature,step:state.cursor,total:state.cycle.result.nativeReplies.length}:null,events:[...state.events],failures:[...state.failures],blocked:[...state.blocked]}),note:'Approximate96% whole-cycle model; original IGT visuals, not original probabilities. No bonus buy or forced-outcome controls.'});
})();
