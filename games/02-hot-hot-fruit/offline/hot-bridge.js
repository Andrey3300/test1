/* Hot Hot Fruit: coherent server cycle, calibrated recorded outcomes, not native
   Habanero RNG/tails. No payout fitting, implicit top-up or paid free steps. */
const HOT_SYNC=(()=>{
 const nf=window.fetch.bind(window),q=new URLSearchParams(location.search),cfg=window.__AURUM_GAME_CONFIG||{},token=q.get('__token')||cfg.token,site=q.get('__site')||cfg.site,game='02-hot-hot-fruit';if(!token||!site)return null;let pendingRequest=null;
 async function call(path,body){const r=await nf(site+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},...(body?{body:JSON.stringify(body)}:{})});if(!r.ok){const j=await r.json().catch(()=>({}));throw Object.assign(Error('Hot sync '+r.status),{status:r.status,code:j.error,balance:j.balance,serverMessage:j.message});}return r.json();}
 async function retry(path,body){for(let a=0;a<3;a++){try{return await call(path,body);}catch(e){if(a<2&&(!e.status||e.status===429||e.status>=500)){if(e.status===429)await new Promise(res=>setTimeout(res,600+a*500));continue;}throw e;}}}
 return {start:()=>retry('/api/sync/start?game='+game),
  async spin(p){if(!pendingRequest)pendingRequest={game,coinValue:p.coinValue,betLevel:p.betLevel,numLines:p.numLines,bet:Math.round(p.coinValue*p.betLevel*p.numLines*100)/100,requestId:'hot_'+crypto.randomUUID().replaceAll('-','')};try{const j=await retry('/api/sync/spin',pendingRequest);pendingRequest=null;return j;}catch(e){if(e&&(e.code==='insufficient_balance'||(e.status>=400&&e.status<500&&e.status!==409&&e.status!==429)))pendingRequest=null;throw e;}},
  step:(id,step)=>retry('/api/sync/hot/step',{id,step}),finish:id=>retry('/api/sync/hot/finish',{id})};
})();
(() => {
 'use strict';
 // Scoped catalog bootstrap rewrites script.src to an absolute asset URL.
 // Habanero's loader keys execution acknowledgements by the original relative
 // src. Preserve that attribute for its jsComplete check, not a fake success.
 const scriptSrc=new WeakMap(),sd=Object.getOwnPropertyDescriptor(HTMLScriptElement.prototype,'src'),ga=Element.prototype.getAttribute,sa=Element.prototype.setAttribute;
 if(sd?.set)Object.defineProperty(HTMLScriptElement.prototype,'src',{...sd,set(value){scriptSrc.set(this,String(value));sd.set.call(this,value);}});
 Element.prototype.setAttribute=function(name,value){if(this instanceof HTMLScriptElement&&String(name).toLowerCase()==='src')scriptSrc.set(this,String(value));return sa.call(this,name,value);};
 Element.prototype.getAttribute=function(name){return this instanceof HTMLScriptElement&&String(name).toLowerCase()==='src'&&scriptSrc.has(this)?scriptSrc.get(this):ga.call(this,name);};
 const state={balance:0,displayBalance:0,spins:0,freeSteps:0,pending:null,lastBet:0,lastWin:0,lastTotalWin:0,events:[],failures:[]},clone=o=>JSON.parse(JSON.stringify(o));
 const templates=window.fetch('/offline/mock-data.json').then(r=>{if(!r.ok)throw Error('Missing local Hot startup');return r.json();}),textDecoder=new TextDecoder();
 function syncHeader(tokens,nonce){
  try{
   if(typeof window!=='undefined'&&typeof window.__AURUM_SYNC_HEADER==='function')window.__AURUM_SYNC_HEADER(tokens,nonce);
   else if(typeof window!=='undefined'&&window.parent&&window.parent!==window)window.parent.postMessage({type:'sim-balance',tokens:Number(tokens),nonce},location.origin);
  }catch(_){}
 }
 if(typeof window!=='undefined'&&typeof window.__AURUM_ON_BALANCE_SYNC==='function'){
  window.__AURUM_ON_BALANCE_SYNC(msg=>{
   const bal=Number(msg&&typeof msg==='object'?(msg.tokens??msg.balance):msg);
   if(!HOT_SYNC||state.pending||!Number.isFinite(bal))return;
   state.balance=bal;state.displayBalance=bal;
   try{if(window._B?.bG?.a)window._B.bG.a().callRefreshBalance(true);}catch(_){}
  });
 }
 function forceSkipLocalFundsCheck(){
  try{
   if(typeof window==='undefined')return;
   if(window._settings&&typeof window._settings==='object')window._settings.SkipLocalFundsCheck=true;
   let curSettings=window._settings;
   const d=Object.getOwnPropertyDescriptor(window,'_settings');
   if(!d||d.configurable){
    Object.defineProperty(window,'_settings',{configurable:true,enumerable:true,get:()=>curSettings,set:v=>{curSettings=v;if(v&&typeof v==='object')v.SkipLocalFundsCheck=true;}});
   }
  }catch(_){}
 }
 forceSkipLocalFundsCheck();
 function hookHotErrorUI(){
  try{
   if(typeof window==='undefined')return;
   let tries=0;
   const timer=setInterval(()=>{
    tries++;
    const cs=window._B&&window._B.cS&&typeof window._B.cS.a==='function'?window._B.cS.a():null;
    if(cs&&typeof cs.showError==='function'){
     clearInterval(timer);
     if(!cs.__aurumShowErrorWrapped){
      const orig=cs.showError.bind(cs);
      cs.__aurumShowErrorWrapped=true;
      cs.showError=function(code,msg,...rest){
       if(typeof window.__AURUM_SHOW_LOW_BALANCE==='function'&&/nofunds|insufficient/i.test(String(code||'')+' '+String(msg||''))){
        if(typeof document==='undefined'||!document.getElementById('aurum-low-balance-modal')){
         syncHeader(state.displayBalance);
         window.__AURUM_SHOW_LOW_BALANCE({
          game:'02-hot-hot-fruit',balance:state.displayBalance,bet:state.lastBet||undefined,
          onTopup:b=>{state.balance=Number(b);state.displayBalance=state.balance;syncHeader(state.displayBalance);try{if(window._B?.bG?.a)window._B.bG.a().callRefreshBalance(true);}catch(_){}}
         });
        }
        return;
       }
       return orig(code,msg,...rest);
      };
     }
    }else if(tries>200)clearInterval(timer);
   },50);
  }catch(_){}
 }
 if(typeof setInterval==='function'&&typeof document!=='undefined')hookHotErrorUI();
 function hotLowReply(req,bet,msg){
  syncHeader(state.displayBalance);
  if(typeof window!=='undefined'&&typeof window.__AURUM_SHOW_LOW_BALANCE==='function'){
   if(typeof document==='undefined'||!document.getElementById('aurum-low-balance-modal')){
    window.__AURUM_SHOW_LOW_BALANCE({
     game:'02-hot-hot-fruit',balance:state.displayBalance,bet,message:msg,
     onTopup:b=>{state.balance=Number(b);state.displayBalance=state.balance;syncHeader(state.displayBalance);try{if(window._B?.bG?.a)window._B.bG.a().callRefreshBalance(true);}catch(_){}}
    });
   }
  }
  return {header:{st:new Date().toISOString(),player:{gamesymbol:'$',displaybalance:state.displayBalance,realbalance:0}},error:{message:msg||'Insufficient balance',code:'GAMEERROR_NOFUNDS',type:0},game:{dts:new Date().toISOString()},grid:typeof req.grid==='string'?req.grid:'offline-test'};
 }
 function showFailure(){if(document.getElementById('hot-sync-error'))return;const p=document.createElement('div');p.id='hot-sync-error';p.setAttribute('role','alert');p.style.cssText='position:fixed;z-index:2147483647;inset:20% 8%;padding:24px;background:#221817;color:#fff;border:2px solid #ffad57;font:18px sans-serif';p.textContent='Hot Hot Fruit session paused. Check your balance or reload the game from the catalog. Any settled round is stored on the server and will not be charged again.';document.body.append(p);}
 function parseBody(body){if(typeof body==='string')return JSON.parse(body);if(body instanceof ArrayBuffer||ArrayBuffer.isView(body))return JSON.parse(textDecoder.decode(body));throw Error('Unsupported local game request format');}
 async function handle(body){
  const req=parseBody(body),data=await templates;if(!req?.game||!['init','game','balance'].includes(req.game.action))throw Error('Unsupported Hot command');if(!HOT_SYNC)throw Error('Launch Hot from authenticated catalog');let reply;
  if(req.game.action==='balance'){
   try{const j=await HOT_SYNC.start();if(Number.isFinite(Number(j?.balance))&&!state.pending){state.balance=Number(j.balance);state.displayBalance=state.balance;syncHeader(state.displayBalance,j.nonce);}}catch(_){}
   return {header:{st:new Date().toISOString(),player:{gamesymbol:'$',displaybalance:state.displayBalance,realbalance:0}},game:{dts:new Date().toISOString()},grid:typeof req.grid==='string'?req.grid:'offline-test'};
  }
  if(req.game.action==='init'){
   let j=await HOT_SYNC.start();if(j.resume){j=await HOT_SYNC.finish(j.resume.id);state.events.push('recovered-settled-cycle');}
   state.balance=j.balance;state.displayBalance=j.balance;state.pending=null;state.lastWin=state.lastTotalWin=0;state.events.push('init');reply=clone(data.init);
   syncHeader(state.displayBalance,j.nonce);
  }else{
   const p=typeof req.portmessage==='string'?JSON.parse(req.portmessage):req.portmessage;let frame;
   if(p?.gameMode==='base'&&!state.pending){
    if(p.featureBuy||p.superBet)throw Error('Hot has no purchase or superBet');
    const bet=Math.round(Number(p.coinValue)*Number(p.betLevel)*Number(p.numLines)*100)/100;
    const hasLowUI=typeof window!=='undefined'&&typeof window.__AURUM_SHOW_LOW_BALANCE==='function';
    if(hasLowUI&&Number.isFinite(bet)&&state.displayBalance<bet)return hotLowReply(req,bet);
    let j;
    try{j=await HOT_SYNC.spin(p);}
    catch(e){
     if(e&&e.code==='insufficient_balance'&&Number.isFinite(Number(e.balance))){
      state.balance=Number(e.balance);state.displayBalance=state.balance;
      if(hasLowUI)return hotLowReply(req,bet,e.serverMessage);
     }
     throw e;
    }
    if(!j.result?.nativeFrames?.length)throw Error('Missing authoritative Hot cycle');
    const totalWin=Number(j.result.totalWin??j.win??0);
    state.balance=j.balance;state.lastBet=j.bet;state.spins++;frame=j.result.nativeFrames[0];
    state.pending=j.pending?{id:j.id,step:0,steps:j.result.nativeFrames.length-1,totalWin}:null;
    state.displayBalance=state.pending?Math.round((state.balance-totalWin+(Number(frame.totalwincash)||0))*100)/100:state.balance;
    syncHeader(state.displayBalance,j.nonce);
    state.events.push('spin:'+state.spins);if(state.pending)state.events.push('bonus-start');
   }else if(p?.gameMode==='free'&&state.pending){
    const pending=state.pending,j=await HOT_SYNC.step(pending.id,pending.step+1);frame=j.result.nativeFrames[pending.step+1];if(!frame)throw Error('Missing Hot free step');
    state.balance=j.balance;state.freeSteps++;pending.step++;state.events.push('bonus-step:'+pending.step);
    state.displayBalance=frame.isgamedone?state.balance:Math.round((state.balance-pending.totalWin+(Number(frame.totalwincash)||0))*100)/100;
    syncHeader(state.displayBalance,j.nonce);
    if(frame.isgamedone){state.events.push('bonus-end');state.pending=null;}
   }else throw Error('Unexpected Hot mode/state');
   state.lastWin=frame.wincash;state.lastTotalWin=frame.totalwincash;reply=clone(data.win);reply.portmessage=clone(frame);
  }
  // Only local protocol envelope constants and live local balance are restored.
  reply.header.player.gamesymbol='$';reply.header.st=new Date().toISOString();reply.header.player.displaybalance=state.displayBalance;reply.header.player.realbalance=0;reply.grid=typeof req.grid==='string'?req.grid:'offline-test';if(reply.game.dts)reply.game.dts=new Date().toISOString();return reply;
 }
  const matches = url => { try { return new URL(String(url),location.href).pathname==='/pf'; } catch (_) { return false; } };
  const proto=XMLHttpRequest.prototype, nativeOpen=proto.open, nativeSend=proto.send, nativeAbort=proto.abort;
  const nativeHeader=proto.getResponseHeader, nativeHeaders=proto.getAllResponseHeaders;
  const props=['readyState','status','statusText','response','responseText','responseURL'];
  proto.open=function(method,url,...rest) {
    if(this.__hotOffline) for(const name of props) { try { delete this[name]; } catch (_) {} }
    this.__hotOffline=null;
    if(matches(url)) {
      this.__hotOffline={cancelled:false,ready:false};
      return nativeOpen.call(this,method,'/offline/no-network',...rest);
    }
    return nativeOpen.call(this,method,url,...rest);
  };
  proto.getResponseHeader=function(name) {
    const m=this.__hotOffline; if(!m)return nativeHeader.call(this,name);
    return m.ready && String(name).toLowerCase()==='content-type' ? 'application/json; charset=utf-8' : null;
  };
  proto.getAllResponseHeaders=function() {
    const m=this.__hotOffline; if(!m)return nativeHeaders.call(this);
    return m.ready ? 'content-type: application/json; charset=utf-8\r\n' : '';
  };
  proto.abort=function() {
    if(this.__hotOffline) { this.__hotOffline.cancelled=true; return; }
    return nativeAbort.call(this);
  };
  proto.send=function(body) {
    const m=this.__hotOffline; if(!m)return nativeSend.apply(this,arguments);
    const xhr=this;
    Promise.resolve().then(()=>handle(body)).then(result=>{
      if(m.cancelled || xhr.__hotOffline!==m)return;
      const string=JSON.stringify(result), bytes=new TextEncoder().encode(string), raw=bytes.buffer;
      const response=xhr.responseType==='arraybuffer' ? raw : xhr.responseType==='json' ? result : string;
      for(const [name,value] of Object.entries({readyState:4,status:200,statusText:'OK',response,responseText:string,responseURL:location.origin+'/pf'}))
        Object.defineProperty(xhr,name,{configurable:true,enumerable:true,get:()=>value});
      m.ready=true;
      xhr.dispatchEvent(new Event('readystatechange'));
      xhr.dispatchEvent(new ProgressEvent('load',{lengthComputable:true,loaded:bytes.length,total:bytes.length}));
      xhr.dispatchEvent(new ProgressEvent('loadend',{lengthComputable:true,loaded:bytes.length,total:bytes.length}));
    }).catch(error=>{
      if(m.cancelled)return;
      state.failures.push(String(error?.message||error));
      showFailure();console.error('[Hot Hot Fruit offline test]',error);
      xhr.dispatchEvent(new ProgressEvent('error'));xhr.dispatchEvent(new ProgressEvent('loadend'));
    });
  };
  const nativeFetch=window.fetch;
  window.fetch=function(input,options) {
    const url=typeof input==='string' ? input : input?.url;
    if(matches(url)) {
      const body=options?.body;
      return handle(body).then(value=>new Response(JSON.stringify(value),{status:200,headers:{'Content-Type':'application/json; charset=utf-8'}})).catch(error=>{state.failures.push(String(error?.message||error));showFailure();throw error;});
    }
    return nativeFetch.apply(this,arguments);
  };
  window.__hotFruitVisualLab=Object.freeze({getState:()=>clone(state),note:'Calibrated95% whole recorded cycles, not recovered Habanero RNG or5m multiplier; maximum model cycle35x. Full cycle credited once; reload skips remaining already-credited animation only, never recredits.'});
})();
