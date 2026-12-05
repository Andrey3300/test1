'use strict';
// Local, allowlisted Amusnet-style SCJSlot intake, not a live provider client.
// Title aliases are labels only, not proof Crown/Clover share rules or math.
const CrownHarSanitizer=(()=>{
 const MAX_BYTES=128*1024*1024,MAX_BODY=4*1024*1024,MAX_ITEMS=200000,MAX_NODES=1500000;
 const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 const finite=v=>(typeof v==='number'||typeof v==='string'&&/^-?\d{1,12}(?:\.\d{1,8})?$/.test(v))&&Number.isFinite(Number(v))&&Math.abs(Number(v))<=1e12;
 const numeric=new Set('bet lines denomination numberOfLines betPerLine winAmount totalWinAmount totalWin multiplier coef card line cells expand reels scatters freespins freeSpins currentFreeSpin totalFreeSpins remainingFreeSpins gambles specialExpand color levelI levelII levelIII levelIV jackpotMaxBet jackpotMinBet rtp minBet maxBet maxWin'.split(' '));
 const vectors=new Set('reels cells expand specialExpand mainFakeReels bets denominations paytableCoef coef scatters lines'.split(' '));
 const containers=new Set('settings complex currentState jackpotState lines scatters paytableCoef'.split(' '));
 const booleans=new Set(['jackpot','doesOperatorAddWinToBalanceDuringBonusSpins']);
 const actions=new Set(['show','init','start','bet','collect','gamble','jackpot','event','restore','freeSpin','freespin','bonus']);
 const enums={command:actions,gameCommand:actions,event:new Set(['bet','collect','gamble','jackpot','show','init','start']),state:new Set(['idle','gamble','jackpot','freeSpin','freespin','freespins','bonus','bet','collect']),msg:new Set(['success','insufficientBalance'])};
 const titles=new Set(['Shining Crown','Shining Clover','Shining Clower']);
 const privateKey=/token|session|balance|player|user|email|cookie|header|password|secret|auth|timestamp|currency|language|gameNumber|portal|selection|url|host|origin|address|^ip$|^id$|id$|^gin$|^time$|^date$/i;
 function extract(har){
  if(!object(har)||!object(har.log)||!Array.isArray(har.log.entries))throw Error('Нужен исходный HAR с log.entries.');
  if(har.log.entries.length>MAX_ITEMS)throw Error('Лимит записей HAR.');
  const stats={harEntries:har.log.entries.length,recognizedEntries:0,messages:0,requests:0,responses:0,httpMessages:0,webSocketFrames:0,webSocketMessages:0,unrecognizedWebSocketFrames:0,initResponses:0,betRequests:0,gridReplies:0,initialGridReplies:0,betRepliesWithoutGrid:0,missingBetResponses:0,orphanHttpBetReplies:0,collectRequests:0,gambleRequests:0,jackpotMessages:0,expansionReplies:0,freeSpinReplies:0,paytableReplies:0,identityLabels:0,otherIdentityLabels:0,privateFieldsRemoved:0,unknownFieldsRemoved:0,rejectedValues:0,unsupportedActions:0,malformedBodies:0,unavailableBodies:0,oversizedBodies:0,ignoredBodies:0};
  const entries=[];let nodes=0,bytes=0,connections=0;
  function tick(depth){if(++nodes>MAX_NODES||depth>32)throw Error('Лимит структуры. Разделите HAR.');}
  function clean(v,key='',depth=0){
   tick(depth);
   if(numeric.has(key)&&!Array.isArray(v)){if(finite(v))return v;stats.rejectedValues++;return undefined;}
   if(booleans.has(key)){if(typeof v==='boolean')return v;stats.rejectedValues++;return undefined;}
   if(enums[key]){if(typeof v==='string'&&enums[key].has(v))return v;stats.rejectedValues++;return undefined;}
   if(Array.isArray(v)){
    if(v.length>20000)throw Error('Лимит массива.');
    return v.map(x=>{if(Array.isArray(x)||object(x)){const z=clean(x,'',depth+1);return z===undefined?null:z;}tick(depth+1);if(finite(x))return x;stats.rejectedValues++;return null;});
   }
   if(object(v)){
    const out={};for(const [k,x]of Object.entries(v)){
     if(privateKey.test(k)){stats.privateFieldsRemoved++;continue;}
     if(numeric.has(k)||booleans.has(k)||enums[k]||vectors.has(k)||containers.has(k)){
      if((vectors.has(k)||containers.has(k))&&!numeric.has(k)&&!Array.isArray(x)&&!object(x)){stats.rejectedValues++;continue;}
      const z=clean(x,k,depth+1);if(z!==undefined)out[k]=z;
     }else stats.unknownFieldsRemoved++;
    }return out;
   }
   stats.rejectedValues++;return undefined;
  }
  function decode(text,encoding){
   if(typeof text!=='string'||!text.length){stats.unavailableBodies++;return null;}
   if(text.length>MAX_BODY){stats.oversizedBodies++;return null;}bytes+=text.length*2;if(bytes>MAX_BYTES*2)throw Error('Лимит объёма тел.');
   if(encoding&&encoding!=='base64'){stats.malformedBodies++;return null;}
   try{
    if(encoding==='base64')text=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(text),c=>c.charCodeAt(0)));
    for(let i=0;i<4;i++){
     text=text.trim();if(/^42(?:\d+)?\[/.test(text))text=text.slice(text.indexOf('['));
     if(/^[{[\"]/.test(text)){const v=JSON.parse(text);if(typeof v==='string'){text=v;continue;}return v;}
     if(text.includes('=')){
      const form=new URLSearchParams(text),out={};
      for(const k of ['command','event','bet','denomination','numberOfLines','lines','color'])if(form.has(k))out[k]=form.get(k);
      for(const k of ['data','message','request','response','result','complex'])if(form.has(k)){const z=form.get(k);if(z.length<=MAX_BODY){try{out[k]=JSON.parse(z);}catch{if(k==='data')out[k]=z;}}}
      if(Object.keys(out).length)return out;
     }
     stats.ignoredBodies++;return null;
    }stats.ignoredBodies++;return null;
   }catch{stats.malformedBodies++;return null;}
  }
  function unwrap(raw,depth=0){
   if(depth>6){stats.rejectedValues++;return null;}
   if(Array.isArray(raw)){if(raw.length===2&&['message','game','EventForGame'].includes(raw[0]))return unwrap(raw[1],depth+1);return null;}
   if(!object(raw))return null;
   if(raw.id==='EventForGame')return unwrap(typeof raw.data==='string'?decode(raw.data):raw.data,depth+1);
   if(typeof raw.command==='string'||typeof raw.event==='string'||typeof raw.gameCommand==='string'||object(raw.settings)&&object(raw.complex))return raw;
   for(const k of ['data','message','request','response','result'])if(Object.hasOwn(raw,k)){const v=typeof raw[k]==='string'?decode(raw[k]):raw[k],z=unwrap(v,depth+1);if(z)return z;}
   return null;
  }
  function identity(v){const safe={};if(!object(v))return safe;
   for(const [k,x]of Object.entries(v)){
    if(k==='gameName'){if(titles.has(x)){safe.gameName=x;stats.identityLabels++;}else stats.otherIdentityLabels++;}
    else if(k==='gameType'){if(x==='SCJSlot'){safe.gameType=x;stats.identityLabels++;}else stats.otherIdentityLabels++;}
    else if(k==='sharedDenominationIndex'&&finite(x))safe[k]=x;
    else if(privateKey.test(k))stats.privateFieldsRemoved++;else stats.unknownFieldsRemoved++;
   }return safe;
  }
  const symbol=v=>finite(v)&&Number.isInteger(Number(v))&&Number(v)>=0&&Number(v)<=255;
  const grid=reels=>Array.isArray(reels)&&(reels.length===25&&reels.every(symbol)||reels.length===5&&reels.every(c=>Array.isArray(c)&&c.length>=3&&c.length<=20&&c.every(symbol)));
  function message(input,direction,transport,replyTo,connection){
   const raw=unwrap(input);if(!raw){if(input!==null)stats.ignoredBodies++;return null;}
   const action=raw.command??raw.event??raw.gameCommand??'show';if(!actions.has(action)){stats.unsupportedActions++;return null;}
   const safe={};for(const [k,v]of Object.entries(raw)){
    if(k==='iData'){safe.iData=identity(v);continue;}
    if(k==='data'&&['bet','collect','gamble','jackpot'].includes(action)){
     const d=typeof v==='string'?decode(v):v;if(object(d))safe.data=clean(d);else stats.rejectedValues++;continue;
    }
    if(k==='complex'&&typeof v==='string'){const d=decode(v);if(object(d))safe.complex=clean(d);else stats.rejectedValues++;continue;}
    if(privateKey.test(k)){stats.privateFieldsRemoved++;continue;}
    if(numeric.has(k)||vectors.has(k)||containers.has(k)||enums[k]||booleans.has(k)){const z=clean({[k]:v});if(Object.hasOwn(z,k))safe[k]=z[k];}
    else stats.unknownFieldsRemoved++;
   }
   const request=direction==='request',row={sequence:entries.length+1,direction,transport,data:safe};if(replyTo)row.replyTo=replyTo;if(connection)row.connection=connection;
   entries.push(row);stats.messages++;stats[request?'requests':'responses']++;stats[transport==='http'?'httpMessages':'webSocketMessages']++;
   const pm=safe.complex||safe,cmd=pm.gameCommand||safe.command||safe.event;
   if(request){if(cmd==='bet')stats.betRequests++;if(cmd==='collect')stats.collectRequests++;if(cmd==='gamble')stats.gambleRequests++;}
   else{
    if(safe.settings){stats.initResponses++;if(safe.settings.paytableCoef)stats.paytableReplies++;}
    if(grid(pm.reels)||grid(pm.currentState?.reels))stats[safe.settings?'initialGridReplies':'gridReplies']++;
    else if(cmd==='bet')stats.betRepliesWithoutGrid++;
    if(transport==='http'&&cmd==='bet'&&!replyTo)stats.orphanHttpBetReplies++;
    if(Array.isArray(pm.expand)&&pm.expand.length||Array.isArray(pm.specialExpand)&&pm.specialExpand.length)stats.expansionReplies++;
    if(Number(pm.freespins)>0||Number(pm.freeSpins)>0||Number(pm.remainingFreeSpins)>0)stats.freeSpinReplies++;
   }
   if(cmd==='jackpot'||pm.jackpot===true)stats.jackpotMessages++;
   return row;
  }
  for(const e of har.log.entries){
   const before=entries.length,post=e?.request?.postData;let req=null;
   if(post){if(typeof post.text==='string')req=message(decode(post.text,post.encoding),'request','http');else if(Array.isArray(post.params)){
    const form=new URLSearchParams();for(const p of post.params)if(typeof p?.name==='string'&&typeof p.value==='string')form.append(p.name,p.value);req=message(decode(form.toString()),'request','http');
   }}
   const c=e?.response?.content,binary=c&&/^(?:image\/|audio\/|video\/|font\/|application\/(?:font|x-font))/i.test(c.mimeType||'');
   if(binary&&!req)stats.ignoredBodies++;
   const res=c&&(!binary||req)?message(decode(c.text,c.encoding),'response','http',req?.sequence):null;
   if((req?.data.command??req?.data.event??req?.data.gameCommand)==='bet'&&!res)stats.missingBetResponses++;
   if(Array.isArray(e?._webSocketMessages)){
    if(e._webSocketMessages.length>MAX_ITEMS)throw Error('Лимит WebSocket кадров.');const connection=++connections;
    for(const f of e._webSocketMessages){stats.webSocketFrames++;
     const direction=f?.type==='send'?'request':f?.type==='receive'?'response':null;
     if(!direction||f.opcode!==undefined&&f.opcode!==1){stats.unrecognizedWebSocketFrames++;continue;}
     if(!message(decode(f.data),'request'===direction?'request':'response','websocket',null,connection))stats.unrecognizedWebSocketFrames++;
    }
   }
   if(entries.length>before)stats.recognizedEntries++;
  }
  const warnings=[
   'Название Crown / Clover / Clower само по себе не доказывает переименование или одинаковые правила. Идентичность демо проверяется по короткой очищенной записи и экрану игры.',
   'Обычный HAR не сохраняет iframe postMessage и может не содержать WebSocket-кадры. Нулевые сетки не доказывают поздний старт или отсутствие тел в оригинале. Сохраните исходный HAR у себя; сначала проверим диагностику.',
  ];
  if(!stats.gridReplies)warnings.push('Нет ответов с полной сеткой SCJSlot (25 чисел с окружением или 5 колонок). Это только диагностика. Большую серию пока не записывайте.');
  if(!stats.initResponses)warnings.push('Не найден ответ с settings/init. Это не доказательство позднего старта; сначала переобработайте сохранённый оригинал.');
  if(stats.missingBetResponses||stats.betRepliesWithoutGrid||stats.orphanHttpBetReplies)warnings.push('Есть запросы bet без распознанного ответа, ответы bet без сетки или без HTTP-пары. Полнота не подтверждена.');
  if(stats.webSocketMessages)warnings.push('WebSocket сообщения сохранены в порядке кадров внутри соединения; HTTP и разные соединения не сведены в глобальный временной порядок. Пары WebSocket-запросов/ответов не выдумываются.');
  if(stats.unknownFieldsRemoved||stats.unsupportedActions||stats.rejectedValues||stats.unrecognizedWebSocketFrames)warnings.push('Часть полей, команд, значений или кадров не поддержана и не экспортирована. Пришлите короткий тест/диагностику; неизвестные имена и сырые значения не копируются.');
  if(stats.otherIdentityLabels)warnings.push('Есть другое неподдержанное обозначение игры/типа. Оно удалено; совместимость этой версии не подтверждена.');
  if(stats.oversizedBodies)warnings.push('Тела больше4 МБ пропущены. Полнота не подтверждена.');
  if(stats.malformedBodies)warnings.push('Есть нечитаемые тела. Сырые фрагменты и тексты ошибок не экспортируются.');
  const output={format:'shining-crown-intake/v1',version:'crown-cleaner-1',game:'Shining Crown / Clover / Clower (identity unverified)',source:'har',ordering:'har-entry-http-pair-then-stored-websocket-order',stats,entries,warnings};
  return {output,serialized:JSON.stringify(output,null,2),diagnostic:stats.gridReplies===0};
 }
 return Object.freeze({MAX_BYTES,extract});
})();
