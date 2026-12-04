/* Readable local-only recorder for a user-started Walking Dead 2 session.
 * Run in the GAME frame after loading, before the first test spin. It does not
 * reload, authenticate, change stakes, spin, force bonuses or send requests.
 * Existing sockets are observed when their next native send occurs. Startup
 * messages before installation cannot be recovered. No raw messages are stored.
 */
(()=>{
 'use strict';
 if(window.__walkingRecorder?.active){console.info('Walking recorder already active.');return;}
 'use strict';
// Strict structural allowlist. No raw URL/header/session/correlation passthrough.
const WalkingHarSanitizer=(()=>{
 const MAX_BYTES=128*1024*1024,MAX_BODY=4*1024*1024,MAX_ITEMS=200000,MAX_NODES=1500000;
 const types=new Set(['InitGameSession','InitGameSessionResponse','GetClientState','GetClientStateResponse','com.pt.gpas.config.GetGameConfigurationRequest','com.pt.gpas.config.GetGameConfigurationResponse','com.pt.casino.platform.game.GameCommand','com.pt.casino.platform.game.GameCommandResponse','ryota:InitializeResponse','ryota:BrokenGameResponse','ryota:GameResponse']);
 const nums=new Set(('ID betCost stake stakeAmount winAmount totalWinAmount featureWinAmount gameWinAmount playWinAmount payoutWinAmount playIndex remainingPlayCount newPlayCount multiplier symbol reelIndex positionOnReel winLineIndex numberOfSymbols playCount customData cost defaultBaseCostMultiplier defaultCoinSize helpFileMaxBet helpFileMinBet minBet maxBet maxWin maxWinProbability1inX maxWinSimSize maxWinTotalBetMultiplier rtpMaxPct rtpMinPct startingPlays winline real minSpinDuration').split(' '));
 const bools=new Set(('brokenGame hasJackpots isWinCapped isLastPlayMode isNextPlayMode isJackpotWon gameRoundClosed sticky replaceSticky jackpotExcluded featuresUnlocked confirmation enabled lossLimitEnabled minimumSpinsByDefault stopOnJackpotWin untilFeatureEnabled winLimitEnabled realityCheckEnabled sessionTimerEnabled skipWinLineTogglingEnabled spaceBarEnabled spinStopButtonEnabled turboModeEnabled').split(' '));
 const containers=new Set(('gameCommand gameData restore playResponses titleState sharedState stakeCostParameters requestParameters parameters currentTitleState currentCycleState currentSharedState playStack lastPlayInModeData slotsData previousTransforms actions transforms symbolUpdates payouts payoutData payoutFreePlayResultsData context winningSymbols data content game baseCostMultipliers coinSizes costConfiguration engine features limits regulation autoplay options').split(' '));
 const rounds=new Set(('BaseGame BET_END_STATE_IDENTIFIER CoinsWave0 CoinsWave1 CoinsWave2 CoinsWave3 HighMultiplier MovingWilds StikyWilds SuperStack HighMultiplierShift1Wave1 HighMultiplierShift2Wave1 HighMultiplierShift2Wave2 HighMultiplierShift3Wave2 HighMultiplierShift3Wave3 MovingWildsWave1 MovingWildsWave2 MovingWildsWave3 MovingWildsWave4 MovingWildsWave5 PickReelsShift PickReelsShiftHigh PickReelsShiftHigh1 PickReelsShiftHigh2 PickReelsShiftWave1 PickShiftSuperStack PickShiftSuperStack1 PickShiftSuperStack2 PickShiftSuperStack3 PickShiftSuperStack4 ShiftReel1Wave1 ShiftReel1Wave2 ShiftReel3Wave1 SuperStackShift1Wave1 SuperStackShift1Wave3 SuperStackShift1Wave4 SuperStackShift2Wave1 SuperStackShift2Wave2 SuperStackShift2Wave5 SuperStackShift3Wave1').split(' '));
 const enums=Object.assign(Object.create(null),{_type:types,round:rounds,nextRound:rounds,ref:new Set('spin payout AbstractSymbol AbstractSymbolReplacements AddStack AwardCoins FreeSpinsTrigger LeftSide LockNonBlankSymbols MoveStack MovedSymbols RightSide Transform'.split(' ')),betType:new Set(['default','freespin']),featureType:new Set(['default']),modeType:new Set(['SLOTS']),payoutType:new Set(['CASH']),symbolPayoutType:new Set(['WinLine','TriggeredPayout']),symbolWinReadMode:new Set(['LEFT_TO_RIGHT']),evalPayout:new Set(['LEFT_TO_RIGHT']),discountable:new Set(['false','true']),name:new Set(['Normal','AllFeaturesUnlocked','Coin Bonus','Multiplier','Sticky Wilds','Super Stacked','Walking Wilds']),currency:new Set(['USD','EUR','GBP','UAH','CAD','AUD','RUB','PLN']),version:new Set(['1.0.47'])});
 const privateFields=/token|session|balance|windowId|correlationId|password|secret|cookie|auth|user|player|email|phone|address|^t$|^timestamp$|^scope$|^extraBalances$/i;
 const refFields=new Set(['uuid','startingMode','stakeCostUuid']);
 const finite=v=>(typeof v==='number'||typeof v==='string'&&/^-?\d{1,13}(?:\.\d{1,8})?$/.test(v))&&Number.isFinite(Number(v))&&Math.abs(Number(v))<=1e12;
 function create(){
  let nodes=0,seq=0;const refs=new Map(),requests=new Map(),pendingGame=new Set(),entries=[];
  const stats={messages:0,requests:0,responses:0,spinRequests:0,featureStepRequests:0,otherGameCommands:0,repliesWithGrids:0,initMessages:0,unmatchedGameResponses:0,privateFieldsRemoved:0,unknownFieldsRemoved:0,rejectedValues:0,ignoredMessages:0,malformedMessages:0};
  function clean(v,key,depth=0){
   if(++nodes>MAX_NODES||depth>32)throw Error('Лимит структуры. Разделите запись на меньшие файлы.');
   if(refFields.has(key)){
    if(typeof v!=='string'||!v||v.length>200){stats.rejectedValues++;return undefined;}
    if(!refs.has(v))refs.set(v,'ref-'+(refs.size+1));return refs.get(v);
   }
   if(nums.has(key)){if(finite(v))return typeof v==='string'?v:Number(v);stats.rejectedValues++;return undefined;}
   if(bools.has(key)){if(typeof v==='boolean')return v;stats.rejectedValues++;return undefined;}
   if(enums[key]){if(typeof v==='string'&&enums[key].has(v))return v;stats.rejectedValues++;return undefined;}
   if(v===null)return null;
   if(Array.isArray(v)){
    if(v.length>20000)throw Error('Лимит массива. Разделите запись.');
    const numericVector=['baseCostMultipliers','coinSizes','options'].includes(key);
    return v.flatMap(x=>{if(numericVector){if(finite(x))return [x];stats.rejectedValues++;return [];}
     if(x===null||typeof x==='object'){const z=clean(x,'',depth+1);return z===undefined?[]:[z];}stats.rejectedValues++;return [];});
   }
   if(v&&typeof v==='object'){
    const out={};for(const [k,x]of Object.entries(v)){
     if(privateFields.test(k)){stats.privateFieldsRemoved++;continue;}
     if(!containers.has(k)&&!nums.has(k)&&!bools.has(k)&&!enums[k]&&!refFields.has(k)){stats.unknownFieldsRemoved++;continue;}
     const z=clean(x,k,depth+1);if(z!==undefined)out[k]=z;
    }return out;
   }
   stats.rejectedValues++;return undefined;
  }
  function hasGrid(x){if(!x||typeof x!=='object')return false;if(Array.isArray(x.symbolUpdates)&&x.symbolUpdates.some(v=>v&&Number.isInteger(v.symbol)&&Number.isInteger(v.reelIndex)&&Number.isInteger(v.positionOnReel)))return true;return Object.values(x).some(v=>Array.isArray(v)?v.some(hasGrid):v&&typeof v==='object'&&hasGrid(v));}
  function envelope(raw,direction,scope='http'){
   if(!raw||typeof raw!=='object'||Array.isArray(raw))return;
   const data=types.has(raw._type)?raw:raw.data;if(!data||typeof data!=='object'||Array.isArray(data))return;
   if(!types.has(data._type)){stats.ignoredMessages++;return;}
   if(entries.length>=MAX_ITEMS)throw Error('Лимит сообщений. Разделите запись.');
   const safe=clean(data,''),request=direction==='send';
   const row={sequence:++seq,direction:request?'request':'response',data:safe};
   // Correlation is resolved privately. Only fresh local ordinals leave memory.
   const correlation=raw.correlationId;
   const key=(typeof correlation==='string'||typeof correlation==='number')&&String(correlation).length<=200?scope+'|'+correlation:null;
   if(request){stats.requests++;if(key){const q=requests.get(key)||[];q.push(row.sequence);requests.set(key,q);}}
   else{stats.responses++;const q=key&&requests.get(key);if(q?.length){row.replyTo=q.shift();pendingGame.delete(row.replyTo);}else if(data._type==='com.pt.casino.platform.game.GameCommand'||data._type==='ryota:GameResponse')stats.unmatchedGameResponses++;}
   if(data._type==='InitGameSession'||data._type==='InitGameSessionResponse'||data._type==='GetClientStateResponse'||data._type==='com.pt.gpas.config.GetGameConfigurationResponse')stats.initMessages++;
   if(request&&data._type==='com.pt.casino.platform.game.GameCommand'){
    pendingGame.add(row.sequence);const id=Number(safe.gameData?.ID);if(id===40021)stats.spinRequests++;else if(id===48775)stats.featureStepRequests++;else stats.otherGameCommands++;
   }
   if(!request&&hasGrid(safe))stats.repliesWithGrids++;
   entries.push(row);stats.messages++;
  }
  function message(text,direction,scope,wrapperDepth=0){
   if(wrapperDepth>16){stats.malformedMessages++;return;}
   if(typeof text!=='string'||!text.trim())return;
   if(text.length>MAX_BODY)throw Error('Лимит тела сообщения. Разделите запись.');
   text=text.trim();
   if(wrapperDepth<2&&text.startsWith('d=')){
    const form=new URLSearchParams(text);if(form.getAll('d').length!==1){stats.malformedMessages++;return;}
    return message(form.get('d'),direction,scope,wrapperDepth+1);
   }
   if(wrapperDepth<2&&text.startsWith('"')){let decoded;try{decoded=JSON.parse(text);}catch{stats.malformedMessages++;return;}if(typeof decoded==='string')return message(decoded,direction,scope,wrapperDepth+1);return;}
   if(text.startsWith('\ufffd')){
    let pos=0;while(pos<text.length){if(text[pos++]!=='\ufffd'){stats.malformedMessages++;return;}const end=text.indexOf('\ufffd',pos);if(end<0||!/^\d{1,8}$/.test(text.slice(pos,end))){stats.malformedMessages++;return;}const n=Number(text.slice(pos,end));pos=end+1;if(n<=0||pos+n>text.length){stats.malformedMessages++;return;}message(text.slice(pos,pos+n),direction,scope,wrapperDepth+1);pos+=n;}return;
   }
   if(text.startsWith('3:::'))text=text.slice(4);
   else if(!text.startsWith('{')){if(!/^[012678]:/.test(text))stats.ignoredMessages++;return;}
   let raw;try{raw=JSON.parse(text);}catch{stats.malformedMessages++;return;}
   envelope(raw,direction,scope);
  }
  function result(extra={}){
   const warnings=[];
   if(pendingGame.size)warnings.push('Есть запросы игры без сопоставленного ответа в доступных сообщениях. Проверьте короткий тест до большой серии.');
   if(!stats.repliesWithGrids)warnings.push('Нет ответов с сетками. Не начинайте большую серию: обычный HAR часто не содержит WebSocket-кадров. Используйте локальный recorder.js из ZIP.');
   if(!stats.initMessages)warnings.push('Инициализация не найдена в доступных данных. Это не доказывает поздний старт записи: HAR мог не сохранить сообщения.');
   if(stats.unmatchedGameResponses)warnings.push('Есть игровые ответы без сопоставленного запроса; проверьте полноту записи.');
   if(stats.unknownFieldsRemoved||stats.rejectedValues||stats.otherGameCommands||stats.malformedMessages)warnings.push('Есть неподдержанные поля, значения или команды. Они не скопированы произвольно; сначала пришлите короткий очищенный тест для проверки.');
   const output={format:'playtech-walking-dead-2-extract/v1',version:'walking-cleaner-1',game:'The Walking Dead 2',source:extra.source||'har',...(extra.ordering?{ordering:extra.ordering}:{}),stats:{...stats,unansweredGameRequests:pendingGame.size,...extra.stats},entries,warnings};
   return {output,serialized:JSON.stringify(output,null,2)};
  }
  return {message,result};
 }
 function readContent(c){if(!c||typeof c.text!=='string')return '';if(c.text.length>MAX_BODY)throw Error('Лимит тела ответа.');if(!c.encoding)return c.text;if(c.encoding!=='base64')return '';return new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(c.text),x=>x.charCodeAt(0)));}
 function extract(har){
  if(!har?.log||!Array.isArray(har.log.entries))throw Error('Это не HAR: отсутствует log.entries.');
  if(har.log.entries.length>MAX_ITEMS)throw Error('Слишком много HAR-записей.');
  const collector=create(),events=[];let order=0,wsEntries=0,wsFrames=0,httpBodies=0,missingBodies=0;
  for(let i=0;i<har.log.entries.length;i++){
   const e=har.log.entries[i],frames=e._webSocketMessages||e.webSocketMessages;
   if(Array.isArray(frames)){
    wsEntries++;for(const f of frames){if(events.length>=MAX_ITEMS)throw Error('Лимит кадров.');if(!['send','receive','sent','received'].includes(f.type))continue;wsFrames++;events.push({text:f.data,direction:['send','sent'].includes(f.type)?'send':'receive',scope:'ws-'+i,time:Number.isFinite(f.time)?f.time:null,order:order++});}
   }else{
    let text=e.request?.postData?.text;
    if(typeof text!=='string'&&Array.isArray(e.request?.postData?.params)){const d=e.request.postData.params.filter(p=>p?.name==='d');if(d.length===1&&typeof d[0].value==='string')text='d='+encodeURIComponent(d[0].value);}
    if(typeof text==='string'&&text.length<=MAX_BODY){httpBodies++;events.push({text,direction:'send',scope:'http',time:Number.isFinite(Date.parse(e.startedDateTime))?Date.parse(e.startedDateTime)/1000:null,order:order++});}
    let response='';try{response=readContent(e.response?.content);}catch{}
    if(response){httpBodies++;events.push({text:response,direction:'receive',scope:'http',time:Number.isFinite(Date.parse(e.startedDateTime))&&Number.isFinite(e.time)?Date.parse(e.startedDateTime)/1000+e.time/1000:null,order:order++});}else missingBodies++;
   }
  }
  // Use timestamps internally only when all available body/frame events have
  // them. Otherwise preserve HAR entry/frame order; never invent timestamps.
  const chronological=events.every(e=>e.time!==null);
  if(chronological)events.sort((a,b)=>a.time-b.time||a.order-b.order);
  for(const e of events)collector.message(e.text,e.direction,e.scope);
  return collector.result({ordering:chronological?'timestamp-merged':'har-entry-order',stats:{harEntries:har.log.entries.length,wsEntries,wsFrames,httpBodies,unavailableBodies:missingBodies}});
 }
 return Object.freeze({MAX_BYTES,create,extract});
})();

 const collector=WalkingHarSanitizer.create(),proto=window.WebSocket?.prototype;
 if(!proto||typeof proto.send!=='function')throw Error('WebSocket unavailable. Select the game frame.');
 const original=proto.send,sockets=new Map();let active=true,fault=false;
 function capture(text,direction,scope){if(!active||fault||typeof text!=='string')return;try{collector.message(text,direction,scope);}catch{fault=true;console.warn('Walking recorder reached a safe limit. Stop and download this part.');}}
 function wrapped(payload){
  if(active&&!sockets.has(this)){
   const scope='live-'+(sockets.size+1),listener=e=>capture(e.data,'receive',scope);
   sockets.set(this,{scope,listener});this.addEventListener('message',listener);
  }
  if(active)capture(payload,'send',sockets.get(this).scope);
  return original.apply(this,arguments);
 }
 proto.send=wrapped;
 function output(){const r=collector.result({source:'live-local',stats:{recorderLimitReached:fault}});if(fault)r.output.warnings.push('Рекордер остановил обработку по лимиту; продолжение в этом файле отсутствует.');return JSON.stringify(r.output,null,2);}
 function download(){
  const url=URL.createObjectURL(new Blob([output()],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='walking-dead-2-sanitized.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 function stop(){if(active){active=false;if(proto.send===wrapped)proto.send=original;for(const [socket,{listener}]of sockets)socket.removeEventListener('message',listener);sockets.clear();}download();console.info('Walking recorder stopped; sanitized JSON downloaded. Review before sharing.');}
 window.__walkingRecorder=Object.freeze({get active(){return active;},status:()=>({...collector.result({source:'live-local'}).output.stats,recorderLimitReached:fault}),download,stop});
 console.info('Walking recorder active locally. Do2–3 test spins, then __walkingRecorder.status(). Export: __walkingRecorder.download(). Finish: __walkingRecorder.stop(). No startup before installation is recovered.');
})();
