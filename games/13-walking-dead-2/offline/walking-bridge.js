/* AURUM sync: кошелёк сайта через /api/sync (демо-привязка баланса к игре). */
const AURUM_MULT=100;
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
async spin(bet){acc=0;let j=null;try{j=await callRetry('/api/sync/spin',{game,bet:toR(bet)},false)}catch(e){FAIL='net'}if(!j){O=null;if(LIVE)console.warn('[offline-bridge] spin failed: '+String(FAIL));return null}if(j&&j.error)console.warn('[offline-bridge] sync error: '+(j.message||JSON.stringify(j.error)));lastId=j&&j.id!=null?j.id:null;if(j&&typeof j.k==='number'&&j.k>0)K=j.k;if(j)O={win:j.win!=null?fromR(j.win):0,fs:!!j.fs};return j&&typeof j.balance==='number'?fromR(j.balance):null},
async settle(win){if(lastId==null)return null;acc=Math.round((acc+win)*100)/100;return send(lastId,acc)},
async settleAbs(win){if(lastId==null)return null;acc=win;return send(lastId,acc)}}})();
/* The Walking Dead 2 — local visual test. Captured, fixed examples only.
   This is not Playtech's server, RNG, game mathematics, RTP or real money. */
(() => {
 'use strict';
 const START=25000000, SAMPLE_BET=500, copy=x=>JSON.parse(JSON.stringify(x));
 const state={balance:START,spins:0,bonuses:0,pending:null,events:[],failures:[],blocked:[],sent:[],lastBet:0,lastWin:0,lastTotalWin:0};
 const nf=window.fetch.bind(window);
 const fixtures=nf('/offline/walking-examples.json').then(r=>{if(!r.ok)throw Error('Missing local examples');return r.json()});
 const cents=n=>{if(!Number.isSafeInteger(n)||n<0)throw Error('Invalid local amount');return n};
 const amountKeys=new Set(['stake','stakeAmount','betCost','winAmount','totalWinAmount','featureWinAmount','gameWinAmount','playWinAmount','payoutWinAmount']);
 function scaled(v,ratio){
  if(Array.isArray(v))return v.map(x=>scaled(x,ratio));
  if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,amountKeys.has(k)&&typeof x==='number'?Math.round(x*ratio):scaled(x,ratio)]));
  return v;
 }
 const balance=()=>({_type:'com.pt.casino.platform.balance.BalanceNotification',balance:[{amount:state.balance,_type:'com.pt.casino.platform.balance.MonetaryBalanceData'}]});
 const allowed=new Set([1,2,3,4,5,6,8,10,15,20,25,30,40,50,80,100,150,200,500,1000,1500,2000,3000,5000,7000,10000].map(x=>x*5));
 async function chooseBase(data,bet){
  const n=++state.spins;state.lastBet=bet;state.lastWin=0;state.lastTotalWin=0;
  if(state.balance<bet){state.balance=(AURUM?await AURUM.topup(START):null)??START;state.events.push('balance-reset')}
  state.balance=cents(state.balance-bet);
  if(AURUM){const _b=await AURUM.spin(bet);if(_b!=null)state.balance=_b;}
  const o=AURUM?AURUM.outcome():null;
  if((o?!!o.fs:Math.random()<1/150)&&data.bonuses.length){
   const bonus=data.bonuses[state.bonuses++%data.bonuses.length];
   if(!Array.isArray(bonus.steps)||bonus.steps.length<2)throw Error('Invalid local bonus sample');
   let k=AURUM?AURUM.k():1;
   if(o&&o.win>0){const rawSum=bonus.steps.reduce((s,x)=>s+Number(x.winAmount||0),0);if(rawSum>0)k=o.win/(rawSum*bet/SAMPLE_BET);}
   state.pending={scenario:bonus.name,phase:1,bet,k};state.events.push(`bonus-start:${n}:${bonus.name}`);
   scaleOverride=null;
   return {raw:bonus.steps[0],scenario:bonus.name};
  }
  if(o){
   if(o.win>0&&data.wins.length){
    let bi=0,bd=Infinity;
    data.wins.forEach((w,i)=>{const rw=Number(w.winAmount||0)*(bet/SAMPLE_BET);if(!(rw>0))return;const d=Math.abs(Math.log(o.win/rw));if(d<bd){bd=d;bi=i}});
    const rawW=Number(data.wins[bi].winAmount||0)*(bet/SAMPLE_BET);
    scaleOverride=rawW>0?o.win/rawW:null;
    state.events.push(`spin:${n}:winSrv`);return {raw:data.wins[bi],scenario:'win'};
   }
   scaleOverride=null;
   state.events.push(`spin:${n}:loss`);return {raw:data.losses[(n-1)%data.losses.length],scenario:'loss'};
  }
  scaleOverride=null;
  const winIndex=(r=>r<.12?0:r<.24?1:r<.34?2:r<.44?3:undefined)(Math.random());
  if(winIndex!==undefined){state.events.push(`spin:${n}:win${winIndex+1}`);return {raw:data.wins[winIndex%data.wins.length],scenario:'win'}}
  state.events.push(`spin:${n}:loss`);return {raw:data.losses[(n-1)%data.losses.length],scenario:'loss'};
 }
 let scaleOverride=null;
 async function materialize(raw,bet){
  const f=(state.pending&&state.pending.k!=null)?state.pending.k:(scaleOverride!=null?scaleOverride:(AURUM?AURUM.k():1));
  const result=scaled(copy(raw),bet/SAMPLE_BET*f);result.windowId='offline-session';
  if(!state.pending)scaleOverride=null;
  if(!Number.isSafeInteger(result.winAmount)||result.winAmount<0)throw Error('Invalid local payout');
  state.balance=cents(state.balance+result.winAmount);
  if(AURUM&&result.winAmount>0){const _s=await AURUM.settle(result.winAmount);if(_s!=null)state.balance=_s;}state.lastWin=result.winAmount;state.lastTotalWin=result.gameData.totalWinAmount;
  return result;
 }
 async function handle(socket,request){
  const data=await fixtures,d=request.data||{},type=d._type,id=request.correlationId||'local';state.sent.push({type,id:d.gameData?.ID??null});
  if(type==='InitGameSession'){
   if(d.real!==0&&d.real!=='0')throw Error('Only practice mode is supported');
   Object.assign(state,{balance:START,spins:0,bonuses:0,pending:null,events:['init'],lastBet:0,lastWin:0,lastTotalWin:0});
   if(AURUM){const _b=await AURUM.start();if(_b!=null)state.balance=_b;}
   socket.reply(id,copy(data.init));
  }else if(type==='GetClientState'){
   socket.reply(id,copy(data.state));socket.notify(balance());
  }else if(type==='com.pt.gpas.config.GetGameConfigurationRequest')socket.reply(id,copy(data.config));
  else if(type==='com.pt.gpas.stat.Stat'||type==='com.pt.casino.platform.game.CloseGameWindowRequest')return;
  else if(type==='com.pt.casino.platform.game.GameCommand'){
   const command=d.gameData?.ID;let item,bet;
   if(command===40021&&!state.pending){
    bet=Number(d.betCost);if(!Number.isSafeInteger(bet)||!allowed.has(bet))throw Error('Unsupported local stake: '+d.betCost);
    if(d.gameData?.parameters!==null&&d.gameData?.parameters!==undefined)throw Error('Unsupported feature purchase or stake parameters');
    item=(await chooseBase(data,bet)).raw;
   }else if(command===48775&&state.pending){
    const p=state.pending,bonus=data.bonuses.find(x=>x.name===p.scenario);item=bonus?.steps[p.phase];
    if(!item)throw Error('Unexpected end of local bonus');bet=p.bet;
    state.events.push(`bonus-step:${p.scenario}:${p.phase}`);p.phase++;
    if(item.gameRoundClosed){state.events.push(`bonus-end:${p.scenario}`);state.pending=null}
   }else throw Error('Unexpected local command: '+command);
   const reply=await materialize(item,bet);socket.reply(id,reply);socket.notify(balance());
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
   this.queue=this.queue.then(()=>handle(this,JSON.parse(str.slice(4)))).catch(e=>{state.failures.push(String(e?.message||e));console.error('[offline practice]',e);this.emit('error',new Event('error'))});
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
  const handshake=u&&/\/socket\.io\/1\/?$/.test(u.pathname),blocked=external(u)&&!handshake;
  if(handshake||blocked){if(blocked)state.blocked.push(u.origin+u.pathname);this.__walkingOffline={handshake,cancelled:false,ready:false};return open.call(this,method,'/offline/no-network',...rest)}
  return open.call(this,method,url,...rest);
 };
 proto.getResponseHeader=function(name){const m=this.__walkingOffline;if(!m)return getHeader.call(this,name);return m.ready&&String(name).toLowerCase()==='content-type'?'text/plain; charset=utf-8':null};
 proto.getAllResponseHeaders=function(){const m=this.__walkingOffline;if(!m)return getHeaders.call(this);return m.ready?'content-type: text/plain; charset=utf-8\r\n':''};
 proto.abort=function(){if(this.__walkingOffline){this.__walkingOffline.cancelled=true;return}return abort.call(this)};
 proto.send=function(body){const m=this.__walkingOffline;if(!m)return send.apply(this,arguments);const xhr=this;
  setTimeout(()=>{if(m.cancelled||xhr.__walkingOffline!==m)return;const text=m.handshake?'offline-demo:40:40:websocket,xhr-polling':'',bytes=new TextEncoder().encode(text);const response=xhr.responseType==='arraybuffer'?bytes.buffer:xhr.responseType==='json'?(text?JSON.parse(text):null):text;
   for(const [name,value] of Object.entries({readyState:4,status:200,statusText:'OK',response,responseText:text,responseURL:location.origin+'/offline/no-network'}))Object.defineProperty(xhr,name,{configurable:true,enumerable:true,get:()=>value});
   m.ready=true;xhr.dispatchEvent(new Event('readystatechange'));xhr.dispatchEvent(new ProgressEvent('load',{lengthComputable:true,loaded:bytes.length,total:bytes.length}));xhr.dispatchEvent(new ProgressEvent('loadend',{lengthComputable:true,loaded:bytes.length,total:bytes.length}));
  },0);
 };
 window.fetch=function(input,options={}){let u;try{u=new URL(typeof input==='string'?input:input.url,location.href)}catch(_){}
  if(external(u)){state.blocked.push(u.origin+u.pathname);return Promise.resolve(new Response('',{status:200,headers:{'Content-Type':'text/plain'}}))}return nf(input,options)
 };
 function localizeElement(proto,fallback){const d=Object.getOwnPropertyDescriptor(proto,'src');if(!d?.get||!d?.set)return;Object.defineProperty(proto,'src',{...d,set(value){try{const u=new URL(String(value),location.href);if(external(u)){state.blocked.push(u.origin+u.pathname);value=fallback}}catch(_){}d.set.call(this,value)}})}
 localizeElement(HTMLScriptElement.prototype,'/offline/noop.js');localizeElement(HTMLIFrameElement.prototype,'/offline/blank.html');localizeElement(HTMLImageElement.prototype,'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==');
 try{navigator.sendBeacon=()=>true}catch(_){}
 window.__walkingLab=Object.freeze({
  getState:()=>({balance:state.balance,spins:state.spins,bonuses:state.bonuses,pending:state.pending?{...state.pending}:null,lastBet:state.lastBet,lastWin:state.lastWin,lastTotalWin:state.lastTotalWin,events:state.events.slice(),failures:state.failures.slice(),blocked:state.blocked.slice(),sent:state.sent.slice()}),
  prepareForTest:async (count,bonusIndex=0)=>{const d=await fixtures;if(state.pending||!Number.isSafeInteger(count)||count<0||count>19||state.spins+count>=20||!Number.isSafeInteger(bonusIndex)||bonusIndex<0||bonusIndex>=d.bonuses.length)throw Error('Invalid test preparation');for(let i=0;i<count;i++){const t=(await chooseBase(d,500)).raw;if(!t.gameRoundClosed)throw Error('Unexpected feature in preparation');await materialize(t,500)}state.bonuses=bonusIndex;return state.spins},
  note:'Fixed local examples; fictional balance; not provider RNG or math.'
 });
})();
