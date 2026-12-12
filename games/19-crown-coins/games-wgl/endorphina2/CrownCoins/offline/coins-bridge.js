/* Crown Coins / Endorphina. Server-backed base-replay + generated Treasury model, not provider RNG.
   Original frontend/animations. No local outcome sampling, payout fitting, topup or gamble. */
(()=>{'use strict';
 const F=window.COINS_FIXTURES;if(!F)throw Error('Missing native help/examples');
 const clone=x=>JSON.parse(JSON.stringify(x)),q=new URLSearchParams(location.search),cfg=window.__AURUM_GAME_CONFIG||{},token=q.get('__token')||cfg.token,site=q.get('__site')||cfg.site||location.origin,gameId='19-crown-coins',send=window.fetch.bind(window);
 let balanceCents=0,displayCents=0,currentGame=clone(F.initial),cycle=null,cursor=0,ready=false,failed=false,spins=0,bootP=null,queue=Promise.resolve();const cache=new Map();
 function failure(e){if(failed)return;failed=true;const el=document.createElement('div');el.id='coins-server-error';el.setAttribute('role','alert');el.style.cssText='position:fixed;z-index:2147483647;inset:15%;padding:24px;background:#201018;color:#fff;font:18px sans-serif;';const text=document.createElement('p');text.textContent='Crown Coins could not complete the server request. No substitute outcome or token refill was used. Reload to restore any saved pending round.';const b=document.createElement('button');b.textContent='Reload saved round';b.onclick=()=>location.reload();el.append(text,b);document.body.append(el);console.error('Crown Coins server transport failed');}
 async function call(path,body){let last;for(let attempt=0;attempt<2;attempt++){try{const r=await send(site+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},...(body?{body:JSON.stringify(body)}:{})});if(!r.ok){const e=Object.assign(Error('Server request rejected'),{status:r.status});if(r.status<500&&r.status!==429)throw e;last=e;}else return await r.json();}catch(e){if(e.status&&e.status<500&&e.status!==429)throw e;last=e;}if(!attempt)await new Promise(r=>setTimeout(r,400));}throw last||Error('No server response');}
 function syncHeader(tokens,nonce){
  try{
   if(typeof window!=='undefined'&&typeof window.__AURUM_SYNC_HEADER==='function')window.__AURUM_SYNC_HEADER(tokens,nonce);
   else if(typeof window!=='undefined'&&window.parent&&window.parent!==window)window.parent.postMessage({type:'sim-balance',tokens:Number(tokens),nonce},location.origin);
  }catch(_){}
 }
 function makeBalance(){return{'@type':'Balance',balance:(displayCents/100).toFixed(4),realBalance:null,bonusBalance:null,currency:'USD',spins:null,creditOptions:null,bonusWin:null};}
 function bind(o,resume=false){balanceCents=Math.round(o.balance*100);cycle=o;cursor=0;displayCents=balanceCents-Math.round(o.win*100);if(resume){currentGame=clone(F.initial);currentGame.betting_param=clone(o.result.nativeReplies[0].payload.data.betting_param);currentGame.status='FINISHED';}}
 async function boot(){if(!bootP)bootP=(async()=>{if(!token)throw Error('Open Crown Coins from the signed-in catalog');const o=await call('/api/sync/start?game='+gameId);balanceCents=Math.round(o.balance*100);displayCents=balanceCents;if(o.resume)bind(o.resume,true);else if(o.lastGame)currentGame=clone(o.lastGame);syncHeader(displayCents/100,o.nonce);ready=true;})();return bootP;}
 function updateGame(p){if(p?.['@type']==='GameResponse')currentGame=clone(p.data);else if(p?.features)currentGame=clone(p);else if(p?.historyItem)currentGame=clone(p.historyItem);else if(p?.feature_id){const i=currentGame.features.findIndex(f=>f.id===p.id);if(i>=0)currentGame.features[i]=clone(p);}}
 async function consume(method,payload){if(!cycle)throw Error('No saved native cycle');const frames=cycle.result.nativeReplies,r=frames[cursor];if(!r||r.method!==method)throw Error('Unexpected native step');
  if(method==='START_FEATURE'&&(!Array.isArray(payload)||payload[0]!=='logic.api.gamelogic.FeatureID'||payload[1]!=='RABBITS_WIN'))throw Error('Unsupported feature');
  if(method==='STEP_FEATURE'&&payload?.['@type']!=='logic.api.gamelogic.rabbits.Rabbits_Action')throw Error('Unsupported bonus action');
  if(cursor>0)await call('/api/sync/coins/step',{id:cycle.id,step:cursor});
  const p=clone(r.payload);updateGame(p);cursor++;
  if(cursor===1)syncHeader(displayCents/100,cycle.nonce);
  if(cursor===frames.length){const fin=await call('/api/sync/coins/finish',{id:cycle.id});displayCents=balanceCents;syncHeader(displayCents/100,fin?.nonce);cycle=null;cursor=0;}
  if(p?.['@type']==='GameResponse')p.balance=makeBalance();return p;
 }
 async function api(method,payload){if(failed)throw Error('Transport failed');switch(method){
  case'GET_PAYTABLE_INFO':{const p=clone(F.paytable);p.gambleLimit=0;p.no_gamble_after_bonus=true;p.buyIns=null;return p;}
  case'GET_DYNAMIC_HELP_INFO':{const h=clone(F.help),b=Number(payload?.bet_per_line||1);if(!F.paytable.bets_set.includes(b))throw Error('Invalid help stake');for(const item of h.items)for(const w of item.wins)w.win*=b;return h;}
  case'GET_BALANCE':return makeBalance();
  case'GET_LAST_GAME':return clone(currentGame);
  case'START_GAME':{if(cycle){if(cursor!==0||payload?.bet_per_line!==cycle.stake.betPerLine||Number(payload?.denom)!==cycle.stake.denomination||payload?.num_of_lines!==5||Number(payload.extra_bet||0)!==0||payload.bonusId||payload.buyInId)throw Error('Restore the saved native stake first');return consume(method,payload);}const b=payload?.bet_per_line,d=Number(payload?.denom);if(!F.paytable.bets_set.includes(b)||!F.paytable.denoms_set.some(x=>Number(x)===d)||payload.num_of_lines!==5||Number(payload.extra_bet||0)!==0||payload.bonusId||payload.buyInId)throw Error('Invalid native stake');const requestId=crypto.randomUUID().replaceAll('-','');const o=await call('/api/sync/spin',{game:gameId,bet:Math.round(b*d*500)/100,betPerLine:b,denomination:d,lines:5,requestId});bind(o);spins++;return consume(method,payload);}
  case'START_FEATURE':case'STEP_FEATURE':case'END_FEATURE':case'END_GAME':return consume(method,payload);
  default:throw Error('Unsupported native request');
 }}
  const launch={settings:{},game:'endorphina2_CrownCoins',session:'offline',replaySize:0,sign:'offline',serverId:0,replayLink:'',historyUrl:'',endpoint:'ws://'+location.host+'/offline/endpoint',gameName:'Crown Coins',currencyInfo:{code:'USD',name:'USD',denom:1,alias:'USD',useRate:true,prefix:'$',suffix:'',decimalSeparator:'.',groupSeparator:',',decimalPlaces:2,groupSize:3,fractionGroupSeparator:'',fractionGroupSize:0,seamlessAliases:{}},currency:'USD',nodeId:'offline',player:0};
  const realOpen=XMLHttpRequest.prototype.open,realSend=XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open=function(method,url,...rest){const target=new URL(String(url),location.href);this.__coinsOffline=(target.origin===location.origin&&['/offline/launch','/offline/endpoint','/offline/settings'].includes(target.pathname))?{method:String(method).toUpperCase(),path:target.pathname}:null;return realOpen.call(this,method,url,...rest);};
  XMLHttpRequest.prototype.send=function(body){if(!this.__coinsOffline)return realSend.call(this,body);const xhr=this,route=this.__coinsOffline;setTimeout(()=>{try{const text=route.path==='/offline/launch'?JSON.stringify(launch):'';Object.defineProperties(xhr,{readyState:{configurable:true,value:4},status:{configurable:true,value:200},statusText:{configurable:true,value:'OK'},response:{configurable:true,value:text},responseText:{configurable:true,value:text},getAllResponseHeaders:{configurable:true,value:()=> 'content-type: application/json; charset=utf-8\r\n'},getResponseHeader:{configurable:true,value:h=>String(h).toLowerCase()==='content-type'?'application/json; charset=utf-8':null}});xhr.dispatchEvent(new Event('readystatechange'));xhr.dispatchEvent(new Event('load'));xhr.dispatchEvent(new Event('loadend'));}catch(error){console.error('Offline launch:',error);xhr.dispatchEvent(new Event('error'));}},0);};
  class LocalSocket extends EventTarget{
    constructor(url,protocols){super();const u=new URL(String(url),location.href);if(u.host!==location.host||u.pathname!=='/offline/endpoint')throw Error('Only the offline endpoint is supported.');this.url=u.href;this.protocol='json';this.binaryType='blob';this.bufferedAmount=0;this.extensions='';this.readyState=0;this.CONNECTING=0;this.OPEN=1;this.CLOSING=2;this.CLOSED=3;setTimeout(()=>{if(this.readyState!==0)return;this.readyState=1;this.emit('open',new Event('open'));boot().then(()=>this.deliver({'@type':'Message',payload:makeBalance(),traceId:'offline'})).catch(failure);},0);}
    emit(type,event){this.dispatchEvent(event);const f=this['on'+type];if(typeof f==='function')f.call(this,event);}
    deliver(obj){if(this.readyState===1)this.emit('message',new MessageEvent('message',{data:JSON.stringify(obj)}));}
    send(raw){if(this.readyState!==1)throw new DOMException('Not open','InvalidStateError');let req;try{req=JSON.parse(String(raw))}catch{throw new Error('Invalid local message');}setTimeout(()=>{if(this.readyState!==1)return;queue=queue.then(async()=>{try{await boot();const key=String(req.requestId)+':'+req.method;let payload;if(cache.has(key))payload=clone(cache.get(key));else{payload=await api(req.method,req.payload);cache.set(key,clone(payload));if(cache.size>2000)cache.delete(cache.keys().next().value);}this.deliver({'@type':'MethodInvocation',payload,requestId:String(req.requestId),method:req.method,traceId:'offline'});}catch(error){failure(error);}});},0);}
    close(){if(this.readyState>=2)return;this.readyState=3;this.emit('close',new CloseEvent('close',{code:1000,reason:'offline',wasClean:true}));}
  }
  LocalSocket.CONNECTING=0;LocalSocket.OPEN=1;LocalSocket.CLOSING=2;LocalSocket.CLOSED=3;window.WebSocket=LocalSocket;
 Object.defineProperty(window,'__coinsVisualLab',{value:Object.freeze({getState:()=>clone({ready,failed,spins,balanceCents,displayCents,cycleId:cycle?.id||null,cursor,status:currentGame.status,feature:cycle?.result.feature||null})})});
})();
