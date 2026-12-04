'use strict';
// Numeric Play'n GO flyp packets only. No network, persistence or raw pass-through.
const BookHarSanitizer=(()=>{
 const MAX_BYTES=128*1024*1024,MAX_BODY=4*1024*1024;
 const hidden=new Set([52,91,101,103,127]); // balance, identity, authentication, time
 const int=(s,max=1000000000)=>/^\d{1,10}$/.test(s)&&Number.isSafeInteger(Number(s))&&Number(s)<=max;
 const number=s=>/^-?\d{1,10}(?:\.\d{1,8})?$/.test(s)&&Number.isFinite(Number(s))&&Math.abs(Number(s))<=1000000000;
 function body(content){
  if(!content||typeof content.text!=='string')return '';
  if(content.text.length>MAX_BODY)throw Error('body limit');
  if(!content.encoding)return content.text;
  if(content.encoding!=='base64')throw Error('encoding');
  return new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(content.text),c=>c.charCodeAt(0)));
 }
 function unwrap(text){
  if(typeof text!=='string'||text.length>MAX_BODY)return null;
  text=text.trimStart();
  // Some gateways wrap the same packet in JSON or URL-encoded form data.
  // Read only fixed wrapper keys. Never return or export arbitrary JSON fields.
  if(text.startsWith('{')){
   let obj;try{obj=JSON.parse(text);}catch{return null;}
   const values=['d','data'].filter(k=>Object.hasOwn(obj,k)).map(k=>obj[k]);
   if(values.length!==1||typeof values[0]!=='string')return null;
   text=values[0];if(!text.startsWith('d='))text='d='+text;
  }
  if(!/[\r\n]/.test(text)){
   const p=new URLSearchParams(text);if(p.getAll('d').length!==1)return null;
   text='d='+p.get('d');
  }
  if(!text.startsWith('d='))return null;
  return text.slice(2).split(/\r\n|\n|\r/);
 }
 function requestText(request){
  const post=request?.postData;
  if(typeof post?.text==='string')return post.text;
  if(Array.isArray(post?.params)){const p=post.params.filter(p=>p?.name==='d');if(p.length===1&&typeof p[0].value==='string')return 'd='+p[0].value;}
  return '';
 }
 function shape(text){
  if(typeof text!=='string'||!text.trim())return 'empty';
  const s=text.trimStart();
  if(s.startsWith('d=')||s.startsWith('d%3D'))return 'packetLike';
  if(s.startsWith('{')||s.startsWith('['))return 'jsonLike';
  if(s.startsWith('<'))return 'markupLike';
  if(/^[A-Za-z0-9_.%-]+=/.test(s))return 'formLike';
  return 'other';
 }
 function command(line){
  const t=line.trim().split(/\s+/),op=t.shift();
  if(!/^\d{1,3}$/.test(op))return null;
  const code=Number(op);
  // Startup parameters may include IDs/tickets. Keep the opcode only, never values.
  if(code===104)return {code,args:[],...(t.length?{parametersRemoved:true}:{})};
  if(!t.every(number))return null;
  const a=t.map(Number);
  if(code===1&&[3,4].includes(a.length)&&t.every(s=>int(s,1000000))&&a[0]>=1&&a[0]<=5&&a[1]>=1&&a[1]<=10&&a[2]>=1&&a[2]<=1000000&&(a.length===3||a[3]===1))return {code,args:a};
  if(code===104&&a.length===0)return {code,args:a};
  if(code===0&&a.length===0)return {code,args:a};
  if(code===2&&a.length===1&&a[0]===6)return {code,args:a};
  if(code===7&&a.length===1&&int(t[0],10000))return {code,args:a};
  if(code===4&&a.length===1&&int(t[0],7))return {code,args:a};
  return null;
 }
 function record(line,stats,unknown){
  const m=/^(\d{1,3})(?:\s|$)/.exec(line.trim());
  if(!m){stats.rejectedRecords++;return null;}
  const code=Number(m[1]);
  if(hidden.has(code)){stats.privateRecordsRemoved++;return null;}
  // Preserve declared RTP only from the exact known custom XML, not arbitrary XML.
  if(code===57){
   try{const xml=JSON.parse(line.trim().slice(2).trim());const r=/^<custom>\s*<RTP Value="(\d{1,3}(?:\.\d{1,8})?)"\s*\/>\s*<\/custom>$/.exec(xml);if(r&&Number(r[1])<=100)return {code,rtp:Number(r[1])};}catch{}
   stats.rejectedRecords++;return null;
  }
  if(![1,2,3,4,6,7,54,60,83,104,109].includes(code)){unknown.add(code);stats.unknownRecords++;return null;}
  const t=line.trim().split(/\s+/).slice(1);
  if(t.length>512||!t.every(number)){stats.rejectedRecords++;return null;}
  const a=t.map(Number);let ok=false;
  if(code===1){
   // Header coin/lines/denomination +15 symbols +mode +winning-line count,
   // followed by five fields per line win, then ten adjacent reel symbols.
   const n=a[19];ok=a.length>=30&&a[0]>=1&&a[0]<=5&&a[1]>=1&&a[1]<=10&&a[2]>0&&a[2]<=1000000&&Number.isInteger(n)&&n>=0&&n<=100&&a.length===30+5*n;
   if(ok){const small=[...a.slice(3,19),...a.slice(20+5*n)];ok=small.every(v=>Number.isInteger(v)&&v>=0&&v<=1000);}
   if(ok)for(let i=0;i<n;i++){const w=a.slice(20+5*i,25+5*i);if(!w.slice(0,4).every(v=>Number.isInteger(v)&&v>=0&&v<=1000)||w[4]<0)ok=false;}
  }else if(code===2){ok=a.length>=1&&a.length<=32&&t.slice(0,Math.min(2,t.length)).every(s=>int(s,1000));}
  else if(code===3){ok=a.length===5&&[0,1].includes(a[0])&&a.slice(1).every(v=>v>=0);}
  else if(code===4||code===7){ok=a.length>=1&&a.length<=16&&a.every(v=>v>=0);}
  else if(code===54){ok=a.length>=3&&int(t[0],200)&&a.length===a[0]+2&&a.every(v=>Number.isInteger(v)&&v>=0&&v<=1000000);}
  else if(code===60){ok=a.length===4&&a[0]>=0&&a[0]<=100&&a.slice(1).every(v=>v>=0&&v<=1000);}
  else if(code===104){ok=a.length===0||(a.length===1&&int(t[0],1000));}
  else if(code===6){ok=a.length===0||(a.length===1&&int(t[0],1000));}
  else if(code===83){ok=a.length===1&&int(t[0],1000);}
  else if(code===109){ok=a.length===0;}
  if(!ok){stats.rejectedRecords++;return null;}
  return {code,args:a};
 }
 // Diagnostics use only numeric opcodes and type/count descriptors, never tokens.
 function addShape(map,line){
  const t=line.trim().split(/\s+/),m=/^\d{1,3}$/.test(t[0])?Number(t.shift()):null;
  if(m===null)return;
  const count=Math.min(t.length,513),numeric=Math.min(t.filter(number).length,513);
  const key=[m,count,numeric].join(':');
  if(map.has(key))map.get(key).occurrences++;
  else if(map.size<200)map.set(key,{code:m,argumentCount:count,numericArgumentCount:numeric,occurrences:1});
 }
 function extract(har){
  if(!Array.isArray(har?.log?.entries))throw Error('Это не HAR: не найден массив log.entries.');
  if(har.log.entries.length>100000)throw Error('В HAR больше 100 000 записей. Разделите запись на части.');
  const stats={totalEntries:har.log.entries.length,endpointEntries:0,exportedEntries:0,commandPackets:0,paidSpinCommands:0,initCommands:0,bonusStartCommands:0,progressCommands:0,collectCommands:0,spinFrames:0,packetsWithGrids:0,missingResponses:0,unreadableResponses:0,rejectedRequests:0,rejectedRecords:0,unknownRecords:0,privateRecordsRemoved:0,handshakePacketsRemoved:0,signatureMatchedEntries:0,signatureMatchedOtherEndpoint:0,responsePacketCandidates:0,initResponses:0,startupPacketsRecovered:0,missingSpinResponses:0,missingBonusResponses:0,missingOtherResponses:0};
  const diagnostic={httpEntries:0,postEntries:0,requestBodies:0,responseBodies:0,responseDecodeFailures:0,webSocketMessages:0,requestShapes:{empty:0,packetLike:0,jsonLike:0,markupLike:0,formLike:0,other:0},responseShapes:{empty:0,packetLike:0,jsonLike:0,markupLike:0,formLike:0,other:0}};
  const entries=[],unknown=new Set(),requestShapes=new Map(),omittedResponseShapes=new Map();
  for(const e of har.log.entries){
   let url;try{url=new URL(e?.request?.url);}catch{continue;}
   if(Array.isArray(e._webSocketMessages))diagnostic.webSocketMessages+=e._webSocketMessages.length;
   if(!['http:','https:'].includes(url.protocol))continue;
   diagnostic.httpEntries++;
   if(e.request?.method==='POST')diagnostic.postEntries++;
   const text=requestText(e.request);
   if(text)diagnostic.requestBodies++;
   diagnostic.requestShapes[shape(text)]++;
   let reply='',decodeFailed=false;
   try{reply=body(e.response?.content);}catch{decodeFailed=true;diagnostic.responseDecodeFailures++;}
   if(reply)diagnostic.responseBodies++;
   diagnostic.responseShapes[shape(reply)]++;
   const requestLines=unwrap(text),lines=unwrap(reply);
   const envelope=!!(requestLines&&requestLines.length>=3&&int(requestLines[0].trim()));
   if(envelope)for(const line of requestLines.slice(2))if(line.trim())addShape(requestShapes,line);
   const signature=envelope&&requestLines.slice(2).some(line=>command(line));
   const previewStats={rejectedRecords:0,privateRecordsRemoved:0,unknownRecords:0};
   const preview=lines?lines.filter(line=>line.trim()).map(line=>record(line,previewStats,new Set())).filter(Boolean):[];
   const startupResponse=(preview.some(r=>r.code===104)&&preview.some(r=>[54,60].includes(r.code)))||(preview.some(r=>r.code===54)&&preview.some(r=>r.code===60));
   const knownEndpoint=/\/flyp\/?$/i.test(url.pathname);
   // Gateways may rename flyp. Detect its envelope + validated game command,
   // never by exporting URLs or guessing that any JSON is a game response.
   if(preview.some(r=>r.code===1))stats.responsePacketCandidates++;
   if(signature){stats.signatureMatchedEntries++;if(!knownEndpoint)stats.signatureMatchedOtherEndpoint++;}
   if(!knownEndpoint&&!signature&&!(envelope&&startupResponse))continue;
   if(knownEndpoint)stats.endpointEntries++;
   if(!envelope){stats.rejectedRequests++;continue;}
   const rawCommands=requestLines.slice(2).filter(s=>s.trim());
   const commands=[];
   for(const line of rawCommands){
    if(/^\s*(?:101|103)(?:\s|$)/.test(line)){stats.handshakePacketsRemoved++;continue;}
    const c=command(line);if(c)commands.push(c);else stats.rejectedRequests++;
   }
   // Authentication-only exchanges must not contribute response identity or noise.
   if(!commands.length&&!startupResponse)continue;
   if(startupResponse&&!commands.some(c=>c.code===104))stats.startupPacketsRecovered++;
   if(decodeFailed)stats.unreadableResponses++;
   if(!reply){stats.missingResponses++;if(commands.some(c=>c.code===1))stats.missingSpinResponses++;else if(commands.some(c=>[2,7].includes(c.code)))stats.missingBonusResponses++;else stats.missingOtherResponses++;}
   const records=[];
   if(reply&&!lines)stats.unreadableResponses++;
   if(lines)for(const line of lines){if(!line.trim())continue;const r=record(line,stats,unknown);if(r)records.push(r);else if(!hidden.has(Number(/^\s*(\d{1,3})(?:\s|$)/.exec(line)?.[1])))addShape(omittedResponseShapes,line);}
   const row={sequence:entries.length+1,commands,records};
   const status=e.response?.status;if(Number.isInteger(status)&&status>=100&&status<=599)row.httpStatus=status;
   if(!reply)row.responseBodyMissing=true;
   if(reply&&!records.length)row.responseNoExportableRecords=true;
   if(!records.length)row.responseUnavailable=true;
   if(records.some(r=>[104,54,60].includes(r.code)))stats.initResponses++;
   entries.push(row);stats.commandPackets++;
   for(const c of commands){if(c.code===1)stats.paidSpinCommands++;if(c.code===104)stats.initCommands++;if(c.code===2)stats.bonusStartCommands++;if(c.code===7)stats.progressCommands++;if(c.code===4&&c.args[0]===0)stats.collectCommands++;}
   const frames=records.filter(r=>r.code===1).length;stats.spinFrames+=frames;if(frames)stats.packetsWithGrids++;
  }
  stats.exportedEntries=entries.length;
  diagnostic.requestCommandShapes=[...requestShapes.values()];
  diagnostic.omittedResponseRecordShapes=[...omittedResponseShapes.values()];
  const output={format:'playngo-book-of-dead-extract/v1',cleanerVersion:'2026-11-29-startup-diagnostics-3',game:{selectedProfile:'book-of-dead',selectionSource:'user-selected; not auto-detected or domain-filtered'},policy:'Validated numeric game commands/records only. No source URLs, headers, cookies, sessions, packet IDs, balances, identity, timestamps, source filenames or raw bodies. Duplicates and order preserved. Manual review required.',stats,diagnostic,unknownRecordCodes:[...unknown].sort((a,b)=>a-b),entries};
  return {output,serialized:JSON.stringify(output,null,2)};
 }
 return Object.freeze({extract,MAX_BYTES});
})();
