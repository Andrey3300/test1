/* AURUM sync: кошелёк сайта через /api/sync (демо-привязка баланса к игре). */
const AURUM_MULT=100;
const AURUM=(()=>{const AURUM_FETCH=window.fetch.bind(window),q=new URLSearchParams(location.search),cfg=window.__AURUM_GAME_CONFIG||{},token=q.get('__token')||cfg.token,site=q.get('__site')||cfg.site,game=q.get('__game')||cfg.game||'';
if(!token||!site)return null;let lastId=null,acc=0,K=1,FAIL=null,LOW=null,LIVE=false,O=null,cycle=null;
const H={'Content-Type':'application/json','Authorization':'Bearer '+token};
const toR=v=>Math.round((v/AURUM_MULT+Number.EPSILON)*100)/100;
const fromR=v=>Math.round(v*AURUM_MULT*100)/100;
const balanceOf=j=>j&&typeof j.balance==='number'?fromR(j.balance):null;
async function call(path,body){FAIL=null;LOW=null;try{const r=await AURUM_FETCH(site+path,body?{method:'POST',headers:H,body:JSON.stringify(body)}:{headers:H});if(!r.ok){FAIL=r.status;if(r.status===409){try{const ej=await r.json();if(ej&&ej.error==='insufficient_balance'&&Number.isFinite(Number(ej.balance)))LOW={balance:fromR(Number(ej.balance)),message:ej.message};}catch(_){}}return null}return await r.json()}catch(e){FAIL='net';return null}}
async function callRetry(path,body,retryNet=true){for(let a=0;a<3;a++){const j=await call(path,body);if(j!=null)return j;if(a<2&&((retryNet&&FAIL==='net')||FAIL===429)){await new Promise(r=>setTimeout(r,FAIL===429?(600+a*500):400));continue}return null}}
async function send(id,win){try{const j=await callRetry('/api/sync/settle',{id,win:toR(win)});if(!j&&LIVE)console.warn('[offline-bridge] settle failed: '+String(FAIL));return j&&typeof j.balance==='number'?fromR(j.balance):null}catch(e){console.warn('[offline-bridge] settle error: '+(e&&e.message||e));return null}}
/* Fortune Rabbit: платный раунд с фриспинами сервер держит «висящим», пока клиент не пройдёт
   все шаги по порядку и не вызовет finish; иначе следующий спин получает 409. */
const stepsOf=r=>Array.isArray(r&&r.rounds)?r.rounds.length-1:0;
async function walkCycle(n){let bal=null;
  while(cycle&&n>0&&cycle.done<cycle.last){n--;
    const j=await callRetry('/api/sync/rabbit/step',{id:cycle.id,step:++cycle.done});
    if(!j){cycle=null;return bal}
    bal=balanceOf(j)}
  if(cycle&&cycle.done>=cycle.last){const j=await callRetry('/api/sync/rabbit/finish',{id:cycle.id});if(j)bal=balanceOf(j);cycle=null}
  return bal}
function adoptCycle(r){cycle=r&&r.pending?{id:r.id,last:stepsOf(r.result),done:Number(r.progress)||0}:null;return cycle}
async function resumeCycle(){const j=await callRetry('/api/sync/start?game='+encodeURIComponent(game));
  return adoptCycle(j&&j.resume)?await walkCycle(Infinity):null}
return{k:()=>K,outcome:()=>O,insufficient:()=>LOW,fail:()=>FAIL,async start(){const j=await callRetry('/api/sync/start?game='+encodeURIComponent(game));if(j)LIVE=true;if(j&&typeof j.k==='number'&&j.k>0)K=j.k;if(j)O={win:j.win!=null?fromR(j.win):0,fs:!!j.fs};
  if(adoptCycle(j&&j.resume)){const b=await walkCycle(Infinity);if(b!=null)return b}
  return balanceOf(j)},
async spin(bet,extra){acc=0;LOW=null;let j=null;const body=Object.assign({game,bet:toR(bet)},extra||{});
  try{j=await callRetry('/api/sync/spin',body,false)}catch(e){FAIL='net'}
  if(j==null&&FAIL===409&&!LOW){await resumeCycle();try{j=await callRetry('/api/sync/spin',body,false)}catch(e){FAIL='net'}}
  if(!j){O=null;cycle=null;if(LIVE)console.warn('[offline-bridge] spin failed: '+String(FAIL));return null}
  if(j.error)console.warn('[offline-bridge] sync error: '+(j.message||JSON.stringify(j.error)));
  lastId=j.id!=null?j.id:null;if(typeof j.k==='number'&&j.k>0)K=j.k;
  const r=j.result||{};
  /* result — полный раунд сервера (поле, выигрышные ячейки, суммы по каждой линии). */
  O={win:j.win!=null?fromR(j.win):0,fs:!!(j.fs||r.fs),base:r.baseWin!=null?fromR(r.baseWin):null,feature:r.featureWin!=null?fromR(r.featureWin):null,result:r};
  adoptCycle(j);
  return balanceOf(j)},
async advance(n){return await walkCycle(n)},
/* Пока цикл фриспинов не закрыт, баланс приходит из ответа шага, а settle сравнивал бы
   частичный выигрыш с полным выигрышем раунда — поэтому в цикле он не вызывается. */
async settle(win){if(lastId==null||cycle)return null;acc=Math.round((acc+win)*100)/100;return send(lastId,acc)},
async settleAbs(win){if(lastId==null)return null;acc=win;return send(lastId,acc)}}})();
/* Fortune Rabbit bridge for the original KA client.
 * With a site token the bridge is a thin transport: every paid spin goes to the
 * site server first and the reply is built from the server's own round (grid,
 * winning cells, amounts), so the screen cannot disagree with the payout.
 * Without a token it stays a visual lab that replays the recorded fixtures.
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
  // `display` — баланс, который видит игрок. В серверном раунде с фриспинами сервер
  // начисляет весь раунд сразу, а на экране сумма растёт по мере раскрытия шагов
  // и сходится с серверной на последнем шаге.
  const state={balance:INITIAL,display:INITIAL,round:0,events:0,totalWager:0,totalWin:0,started:false,lastRequest:'',lastBet:0,lastWin:0,lastFixture:0,lastKind:'',feature:null,featureStep:0,pendingFeature:null,autoFeatureIndex:0,unsupported:0};
  const allowed=new Set(fixtures.start.cup);
  let syncP=null;
  const safeNum=(v,def=0)=>typeof v==='number'&&Number.isFinite(v)?v:def;
  const scale=(v,f)=>Math.round(safeNum(v)*f);
  const syncHeader=tokens=>{try{if(typeof window!=='undefined'&&typeof window.__AURUM_SYNC_HEADER==='function')window.__AURUM_SYNC_HEADER(tokens);else if(typeof window!=='undefined'&&window.parent&&window.parent!==window)window.parent.postMessage({type:'sim-balance',tokens:Number(tokens)},location.origin);}catch(_){}};
  const pushBalanceToClient=cents=>{try{if(typeof window!=='undefined'&&typeof window.postMessage==='function')window.postMessage({action:'BALANCE_UPDATE',value:Number(cents)},'*');}catch(_){}};
  const openLowBalanceModal=(betCents,msg)=>{
    if(typeof window==='undefined'||typeof window.__AURUM_SHOW_LOW_BALANCE!=='function')return;
    if(typeof document!=='undefined'&&document.getElementById('aurum-low-balance-modal'))return;
    syncHeader(state.display/100);
    window.__AURUM_SHOW_LOW_BALANCE({
      game:'07-fortune-rabbit-ka',balance:state.display/100,
      ...(Number.isFinite(betCents)&&betCents>0?{bet:betCents/100}:{}),
      ...(msg?{message:msg}:{}),
      preferParent:typeof window.parent!=='undefined'&&window.parent!==window,
      onTopup:b=>{state.balance=state.display=Math.round(Number(b)*100);syncHeader(state.display/100);pushBalanceToClient(state.display);}
    });
  };
  if(typeof window!=='undefined'&&typeof window.__AURUM_ON_BALANCE_SYNC==='function'){
    window.__AURUM_ON_BALANCE_SYNC(msg=>{
      const bal=Number(msg&&typeof msg==='object'?(msg.tokens??msg.balance):msg);
      if(!AURUM||state.feature||!Number.isFinite(bal))return;
      state.balance=state.display=Math.round(bal*100);
      pushBalanceToClient(state.display);
    });
  }
  if(typeof window!=='undefined'&&typeof window.addEventListener==='function'){
    window.addEventListener('message',ev=>{
      const d=ev&&ev.data;
      if(d&&typeof d==='object'&&d.event==='ERROR_ENCOUNTERED'&&Number(d.errorCode)===502&&AURUM){
        openLowBalanceModal(state.lastBet||undefined);
      }
    });
  }
  // Стабильный requestId платного спина: повтор того же запроса не списывает ставку дважды.
  const newRequestId=()=>'rb'+Date.now().toString(36)+Math.random().toString(36).slice(2,10);
  let pendingReqId=null;
  const makeStart=()=>{
    let response=clone(fixtures.start); response.bl=state.balance;
    response.un='LOCAL';response.si='LOCAL-SESSION';response.lgn='Fortune Rabbit Lock 2 Spin';
    const m=response.sgr&&response.sgr.lsd;
    if(m){m.sid=0;m.tid='LOCAL-INITIAL';m.obb=state.balance;m.pbb=state.balance;m.cps=2;m.twg=60;m.tw=0;m.tsb=0;m.tsw=0}
    state.started=true;state.display=state.balance;return response;
  };
  const adjustAlt=(a,f)=>{
    if(!a||typeof a!=='object')return;
    for(const k of ['sw','tw'])if(typeof a[k]==='number')a[k]=scale(a[k],f);
    if(Array.isArray(a.swi))a.swi=a.swi.map(x=>scale(x,f));
  };
  // ---- Ответ сервера → формат клиента KA ---------------------------------------
  // Клиент KA не считает выигрыш: он показывает поле, подсвеченные ячейки и суммы
  // ровно так, как их прислал сервер. Записанные сцены остаются только в режиме без
  // сервера (нет __token/__site); при живом сервере ответ всегда строится из его раунда.
  const COIN_FACE_WEIGHTS=[5415,2405,935,110,600,70,20,20,15,880,75,200,20,150,78,5,1,1];
  const COIN_WEIGHT_TOTAL=COIN_FACE_WEIGHTS.reduce((a,b)=>a+b,0);
  // Монета в модели сервера — обычный блокирующий символ без номинала (id 33 на ленте).
  // Клиент рисует монету с номиналом, поэтому номинал выбирается здесь тем же
  // распределением, что и у самого клиента для лент. На выплату он не влияет.
  const coinFace=()=>{let r=Math.random()*COIN_WEIGHT_TOTAL;for(let i=0;i<COIN_FACE_WEIGHTS.length;i++){r-=COIN_FACE_WEIGHTS[i];if(r<0)return 14+i}return 31};
  const isInt=v=>Number.isInteger(v);
  const maskOf=cells=>{let m=0;for(const c of cells){if(!isInt(c)||c<0||c>17)throw new Error('Invalid Rabbit win cell');m|=1<<c}return m};
  const checkGrid=grid=>{
    if(!Array.isArray(grid)||grid.length!==18)throw new Error('Invalid Rabbit server grid');
    for(const v of grid)if(!isInt(v)||v<0||(v>12&&v!==33))throw new Error('Unknown Rabbit server symbol '+v);
  };
  const wireGrid=(grid,faces)=>grid.map((v,i)=>{if(v!==33)return v;if(faces[i]==null)faces[i]=coinFace();return faces[i]});
  const centsOf=v=>{if(typeof v!=='number'||!Number.isFinite(v)||Math.abs(v-Math.round(v))>1e-9)throw new Error('Rabbit server amount is not whole cents');return Math.round(v)};
  // Весь раунд сервера проверяется до показа: ставка, порядок шагов, суммы по линиям,
  // итог раунда и выплаченная кошельком сумма должны сходиться до цента.
  // Суммы AURUM (o.win/base/feature) уже в центах, как и поля результата *Cents.
  const serverRoundOf=(o,debitCents)=>{
    const r=o&&o.result;
    if(!r||r.game!=='07-fortune-rabbit-ka'||!Array.isArray(r.rounds)||!r.rounds.length)throw new Error('Fortune Rabbit server result is missing');
    if(!isInt(r.betCents)||r.betCents!==debitCents)throw new Error('Fortune Rabbit server stake mismatch');
    const spins=r.rounds.map(rd=>{
      if(!rd||(rd.mode!=='base'&&rd.mode!=='free')||!Array.isArray(rd.steps)||rd.steps.length!==1)throw new Error('Unexpected Rabbit round shape');
      const st=rd.steps[0];
      if(!st||!Array.isArray(st.wins)||!isInt(st.winCents)||st.winCents<0||!isInt(st.multiplier)||st.multiplier<1||!isInt(st.nudge)||st.nudge<0||st.nudge>31)throw new Error('Unexpected Rabbit step shape');
      checkGrid(st.grid);checkGrid(st.display);
      if(st.display.some((v,i)=>v!==st.grid[i]&&v!==0))throw new Error('Unexpected Rabbit nudge board');
      if(st.wins.some(w=>!w||!isInt(w.winCents)||w.winCents<0||!Array.isArray(w.cells)||typeof w.scatter!=='boolean'))throw new Error('Unexpected Rabbit win shape');
      for(const w of st.wins)maskOf(w.cells);
      if(st.wins.reduce((n,w)=>n+w.winCents,0)!==st.winCents||st.winCents!==rd.winCents)throw new Error('Rabbit step wins do not add up');
      return {mode:rd.mode,grid:st.grid,display:st.display,nudge:st.nudge,multiplier:st.multiplier,wins:st.wins,winCents:st.winCents};
    });
    if(spins[0].mode!=='base'||spins.slice(1).some(s=>s.mode!=='free'))throw new Error('Unexpected Rabbit round order');
    const base=spins[0].winCents,feature=spins.slice(1).reduce((n,s)=>n+s.winCents,0);
    if(!isInt(r.baseWinCents)||!isInt(r.featureWinCents)||!isInt(r.totalWinCents)||base!==r.baseWinCents||feature!==r.featureWinCents||base+feature!==r.totalWinCents)throw new Error('Rabbit round total mismatch');
    if(centsOf(o.win)!==r.totalWinCents||centsOf(o.base)!==r.baseWinCents||centsOf(o.feature)!==r.featureWinCents)throw new Error('Rabbit paid amount differs from the round');
    const awarded=r.fs?r.fs.awarded:0;
    if(!isInt(awarded)||awarded<0||spins.length!==1+awarded||(awarded>0)!==!!r.fs)throw new Error('Rabbit free-spin count mismatch');
    return {spins,awarded,total:r.totalWinCents,base,feature};
  };
  const blankMd=()=>({sel:5,cps:0,ncps:0,atb:0,v:true,fs:false,twg:0,swm:0,sw:0,swu:0,tw:0,fsw:0,fsr:0,sm:[0,1,-1,0,...new Array(39).fill(0)],acb:0,tfw:0,st:[],swi:[0,0,0,0,0],snm:[0,0,0,0,0],ssm:[0,0,0,0,0],dn:0.01,nd:0.01,pwa:0,xjp:0});
  // Один шаг раунда в формате KA: `st` — выпавшее поле, `as` — поле после раскрытия
  // дикого барабана (клиент рисует его вместо `st`), `swi/snm/ssm` — выигрыши по
  // символам (сумма, множитель, маска ячеек), `sw/swm/swu` — скаттер, `tw` — итог шага.
  // Ячейка в масках — это индекс в `st` (0..17); так их читает клиент (Dc/nc в fortunerabbit.js).
  const serverReply=(spin,index,awarded,cumulative)=>{
    const md=blankMd(),free=index>0,inFeature=free||awarded>0;
    const faces=new Array(18).fill(null);
    md.st=wireGrid(spin.grid,faces);
    // `as` — поле после раскрытия дикого барабана; клиент рисует его вместо `st`.
    // Сервер шлёт его на каждом спине, где на барабане есть дикий символ (sm[3]).
    if(spin.nudge)md.as=[{swm:0,sw:0,swu:0,fsw:0,st:wireGrid(spin.display,faces),tw:0}];
    const lines=spin.wins.filter(w=>!w.scatter),scatters=spin.wins.filter(w=>w.scatter);
    if(scatters.length>1)throw new Error('Unexpected Rabbit scatter wins');
    if(lines.length){md.swi=lines.map(w=>w.winCents);md.snm=lines.map(()=>spin.multiplier);md.ssm=lines.map(w=>maskOf(w.cells));}
    // Скаттеры: `swm` — их ячейки, всегда когда они есть на поле (и без выигрыша),
    // `sw` — выигрыш по ним, `swu` — множитель шага, пока есть скаттеры, иначе 0.
    const scatterCells=[];for(let i=0;i<18;i++)if(spin.grid[i]===12)scatterCells.push(i);
    if(scatters.length){if(scatters[0].cells.length!==scatterCells.length)throw new Error('Rabbit scatter cells mismatch');md.sw=scatters[0].winCents;}
    if(scatterCells.length){md.swm=maskOf(scatterCells);md.swu=spin.multiplier;}
    md.tw=spin.winCents;
    md.sm[1]=spin.multiplier;md.sm[3]=spin.nudge;md.sm[4]=inFeature?1:0;
    md.acb=inFeature?1:0;md.fs=free;md.fsw=free?0:awarded;md.fsr=free?awarded-index:awarded;md.tfw=cumulative;
    return {e:false,ec:0,md,cps:fixtures.spins[0].cps};
  };
  const makeSpin=async req=>{
    const cps=Number(req.cps),sel=Number(req.sel),dn=Number(req.dn);
    if(!state.started||!allowed.has(cps)||sel!==5||Math.abs(dn-0.01)>1e-10||Number(req.atb||0)!==0)return {e:true,ec:100,es:'Invalid local test stake'};
    const active=state.feature,spinCost=30*cps;
    if(active&&cps!==active.cps)return {e:true,ec:100,es:'Feature stake cannot change'};
    const debit=active?0:spinCost;
    const hasLowUI=typeof window!=='undefined'&&typeof window.__AURUM_SHOW_LOW_BALANCE==='function';
    if(state.balance<debit){
      if(hasLowUI&&AURUM){
        syncHeader(state.display/100);
        window.__AURUM_SHOW_LOW_BALANCE({game:'07-fortune-rabbit-ka',balance:state.display/100,bet:debit/100,onTopup:b=>{state.balance=state.display=Math.round(Number(b)*100);syncHeader(state.display/100);}});
      }
      return {e:true,ec:100,es:'Insufficient fictional credits',cr:state.display};
    }
    let out,kind,index=0,round=null,recorded=false,shown=0;
    if(active&&active.round){
      // Шаг серверного раунда: поле и суммы — из результата сервера, шаги идут по порядку.
      const step=active.round.spins[active.next];
      if(!step)throw new Error('Invalid server feature state');
      index=active.next;state.featureStep=index;round=active.round;
      shown=round.spins.slice(1,index+1).reduce((n,s)=>n+s.winCents,0);
      out=serverReply(step,index,round.awarded,shown);
      kind='server-free-step';
      active.next++;
      const lastStep=active.next>=round.spins.length;
      if(lastStep)state.feature=null;
      // Серверный раунд с фриспинами идёт шаг за шагом; последний шаг закрывает цикл.
      const _b=await AURUM.advance(lastStep?Infinity:1);
      if(_b==null)return {e:true,ec:100,es:'Fortune Rabbit step failed'};
      state.balance=_b;
    }else if(active){
      // Записанная сцена (только без сервера).
      const sequence=fixtures.features[active.name];
      if(!sequence||active.next>=sequence.length)throw new Error('Invalid local feature state');
      index=active.next;out=clone(sequence[index]);kind=active.name+'-step';recorded=true;
      state.featureStep=index;active.next++;
      if(active.next===sequence.length)state.feature=null;
    }else if(AURUM){
      // Платный спин: сначала сервер, затем показ его результата. Записанной сцены здесь
      // быть не может — иначе экран разойдётся с выплатой.
      if(!pendingReqId)pendingReqId=newRequestId();
      const _b=await AURUM.spin(debit,{requestId:pendingReqId});
      const low=AURUM.insufficient&&AURUM.insufficient();
      const failStatus=AURUM.fail&&AURUM.fail();
      if(_b==null){
        if(low||(typeof failStatus==='number'&&failStatus>=400&&failStatus<500&&failStatus!==409&&failStatus!==429))pendingReqId=null;
        if(low){
          state.balance=state.display=low.balance;
          syncHeader(state.display/100);
          openLowBalanceModal(debit,low.message);
          return {e:true,ec:502,es:low.message||'Insufficient balance',cr:state.display};
        }
        return {e:true,ec:100,es:'Fortune Rabbit server spin failed'};
      }
      pendingReqId=null;
      state.balance=_b;
      try{
        round=serverRoundOf(AURUM.outcome(),debit);
        out=serverReply(round.spins[0],0,round.awarded,0);
      }catch(err){
        console.warn('[rabbit-bridge] server round rejected: '+(err&&err.message||err));
        return {e:true,ec:100,es:'Fortune Rabbit server round is invalid'};
      }
      state.pendingFeature=null;state.round++;state.featureStep=0;
      kind=round.awarded?'server-free-trigger':'server-base';
      if(round.awarded)state.feature={name:'free',round,next:1,cps};
    }else{
      // Без сервера: записанные сцены (визуальная лаборатория).
      let name=state.pendingFeature;
      if(!name&&Math.random()<1/120){name=AUTO_ORDER[state.autoFeatureIndex%AUTO_ORDER.length];state.autoFeatureIndex++}
      state.pendingFeature=null;state.round++;state.featureStep=0;
      if(name){out=clone(fixtures.features[name][0]);kind=name+'-trigger';recorded=true;state.feature={name,next:1,cps};}
      else{index=Math.floor(Math.random()*fixtures.spins.length);out=clone(fixtures.spins[index]);kind='base';recorded=true;}
    }
    const md=out.md;
    if(recorded){
      // Сцены записаны при twg=60 (cps 2): деньги пересчитываются под ставку.
      // `fsw`, `fsr`, `acb`, `sm`, `st` and masks are counts/symbol data, not money.
      const factor=cps/2;
      for(const k of ['twg','sw','tw','tfw','pwa'])if(typeof md[k]==='number')md[k]=scale(md[k],factor);
      if(Array.isArray(md.swi))md.swi=md.swi.map(x=>scale(x,factor));
      if(Array.isArray(md.as))md.as.forEach(a=>adjustAlt(a,factor));
      state.balance=state.balance-debit+safeNum(md.tw);
    }
    const win=safeNum(md.tw);
    state.events++;state.totalWager+=debit;state.totalWin+=win;
    // Баланс на экране: сервер начисляет весь раунд сразу, поэтому до последнего шага
    // фриспинов на экране не хватает ещё не показанных выигрышей.
    state.display=state.balance-(round?round.feature-shown:0);
    // Сверка с сервером — один раз на весь раунд, после последнего шага.
    if(round&&!state.feature&&round.total>0)syncP=AURUM.settleAbs(round.total).then(_s=>{if(_s!=null){state.balance=_s;state.display=state.balance;}}).catch(()=>{});
    state.lastBet=debit;state.lastWin=win;state.lastFixture=recorded&&kind==='base'?index+1:0;state.lastKind=kind;
    md.sid=state.events;md.tid='LOCAL-'+state.events;md.sdt='';md.rd=0;
    md.cps=cps;md.sel=5;md.dn=0.01;md.nd=0.01;md.twg=spinCost;md.obb=state.display;md.pbb=state.display-win-debit;
    md.tsw=state.totalWin;md.tsb=state.totalWager;
    out.sid=state.events;out.pcr=state.display-win;out.cr=state.display;out.e=false;out.ec=0;
    return out;
  };
  const answer=async(url,body)=>{
    let request={};try{request=JSON.parse(body||'{}')}catch(_){return {e:true,ec:1}}
    const path=url.pathname;state.lastRequest=path;
    if(path.endsWith('/rmp/startGame'))return makeStart();
    if(path.endsWith('/command/preconfig'))return {e:false,ec:0,pc:{}};
    if(path.endsWith('/command/selectGame'))return clone(fixtures.start.sgr);
    if(path.endsWith('/command/spin'))return makeSpin(request);
    if(path.endsWith('/command/ping'))return {e:false,ec:0,v:state.display,pg:[],pp:{}};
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
          if(AURUM&&!AURUM.booted){const _b=await AURUM.start();if(_b==null)throw new Error('Fortune Rabbit server unavailable');AURUM.booted=true;state.balance=_b;state.display=_b;syncHeader(state.display/100);}
          if(syncP){try{await syncP}catch(_){}syncP=null;}
          let res=await answer(url,body);
          if(syncP){try{await syncP}catch(_){}syncP=null;
            // Баланс в ответе — тот, что на экране (state.display), с тем же шагом pcr = cr - tw.
            if(res&&typeof res.cr==='number'){const w=res.md&&typeof res.md.tw==='number'?res.md.tw:0;res.cr=state.display;res.pcr=state.display-w;if(res.md)res.md.obb=state.display;}
            else if(res&&typeof res.v==='number')res.v=state.display;
            else if(res&&typeof res.bl==='number')res.bl=state.display;}
          if(AURUM&&url&&(url.pathname.endsWith('/command/spin')||url.pathname.endsWith('/rmp/startGame')))syncHeader(state.display/100);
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
    // Ручной выбор сцены — только визуальная лаборатория без сервера: при живом сервере
    // показывается его раунд, и подменить его записанной сценой нельзя.
    selectFeature:name=>{
      if(AURUM||state.feature||!state.started||!(name===null||name==='coin'||name==='free'))return false;
      state.pendingFeature=name;return true;
    }
  };
})();
