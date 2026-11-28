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
/* Crown Coins standalone visual test. Deterministic, fictitious FUN only.
   Not Endorphina's server, RNG, RTP, real money, or complete game mathematics. */
(() => {
  'use strict';
  const F=window.COINS_FIXTURES;if(!F)throw new Error('Local Crown Coins fixtures are missing.');
  const clone=x=>JSON.parse(JSON.stringify(x)),possibleBets=new Set(F.paytable.bets_set.map(Number)),possibleDenoms=new Set(F.paytable.denoms_set.map(x=>Math.round(Number(x)*100)));
  const maxStakeCents=Math.floor(Number(F.paytable.maxbet_in_money)*100+1e-6),initialBalance=1000000;
  let balanceCents=initialBalance,round=0,game=null,denomCents=1,betPerLine=1,history=[],nextBonus=0,bonusStep=0,heapLevel=0,activeBonus=0,automaticBonus=0;
  const money=n=>(n/100).toFixed(4);
  let syncP=null,bootP=null;
  function boot(){if(!bootP)bootP=(async()=>{if(AURUM&&!AURUM.booted){AURUM.booted=true;const _b=await AURUM.start();if(_b!=null)balanceCents=_b;}})();return bootP;}
  const state=()=>clone({balanceCents,round,denomCents,betPerLine,game,nextBonus,bonusStep,heapLevel,activeBonus,automaticBonus,history});
  const log=(event,detail={})=>{history.push({event,...detail});if(history.length>1000)history.shift();};
  function tellParent(){if(window.parent!==window)window.parent.postMessage({type:'coins:state',round,nextBonus},location.origin);}
  function chooseBonus(value){if(value===true)value=1;if(value===false)value=0;if(![0,1,2].includes(value))return false;nextBonus=value;log('select-bonus',{selected:value});tellParent();return true;}
  window.addEventListener('message',event=>{if(event.origin===location.origin && event.source===window.parent && event.data?.type==='coins:select-bonus')chooseBonus(event.data.selected);});
  function makeBalance(){return {'@type':'Balance',balance:money(balanceCents),realBalance:null,bonusBalance:null,currency:'USD',spins:null,creditOptions:null,bonusWin:null};}
  function fault(message){log('rejected',{message});return {'@type':'InvocationError',code:'LOCAL_TEST_ERROR',message};}
  function amountInCredits(){return game?game.features.reduce((s,f)=>s+Number(f.current_win||0),0):0;}
  function response(){return {'@type':'GameResponse',data:clone(game),balance:makeBalance(),jackpot:null};}
  const card=(rank,suit)=>({'@type':'logic.api.gamelogic.gamble.Card',rank,is_joker:false,suit});
  const dealer=()=>card(6,'HEARTS'); // Fixed eight of hearts for this local test.
  function setHeap(x,level){if(!x||typeof x!=='object')return;if(Array.isArray(x)){x.forEach(v=>setHeap(v,level));return}if(x['@type']==='logic.api.paytable.slot.extensions.HeapExtensionState'){x.level=level;if(Array.isArray(x.levels))x.levels=x.levels.map(()=>level);}for(const v of Object.values(x))if(typeof v==='object')setHeap(v,level);}
  function chooseExample(n){
    if(nextBonus){const which=nextBonus;nextBonus=0;return {name:'selected-royal-treasury-'+which,value:which===1?F.bonus:F.bonus2,charge:true,bonus:true,bonusNo:which};}
    if(Math.random()<1/150){const which=automaticBonus++%2+1;return {name:'royal-treasury-'+which,value:which===1?F.bonus:F.bonus2,charge:true,bonus:true,bonusNo:which};}
    const pos=(r=>r<.14?2:r<.26?5:r<.36?7:r<.46?10:r<.52?3:r<.58?8:0)(Math.random());
    if(pos===2)return {name:'line-5',value:F.wins[0]};
    if(pos===5)return {name:'line-20',value:F.wins[1]};
    if(pos===7)return {name:'lines-40',value:F.wins[2]};
    if(pos===10)return {name:'line-80',value:F.wins[3]};
    if(pos===3||pos===8)return {name:'coin-charge',value:F.charge,charge:true};
    return {name:'loss-'+((n-1)%F.losses.length+1),value:F.losses[(n-1)%F.losses.length]};
  }
  // Фаза C: сцену диктует серверный исход; spinK подобран так, чтобы показанный выигрыш == кошелёк.
  let spinK=null;
  const rawCredits=v=>(v&&v.features?v.features.reduce((s,f)=>s+Number(f.current_win||0),0):0);
  function pickServer(o){
    if(nextBonus){const which=nextBonus;nextBonus=0;return {name:'selected-royal-treasury-'+which,value:which===1?F.bonus:F.bonus2,charge:true,bonus:true,bonusNo:which};}
    if(o&&o.fs){const which=automaticBonus++%2+1;return {name:'royal-treasury-'+which,value:which===1?F.bonus:F.bonus2,charge:true,bonus:true,bonusNo:which};}
    if(o&&o.win>0){
      let best=null,bd=Infinity;
      const cands=[...F.wins.map((v,i)=>({name:'line-win-'+(i+1),value:v})),{name:'coin-charge',value:F.charge,charge:true}];
      for(const c of cands){const rw=rawCredits(c.value);if(!(rw>0))continue;const cents=rw*betPerLine*denomCents;const d=Math.abs(Math.log(o.win/Math.max(1,cents)));if(d<bd){bd=d;best=c;}}
      return best||{name:'loss-1',value:F.losses[0]};
    }
    return {name:'loss-'+((round-1)%F.losses.length+1),value:F.losses[(round-1)%F.losses.length]};
  }
  function validateBet(p){
    if(!p||!Number.isInteger(Number(p.bet_per_line))||!possibleBets.has(Number(p.bet_per_line)))return null;
    const b=Number(p.bet_per_line),d=Math.round(Number(p.denom)*100);
    if(!Number.isFinite(Number(p.denom))||Math.abs(Number(p.denom)*100-d)>1e-7||!possibleDenoms.has(d)||Number(p.num_of_lines)!==5||Number(p.extra_bet||0)!==0||(p.bonusId&&p.bonusId!==''))return null;
    const stake=b*d*5;if(stake>maxStakeCents||stake>balanceCents)return null;return {b,d,stake};
  }
  function adaptSlot(f,b,previous,next){const _k=spinK!=null?spinK:(AURUM?AURUM.k():1);
    f.current_win=Math.round(f.current_win*b*_k);
    if(f.last_step?.reaction?.spin_result?.items)for(const item of f.last_step.reaction.spin_result.items)item.win=Math.round(item.win*b*_k);
    setHeap(f.prev_current_state,previous);setHeap(f.current_state,next);return f;
  }
  function adaptBonus(f,b,level){
    // Rabbits field wins and reaction item wins are bet multipliers; current_win is in credits.
    f.current_win=Math.round(f.current_win*b*(spinK!=null?spinK:(AURUM?AURUM.k():1)));setHeap(f.prev_current_state,level);setHeap(f.current_state,level);return f;
  }
  async function api(method,payload){
    switch(method){
      case 'GET_PAYTABLE_INFO':return clone(F.paytable);
      case 'GET_DYNAMIC_HELP_INFO':{const h=clone(F.help),factor=Number(payload?.bet_per_line||1);if(Number.isFinite(factor)&&factor>0)for(const item of h.items)for(const w of item.wins)w.win*=factor;return h;}
      case 'GET_BALANCE':return makeBalance();
      case 'GET_LAST_GAME':return clone(game||F.initial);
      case 'START_GAME':{
        if(game&&game.status!=='FINISHED')return fault('Complete or collect the previous local game first.');
        const bet=validateBet(payload);if(!bet)return fault('Invalid bet or insufficient fictitious FUN balance.');
        denomCents=bet.d;betPerLine=bet.b;balanceCents-=bet.stake;round++;bonusStep=0;spinK=null;
        let pick;
        if(AURUM){
          syncP=AURUM.spin(bet.stake).then(_b=>{if(_b!=null)balanceCents=_b;}).catch(()=>{});
          try{await syncP}catch(_){}
          syncP=null;
          const o=AURUM.outcome();
          pick=pickServer(o);
          const rw=rawCredits(pick.value);
          spinK=(o.win>0&&rw>0)?o.win/(rw*bet.b*bet.d):0;
        }else pick=chooseExample(round);
        const before=heapLevel,after=pick.charge?Math.min(heapLevel+1,8):heapLevel;heapLevel=after;activeBonus=pick.bonusNo||0;
        game=clone(pick.value);game.round=round;game.betting_param={'@type':'logic.api.gamelogic.slot.Slot_Betting_Parameters',denom:(bet.d/100).toFixed(2),bet_per_line:bet.b,num_of_lines:5,extra_bet:0,bonusId:'',buyInId:null};
        adaptSlot(game.features[0],bet.b,before,after);if(pick.bonus)adaptBonus(game.features[1],bet.b,after);
        log('spin',{round,scene:pick.name,stakeCents:bet.stake,winCredits:amountInCredits(),denomCents:bet.d,balanceCents,heapLevel});tellParent();return response();
      }
      case 'END_FEATURE':{
        if(!game||game.status!=='IN_PROGRESS')return fault('No active local feature.');
        const f=game.features.find(x=>x.status==='IN_PROGRESS');if(!f)return fault('No started feature to end.');
        if(f.feature_id==='RABBITS_WIN'&&f.current_state.tries>0)return fault('The fixed bonus is still in progress.');
        f.status='FINISHED';log('end-feature',{feature:f.feature_id,winCredits:amountInCredits()});return clone(game);
      }
      case 'START_FEATURE':{
        if(!game||game.status!=='IN_PROGRESS'||!Array.isArray(payload))return fault('No feature is available.');
        if(payload[1]==='RABBITS_WIN'){
          const slot=game.features[0],old=game.features.find(x=>x.feature_id==='RABBITS_WIN');
          if(slot.status!=='FINISHED'||!old||old.status!=='NOT_STARTED')return fault('No local bonus is ready.');
          const f=adaptBonus(clone(activeBonus===2?F.bonus2Start:F.bonusStart),betPerLine,heapLevel);game.features[game.features.indexOf(old)]=f;bonusStep=0;log('bonus-start',{credits:f.current_win,tries:f.current_state.tries});return clone(f);
        }
        if(payload[1]!=='GAMBLE'||game.features.some(x=>x.status!=='FINISHED')||game.features.some(x=>x.feature_id==='GAMBLE')||amountInCredits()<=0)return fault('No local gamble is available.');
        const start=amountInCredits(),f=clone(F.gambleStart);f.id=game.features.length;f.parent_index=0;f.init_parameters.start_win=start;f.current_state.curr_win=start;f.current_state.tries=10;f.current_state.dealer_card=dealer();f.prev_current_state=clone(f.current_state);f.current_win=0;f.status='IN_PROGRESS';f.last_step=null;game.features.push(f);log('gamble-start',{credits:start});return clone(f);
      }
      case 'STEP_FEATURE':{
        if(!game||game.status!=='IN_PROGRESS')return fault('No active feature.');
        const i=game.features.findIndex(x=>x.status==='IN_PROGRESS'),current=game.features[i];if(!current)return fault('No started feature.');
        if(current.feature_id==='RABBITS_WIN'){
          const steps=activeBonus===2?F.bonus2Steps:F.bonusSteps;
          if(payload?.['@type']!=='logic.api.gamelogic.rabbits.Rabbits_Action'||current.current_state.tries<=0)return fault('Invalid local bonus action.');
          // Лимит шагов + автоколлект: записи кончились — закрываем попытки,
          // чтобы клиент не слал STEP_FEATURE вечно и бонус не висел.
          if(bonusStep>=steps.length){current.current_state.tries=0;log('bonus-autoend',{step:bonusStep});return {'@type':'logic.api.gamelogic.FeatureStateWrapper',state:clone(current),historyItem:clone(game)};}
          const f=adaptBonus(clone(steps[bonusStep++]),betPerLine,heapLevel);game.features[i]=f;log('bonus-step',{step:bonusStep,tries:f.current_state.tries,credits:f.current_win});return {'@type':'logic.api.gamelogic.FeatureStateWrapper',state:clone(f),historyItem:clone(game)};
        }
        if(current.feature_id!=='GAMBLE')return fault('Unsupported local feature action.');
        const prev=clone(current.current_state),choice=Number(payload?.player_choice);
        if(prev.curr_win<=0||prev.tries<=0||!Number.isInteger(choice)||choice<0||choice>3||Number(payload?.bet)!==prev.curr_win)return fault('Invalid local gamble action.');
        const success=choice<2,after=success?prev.curr_win*2:0,start=current.init_parameters.start_win,f=clone(F.gambleStep);
        f.id=current.id;f.parent_index=current.parent_index;f.init_parameters=clone(current.init_parameters);f.prev_current_state=prev;f.current_state=clone(prev);f.current_state.curr_win=after;f.current_state.tries=prev.tries-1;f.current_state.dealer_card=dealer();f.current_win=after-start;f.status='IN_PROGRESS';
        f.last_step.action={'@type':'logic.api.gamelogic.gamble.BTD_Gamble_Action',bet:prev.curr_win,player_choice:choice};
        f.last_step.reaction={'@type':'logic.api.gamelogic.gamble.BTD_Gamble_Reaction',is_win:success,cards:[clone(prev.dealer_card),card(11,'DIAMONDS'),card(9,'CLUBS'),card(3,'HEARTS'),card(0,'SPADES')]};
        game.features[i]=f;log('gamble-step',{choice,success,before:prev.curr_win,after,tries:f.current_state.tries});return {'@type':'logic.api.gamelogic.FeatureStateWrapper',state:clone(f),historyItem:clone(game)};
      }
      case 'END_GAME':{
        if(!game||game.status!=='IN_PROGRESS'||game.features.some(f=>f.status!=='FINISHED'))return fault('Local game is not ready to collect.');
        const credits=amountInCredits();if(!Number.isSafeInteger(credits)||credits<0)return fault('Invalid local win.');
        const wonCents=credits*denomCents;balanceCents+=wonCents;game.status='FINISHED';if(AURUM&&wonCents>0)syncP=AURUM.settle(wonCents).then(_s=>{if(_s!=null)balanceCents=_s;}).catch(()=>{});log('collect',{credits,wonCents,balanceCents});return response();
      }
      default:log('unknown-method',{method});return fault('Unsupported local test method: '+method);
    }
  }
  const launch={settings:{},game:'endorphina2_CrownCoins',session:'offline',replaySize:0,sign:'offline',serverId:0,replayLink:'',historyUrl:'',endpoint:'ws://'+location.host+'/offline/endpoint',gameName:'Crown Coins',currencyInfo:{code:'USD',name:'USD',denom:1,alias:'USD',useRate:true,prefix:'$',suffix:'',decimalSeparator:'.',groupSeparator:',',decimalPlaces:2,groupSize:3,fractionGroupSeparator:'',fractionGroupSize:0,seamlessAliases:{}},currency:'USD',nodeId:'offline',player:0};
  const realOpen=XMLHttpRequest.prototype.open,realSend=XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open=function(method,url,...rest){const target=new URL(String(url),location.href);this.__coinsOffline=(target.origin===location.origin&&['/offline/launch','/offline/endpoint','/offline/settings'].includes(target.pathname))?{method:String(method).toUpperCase(),path:target.pathname}:null;return realOpen.call(this,method,url,...rest);};
  XMLHttpRequest.prototype.send=function(body){if(!this.__coinsOffline)return realSend.call(this,body);const xhr=this,route=this.__coinsOffline;setTimeout(()=>{try{const text=route.path==='/offline/launch'?JSON.stringify(launch):'';Object.defineProperties(xhr,{readyState:{configurable:true,value:4},status:{configurable:true,value:200},statusText:{configurable:true,value:'OK'},response:{configurable:true,value:text},responseText:{configurable:true,value:text},getAllResponseHeaders:{configurable:true,value:()=> 'content-type: application/json; charset=utf-8\r\n'},getResponseHeader:{configurable:true,value:h=>String(h).toLowerCase()==='content-type'?'application/json; charset=utf-8':null}});xhr.dispatchEvent(new Event('readystatechange'));xhr.dispatchEvent(new Event('load'));xhr.dispatchEvent(new Event('loadend'));}catch(error){console.error('Offline launch:',error);xhr.dispatchEvent(new Event('error'));}},0);};
  class LocalSocket extends EventTarget{
    constructor(url,protocols){super();const u=new URL(String(url),location.href);if(u.host!==location.host||u.pathname!=='/offline/endpoint')throw Error('Only the offline endpoint is supported.');this.url=u.href;this.protocol='json';this.binaryType='blob';this.bufferedAmount=0;this.extensions='';this.readyState=0;this.CONNECTING=0;this.OPEN=1;this.CLOSING=2;this.CLOSED=3;setTimeout(()=>{if(this.readyState!==0)return;this.readyState=1;this.emit('open',new Event('open'));boot().then(()=>this.deliver({'@type':'Message',payload:makeBalance(),traceId:'offline'}));},0);}
    emit(type,event){this.dispatchEvent(event);const f=this['on'+type];if(typeof f==='function')f.call(this,event);}
    deliver(obj){if(this.readyState===1)this.emit('message',new MessageEvent('message',{data:JSON.stringify(obj)}));}
    send(raw){if(this.readyState!==1)throw new DOMException('Not open','InvalidStateError');let req;try{req=JSON.parse(String(raw))}catch{throw new Error('Invalid local message');}setTimeout(()=>{if(this.readyState!==1)return;boot().then(async()=>{let payload;try{payload=await api(req.method,req.payload)}catch(error){console.error('Local protocol:',error);payload=fault('Unexpected local test error.');}if(syncP){try{await syncP}catch(_){}syncP=null;if(payload&&payload['@type']==='GameResponse')payload.balance=makeBalance();else if(payload&&payload['@type']==='Balance')payload=makeBalance();}this.deliver({'@type':'MethodInvocation',payload,requestId:String(req.requestId),method:req.method,traceId:'offline'});});},0);}
    close(){if(this.readyState>=2)return;this.readyState=3;this.emit('close',new CloseEvent('close',{code:1000,reason:'offline',wasClean:true}));}
  }
  LocalSocket.CONNECTING=0;LocalSocket.OPEN=1;LocalSocket.CLOSING=2;LocalSocket.CLOSED=3;window.WebSocket=LocalSocket;
  Object.defineProperty(window,'__coinsLab',{value:Object.freeze({getState:state,chooseBonus,testInvoke:(method,payload)=>api(method,payload)})});tellParent();
})();
