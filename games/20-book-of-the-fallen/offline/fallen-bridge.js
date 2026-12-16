/* Site wallet only: stable idempotency key for ambiguous paid requests.
 * No network retry ever becomes a new debit, no failure falls back to fixtures. */
const AURUM=(()=>{
 const fetch=window.fetch.bind(window),q=new URLSearchParams(location.search),cfg=window.__AURUM_GAME_CONFIG||{};
 const token=q.get('__token')||cfg.token,site=q.get('__site')||cfg.site,game=q.get('__game')||cfg.game||'';
 if(!token||!site)return null;
 let retry=null,serial=0;
 const RKEY='aurum.retry.'+game;
 try{const s=sessionStorage.getItem(RKEY);if(s)retry=JSON.parse(s);}catch(_){}
 const saveRetry=v=>{retry=v;try{if(v)sessionStorage.setItem(RKEY,JSON.stringify(v));else sessionStorage.removeItem(RKEY);}catch(_){}};
 const H={'Content-Type':'application/json',Authorization:'Bearer '+token};
 async function call(path,body,retry429=true){
  for(let a=0;a<(retry429?3:1);a++){
   const r=await fetch(site+path,body?{method:'POST',headers:H,body:JSON.stringify(body)}:{headers:H});
   if(r.status===429&&retry429&&a<2){await new Promise(res=>setTimeout(res,600+a*500));continue;}
   const j=await r.json().catch(()=>({}));
   if(!r.ok||j.error||!Number.isFinite(j.balance))throw Object.assign(new Error(j.message||'Fallen server unavailable'),{status:r.status,code:j.error,balance:j.balance});
   return j;
  }
 }
 return {
  start:()=>call('/api/sync/start?game='+encodeURIComponent(game)),
  async spin(body){
   const signature=JSON.stringify(body);
   if(retry&&retry.signature!==signature)throw new Error('Retry the unresolved Fallen stake/mode first');
   if(!retry)saveRetry({signature,requestId:Date.now().toString(36)+'_'+(++serial)+'_'+Math.random().toString(36).slice(2)});
   try{const o=await call('/api/sync/spin',{game,...body,requestId:retry.requestId});saveRetry(null);return o;}catch(e){if(e.status>=400&&e.status<500&&e.status!==429)saveRetry(null);throw e;}
  },
  choose:(id,ind)=>call('/api/sync/fallen/choice',{id,ind}),
  collect:(id,win)=>call('/api/sync/settle',{id,win})
 };
})();
/* Book of the Fallen offline visual test: fixed demo examples in fictional credits.
   Not the provider's server, RNG, probabilities, RTP or complete game mathematics. */
