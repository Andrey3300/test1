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
async start(){const j=await callRetry('/api/sync/start?game='+encodeURIComponent(game));if(j)LIVE=true;if(j&&typeof j.k==='number'&&j.k>0)K=j.k;RES=j&&j.resume&&j.resume.id!=null?j.resume:null;if(RES)lastId=RES.id;if(j)O={win:j.win!=null?fromR(j.win):0,fs:!!j.fs,rounds:Array.isArray(j.rounds)?j.rounds:null};return j&&!j.error&&typeof j.balance==='number'?fromR(j.balance):null},
async spin(bet,buy,purchaseType=0,ind=0){acc=0;LOW=null;let j=null;const signature=JSON.stringify({bet:toR(bet),buy:buy?1:0,purchaseType:Number(purchaseType||0),ind:Number(ind||0)});if(!retry||retry.signature!==signature)saveRetry({signature,requestId:'pg_'+Date.now().toString(36)+'_'+(++serial)+'_'+Math.random().toString(36).slice(2,10)});const requestId=retry.requestId;try{j=await callRetry('/api/sync/spin',Object.assign({game,bet:toR(bet),buy:buy?1:0,purchaseType,ind},{requestId}),false)}catch(e){FAIL='net'}if(j||(typeof FAIL==='number'&&FAIL>=400&&FAIL<500&&FAIL!==429))saveRetry(null);if(!j||j.error||!Number.isFinite(j.balance)||!Number.isFinite(j.win)||j.id==null){O=null;if(LIVE)console.warn('[offline-bridge] spin failed: '+String(FAIL));return null}lastId=j.id;if(typeof j.k==='number'&&j.k>0)K=j.k;O={win:j.win!=null?fromR(j.win):0,fs:!!j.fs,rounds:Array.isArray(j.rounds)?j.rounds:null};return fromR(j.balance)},
async settle(win){if(lastId==null)return null;acc=Math.round((acc+win)*100)/100;return send(lastId,acc)},
async settleAbs(win){if(lastId==null)return null;acc=win;return send(lastId,acc)}}})();
/* Zeus vs Hades: synced mode renders only actual server rounds; recorded examples offline.
   Fixed captured scenes, synthetic local balances. Not the provider's RNG,
   server mathematics, RTP, gambling service or real money. */
