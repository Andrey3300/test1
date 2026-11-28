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
/*
  Le Bandit offline visual lab. Fixed examples only, with fictitious FUN.
  This adapter is not Hacksaw Gaming's server, RNG, RTP or real-money game.
*/
(() => {
  'use strict';
  const data = window.BANDIT_FIXTURES;
  if (!data) throw new Error('Local test fixtures are missing');
  const clone = x => JSON.parse(JSON.stringify(x));
  const allowedBets = new Set(data.auth.betLevels.map(Number));
  const currency = 'USD';
  let balance = 1000000; // 10,000.00 fictitious FUN, stored in hundredths
  let pending = null, spins = 0, automaticBonusIndex = 0, chosenBonus = null;
  let syncP = null;
  const history = [];
  function record(event, details) {
    history.push({ event, ...details });
    if (history.length > 60) history.shift();
  }
  function tellParent() {
    if (window.parent !== window) window.parent.postMessage({type:'bandit:state', chosenBonus, spins}, location.origin);
  }
  function chooseBonus(index) {
    if (index !== null && ![0, 1, 2].includes(index)) return false;
    chosenBonus = index;
    record('choose-next', {bonus:index});
    tellParent();
    return true;
  }
  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== window.parent || !event.data) return;
    if (event.data.type === 'bandit:choose-next') chooseBonus(event.data.index);
  });
  // The fields below alone represent money. Masks, symbols, counts and multipliers are NOT scaled.
  let spinScale=null;
  const amount = (raw, stake) => String(Math.round(Number(raw) * stake / 100 * (spinScale!=null?spinScale:(AURUM?AURUM.k():1))));
  function scaledEvents(source, stake) {
    const events = clone(source);
    for (const ev of events) {
      for (const field of ['ba','bc','wa','wc','awa','awc']) if (ev[field] !== undefined) ev[field] = amount(ev[field], stake);
      for (const action of ((ev.c && ev.c.actions) || [])) {
        const d = action.data || {};
        for (const field of ['winAmount','collectedCash']) if (d[field] !== undefined) d[field] = amount(d[field], stake);
        if (Array.isArray(d.resultingWinAmounts)) d.resultingWinAmounts = d.resultingWinAmounts.map(x => amount(x, stake));
      }
    }
    return events;
  }
  function insufficient() { return {statusCode:5,statusMessage:'Not enough test balance or invalid test bet'}; }
  const rawWinOf=events=>{const last=events[events.length-1];return Number((last&&(last.awa!==undefined?last.awa:last.wa))||0);};
  // Фаза C: сцену и деньги диктует серверный исход (AURUM.outcome()); показанный выигрыш == кошелёк.
  function pickSceneServer(o){
    if (chosenBonus !== null) {
      const i=chosenBonus; chosenBonus=null;
      return {name:'selected-bonus-'+(i+1), events:data.bonuses[i]};
    }
    if (o && o.fs) {
      const i=(automaticBonusIndex++) % data.bonuses.length;
      return {name:'server-bonus-'+(i+1), events:data.bonuses[i]};
    }
    if (o && o.win>0) {
      const cands=[...data.smallWins.map((e,i)=>({name:'small-'+(i+1),events:e})),{name:'rainbow',events:data.rainbowWin},{name:'big-base',events:data.bigWin}];
      let best=null,bd=Infinity;
      for (const c of cands) { const w=rawWinOf(c.events)/100; if(!(w>0))continue; const d=Math.abs(Math.log(o.win/Math.max(1,stake0())/w)); if(d<bd){bd=d;best=c;} }
      return best||{name:'loss-1',events:data.losses[0]};
    }
    return {name:'loss-'+((spins-1)%data.losses.length+1),events:data.losses[(spins-1)%data.losses.length]};
  }
  let lastStake=100; const stake0=()=>lastStake;
  function outcome() {
    if (chosenBonus !== null) {
      const i=chosenBonus; chosenBonus=null;
      return {name:'selected-bonus-'+(i+1), events:data.bonuses[i]};
    }
    if (Math.random()<1/150) {
      const i=(automaticBonusIndex++) % data.bonuses.length;
      return {name:'automatic-bonus-'+(i+1), events:data.bonuses[i]};
    }
    if (Math.random()<1/90) return {name:'big-base',events:data.bigWin};
    const pos = (r=>r<.14?2:r<.26?5:r<.34?7:r<.44?10:0)(Math.random());
    if (pos === 2) return {name:'small-1',events:data.smallWins[0]};
    if (pos === 5) return {name:'small-2',events:data.smallWins[1]};
    if (pos === 7) return {name:'rainbow',events:data.rainbowWin};
    if (pos === 9) return {name:'small-3',events:data.smallWins[2]};
    return {name:'loss-'+((spins-1)%data.losses.length+1),events:data.losses[(spins-1)%data.losses.length]};
  }
  async function api(path, request) {
    if (path === '/play/authenticate') {
      const auth=clone(data.auth);
      auth.accountBalance.balance=String(balance);
      record('authenticate',{});
      return auth;
    }
    if (path === '/meta/gameInfo') return clone(data.paytable);
    if (path === '/play/balance') return {statusCode:0,statusMessage:'',accountBalance:{balance:String(balance),currencyCode:currency}};
    if (path === '/play/gameLaunch' || path === '/play/gameError' || path === '/play/keepAlive' || path === '/play/timeCheck' || path === '/play/endSessionBeacon') {
      return {statusCode:0,statusMessage:''};
    }
    if (path === '/play/bet') {
      const instruction=request.continueInstructions;
      if (instruction && instruction.action === 'win_presentation_complete') {
        if (!pending || String(request.roundId) !== String(pending.roundId)) return {statusCode:1,statusMessage:'No matching local round'};
        balance+=pending.win;
        if(AURUM)syncP=AURUM.settle(pending.win).then(_s=>{if(_s!=null)balance=_s;}).catch(()=>{});
        const done=pending; pending=null;
        record('confirm',{roundId:done.roundId,win:done.win,balance});
        return {statusCode:0,statusMessage:'',accountBalance:{currencyCode:currency,balance:String(balance)},round:{status:'completed',jackpotWin:null,roundId:done.roundId,possibleActions:[],events:[]},offer:null};
      }
      if (instruction || pending || !Array.isArray(request.bets) || request.bets.length !== 1) return {statusCode:1,statusMessage:'Unsupported local action'};
      const stake=Number(request.bets[0].betAmount);
      if (!Number.isSafeInteger(stake) || !allowedBets.has(stake) || stake>balance) {
        record('rejected-bet',{stake,balance});return insufficient();
      }
      balance-=stake;spins++;lastStake=stake;spinScale=null;
      const o=AURUM?AURUM.outcome():null;
      let selected;
      if(AURUM){
        syncP=AURUM.spin(stake).then(_b=>{if(_b!=null)balance=_b;}).catch(()=>{});
        try{await syncP}catch(_){}
        syncP=null;
        const so=AURUM.outcome();
        selected=pickSceneServer(so);
        const rw=rawWinOf(selected.events);
        spinScale = (so.win>0 && rw>0) ? (so.win/rw)*(100/stake) : 0;
      } else selected=outcome();
      const events=scaledEvents(selected.events,stake);
      const win=Number(events[events.length-1].awa),roundId=100000+spins;
      if (!Number.isSafeInteger(win) || win < 0) throw Error('Invalid scaled test win');
      pending={roundId,win,stake,scene:selected.name};
      record('spin',{spins,stake,win,balance,scene:selected.name,roundId});
      tellParent();
      return {accountBalance:{balance:String(balance),currencyCode:currency},statusCode:0,statusMessage:'',offer:null,round:{status:'wfwpc',roundId,possibleActions:[],events}};
    }
    record('unknown-endpoint',{path});
    return {statusCode:1,statusMessage:'This feature is not implemented in the offline test'};
  }
  const apiPrefix = new URL('local-api/', location.href).pathname.replace(/\/$/,'');
  const realOpen=XMLHttpRequest.prototype.open,realSend=XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open=function(method,url,...rest) {
    const target=new URL(String(url),location.href);
    this.__banditApi=(target.origin===location.origin && target.pathname.startsWith(apiPrefix+'/')) ? {method:String(method).toUpperCase(),path:target.pathname.slice(apiPrefix.length)} : null;
    return realOpen.call(this,method,url,...rest);
  };
  XMLHttpRequest.prototype.send=function(body) {
    if (!this.__banditApi) return realSend.call(this,body);
    const xhr=this,route=this.__banditApi;
    const bodyText=body instanceof Blob?body.text():Promise.resolve(body==null?'':String(body));
    Promise.resolve(bodyText).then(async text => {
      let request={}; if (text) request=JSON.parse(text);
      if(AURUM&&!AURUM.booted){AURUM.booted=true;const _b=await AURUM.start();if(_b!=null)balance=_b;}
      if(syncP){try{await syncP}catch(_){}syncP=null;}
      let result=await api(route.path,request);
      if(syncP){try{await syncP}catch(_){}syncP=null;if(result&&result.accountBalance&&typeof result.accountBalance.balance==='string')result.accountBalance.balance=String(balance);}
      let responseText=JSON.stringify(result), bytes=new TextEncoder().encode(responseText);
      Object.defineProperties(xhr,{
        readyState:{configurable:true,value:4},status:{configurable:true,value:200},statusText:{configurable:true,value:'OK'},
        response:{configurable:true,value:bytes.buffer},responseText:{configurable:true,value:responseText},
        getAllResponseHeaders:{configurable:true,value:()=> 'content-type: application/json; charset=utf-8\r\n'},
        getResponseHeader:{configurable:true,value:header=>String(header).toLowerCase()==='content-type'?'application/json; charset=utf-8':null}
      });
      xhr.dispatchEvent(new Event('readystatechange'));xhr.dispatchEvent(new Event('load'));xhr.dispatchEvent(new Event('loadend'));
    }).catch(error => {
      console.error('Offline test bridge:',error);
      Object.defineProperties(xhr,{readyState:{configurable:true,value:4},status:{configurable:true,value:0},response:{configurable:true,value:null}});
      xhr.dispatchEvent(new Event('readystatechange'));xhr.dispatchEvent(new Event('error'));xhr.dispatchEvent(new Event('loadend'));
    });
  };
  if (navigator.sendBeacon) {
    const sendBeacon=navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon=(url,body)=>{
      try {const u=new URL(String(url),location.href);if (u.origin===location.origin && u.pathname.startsWith(apiPrefix+'/')) return true;} catch (_) {}
      return sendBeacon(url,body);
    };
  }
  Object.defineProperty(window,'__banditLab',{value:Object.freeze({
    getState:()=>clone({balance,pending,spins,chosenBonus,automaticBonusIndex,history}),
    chooseNextBonus:chooseBonus
  })});
  tellParent();
})();