(() => {
 'use strict';
 let localEngineVars;
 Object.defineProperty(window,'Vars',{configurable:true,enumerable:true,get(){return localEngineVars},set(value){localEngineVars=value;if(value&&typeof value==='object')Object.defineProperty(value,'LocalVisualSession',{configurable:true,get(){return Array.from(new TextEncoder().encode(JSON.stringify({serverHostname:location.hostname,serverSeconds:Math.floor(Date.now()/1000),userAgent:navigator.userAgent})))}})}});
 const START_BALANCE=250000,BASE_COIN=0.20;
 const state={balance:START_BALANCE,normalSpins:0,superSpins:0,purchases:0,rounds:0,superCounts:Array(9).fill(0),replies:0,pending:null,lastBet:0,lastWin:0,events:[],failures:[],blocked:[]};
 // A native XHR error otherwise leaves the renderer on its loading spinner.
 // Stop visibly; never synthesize a result, refund, or automatically retry a debit.
 function showFailure(error){
  if(typeof document==='undefined'||!document.body||document.getElementById('local-game-request-error'))return;
  const panel=document.createElement('div');panel.id='local-game-request-error';panel.setAttribute('role','alert');
  panel.style.cssText='position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:28px;box-sizing:border-box;background:rgba(12,10,30,.96);color:white;text-align:center;font:18px/1.5 sans-serif';
  const title=document.createElement('strong');title.textContent='Unable to complete the game request';
  const text=document.createElement('div');text.style.maxWidth='620px';text.textContent='Purchases are not retried automatically. Do not buy again before checking your balance. Reloading retrieves the saved server balance and does not make a new purchase.';
  const detail=document.createElement('small');detail.textContent=/[А-Яа-яЁё]/.test(String(error?.message||error))?'The server could not accept this request. Check your token balance and account status.':String(error?.message||error).slice(0,300);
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
 const numeric=value=>{const n=Number(String(value).replace(/,/g,''));if(!Number.isFinite(n))throw new Error('Invalid monetary amount in local example');return n};
 const amount=n=>round(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 const copy=x=>JSON.parse(JSON.stringify(x));
 const pickScene=(list,test)=>{const ok=list.filter(x=>!test||test(x[1]));let r=Math.random(),s=0;for(const x of ok){s+=x[0];if(r<s)return x[1]}return ok.length?ok[ok.length-1][1]:'loss'};
 function record(event){state.events.push(event);if(state.events.length>1000)state.events.shift()}
 function requestBody(body){if(typeof body==='string')return body;if(body instanceof URLSearchParams)return body.toString();if(body instanceof ArrayBuffer||ArrayBuffer.isView(body))return new TextDecoder().decode(body);if(body==null)return '';throw new Error('Unexpected offline request body')}
 const encodeResponse=obj=>Object.entries(obj).map(([k,v])=>k+'='+String(v)).join('&');
 function syncHeader(tokens,nonce){
  try{
   if(typeof window!=='undefined'&&typeof window.__AURUM_SYNC_HEADER==='function')window.__AURUM_SYNC_HEADER(tokens,nonce);
   else if(typeof window!=='undefined'&&window.parent&&window.parent!==window)window.parent.postMessage({type:'sim-balance',tokens:Number(tokens),nonce},location.origin);
  }catch(_){}
 }
 if(typeof window!=='undefined'&&typeof window.__AURUM_ON_BALANCE_SYNC==='function'){window.__AURUM_ON_BALANCE_SYNC(msg=>{const bal=Number(msg&&typeof msg==='object'?(msg.tokens??msg.balance):msg);if(!AURUM||state.pending||!Number.isFinite(bal))return;state.balance=round(bal);state.displayBalance=state.balance;try{window.postMessage('updateBalance','*');}catch(_){}});}
 function hidePragmaticNoMoneyWindow(){
  try{if(typeof window!=='undefined'&&window.XT&&window.Vars&&window.Vars.Evt_CodeToData_HideNoMoneyWindow)window.XT.TriggerEvent(window.Vars.Evt_CodeToData_HideNoMoneyWindow);}catch(_){}
 }
 function openPragmaticLowModal(bet,msg){
  syncHeader(state.displayBalance??state.balance);
  try{window.globalMustStopAutoplay=true;}catch(_){}
  hidePragmaticNoMoneyWindow();
  if(typeof window==='undefined'||typeof window.__AURUM_SHOW_LOW_BALANCE!=='function')return;
  if(typeof document!=='undefined'&&document.getElementById('aurum-low-balance-modal'))return;
  const shown=state.displayBalance??state.balance;
  window.__AURUM_SHOW_LOW_BALANCE({
   game:'20-book-of-the-fallen',
   balance:shown,
   ...(Number.isFinite(bet)&&bet>0?{bet}:{}),
   ...(msg?{message:msg}:{}),
   onClose:hidePragmaticNoMoneyWindow,
   onTopup:b=>{state.balance=round(Number(b));state.displayBalance=state.balance;syncHeader(state.displayBalance);try{window.postMessage('updateBalance','*');hidePragmaticNoMoneyWindow();}catch(_){}}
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
 function lowBalanceReply(bet,q,coin,msg){
  openPragmaticLowModal(bet,msg);
  const r={error_type:'i',nomoney:'1',c:amount(coin),l:'10'};
  setCommon(r,q);
  return {type:'text/plain; charset=utf-8',body:encodeResponse(r)};
 }
 function setCommon(reply,q){const shown=AURUM&&state.displayBalance!=null?state.displayBalance:state.balance;reply.index=q.get('index')||'0';reply.counter=String((Number(q.get('counter'))||0)+1);reply.stime=String(Date.now());reply.balance=amount(shown);reply.balance_cash=reply.balance;reply.balance_bonus='0.00';reply.ntp=amount(shown-START_BALANCE);state.replies++}
 function scaleReply(reply,scale){
  for(const k of ['w','tw','fswin','fsres','fswin_total','fsres_total'])if(k in reply)reply[k]=amount(numeric(reply[k])*scale);
  for(const k of Object.keys(reply))if(/^l\d+$/.test(k)||k==='psym')reply[k]=reply[k].split(';').map(part=>{const fields=part.split('~');if(fields.length>1)fields[1]=amount(numeric(fields[1])*scale);return fields.join('~')}).join(';');
 }
 function validCoin(q,data){let coin=Number(q.get('c')),lines=Number(q.get('l'));let allowed=new Set(data.init.sc.split(',').map(Number));if(!supportedCoin(coin,data.init.sc)||lines!==10){const fb=allowed.has(0.2)?0.2:Number([...allowed][0]);console.warn('[fallen-bridge] unsupported stake c='+q.get('c')+' l='+q.get('l')+' → default '+fb);coin=fb}return coin}
 function setStake(reply,coin){if('c'in reply)reply.c=amount(coin);if('l'in reply)reply.l='10'}
 async function offlineGameService(body){
  const q=new URLSearchParams(requestBody(body)),data=await fixtures,action=q.get('action');let reply;
  if(action==='doInit'){
   Object.assign(state,{balance:START_BALANCE,normalSpins:0,superSpins:0,purchases:0,rounds:0,superCounts:Array(9).fill(0),pending:null,lastBet:0,lastWin:0,events:[],failures:[]});
   reply=copy(data.init);setCommon(reply,q);record('init');
  }else if(action==='doSpin'&&!state.pending){
   const coin=validCoin(q,data),pur=q.has('pur')?q.get('pur'):null;let choice=q.get('ind');
   if(q.has('buy')||q.has('purchase')||(pur!==null&&!['0','1'].includes(pur)))throw new Error('Unsupported local mode.');
   if(pur==='0'&&!/^[0-8]$/.test(choice||'')){const alt=q.get('symbol');choice=/^[0-8]$/.test(alt||'')?alt:'0';console.warn('[fallen-bridge] super spin symbol missing, fallback → '+choice)}
   const bet=round(coin*(pur==='1'?1000:pur==='0'?100:10));
   if(state.balance<bet)throw new Error('Insufficient fictional credits.');
   state.balance=round(state.balance-bet);state.lastBet=bet;state.lastWin=0;state.rounds++;
   let scale=coin/BASE_COIN;let scenario,seq=null;
   const o=null;
   if(pur==='1'){
    state.purchases++;scenario='purchase';reply=copy(data.purchaseTrigger);
    state.pending={scenario,mode:'purchase',phase:0,coin,scale,nextAction:'doMysteryScatter',choice:null,list:null,payout:null};
   }else if(pur==='0'){
    state.superSpins++;scenario='super-'+choice;const choices=data.superChoices[choice];seq=choices[state.superCounts[Number(choice)]++%choices.length];reply=copy(seq[0].reply);
    if(seq.length>1)state.pending={scenario,phase:1,coin,scale,nextAction:seq[1].action,choice,list:seq,payout:round(numeric(seq.at(-2).reply.tw)*scale)};
   }else{
    const n=++state.normalSpins;
    const twM=x=>Array.isArray(data[x])?numeric(data[x].at(-2).reply.tw):0;
    const clsFor=m=>{let best='loss',bd=Infinity;for(const x of ['winA','winB','winC','winD']){const t=twM(x);if(!(t>0))continue;const d=Math.abs(Math.log(m/(t/(10*BASE_COIN))));if(d<bd){bd=d;best=x}}return best};
    scenario=(o&&o.fs&&data.naturalTrigger)?'natural':(o&&o.win>0)?clsFor(o.win/bet):(!o)?pickScene([[1/150,'natural'],[.16,'winA'],[.12,'winB'],[.12,'winC'],[.07,'winD']],x=>x==='natural'?!!data.naturalTrigger:!!data[x]):'loss';
    if(scenario==='natural'){
     reply=copy(data.naturalTrigger);state.pending={scenario,mode:'natural',phase:0,coin,scale,srvWin:o&&o.fs?o.win:0,nextAction:'doMysteryScatter',choice:null,list:null,payout:null};
    }else if(scenario==='loss')reply=copy(data.losses[(n-1)%data.losses.length]);
    else{seq=data[scenario];reply=copy(seq[0].reply);if(o&&o.win>0){const t=numeric(seq.at(-2).reply.tw);if(t>0)scale=o.win/t;}state.pending={scenario,phase:1,coin,scale,nextAction:seq[1].action,choice:null,list:seq,payout:round(numeric(seq.at(-2).reply.tw)*scale)}}
   }
   scaleReply(reply,scale);setStake(reply,coin);setCommon(reply,q);record(`spin:${state.rounds}:${scenario}:0`);
  }else if(state.pending&&['doMysteryScatter','doSpin','doCollect'].includes(action)){
   const pending=state.pending;
   if(action!==pending.nextAction)throw new Error('Unexpected local feature action: '+action);
   if(action==='doMysteryScatter'){
    const choice=q.get('ind');if(!/^[0-8]$/.test(choice||''))throw new Error('Invalid expanding symbol.');
    pending.choice=choice;pending.list=data.branches[choice][pending.mode];pending.phase=0;
    const bt=numeric(pending.list.at(-2).reply.tw);
    if(pending.srvWin>0&&bt>0)pending.scale=pending.srvWin/bt;
    pending.payout=pending.srvWin>0?pending.srvWin:round(bt*pending.scale);
   }else if(action==='doSpin'){
    const coin=validCoin(q,data);if(coin!==pending.coin||q.has('pur'))throw new Error('Stake changed during the local feature.');
   }
   const step=pending.list?.[pending.phase];if(!step||step.action!==action)throw new Error('Invalid fixed feature sequence.');
   reply=copy(step.reply);scaleReply(reply,pending.scale);setStake(reply,pending.coin);pending.phase++;pending.nextAction=pending.list[pending.phase]?.action||null;
   if(action==='doCollect'){
    if(pending.phase!==pending.list.length)throw new Error('Unexpected early collect.');
    state.balance=round(state.balance+pending.payout);state.lastWin=pending.payout;state.pending=null;record(`collect:${state.rounds}:${pending.scenario}`);
   }else record(`${action==='doMysteryScatter'?'choose':'spin'}:${state.rounds}:${pending.scenario}:${pending.phase}`);
   setCommon(reply,q);
  }else throw new Error('Unsupported local game action: '+String(action));
  return {type:'text/plain; charset=utf-8',body:encodeResponse(reply)};
 }
// Synced mode: authoritative grids and a real, deferred server-side FS choice.
function renderServerRound(rd,total,context){
 const f=rd.fallen;if(!f||!Array.isArray(rd.grid)||rd.grid.length!==5)throw new Error('Fallen server metadata required');
 const flat=Array.from({length:15},(_,i)=>Number(rd.grid[i%5][Math.floor(i/5)]));
 if(flat.some(s=>s!==1&&(s<3||s>11)))throw new Error('Invalid Fallen server symbols');
 const r={s:flat.join(','),sa:f.sa.join(','),sb:f.sb.join(','),reel_set:String(f.reelSet),sh:'3',sver:'5',ls:'0',w:amount(rd.win),tw:amount(total)};
 (rd.wins||[]).forEach((w,i)=>r['l'+i]=w.line+'~'+amount(w.pay)+'~'+w.cells.map(([c,row])=>row*5+c).join('~'));
 const ps=[];
 if(rd.scatter?.pay>0)ps.push('1~'+amount(rd.scatter.pay)+'~'+rd.scatter.cells.map(([c,row])=>row*5+c).join(','));
 if(f.selected!=null)r.ms=String(f.selected);
 if(f.expandedGrid){
  r.me=f.selected+'~'+f.positions.join(',')+'~'+f.expanded.join(',');r.mes=f.selected+'~'+f.expandedGrid.join(',');
  if(f.expansionPay>0)ps.push(f.selected+'~'+amount(f.expansionPay)+'~'+f.positions.join(','));
 }
 if(ps.length)r.psym=ps.join(';');
 if(context.mode==='enhanced'){r.puri='0';r.trail='ante_ms~'+(context.ind+3);}
 if(context.mode==='purchase')r.puri='1';
 return r;
}
function serverFreeSequence(o){
 const result=o.result,rounds=o.rounds,free=rounds.filter(r=>r.mode==='fs');
 if(result.pendingChoice||!free.length)throw new Error('Fallen completed free rounds required');
 let total=Number(rounds[0].win),fsWin=0;const list=[];
 free.forEach((rd,i)=>{
  total=round(total+rd.win);fsWin=round(fsWin+rd.win);const r=renderServerRound(rd,total,result);
  if(rd.retrigger)r.fsmore=String(rd.retrigger);
  if(i===free.length-1)Object.assign(r,{na:'c',fs_total:String(free.length),fswin_total:amount(fsWin),fsres_total:amount(fsWin),fsmul_total:'1',fsend_total:'1'});
  else Object.assign(r,{na:'s',fs:String(rd.fsIndex+1),fsmax:String(rd.fsTotal),fswin:amount(fsWin),fsres:amount(fsWin),fsmul:'1'});
  list.push({action:'doSpin',reply:r});
 });
 if(Math.abs(total-o.win)>.011)throw new Error('Fallen cycle total mismatch');
 list.push({action:'doCollect',reply:{na:'s',sver:'5'}});return list;
}
function prepareServer(o,coin){
 if(!o?.result||!Array.isArray(o.rounds)||o.rounds.length!==1)throw new Error('Fallen paid base round required');
 const r=renderServerRound(o.rounds[0],o.win,o.result);r.na=o.result.pendingChoice?'m':o.win>0?'c':'s';
 if(o.result.mode==='enhanced')r.purtr='1';
 state.pending=o.result.pendingChoice?{coin,id:o.id,choice:null,nextAction:'doMysteryScatter',scenario:'server-choice'}:o.win>0?{coin,id:o.id,payout:o.win,list:[{action:'doCollect',reply:{na:'s',sver:'5'}}],phase:0,nextAction:'doCollect',scenario:'server-collect'}:null;
 return r;
}
let serverBusy=false;const recentReplies=new Map();
async function gameService(body){
 if(!AURUM)return offlineGameService(body);
 const q=new URLSearchParams(requestBody(body)),key=q.has('index')&&q.has('counter')?q.toString():null;
 if(key&&recentReplies.has(key))return recentReplies.get(key);
 if(serverBusy)throw new Error('Fallen request already in progress');serverBusy=true;
 try{
  const data=await fixtures,action=q.get('action');let reply;
  const coinCheck=()=>{const coin=Number(q.get('c'));if(Number(q.get('l'))!==10||!supportedCoin(coin,data.init.sc))throw new Error('Unsupported Fallen stake');return coin;};
  if(action==='doInit'){
   if(state.pending)throw new Error('Complete current Fallen cycle first');
   const o=await AURUM.start();state.balance=o.balance;state.displayBalance=o.resume?round(o.balance-(o.resume.win||0)):o.balance;reply=copy(data.init);if(typeof window!=='undefined'&&typeof window.__AURUM_SHOW_LOW_BALANCE==='function')reply.jr=reply.jr?(String(reply.jr).split(',').includes('NOMM')?reply.jr:reply.jr+',NOMM'):'NOMM';
   if(o.resume){const coin=o.resume.result.stake/10;Object.assign(reply,prepareServer(o.resume,coin),{c:amount(coin),l:'10'});state.rounds=1;state.lastBet=o.resume.bet;}
   syncHeader(state.displayBalance,o.nonce);
  }else if(state.pending){
   const p=state.pending;if(action!==p.nextAction)throw new Error('Unexpected Fallen action; expected '+p.nextAction);
   if(action==='doMysteryScatter'){
    const ind=Number(q.get('ind'));if(!q.has('ind')||!Number.isInteger(ind)||ind<0||ind>8)throw new Error('Invalid Fallen symbol choice');
    const o=await AURUM.choose(p.id,ind);const list=serverFreeSequence(o);
    state.balance=o.balance;state.displayBalance=round(o.balance-(o.win||0));Object.assign(p,{list,phase:0,payout:o.win,choice:String(ind),nextAction:'doSpin'});
    reply={fsmul:'1',fsmax:'10',ms:String(ind+3),reel_set:String(o.rounds[0].fallen.reelSet),na:'s',fswin:'0.00',fs:'1',fsres:'0.00',ch:'ind~'+ind,sver:'5'};
    syncHeader(state.displayBalance,o.nonce);
   }else{
    const step=p.list[p.phase];if(!step||step.action!==action)throw new Error('Invalid Fallen sequence');
    if(action==='doSpin'&&(coinCheck()!==p.coin||q.has('pur')||q.has('buy')||q.has('purchase')))throw new Error('Stake/mode changed during Fallen bonus');
    if(action==='doCollect'){const o=await AURUM.collect(p.id,p.payout);state.balance=o.balance;state.displayBalance=o.balance;state.lastWin=p.payout;syncHeader(state.displayBalance,o.nonce);}
    reply=copy(step.reply);p.phase++;p.nextAction=p.list[p.phase]?.action||null;
    if(!p.nextAction)state.pending=null;
   }
   reply.c=amount(p.coin);reply.l='10';
  }else if(action==='doSpin'){
   const coin=coinCheck(),pur=q.has('pur')?q.get('pur'):null;
   if(q.has('buy')||q.has('purchase')||Number(q.get('bl')||0)!==0||pur!==null&&!['0','1'].includes(pur))throw new Error('Unsupported Fallen mode');
   const ind=pur==='0'?Number(q.get('ind')):undefined;
   if(pur==='0'&&(!q.has('ind')||!Number.isInteger(ind)||ind<0||ind>8))throw new Error('Choose enhanced symbol 0..8');
   const cost=round(coin*(pur==='1'?1000:pur==='0'?100:10));
   const hasLowUI=typeof window!=='undefined'&&typeof window.__AURUM_SHOW_LOW_BALANCE==='function';
   if(hasLowUI&&Number(state.displayBalance??state.balance)<cost){state.balance=Number(state.displayBalance??state.balance);state.displayBalance=state.balance;return lowBalanceReply(cost,q,coin);}
   let o;
   try{o=await AURUM.spin({bet:cost,buy:pur==='1'?1:0,purchaseType:pur==='1'?1:0,...(pur==='0'?{ind}:{})});}
   catch(err){if(hasLowUI&&err&&err.code==='insufficient_balance'&&Number.isFinite(Number(err.balance))){state.balance=Number(err.balance);state.displayBalance=state.balance;return lowBalanceReply(cost,q,coin,err.message);}throw err;}
   reply=prepareServer(o,coin);state.balance=o.balance;state.displayBalance=state.pending?round(o.balance-(o.win||0)):o.balance;state.lastBet=cost;state.lastWin=0;state.rounds++;
   syncHeader(state.displayBalance,o.nonce);
   if(pur==='0')state.superSpins++;else if(pur==='1')state.purchases++;else state.normalSpins++;
   reply.c=amount(coin);reply.l='10';
  }else throw new Error('Unsupported Fallen action');
  setCommon(reply,q);record('server:'+action);
  const response={type:'text/plain; charset=utf-8',body:encodeResponse(reply)};
  if(key){recentReplies.set(key,response);if(recentReplies.size>100)recentReplies.delete(recentReplies.keys().next().value);}
  return response;
 }catch(error){showFailure(error);throw error}finally{serverBusy=false;}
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
  if(/\/reloadBalance\.do$/i.test(path)){const shown=AURUM&&state.displayBalance!=null?state.displayBalance:state.balance;const b=amount(shown);return {type:'text/plain; charset=utf-8',body:'stime='+Date.now()+'&balance='+b+'&balance_cash='+b+'&balance_bonus=0.00&currency=USD'};}
  if(/\/(stats\.do|stats|regulation|clientLog\.do|reloadBalance\.do|closeGame\.do|jackpot\/reload\.do)/i.test(path))return {type:'application/json; charset=utf-8',body:'{"error":0,"description":"OK"}'};
  return {type:'text/plain; charset=utf-8',body:''};
 }
 const external=u=>u&&/^https?:$/.test(u.protocol)&&u.origin!==location.origin;
 const intercepted=u=>u&&(/\/gameService$/i.test(u.pathname)||/\/saveSettings\.do$/i.test(u.pathname)||/\/announcements\/unread\/?$/i.test(u.pathname)||/\/promo\/frb\/available\/?$/i.test(u.pathname)||/\/offline\/(stats|regulation)$/i.test(u.pathname)||/\/(clientLog|reloadBalance|stats|closeGame)\.do$/i.test(u.pathname)||/\/jackpot\/reload\.do$/i.test(u.pathname));
 const proto=XMLHttpRequest.prototype,nativeOpen=proto.open,nativeSend=proto.send,nativeAbort=proto.abort,nativeHeader=proto.getResponseHeader,nativeHeaders=proto.getAllResponseHeaders;
 const props=['readyState','status','statusText','response','responseText','responseURL'];
 proto.open=function(method,url,...rest){
  if(this.__fallenOffline)for(const k of props){try{delete this[k]}catch(_){}}
  this.__fallenOffline=null;let u;try{u=new URL(String(url),location.href)}catch(_){}
  if(external(u)||intercepted(u)){
   const blocked=external(u);if(blocked)state.blocked.push(u.origin+u.pathname);
   this.__fallenOffline={method:String(method),path:blocked?'/offline/blocked':u.pathname,cancelled:false,ready:false,type:''};
   return nativeOpen.call(this,method,'/offline/no-network',...rest);
  }
  return nativeOpen.call(this,method,url,...rest);
 };
 proto.getResponseHeader=function(name){const m=this.__fallenOffline;if(!m)return nativeHeader.call(this,name);return m.ready&&String(name).toLowerCase()==='content-type'?m.type:null};
 proto.getAllResponseHeaders=function(){const m=this.__fallenOffline;if(!m)return nativeHeaders.call(this);return m.ready?'content-type: '+m.type+'\r\n':''};
 proto.abort=function(){if(this.__fallenOffline){this.__fallenOffline.cancelled=true;return}return nativeAbort.call(this)};
 proto.send=function(body){
  const m=this.__fallenOffline;if(!m)return nativeSend.apply(this,arguments);const xhr=this;
  Promise.resolve().then(()=>handle(m.method,m.path,body)).then(result=>{
   if(m.cancelled||xhr.__fallenOffline!==m)return;const text=result.body,bytes=new TextEncoder().encode(text),raw=bytes.buffer;
   const response=xhr.responseType==='arraybuffer'?raw:xhr.responseType==='json'?JSON.parse(text||'null'):text;
   for(const [name,value] of Object.entries({readyState:4,status:200,statusText:'OK',response,responseText:text,responseURL:location.origin+m.path}))Object.defineProperty(xhr,name,{configurable:true,enumerable:true,get:()=>value});
   m.type=result.type;m.ready=true;xhr.dispatchEvent(new Event('readystatechange'));xhr.dispatchEvent(new ProgressEvent('load',{lengthComputable:true,loaded:bytes.length,total:bytes.length}));xhr.dispatchEvent(new ProgressEvent('loadend',{lengthComputable:true,loaded:bytes.length,total:bytes.length}));
  }).catch(error=>{if(m.cancelled)return;state.failures.push(String(error?.message||error));console.error('[Book of the Fallen offline test]',error);xhr.dispatchEvent(new ProgressEvent('error'));xhr.dispatchEvent(new ProgressEvent('loadend'))});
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
 window.__fallenVisualLab=Object.freeze({getState:()=>({balance:state.balance,spins:state.normalSpins,superSpins:state.superSpins,purchases:state.purchases,rounds:state.rounds,replies:state.replies,lastBet:state.lastBet,lastWin:state.lastWin,pending:state.pending?{scenario:state.pending.scenario,phase:state.pending.phase,nextAction:state.pending.nextAction,choice:state.pending.choice}:null,events:state.events.slice(),failures:state.failures.slice(),blocked:state.blocked.slice()}),note:'Synced: native server rounds and deferred symbol choice; fixed estimated probabilities, not provider RNG. Without site credentials: recorded visual examples only.'});
})();
