/* Readable local-only recorder for a user-started Walking Dead 2 session.
 * Run in the GAME frame after loading, before the first test spin. It does not
 * reload, authenticate, change stakes, spin, force bonuses or send requests.
 * Existing sockets are observed when their next native send occurs. Startup
 * messages before installation cannot be recovered. No raw messages are persisted; pending decoding uses bounded volatile memory.
 */
(()=>{
 'use strict';
 if(window.__walkingRecorder?.active){console.info('A Walking recorder is already active. Stop/download it before installing v2.');return;}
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
 const roundPattern=/^(?:ShiftReel[1-5]Wave[1-9][0-9]?|(?:HighMultiplier|SuperStack)Shift[1-5]Wave[1-9][0-9]?|MovingWildsWave[1-9][0-9]?|PickReelsShiftHigh[1-9][0-9]?|PickShiftSuperStack[1-9][0-9]?)$/;
 const privateFields=/token|session|balance|windowId|correlationId|password|secret|cookie|auth|user|player|email|phone|address|^t$|^timestamp$|^scope$|^extraBalances$/i;
 const refFields=new Set(['uuid','startingMode','stakeCostUuid']);
 const finite=v=>(typeof v==='number'||typeof v==='string'&&/^-?\d{1,13}(?:\.\d{1,8})?$/.test(v))&&Number.isFinite(Number(v))&&Math.abs(Number(v))<=1e12;
 function create(){
  let nodes=0,seq=0;const refs=new Map(),requests=new Map(),pendingGame=new Set(),entries=[];
  const stats={messages:0,requests:0,responses:0,spinRequests:0,featureStepRequests:0,otherGameCommands:0,repliesWithGrids:0,initMessages:0,unmatchedGameResponses:0,privateFieldsRemoved:0,unknownFieldsRemoved:0,rejectedValues:0,ignoredMessages:0,malformedMessages:0,packedMessages:0,unpackedMessages:0,packedFailures:0,emptyGameDataReplies:0};
  function clean(v,key,depth=0){
   if(++nodes>MAX_NODES||depth>32)throw Error('Лимит структуры. Разделите запись на меньшие файлы.');
   if(refFields.has(key)){
    if(typeof v!=='string'||!v||v.length>200){stats.rejectedValues++;return undefined;}
    if(!refs.has(v))refs.set(v,'ref-'+(refs.size+1));return refs.get(v);
   }
   if(nums.has(key)){if(finite(v))return typeof v==='string'?v:Number(v);stats.rejectedValues++;return undefined;}
   if(bools.has(key)){if(typeof v==='boolean')return v;stats.rejectedValues++;return undefined;}
   if(enums[key]){if(typeof v==='string'&&(enums[key].has(v)||['round','nextRound'].includes(key)&&roundPattern.test(v)))return v;stats.rejectedValues++;return undefined;}
   // The sync API cannot inflate. Never silently count a packed wrapper as
   // useful game data; the standalone UI/recorder use messageAsync instead.
   if(v&&typeof v==='object'&&v._type==='gpas:packed:zlib'){stats.packedMessages++;stats.packedFailures++;return {};}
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
   if(!request&&['com.pt.casino.platform.game.GameCommand','com.pt.casino.platform.game.GameCommandResponse'].includes(data._type)&&(!safe.gameData||!Object.keys(safe.gameData).length))stats.emptyGameDataReplies++;
   entries.push(row);stats.messages++;
  }
  function message(text,direction,scope,wrapperDepth=0,visit=envelope){
   if(wrapperDepth>16){stats.malformedMessages++;return;}
   if(typeof text!=='string'||!text.trim())return;
   if(text.length>MAX_BODY)throw Error('Лимит тела сообщения. Разделите запись.');
   text=text.trim();
   if(wrapperDepth<2&&text.startsWith('d=')){
    const form=new URLSearchParams(text);if(form.getAll('d').length!==1){stats.malformedMessages++;return;}
    return message(form.get('d'),direction,scope,wrapperDepth+1,visit);
   }
   if(wrapperDepth<2&&text.startsWith('"')){let decoded;try{decoded=JSON.parse(text);}catch{stats.malformedMessages++;return;}if(typeof decoded==='string')return message(decoded,direction,scope,wrapperDepth+1,visit);return;}
   if(text.startsWith('\ufffd')){
    let pos=0;while(pos<text.length){if(text[pos++]!=='\ufffd'){stats.malformedMessages++;return;}const end=text.indexOf('\ufffd',pos);if(end<0||!/^\d{1,8}$/.test(text.slice(pos,end))){stats.malformedMessages++;return;}const n=Number(text.slice(pos,end));pos=end+1;if(n<=0||pos+n>text.length){stats.malformedMessages++;return;}message(text.slice(pos,pos+n),direction,scope,wrapperDepth+1,visit);pos+=n;}return;
   }
   if(text.startsWith('3:::'))text=text.slice(4);
   else if(!text.startsWith('{')){if(!/^[012678]:/.test(text))stats.ignoredMessages++;return;}
   let raw;try{raw=JSON.parse(text);}catch{stats.malformedMessages++;return;}
   visit(raw,direction,scope);
  }
  async function unpack(v,depth=0,budget={bytes:0,nodes:0,packs:0}){
   if(++budget.nodes>MAX_NODES||depth>32)throw Error('Лимит распаковки.');
   if(!v||typeof v!=='object')return v;
   if(v._type==='gpas:packed:zlib'){
    stats.packedMessages++;
    try{
     if(++budget.packs>16||typeof DecompressionStream!=='function'||typeof v.payload!=='string'||!v.payload.length||v.payload.length>MAX_BODY||!/^[A-Za-z0-9+/]*={0,2}$/.test(v.payload))throw Error('packed');
     const bytes=Uint8Array.from(atob(v.payload),c=>c.charCodeAt(0));
     const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader(),chunks=[];let length=0;
     try{while(true){const chunk=await reader.read();if(chunk.done)break;length+=chunk.value.byteLength;budget.bytes+=chunk.value.byteLength;if(budget.bytes>MAX_BODY){reader.cancel().catch(()=>{});throw Error('inflate limit');}chunks.push(chunk.value);}}finally{reader.releaseLock();}
     const inflated=new Uint8Array(length);let offset=0;for(const chunk of chunks){inflated.set(chunk,offset);offset+=chunk.length;}
     const decoded=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(inflated));
     if(!decoded||typeof decoded!=='object')throw Error('packed shape');
     const result=await unpack(decoded,depth+1,budget);stats.unpackedMessages++;return result;
    }catch{stats.packedFailures++;return {};}
   }
   if(Array.isArray(v)){if(v.length>20000)throw Error('Лимит массива.');const out=[];for(const x of v)out.push(await unpack(x,depth+1,budget));return out;}
   // Decode only reviewed structural containers, never private/unknown subtrees.
   const out=Object.create(null);for(const [k,x]of Object.entries(v)){
    if(privateFields.test(k))out[k]=x;
    else out[k]=containers.has(k)?await unpack(x,depth+1,budget):x;
   }return out;
  }
  async function messageAsync(text,direction,scope){
   const jobs=[];message(text,direction,scope,0,(raw,dir,source)=>{if(jobs.length>=MAX_ITEMS)throw Error('Лимит сообщений.');jobs.push({raw,dir,source});});
   for(const {raw,dir,source}of jobs){
    if(!raw||typeof raw!=='object'||Array.isArray(raw))continue;
    const direct=types.has(raw._type),data=direct?raw:raw.data;
    if(!data||typeof data!=='object'||!types.has(data._type)){envelope(raw,dir,source);continue;}
    const normalized=await unpack(data);
    envelope(direct?normalized:{data:normalized,correlationId:raw.correlationId},dir,source);
   }
  }
  function result(extra={}){
   const warnings=[];
   if(stats.packedFailures)warnings.push('Не удалось распаковать часть сжатых игровых сообщений. Проверьте файл в актуальном Chrome/Edge; не считайте сетки полными. Сжатые payload не экспортируются.');
   if(stats.emptyGameDataReplies)warnings.push('Есть ответы с пустой игровой частью после очистки. Суммы сохранены, но сетки/механики этих ответов не восстановлены. Нужна проверка, не новая серия.');
   if(pendingGame.size)warnings.push('Есть запросы игры без сопоставленного ответа в доступных сообщениях. Проверьте короткий тест до большой серии.');
   if(!stats.repliesWithGrids)warnings.push('Нет ответов с сетками. Не начинайте большую серию: обычный HAR часто не содержит WebSocket-кадров. Используйте локальный recorder.js из ZIP.');
   if(!stats.initMessages)warnings.push('Инициализация не найдена в доступных данных. Это не доказывает поздний старт записи: HAR мог не сохранить сообщения.');
   if(stats.unmatchedGameResponses)warnings.push('Есть игровые ответы без сопоставленного запроса; проверьте полноту записи.');
   if(stats.unknownFieldsRemoved||stats.rejectedValues||stats.otherGameCommands||stats.malformedMessages)warnings.push('Есть неподдержанные поля, значения или команды. Они не скопированы произвольно; сначала пришлите короткий очищенный тест для проверки.');
   const output={format:'playtech-walking-dead-2-extract/v1',version:'walking-cleaner-2-zlib',game:'The Walking Dead 2',source:extra.source||'har',...(extra.ordering?{ordering:extra.ordering}:{}),stats:{...stats,unansweredGameRequests:pendingGame.size,...extra.stats},entries,warnings};
   return {output,serialized:JSON.stringify(output,null,2)};
  }
  return {message,messageAsync,result};
 }
 function readContent(c){if(!c||typeof c.text!=='string')return '';if(c.text.length>MAX_BODY)throw Error('Лимит тела ответа.');if(!c.encoding)return c.text;if(c.encoding!=='base64')return '';return new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(c.text),x=>x.charCodeAt(0)));}
 function extract(har,asyncMode=false){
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
  const finish=()=>collector.result({ordering:chronological?'timestamp-merged':'har-entry-order',stats:{harEntries:har.log.entries.length,wsEntries,wsFrames,httpBodies,unavailableBodies:missingBodies}});
  if(asyncMode)return (async()=>{for(const e of events)await collector.messageAsync(e.text,e.direction,e.scope);return finish();})();
  for(const e of events)collector.message(e.text,e.direction,e.scope);return finish();
 }
 return Object.freeze({MAX_BYTES,create,extract,extractAsync:har=>extract(har,true)});
})();

 const collector=WalkingHarSanitizer.create(),proto=window.WebSocket?.prototype;
 if(!proto||typeof proto.send!=='function')throw Error('WebSocket unavailable. Select the game frame.');
 const original=proto.send,sockets=new Map();let active=true,fault=false,pending=Promise.resolve(),pendingMessages=0,queuedBytes=0;
 function fail(){if(!fault)console.warn('Walking recorder reached a safe limit. Stop and download this part.');fault=true;}
 function capture(text,direction,scope){
  if(!active||fault||typeof text!=='string')return;
  const bytes=text.length*2;if(queuedBytes+bytes>WalkingHarSanitizer.MAX_BYTES){fail();return;}
  pendingMessages++;queuedBytes+=bytes;
  // Original socket traffic is never delayed. Only local parsing is serialized,
  // including decompression, to preserve request/response and bonus-step order.
  pending=pending.then(()=>collector.messageAsync(text,direction,scope)).catch(fail).finally(()=>{pendingMessages--;queuedBytes-=bytes;});
 }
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
 async function download(){
  await pending;
  const url=URL.createObjectURL(new Blob([output()],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='walking-dead-2-sanitized-v2.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 async function stop(){if(active){active=false;if(proto.send===wrapped)proto.send=original;for(const [socket,{listener}]of sockets)socket.removeEventListener('message',listener);sockets.clear();}await download();console.info('Walking recorder stopped; sanitized JSON downloaded. Review before sharing.');}
 window.__walkingRecorder=Object.freeze({version:'walking-cleaner-2-zlib',get active(){return active;},status:()=>({...collector.result({source:'live-local'}).output.stats,recorderLimitReached:fault,pendingMessages}),flush:()=>pending,download,stop});
 console.info('Walking recorder active locally. Do2–3 test spins, then __walkingRecorder.status(). Export: __walkingRecorder.download(). Finish: __walkingRecorder.stop(). No startup before installation is recovered.');
})();
