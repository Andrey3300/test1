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
/* Cash Eruption local visual test. Fixed recorded examples and fictional credits;
   NOT IGT's server, random generator, full math, payout probabilities or RTP. */
(() => {
 'use strict';
 const START_CENTS=1000000, BASE_BET=6, LINES=20;
 const nativeFetch=window.fetch.bind(window);
 const fixtures=nativeFetch('/offline/mock-data.json').then(r=>{
  if(!r.ok)throw new Error('Local examples missing');return r.json();
 });
 const copy=x=>JSON.parse(JSON.stringify(x));
 const state={};
 function reset(){Object.assign(state,{balanceCents:START_CENTS,spins:0,wins:0,losses:0,autoFeatures:0,cashFeatures:0,freeFeatures:0,replies:0,feature:null,nextMode:null,lastBetCents:0,lastWinCents:0,lastId:'LOCAL-0',events:[],failures:[],blocked:[]})}
 reset();
 const credits=cents=>(cents/100).toFixed(2);
 function note(s){state.events.push(s);if(state.events.length>1000)state.events.shift();try{window.dispatchEvent(new Event('eruption-local-state'))}catch(_){}}
 function bodyText(b){
  if(typeof b==='string')return b;if(b instanceof URLSearchParams)return b.toString();
  if(b instanceof ArrayBuffer||ArrayBuffer.isView(b))return new TextDecoder().decode(b);
  if(b==null)return '';throw Error('Unsupported local request body');
 }
 function validBet(req,data){
  const p=req.PatternSliderInput||{},bet=Number(p.BetPerPattern),lines=Number(p.PatternsBet);
  if(!Number.isInteger(bet)||!data.bets.includes(bet)||lines!==LINES)throw Error('Unsupported local stake or number of lines.');
  return bet;
 }
 const scaled=(v,bet)=>{
  if(v===''||v==null)return v;
  let x=Number(v);if(!Number.isSafeInteger(x))throw Error('Invalid amount in an offline example');
  let n=x*bet;if(n%BASE_BET!==0)throw Error('Non-integral local scaled amount');
  return String(Math.round(n/BASE_BET*(AURUM?AURUM.k():1)));
 };
 function allPrizes(p){return p==null?[]:Array.isArray(p)?p:[p]}
 function adaptBet(g,bet){
  const o=g.OutcomeDetail;
  for(const k of ['Settled','Pending','Payout'])if(k in o)o[k]=scaled(o[k],bet);
  if(g.PatternSliderInput)g.PatternSliderInput.BetPerPattern=String(bet);
  for(const group of g.PrizeOutcome||[]){
   for(const k of ['@pay','@totalPay'])if(k in group)group[k]=scaled(group[k],bet);
   for(const prize of allPrizes(group.Prize)){
    const mult=Number(prize['@betMultiplier']||1);
    if('@totalPay' in prize)prize['@totalPay']=scaled(prize['@totalPay'],bet);
    // Pattern prize @pay is the unscaled line multiplier. Aggregate @pay is a credit amount.
    if('@pay' in prize && mult===1)prize['@pay']=scaled(prize['@pay'],bet);
    if(mult===BASE_BET)prize['@betMultiplier']=String(bet);
    else if(mult===BASE_BET*LINES)prize['@betMultiplier']=String(bet*LINES);
    if(typeof prize['@payName']==='string')prize['@payName']=prize['@payName'].replace(/\bBET 6\b/g,'BET '+bet);
   }
  }
  function changeWagers(x){
   if(Array.isArray(x)){for(const y of x)changeWagers(y);return}
   if(!x||typeof x!=='object')return;
   for(const [k,v] of Object.entries(x)){
    if(['@amount','@payout','@pending','@settled'].includes(k))x[k]=scaled(v,bet);
    else changeWagers(v);
   }
  }
  changeWagers(g.WagerOutcome||[]);
  // In the recorded bonus, some reel cells contain already-denominated fireball
  // values, while the similarly named *BG and *1 populations hold unscaled
  // pattern multipliers. Scale only the former, never symbols or reel indices.
  const cashValueList=v=>typeof v==='string'?v.split(',').map(s=>/^\d+$/.test(s)?scaled(s,bet):s).join(','):v;
  function scaleCellText(x){
   if(Array.isArray(x)){for(const y of x)scaleCellText(y);return}
   if(!x||typeof x!=='object')return;
   for(const [k,v] of Object.entries(x)){if(k==='#text')x[k]=cashValueList(v);else if(v&&typeof v==='object')scaleCellText(v)}
  }
  for(const p of g.PopulationOutcome||[]){
   const name=p['@name']||'';
   if(/^(?:BaseGame|FreeSpin)\.AdditionalReels2$/.test(name)||/^(?:FreeSpin)?CashEruption\.Reels$/.test(name)||/^(?:FreeSpin)?CashEruptionLoop\.(?:PositionsNew|FireBallValues)$/.test(name))scaleCellText(p.Entry);
  }
  for(const s of g.SymbolListOutcome||[]){
   if(!/^(?:FreeSpin)?CashEruption\.Reels\.FireballList$/.test(s['@name']||''))continue;
   for(const x of allPrizes(s.Symbol))if(x&&typeof x['@transforms']==='string')x['@transforms']=cashValueList(x['@transforms']);
  }
  // These maps are indexed by the line stake; values are reels/schemas/pay multipliers,
  // not money, and must remain unchanged. Prefer the recorded key if bet equals 1.
  for(const m of g.KeyValuePairOutcome||[]){
   if(!/BetReelSets|SchemaSet/.test(m['@name']||''))continue;
   let a=allPrizes(m.Mapping);if(!a.some(x=>x&&x['@key']==='6'))continue;
   if(Array.isArray(m.Mapping)&&bet===1)m.Mapping=m.Mapping.filter(x=>x['@key']!=='1');
   for(const x of allPrizes(m.Mapping))if(x&&x['@key']==='6')x['@key']=String(bet);
  }
  for(const t of g.TriggerOutcome||[]){
   for(const a of allPrizes(t.Trigger))if(a&&typeof a['@name']==='string')
    a['@name']=a['@name'].replace(/Bet6(?!\d)/g,'Bet'+bet).replace(/\bBET 6\b/g,'BET '+bet);
  }
 }
 function setBalance(g){
  const value=credits(state.balanceCents);g.OutcomeDetail.Balance=value;
  if(g.Balances){g.Balances['@totalBalance']=value;const b=g.Balances.Balance;if(Array.isArray(b)){for(const x of b)if(x['@name']==='FREE')x['#text']=value}else if(b){b['@name']='FREE';b['#text']=value}}
 }
 function beginFeature(kind,data,bet){
  let seq;
  if(kind==='cash'){seq=data.cash[state.cashFeatures++%data.cash.length]}
  else if(kind==='free'){seq=data.free[state.freeFeatures++%data.free.length]}
  else throw Error('Unknown local bonus');
  state.feature={kind,seq,step:0,bet};return state.feature;
 }
 let srvPayout=null;
 async function play(parsed,data){
  let req=parsed;
  if(typeof parsed.gamePayload==='string'){const payload=JSON.parse(parsed.gamePayload);req=payload.GameLogicRequest}
  else if(parsed.gamePayload&&typeof parsed.gamePayload==='object')req=parsed.gamePayload.GameLogicRequest;
  if(!req||req.ActionInput?.Action!=='play')throw Error('Unsupported local action');
  const bet=validBet(req,data),previous=String(req.TransactionId||'');
  if(previous!==state.lastId)throw Error('Out-of-sequence local transaction');
  let reply,kind;
  if(state.feature){
   const f=state.feature;if(bet!==f.bet)throw Error('Stake cannot change during the local bonus');
   reply=copy(f.seq[f.step++]);kind=f.kind;
   if(!reply)throw Error('Local bonus sequence exhausted');
  }else{
   const wager=bet*LINES;if(state.balanceCents<wager){const _t=AURUM?await AURUM.topup(START_CENTS):null;if(_t!=null)state.balanceCents=_t;else throw Error('Insufficient fictional credits')}
   state.balanceCents-=wager;state.lastBetCents=wager;state.lastWinCents=0;
   if(AURUM){const _b=await AURUM.spin(wager);if(_b!=null)state.balanceCents=_b;}
   const n=++state.spins;let requested=state.nextMode;state.nextMode=null;
   // Фаза C: сцену диктует серверный исход; итоговый Payout форсится равным серверному выигрышу.
   const so=AURUM?AURUM.outcome():null;
   srvPayout=so?Math.max(0,Math.round(so.win)):null;
   if(!requested&&so){if(so.fs)requested=state.autoFeatures++%2===0?'cash':'free';}
   else if(!requested&&n%20===0){requested=state.autoFeatures++%2===0?'cash':'free'}
   if(requested){const f=beginFeature(requested,data,bet);reply=copy(f.seq[f.step++]);kind=requested}
   else if(so?(so.win>0):[2,5,7,0].includes(n%10)){reply=copy(data.wins[state.wins++%data.wins.length]);kind='win'}
   else{reply=copy(data.losses[state.losses++%data.losses.length]);kind='loss'}
  }
  const g=reply.RGSResponse.GameLogicResponse;adaptBet(g,bet);
  const o=g.OutcomeDetail;
  if(o.NextStage==='BaseGame'){
   let payout=Number(o.Payout);if(srvPayout!=null&&kind!=='loss')payout=srvPayout;
   if(!Number.isSafeInteger(payout)||payout<0)throw Error('Invalid offline payout');
   state.balanceCents+=payout;state.lastWinCents=payout;srvPayout=null;
   if(AURUM&&payout>0){const _s=await AURUM.settle(payout);if(_s!=null)state.balanceCents=_s;}
   if(state.feature){if(state.feature.step!==state.feature.seq.length)throw Error('Local bonus ended too early');state.feature=null}
  }else if(!state.feature)throw Error('Unexpected local stage');
  g.TransactionId=previous;state.lastId='LOCAL-'+(++state.replies);o.TransactionId=state.lastId;
  setBalance(g);note('play:'+state.spins+':'+kind+':'+o.Stage+'>'+o.NextStage+':'+o.Payout);
  return reply;
 }
 async function handle(method,path,body){
  const data=await fixtures,ep=path.split(';')[0].replace(/\/$/,'');
  if(String(method).toUpperCase()!=='POST')throw Error('Unsupported local service method');
  if(ep==='/skb/authenticate')return copy(data.auth);
  if(ep==='/skb/currency')return copy(data.currency);
  if(ep==='/skb/initstate'){
   reset();if(AURUM){const _b=await AURUM.start();if(_b!=null)state.balanceCents=_b;}const init=copy(data.init),g=init.RGSResponse.GameLogicResponse;g.OutcomeDetail.TransactionId=state.lastId;setBalance(g);note('init');return init;
  }
  if(ep==='/skb/paytable')return copy(data.paytable);
  if(ep==='/skb/play')return await play(JSON.parse(bodyText(body)),data);
  if(['/skb/close','/skb/keepalive','/skb/heartbeat'].includes(ep))return {RGSResponse:{Status:'Success'}};
  throw Error('Unsupported local service: '+ep);
 }
 const external=u=>u&&/^https?:$/.test(u.protocol)&&u.origin!==location.origin;
 const intercepted=u=>u&&/^\/skb\/(authenticate|currency|initstate|paytable|play|close|keepalive|heartbeat)(?:;[^/]*)?\/?$/.test(u.pathname);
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
  }).catch(error=>{if(m.cancelled)return;state.failures.push(String(error?.message||error));console.error('[Cash Eruption local test]',error);xhr.dispatchEvent(new ProgressEvent('error'));xhr.dispatchEvent(new ProgressEvent('loadend'))});
 };
 window.fetch=function(input,options={}){
  let u;try{u=new URL(typeof input==='string'?input:input.url,location.href)}catch(_){}
  if(external(u)){state.blocked.push(u.origin+u.pathname);return Promise.resolve(new Response(null,{status:204}))}
  if(intercepted(u))return handle(options.method||'GET',u.pathname,options.body).then(r=>new Response(JSON.stringify(r),{status:200,headers:{'Content-Type':'application/json; charset=utf-8'}}));
  return nativeFetch(input,options);
 };
 function localize(proto,fallback){let d=Object.getOwnPropertyDescriptor(proto,'src');if(!d?.get||!d?.set)return;Object.defineProperty(proto,'src',{...d,set(value){try{let u=new URL(String(value),location.href);if(external(u)){state.blocked.push(u.origin+u.pathname);value=fallback}}catch(_){}d.set.call(this,value)}})}
 localize(HTMLScriptElement.prototype,'/offline/noop.js');localize(HTMLIFrameElement.prototype,'/offline/blank.html');localize(HTMLImageElement.prototype,'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==');
 try{navigator.sendBeacon=()=>true}catch(_){}
 function info(){return {balance:credits(state.balanceCents),balanceCents:state.balanceCents,spins:state.spins,wins:state.wins,losses:state.losses,autoFeatures:state.autoFeatures,cashFeatures:state.cashFeatures,freeFeatures:state.freeFeatures,replies:state.replies,lastBet:credits(state.lastBetCents),lastWin:credits(state.lastWinCents),lastId:state.lastId,nextMode:state.nextMode,feature:state.feature?{kind:state.feature.kind,step:state.feature.step,total:state.feature.seq.length,bet:state.feature.bet}:null,events:state.events.slice(),failures:state.failures.slice(),blocked:state.blocked.slice()}}
 function select(mode){if(![null,'cash','free'].includes(mode))throw Error('Unknown local example');state.nextMode=mode;note('select:'+(mode||'auto'));return info()}
 window.__eruptionVisualLab=Object.freeze({getState:info,select,request:(body)=>fixtures.then(d=>play(body,d)),note:'Offline, fixed examples in fictional credits; not provider server, RNG or RTP.'});
})();
