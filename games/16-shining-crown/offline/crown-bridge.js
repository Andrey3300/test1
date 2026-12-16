/* Crown recorded-scene model. Server wallet is authoritative; no fitted scenes,
   random client outcomes, implicit top-up, gamble or jackpot implementation. */
(()=>{
 'use strict';
 const frame=document.getElementById('game-frame'),status=document.getElementById('status'),q=new URLSearchParams(location.search),cfg=window.__AURUM_GAME_CONFIG||{};
 const token=q.get('__token')||cfg.token,site=q.get('__site')||cfg.site,game='16-shining-crown',nativeFetch=window.fetch.bind(window),copy=x=>JSON.parse(JSON.stringify(x));
 const state={ready:false,balance:0,displayBalance:0,spins:0,lastWin:0,lastId:null,events:[],failed:false};let fixture,pendingRequest=null,busy=false,lastFrame=null;
 const params=new URLSearchParams({gin:'831',engine:'SingleBaseSlot',fullHD:'undefined',buildTimestamp:'local',pixiVersion:'v4',supportTallDevice:'undefined',isUsingSingleCodeBase:'true',shouldNotUsePixiResolution:'false',shouldRoundPixels:'true'});
 const recent=(event,data)=>{state.events.push({event,data});if(state.events.length>30)state.events.shift();};
 function syncHeader(tokens,nonce){
  try{
   if(typeof window!=='undefined'&&typeof window.__AURUM_SYNC_HEADER==='function')window.__AURUM_SYNC_HEADER(tokens,nonce);
   else if(typeof window!=='undefined'&&window.parent&&window.parent!==window)window.parent.postMessage({type:'sim-balance',tokens:Number(tokens),nonce},location.origin);
  }catch(_){}
 }
 const send=data=>frame.contentWindow.postMessage({id:'EventForGame',data},location.origin);
 function openCrownLow(betCents,msg){
  syncHeader(state.displayBalance/100);
  if(typeof window==='undefined'||typeof window.__AURUM_SHOW_LOW_BALANCE!=='function')return;
  if(typeof document!=='undefined'&&document.getElementById('aurum-low-balance-modal'))return;
  window.__AURUM_SHOW_LOW_BALANCE({
   game,
   balance:state.displayBalance/100,
   ...(Number.isFinite(betCents)&&betCents>0?{bet:betCents/100}:{}),
   ...(msg?{message:msg}:{}),
   onTopup:b=>{
    state.balance=state.displayBalance=Math.round(Number(b)*100);
    syncHeader(state.displayBalance/100);
    if(state.ready&&frame?.contentWindow)send({command:'balance',balance:state.displayBalance});
   }
  });
 }
 if(typeof window!=='undefined'&&typeof window.__AURUM_ON_BALANCE_SYNC==='function'){
  window.__AURUM_ON_BALANCE_SYNC(msg=>{
   const bal=Number(msg&&typeof msg==='object'?(msg.tokens??msg.balance):msg);
   if(state.failed||busy||!Number.isFinite(bal))return;
   state.balance=Math.round(bal*100);state.displayBalance=state.balance;
   if(state.ready&&frame?.contentWindow)send({command:'balance',balance:state.displayBalance});
  });
 }
 function fail(){state.failed=true;status.textContent='Shining Crown request failed. Please reload the game from the catalog.';if(document.getElementById('crown-error'))return;const el=document.createElement('div');el.id='crown-error';el.setAttribute('role','alert');el.style.cssText='position:fixed;z-index:999999;inset:20% 8%;padding:24px;background:#221817;color:white;border:2px solid #ffad57;font:18px sans-serif';el.textContent='Unable to complete the Shining Crown request. Open the game from the catalog and check your credit balance.';document.body.append(el);}
 async function call(path,body){const r=await nativeFetch(site+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},...(body?{body:JSON.stringify(body)}:{})});if(!r.ok){const j=await r.json().catch(()=>({}));throw Object.assign(Error('Crown sync '+r.status),{status:r.status,code:j.error,balance:j.balance,serverMessage:j.message});}return r.json();}
 async function retry(path,body){for(let a=0;a<3;a++){try{return await call(path,body);}catch(e){if(a<2&&(!e.status||e.status===429||e.status>=500)){if(e.status===429)await new Promise(res=>setTimeout(res,600+a*500));continue;}throw e;}}}
 async function bet(m){
  if(busy||state.failed)return;busy=true;
  try{
   const amount=m.bet,d=m.data||{};if(typeof amount!=='number'||!Number.isSafeInteger(amount)||amount<=0||d.lines!==10||!Number.isSafeInteger(d.denomination))throw Error('Invalid native Crown bet');
   const hasLowUI=typeof window!=='undefined'&&typeof window.__AURUM_SHOW_LOW_BALANCE==='function';
   const crownLow=msg=>{
    const baseComplex=copy((lastFrame||fixture?.losses?.[0]||{})?.complex||{gameCommand:'bet',expand:[],lines:[],reels:[0,3,1,1,1,1,3,2,1,8,1,2,2,2,5,0,3,1,1,2,4,4,4,4,6],scatters:[],jackpot:false,gambles:0,freespins:0,specialExpand:[]});
    Object.assign(baseComplex,{gameCommand:'bet',lines:[],scatters:[],expand:[],gambles:0,freespins:0,jackpot:false,specialExpand:[]});
    send({command:'bet',complex:baseComplex,msg:'success',state:'idle',winAmount:0,balance:state.displayBalance,gameNumber:''});
    openCrownLow(amount,msg);
   };
   if(hasLowUI&&amount>state.displayBalance){crownLow();return;}
   if(!pendingRequest)pendingRequest={game,bet:amount/100,lines:d.lines,denomination:d.denomination,requestId:'crown_'+crypto.randomUUID().replaceAll('-','')};
   let j;
   try{j=await retry('/api/sync/spin',pendingRequest);}
   catch(e){
    if(e&&(e.code==='insufficient_balance'||(e.status>=400&&e.status<500&&e.status!==409&&e.status!==429)))pendingRequest=null;
    if(e&&e.code==='insufficient_balance'&&Number.isFinite(Number(e.balance))){
     state.balance=Math.round(Number(e.balance)*100);state.displayBalance=state.balance;
     if(hasLowUI){crownLow(e.serverMessage);return;}
    }
    throw e;
   }
   if(!j.result?.nativeFrames?.[0]||!Number.isFinite(j.balance))throw Error('Missing Crown scene');
   const out=copy(j.result.nativeFrames[0]);lastFrame=copy(out);state.balance=Math.round(j.balance*100);state.spins++;state.lastWin=out.winAmount;state.lastId=j.id;pendingRequest=null;
   state.displayBalance=out.state==='gamble'?Math.max(0,state.balance-out.winAmount):state.balance;
   syncHeader(state.displayBalance/100,j.nonce);
   send({...out,balance:state.displayBalance,gameNumber:''});recent('spin',{spins:state.spins,cost:amount,win:out.winAmount});
  }catch{fail();}finally{busy=false;}
 }
 async function collect(){if(busy||state.failed)return;busy=true;try{if(state.lastId!==null){const j=await retry('/api/sync/crown/collect',{id:state.lastId});state.balance=Math.round(j.balance*100);state.displayBalance=state.balance;syncHeader(state.displayBalance/100,j.nonce);}send({command:'bet',complex:{gameCommand:'collect'},state:'idle',winAmount:state.lastWin,balance:state.displayBalance,msg:'success',gameNumber:''});}catch{fail();}finally{busy=false;}}
 window.addEventListener('message',ev=>{
  if(ev.source!==frame.contentWindow||ev.origin!==location.origin||!ev.data||typeof ev.data!=='object')return;const m=ev.data;
  switch(m.event){
   case 'IframeLoaded':{const show=copy(fixture.show);show.language='en';show.balance=state.displayBalance;show.settings.jackpot=false;show.settings.isGambleDisabled=true;show.settings.bets=[1,2,3,5,10,20];show.complex.currentState.gambles=0;send(show);break;}
   case 'CompleteIntegration':send({command:'start'});break;
   case 'GameReady':{
    state.ready=true;status.textContent='Ready';
    try{
     let p=frame.contentWindow?.gameInit?._game?.gameController;
     while(p&&!Object.prototype.hasOwnProperty.call(p,'fire'))p=Object.getPrototypeOf(p);
     if(p&&typeof p.fire==='function'&&!p.fire.__aurumWrapped){
      const origFire=p.fire;
      p.fire=function(ev){
       if(typeof ev==='string'&&/Insufficient(?:Server)?Balance$/.test(ev)){
        const bet=this?._mainModel&&typeof this._mainModel.totalBet==='function'?this._mainModel.totalBet():undefined;
        openCrownLow(Number.isFinite(Number(bet))?Number(bet):undefined);
       }
       return origFire.apply(this,arguments);
      };
      p.fire.__aurumWrapped=true;
     }
    }catch(_){}
    break;
   }
   case 'insufficientBalance':openCrownLow(Number.isFinite(Number(m.bet))?Number(m.bet):undefined);break;
   case 'bet':bet(m);break;case 'collect':collect();break;
   case 'gamble':fail();break;
   case 'FailIntegration':fail();break;
   case 'RequestFullscreenWanted':if(frame.requestFullscreen)frame.requestFullscreen().catch(()=>{});break;
   case 'exit':case 'Exit':location.href='index.html';break;
  }
 });
 Object.defineProperty(window,'__crownLab',{value:Object.freeze({getState:()=>copy(state)})});
 async function start(){try{if(!token||!site)throw Error('Launch from authenticated catalog');const r=await nativeFetch('offline/crown-fixtures.json');if(!r.ok)throw Error('Missing startup');fixture=await r.json();const j=await retry('/api/sync/start?game='+game);state.balance=Math.round(j.balance*100);state.displayBalance=state.balance;syncHeader(state.displayBalance/100,j.nonce);frame.src='client/Mobile/game.html?'+params;}catch{fail();}}
 start();
})();
