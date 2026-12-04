'use strict';
// Habanero Hot Hot Fruit /pf envelopes, recognized structurally at any URL.
// No raw headers, identities, dynamic keys, arbitrary strings or session IDs out.
const HotHarSanitizer=(()=>{
 const MAX_BYTES=128*1024*1024,MAX_BODY=4*1024*1024,MAX_ITEMS=200000,MAX_NODES=1500000;
 const nums=new Set('coinValue betLevel numLines coinvalue betlevel betcoin betlines numlinesplayed reelid wincash totalwincash linewinscash scatterwinscash cascadetotalwincash totalwinfreegames winfreegames numfreegames currentfreegame currfreegame freegamesleft numrespins respinsleft multiplier winmultiplier winfreemultiplier initgamemultiplier currgamemultiplier reelindex symbolindex symbolid paylineindex wincount wincashmultiplier splitcount level featureBuy superBet'.split(' '));
 const bools=new Set('isgamedone featuretriggered featureretriggered iswinner islastwinner iswin is2'.split(' '));
 const containers=new Set('linewins scatterwins winningwindows reels displayreels virtualreels virtualreelsfinal meta rounds resumegames HotHotFruit_symbolLockMatrix symbolLockMatrix HotHotFruit_betStates'.split(' '));
 const modes=new Set(['base','free','main','freegame','pick','respin','bonus','spin','collect']);
 const enums={gameMode:modes,gamemode:modes,nextgamestate:modes,nextgamestatetype:modes,wintypes:new Set(['payline','scatter','freegame','feature','wild'])};
 const privateKey=/token|session|balance|player|user|email|cookie|header|password|secret|auth|timestamp|friendlyid|gameinstanceid|gameid|brand|^st$|^dts$|^grid$|^[gp]ssid$/i;
 const finite=v=>(typeof v==='number'||typeof v==='string'&&/^-?\d{1,12}(?:\.\d{1,8})?$/.test(v))&&Number.isFinite(Number(v))&&Math.abs(Number(v))<=1e12;
 const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
 function extract(har){
  if(!object(har)||!object(har.log)||!Array.isArray(har.log.entries))throw Error('Нужен исходный HAR с log.entries, не ранее очищенный JSON.');
  if(har.log.entries.length>MAX_ITEMS)throw Error('Слишком много HAR-записей. Разделите файл.');
  const stats={harEntries:har.log.entries.length,recognizedEntries:0,messages:0,requests:0,responses:0,initRequests:0,initResponses:0,baseSpinRequests:0,freeStepRequests:0,otherGameRequests:0,gridReplies:0,gameRepliesWithoutGrid:0,missingGameResponses:0,unmatchedGameResponses:0,hotReplies:0,lockMatrixReplies:0,featureTriggers:0,freeReplies:0,privateFieldsRemoved:0,unknownFieldsRemoved:0,rejectedValues:0,malformedBodies:0,unavailableBodies:0,oversizedBodies:0,ignoredBodies:0,unsupportedActions:0,unsupportedBetStates:0};
  let nodes=0,bytes=0;const entries=[];
  function clean(v,key='',depth=0){
   if(++nodes>MAX_NODES||depth>32)throw Error('Лимит структуры. Разделите HAR на меньшие части.');
   if(nums.has(key)){if(finite(v))return v;stats.rejectedValues++;return undefined;}
   if(bools.has(key)){if(typeof v==='boolean')return v;stats.rejectedValues++;return undefined;}
   if(enums[key]){if(key==='wintypes'&&Array.isArray(v))return v.filter(x=>{if(enums[key].has(x))return true;stats.rejectedValues++;return false;});if(typeof v==='string'&&enums[key].has(v))return v;stats.rejectedValues++;return undefined;}
   if(v===null)return null;
   if(Array.isArray(v)){if(v.length>20000)throw Error('Лимит массива. Разделите HAR.');return v.map(x=>{if(x!==null&&typeof x!=='object'){if(finite(x))return x;stats.rejectedValues++;return null;}const z=clean(x,'',depth+1);return z===undefined?null:z;});}
   if(object(v)){const out={};for(const [k,x]of Object.entries(v)){
    if(privateKey.test(k)){stats.privateFieldsRemoved++;continue;}
    if(!nums.has(k)&&!bools.has(k)&&!containers.has(k)&&!Object.hasOwn(enums,k)){stats.unknownFieldsRemoved++;continue;}
    const z=clean(x,k,depth+1);if(z!==undefined)out[k]=z;
   }return out;}
   stats.rejectedValues++;return undefined;
  }
  function init(v){if(!object(v))return undefined;const out={};for(const [k,x]of Object.entries(v)){
   if(privateKey.test(k)){stats.privateFieldsRemoved++;continue;}
   if(['maxstake','minstake','defaultstake','maxpaylimit','gamertp','apnodefault'].includes(k)){if(finite(x))out[k]=x;else stats.rejectedValues++;}
   else if(['stakeincrement','coinsincrement','apnolist'].includes(k)){
    if(Array.isArray(x)&&x.length<=100&&x.every(finite))out[k]=x;
    else if(typeof x==='string'&&x.length<=1000&&/^-?\d{1,12}(?:\.\d{1,8})?(?:\|-?\d{1,12}(?:\.\d{1,8})?)*$/.test(x))out[k]=x;
    else stats.rejectedValues++;
   }else stats.unknownFieldsRemoved++;
  }return out;}
  function decode(text,encoding){
   if(typeof text!=='string'||!text.length){stats.unavailableBodies++;return null;}
   if(text.length>MAX_BODY){stats.oversizedBodies++;return null;}bytes+=text.length*2;if(bytes>MAX_BYTES*2)throw Error('Лимит объёма тел. Разделите HAR.');
   try{
    if(encoding==='base64')text=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(text),c=>c.charCodeAt(0)));
    let raw;for(let i=0;i<3;i++){
     if(!text.trim().startsWith('{')&&!text.trim().startsWith('"')){const form=new URLSearchParams(text),candidate=['data','request','message'].map(k=>form.get(k)).find(x=>x&&/^[{"]/.test(x.trim()));if(!candidate){stats.ignoredBodies++;return null;}text=candidate;}
     raw=JSON.parse(text);if(typeof raw!=='string')return raw;text=raw;
    }
    stats.ignoredBodies++;return null;
   }catch{stats.malformedBodies++;return null;}
  }
  const hasGrid=pm=>Array.isArray(pm?.reels)&&pm.reels.length===5&&pm.reels.every(r=>Array.isArray(r)&&r.length>=3&&r.every(s=>object(s)&&finite(s.symbolid)));
  function message(raw,direction,replyTo){
   if(!object(raw)||!object(raw.game)||typeof raw.game.action!=='string'){if(raw!==null)stats.ignoredBodies++;return null;}
   const action=raw.game.action;if(!['init','game','progress'].includes(action)){stats.unsupportedActions++;return null;}
   let pm=raw.portmessage;
   if(typeof pm==='string'){if(pm.length>MAX_BODY)throw Error('Лимит portmessage.');try{pm=JSON.parse(pm);}catch{stats.malformedBodies++;pm=null;}}
   if(action!=='init'&&!Object.hasOwn(raw,'portmessage')){stats.ignoredBodies++;return null;}
   const safe={game:{action}};
   for(const k of Object.keys(raw))if(!['game','portmessage'].includes(k)){if(privateKey.test(k))stats.privateFieldsRemoved++;else stats.unknownFieldsRemoved++;}
   for(const k of Object.keys(raw.game))if(!['action','init'].includes(k)){if(privateKey.test(k))stats.privateFieldsRemoved++;else stats.unknownFieldsRemoved++;}
   if(raw.game.init!==undefined)safe.game.init=init(raw.game.init);
   if(pm!==undefined){if(!object(pm)&&pm!==null){stats.rejectedValues++;pm=null;}safe.portmessage=clean(pm);}
   const request=direction==='request',row={sequence:entries.length+1,direction,data:safe};if(replyTo)row.replyTo=replyTo;
   stats.messages++;stats[request?'requests':'responses']++;
   if(action==='init')stats[request?'initRequests':'initResponses']++;
   if(request&&action==='game'){if(safe.portmessage?.gameMode==='base')stats.baseSpinRequests++;else if(safe.portmessage?.gameMode==='free')stats.freeStepRequests++;else stats.otherGameRequests++;}
   if(!request&&action==='game'){
    if(!replyTo)stats.unmatchedGameResponses++;
    if(hasGrid(safe.portmessage))stats.gridReplies++;else stats.gameRepliesWithoutGrid++;
    if(Array.isArray(safe.portmessage?.reels)&&safe.portmessage.reels.some(r=>Array.isArray(r)&&r.some(s=>object(s)&&s.meta?.is2===true)))stats.hotReplies++;
    if(Array.isArray(safe.portmessage?.HotHotFruit_symbolLockMatrix))stats.lockMatrixReplies++;
    if(safe.portmessage?.featuretriggered===true)stats.featureTriggers++;
    if(safe.portmessage?.currentfreegame>0||safe.portmessage?.currfreegame>0)stats.freeReplies++;
   }
   if(object(pm?.HotHotFruit_betStates)&&Object.keys(pm.HotHotFruit_betStates).length)stats.unsupportedBetStates++;
   entries.push(row);return row;
  }
  for(const e of har.log.entries){
   const post=e?.request?.postData;let request=null;
   if(post){if(typeof post.text==='string')request=message(decode(post.text,post.encoding),'request');else if(Array.isArray(post.params))for(const p of post.params){const r=message(decode(p.value),'request');if(r){request=r;break;}}}
   const c=e?.response?.content;const binary=c&&/^(?:image\/|audio\/|video\/|font\/|application\/(?:font|x-font))/i.test(c.mimeType||'');if(binary&&!request)stats.ignoredBodies++;const response=c&&(!binary||request)?message(decode(c.text,c.encoding),'response',request?.sequence):null;
   if(request||response)stats.recognizedEntries++;
   if(request?.data.game.action==='game'&&!response)stats.missingGameResponses++;
  }
  const warnings=[];
  if(!stats.gridReplies)warnings.push('Нет ответов с полными сетками5×3. Это диагностический файл, не готовая запись. Большую серию пока не записывайте; проверьте HAR with content и пришлите только диагностику.');
  if(!stats.initResponses)warnings.push('Не найден начальный ответ init. Сначала переобработайте сохранённый исходный HAR; отсутствие init само по себе не доказывает поздний старт.');
  if(stats.gameRepliesWithoutGrid||stats.missingGameResponses||stats.unmatchedGameResponses)warnings.push('Есть игровые ответы без сетки, запросы без распознанного ответа или ответы без запроса. Полнота серии не подтверждена.');
  if(stats.unknownFieldsRemoved||stats.rejectedValues||stats.unsupportedActions)warnings.push('Есть неподдержанные поля, значения или команды. Сначала пришлите короткий очищенный тест; неизвестные ключи и сырые значения не экспортируются.');
  if(stats.unsupportedBetStates)warnings.push('Найдены непустые HotHotFruit_betStates. Неизвестные динамические поля удалены; полнота этих состояний пока не подтверждена. Сохраните оригинальный HAR у себя.');
  if(stats.oversizedBodies)warnings.push('Есть тела больше4 МБ: они пропущены без экспорта. Полнота не подтверждена; разделите запись или пришлите очищенную диагностику.');
  if(stats.malformedBodies)warnings.push('Часть тел не удалось прочитать. Сырые фрагменты не выводятся. Проверьте содержимое игрового обмена по очищенному тесту.');
  const output={format:'habanero-hot-hot-fruit-extract/v1',version:'hot-cleaner-1',game:'Hot Hot Fruit',source:'har',ordering:'har-entry-request-response',stats,entries,warnings};
  return {output,serialized:JSON.stringify(output,null,2),diagnostic:stats.gridReplies===0};
 }
 return Object.freeze({MAX_BYTES,extract});
})();
