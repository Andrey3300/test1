/* Native Book visuals: outcomes and wallet are server-authoritative. */
const BOOK_SYNC=(()=>{
 const fetch=window.fetch.bind(window),q=new URLSearchParams(location.search),cfg=window.__AURUM_GAME_CONFIG||{},token=q.get('__token')||cfg.token,site=q.get('__site')||cfg.site,game=q.get('__game')||cfg.game||'11-book-of-dead';
 if(!token||!site)return null;
 const H={'Content-Type':'application/json',Authorization:'Bearer '+token};let pendingRequest=null;
 const RKEY='aurum.retry.'+game;
 try{const saved=sessionStorage.getItem(RKEY);if(saved)pendingRequest=JSON.parse(saved);}catch(_){}
 const setReq=v=>{pendingRequest=v;try{v?sessionStorage.setItem(RKEY,JSON.stringify(v)):sessionStorage.removeItem(RKEY);}catch(_){}};
 async function call(path,body){const r=await fetch(site+path,body?{method:'POST',headers:H,body:JSON.stringify(body)}:{headers:H});if(!r.ok){const j=await r.json().catch(()=>({}));throw Object.assign(Error('Book sync '+r.status),{status:r.status,code:j.error,balance:j.balance,serverMessage:j.message});}return r.json();}
 async function retry(path,body){for(let a=0;a<3;a++){try{return await call(path,body);}catch(e){if(a<2&&(!e.status||e.status===429||e.status>=500)){if(e.status===429)await new Promise(res=>setTimeout(res,600+a*500));continue;}throw e;}}}
 return {start:()=>retry('/api/sync/start?game='+encodeURIComponent(game)),
  async spin(coin,lines,denom){if(!pendingRequest)setReq({game,bet:coin*lines*denom/100,coin,lines,denom,requestId:'book_'+crypto.randomUUID().replaceAll('-','')});
   try{const j=await retry('/api/sync/spin',pendingRequest);setReq(null);return j;}
   catch(e){if(e&&(e.code==='insufficient_balance'||(e.status>=400&&e.status<500&&e.status!==409&&e.status!==429)))setReq(null);throw e;}},
  collect:id=>retry('/api/sync/book/collect',{id}),progress:(id,step)=>retry('/api/sync/book/progress',{id,step})};
})();
(() => {
 'use strict';
 const nf=window.fetch.bind(window),load=path=>nf(path).then(r=>{if(!r.ok)throw Error('Missing local resource: '+path);return r.json()});
 const assets={pre:load('/offline/prelaunch.json'),config:load('/offline/configuration.json'),game:load('/offline/game.json'),samples:load('/offline/samples.json')};
 const state={balance:0,displayBalance:0,spins:0,pending:null,winCoins:0,winCents:0,lastBet:0,lastWin:0,events:[],failures:[],blocked:[],replies:0,serverGrid:null};
 const clone=x=>JSON.parse(JSON.stringify(x));
 function syncHeader(tokens,nonce){
  try{
   if(typeof window!=='undefined'&&typeof window.__AURUM_SYNC_HEADER==='function')window.__AURUM_SYNC_HEADER(tokens,nonce);
   else if(typeof window!=='undefined'&&window.parent&&window.parent!==window)window.parent.postMessage({type:'sim-balance',tokens:Number(tokens),nonce},location.origin);
  }catch(_){}
 }
 if(typeof window!=='undefined'&&typeof window.__AURUM_ON_BALANCE_SYNC==='function'){
  window.__AURUM_ON_BALANCE_SYNC(msg=>{
   const bal=Number(msg&&typeof msg==='object'?(msg.tokens??msg.balance):msg);
   if(!BOOK_SYNC||state.pending||!Number.isFinite(bal))return;
   state.balance=Math.round(bal*100);state.displayBalance=state.balance;
   try{const gc=window.extcom&&(typeof window.extcom.gameCalls==='function'?window.extcom.gameCalls():window.extcom.gameCalls);if(gc&&typeof gc.BALANCE_UPDATE==='function')gc.BALANCE_UPDATE();}catch(_){}
  });
 }
 function getBookCalls(){
  try{const e=window.extcom;return e&&(typeof e.gameCalls==='function'?e.gameCalls():e.gameCalls);}catch(_){return null;}
 }
 function dismissBookNativeModal(){
  try{
   const gc=getBookCalls();
   if(gc&&typeof gc.MODAL_OK==='function')gc.MODAL_OK();
   else if(window.extcom&&typeof window.extcom.modalOk==='function')window.extcom.modalOk();
   if(gc&&typeof gc.EXTERNAL_MESSAGE_CLOSE==='function')gc.EXTERNAL_MESSAGE_CLOSE();
   else if(window.extcom&&typeof window.extcom.externalMessageHandled==='function')window.extcom.externalMessageHandled();
  }catch(_){}
 }
 function openBookLowModal(betDollars,msg){
  dismissBookNativeModal();
  if(typeof setTimeout==='function')setTimeout(dismissBookNativeModal,50);
  if(typeof window==='undefined'||typeof window.__AURUM_SHOW_LOW_BALANCE!=='function')return;
  if(typeof document!=='undefined'&&document.getElementById('aurum-low-balance-modal'))return;
  syncHeader(state.displayBalance/100);
  let msgClosed=false;
  const closeExtMsg=()=>{
   if(msgClosed)return;msgClosed=true;
   dismissBookNativeModal();
  };
  window.__AURUM_SHOW_LOW_BALANCE({
   game:'11-book-of-dead',
   balance:state.displayBalance/100,
   ...(Number.isFinite(betDollars)&&betDollars>0?{bet:betDollars}:{}),
   ...(msg?{message:msg}:{}),
   onClose:closeExtMsg,
   onTopup:b=>{
    state.balance=state.displayBalance=Math.round(Number(b)*100);
    syncHeader(state.displayBalance/100);
    closeExtMsg();
    try{
     const gc=getBookCalls();
     if(gc&&typeof gc.BALANCE_UPDATE==='function')gc.BALANCE_UPDATE();
     if(gc&&typeof gc.EXTERNAL_BALANCE_UPDATE==='function'){gc.EXTERNAL_BALANCE_UPDATE({balance:state.balance,additionalBalances:0,inGame:true});return;}
     if(window.extcom&&typeof window.extcom.externalInGameBalance==='function'){window.extcom.externalInGameBalance(state.balance);return;}
     if(gc&&typeof gc.BALANCE_UPDATE==='function')return;
    }catch(_){}
    return 'reload';
   }
  });
 }
 if(typeof window!=='undefined'){
  const attachExtcom=ext=>{
   if(!ext||ext.__aurumMsgHooked||typeof ext.addEventListener!=='function')return false;
   ext.__aurumMsgHooked=true;
   try{
    ext.addEventListener('MESSAGE',ev=>{
     if(ev&&Number(ev._id)===5&&BOOK_SYNC){
      openBookLowModal(state.lastBet?state.lastBet/100:undefined);
     }
    });
   }catch(_){}
   return true;
  };
  if(!attachExtcom(window.extcom)){
   try{
    let curExt=window.extcom;
    const d=Object.getOwnPropertyDescriptor(window,'extcom');
    if(!d||d.configurable){
     Object.defineProperty(window,'extcom',{configurable:true,enumerable:true,get:()=>curExt,set:v=>{curExt=v;attachExtcom(v);}});
    }
   }catch(_){}
   if(typeof setInterval==='function'){
    let tries=0;
    const t=setInterval(()=>{tries++;if(attachExtcom(window.extcom)||tries>200)clearInterval(t);},50);
   }
  }
 }
 function showFailure(){if(document.getElementById('book-sync-error'))return;const panel=document.createElement('div');panel.id='book-sync-error';panel.setAttribute('role','alert');panel.style.cssText='position:fixed;z-index:2147483647;inset:20% 8%;padding:24px;background:#20150f;color:#fff;border:2px solid #cfa850;font:18px sans-serif';const text=document.createElement('p');text.textContent='Book test session stopped. No replacement outcome was generated. Check your test-token balance or reload from the catalog. Any completed server cycle remains credited; reloading will not credit it twice.';const button=document.createElement('button');button.textContent='Reload session';button.onclick=()=>location.reload();panel.append(text,button);document.body.append(panel);}

 function localize(x){let s=JSON.stringify(x).replaceAll('__LOCAL_ORIGIN__',location.origin).replaceAll('__LOCAL_CDN__',location.origin+'/cdn/qacdn.playngonetwork.com');return JSON.parse(s)}
 const bytes=body=>typeof body==='string'?body:body==null?'':body instanceof URLSearchParams?body.toString():body instanceof ArrayBuffer||ArrayBuffer.isView(body)?new TextDecoder().decode(body):String(body);
 const packet=BookWire.packet;
 let outcome=null;
 async function service(raw){
  const args=bytes(raw).split(/\r?\n/),command=(args[2]||'').trim(),tokens=command.split(/\s+/),op=tokens[0],data=await assets.samples;state.replies++;
  if(op==='103')return packet(['103 "offline-test"']);
  if(op==='101')return packet(['103 "offline-test!1"','101 1 "DEMO" "" "" "offline-player" "offline"',`127 "${new Date().toISOString().replace(/\.\d+Z$/,'Z')}"`]);
  if(op==='104'){
   if(!BOOK_SYNC)throw Error('Launch Book from the catalog with a test-token session; standalone fixture outcomes are disabled');
   let j=await BOOK_SYNC.start();
   // The full server cycle was already credited atomically. A reload clears its
   // visual lock once, never charges/recredits it or invents a replacement spin.
   if(j.resume){j=await BOOK_SYNC.collect(j.resume.id);state.events.push('recovered-settled-cycle');}
   state.balance=Math.round(j.balance*100);state.displayBalance=state.balance;state.pending=null;outcome=null;state.events.push('init');
   syncHeader(state.displayBalance/100,j.nonce);
   return data.init.replace(/^52 \d+ 0 0$/m,'52 '+state.balance+' 0 0');
  }
  if(op==='0'||op==='')return packet([]);
  if(op==='52')return packet(['52 '+state.balance+' 0 0']);
  if(op==='1'){
   if(state.pending)throw Error('Spin before collect');if(!BOOK_SYNC)throw Error('Book needs a test-token session');
   const coin=Number(tokens[1]),lines=Number(tokens[2]),denom=Number(tokens[3]),betCents=Math.round(coin*lines*denom);
   const hasLowUI=typeof window!=='undefined'&&typeof window.__AURUM_SHOW_LOW_BALANCE==='function';
   const lowPacket=msg=>{
    openBookLowModal(betCents/100,msg);
    return packet(['90 '+state.balance+' 5 "" "" 0','52 '+state.balance+' 0 0']);
   };
   if(hasLowUI&&Number.isFinite(betCents)&&betCents>state.balance)return lowPacket();
   let j;
   try{j=await BOOK_SYNC.spin(coin,lines,denom);}
   catch(e){
    if(e&&e.code==='insufficient_balance'&&Number.isFinite(Number(e.balance))){
     state.balance=state.displayBalance=Math.round(Number(e.balance)*100);
     if(hasLowUI)return lowPacket(e.serverMessage);
    }
    throw e;
   }
   if(!j.result?.rounds?.length)throw Error('Missing server Book grid');
   outcome=j;state.balance=Math.round(j.balance*100);state.lastBet=coin*lines*denom;state.lastWin=0;state.spins++;
   const r=j.result.rounds[0];state.serverGrid=r.grid;state.winCents=Math.round(r.win*100);state.winCoins=BookWire.context(j).coins(r.win);
   state.pending=j.pending?{kind:j.result.fs?'bonus':'win',ready:!j.result.fs,frames:j.result.fs?.played||0}:null;
   state.displayBalance=state.pending?Math.max(0,state.balance-Math.round((Number(j.win)||0)*100)):state.balance;
   syncHeader(state.displayBalance/100,j.nonce);
   state.events.push(`spin:${state.spins}:${j.result.fs?'bonus':r.win?'win':'loss'}`);return packet(BookWire.base(j));
  }
  if(op==='2'&&tokens[1]==='6'){
   if(!state.pending||state.pending.kind!=='bonus'||state.pending.ready)throw Error('Bonus outside trigger');
   const rows=BookWire.bonus(outcome);state.pending.ready=true;state.winCents=Math.round(outcome.win*100);state.winCoins=BookWire.context(outcome).coins(outcome.win);state.events.push('bonus-ready:'+state.pending.frames);return packet(rows);
  }
  if(op==='7'){
   const step=Number(tokens[1]);if(!state.pending?.ready||state.pending.kind!=='bonus'||!Number.isInteger(step)||step<0||step>state.pending.frames)throw Error('Invalid bonus progress');
   await BOOK_SYNC.progress(outcome.id,step);state.events.push('bonus-frame:'+step);return packet([`83 ${step}`]);
  }
  if(op==='4'&&tokens[1]==='0'){
   if(!state.pending?.ready)throw Error('Collect before completed cycle');
   const j=await BOOK_SYNC.collect(outcome.id);state.balance=Math.round(j.balance*100);state.displayBalance=state.balance;state.lastWin=state.winCents;
   syncHeader(state.displayBalance/100,j.nonce);
   const ans=packet([`5 ${state.winCoins}`,`6 ${state.winCents}`,`52 ${state.balance} 0 0`]);state.events.push('collect:'+state.winCoins);state.pending=null;state.winCoins=state.winCents=0;return ans;
  }
  if(op==='4')throw Error('Gamble disabled for approximate Book model');
  throw Error('Unsupported Book packet: '+op);
 }
 async function handle(method,path,raw){
  if(/\/games\/(?:getgamebygid\/[^/]+|310)$/i.test(path))return {type:'application/json; charset=utf-8',body:JSON.stringify(await assets.game)};
  if(path.toLowerCase()==='/configuration/prelaunchconfiguration')return {type:'application/json; charset=utf-8',body:JSON.stringify(localize(await assets.pre))};
  if(path.toLowerCase()==='/configuration/v2')return {type:'application/json; charset=utf-8',body:JSON.stringify(localize(await assets.config))};
  if(path==='/offline/flyp')return {type:'text/plain; charset=utf-8',body:await service(raw)};
  return {type:'text/plain; charset=utf-8',body:''};
 }
 const external=u=>u&&/^https?:$/.test(u.protocol)&&u.origin!==location.origin;
 const interested=u=>u&&(/\/games\/(?:getgamebygid\/[^/]+|310)$/i.test(u.pathname)||/\/configuration\/(?:prelaunchconfiguration|v2)$/i.test(u.pathname)||u.pathname==='/offline/flyp');
 const proto=XMLHttpRequest.prototype,open=proto.open,send=proto.send,abort=proto.abort,getHeader=proto.getResponseHeader,getHeaders=proto.getAllResponseHeaders;
 const props=['readyState','status','statusText','response','responseText','responseURL'];
 proto.open=function(method,url,...rest){if(this.__bookOffline)for(const k of props)try{delete this[k]}catch(_){}this.__bookOffline=null;let u;try{u=new URL(String(url),location.href)}catch(_){}
  if(external(u)||interested(u)){const blocked=external(u);if(blocked)state.blocked.push(u.origin+u.pathname);this.__bookOffline={method:String(method),path:blocked?'/offline/blocked':u.pathname,cancelled:false,ready:false,type:''};return open.call(this,method,'/offline/no-network',...rest)}return open.call(this,method,url,...rest)};
 proto.getResponseHeader=function(name){let m=this.__bookOffline;if(!m)return getHeader.call(this,name);return m.ready&&String(name).toLowerCase()==='content-type'?m.type:null};
 proto.getAllResponseHeaders=function(){let m=this.__bookOffline;if(!m)return getHeaders.call(this);return m.ready?'content-type: '+m.type+'\r\n':''};
 proto.abort=function(){if(this.__bookOffline){this.__bookOffline.cancelled=true;return}return abort.call(this)};
 proto.send=function(body){let m=this.__bookOffline;if(!m)return send.apply(this,arguments);let xhr=this;
  Promise.resolve().then(()=>handle(m.method,m.path,body)).then(result=>{if(m.cancelled||xhr.__bookOffline!==m)return;let text=result.body,b=new TextEncoder().encode(text),response=xhr.responseType==='arraybuffer'?b.buffer:xhr.responseType==='json'?JSON.parse(text||'null'):text;
   for(const [k,v] of Object.entries({readyState:4,status:200,statusText:'OK',response,responseText:text,responseURL:location.origin+m.path}))Object.defineProperty(xhr,k,{configurable:true,enumerable:true,get:()=>v});
   m.type=result.type;m.ready=true;xhr.dispatchEvent(new Event('readystatechange'));xhr.dispatchEvent(new ProgressEvent('load',{lengthComputable:true,loaded:b.length,total:b.length}));xhr.dispatchEvent(new ProgressEvent('loadend',{lengthComputable:true,loaded:b.length,total:b.length}));
  }).catch(e=>{if(m.cancelled)return;state.failures.push(String(e?.message||e));showFailure();console.error('[Book offline test]',e);xhr.dispatchEvent(new ProgressEvent('error'));xhr.dispatchEvent(new ProgressEvent('loadend'))})};
 window.fetch=function(input,options={}){let u;try{u=new URL(typeof input==='string'?input:input.url,location.href)}catch(_){}
  if(external(u)){state.blocked.push(u.origin+u.pathname);return Promise.resolve(new Response(null,{status:204}))}
  if(interested(u))return handle(options.method||'GET',u.pathname,options.body).then(r=>new Response(r.body,{status:200,headers:{'Content-Type':r.type}}));return nf(input,options)};
 function blockSrc(proto,fallback){let d=Object.getOwnPropertyDescriptor(proto,'src');if(!d?.get||!d?.set)return;Object.defineProperty(proto,'src',{...d,set(value){try{let u=new URL(String(value),location.href);if(external(u)){state.blocked.push(u.origin+u.pathname);value=fallback}}catch(_){}d.set.call(this,value)}})}
 blockSrc(HTMLScriptElement.prototype,'/offline/noop.js');blockSrc(HTMLIFrameElement.prototype,'/offline/blank.html');blockSrc(HTMLImageElement.prototype,'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==');
 try{navigator.sendBeacon=()=>true}catch(_){}
 window.__bookVisualLab=Object.freeze({getState:()=>clone(state),note:'Server-generated approximate Book grids; test tokens only. Gamble disabled.'});
})();