(() => {
 'use strict';
 let localEngineVars;
 Object.defineProperty(window,'Vars',{
  configurable:true,enumerable:true,
  get(){return localEngineVars},
  set(value){localEngineVars=value;if(value&&typeof value==='object')Object.defineProperty(value,'LocalVisualSession',{
   configurable:true,get(){return Array.from(new TextEncoder().encode(JSON.stringify({serverHostname:location.hostname,serverSeconds:Math.floor(Date.now()/1000),userAgent:navigator.userAgent})))}
  })}
 });
 const START_BALANCE=250000,BASE_COIN=0.20;
 const state={balance:START_BALANCE,spins:0,purchases:0,rounds:0,replies:0,pending:null,lastBet:0,lastStake:0,lastWin:0,events:[],failures:[],blocked:[]};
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
 function scaleReply(reply,scale){
  // Expansion multipliers, positions and symbols are not monetary values.
  for(const k of ['w','tw','fswin','fsres','fswin_total','fsres_total'])if(k in reply)reply[k]=amount(numeric(reply[k])*scale);
  for(const k of Object.keys(reply))if(/^l\d+$/.test(k)){
   reply[k]=reply[k].split(';').map(part=>{const fields=part.split('~');if(fields.length>1)fields[1]=amount(numeric(fields[1])*scale);return fields.join('~')}).join(';');
  }
 }
 function serverSequence(o,coin,ind,pur){
  if(!Array.isArray(o?.rounds)||!o.rounds.length)throw new Error('Server rounds required; recorded payout scaling is disabled');
  const wire=g=>{
   if(!Array.isArray(g)||g.length!==5||g.some(c=>!Array.isArray(c)||c.length!==5))throw new Error('Invalid Zeus grid');
   return Array.from({length:25},(_,p)=>{const s=g[p%5][Math.floor(p/5)];if(!Number.isInteger(s)||s<1||s>13)throw new Error('Invalid Zeus symbol');return s;});
  };
  const seq=[],played=o.rounds.filter(r=>r.mode==='fs').length;
  let total=0,feature=0;
  for(const [i,r]of o.rounds.entries()){
   if(r.profile!==Number(ind))throw new Error('Server profile mismatch');
   const grid=wire(r.grid),initial=wire(r.initialGrid||r.grid),free=r.mode==='fs';
   if(!Number.isFinite(r.win)||r.win<0)throw new Error('Invalid Zeus win');
   total=round(total+r.win);if(free)feature=round(feature+r.win);
   const reply={sh:'5',sw:'5',st:'rect',sver:'5',c:amount(coin),l:'10',s:grid.join(','),sa:grid.slice(0,5).join(','),sb:grid.slice(-5).join(','),
    reel_set:String(r.reelSet),trail:'p~'+ind,w:amount(r.win),tw:amount(total),na:i===o.rounds.length-1?'c':'s'};
   if(!free){reply.ch_h='0~'+ind;reply.ch_k='p400,p200';reply.ch_v='0,1';}
   const wins=r.wins||[];
   if(Math.abs(wins.reduce((s,w)=>s+numeric(w.pay),0)-r.win)>.011)throw new Error('Zeus line total mismatch');
   wins.forEach((w,n)=>{reply['l'+n]=String(w.line)+'~'+amount(w.pay)+'~'+w.cells.map(([c,row])=>c+row*5).join('~');});
   const multiplied=wins.filter(w=>Number(w.multiplier)>1);
   if(multiplied.length){reply.lmi=multiplied.map(w=>w.line).join(',');reply.lmv=multiplied.map(w=>w.multiplier).join(',');}
   const expanded=r.expansions||[],sticky=r.sticky||[],cols=sticky.flatMap((x,c)=>x?[c]:[]);
   if(cols.length){
    reply.is=initial.join(',');
    const positions=[],values=[],sty=[];
    // sty describes persistence into the NEXT spin, not newly expanded cells.
    // Releasing an existing FS reel (-1) makes the native reel manager redraw
    // five small WILDs and loses the big-wild multiplier presentation.
    const keepSticky=free&&i<o.rounds.length-1;
    for(let p=0;p<25;p++)if(sticky[p%5]){positions.push(p);values.push(sticky[p%5].value);sty.push(p+','+(keepSticky?p:-1));}
    reply.slm_mp=positions.join(',');reply.slm_mv=values.join(',');reply.sts=positions.map(()=>2).join('~');reply.sty=sty.join('~');
    if(free)reply.trail+=';wr~'+cols.join(',');
    reply.trail+=';loser_multipliers~'+cols.map(c=>sticky[c].loser).join(',');
   }
   if(expanded.length){
    reply.trail+=';wild_dst~'+expanded.map(e=>e.c).join(',')+';wild_src~'+expanded.map(e=>e.source).join(',');
    reply.stf='w_exp:'+expanded.flatMap(e=>Array.from({length:5},(_,row)=>{const p=e.c+5*row;return initial[p]+'~2~'+p;})).join(';');
   }
   if(played){
    if(i===o.rounds.length-1){reply.fs_total=String(played);reply.fsmul_total='1';reply.fsend_total='1';reply.fswin_total=reply.fsres_total=amount(feature);}
    else{reply.fs=String(i+1);reply.fsmax='10';reply.fsmul='1';reply.fswin=reply.fsres=amount(feature);}
   }
   if(pur!==null){reply.puri=pur;if(i===0)reply.purtr='1';}
   if(r.maxWinReached)reply.wl_ta=amount(o.win);
   seq.push({action:'doSpin',reply});
  }
  if(Math.abs(total-o.win)>.011)throw new Error('Zeus cycle total mismatch');
  if(!played&&total===0){seq[0].reply.na='s';return seq;}
  seq.push({action:'doCollect',reply:{na:'s'}});return seq;
 }
 function spinParameters(q){
  const coin=Number(q.get('c')),lines=Number(q.get('l')),ind=q.get('ind');
  if(!Number.isFinite(coin)||coin<0.01||coin>25||lines!==15||!['0','1'].includes(ind))throw new Error('Unsupported local test stake or volatility profile.');
  return {coin,ind};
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
   game:((window.__AURUM_GAME_CONFIG||{}).game)||'12-zeus-vs-hades',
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
 async function gameService(body){if(busy)throw new Error('Zeus request already in progress');busy=true;try{return await gameServiceUnlocked(body)}catch(error){showFailure(error);throw error}finally{busy=false}}
 async function gameServiceUnlocked(body){
  const q=new URLSearchParams(requestBody(body)),data=await fixtures,action=q.get('action');let reply;
  if(action==='doInit'){
   if(state.pending)throw new Error('Complete the current Zeus cycle first');
   Object.assign(state,{balance:START_BALANCE,spins:0,purchases:0,rounds:0,pending:null,lastBet:0,lastStake:0,lastWin:0,events:[]});
   if(AURUM){
    const _b=await AURUM.start();if(_b==null)throw new Error('Zeus server unavailable');
    state.balance=_b;
    const res=AURUM.resume();
    if(res){const _s=await AURUM.settleAbs(round(Number(res.win)||0));if(_s==null)throw new Error('Zeus recovery settle failed');state.balance=_s;state.events.push('recovered-settled-cycle');}
    syncHeader(state.balance);
   }
   reply=copy(data.init);if(typeof window!=='undefined'&&typeof window.__AURUM_SHOW_LOW_BALANCE==='function')reply.jr=reply.jr?(String(reply.jr).split(',').includes('NOMM')?reply.jr:reply.jr+',NOMM'):'NOMM';setCommon(reply,q);state.events.push('init');
  }else if(action==='doSpin'&&!state.pending){
   const {coin,ind}=spinParameters(q),pur=q.get('pur');
   if(q.has('buy')||q.has('purchase')||(pur!==null&&!['0','1','2','3'].includes(pur)))throw new Error('Unsupported local purchase.');
   if(pur!==null&&((ind==='0'&&!['0','1'].includes(pur))||(ind==='1'&&!['2','3'].includes(pur))))throw new Error('Purchase does not match the selected profile.');
   const stake=round(coin*10),factors={'0':150,'1':300,'2':75,'3':300};
   const cost=round(stake*(pur===null?1:factors[pur]));
   if(AURUM){
    const hasLowUI=typeof window!=='undefined'&&typeof window.__AURUM_SHOW_LOW_BALANCE==='function';
    if(state.balance<cost){if(hasLowUI)return lowBalanceReply(cost,q,coin,'10');throw new Error('Insufficient balance');}
    const balance=await AURUM.spin(cost,pur!==null?1:0,Number(pur||0),Number(ind));
    const low=AURUM.insufficient&&AURUM.insufficient();
    if(balance==null&&low&&hasLowUI){state.balance=low.balance;return lowBalanceReply(cost,q,coin,'10',low.message);}
    const o=AURUM.outcome();
    if(balance==null||!o)throw new Error('Server spin failed; refusing a recorded fallback');
    const list=serverSequence(o,coin,ind,pur),payout=round(o.win);
    state.balance=list.length>1?round(balance-payout):balance;
    state.lastStake=stake;state.lastBet=cost;state.lastWin=0;state.rounds++;
    if(pur!==null)state.purchases++;else state.spins++;
    state.pending=list.length>1?{list,scenario:'server-'+(pur??'natural'),phase:1,coin,ind,scale:1,roundId:state.rounds,nextAction:list[1].action,payout,server:true}:null;
    syncHeader(state.balance);
    reply=copy(list[0].reply);setCommon(reply,q);return {type:'text/plain; charset=utf-8',body:encodeResponse(reply)};
   }
   if(state.balance<cost){state.balance=START_BALANCE;state.events.push('low-balance-reset')}
   state.balance=round(state.balance-cost);state.lastStake=stake;state.lastBet=cost;state.lastWin=0;state.rounds++;
   let scenario,list,profile=data.profiles[ind],seq=null;
   if(pur!==null){state.purchases++;scenario='buy'+pur;list=data.purchases[pur]}
   else{
    const count=++state.spins;
    const name=pickScene([[1/150,'natural'],[.16,'winA'],[.12,'winB'],[.12,'winC'],[.07,'winD']],n=>!!profile[n]);
    scenario=(ind==='1'?'olympus-':'hades-')+name;
    if(name==='loss')reply=copy(profile.losses[(count-1)%profile.losses.length]);else list=profile[name];
   }
   if(list){
    if(!Array.isArray(list)||list.length<2||list[0].action!=='doSpin'||list.at(-1).action!=='doCollect')throw new Error('Invalid local scenario.');
    reply=copy(list[0].reply);const scale=coin/BASE_COIN;
    state.pending={list,scenario,phase:1,coin,ind,scale,roundId:state.rounds,nextAction:list[1].action,payout:round(numeric(list.at(-2).reply.tw)*scale)};
   }
   scaleReply(reply,list&&state.pending?state.pending.scale:coin/BASE_COIN);if('c'in reply)reply.c=amount(coin);if('l'in reply)reply.l='10';setCommon(reply,q);
   state.events.push(`start:${state.rounds}:${scenario}`);
  }else if(state.pending&&['doSpin','doCollect'].includes(action)){
   const pending=state.pending,list=pending.list,step=list[pending.phase];
   if(!step||step.action!==action)throw new Error('Unexpected local scenario action: '+action);
   if(action==='doSpin'){
    const {coin,ind}=spinParameters(q);
    if(q.has('pur')||Math.abs(coin-pending.coin)>1e-9||ind!==pending.ind)throw new Error('Stake or profile changed during a local bonus.');
   }
   if(action==='doCollect'){
    if(pending.phase!==list.length-1)throw new Error('Unexpected early collect.');
    if(AURUM){const _s=await AURUM.settleAbs(pending.payout);if(_s==null)throw new Error('Zeus collect failed; retry collect');state.balance=_s;syncHeader(state.balance);}
    else if(!pending.server)state.balance=round(state.balance+pending.payout);
   }
   reply=copy(step.reply);if(!pending.server)scaleReply(reply,pending.scale);
   if('c'in reply)reply.c=amount(pending.coin);if('l'in reply)reply.l='10';
   const phase=pending.phase++;pending.nextAction=list[pending.phase]?.action||null;
   if(action==='doCollect'){
    state.lastWin=pending.payout;state.pending=null;
    state.events.push(`collect:${pending.roundId}:${pending.scenario}`);
   }else state.events.push(`step:${pending.roundId}:${pending.scenario}:${phase}`);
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
  if(/\/reloadBalance\.do$/i.test(path)){const b=amount(state.balance);return {type:'text/plain; charset=utf-8',body:'stime='+Date.now()+'&balance='+b+'&balance_cash='+b+'&balance_bonus=0.00&currency=USD'};}
  if(/\/(stats\.do|stats|regulation|clientLog\.do|reloadBalance\.do|closeGame\.do|jackpot\/reload\.do)/i.test(path))return {type:'application/json; charset=utf-8',body:'{"error":0,"description":"OK"}'};
  return {type:'text/plain; charset=utf-8',body:''};
 }
 const external=u=>u&&/^https?:$/.test(u.protocol)&&u.origin!==location.origin;
 const intercepted=u=>u&&(/\/gameService$/i.test(u.pathname)||/\/saveSettings\.do$/i.test(u.pathname)||/\/announcements\/unread\/?$/i.test(u.pathname)||/\/promo\/frb\/available\/?$/i.test(u.pathname)||/\/offline\/(stats|regulation)$/i.test(u.pathname)||/\/(clientLog|reloadBalance|stats|closeGame)\.do$/i.test(u.pathname)||/\/jackpot\/reload\.do$/i.test(u.pathname));
 const proto=XMLHttpRequest.prototype,nativeOpen=proto.open,nativeSend=proto.send,nativeAbort=proto.abort,nativeHeader=proto.getResponseHeader,nativeHeaders=proto.getAllResponseHeaders;
 const props=['readyState','status','statusText','response','responseText','responseURL'];
 proto.open=function(method,url,...rest){
  if(this.__zeusOffline)for(const k of props){try{delete this[k]}catch(_){}}
  this.__zeusOffline=null;let u;try{u=new URL(String(url),location.href)}catch(_){}
  if(external(u)||intercepted(u)){
   const blocked=external(u);if(blocked)state.blocked.push(u.origin+u.pathname);
   this.__zeusOffline={method:String(method),path:blocked?'/offline/blocked':u.pathname,cancelled:false,ready:false,type:''};
   return nativeOpen.call(this,method,'/offline/no-network',...rest);
  }
  return nativeOpen.call(this,method,url,...rest);
 };
 proto.getResponseHeader=function(name){const m=this.__zeusOffline;if(!m)return nativeHeader.call(this,name);return m.ready&&String(name).toLowerCase()==='content-type'?m.type:null};
 proto.getAllResponseHeaders=function(){const m=this.__zeusOffline;if(!m)return nativeHeaders.call(this);return m.ready?'content-type: '+m.type+'\r\n':''};
 proto.abort=function(){if(this.__zeusOffline){this.__zeusOffline.cancelled=true;return}return nativeAbort.call(this)};
 proto.send=function(body){
  const m=this.__zeusOffline;if(!m)return nativeSend.apply(this,arguments);const xhr=this;
  Promise.resolve().then(()=>handle(m.method,m.path,body)).then(result=>{
   if(m.cancelled||xhr.__zeusOffline!==m)return;const text=result.body,bytes=new TextEncoder().encode(text),raw=bytes.buffer;
   const response=xhr.responseType==='arraybuffer'?raw:xhr.responseType==='json'?JSON.parse(text||'null'):text;
   for(const [name,value] of Object.entries({readyState:4,status:200,statusText:'OK',response,responseText:text,responseURL:location.origin+m.path}))Object.defineProperty(xhr,name,{configurable:true,enumerable:true,get:()=>value});
   m.type=result.type;m.ready=true;xhr.dispatchEvent(new Event('readystatechange'));xhr.dispatchEvent(new ProgressEvent('load',{lengthComputable:true,loaded:bytes.length,total:bytes.length}));xhr.dispatchEvent(new ProgressEvent('loadend',{lengthComputable:true,loaded:bytes.length,total:bytes.length}));
  }).catch(error=>{if(m.cancelled)return;state.failures.push(String(error?.message||error));console.error('[Zeus vs Hades offline test]',error);xhr.dispatchEvent(new ProgressEvent('error'));xhr.dispatchEvent(new ProgressEvent('loadend'))});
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
 window.__zeusVisualLab=Object.freeze({getState:()=>({balance:state.balance,spins:state.spins,purchases:state.purchases,rounds:state.rounds,replies:state.replies,lastBet:state.lastBet,lastStake:state.lastStake,lastWin:state.lastWin,pending:state.pending?{scenario:state.pending.scenario,phase:state.pending.phase,nextAction:state.pending.nextAction,ind:state.pending.ind}:null,events:state.events.slice(),failures:state.failures.slice(),blocked:state.blocked.slice()}),note:'Synced mode: actual authoritative rounds. Offline mode: recorded visual examples. Not provider RNG or real money.'});
})();
