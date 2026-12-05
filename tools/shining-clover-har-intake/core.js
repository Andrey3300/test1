'use strict';
// Black Lagoon method/spin/collect schema intake. NOT an outcome or RTP parser.
const CloverHarIntake=(()=>{
 const MAX_BYTES=128*1024*1024,MAX_BODY=4*1024*1024;
 const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 const privateKey=/token|session|balance|player|user|account|email|cookie|header|pass|secret|auth|signature|nonce|timestamp|currency|language|url|host|origin|address|trace|transaction|requestid|roundid|gameid|^ip$|id$|^time$|^date$/i;
 // Only names already observed by the diagnostic may expose numeric values.
 const amounts=new Set(['totalwinamount','winamount','denomination']);
 const known=new Set(['method','symbols',...amounts]);
 function extract(har){
  if(!object(har)||!object(har.log)||!Array.isArray(har.log.entries))throw Error('Нужен исходный HAR с log.entries.');
  if(har.log.entries.length>200000)throw Error('Слишком много записей HAR.');
  const stats={harEntries:har.log.entries.length,entriesInspected:0,exchanges:0,spinRequests:0,spinResponses:0,collectRequests:0,collectResponses:0,sameMethodHttpExchanges:0,missingOrDifferentMethod:0,symbolArrays:0,amountValues:0,privateSubtreesOmitted:0,unknownLeavesOmitted:0,invalidKnownValues:0,unavailableBodies:0,oversizedBodies:0,malformedBodies:0,unsupportedMethods:0,structureLimits:0};
  const aliases=new Map(),exchanges=[];let nodes=0,bytes=0;
  function alias(k){if(!aliases.has(k)){if(aliases.size>=2000){stats.structureLimits++;return 'fieldOverflow';}aliases.set(k,'field'+(aliases.size+1));}return aliases.get(k);}
  function clean(v,key='',depth=0){
   if(++nodes>1500000)throw Error('Лимит структуры. Экспорт не создан.');
   if(depth>16){stats.structureLimits++;return {type:'depthLimit'};}
   if(key==='method')return v==='spin'||v==='collect'?v:{type:typeof v};
   if(amounts.has(key)){
    if(typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1e9){stats.amountValues++;return v;}
    stats.invalidKnownValues++;return {type:'rejectedAmount'};
   }
   if(key==='symbols'){
    if(Array.isArray(v)&&v.length>0&&v.length<=500&&v.every(n=>Number.isInteger(n)&&n>=0&&n<=255)){stats.symbolArrays++;return v.slice();}
    stats.invalidKnownValues++;return {type:'rejectedSymbols'};
   }
   if(Array.isArray(v)){
    if(v.length>500){stats.structureLimits++;return {type:'array',length:v.length,truncated:true};}
    return {type:'array',length:v.length,items:v.map(x=>clean(x,'',depth+1))};
   }
   if(object(v)){
    const fields={};let count=0;
    for(const [k,x]of Object.entries(v)){
     if(++count>200){stats.structureLimits++;break;}
     if(privateKey.test(k)){stats.privateSubtreesOmitted++;continue;}
     // Case-sensitive names prevent ambiguous alias collisions or spoofed keys.
     fields[known.has(k)?k:alias(k)]=clean(x,known.has(k)?k:'',depth+1);
    }
    return {type:'object',fields};
   }
   stats.unknownLeavesOmitted++;return {type:v===null?'null':typeof v};
  }
  function decode(container){
   const text=container?.text;if(typeof text!=='string'||!text.length){stats.unavailableBodies++;return null;}
   if(text.length>MAX_BODY){stats.oversizedBodies++;return null;}
   bytes+=text.length;if(bytes>MAX_BYTES)throw Error('Лимит объёма тел. Экспорт не создан.');
   try{
    if(container.encoding&&container.encoding!=='base64'){stats.malformedBodies++;return null;}
    const raw=container.encoding==='base64'?new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(text),c=>c.charCodeAt(0))):text;
    const v=JSON.parse(raw);
    if(!object(v)||!['spin','collect'].includes(v.method)){stats.unsupportedMethods++;return null;}
    return v;
   }catch{stats.malformedBodies++;return null;}
  }
  for(const e of har.log.entries){
   stats.entriesInspected++;
   // The observed protocol has a top-level method in JSON HTTP bodies.
   // No guessing from URL/query/headers, nested strings or SCJSlot commands.
   const req=decode(e?.request?.postData),res=decode(e?.response?.content);
   if(!req&&!res)continue;
   if(exchanges.length>=10000)throw Error('Лимит обменов. Экспорт не создан.');
   const item={exchange:exchanges.length+1,link:'same-har-http-entry'};
   if(req){stats[req.method+'Requests']++;item.request=clean(req);}
   if(res){stats[res.method+'Responses']++;item.response=clean(res);}
   if(req&&res&&req.method===res.method)stats.sameMethodHttpExchanges++;else stats.missingOrDifferentMethod++;
   exchanges.push(item);
  }
  stats.exchanges=exchanges.length;
  return {format:'black-lagoon-clover-intake',version:'clover-intake-1',target:'Shining Clover / Black Lagoon Games (user-selected)',status:'schema-intake-not-outcome-parser',notes:[
   'Only top-level JSON method spin/collect; both HTTP directions kept independently. Same HAR entry is not proof of a complete paid cycle.',
   'Unknown field names use local aliases, unknown primitive values are types only. No alias dictionary or original names exported.',
   'Only numeric totalwinamount/winamount/denomination and bounded integer symbols arrays retain values. Units, scene layout and payout meaning are not inferred.',
   'No SCJSlot, RTP calculation, round reconstruction or game replacement. This report cannot prove capture completeness.'
  ],stats,exchanges};
 }
 return {extract,MAX_BYTES};
})();
if(typeof module!=='undefined')module.exports=CloverHarIntake;
