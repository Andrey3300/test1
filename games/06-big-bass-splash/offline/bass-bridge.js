/* AURUM sync: wallet balance integration via /api/sync. */
const AURUM_MULT=1;
const AURUM=(()=>{const AURUM_FETCH=window.fetch.bind(window),q=new URLSearchParams(location.search),cfg=window.__AURUM_GAME_CONFIG||{},token=q.get('__token')||cfg.token,site=q.get('__site')||cfg.site,game=q.get('__game')||cfg.game||'';
if(!token||!site)return null;let lastId=null,acc=0,K=1,O=null,RES=null,FAIL=null,LOW=null,LIVE=false,retry=null,serial=0;
const RKEY='aurum.retry.'+game;
try{const s=sessionStorage.getItem(RKEY);if(s)retry=JSON.parse(s);}catch(_){}
const saveRetry=v=>{retry=v;try{if(v)sessionStorage.setItem(RKEY,JSON.stringify(v));else sessionStorage.removeItem(RKEY);}catch(_){}};
const H={'Content-Type':'application/json','Authorization':'Bearer '+token};
const toR=v=>Math.round((v/AURUM_MULT+Number.EPSILON)*100)/100;
const fromR=v=>Math.round(v*AURUM_MULT*100)/100;
async function call(path,body){FAIL=null;LOW=null;try{const r=await AURUM_FETCH(site+path,body?{method:'POST',headers:H,body:JSON.stringify(body)}:{headers:H});if(!r.ok){FAIL=r.status;if(r.status===409){try{const ej=await r.json();if(ej&&ej.error==='insufficient_balance'&&Number.isFinite(Number(ej.balance)))LOW={balance:fromR(Number(ej.balance)),message:ej.message};}catch(_){}}return null}return await r.json()}catch(e){FAIL='net';return null}}
async function callRetry(path,body,retryNet=true){for(let a=0;a<3;a++){const j=await call(path,body);if(j!=null)return j;if(a<2&&((retryNet&&FAIL==='net')||FAIL===429)){await new Promise(r=>setTimeout(r,FAIL===429?(600+a*500):400));continue}return null}}
async function send(id,win){try{const j=await callRetry('/api/sync/settle',{id,win:toR(win)});if(!j&&LIVE)console.warn('[offline-bridge] settle failed: '+String(FAIL));return j&&!j.error&&typeof j.balance==='number'?fromR(j.balance):null}catch(e){console.warn('[offline-bridge] settle error: '+(e&&e.message||e));return null}}
return{k:()=>K,outcome:()=>O,resume:()=>RES,insufficient:()=>LOW,
async start(){const j=await callRetry('/api/sync/start?game='+encodeURIComponent(game));if(j)LIVE=true;if(j&&typeof j.k==='number'&&j.k>0)K=j.k;RES=j&&j.resume&&j.resume.id!=null?j.resume:null;if(RES)lastId=RES.id;if(j)O={win:j.win!=null?fromR(j.win):0,fs:!!j.fs};return j&&!j.error&&typeof j.balance==='number'?fromR(j.balance):null},
async spin(bet,buy,purchaseType=0,ante=false){acc=0;LOW=null;let j=null;const signature=JSON.stringify({bet:toR(bet),buy:buy?1:0,purchaseType:Number(purchaseType||0),ante:!!ante});if(!retry||retry.signature!==signature)saveRetry({signature,requestId:'pg_'+Date.now().toString(36)+'_'+(++serial)+'_'+Math.random().toString(36).slice(2,10)});const requestId=retry.requestId;try{j=await callRetry('/api/sync/spin',Object.assign({game,bet:toR(bet),buy:buy?1:0,purchaseType,ante},{requestId}),false)}catch(e){FAIL='net'}if(j||(typeof FAIL==='number'&&FAIL>=400&&FAIL<500&&FAIL!==429))saveRetry(null);if(!j||j.error||!Number.isFinite(j.balance)||!Number.isFinite(j.win)||j.id==null){O=null;if(LIVE)console.warn('[offline-bridge] spin failed: '+String(FAIL));return null}lastId=j.id;if(typeof j.k==='number'&&j.k>0)K=j.k;O={win:j.win!=null?fromR(j.win):0,fs:!!j.fs,rounds:Array.isArray(j.rounds)?j.rounds:null};return fromR(j.balance)},
async settle(win){if(lastId==null)return null;acc=Math.round((acc+win)*100)/100;return send(lastId,acc)},
async settleAbs(win){if(lastId==null)return null;acc=win;return send(lastId,acc)}}})();
/* Big Bass Splash: server grids/steps when synced; recorded examples offline only.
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
 // Enough fictional credit for even the largest advertised Splash purchase.
 const START_BALANCE=250000;
 const state={balance:START_BALANCE,spins:0,replies:0,pending:null,lastBet:0,lastWin:0,events:[],failures:[],blocked:[]};
 // A native XHR error otherwise leaves the renderer on its loading spinner.
 // Stop visibly; never synthesize a result, refund, or automatically retry a debit.
 function showFailure(error){
  if(typeof document==='undefined'||!document.body||document.getElementById('local-game-request-error'))return;
  const panel=document.createElement('div');panel.id='local-game-request-error';panel.setAttribute('role','alert');
  panel.style.cssText='position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:28px;box-sizing:border-box;background:rgba(12,10,30,.96);color:white;text-align:center;font:18px/1.5 sans-serif';
  const title=document.createElement('strong');title.textContent='Unable to complete the game request';
  const text=document.createElement('div');text.style.maxWidth='620px';text.textContent='Purchases are not retried automatically. Do not buy again before checking your balance. Reloading retrieves the saved server balance and does not make a new purchase.';
  const detail=document.createElement('small');detail.textContent=String(error?.message||error).slice(0,300);
  const reload=document.createElement('button');reload.type='button';reload.textContent='Reload game and check balance';reload.style.cssText='padding:12px 20px;cursor:pointer;font:inherit';reload.onclick=()=>location.reload();
  panel.append(title,text,detail,reload);document.body.append(panel);reload.focus();
 }
 const nativeFetch=window.fetch.bind(window);
 const fixtures=nativeFetch('/offline/mock-data.json').then(r=>{if(!r.ok)throw new Error('Offline examples missing');return r.json()});
 // CoinManager's effective c includes levels 1..10, not only raw init.sc.
 function supportedCoin(coin,sc){
  if(!Number.isFinite(coin)||coin<.01-1e-9||coin>25+1e-9)return false;
  return String(sc).split(',').some(c=>Math.abs(Number(c)-coin)<1e-9)||[.01,.02,.1,.2,.5,1,2.5].some(c=>Array.from({length:10},(_,i)=>c*(i+1)).some(c=>Math.abs(c-coin)<1e-9));
 }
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
 function scaleReply(reply,scale) {
  for(const k of ['mo_tw','w','tw','tmb_win','tmb_res','fswin','fsres','fswin_total','fsres_total','apwa','rs_iw','rs_win','pw'])if(k in reply)reply[k]=amount(numeric(reply[k])*scale);
  // Standalone recorded examples only; synced results are never scaled.
  for(const k of Object.keys(reply))if(/^l\d+$/.test(k)||k==='psym') {
   reply[k]=reply[k].split(';').map(part=>{let fields=part.split('~');if(fields.length>1)fields[1]=amount(numeric(fields[1])*scale);return fields.join('~')}).join(';');
  }
 }
 // No synced fixture scaling: every screen/feature/money field comes from API.
 function wireGrid(grid){
  if(!Array.isArray(grid)||grid.length!==5||grid.some(c=>!Array.isArray(c)||c.length!==3))throw new Error('Invalid Splash grid');
  const result=[];for(let r=0;r<3;r++)for(let c=0;c<5;c++){
   const id=Number(grid[c][r]);if(!Number.isInteger(id)||id<1||id>12)throw new Error('Unknown Splash symbol');result.push(id);
  }return result;
 }
 const gameEnvelope=end=>'{bg_0:{bgid:"0",bgt:"69",end:"'+(end?1:0)+'",rw:"0.00"}}';
 function serverSequence(o,purchase){
  if(!o||!Array.isArray(o.rounds)||!o.rounds.length)throw new Error('Splash server rounds required; refusing recorded fallback');
  const list=[],base=o.rounds[0],fsRounds=o.rounds.filter(r=>r.mode==='fs'),initial=Number(base.fsTotal)||0;
  let cumulative=0,fsWin=0;
  function render(rd){
   const sp=rd.splash,g=wireGrid(rd.grid);if(!sp||!Array.isArray(sp.mo)||sp.mo.length!==15)throw new Error('Splash money/feature state required');
   const reply={s:g.join(','),sa:sp.sa.join(','),sb:sp.sb.join(','),sw:'5',sh:'3',st:'rect',sver:'5',reel_set:String(sp.reelSet)};
   if(sp.mo.some(x=>x>0)){reply.mo=sp.mo.join(',');reply.mo_t=sp.mo.map(x=>x>0?'v':'r').join(',');}
   const feature=sp.transform;
   if(feature){
    reply.is=wireGrid(sp.initialGrid).join(',');
    reply.stf=feature.type+':'+feature.changes.map(ch=>ch.from+'~'+ch.to+'~'+ch.position).join(';');
   }
   (rd.wins||[]).forEach((w,i)=>reply['l'+i]=w.line+'~'+amount(w.pay)+'~'+w.cells.map(([c,r])=>r*5+c).join('~'));
   if(sp.collectorCount&&sp.fishCoins){
    reply.mo_tv=String(sp.fishCoins);reply.mo_c='1';reply.mo_wpos=sp.fishPositions.join(',');reply.mo_tw=amount(sp.fishPay);
    const factor=sp.collectorCount*sp.multiplier;if(factor>1)reply.mo_m=String(factor);
   }
   cumulative=round(cumulative+numeric(rd.win||0));reply.w=amount(rd.win||0);reply.tw=amount(cumulative);
   if(rd.maxWinReached)reply.wl_ta=amount(o.win);
   return reply;
  }
  const steps=base.steps?.length?base.steps:[base];let basePaid=0;
  for(let i=0;i<steps.length;i++){
   const st=steps[i],reply=render(st),last=i===steps.length-1;basePaid=round(basePaid+numeric(st.win));
   if(steps.length>1){
    if(last)reply.rs_t=String(i);else{reply.rs_p=String(i);reply.rs_c=String(i+1);reply.rs_m=String(i+1);if(i)reply.rs_more='1';}
    if(st.splash.down)reply.s_mark='tmb_down~'+st.splash.down.map(ch=>ch.symbol+':'+ch.position).join(',');
   }
   if(purchase){reply.puri='0';if(i===0)reply.purtr='1';}
   if(last&&fsRounds.length){reply.na='b';reply.bw='1';reply.g=gameEnvelope(false);}
   else reply.na=last?(cumulative?'c':'s'):'s';
   list.push({action:'doSpin',reply});
  }
  if(Math.abs(basePaid-numeric(base.win))>.011)throw new Error('Splash base total mismatch');
  if(fsRounds.length){
   const mods=base.splash.modifiers,trail=['mm','l2','md','mf','fs'].map(k=>k+'~'+(mods[k]?1:0)).join(';');
   list.push({action:'doBonus',reply:{fsmul:'1',trail,fsmax:String(initial),fs:'1',fswin:'0.00',fsres:'0.00',g:gameEnvelope(true),na:'s',sver:'5'}});
   fsRounds.forEach((rd,i)=>{
    const reply=render(rd),sp=rd.splash;fsWin=round(fsWin+numeric(rd.win));
    reply.trail=trail;reply.acci='0';reply.accm='cp~tp~lvl~sc';
    // The native trail has twelve icons; progress can be banked before a batch
    // ends, so a raw count above twelve must not index past those icons.
    // Keep actual collectorCount, payout and server progress unchanged.
    reply.accv=[Math.min(12,sp.cp),4,sp.level,sp.collectorCount].join('~');
    if(rd.retrigger){reply.fsmore=String(rd.retrigger);reply.accm+='~cl';reply.accv+='~'+sp.activeLevel;}
    if(i===fsRounds.length-1){reply.fs_total=String(fsRounds.length);reply.fswin_total=reply.fsres_total=amount(fsWin);reply.fsmul_total='1';reply.fsend_total='1';reply.na='c';}
    else{reply.fs=String(rd.fsIndex+1);reply.fsmax=String(rd.fsTotal);reply.fsmul='1';reply.fswin=reply.fsres=amount(fsWin);reply.na='s';}
    if(purchase)reply.puri='0';list.push({action:'doSpin',reply,activeLevel:sp.activeLevel});
   });
  }
  if(Math.abs(cumulative-numeric(o.win))>.011)throw new Error('Splash cycle total mismatch');
  if(list.at(-1).reply.na==='c')list.push({action:'doCollect',reply:{na:'s',sver:'5'}});
  return list;
 }
 function syncHeader(tokens){
  try{
   if(typeof window!=='undefined'&&typeof window.__AURUM_SYNC_HEADER==='function')window.__AURUM_SYNC_HEADER(tokens);
   else if(typeof window!=='undefined'&&window.parent&&window.parent!==window)window.parent.postMessage({type:'sim-balance',tokens:Number(tokens)},location.origin);
  }catch(_){}
 }
 if(typeof window!=='undefined'&&typeof window.__AURUM_ON_BALANCE_SYNC==='function'){window.__AURUM_ON_BALANCE_SYNC(msg=>{const bal=Number(msg&&typeof msg==='object'?(msg.tokens??msg.balance):msg);if(!AURUM||state.pending||!Number.isFinite(bal))return;state.balance=round(bal);try{window.postMessage('updateBalance','*');}catch(_){}});}
 function hidePragmaticNoMoneyWindow(){
  try{if(typeof window!=='undefined'&&window.XT&&window.Vars&&window.Vars.Evt_CodeToData_HideNoMoneyWindow)window.XT.TriggerEvent(window.Vars.Evt_CodeToData_HideNoMoneyWindow);}catch(_){}
 }
 function openPragmaticLowModal(bet,msg){
  syncHeader(state.balance);
  try{window.globalMustStopAutoplay=true;}catch(_){}
  hidePragmaticNoMoneyWindow();
  if(typeof window==='undefined'||typeof window.__AURUM_SHOW_LOW_BALANCE!=='function')return;
  if(typeof document!=='undefined'&&document.getElementById('aurum-low-balance-modal'))return;
  window.__AURUM_SHOW_LOW_BALANCE({
   game:((window.__AURUM_GAME_CONFIG||{}).game)||'06-big-bass-splash',
   balance:state.balance,
   ...(Number.isFinite(bet)&&bet>0?{bet}:{}),
   ...(msg?{message:msg}:{}),
   onClose:hidePragmaticNoMoneyWindow,
   onTopup:b=>{state.balance=round(Number(b));syncHeader(state.balance);try{window.postMessage('updateBalance','*');hidePragmaticNoMoneyWindow();}catch(_){}}
  });
 }
 if(typeof window!=='undefined'&&typeof document!=='undefined'&&typeof setInterval==='function'){
  let tries=0,inBossLow=false;
  const hookTimer=setInterval(()=>{
   tries++;
   const boss=window.UHTInterfaceBOSS;
   if(boss&&typeof boss==='object'&&typeof boss.PostMessage==='function'&&!boss.PostMessage.__aurumWrapped){
    const origPM=boss.PostMessage;
    const wrappedPM=function(message){
     if(message==='balanceTooLow'&&!inBossLow){inBossLow=true;try{openPragmaticLowModal(state.lastBet||undefined);}finally{inBossLow=false;}}
     return origPM.apply(this,arguments);
    };
    wrappedPM.__aurumWrapped=true;
    boss.PostMessage=wrappedPM;
   }
   if(tries>240)clearInterval(hookTimer);
  },50);
 }
 function lowBalanceReply(bet,q,coin,linesStr,msg){
  openPragmaticLowModal(bet,msg);
  const r={error_type:'i',nomoney:'1',c:amount(coin),l:linesStr};
  setCommon(r,q);
  return {type:'text/plain; charset=utf-8',body:encodeResponse(r)};
 }
 let busy=false;
 async function gameService(body){if(busy)throw new Error('Splash request already in progress');busy=true;try{return await gameServiceUnlocked(body)}catch(error){showFailure(error);throw error}finally{busy=false}}
 async function gameServiceUnlocked(body){
  const q=new URLSearchParams(requestBody(body)),data=await fixtures,action=q.get('action');let reply;
  if(action==='doInit'){
   if(state.pending)throw new Error('Complete the current Splash cycle first');
   const initial=AURUM?await AURUM.start():START_BALANCE;if(initial==null)throw new Error('Splash server unavailable');
   state.balance=initial;state.spins=0;state.lastBet=0;state.lastWin=0;
   if(AURUM){const res=AURUM.resume();if(res){const s=await AURUM.settleAbs(round(Number(res.win)||0));if(s==null)throw new Error('Splash recovery settle failed');state.balance=s;state.events.push('recovered-settled-cycle');}}
   syncHeader(state.balance);
   reply=copy(data.init);if(typeof window!=='undefined'&&typeof window.__AURUM_SHOW_LOW_BALANCE==='function')reply.jr=reply.jr?(String(reply.jr).split(',').includes('NOMM')?reply.jr:reply.jr+',NOMM'):'NOMM';setCommon(reply,q);state.events.push('init');
  }else if(state.pending){
   const p=state.pending,step=p.list[p.phase];
   if(action!==step?.action)throw new Error('Unexpected Splash action: '+action+'; expected '+step?.action);
   if(action==='doSpin'&&(Number(q.get('c'))!==p.coin||Number(q.get('l'))!==10||q.has('pur')))throw new Error('Stake changed during Splash cycle');
   if(action==='doBonus'&&q.get('ind')!=='0')throw new Error('Unsupported Splash bonus choice');
   if(action==='doCollect'){
    if(AURUM){const balance=await AURUM.settleAbs(p.payout);if(balance==null)throw new Error('Splash collect failed; retry collect');state.balance=balance;syncHeader(state.balance);}
    else state.balance=round(state.balance+p.payout);
    state.lastWin=p.payout;
   }
   reply=copy(step.reply);p.phase++;p.nextAction=p.list[p.phase]?.action||null;p.waitingCollect=p.nextAction==='doCollect';
   if(p.phase===p.list.length)state.pending=null;
   reply.c=amount(p.coin);reply.l='10';setCommon(reply,q);state.events.push(action+':'+state.spins+':'+p.phase);
  }else if(action==='doSpin'){
   const coin=Number(q.get('c')),purchase=q.has('pur');
   if(!supportedCoin(coin,data.init.sc)||Number(q.get('l'))!==10||Number(q.get('bl')||0)!==0)throw new Error('Unsupported Splash stake');
   if((purchase&&q.get('pur')!=='0')||q.has('buy')||q.has('purchase'))throw new Error('Unsupported Splash purchase');
    const hasLowUI=typeof window!=='undefined'&&typeof window.__AURUM_SHOW_LOW_BALANCE==='function';
    const bet=round(coin*(purchase?1000:10));if(state.balance<bet){if(hasLowUI)return lowBalanceReply(bet,q,coin,'10');throw new Error('Insufficient Splash balance');}
    let list,payout;
    if(AURUM){
     const balance=await AURUM.spin(bet,purchase?1:0,0,false);
     const low=AURUM.insufficient&&AURUM.insufficient();
     if(balance==null&&low&&hasLowUI){state.balance=low.balance;return lowBalanceReply(bet,q,coin,'10',low.message);}
     const outcome=AURUM.outcome();
     if(balance==null||!outcome)throw new Error('Splash server spin failed; refusing recorded fallback');
    list=serverSequence(outcome,purchase);payout=round(outcome.win);
    state.balance=list.length>1?round(balance-payout):balance;
    syncHeader(state.balance);
   }else{
    // Explicit offline recorded examples only. Never used after an API failure.
    const name=purchase?'bonus':Math.random()<.3?'winA':null;
    list=name?copy(data[name]):[{action:'doSpin',reply:copy(data.losses[state.spins%data.losses.length])}];
    list.forEach(s=>scaleReply(s.reply,coin/.2));payout=round(numeric(list.at(-1).action==='doCollect'?list.at(-2).reply.tw:list[0].reply.tw));state.balance=round(state.balance-bet);
   }
   state.spins++;state.lastBet=bet;state.lastWin=0;reply=copy(list[0].reply);
   if(list.length>1)state.pending={list,phase:1,coin,payout,nextAction:list[1].action,waitingCollect:list[1].action==='doCollect'};
   reply.c=amount(coin);reply.l='10';setCommon(reply,q);state.events.push('spin:'+state.spins+':0');
  }else throw new Error('Unexpected Splash action: '+action);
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
  if(/\/reloadBalance\.do$/i.test(path)){const b=amount(state.balance);return {type:'text/plain; charset=utf-8',body:'stime='+Date.now()+'&balance='+b+'&balance_cash='+b+'&balance_bonus=0.00&currency=USD'};}
  if(/\/(stats\.do|stats|regulation|clientLog\.do|reloadBalance\.do)/i.test(path))return {type:'application/json; charset=utf-8',body:'{"error":0,"description":"OK"}'};
  return {type:'text/plain; charset=utf-8',body:''};
 }
 const external=u=>u && /^https?:$/.test(u.protocol)&&u.origin!==location.origin;
 const intercepted=u=>u && (/\/gameService$/i.test(u.pathname)||/\/saveSettings\.do$/i.test(u.pathname)||/\/announcements\/unread\/?$/i.test(u.pathname)||/\/promo\/frb\/available\/?$/i.test(u.pathname)||/\/offline\/(stats|regulation)$/i.test(u.pathname)||/\/(clientLog|reloadBalance|stats)\.do$/i.test(u.pathname));
 const proto=XMLHttpRequest.prototype,nativeOpen=proto.open,nativeSend=proto.send,nativeAbort=proto.abort,nativeHeader=proto.getResponseHeader,nativeHeaders=proto.getAllResponseHeaders;
 const props=['readyState','status','statusText','response','responseText','responseURL'];
 proto.open=function(method,url,...rest) {
  if(this.__bassOffline)for(const k of props){try{delete this[k]}catch(_){}}
  this.__bassOffline=null;let u;try{u=new URL(String(url),location.href)}catch(_){}
  if(external(u)||intercepted(u)) {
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
   let response=xhr.responseType==='arraybuffer'?raw:xhr.responseType==='json'?JSON.parse(text||'null'):text;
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
 localizeElement(HTMLScriptElement.prototype,'/offline/noop.js');
 localizeElement(HTMLIFrameElement.prototype,'/offline/blank.html');
 localizeElement(HTMLImageElement.prototype,'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==');
 try{navigator.sendBeacon=()=>true}catch(_){}
 window.__bassVisualLab=Object.freeze({getState:()=>({balance:state.balance,spins:state.spins,replies:state.replies,lastBet:state.lastBet,lastWin:state.lastWin,pending:state.pending?{phase:state.pending.phase,nextAction:state.pending.nextAction,waitingCollect:state.pending.waitingCollect}:null,events:state.events.slice(),failures:state.failures.slice(),blocked:state.blocked.slice()}),note:'Native Splash features from authoritative rounds; stop/event probabilities estimated, no provider RNG.'});
})();
