/* Server-authoritative Walking mechanics test. Calibrated observed cycles only;
 * not provider RNG or recovered theoretical RTP. No payout fitting or top-up. */
const WALKING_SYNC=(()=>{
 const nf=window.fetch.bind(window),q=new URLSearchParams(location.search),cfg=window.__AURUM_GAME_CONFIG||{},token=q.get('__token')||cfg.token,site=q.get('__site')||cfg.site,game='13-walking-dead-2';
 if(!token||!site)return null;let pendingRequest=null;
 async function call(path,body){const r=await nf(site+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},...(body?{body:JSON.stringify(body)}:{})});if(!r.ok){const j=await r.json().catch(()=>({}));throw Object.assign(Error('Walking sync '+r.status),{status:r.status,code:j.error,balance:j.balance,serverMessage:j.message});}return r.json();}
 async function retry(path,body){for(let a=0;a<3;a++){try{return await call(path,body);}catch(e){if(a<2&&(!e.status||e.status===429||e.status>=500)){if(e.status===429)await new Promise(res=>setTimeout(res,600+a*500));continue;}throw e;}}}
 return {start:()=>retry('/api/sync/start?game='+game),
  async spin(bet){if(!pendingRequest)pendingRequest={game,bet:bet/100,requestId:'walking_'+crypto.randomUUID().replaceAll('-','')};try{const j=await retry('/api/sync/spin',pendingRequest);pendingRequest=null;return j;}catch(e){if(e&&(e.code==='insufficient_balance'||(e.status>=400&&e.status<500&&e.status!==409&&e.status!==429)))pendingRequest=null;throw e;}},
  step:(id,step)=>retry('/api/sync/walking/step',{id,step}),finish:id=>retry('/api/sync/walking/finish',{id})};
})();
(() => {
 'use strict';
 const copy=x=>JSON.parse(JSON.stringify(x)),state={balance:0,displayBalance:0,spins:0,bonuses:0,pending:null,events:[],failures:[],blocked:[],sent:[],lastBet:0,lastWin:0,lastTotalWin:0};
 const nf=window.fetch.bind(window),fixtures=nf('/offline/walking-examples.json').then(r=>{if(!r.ok)throw Error('Missing local startup');return r.json()});
 function syncHeader(tokens,nonce){
  try{
   if(typeof window!=='undefined'&&typeof window.__AURUM_SYNC_HEADER==='function')window.__AURUM_SYNC_HEADER(tokens,nonce);
   else if(typeof window!=='undefined'&&window.parent&&window.parent!==window)window.parent.postMessage({type:'sim-balance',tokens:Number(tokens),nonce},location.origin);
  }catch(_){}
 }
 const balance=()=>({_type:'com.pt.casino.platform.balance.BalanceNotification',balance:[{amount:state.displayBalance,_type:'com.pt.casino.platform.balance.MonetaryBalanceData'}]});
 let activeSocket=null,pendingErrorCorrId=null;
 if(typeof window!=='undefined'&&typeof window.__AURUM_ON_BALANCE_SYNC==='function'){
  window.__AURUM_ON_BALANCE_SYNC(msg=>{
   const bal=Number(msg&&typeof msg==='object'?(msg.tokens??msg.balance):msg);
   if(!WALKING_SYNC||state.pending||!Number.isFinite(bal))return;
   state.balance=Math.round(bal*100);state.displayBalance=state.balance;
   if(activeSocket&&activeSocket.readyState===1)activeSocket.notify(balance());
  });
 }
 function sendUcipDelegationDone(){
  if(pendingErrorCorrId==null)return;
  const cid=pendingErrorCorrId;pendingErrorCorrId=null;
  try{if(typeof window!=='undefined'&&typeof window.postMessage==='function')window.postMessage({_type:'ucip.errordelegation.w2gErrorDelegationResponse',correlationId:cid},'*');}catch(_){}
 }
 function openWalkingLowModal(betCents,msg,corrId){
  if(corrId!=null)pendingErrorCorrId=corrId;
  syncHeader(state.displayBalance/100);
  if(typeof window==='undefined'||typeof window.__AURUM_SHOW_LOW_BALANCE!=='function'){sendUcipDelegationDone();return;}
  if(typeof document!=='undefined'&&document.getElementById('aurum-low-balance-modal'))return;
  window.__AURUM_SHOW_LOW_BALANCE({
   game:'13-walking-dead-2',
   balance:state.displayBalance/100,
   ...(Number.isFinite(betCents)&&betCents>0?{bet:betCents/100}:{}),
   ...(msg?{message:msg}:{}),
   onClose:sendUcipDelegationDone,
   onTopup:b=>{
    state.balance=Math.round(Number(b)*100);state.displayBalance=state.balance;
    syncHeader(state.displayBalance/100);
    if(activeSocket&&activeSocket.readyState===1)activeSocket.notify(balance());
    sendUcipDelegationDone();
    try{window.postMessage({_type:'ucip.balancerefresh.w2gRefreshBalanceCommand'},'*');}catch(_){}
   }
  });
 }
 if(typeof window!=='undefined'&&typeof window.addEventListener==='function'){
  const onUcipMsg=ev=>{
   if(!ev)return;
   let d=ev.data;
   if(typeof d==='string'){if(!d.includes('ucip.'))return;try{d=JSON.parse(d)}catch(_){return}}
   if(!d||typeof d!=='object')return;
   const originOk=typeof location==='undefined'||ev.origin===location.origin||ev.origin==='null'||ev.origin==='';
   if(!originOk)return;
   if(d._type==='ucip.basic.g2wInitializationRequest'){
    const target=ev.source&&typeof ev.source.postMessage==='function'?ev.source:window;
    try{
     target.postMessage({
      _type:'ucip.basic.w2gInitializationResponse',
      version:d.version||'1.0.7',
      features:['gamestandby',['errordelegation',{delegateErrorTypes:['INSUFFICIENT_FUNDS']}],'balancerefresh']
     },'*');
    }catch(_){}
   }else if(d._type==='ucip.errordelegation.g2wErrorDelegationRequest'){
    if(d.error&&d.error.type==='INSUFFICIENT_FUNDS'){
     openWalkingLowModal(state.lastBet||undefined,d.error.displayMessage,d.correlationId);
    }else if(d.correlationId!=null){
     try{window.postMessage({_type:'ucip.errordelegation.w2gErrorDelegationResponse',correlationId:d.correlationId},'*');}catch(_){}
    }
   }
  };
  window.addEventListener('message',onUcipMsg);
  try{
   if(window.parent&&window.parent!==window&&typeof window.parent.addEventListener==='function'&&window.parent.location.origin===location.origin){
    window.parent.addEventListener('message',onUcipMsg);
    const cleanup=()=>{try{window.parent.removeEventListener('message',onUcipMsg);}catch(_){}};
    window.addEventListener('pagehide',cleanup);
    window.addEventListener('beforeunload',cleanup);
   }
  }catch(_){}
 }
 function showFailure(){if(document.getElementById('walking-sync-error'))return;const p=document.createElement('div');p.id='walking-sync-error';p.setAttribute('role','alert');p.style.cssText='position:fixed;z-index:2147483647;inset:20% 8%;padding:24px;background:#181818;color:white;border:2px solid #b74932;font:18px sans-serif';p.textContent='The Walking Dead 2 session stopped. Check your balance or reload the game from the catalog. Any settled round is stored on the server and will not be charged again.';document.body.append(p);}
 function nativeReply(raw,data){
  const result=copy(raw),g=result.gameData,template=data.losses[0].gameData;
  // Cleaner replaces identifiers and excludes non-reviewed strings. Restore only
  // local protocol constants, never user/source identifiers or missing outcomes.
  result.windowId='offline-session';g.personalBalance=0;
  g.stakeCostParameters.startingMode=template.stakeCostParameters.startingMode;g.stakeCostUuid=template.stakeCostUuid;
  for(const p of g.playStack)p.modeType='SLOTS';return result;
 }
 async function handle(socket,request){
  activeSocket=socket;
  const data=await fixtures,d=request.data||{},type=d._type,id=request.correlationId||'local';state.sent.push({type,id:d.gameData?.ID??null});
  if(type==='InitGameSession'){
   if(d.real!==0&&d.real!=='0')throw Error('Only practice mode is supported');
   if(!WALKING_SYNC)throw Error('Launch Walking from the catalog with a test-token session');
   let j=await WALKING_SYNC.start();
   // Full cycle is already credited. Reload releases the visual lock, never
   // charges or credits again. Continuation animation is not restored on reload.
   if(j.resume){j=await WALKING_SYNC.finish(j.resume.id);state.events.push('recovered-settled-cycle');}
   state.balance=Math.round(j.balance*100);state.displayBalance=state.balance;state.pending=null;state.events.push('init');
   syncHeader(state.displayBalance/100,j.nonce);
   socket.reply(id,copy(data.init));
  }else if(type==='GetClientState'){
   socket.reply(id,copy(data.state));socket.notify(balance());
  }else if(type==='RefreshBalance'){
   socket.reply(id,balance());
  }else if(type==='com.pt.gpas.config.GetGameConfigurationRequest'){
   const c=copy(data.config);for(const row of c.data||[]){const g=row.content?.game;if(g)g.costConfiguration=g.costConfiguration.filter(x=>x.name==='Normal');}
   socket.reply(id,c);
  }else if(type==='com.pt.gpas.stat.Stat'||type==='com.pt.casino.platform.game.CloseGameWindowRequest')return;
  else if(type==='com.pt.casino.platform.game.GameCommand'){
   const command=d.gameData?.ID;let raw;
   if(command===40021&&!state.pending){
    if(d.gameData?.parameters!=null||d.betType&&d.betType!=='default'||d.featureType&&d.featureType!=='default')throw Error('Unsupported Walking mode');
    const bet=Number(d.betCost),hasLowUI=typeof window!=='undefined'&&typeof window.__AURUM_SHOW_LOW_BALANCE==='function';
    const sendLowBalance=msg=>{
     socket.notify(balance());
     socket.reply(id,{_type:'com.pt.casino.error.LowBalanceError',errorCode:15,errorMessage:msg||'Insufficient balance'});
     openWalkingLowModal(bet,msg);
    };
    if(hasLowUI&&Number.isFinite(bet)&&bet>state.displayBalance){sendLowBalance();return;}
    let j;
    try{j=await WALKING_SYNC.spin(bet);}
    catch(e){
     if(e&&e.code==='insufficient_balance'&&Number.isFinite(Number(e.balance))){
      state.balance=Math.round(Number(e.balance)*100);state.displayBalance=state.balance;
      if(hasLowUI){sendLowBalance(e.serverMessage);return;}
     }
     throw e;
    }
    if(!j.result?.nativeReplies?.length)throw Error('Missing authoritative Walking cycle');
    state.balance=Math.round(j.balance*100);state.lastBet=bet;state.spins++;raw=j.result.nativeReplies[0];
    state.pending=j.pending?{id:j.id,step:0,steps:j.result.nativeReplies.length-1,totalWinCents:Math.round((Number(j.win)||0)*100)}:null;
    state.displayBalance=state.pending?Math.max(0,state.balance-state.pending.totalWinCents+(Number(raw.gameData?.totalWinAmount)||0)):state.balance;
    syncHeader(state.displayBalance/100,j.nonce);
    if(state.pending){state.bonuses++;state.events.push('bonus-start:'+raw.gameData.nextRound);}
    state.events.push('spin:'+state.spins);
   }else if(command===48775&&state.pending){
    const p=state.pending,j=await WALKING_SYNC.step(p.id,p.step+1);raw=j.result.nativeReplies[p.step+1];if(!raw)throw Error('Missing Walking bonus step');
    state.balance=Math.round(j.balance*100);p.step++;state.events.push('bonus-step:'+p.step);
    state.displayBalance=raw.gameRoundClosed?state.balance:Math.max(0,state.balance-p.totalWinCents+(Number(raw.gameData?.totalWinAmount)||0));
    syncHeader(state.displayBalance/100,j.nonce);
    if(raw.gameRoundClosed){state.events.push('bonus-end');state.pending=null;}
   }else throw Error('Unexpected Walking command: '+command);
   const reply=nativeReply(raw,data);state.lastWin=reply.winAmount;state.lastTotalWin=reply.gameData.totalWinAmount;
   socket.reply(id,reply);socket.notify(balance());
  }else throw Error('Unsupported practice command: '+String(type));
 }
 class PracticeWebSocket extends EventTarget{
  constructor(url){super();this.url=String(url);this.readyState=0;this.binaryType='blob';this.bufferedAmount=0;this.protocol='';this.extensions='';this.queue=Promise.resolve();this.onopen=this.onmessage=this.onclose=this.onerror=null;
   if(!/\/socket\.io\/1\/websocket\//.test(this.url)){state.failures.push('Unexpected socket endpoint');throw Error('Only the local practice socket is available')}
   setTimeout(()=>{if(this.readyState!==0)return;this.readyState=1;this.emit('open',new Event('open'));setTimeout(()=>this.deliver('1::'),5)},5);
   this.heartbeat=setInterval(()=>this.deliver('2::'),2000);
  }
  emit(type,event){const fn=this['on'+type];if(typeof fn==='function')try{fn.call(this,event)}catch(e){setTimeout(()=>{throw e},0)}this.dispatchEvent(event)}
  deliver(s){if(this.readyState===1)setTimeout(()=>{if(this.readyState===1)this.emit('message',new MessageEvent('message',{data:s,origin:location.origin}))},0)}
  reply(id,data){this.deliver('3:::'+JSON.stringify({correlationId:id,data,t:Date.now()}))}
  notify(data){this.reply('offline-balance',data)}
  send(payload){if(this.readyState!==1)throw new DOMException('Socket not open','InvalidStateError');const str=String(payload);
   if(str==='2::'||str==='1::')return;
   if(!str.startsWith('3:::')){state.failures.push('Unknown socket packet');return}
   this.queue=this.queue.then(()=>handle(this,JSON.parse(str.slice(4)))).catch(e=>{state.failures.push(String(e?.message||e));showFailure();console.error('[Walking test]',e);this.emit('error',new Event('error'))});
  }
  close(code=1000,reason=''){if(this.readyState>=2)return;this.readyState=3;clearInterval(this.heartbeat);this.emit('close',new CloseEvent('close',{code,reason,wasClean:true}))}
 }
 for(const [k,v] of Object.entries({CONNECTING:0,OPEN:1,CLOSING:2,CLOSED:3})){Object.defineProperty(PracticeWebSocket,k,{value:v});Object.defineProperty(PracticeWebSocket.prototype,k,{value:v})}
 window.WebSocket=PracticeWebSocket;
 const external=u=>u&&/^https?:$/.test(u.protocol)&&u.origin!==location.origin;
 const proto=XMLHttpRequest.prototype,open=proto.open,send=proto.send,abort=proto.abort,getHeader=proto.getResponseHeader,getHeaders=proto.getAllResponseHeaders;
 const props=['readyState','status','statusText','response','responseText','responseURL'];
 proto.open=function(method,url,...rest){
  if(this.__walkingOffline)for(const k of props){try{delete this[k]}catch(_){}}
  this.__walkingOffline=null;let u;try{u=new URL(String(url),location.href)}catch(_){}
  const handshake=u&&/\/socket\.io\/1\/?$/.test(u.pathname),brand=u&&/\/json\/brand\.json$/i.test(u.pathname)&&u.origin===location.origin&&String(method).toUpperCase()==='GET',blocked=external(u)&&!handshake;
  if(handshake||brand||blocked){if(blocked)state.blocked.push(u.origin+u.pathname);this.__walkingOffline={handshake,brandUrl:brand?u.href:null,cancelled:false,ready:false,type:brand?'application/json; charset=utf-8':'text/plain; charset=utf-8'};return open.call(this,method,'/offline/no-network',...rest)}
  return open.call(this,method,url,...rest);
 };
 proto.getResponseHeader=function(name){const m=this.__walkingOffline;if(!m)return getHeader.call(this,name);return m.ready&&String(name).toLowerCase()==='content-type'?m.type:null};
 proto.getAllResponseHeaders=function(){const m=this.__walkingOffline;if(!m)return getHeaders.call(this);return m.ready?'content-type: '+m.type+'\r\n':''};
 proto.abort=function(){if(this.__walkingOffline){this.__walkingOffline.cancelled=true;return}return abort.call(this)};
 proto.send=function(body){const m=this.__walkingOffline;if(!m)return send.apply(this,arguments);const xhr=this;
  const finish=text=>{
   if(m.cancelled||xhr.__walkingOffline!==m)return;
   const bytes=new TextEncoder().encode(text),response=xhr.responseType==='arraybuffer'?bytes.buffer:xhr.responseType==='json'?(text?JSON.parse(text):null):text;
   for(const [name,value] of Object.entries({readyState:4,status:200,statusText:'OK',response,responseText:text,responseURL:m.brandUrl||(location.origin+'/offline/no-network')}))Object.defineProperty(xhr,name,{configurable:true,enumerable:true,get:()=>value});
   m.ready=true;xhr.dispatchEvent(new Event('readystatechange'));xhr.dispatchEvent(new ProgressEvent('load',{lengthComputable:true,loaded:bytes.length,total:bytes.length}));xhr.dispatchEvent(new ProgressEvent('loadend',{lengthComputable:true,loaded:bytes.length,total:bytes.length}));
  };
  if(m.brandUrl){
   nf(m.brandUrl).then(r=>{if(!r.ok)throw Error('brand.json '+r.status);return r.text();}).then(raw=>{
    const json=JSON.parse(raw),insight=json.insight&&typeof json.insight==='object'?json.insight:(json.insight={});
    const ucip=insight.ucip&&typeof insight.ucip==='object'?insight.ucip:(insight.ucip={});
    const permitted=Array.isArray(ucip.permittedInternals)?ucip.permittedInternals:(ucip.permittedInternals=[]);
    if(!permitted.includes('errordelegation'))permitted.push('errordelegation');
    if(!permitted.includes('balancerefresh'))permitted.push('balancerefresh');
    ucip.enableBalanceRefresh=true;
    finish(JSON.stringify(json));
   }).catch(()=>{if(!m.cancelled)xhr.dispatchEvent(new ProgressEvent('error'));});
   return;
  }
  setTimeout(()=>{finish(m.handshake?'offline-demo:40:40:websocket,xhr-polling':'');},0);
 };
 window.fetch=function(input,options={}){let u;try{u=new URL(typeof input==='string'?input:input.url,location.href)}catch(_){}
  if(external(u)){state.blocked.push(u.origin+u.pathname);return Promise.resolve(new Response('',{status:200,headers:{'Content-Type':'text/plain'}}))}return nf(input,options)
 };
 function localizeElement(proto,fallback){const d=Object.getOwnPropertyDescriptor(proto,'src');if(!d?.get||!d?.set)return;Object.defineProperty(proto,'src',{...d,set(value){try{const u=new URL(String(value),location.href);if(external(u)){state.blocked.push(u.origin+u.pathname);value=fallback}}catch(_){}d.set.call(this,value)}})}
 localizeElement(HTMLScriptElement.prototype,'/offline/noop.js');localizeElement(HTMLIFrameElement.prototype,'/offline/blank.html');localizeElement(HTMLImageElement.prototype,'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==');
 try{navigator.sendBeacon=()=>true}catch(_){}
 window.__walkingLab=Object.freeze({getState:()=>copy(state),note:'Server-authoritative weighted observed cycles; calibrated95% replay, NOT provider RNG/RTP. Full cycle credited once; reload skips remaining animation.'});
})();
