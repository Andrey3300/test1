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
/* Lucky Streak 3: standalone visual test. Fixed examples, fictitious FUN only.
   This is not Endorphina's server, RNG, RTP, or a real-money implementation. */
(() => {
  'use strict';
  const F=window.STREAK_FIXTURES;
  if (!F) throw new Error('Local test fixtures are missing.');
  const clone=x=>JSON.parse(JSON.stringify(x));
  const possibleBets=new Set(F.paytable.bets_set.map(Number));
  const possibleDenoms=new Set(F.paytable.denoms_set.map(x=>Math.round(Number(x)*100)));
  const maxStakeCents=20000, initialBalance=1000000;
  let balanceCents=initialBalance,round=0,game=null,denomCents=1,history=[],nextFull=false;
  const money=n=>(n/100).toFixed(4);
  let syncP=null,bootP=null;
  function boot(){if(!bootP)bootP=(async()=>{if(AURUM&&!AURUM.booted){AURUM.booted=true;const _b=await AURUM.start();if(_b!=null)balanceCents=_b;}})();return bootP;}
  const state=()=>clone({balanceCents,round,denomCents,game,nextFull,history});
  const log=(event,detail={})=>{history.push({event,...detail});if(history.length>500)history.shift();};
  function tellParent(){if(window.parent!==window)window.parent.postMessage({type:'streak:state',round,nextFull},location.origin);}
  function chooseFull(value){if(typeof value!=='boolean')return false;nextFull=value;log('select-full-screen',{selected:value});tellParent();return true;}
  window.addEventListener('message',event=>{if(event.origin===location.origin && event.source===window.parent && event.data?.type==='streak:select-full')chooseFull(event.data.selected);});
  function makeBalance(){return {'@type':'Balance',balance:money(balanceCents),realBalance:null,bonusBalance:null,currency:'USD',spins:null,creditOptions:null,bonusWin:null};}
  function fault(message){log('rejected',{message});return {'@type':'InvocationError',code:'LOCAL_TEST_ERROR',message};}
  function amountInCredits(){return game ? game.features.reduce((s,f)=>s+Number(f.current_win||0),0) : 0;}
  function response(){return {'@type':'GameResponse',data:clone(game),balance:makeBalance(),jackpot:null};}
  const card=(rank,suit)=>({'@type':'logic.api.gamelogic.gamble.Card',rank,is_joker:false,suit});
  const dealer=()=>card(6,'HEARTS'); // Eight of hearts, always, for the fixed test.
  function selectExample(n){
    if (nextFull){nextFull=false;return {name:'selected-full-screen-x2',value:F.wins[4]};}
    if (Math.random()<1/150) return {name:'full-screen-x2',value:F.wins[4]};
    const pos=(r=>r<.15?2:r<.28?5:r<.38?7:r<.50?10:0)(Math.random());
    if(pos===2)return {name:'single-line',value:F.wins[0]};
    if(pos===5)return {name:'two-lines',value:F.wins[1]};
    if(pos===7)return {name:'four-lines',value:F.wins[2]};
    if(pos===10)return {name:'single-line-alt',value:F.wins[3]};
    return {name:'loss-'+((n-1)%F.losses.length+1),value:F.losses[(n-1)%F.losses.length]};
  }
  // Фаза C: сцену диктует серверный исход, масштаб подбирается так, чтобы показанный выигрыш == кошелёк.
  function pickServer(o,bet){
    if (nextFull){nextFull=false;return {name:'selected-full-screen-x2',value:F.wins[4]};}
    if (o&&o.fs)return {name:'full-screen-x2',value:F.wins[4]};
    if (o&&o.win>0){
      let best=null,bd=Infinity;
      F.wins.forEach((v,i)=>{const rw=Number(v.features&&v.features[0]&&v.features[0].current_win||0);if(!(rw>0))return;const cents=rw*bet.b*bet.d;const d=Math.abs(Math.log(o.win/cents));if(d<bd){bd=d;best={name:'win-'+(i+1),value:v};}});
      return best||{name:'loss-1',value:F.losses[0]};
    }
    return {name:'loss-'+((round-1)%F.losses.length+1),value:F.losses[(round-1)%F.losses.length]};
  }
  function validateBet(p){
    if(!p || !Number.isInteger(Number(p.bet_per_line)) || !possibleBets.has(Number(p.bet_per_line)))return null;
    const b=Number(p.bet_per_line),d=Math.round(Number(p.denom)*100);
    if(!Number.isFinite(Number(p.denom)) || Math.abs(Number(p.denom)*100-d)>1e-7 || !possibleDenoms.has(d) || Number(p.num_of_lines)!==5 || Number(p.extra_bet||0)!==0 || (p.bonusId && p.bonusId!==''))return null;
    const stake=b*d*5;if(stake>maxStakeCents || stake>balanceCents)return null;
    return {b,d,stake};
  }
  async function api(method,payload){
    switch(method){
      case 'GET_PAYTABLE_INFO': return clone(F.paytable);
      case 'GET_DYNAMIC_HELP_INFO': {
        const h=clone(F.help),factor=Number(payload?.bet_per_line||1);
        if(Number.isFinite(factor)&&factor>0)for(const item of h.items)for(const w of item.wins)w.win*=factor;
        return h;
      }
      case 'GET_BALANCE': return makeBalance();
      case 'GET_LAST_GAME': return clone(game || F.initial);
      case 'START_GAME': {
        if(game && game.status!=='FINISHED')return fault('Complete or collect the previous local win first.');
        const bet=validateBet(payload);if(!bet)return fault('Invalid bet or insufficient fictitious FUN balance.');
        denomCents=bet.d;balanceCents-=bet.stake;round++;
        let pick,_k;
        if(AURUM){
          syncP=AURUM.spin(bet.stake).then(_b=>{if(_b!=null)balanceCents=_b;}).catch(()=>{});
          try{await syncP}catch(_){}
          syncP=null;
          const o=AURUM.outcome();
          pick=pickServer(o,bet);
          const rw=Number(pick.value.features&&pick.value.features[0]&&pick.value.features[0].current_win||0);
          _k=(o.win>0&&rw>0)?o.win/(rw*bet.b*bet.d):0;
        }else{pick=selectExample(round);_k=1;}
        game=clone(pick.value);game.round=round;
        game.betting_param={'@type':'logic.api.gamelogic.slot.Slot_Betting_Parameters',denom:(bet.d/100).toFixed(2),bet_per_line:bet.b,num_of_lines:5,extra_bet:0,bonusId:'',buyInId:null};
        let slot=game.features[0];slot.current_win=Math.round(slot.current_win*bet.b*_k);
        for(const item of slot.last_step.reaction.spin_result.items)item.win=Math.round(item.win*bet.b*_k);
        log('spin',{round,scene:pick.name,stakeCents:bet.stake,winCredits:slot.current_win,denomCents:bet.d,balanceCents});tellParent();
        return response();
      }
      case 'END_FEATURE': {
        if(!game || game.status!=='IN_PROGRESS')return fault('No active local feature.');
        const f=game.features[game.features.length-1];
        if(f.status!=='IN_PROGRESS')return fault('Feature already finished.');
        f.status='FINISHED';log('end-feature',{feature:f.feature_id,winCredits:amountInCredits()});return clone(game);
      }
      case 'START_FEATURE': {
        if(!game || game.status!=='IN_PROGRESS' || game.features.length!==1 || game.features[0].status!=='FINISHED' || amountInCredits()<=0 || !Array.isArray(payload) || payload[1]!=='GAMBLE')return fault('No local gamble is available.');
        const start=amountInCredits(),f=clone(F.gambleStart);
        f.init_parameters.start_win=start;f.current_state.curr_win=start;f.current_state.tries=10;f.current_state.dealer_card=dealer();
        f.prev_current_state=clone(f.current_state);f.current_win=0;f.status='IN_PROGRESS';f.last_step=null;
        game.features.push(f);log('gamble-start',{credits:start});return clone(f);
      }
      case 'STEP_FEATURE': {
        if(!game || game.status!=='IN_PROGRESS' || game.features.length!==2)return fault('No active gamble.');
        const current=game.features[1],prev=clone(current.current_state),choice=Number(payload?.player_choice);
        if(current.status!=='IN_PROGRESS' || prev.curr_win<=0 || prev.tries<=0 || !Number.isInteger(choice) || choice<0 || choice>3 || Number(payload?.bet)!==prev.curr_win)return fault('Invalid local gamble action.');
        const success=choice<2,after=success?prev.curr_win*2:0,start=current.init_parameters.start_win;
        const f=clone(F.gambleStep);f.init_parameters=clone(current.init_parameters);f.prev_current_state=prev;
        f.current_state=clone(prev);f.current_state.curr_win=after;f.current_state.tries=prev.tries-1;f.current_state.dealer_card=dealer();
        f.current_win=after-start;f.status='IN_PROGRESS';
        f.last_step.action={'@type':'logic.api.gamelogic.gamble.BTD_Gamble_Action',bet:prev.curr_win,player_choice:choice};
        f.last_step.reaction={'@type':'logic.api.gamelogic.gamble.BTD_Gamble_Reaction',is_win:success,cards:[clone(prev.dealer_card),card(11,'DIAMONDS'),card(9,'CLUBS'),card(3,'HEARTS'),card(0,'SPADES')]};
        game.features[1]=f;log('gamble-step',{choice,success,before:prev.curr_win,after,tries:f.current_state.tries});
        return {'@type':'logic.api.gamelogic.FeatureStateWrapper',state:clone(f),historyItem:clone(game)};
      }
      case 'END_GAME': {
        if(!game || game.status!=='IN_PROGRESS' || game.features.some(f=>f.status!=='FINISHED'))return fault('Local game is not ready to collect.');
        const credits=amountInCredits();if(!Number.isSafeInteger(credits)||credits<0)return fault('Invalid local win.');
        const wonCents=credits*denomCents;balanceCents+=wonCents;game.status='FINISHED';
        if(AURUM&&wonCents>0)syncP=AURUM.settle(wonCents).then(_s=>{if(_s!=null)balanceCents=_s;}).catch(()=>{});
        log('collect',{credits,wonCents,balanceCents});return response();
      }
      default: log('unknown-method',{method});return fault('Unsupported local test method: '+method);
    }
  }
  const launch={settings:{},game:'endorphina2_LuckyStreak3',session:'offline',replaySize:0,sign:'offline',serverId:0,replayLink:'',historyUrl:'',endpoint:'ws://'+location.host+'/offline/endpoint',gameName:'Lucky Streak 3',currencyInfo:{code:'USD',name:'USD',denom:1,alias:'USD',useRate:true,prefix:'$',suffix:'',decimalSeparator:'.',groupSeparator:',',decimalPlaces:2,groupSize:3,fractionGroupSeparator:'',fractionGroupSize:0,seamlessAliases:{}},currency:'USD',nodeId:'offline',player:0};
  const realOpen=XMLHttpRequest.prototype.open,realSend=XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open=function(method,url,...rest){
    const target=new URL(String(url),location.href);
    this.__streakOffline=(target.origin===location.origin && ['/offline/launch','/offline/endpoint','/offline/settings'].includes(target.pathname))?{method:String(method).toUpperCase(),path:target.pathname}:null;
    return realOpen.call(this,method,url,...rest);
  };
  XMLHttpRequest.prototype.send=function(body){
    if(!this.__streakOffline)return realSend.call(this,body);
    const xhr=this,route=this.__streakOffline;
    setTimeout(()=>{
      try{
        const text=route.path==='/offline/launch'?JSON.stringify(launch):'';
        Object.defineProperties(xhr,{readyState:{configurable:true,value:4},status:{configurable:true,value:200},statusText:{configurable:true,value:'OK'},response:{configurable:true,value:text},responseText:{configurable:true,value:text},getAllResponseHeaders:{configurable:true,value:()=> 'content-type: application/json; charset=utf-8\r\n'},getResponseHeader:{configurable:true,value:h=>String(h).toLowerCase()==='content-type'?'application/json; charset=utf-8':null}});
        xhr.dispatchEvent(new Event('readystatechange'));xhr.dispatchEvent(new Event('load'));xhr.dispatchEvent(new Event('loadend'));
      }catch(error){console.error('Offline launch:',error);xhr.dispatchEvent(new Event('error'));}
    },0);
  };
  class LocalSocket extends EventTarget{
    constructor(url,protocols){
      super();const u=new URL(String(url),location.href);if(u.host!==location.host||u.pathname!=='/offline/endpoint')throw Error('Only the offline endpoint is supported.');
      this.url=u.href;this.protocol='json';this.binaryType='blob';this.bufferedAmount=0;this.extensions='';this.readyState=0;this.CONNECTING=0;this.OPEN=1;this.CLOSING=2;this.CLOSED=3;
      setTimeout(()=>{if(this.readyState!==0)return;this.readyState=1;this.emit('open',new Event('open'));boot().then(()=>this.deliver({'@type':'Message',payload:makeBalance(),traceId:'offline'}));},0);
    }
    emit(type,event){this.dispatchEvent(event);const f=this['on'+type];if(typeof f==='function')f.call(this,event);}
    deliver(obj){if(this.readyState===1)this.emit('message',new MessageEvent('message',{data:JSON.stringify(obj)}));}
    send(raw){
      if(this.readyState!==1)throw new DOMException('Not open','InvalidStateError');
      let req;try{req=JSON.parse(String(raw))}catch{throw new Error('Invalid local message');}
      setTimeout(()=>{
        if(this.readyState!==1)return;
        boot().then(async()=>{
        let payload;try{payload=await api(req.method,req.payload)}catch(error){console.error('Local protocol:',error);payload=fault('Unexpected local test error.');}
        if(syncP){try{await syncP}catch(_){}syncP=null;if(payload&&payload['@type']==='GameResponse')payload.balance=makeBalance();else if(payload&&payload['@type']==='Balance')payload=makeBalance();}
        this.deliver({'@type':'MethodInvocation',payload,requestId:String(req.requestId),method:req.method,traceId:'offline'});
        });
      },0);
    }
    close(){if(this.readyState>=2)return;this.readyState=3;this.emit('close',new CloseEvent('close',{code:1000,reason:'offline',wasClean:true}));}
  }
  LocalSocket.CONNECTING=0;LocalSocket.OPEN=1;LocalSocket.CLOSING=2;LocalSocket.CLOSED=3;window.WebSocket=LocalSocket;
  Object.defineProperty(window,'__streakLab',{value:Object.freeze({getState:state,chooseFull,testInvoke:(method,payload)=>api(method,payload)})});
  tellParent();
})();
