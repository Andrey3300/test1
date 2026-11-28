/* AURUM sync: кошелёк сайта через /api/sync (демо-привязка баланса к игре). */
const AURUM_MULT=1;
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
/* Hot Hot Fruit offline visual laboratory.
   This is a deliberately limited test bridge, not the provider's game server.
   No real session, wagering, original RTP, or network game API is implemented. */
(() => {
  'use strict';
  const START_BALANCE = 100000;
  const state = { balance:START_BALANCE, spins:0, lastBet:0, lastWin:0, events:[], failures:[] };
  const templates = fetch('/offline/mock-data.json').then(r => {
    if (!r.ok) throw new Error('Local test templates could not be loaded.');
    return r.json();
  });
  const round = n => Math.round((n + Number.EPSILON) * 100) / 100;
  const clone = o => JSON.parse(JSON.stringify(o));
  const textDecoder = new TextDecoder();
  function parseBody(body) {
    if (typeof body === 'string') return JSON.parse(body);
    if (body instanceof ArrayBuffer) return JSON.parse(textDecoder.decode(body));
    if (ArrayBuffer.isView(body)) return JSON.parse(textDecoder.decode(body));
    throw new Error('Unsupported local game request format.');
  }
  async function handle(body) {
    const req = parseBody(body), data = await templates;
    if (!req || !req.game || !['init','game'].includes(req.game.action)) throw new Error('This test bridge supports only init and base-game spins.');
    let reply;
    if (req.game.action === 'init') {
      state.balance=(AURUM?await AURUM.start():null)??START_BALANCE; state.spins=0; state.lastBet=0; state.lastWin=0;
      state.events.push('init'); reply=clone(data.init);
    } else {
      const pm = typeof req.portmessage === 'string' ? JSON.parse(req.portmessage) : req.portmessage;
      let coin = Number(pm?.coinValue), level = Number(pm?.betLevel), lines = Number(pm?.numLines);
      // Фриспин/бонус-шаги приходят с другим gameMode (или без ставки) — не роняем клиент:
      // принимаем режим, а при невалидных параметрах ставки берём последнюю известную.
      if (!Number.isFinite(coin) || coin<=0 || coin>20 || !Number.isInteger(level) || level<1 || level>10 || lines!==15) {
        if (!(state.lastBet > 0)) throw new Error('Unsupported local bet or game mode.');
        lines = 15; level = 1; coin = round(state.lastBet / 15);
        state.events.push('bet-params-fallback:' + String(pm?.gameMode || '?'));
      }
      const bet = round(coin*level*lines);
      if (state.balance < bet) { state.balance=(AURUM?await AURUM.topup(START_BALANCE):null)??START_BALANCE; state.events.push('low-balance-reset'); }
      const count=++state.spins;
      // Фаза C: исход диктует сервер; масштаб подобран так, что показанный выигрыш == кошелёк.
      let o=null;
      if(AURUM){const _b=await AURUM.spin(bet);if(_b!=null)state.balance=round(_b);o=AURUM.outcome();}
      else state.balance=round(state.balance-bet);
      const won=o?(o.win>0):(Math.random()<0.3);
      reply=clone(won ? data.win : data.losses[(count-1)%data.losses.length]);
      const result=reply.portmessage;
      // One captured two-line visual result paid 5 at coin=.50, level=1.
      const s0=coin*level/0.5;
      let scale=s0*(AURUM?AURUM.k():1);
      if (won) {
        const rawTotal=Number(result.totalwincash||0);
        if(o&&o.win>0&&rawTotal>0)scale=o.win/rawTotal;
        for (const key of ['wincash','linewinscash','totalwincash']) result[key]=round(result[key]*scale);
        for (const line of result.linewins) line.wincash=round(line.wincash*scale);
      }
      const win=round(result.totalwincash || 0);
      if(!AURUM)state.balance=round(state.balance+win);
      if(AURUM){const _s=await AURUM.settle(win);if(_s!=null)state.balance=round(_s);} state.lastBet=bet; state.lastWin=win;
      state.events.push(`spin:${count}:${won?'test-win':'test-loss'}`);
    }
    reply.header.st=new Date().toISOString();
    reply.header.player.displaybalance=state.balance;
    reply.header.player.realbalance=0;
    reply.grid=typeof req.grid==='string' ? req.grid : 'offline-test';
    if (reply.game.dts) reply.game.dts=new Date().toISOString();
    return reply;
  }
  const matches = url => { try { return new URL(String(url),location.href).pathname==='/pf'; } catch (_) { return false; } };
  const proto=XMLHttpRequest.prototype, nativeOpen=proto.open, nativeSend=proto.send, nativeAbort=proto.abort;
  const nativeHeader=proto.getResponseHeader, nativeHeaders=proto.getAllResponseHeaders;
  const props=['readyState','status','statusText','response','responseText','responseURL'];
  proto.open=function(method,url,...rest) {
    if(this.__hotOffline) for(const name of props) { try { delete this[name]; } catch (_) {} }
    this.__hotOffline=null;
    if(matches(url)) {
      this.__hotOffline={cancelled:false,ready:false};
      return nativeOpen.call(this,method,'/offline/no-network',...rest);
    }
    return nativeOpen.call(this,method,url,...rest);
  };
  proto.getResponseHeader=function(name) {
    const m=this.__hotOffline; if(!m)return nativeHeader.call(this,name);
    return m.ready && String(name).toLowerCase()==='content-type' ? 'application/json; charset=utf-8' : null;
  };
  proto.getAllResponseHeaders=function() {
    const m=this.__hotOffline; if(!m)return nativeHeaders.call(this);
    return m.ready ? 'content-type: application/json; charset=utf-8\r\n' : '';
  };
  proto.abort=function() {
    if(this.__hotOffline) { this.__hotOffline.cancelled=true; return; }
    return nativeAbort.call(this);
  };
  proto.send=function(body) {
    const m=this.__hotOffline; if(!m)return nativeSend.apply(this,arguments);
    const xhr=this;
    Promise.resolve().then(()=>handle(body)).then(result=>{
      if(m.cancelled || xhr.__hotOffline!==m)return;
      const string=JSON.stringify(result), bytes=new TextEncoder().encode(string), raw=bytes.buffer;
      const response=xhr.responseType==='arraybuffer' ? raw : xhr.responseType==='json' ? result : string;
      for(const [name,value] of Object.entries({readyState:4,status:200,statusText:'OK',response,responseText:string,responseURL:location.origin+'/pf'}))
        Object.defineProperty(xhr,name,{configurable:true,enumerable:true,get:()=>value});
      m.ready=true;
      xhr.dispatchEvent(new Event('readystatechange'));
      xhr.dispatchEvent(new ProgressEvent('load',{lengthComputable:true,loaded:bytes.length,total:bytes.length}));
      xhr.dispatchEvent(new ProgressEvent('loadend',{lengthComputable:true,loaded:bytes.length,total:bytes.length}));
    }).catch(error=>{
      if(m.cancelled)return;
      state.failures.push(String(error?.message||error));
      console.error('[Hot Hot Fruit offline test]',error);
      xhr.dispatchEvent(new ProgressEvent('error'));xhr.dispatchEvent(new ProgressEvent('loadend'));
    });
  };
  const nativeFetch=window.fetch;
  window.fetch=function(input,options) {
    const url=typeof input==='string' ? input : input?.url;
    if(matches(url)) {
      const body=options?.body;
      return handle(body).then(value=>new Response(JSON.stringify(value),{status:200,headers:{'Content-Type':'application/json; charset=utf-8'}}));
    }
    return nativeFetch.apply(this,arguments);
  };
  window.__hotFruitVisualLab=Object.freeze({
    getState:()=>({balance:state.balance,spins:state.spins,lastBet:state.lastBet,lastWin:state.lastWin,events:state.events.slice(),failures:state.failures.slice()}),
    note:'Fictional deterministic visual scenarios. No real money, server rules or RTP.'
  });
})();
