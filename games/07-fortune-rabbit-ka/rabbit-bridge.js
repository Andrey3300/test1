/* AURUM sync: кошелёк сайта через /api/sync (демо-привязка баланса к игре). */
const AURUM_MULT=100;
const AURUM=(()=>{const AURUM_FETCH=window.fetch.bind(window),q=new URLSearchParams(location.search),cfg=window.__AURUM_GAME_CONFIG||{},token=q.get('__token')||cfg.token,site=q.get('__site')||cfg.site,game=q.get('__game')||cfg.game||'';
if(!token||!site)return null;let lastId=null,acc=0,K=1,FAIL=null,LIVE=false;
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
/* Fortune Rabbit visual test: deterministic local responses, never real money.
 * Intercepts only the original KA client's game API XHR. Static assets use the
 * browser's native XHR and are served locally. No original server or RNG. */
(() => {
  'use strict';
  const fixtures=window.__KA_RABBIT_FIXTURES;
  if(!fixtures || !fixtures.start || !Array.isArray(fixtures.spins) || !Array.isArray(fixtures.features?.coin) || !Array.isArray(fixtures.features?.free)) throw new Error('Local Fortune Rabbit fixtures are missing');
  const clone=x=>JSON.parse(JSON.stringify(x));
  const INITIAL=1000000; // 10,000.00 fictional USD credits, in cents.
  const AUTO_INTERVAL=20, AUTO_ORDER=['coin','free'];
  // `round` counts paid spins; feature steps are counted separately in `events`.
  const state={balance:INITIAL,round:0,events:0,totalWager:0,totalWin:0,started:false,lastRequest:'',lastBet:0,lastWin:0,lastFixture:0,lastKind:'',feature:null,featureStep:0,pendingFeature:null,autoFeatureIndex:0,unsupported:0};
  const allowed=new Set(fixtures.start.cup);
  let syncP=null;
  const safeNum=(v,def=0)=>typeof v==='number'&&Number.isFinite(v)?v:def;
  const scale=(v,f)=>Math.round(safeNum(v)*f);
  const makeStart=()=>{
    let response=clone(fixtures.start); response.bl=state.balance;
    response.un='LOCAL';response.si='LOCAL-SESSION';response.lgn='Fortune Rabbit Lock 2 Spin';
    const m=response.sgr&&response.sgr.lsd;
    if(m){m.sid=0;m.tid='LOCAL-INITIAL';m.obb=state.balance;m.pbb=state.balance;m.cps=2;m.twg=60;m.tw=0;m.tsb=0;m.tsw=0}
    state.started=true;return response;
  };
  const adjustAlt=(a,f)=>{
    if(!a||typeof a!=='object')return;
    for(const k of ['sw','tw'])if(typeof a[k]==='number')a[k]=scale(a[k],f);
    if(Array.isArray(a.swi))a.swi=a.swi.map(x=>scale(x,f));
  };
  const makeSpin=async req=>{
    const cps=Number(req.cps),sel=Number(req.sel),dn=Number(req.dn);
    if(!state.started||!allowed.has(cps)||sel!==5||Math.abs(dn-0.01)>1e-10||Number(req.atb||0)!==0)return {e:true,ec:100,es:'Invalid local test stake'};
    const active=state.feature,spinCost=30*cps;
    if(active&&cps!==active.cps)return {e:true,ec:100,es:'Feature stake cannot change'};
    const debit=active?0:spinCost;
    if(state.balance<debit)return {e:true,ec:100,es:'Insufficient fictional credits'};
    let out,kind,index=0,o=null,spunNow=false;
    if(active){
      const sequence=fixtures.features[active.name];
      if(!sequence||active.next>=sequence.length)throw new Error('Invalid local feature state');
      index=active.next;out=clone(sequence[index]);kind=active.name+'-step';
      state.featureStep=index;active.next++;
      if(active.next===sequence.length)state.feature=null;
    }else{
      const paid=state.round+1;
      let name=state.pendingFeature;
      // Фаза C: серверный спин вызывается ДО выбора сцены; o.fs -> фича, o.win -> ближайший базовый спин.
      if(AURUM&&debit>0){const _b=await AURUM.spin(debit);if(_b!=null)state.balance=_b;spunNow=true;}
      if(AURUM&&spunNow)o=AURUM.outcome();
      if(!name&&o){if(o.fs){name=AUTO_ORDER[state.autoFeatureIndex%AUTO_ORDER.length];state.autoFeatureIndex++}}
      else if(!name&&Math.random()<1/120){name=AUTO_ORDER[state.autoFeatureIndex%AUTO_ORDER.length];state.autoFeatureIndex++}
      state.pendingFeature=null;state.round=paid;state.featureStep=0;
      if(name){out=clone(fixtures.features[name][0]);kind=name+'-trigger';state.feature={name,next:1,cps};}
      else if(o){
        index=0;
        if(o.win>0){let bd=Infinity;fixtures.spins.forEach((sp,i)=>{const raw=safeNum(sp.md&&sp.md.tw);if(!(raw>0))return;const disp=raw*cps/2;const d=Math.abs(Math.log(o.win/disp));if(d<bd){bd=d;index=i}});}
        else{const li=fixtures.spins.findIndex(sp=>safeNum(sp.md&&sp.md.tw)===0);index=li>=0?li:Math.floor(Math.random()*fixtures.spins.length);}
        out=clone(fixtures.spins[index]);kind='base';
      }
      else{index=Math.floor(Math.random()*fixtures.spins.length);out=clone(fixtures.spins[index]);kind='base';}
    }
    const md=out.md;
    let factor=cps/2*(AURUM?AURUM.k():1);
    if(o&&o.win>0){const rawTw=safeNum(md.tw);if(rawTw>0)factor=o.win/rawTw;}
    // `fsw`, `fsr`, `acb`, `sm`, `st` and masks are counts/symbol data, not money.
    for(const k of ['twg','sw','tw','tfw','pwa'])if(typeof md[k]==='number')md[k]=scale(md[k],factor);
    if(Array.isArray(md.swi))md.swi=md.swi.map(x=>scale(x,factor));
    if(Array.isArray(md.as))md.as.forEach(a=>adjustAlt(a,factor));
    const before=state.balance,afterDebit=before-debit,win=safeNum(md.tw);
    state.events++;state.totalWager+=debit;state.totalWin+=win;state.balance=afterDebit+win;
    if(AURUM&&win>0)syncP=AURUM.settle(win).then(_s=>{if(_s!=null)state.balance=_s;}).catch(()=>{});
    state.lastBet=debit;state.lastWin=win;state.lastFixture=kind==='base'?index+1:0;state.lastKind=kind;
    md.sid=state.events;md.tid='LOCAL-'+state.events;md.sdt='';md.rd=0;
    md.cps=cps;md.sel=5;md.dn=0.01;md.nd=0.01;md.twg=spinCost;md.obb=state.balance;md.pbb=before;
    md.tsw=state.totalWin;md.tsb=state.totalWager;
    out.sid=state.events;out.pcr=afterDebit;out.cr=state.balance;out.e=false;out.ec=0;
    return out;
  };
  const answer=async(url,body)=>{
    let request={};try{request=JSON.parse(body||'{}')}catch(_){return {e:true,ec:1}}
    const path=url.pathname;state.lastRequest=path;
    if(path.endsWith('/rmp/startGame'))return makeStart();
    if(path.endsWith('/command/preconfig'))return {e:false,ec:0,pc:{}};
    if(path.endsWith('/command/selectGame'))return clone(fixtures.start.sgr);
    if(path.endsWith('/command/spin'))return makeSpin(request);
    if(path.endsWith('/command/ping'))return {e:false,ec:0,v:state.balance,pg:[],pp:{}};
    if(path.endsWith('/rmp/endSession'))return {e:false,ec:0};
    if(path.endsWith('/rmp/gameRecall'))return {e:false,ec:0,s:[]};
    state.unsupported++;
    return {e:true,ec:1,es:'Not implemented in visual test'};
  };
  // Preserve native XHR for Cocos asset loading. For the known game API,
  // expose a native-shaped object backed by a local, asynchronous response.
  const NativeXHR=window.XMLHttpRequest;
  function LocalXHR(){
    const x=new NativeXHR();let fake=false,url=null,async=true,ready=0,status=0,responseText='',method='';
    const open=x.open.bind(x),send=x.send.bind(x),setHeader=x.setRequestHeader.bind(x),getHeader=x.getResponseHeader.bind(x),getHeaders=x.getAllResponseHeaders.bind(x),abort=x.abort.bind(x);
    const props=()=>{
      for(const [k,get] of Object.entries({readyState:()=>ready,status:()=>status,statusText:()=>status===200?'OK':'',responseText:()=>responseText,response:()=>responseText,responseURL:()=>url?location.origin+url.pathname:''})){
        Object.defineProperty(x,k,{configurable:true,get});
      }
    };
    const clearProps=()=>{for(const k of ['readyState','status','statusText','responseText','response','responseURL'])try{delete x[k]}catch(_){}};
    x.open=function(m,u,a=true,...rest){
      const raw=String(u); const apiPath=raw.match(/^(?:https?:\/\/[^/?#]+)?(\/kaga\/[^?#]*)/i);
      try{url=new URL(raw,location.href)}catch(_){url=apiPath?{pathname:apiPath[1]}:null}
      fake=!!apiPath && String(m).toUpperCase()==='POST';
      if(!fake){
        clearProps();
        // Original shared audio is referenced as M4A, which some Chromium builds
        // cannot decode. The provider's original MP3 alternatives are fetched
        // and served locally instead; Cocos keeps its original cache key.
        const mp3=String(m).toUpperCase()==='GET' && /(?:^|\/)res\/sfx\/[^?#]+\.m4a(?:[?#]|$)/i.test(raw) ? raw.replace(/\.m4a(?=([?#]|$))/i,'.mp3') : raw;
        return open(m,mp3,a,...rest)
      }
      method=String(m);async=a!==false;ready=1;status=0;responseText='';props();
      x.dispatchEvent(new Event('readystatechange'));
    };
    x.setRequestHeader=function(k,v){if(!fake)return setHeader(k,v)};
    x.getResponseHeader=function(k){if(!fake)return getHeader(k);return status===200&&String(k).toLowerCase()==='content-type'?'application/json':null};
    x.getAllResponseHeaders=function(){return fake?(status===200?'content-type: application/json\r\n':''):getHeaders()};
    x.abort=function(){if(!fake)return abort();ready=0;status=0};
    x.send=function(body){
      if(!fake)return send(body);
      const dispatch=async()=>{
        try{
          if(AURUM&&!AURUM.booted){AURUM.booted=true;const _b=await AURUM.start();if(_b!=null)state.balance=_b;}
          if(syncP){try{await syncP}catch(_){}syncP=null;}
          let res=await answer(url,body);
          if(syncP){try{await syncP}catch(_){}syncP=null;
            if(res&&typeof res.cr==='number'){const w=res.md&&typeof res.md.tw==='number'?res.md.tw:0;res.cr=state.balance;res.pcr=state.balance-w;if(res.md)res.md.obb=state.balance;}
            else if(res&&typeof res.v==='number')res.v=state.balance;
            else if(res&&typeof res.bl==='number')res.bl=state.balance;}
          responseText=JSON.stringify(res);status=200;ready=4;
          x.dispatchEvent(new Event('readystatechange'));x.dispatchEvent(new Event('load'));x.dispatchEvent(new Event('loadend'));
        }catch(err){status=0;ready=4;x.dispatchEvent(new Event('readystatechange'));x.dispatchEvent(new Event('error'));}
      };
      if(async)setTimeout(()=>{dispatch()},0);
      else{try{responseText=JSON.stringify(answer(url,body));status=200;ready=4;x.dispatchEvent(new Event('readystatechange'));x.dispatchEvent(new Event('load'));x.dispatchEvent(new Event('loadend'));}catch(err){status=0;ready=4;x.dispatchEvent(new Event('readystatechange'));x.dispatchEvent(new Event('error'));}}
    };
    return x;
  }
  // KA-клиент открывает WebSocket на внешний pmltest.kaga88.com: при недоступности
  // сети он показывает «Network Disconnected». Погашаем: локальный сокет без сети —
  // открывается сразу, ошибок/закрытий нет, игровые данные идут через /kaga/ XHR.
  {
    class LocalWS extends EventTarget{
      constructor(url){
        super();
        this.url=String(url);this.protocol='';this.binaryType='blob';
        this.bufferedAmount=0;this.extensions='';
        this.readyState=0;this.CONNECTING=0;this.OPEN=1;this.CLOSING=2;this.CLOSED=3;
        console.warn('[rabbit-bridge] WebSocket blocked (offline): '+this.url);
        setTimeout(()=>{
          if(this.readyState!==0)return;
          this.readyState=1;
          const ev=new Event('open');
          this.dispatchEvent(ev);
          const f=this.onopen;if(typeof f==='function')f.call(this,ev);
        },0);
      }
      emit(type,ev){this.dispatchEvent(ev);const f=this['on'+type];if(typeof f==='function')f.call(this,ev);}
      send(){if(this.readyState!==1)throw new DOMException('Not open','InvalidStateError');}
      close(){
        if(this.readyState>=2)return;
        this.readyState=3;
        const ev=new CloseEvent('close',{code:1000,reason:'offline',wasClean:true});
        this.emit('close',ev);
      }
    }
    LocalWS.CONNECTING=0;LocalWS.OPEN=1;LocalWS.CLOSING=2;LocalWS.CLOSED=3;
    window.WebSocket=LocalWS;
  }
  Object.setPrototypeOf(LocalXHR,NativeXHR);LocalXHR.prototype=NativeXHR.prototype;
  window.XMLHttpRequest=LocalXHR;
  window.__rabbitLocal={
    snapshot:()=>clone(state),fixtureCount:fixtures.spins.length,
    selectFeature:name=>{
      if(state.feature||!state.started||!(name===null||name==='coin'||name==='free'))return false;
      state.pendingFeature=name;return true;
    }
  };
})();
