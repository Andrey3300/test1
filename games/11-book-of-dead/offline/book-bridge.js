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
/* Book of Dead: original renderer with synthetic local sessions and fixed,
 * de-identified practice-mode examples. No provider RNG, no real money. */
(() => {
 'use strict';
 const nf=window.fetch.bind(window),load=path=>nf(path).then(r=>{if(!r.ok)throw Error('Missing local resource: '+path);return r.json()});
 const assets={pre:load('/offline/prelaunch.json'),config:load('/offline/configuration.json'),game:load('/offline/game.json'),samples:load('/offline/samples.json')};
 let kOverride=null;
 const state={balance:2500000,spins:0,pending:null,winCoins:0,winCents:0,lastBet:0,lastWin:0,events:[],failures:[],blocked:[],replies:0};
 const clone=x=>JSON.parse(JSON.stringify(x));
 function localize(x){let s=JSON.stringify(x).replaceAll('__LOCAL_ORIGIN__',location.origin).replaceAll('__LOCAL_CDN__',location.origin+'/cdn/qacdn.playngonetwork.com');return JSON.parse(s)}
 const bytes=body=>typeof body==='string'?body:body==null?'':body instanceof URLSearchParams?body.toString():body instanceof ArrayBuffer||ArrayBuffer.isView(body)?new TextDecoder().decode(body):String(body);
 function packet(lines){return 'd='+lines.join('\r\n')+'\r\n\r\n'}
 // Captured reel images are unchanged. Winning-line amounts are scaled for the
 // chosen coin count, and wins on disabled lines are removed. This is a local
 // deterministic approximation, not the provider's mathematical model.
 function transformSpin(line,coin,lines,denom){
  let t=line.split(/\s+/);if(t[0]!=='1'||t.length<31)throw Error('Bad spin fixture');
  let n=Number(t[20]);if(!Number.isInteger(n)||n<0||t.length!==31+5*n)throw Error('Unexpected winning-line structure');
  const selected=[];let total=0;
  for(let i=0;i<n;i++){
   let w=t.slice(21+5*i,26+5*i);if(Number(w[0])>=lines)continue;
   let val=Math.round(Number(w[4])*coin/5*(kOverride!=null?kOverride:(AURUM?AURUM.k():1)));w[4]=String(val);total+=val;selected.push(...w);
  }
  let tail=t.slice(21+5*n),prefix=t.slice(0,21);prefix[1]=String(coin);prefix[2]=String(lines);prefix[3]=String(denom);prefix[20]=String(selected.length/5);
  return {line:[...prefix,...selected,...tail].join(' '),coins:total};
 }
 function spinReply(sample,coin,lines,denom){
  let raw=sample.replace(/^d=/,'').split(/\r?\n/).filter(Boolean),win=transformSpin(raw[0],coin,lines,denom);
  let rest=[win.line,`3 1 ${win.coins} ${win.coins*denom} 0 1`];
  if(win.coins){state.pending={kind:'win',coin,lines,denom,gambles:0};state.winCoins=win.coins;state.winCents=win.coins*denom}
  else rest.push('6 0',`52 ${state.balance} 0 0`);
  return packet(rest);
 }
 function triggerReply(sample,coin,lines,denom){
  let raw=sample.replace(/^d=/,'').split(/\r?\n/).filter(Boolean),first=transformSpin(raw[0],coin,lines,denom);if(first.coins!==0)throw Error('Unexpected trigger line win');
  raw[0]=first.line;let award=Math.round(2*coin*lines*(AURUM?AURUM.k():1));
  raw=raw.map(line=>line.startsWith('2 2 0 ')?`2 2 0 ${award}`:line);
  state.pending={kind:'bonus',coin,lines,denom,gambles:0,ready:false};state.winCoins=award;state.winCents=award*denom;
  return packet(raw);
 }
 function bonusReply(sample,coin,lines,denom){
  let raw=sample.replace(/^d=/,'').split(/\r?\n/).filter(Boolean),cumulative=Math.round(2*coin*lines*(AURUM?AURUM.k():1)),spinWin=null,frames=0;
  raw=raw.map(line=>{
   if(line.startsWith('1 ')){if(spinWin!==null)throw Error('Missing bonus subtotal');let r=transformSpin(line,coin,lines,denom);spinWin=r.coins;frames++;return r.line}
   if(line.startsWith('2 2 0 ')){
    if(spinWin===null)throw Error('Unexpected expanded-symbol win');let t=line.split(/\s+/),value=Math.round(Number(t[3])*coin*lines/50*(AURUM?AURUM.k():1));spinWin+=value;t[3]=String(value);return t.join(' ');
   }
   if(line.startsWith('3 ')){
    if(spinWin!==null){cumulative+=spinWin;spinWin=null}
    let t=line.split(/\s+/);t[2]=String(cumulative);t[3]=String(cumulative*denom);return t.join(' ');
   }
   return line;
  });
  if(frames!==10||spinWin!==null)throw Error('Incomplete bonus sample');
  state.winCoins=cumulative;state.winCents=cumulative*denom;state.pending.ready=true;return packet(raw);
 }
 async function service(raw){
  let args=bytes(raw).split(/\r?\n/),command=(args[2]||'').trim(),tokens=command.split(/\s+/),op=tokens[0],data=await assets.samples;
  state.replies++;
  if(op==='103')return packet(['103 "offline-test"']);
  if(op==='101')return packet(['103 "offline-test!1"','101 1 "DEMO" "" "" "offline-player" "offline"',`127 "${new Date().toISOString().replace(/\.\d+Z$/,'Z')}"`]);
  if(op==='104'){state.balance=(AURUM?await AURUM.start():null)??2500000;state.spins=0;state.pending=null;state.winCoins=state.winCents=state.lastBet=state.lastWin=0;state.events.push('init');return data.init.replace(/^52 \d+ 0 0$/m,'52 '+state.balance+' 0 0')}
  if(op==='0'||op==='')return packet([]);
  if(op==='1'){
   if(state.pending)throw Error('Spin before collect');
   const coin=Number(tokens[1]),lines=Number(tokens[2]),denom=Number(tokens[3]);
   if(!Number.isInteger(coin)||coin<1||coin>5||!Number.isInteger(lines)||lines<1||lines>10||![1,2,3,4,5,7,10,20,30,40,50,70,100,150,200].includes(denom))throw Error('Unsupported local stake: '+command);
   let bet=coin*lines*denom;if(state.balance<bet){state.balance=(AURUM?await AURUM.topup(2500000):null)??2500000;state.events.push('low-balance-reset')}
   state.balance-=bet;if(AURUM){const _b=await AURUM.spin(bet);if(_b!=null)state.balance=_b;}state.lastBet=bet;state.lastWin=0;let count=++state.spins;
   // Фаза C: триггер бонуса и выигрыш диктует сервер; kOverride подбирается так, что winCents == серверному выигрышу.
   const o=AURUM?AURUM.outcome():null;
   kOverride=null;
   if(o?!!o.fs:Math.random()<1/150){state.events.push(`spin:${count}:bonus`);return triggerReply(data.bonusTrigger,coin,lines,denom)}
   if(o){
    if(o.win>0){
     const cand=[0,1,2,3].concat(lines>=2?[4]:[]).concat(lines>=3?[5]:[]).filter(w=>data.wins[w]);
     let best=-1,bd=Infinity,bestCoins=0;
     kOverride=1;
     for(const w of cand){try{const t=transformSpin(data.wins[w].replace(/^d=/,'').split(/\r?\n/).filter(Boolean)[0],coin,lines,denom);if(!(t.coins>0))continue;const d=Math.abs(Math.log(o.win/(t.coins*denom)));if(d<bd){bd=d;best=w;bestCoins=t.coins;}}catch(_){}}
     if(best>=0){kOverride=o.win/(bestCoins*denom);state.events.push(`spin:${count}:srv-win${best}`);return spinReply(data.wins[best],coin,lines,denom)}
     kOverride=null;
    }
    state.events.push(`spin:${count}:loss`);return spinReply(data.losses[Math.floor(Math.random()*data.losses.length)],coin,lines,denom);
   }
   let slot=(r=>r<.14?2:r<.26?5:r<.36?7:r<.46?0:-1)(Math.random()),which=slot===2?(lines>=2?4:0):slot===5?(lines>=3?5:1):slot===7?2:slot===0?3:-1;
   let sample=which<0?data.losses[Math.floor(Math.random()*data.losses.length)]:data.wins[which];
   state.events.push(`spin:${count}:${which<0?'loss':'win'+which}`);return spinReply(sample,coin,lines,denom);
  }
  if(op==='2'&&tokens[1]==='6'){
   let p=state.pending;if(!p||p.kind!=='bonus'||p.ready)throw Error('Bonus request outside its trigger');
   let result=bonusReply(data.bonusAll,p.coin,p.lines,p.denom);state.events.push(`bonus-ready:${state.spins}:${state.winCoins}`);return result;
  }
  if(op==='7'){
   let p=state.pending,step=Number(tokens[1]);if(!p||p.kind!=='bonus'||!p.ready||!Number.isInteger(step)||step<0||step>10)throw Error('Unexpected bonus progress');
   state.events.push('bonus-frame:'+step);return packet([`83 ${step}`]);
  }
  if(op==='4'&&tokens[1]==='0'){
   if(!state.pending||state.pending.kind==='bonus'&&!state.pending.ready)throw Error('Collect without a completed win');
   state.balance+=state.winCents;state.lastWin=state.winCents;if(AURUM){const _s=await AURUM.settle(state.winCents);if(_s!=null)state.balance=_s;}let ans=packet([`5 ${state.winCoins}`,`6 ${state.winCents}`,`52 ${state.balance} 0 0`]);state.events.push('collect:'+state.winCoins);state.pending=null;state.winCoins=state.winCents=0;return ans;
  }
  if(op==='4'&&['1','3','4','5','6','7'].includes(tokens[1])){
   if(!state.pending||state.pending.kind==='bonus'&&!state.pending.ready)throw Error('Gamble without a completed win');
   // A deliberately fixed diamond card (captured card index 25): red doubles,
   // diamond quadruples, all other selections lose. No random odds are implied.
   let choice=Number(tokens[1]),mult=choice===1?2:choice===5?4:0;state.pending.gambles++;
   if(mult){state.winCoins*=mult;state.winCents=state.winCoins*state.pending.denom;state.events.push(`gamble:${choice}:win:${state.winCoins}`);return packet([`4 ${choice} ${mult} ${state.winCoins} 25 ${state.pending.gambles>=5?1:0}`])}
   state.events.push(`gamble:${choice}:loss`);state.pending=null;state.winCoins=state.winCents=0;state.lastWin=0;return packet([`4 ${choice} 0 0 25 0`,'6 0',`52 ${state.balance} 0 0`]);
  }
  // Неизвестная команда: раньше — throw (ошибка XHR → «проверьте интернет»/чёрный экран).
  // Теперь — пустой валидный ответ + лог: клиент жив, команда видна в консоли.
  state.events.push('unsupported-packet:'+command);
  console.warn('[Book offline test] Unsupported offline packet: '+command);
  return packet([]);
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
  }).catch(e=>{if(m.cancelled)return;state.failures.push(String(e?.message||e));console.error('[Book offline test]',e);xhr.dispatchEvent(new ProgressEvent('error'));xhr.dispatchEvent(new ProgressEvent('loadend'))})};
 window.fetch=function(input,options={}){let u;try{u=new URL(typeof input==='string'?input:input.url,location.href)}catch(_){}
  if(external(u)){state.blocked.push(u.origin+u.pathname);return Promise.resolve(new Response(null,{status:204}))}
  if(interested(u))return handle(options.method||'GET',u.pathname,options.body).then(r=>new Response(r.body,{status:200,headers:{'Content-Type':r.type}}));return nf(input,options)};
 function blockSrc(proto,fallback){let d=Object.getOwnPropertyDescriptor(proto,'src');if(!d?.get||!d?.set)return;Object.defineProperty(proto,'src',{...d,set(value){try{let u=new URL(String(value),location.href);if(external(u)){state.blocked.push(u.origin+u.pathname);value=fallback}}catch(_){}d.set.call(this,value)}})}
 blockSrc(HTMLScriptElement.prototype,'/offline/noop.js');blockSrc(HTMLIFrameElement.prototype,'/offline/blank.html');blockSrc(HTMLImageElement.prototype,'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==');
 try{navigator.sendBeacon=()=>true}catch(_){}
 window.__bookVisualLab=Object.freeze({getState:()=>clone(state),note:'Fixed local visual examples; no real money or provider mathematics.'});
})();
