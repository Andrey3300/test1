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
/* Shining Crown offline visual laboratory. Local fixed examples only: NOT the provider's server, RNG or RTP. */
(() => {
  'use strict';
  const frame = document.getElementById('game-frame');
  const status = document.getElementById('status');
  const params = new URLSearchParams({gin:'831', engine:'SingleBaseSlot', fullHD:'undefined', buildTimestamp:'local', pixiVersion:'v4', supportTallDevice:'undefined', isUsingSingleCodeBase:'true', shouldNotUsePixiResolution:'false', shouldRoundPixels:'true'});
  const copy = x => JSON.parse(JSON.stringify(x));
  let fixture, balance = 1000000, pending = 0, remaining = 0, spins = 0, ready = false, lastWin = 0;
  const events = [];
  const recent = (event, data) => { events.push({event, data}); if (events.length > 50) events.shift(); };
  const send = data => frame.contentWindow.postMessage({id:'EventForGame',data},location.origin);
  const reply = (complex, state, winAmount) => send({balance,command:'bet',complex,msg:'success',gameNumber:'',state,winAmount});
  async function collect() {
    const win=pending;
    balance += win; pending=0; remaining=0; lastWin=win;
    if(AURUM){const _s=await AURUM.settle(win);if(_s!=null)balance=_s;}
    reply({gameCommand:'collect'}, 'idle', win);
    recent('settled', {balance,win});
  }
  async function bet(message) {
    const d=message.data||{};
    const amount=Math.round(Number(message.bet));
    // The renderer normally emits collect before the next spin; protect against a stale pending win.
    if(pending) {const _p=pending;balance+=_p;lastWin=_p;pending=0;remaining=0;if(AURUM)AURUM.settle(_p);}
    if(!Number.isSafeInteger(amount)||amount<=0||Number(d.lines)!==10||amount>balance) {
      recent('rejected-bet',{amount,balance});
      send({command:'bet',msg:'insufficientBalance',balance,complex:{gameCommand:'bet'},state:'idle',winAmount:0,gameNumber:''});
      return;
    }
    balance -= amount; spins++;
    if(AURUM){const _b=await AURUM.spin(amount);if(_b!=null)balance=_b;}
    const pos=((spins-1)%10)+1;
    // Фаза C: сцена и деньги от сервера; perLine подобран так, что сумма линий == серверному выигрышу.
    const o=AURUM?AURUM.outcome():null;
    const rawSumOf=sc=>sc.lines.reduce((s,l)=>s+Number(l.winAmount||0),0);
    let winIndex;
    if(o)winIndex=o.win>0?0:undefined;else winIndex=(r=>r<.14?0:r<.26?1:r<.36?2:r<.46?0:undefined)(Math.random());
    if(o&&o.win>0&&fixture.wins.length>1){
      let bi=0,bd=Infinity;
      fixture.wins.forEach((w,i)=>{const rs=rawSumOf(w);if(!(rs>0))return;const d=Math.abs(Math.log(o.win/(rs*(amount/10)/100)));if(d<bd){bd=d;bi=i}});
      winIndex=bi;
    }
    const scene=copy(winIndex===undefined?fixture.losses[(spins-1)%fixture.losses.length]:fixture.wins[winIndex]);
    let perLine=amount/10*(AURUM?AURUM.k():1);
    if(o&&o.win>0){const rs=rawSumOf(scene);if(rs>0)perLine=o.win*100/rs;}
    scene.lines.forEach(line => { line.winAmount=Math.round(line.winAmount*perLine/100); });
    pending=scene.lines.reduce((sum,line)=>sum+line.winAmount,0);
    remaining=pending?4:0; scene.gambles=remaining;
    reply(scene,pending?'gamble':'idle',pending);
    recent('spin',{spins,cost:amount,pending,balance,scene:winIndex===undefined?'loss':'win-'+(winIndex+1)});
  }
  function gamble(data) {
    if(!pending||remaining<=0)return;
    const choice=Number(data&&data.color);
    // Deliberately deterministic example: the same black card is shown each time.
    const card=0, won=choice===1;
    remaining--;
    if(won) {
      pending*=2;
      if(remaining===0) {const _w=pending;balance+=_w;lastWin=_w;pending=0;if(AURUM)AURUM.settle(_w);}
      reply({gameCommand:'gamble',card,gambles:remaining,jackpot:false}, remaining?'gamble':'idle',remaining?pending:lastWin);
    } else {
      pending=0;remaining=0;lastWin=0;
      reply({gameCommand:'gamble',card,gambles:0,jackpot:false},'idle',0);
    }
    recent('gamble',{choice,card,won,remaining,pending,balance});
  }
  window.addEventListener('message', ev => {
    if(ev.source!==frame.contentWindow||ev.origin!==location.origin||!ev.data||typeof ev.data!=='object')return;
    const m=ev.data;
    if(m.event!=='IntegratedProgress'&&m.event!=='GAEvent') recent('client-'+m.event,m.data||null);
    switch(m.event) {
      case 'IframeLoaded': {
        const show=copy(fixture.show);show.balance=balance;send(show);break;
      }
      case 'CompleteIntegration':send({command:'start'});break;
      case 'GameReady':ready=true;status.textContent='Локальный тест · результаты фиксированы';break;
      case 'bet':bet(m);break;
      case 'collect':collect();break;
      case 'gamble':gamble(m.data);break;
      case 'FailIntegration':status.textContent='Не удалось загрузить клиент. См. README_RU.md';break;
      case 'HideGame':status.textContent='Другие игры в этой сборке недоступны';break;
      case 'RequestFullscreenWanted':if(frame.requestFullscreen)frame.requestFullscreen().catch(()=>{});break;
      case 'exit':case 'Exit':location.href='index.html';break;
    }
  });
  // Read-only diagnostics: no external calls, sessions, balance editing or hidden live endpoints.
  Object.defineProperty(window,'__crownLab',{value:Object.freeze({getState:()=>({ready,balance,pending,remaining,spins,lastWin,events:copy(events)})})});
  fetch('offline/crown-fixtures.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Fixtures not found');return r.json()}).then(async x=>{fixture=x;if(AURUM){const _b=await AURUM.start();if(_b!=null)balance=_b;}frame.src='client/Mobile/game.html?'+params;}).catch(e=>{console.error(e);status.textContent='Ошибка загрузки локальных данных. См. README_RU.md';});
})();
