'use strict';
// KA FortuneRabbit JSON /rmp + /command. Strict schema; no arbitrary keys/strings,
// IDs, raw bodies, URLs, headers, times or wallet values in output/diagnostics.
const RabbitHarSanitizer=(()=>{
 const MAX_BYTES=128*1024*1024,MAX_BODY=4*1024*1024,MAX_ITEMS=200000,MAX_NODES=3000000;
 const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),own=(v,k)=>Object.hasOwn(v,k);
 const privateKey=/token|session|user|player|account|balance|cookie|auth|secret|password|email|header|host|url|time|^si$|^sid$|^tid$|^un$|^bl$|^cr$|^pcr$|^obb$|^pbb$|^tsb$|^tsw$|^sdt$|^rd$|^psp$|^psd$|^lgn$|^es$|^ab$|^lvp$|^pg$|^pp$|^pn$|^ak$|^loc$|^on$|^jrd$|^to2?$|^mc$|^mi$|^cs$|^gs$|^ds$|^job$|^dpb$|^iSb$/i;
 const stateNums=new Set('sel cps ncps atb twg swm sw swu tw fsw fsr acb tfw dn nd pwa xjp rf sp asi'.split(' '));
 const stateFlags=new Set(['v','fs']);
 const initNums=new Set('mgs mwdm cbt mm cud cd gm gv rtp'.split(' '));
 const initFlags=new Set('ssd sct dbf cp nmb rsb rpa sps rww sgn sjp fs dnre srgp dtp ssw dap rrb drs'.split(' '));
 const levelNums=new Set('lvl xp bc cps sc wb'.split(' '));
// Reviewed-and-dropped (locale/device/transport/empty-config); not "unknown".
const dropKnown=new Set('tz mb cc ln jlc tb pac gm'.split(' '));
const requestNums=new Set('sel cps atb dn p lbi'.split(' '));
const commands=new Set(['startGame','selectGame','preconfig','spin','bonusPick','endBonusPick']);
const routine=new Set(['ping','png','endSession','gameRecall']);
const routineFamily={ping:'command',png:'rmp',endSession:'rmp',gameRecall:'rmp'};
 const isRabbit=v=>v==='FortuneRabbit';
 function extract(har){
  if(!obj(har)||!obj(har.log)||!Array.isArray(har.log.entries))throw Error('Нужен исходный HAR с log.entries, не очищенный JSON.');
  if(har.log.entries.length>MAX_ITEMS)throw Error('Лимит записей; разделите HAR.');
  const entries=[],contexts=new Map(),stats={harEntries:har.log.entries.length,recognizedEntries:0,requests:0,responses:0,startResponses:0,selectResponses:0,spinRequests:0,spinResponses:0,gridReplies:0,initGrids:0,alternateFrames:0,featureTriggers:0,freeStepReplies:0,coinStateReplies:0,freeStateReplies:0,terminalFeatureReplies:0,spinRepliesWithoutGrid:0,spinErrorReplies:0,missingSpinResponses:0,unmatchedSpinResponses:0,privateFieldsRemoved:0,unknownFieldsRemoved:0,reviewedDropFields:0,rejectedValues:0,unavailableBodies:0,malformedBodies:0,unsupportedBodies:0,oversizedBodies:0,foreignGameEntries:0,unidentifiedGameEntries:0,unsupportedActions:0,routineEntries:0,preflightEntries:0,httpErrorEntries:0};
  const diagnostics={bodyFormats:{request:{},response:{}},unknownValueTypes:{},unknownFields:{},httpStatuses:{},note:'Fixed categories and counters only. Unknown field NAMES (no values) are listed under unknownFields for review; original IDs, values and raw bytes are never exported.'};
  let nodes=0,totalBytes=0;
  function touch(depth=0){if(++nodes>MAX_NODES||depth>24)throw Error('Лимит структуры; разделите HAR.');}
  const countFormat=(side,k)=>{diagnostics.bodyFormats[side][k]=(diagnostics.bodyFormats[side][k]||0)+1;};
  const MAX_UNKNOWN=600;
  function unknown(k,v,prefix){const full=(prefix?prefix+'.':'')+k;
   if(privateKey.test(k)){stats.privateFieldsRemoved++;return;}
   if(dropKnown.has(k)){stats.reviewedDropFields++;return;}
   stats.unknownFieldsRemoved++;const t=v===null?'null':Array.isArray(v)?'array':typeof v;diagnostics.unknownValueTypes[t]=(diagnostics.unknownValueTypes[t]||0)+1;
   if(Object.keys(diagnostics.unknownFields).length<=MAX_UNKNOWN){const u=diagnostics.unknownFields[full]||(diagnostics.unknownFields[full]={count:0,types:{}});u.count++;u.types[t]=(u.types[t]||0)+1;if(t==='object'&&Object.keys(v).length<=24)u.keys=[...(new Set((u.keys||[]).concat(Object.keys(v))))];}
  }
  function number(v,integer=false,min=-1,max=1e9){touch();if((typeof v==='number'||typeof v==='string'&&/^-?(?:\d{1,10}(?:\.\d{1,8})?|\.\d{1,8})$/.test(v))&&Number.isFinite(Number(v))&&Number(v)>=min&&Number(v)<=max&&(!integer||Number.isInteger(Number(v))))return Number(v);stats.rejectedValues++;return undefined;}
  function flag(v){touch();if(typeof v==='boolean')return v;stats.rejectedValues++;return undefined;}
  function vector(v,{max=512,integer=false,min=-1,limit=1e9}={}){
   touch();if(!Array.isArray(v)||v.length>max){stats.rejectedValues++;return undefined;}
   return v.map(x=>{const n=number(x,integer,min,limit);return n===undefined?null:n;});
  }
  function matrix(v,depth){touch(depth);if(!Array.isArray(v)||v.length>128){stats.rejectedValues++;return undefined;}return v.map(a=>vector(a,{max:20000,integer:true,limit:1e8})??null);}
  function state(v,depth=0,prefix='md'){touch(depth);if(!obj(v)){stats.rejectedValues++;return undefined;}const out={};
   for(const[k,x]of Object.entries(v)){touch(depth);let z;
    if(stateNums.has(k))z=number(x);
    else if(stateFlags.has(k))z=flag(x);
    else if(k==='st')z=vector(x,{max:256,integer:true,limit:255});
    else if(['sm','snm','ssm'].includes(k))z=vector(x,{max:512,integer:true,limit:2147483647});
    else if(k==='swi')z=vector(x);
    else if(k==='as'){if(!Array.isArray(x)||x.length>256)stats.rejectedValues++;else z=x.map((a,i)=>state(a,depth+1,prefix+'.as['+i+']')??null);}
    else unknown(k,x,prefix);
    if(z!==undefined)out[k]=z;
   }return out;
  }
  function selected(v,depth=0,prefix='sgr'){touch(depth);if(!obj(v)){stats.rejectedValues++;return undefined;}const out={};
   for(const[k,x]of Object.entries(v)){let z;if(k==='lsd')z=state(x,depth+1,prefix+'.lsd');else if(k==='drs'||k==='pt')z=matrix(x,depth+1);else if(k==='cps')z=vector(x);else if(k==='gn'){if(isRabbit(x))z='FortuneRabbit';else stats.rejectedValues++;}else if(k==='e')z=flag(x);else if(k==='ec')z=number(x,true);else unknown(k,x,prefix);if(z!==undefined)out[k]=z;}return out;
  }
  function response(v,kind){const out={},p=kind==='startGame'||kind==='selectGame'?'root':kind;for(const[k,x]of Object.entries(v)){touch();let z;
   if(k==='md')z=state(x);
   else if(k==='sgr')z=selected(x);
   else if(kind==='selectGame'&&['lsd','drs','pt'].includes(k)){z=k==='lsd'?state(x):matrix(x,1);}
   else if(k==='cps'||kind==='startGame'&&['cup','dn','ase'].includes(k))z=vector(x);
   else if(kind==='bonusPick'&&k==='p')z=number(x,true);
   else if(k==='e')z=flag(x);
   else if(k==='ec')z=number(x,true);
   else if(k==='gn'){if(isRabbit(x))z='FortuneRabbit';else stats.rejectedValues++;}
   else if(kind==='startGame'&&initNums.has(k))z=number(x);
   else if(kind==='startGame'&&initFlags.has(k))z=flag(x);
   else if(kind==='startGame'&&k==='abp')z=vector(x);
   else if(kind==='spin'&&['xp','dl'].includes(k))z=number(x);
   else if(kind==='spin'&&k==='lvl'&&obj(x)){z={};for(const[kk,vv]of Object.entries(x)){if(levelNums.has(kk)){const n=number(vv);if(n!==undefined)z[kk]=n;}else unknown(kk,vv,p+'.lvl');}}
   else if(kind==='spin'&&k==='lvl'){stats.rejectedValues++;}
   else unknown(k,x,p);
   if(z!==undefined)out[k]=z;
  }return out;}
  function request(v){const out={};for(const[k,x]of Object.entries(v)){touch();let z;if(k==='gn'){if(isRabbit(x))z='FortuneRabbit';else stats.rejectedValues++;}else if(requestNums.has(k))z=number(x);else if(k==='pos')z=vector(x,{max:256,integer:true,limit:255});else unknown(k,x,'req');if(z!==undefined)out[k]=z;}return out;}
  function decode(raw,encoding,side){
   if(typeof raw!=='string'||!raw.length){stats.unavailableBodies++;countFormat(side,'unavailable');return null;}
   if(raw.length>MAX_BODY){stats.oversizedBodies++;countFormat(side,'oversized');return null;}
   totalBytes+=raw.length*2;if(totalBytes>MAX_BYTES*3)throw Error('Лимит объёма тел; разделите HAR.');
   if(encoding&&encoding!=='base64'){stats.unsupportedBodies++;countFormat(side,'unsupported-encoding');return null;}
   try{if(encoding==='base64')raw=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(raw),c=>c.charCodeAt(0)));
    for(let i=0;i<3;i++){
     const t=raw.trim();if(!t.startsWith('{')&&!t.startsWith('"')){const f=new URLSearchParams(raw);const a=['data','request','message'].map(k=>f.get(k)).find(v=>v&&/^[{"]/.test(v.trim()));if(!a){stats.unsupportedBodies++;countFormat(side,'unsupported-format');return null;}raw=a;}
     const v=JSON.parse(raw);if(typeof v==='string'){raw=v;continue;}if(!obj(v)){stats.unsupportedBodies++;countFormat(side,'not-object');return null;}countFormat(side,encoding==='base64'?'base64-json':'json');return v;
    }stats.unsupportedBodies++;countFormat(side,'wrapper-depth');return null;
   }catch{stats.malformedBodies++;countFormat(side,'malformed');return null;}
  }
  function decodePost(p){if(!obj(p)){return decode(undefined,undefined,'request');}if(typeof p.text==='string'&&p.text.length)return decode(p.text,p.encoding,'request');if(Array.isArray(p.params)){for(const k of ['data','request','message']){const v=p.params.find(v=>v?.name===k);if(v)return decode(v.value,undefined,'request');}}return decode(undefined,undefined,'request');}
  const grid=m=>Array.isArray(m?.st)&&m.st.length===18&&m.st.every(x=>Number.isInteger(x)&&x>=0&&x<=255);
  for(const entry of har.log.entries){
   let url;try{url=new URL(entry?.request?.url);}catch{continue;}
   const m=url.pathname.match(/^(.*\/kaga(?:\/[^/]+)*)\/(rmp|command)\/([A-Za-z]+)\/?$/);if(!m)continue;
   const kind=m[3];
   if(routineFamily[kind]===m[2]){stats.routineEntries++;continue;}
   if(!commands.has(kind)||kind==='startGame'&&m[2]!=='rmp'||kind!=='startGame'&&m[2]!=='command'){stats.unsupportedActions++;continue;}
   if(String(entry.request?.method||'POST').toUpperCase()==='OPTIONS'){stats.preflightEntries++;continue;}
   const status=entry.response?.status;if(Number.isInteger(status)&&status>=100&&status<=599){diagnostics.httpStatuses[status]=(diagnostics.httpStatuses[status]||0)+1;if(status>=400)stats.httpErrorEntries++;}
   const req=decodePost(entry.request?.postData),res=decode(entry.response?.content?.text,entry.response?.content?.encoding,'response');
   const context=url.origin+m[1],names=[req?.gn,res?.gn,res?.sgr?.gn].filter(x=>x!==undefined);
   const named=names.length>0,foreign=names.some(n=>!isRabbit(n));
   if(foreign){contexts.set(context,false);stats.foreignGameEntries++;continue;}
   if(named)contexts.set(context,true);
   if(!named&&!contexts.get(context)){stats.unidentifiedGameEntries++;continue;}
   let qrow,rrow;
   if(req){qrow={sequence:entries.length+1,direction:'request',kind,data:request(req)};entries.push(qrow);stats.requests++;if(kind==='spin')stats.spinRequests++;}
   if(res){const data=response(res,kind);rrow={sequence:entries.length+1,direction:'response',kind,...(qrow?{replyTo:qrow.sequence}:{}),data};entries.push(rrow);stats.responses++;
    if(kind==='startGame'){stats.startResponses++;if(grid(data.sgr?.lsd))stats.initGrids++;}
    if(kind==='selectGame'){stats.selectResponses++;if(grid(data.lsd))stats.initGrids++;}
    if(kind==='spin'){
     stats.spinResponses++;if(!qrow)stats.unmatchedSpinResponses++;
     const isErr=res.e===true;
     if(grid(data.md))stats.gridReplies++;else if(isErr)stats.spinErrorReplies++;else stats.spinRepliesWithoutGrid++;
     const md=data.md;if(md){stats.alternateFrames+=(md.as?.length||0);if(md.fsw>0)stats.featureTriggers++;if(md.fs===true)stats.freeStepReplies++;if(md.sm?.[4]===2)stats.coinStateReplies++;if(md.sm?.[4]===1)stats.freeStateReplies++;if(md.fs===true&&md.fsr===0)stats.terminalFeatureReplies++;}
    }
   }
   if(qrow||rrow)stats.recognizedEntries++;
   if(kind==='spin'&&qrow&&!rrow)stats.missingSpinResponses++;
  }
  const warnings=[];
  if(!stats.gridReplies)warnings.push('Нет Spin-ответов с полным native st[18]. Это диагностический файл, не полная серия. Большую серию пока не записывайте; сначала пришлите короткий очищенный тест.');
  if(!stats.startResponses&&!stats.selectResponses)warnings.push('Не найден startGame/selectGame. Сохраните исходный HAR и сначала переочистите его; отсутствие init не доказывает поздний старт записи.');
  if(stats.missingSpinResponses||stats.spinRepliesWithoutGrid||stats.unmatchedSpinResponses)warnings.push('Есть пропущенные/непарные ответы или ответы без полной сетки (не ошибки сервера). Полнота серии не подтверждена.');
  if(stats.spinErrorReplies)warnings.push('Есть spin-ответы с ошибкой сервера (e:true, без сетки): '+stats.spinErrorReplies+'. Это штатные отказы (завершение сеанса/таймаут и т.п.), не потерянные данные; серия до них полная.');
  if(stats.rejectedValues||stats.unknownFieldsRemoved||stats.unsupportedActions)warnings.push('Есть неподдержанные поля/значения/команды. Их значения удалены; имена (без значений) — в diagnostics.unknownFields. Сначала проверьте короткий очищенный тест; оригинал HAR оставьте у себя, чтобы я мог расширить список полей.');
  if(stats.malformedBodies||stats.unavailableBodies||stats.unsupportedBodies||stats.oversizedBodies||stats.httpErrorEntries)warnings.push('Есть недоступные/нечитаемые/слишком большие тела либо HTTP-ошибки. Сырые сообщения не экспортируются; проверьте HAR with content.');
  if(stats.foreignGameEntries||stats.unidentifiedGameEntries)warnings.push('Часть обмена относится к другой/неопределённой игре. Для большой серии используйте одну оригинальную игру KA FortuneRabbit и запись с её загрузки.');
  const output={version:'fortune-rabbit-ka-cleaner-1',game:'Fortune Rabbit Lock 2 Spin',provider:'KA Gaming',nativeGame:'FortuneRabbit',source:'har',ordering:'har-entry-request-response-no-deduplication',note:'Spin requests are transport calls, not a proven paid-spin count. st[18], masks and money are native protocol units, not guessed reel layout or RTP. Unknown values and original IDs are removed.',stats,diagnostics,entries,warnings};
  return{output,serialized:JSON.stringify(output,null,2),diagnostic:stats.gridReplies===0};
 }
 return Object.freeze({MAX_BYTES,extract});
})();
