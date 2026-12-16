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
/* Sweet Bonanza 1000: server grids/steps when synced; recorded examples offline only.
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
  if(!Number.isFinite(coin)||coin<.01-1e-9||coin>12+1e-9)return false;
  return String(sc).split(',').some(c=>Math.abs(Number(c)-coin)<1e-9)||[.01,.05,.1,.2,.5,1.2].some(c=>Array.from({length:10},(_,i)=>c*(i+1)).some(c=>Math.abs(c-coin)<1e-9));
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
  for(const k of ['w','tw','tmb_win','tmb_res','fswin','fsres','fswin_total','fsres_total','apwa','rs_iw','rs_win','pw'])if(k in reply)reply[k]=amount(numeric(reply[k])*scale);
  // Symbol wins and scatter awards contain a monetary amount in field 2.
  for(const k of Object.keys(reply))if(/^l\d+$/.test(k)||k==='psym') {
   reply[k]=reply[k].split(';').map(part=>{let fields=part.split('~');if(fields.length>1)fields[1]=amount(numeric(fields[1])*scale);return fields.join('~')}).join(';');
  }
 }
 // Native Sweet uses symbols 3..11, scatter 1, multiplier bomb 12.
 function wireGrid(grid){
  if(!Array.isArray(grid)||grid.length!==6||grid.some(c=>!Array.isArray(c)||c.length!==5))throw new Error('Invalid Sweet server grid');
  const result=[];for(let r=0;r<5;r++)for(let c=0;c<6;c++){
   const id=Number(grid[c][r]);if(!Number.isInteger(id)||![1,3,4,5,6,7,8,9,10,11,12].includes(id))throw new Error('Unknown Sweet server symbol');result.push(id);
  }return result;
 }
 function serverSequence(data,o,purchaseType,coin,bl){
  if(!Array.isArray(o.rounds)||!o.rounds.length)throw new Error('Sweet server rounds required; refusing recorded fallback');
  const seq=[],fsTotal=o.rounds.filter(r=>r.mode==='fs').length;
  const initialFs=Number(o.rounds[0].fsTotal)||(fsTotal?10:0);
  let cumulative=0,baseWin=0;
  for(let ri=0;ri<o.rounds.length;ri++){
   const rd=o.rounds[ri],isFs=rd.mode==='fs',steps=rd.steps;
   if(!Array.isArray(steps)||!steps.length||(steps.at(-1).wins||[]).length)throw new Error('Incomplete Sweet cascade');
   const scatterPay=numeric(rd.scatter?.pay||0),scatterStep=rd.scatter?.stepIndex??steps.length-1;
   const symbolTotal=round(steps.reduce((s,st)=>s+numeric(st.win||0),0));
   const uplift=round(numeric(rd.win)-symbolTotal-scatterPay);
   if(uplift<0)throw new Error('Inconsistent Sweet server total');
   let roundPaid=0,ordinaryPaid=0,firstWin=0;
   for(let si=0;si<steps.length;si++){
    const step=steps[si],terminal=si===steps.length-1,grid=wireGrid(step.grid);
    const reply=copy(data.losses[0]);
    // Keep only static layout fields from the recording. No recorded money,
    // marked cells, trails, scatters, bombs or FS counters may leak through.
    for(const k of Object.keys(reply))if(!['sh','sw','st','sver'].includes(k))delete reply[k];
    reply.s=grid.join(',');reply.sa=grid.slice(0,6).join(',');reply.sb=grid.slice(-6).join(',');
    reply.reel_set=String(isFs?1:purchaseType!=null?4:bl===1?2:0);
    const wins=step.wins||[];
    wins.forEach((w,i)=>{reply['l'+i]='0~'+amount(numeric(w.pay))+'~'+w.cells.map(([c,r])=>r*6+c).join('~');});
    if(wins.length)reply.s_mark='tmb~'+wins.flatMap(w=>w.cells.map(([c,r])=>grid[r*6+c]+':'+(r*6+c))).join(',');
    const symbolWin=numeric(step.win||0);ordinaryPaid=round(ordinaryPaid+symbolWin);if(si===0)firstWin=symbolWin;
    const win=round(symbolWin+(si===scatterStep?scatterPay:0)+(terminal?uplift:0));
    roundPaid=round(roundPaid+win);cumulative=round(cumulative+win);
    reply.w=amount(win);reply.tw=amount(cumulative);
    if(si===scatterStep&&(scatterPay>0||Number(rd.retrigger)>0||(!isFs&&initialFs>0))){
     reply.psym='1~'+amount(scatterPay)+'~'+(rd.scatter?.cells||[]).map(([c,r])=>r*6+c).join(',');
    }
    if(steps.length>1){
     reply.rs_iw=amount(firstWin);
     reply.rs_win=amount(round(ordinaryPaid-firstWin+(terminal?uplift+scatterPay:0)));
     if(terminal)reply.rs_t=String(si);
     else {reply.rs_p=String(si);reply.rs_c=String(si+1);reply.rs_m=String(si+1);if(si>0)reply.rs_more='1';}
    }
    const orbs=step.orbs||[];
    if(orbs.length){
     for(const orb of orbs)if(grid[orb.r*6+orb.c]!==12||!Number.isFinite(orb.value)||orb.value<2)throw new Error('Invalid Sweet multiplier cell');
     reply.rmul=orbs.map(orb=>'12~'+(orb.r*6+orb.c)+'~'+orb.value).join(';');
     // The native Sweet patcher reads trail, NOT Gates' accv or tmb_res.
     reply.trail='totmul~'+orbs.reduce((n,b)=>n+b.value,0)+';nmwin~'+amount(ordinaryPaid);
     reply.pw=amount(terminal?0:Math.max(0,ordinaryPaid*(orbs.reduce((n,b)=>n+b.value,0)-1)));
    }
    if(terminal&&uplift>0){reply.apwa=amount(uplift);reply.apt='ma';reply.apv=String(round(uplift/coin));}
    if(terminal&&rd.maxWinReached)reply.wl_ta=amount(o.win);
    if(fsTotal&&(isFs||terminal)){
     if(terminal&&ri===o.rounds.length-1){reply.fs_total=String(fsTotal);reply.fsend_total='1';reply.fsmul_total='1';reply.fswin_total=reply.fsres_total=amount(cumulative-baseWin);}
     else {reply.fs=String(isFs?rd.fsIndex+1:1);reply.fsmax=String(isFs?(terminal?rd.fsTotal:rd.fsTotalBefore):initialFs);reply.fsmul='1';reply.fswin=reply.fsres=amount(isFs?cumulative-baseWin:0);}
    }
    if(purchaseType!=null){reply.puri=String(purchaseType);if(ri===0&&si===0)reply.purtr='1';}
    reply.na=terminal&&ri===o.rounds.length-1?'c':'s';seq.push(reply);
   }
   if(Math.abs(roundPaid-numeric(rd.win))>.011)throw new Error('Sweet step total mismatch');
   if(!isFs)baseWin=cumulative;
  }
  if(Math.abs(cumulative-numeric(o.win))>.011)throw new Error('Sweet cycle total mismatch');
  if(!fsTotal&&seq.length===1&&cumulative===0){seq[0].na='s';return seq;}
  seq.push({na:'s'});return seq;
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
   game:((window.__AURUM_GAME_CONFIG||{}).game)||'09-sweet-bonanza-1000',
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
 async function gameService(body){if(busy)throw new Error('Sweet request already in progress');busy=true;try{return await gameServiceUnlocked(body)}catch(error){showFailure(error);throw error}finally{busy=false}}
 async function gameServiceUnlocked(body) {
  const q=new URLSearchParams(requestBody(body)),data=await fixtures,action=q.get('action');let reply;
  if(action==='doInit') {
   if(state.pending)throw new Error('Complete the current Sweet cycle first');
   const initial=AURUM?await AURUM.start():START_BALANCE;if(initial==null)throw new Error('Sweet server unavailable');
   state.balance=initial;state.spins=0;state.pending=null;state.lastBet=0;state.lastWin=0;
   if(AURUM){const res=AURUM.resume();if(res){const s=await AURUM.settleAbs(round(Number(res.win)||0));if(s==null)throw new Error('Sweet recovery settle failed');state.balance=s;state.events.push('recovered-settled-cycle');}}
   syncHeader(state.balance);
   reply=copy(data.init);if(typeof window!=='undefined'&&typeof window.__AURUM_SHOW_LOW_BALANCE==='function')reply.jr=reply.jr?(String(reply.jr).split(',').includes('NOMM')?reply.jr:reply.jr+',NOMM'):'NOMM';setCommon(reply,q);state.events.push('init');
  } else if(action==='doSpin') {
   let coin=Number(q.get('c')),lines=Number(q.get('l')),bl=Number(q.get('bl')||0);const purchase=q.has('pur'),purchaseType=purchase?q.get('pur'):null;
   // c is the effective coin value after the client's bet multiplier.
   if(!supportedCoin(coin,data.init.sc)||lines!==20||![0,1].includes(bl)){
     throw new Error('Unsupported local test stake.');
   }
   if(q.has('buy')||q.has('purchase')||(purchase&&!['0','1'].includes(purchaseType)))throw new Error('Unsupported local bonus request.');
   let scenario,phase,scale;
   if(state.pending) {
    const pending=state.pending;if(pending.waitingCollect||purchase)throw new Error('Waiting for the local scenario to complete.');
    if(pending.coin!==coin||pending.bl!==bl)throw new Error('Stake changed during a test cascade or bonus.');
    scenario=pending.scenario;phase=pending.phase;scale=pending.scale;
    const list=pending.list||data[scenario];reply=copy(list[phase]);pending.phase++;
    if(pending.phase===list.length-1)pending.waitingCollect=true;
   } else {
    if(purchase&&bl!==0)throw new Error('Switch double chance off before starting a sample bonus.');
    const bet=round(coin*(purchase?(purchaseType==='0'?2000:10000):(bl===1?25:20)));
    const pickScene=(list,test)=>{const ok=list.filter(x=>!test||test(x[1]));let r=Math.random(),s=0;for(const x of ok){s+=x[0];if(r<s)return x[1]}return ok.length?ok[ok.length-1][1]:'loss'};
    const hasLowUI=typeof window!=='undefined'&&typeof window.__AURUM_SHOW_LOW_BALANCE==='function';
    if(state.balance<bet){if(hasLowUI)return lowBalanceReply(bet,q,coin,String(bl===1?25:20));throw new Error('Insufficient Sweet balance');}
    let o=null;phase=0;
    if(AURUM){
     const b=await AURUM.spin(bet,purchase?1:0,Number(purchaseType||0),bl===1);
     const low=AURUM.insufficient&&AURUM.insufficient();
     if(b==null&&low&&hasLowUI){state.balance=low.balance;return lowBalanceReply(bet,q,coin,String(bl===1?25:20),low.message);}
     o=AURUM.outcome();
     if(b==null||!o)throw new Error('Sweet server spin failed; refusing recorded fallback');
     const list=serverSequence(data,o,purchase?purchaseType:null,coin,bl);
     const payout=round(o.win);
     state.spins++;state.lastBet=bet;state.lastWin=0;
     state.balance=list.length>1?round(b-payout):b;
     scenario='server';scale=1;reply=copy(list[0]);
     if(list.length>1)state.pending={scenario,list,phase:1,coin,bl,scale:1,waitingCollect:list.length===2,payout};
     syncHeader(state.balance);
    }else{
     const count=++state.spins;state.lastBet=bet;state.lastWin=0;
     state.balance=round(state.balance-bet);
     scenario=purchase?(purchaseType==='0'?'bonus':'super'):pickScene([[1/150,'natural'],[.20,'single'],[.12,'double'],[.12,'single2'],[.06,'orb']],n=>!!data[n]);
     scale=coin/0.1;reply=copy(scenario==='loss'?data.losses[(count-1)%data.losses.length]:data[scenario][0]);
     if(scenario!=='loss')state.pending={scenario,phase:1,coin,bl,scale,waitingCollect:false,payout:round(numeric(data[scenario][data[scenario].length-2].tw)*scale)};
    }
   }
   if(scenario!=='server')scaleReply(reply,scale,scale/(coin/0.1));reply.c=amount(coin);reply.bl=String(bl);reply.l=String(bl===1?25:20);setCommon(reply,q);
   state.events.push(`spin:${state.spins}:${scenario}:${phase}`);
  } else if(action==='doCollect') {
   if(!state.pending||!state.pending.waitingCollect)throw new Error('Unexpected local test collect.');
   const pending=state.pending,list=pending.list||data[pending.scenario];reply=copy(list.at(-1));
   if(AURUM){const b=await AURUM.settleAbs(pending.payout);if(b==null)throw new Error('Sweet collect failed; retry collect');state.balance=b;syncHeader(state.balance);}else state.balance=round(state.balance+pending.payout);state.lastWin=pending.payout;state.pending=null;setCommon(reply,q);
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
  if(/\/reloadBalance\.do$/i.test(path)){const b=amount(state.balance);return {type:'text/plain; charset=utf-8',body:'stime='+Date.now()+'&balance='+b+'&balance_cash='+b+'&balance_bonus=0.00&currency=USD'};}
  if(/\/(stats\.do|stats|regulation|clientLog\.do|reloadBalance\.do)/i.test(path))return {type:'application/json; charset=utf-8',body:'{"error":0,"description":"OK"}'};
  return {type:'text/plain; charset=utf-8',body:''};
 }
 const external=u=>u && /^https?:$/.test(u.protocol)&&u.origin!==location.origin;
 const intercepted=u=>u && (/\/gameService$/i.test(u.pathname)||/\/saveSettings\.do$/i.test(u.pathname)||/\/announcements\/unread\/?$/i.test(u.pathname)||/\/promo\/frb\/available\/?$/i.test(u.pathname)||/\/offline\/(stats|regulation)$/i.test(u.pathname)||/\/(clientLog|reloadBalance|stats)\.do$/i.test(u.pathname));
 const proto=XMLHttpRequest.prototype,nativeOpen=proto.open,nativeSend=proto.send,nativeAbort=proto.abort,nativeHeader=proto.getResponseHeader,nativeHeaders=proto.getAllResponseHeaders;
 const props=['readyState','status','statusText','response','responseText','responseURL'];
 proto.open=function(method,url,...rest) {
  if(this.__sweetOffline)for(const k of props){try{delete this[k]}catch(_){}}
  this.__sweetOffline=null;let u;try{u=new URL(String(url),location.href)}catch(_){}
  if(external(u)||intercepted(u)) {
   const blocked=external(u);if(blocked)state.blocked.push(u.origin+u.pathname);
   this.__sweetOffline={method:String(method),path:blocked?'/offline/blocked':u.pathname,cancelled:false,ready:false,type:''};
   return nativeOpen.call(this,method,'/offline/no-network',...rest);
  }
  return nativeOpen.call(this,method,url,...rest);
 };
 proto.getResponseHeader=function(name){const m=this.__sweetOffline;if(!m)return nativeHeader.call(this,name);return m.ready&&String(name).toLowerCase()==='content-type'?m.type:null};
 proto.getAllResponseHeaders=function(){const m=this.__sweetOffline;if(!m)return nativeHeaders.call(this);return m.ready?'content-type: '+m.type+'\r\n':''};
 proto.abort=function(){if(this.__sweetOffline){this.__sweetOffline.cancelled=true;return}return nativeAbort.call(this)};
 proto.send=function(body){
  const m=this.__sweetOffline;if(!m)return nativeSend.apply(this,arguments);const xhr=this;
  Promise.resolve().then(()=>handle(m.method,m.path,body)).then(result=>{
   if(m.cancelled||xhr.__sweetOffline!==m)return;const text=result.body,bytes=new TextEncoder().encode(text),raw=bytes.buffer;
   let response=xhr.responseType==='arraybuffer'?raw:xhr.responseType==='json'?JSON.parse(text||'null'):text;
   for(const [name,value] of Object.entries({readyState:4,status:200,statusText:'OK',response,responseText:text,responseURL:location.origin+m.path}))Object.defineProperty(xhr,name,{configurable:true,enumerable:true,get:()=>value});
   m.type=result.type;m.ready=true;xhr.dispatchEvent(new Event('readystatechange'));xhr.dispatchEvent(new ProgressEvent('load',{lengthComputable:true,loaded:bytes.length,total:bytes.length}));xhr.dispatchEvent(new ProgressEvent('loadend',{lengthComputable:true,loaded:bytes.length,total:bytes.length}));
  }).catch(error=>{if(m.cancelled)return;state.failures.push(String(error?.message||error));console.error('[Sweet Bonanza offline test]',error);xhr.dispatchEvent(new ProgressEvent('error'));xhr.dispatchEvent(new ProgressEvent('loadend'))});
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
 window.__sweetVisualLab=Object.freeze({getState:()=>({balance:state.balance,spins:state.spins,replies:state.replies,lastBet:state.lastBet,lastWin:state.lastWin,pending:state.pending?{scenario:state.pending.scenario,phase:state.pending.phase,waitingCollect:state.pending.waitingCollect}:null,events:state.events.slice(),failures:state.failures.slice(),blocked:state.blocked.slice()}),note:'Server-driven Sweet cascades when synced; estimated frequencies, no provider RNG.'});
})();
