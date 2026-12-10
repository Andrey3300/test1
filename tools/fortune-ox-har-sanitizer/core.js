'use strict';
// Fortune Ox / PG Soft game 98 only (e.g. slotslaunch.com/pocket-games-soft/fortune-ox).
// Reviewed JSON fields and binary protobuf tags from client 98/assets/main/index.37ab3.js.
// No raw buffers, URLs, hostnames, headers, cookies, tokens, passwords, balances or unknown strings exported.
const OxHarSanitizer=(()=>{
 const MAX_BYTES=128*1024*1024,MAX_BODY=4*1024*1024,MAX_NODES=3000000;
 const OX_ACTIVE=[0,1,2,4,5,6,7,8,9,10],OX_CORNERS=[3,11];
 const SYMBOL_NAMES={0:'WILD',1:'NONE',2:'H1_INGOTS',3:'H2_CHEST',4:'H3_BAG',5:'H4_PACKETS',6:'H5_ORANGES',7:'H6_CRACKERS'};
 const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),own=(v,k)=>Object.hasOwn(v,k);
 const numeric=v=>(typeof v==='number'||typeof v==='string'&&/^-?(?:\d{1,10}(?:\.\d{1,8})?|\.\d{1,8})$/.test(v))&&Number.isFinite(Number(v))&&Math.abs(Number(v))<=1e9;
 // Reviewed scalar fields across TransactionModel / SlotTransactionModel / COXTransactionModel
 const scalarKeys=new Set('st nst pf aw tb tbb tw np cs ml sw gw gwt ctw cwc pcwc fb rc wc maxwm mxl'.split(' '));
 const flagKeys=new Set('rf rtf fs im itw'.split(' '));
 const privateKey=/token|session|balance|player|user|auth|cookie|secret|password|email|header|url|host|currency|^bl$|^blb$|^blab$|^atk$|^tk$|^otk$|^hashr$|^ge$|^wid$|^wt$|^wk$|^pid$|^pcd$|^nkn$|^cc$|^ioph$|^lau$|^bau$|^geu$|^sdn$|^cid$|^uid$/i;
 const binaryCodes=new Set('truncated-varint varint-overflow varint-too-long too-many-fields invalid-tag truncated-fixed truncated-bytes unsupported-wire short-shuffle packed-range packed-count invalid-utf8 nested-field grid-length negative-int32-cell empty-cell-99 symbol-range'.split(' '));
 const fail=code=>{const e=Error('Binary decoding failed');e.binaryCode=code;throw e;};
 const errorCode=e=>binaryCodes.has(e?.binaryCode)?e.binaryCode:'nested-field';
 const utf8=new TextDecoder('utf-8',{fatal:true});
 const round2=n=>Math.round((n+Number.EPSILON)*100)/100;
 const round4=n=>Math.round((n+Number.EPSILON)*10000)/10000;

 function readVar(bytes,start){let n=0n,s=0n,i=start;for(let k=0;k<10;k++){if(i>=bytes.length)fail('truncated-varint');const b=bytes[i++];if(k===9&&b>1)fail('varint-overflow');n|=BigInt(b&127)<<s;if(b<128)return[n,i];s+=7n;}fail('varint-too-long');}
 function protobuf(bytes){let i=0;const fields=[];while(i<bytes.length){if(fields.length>20000)fail('too-many-fields');let tag;[tag,i]=readVar(bytes,i);const n=Number(tag>>3n),t=Number(tag&7n);if(n<1||n>536870911)fail('invalid-tag');let v;if(t===0)[v,i]=readVar(bytes,i);else if(t===1||t===5){const size=t===1?8:4;if(i+size>bytes.length)fail('truncated-fixed');v=bytes.slice(i,i+size);i+=size;}else if(t===2){let size;[size,i]=readVar(bytes,i);if(size>BigInt(bytes.length-i))fail('truncated-bytes');v=bytes.slice(i,i+Number(size));i+=Number(size);}else fail('unsupported-wire');fields.push({n,t,v});}return fields;}
 // PG Soft game 98 transport shuffle: constant sum = 17 (9 + 8)
 function unshuffle(bytes){if(bytes.length<11)fail('short-shuffle');const a=Array.from(bytes),pos=17%(a.length-1),key=a[pos];a.splice(pos,1);let x=BigInt(key+17),y=x+1n;const order=[];for(let i=a.length-1;i>0;i--){let z=x,w=y;x=w;z^=z<<23n;z^=z>>17n;z^=w;z^=w>>26n;y=z;order[i-1]=Number((w+z)%BigInt(i+1));}for(let i=1;i<a.length;i++){const j=order[i-1];[a[i],a[j]]=[a[j],a[i]];}return new Uint8Array(a);}
 const float=b=>new DataView(b.buffer,b.byteOffset,b.byteLength).getFloat64(0,true),ascii=b=>{try{return utf8.decode(b);}catch{fail('invalid-utf8');}};

 function matchEndpoint(rawUrl){
  if(typeof rawUrl!=='string'||!rawUrl)return null;
  let u;try{u=new URL(rawUrl);}catch{return null;}
  const direct=u.pathname.match(/\/fortune-ox\/v\d+\/(Spin|GameInfo\/Get)\/?$/i);
  if(direct)return direct;
  // Support proxy wrappers (e.g. ?url=.../fortune-ox/v4/Spin) without ever storing or exporting the URL
  for(const k of['url','target','endpoint','path']){
   const val=u.searchParams.get(k);
   if(!val)continue;
   let p=val;
   try{p=new URL(val,u.origin).pathname;}catch{}
   const wrapped=p.match(/\/fortune-ox\/v\d+\/(Spin|GameInfo\/Get)\/?$/i);
   if(wrapped)return wrapped;
  }
  return null;
 }

 function isCompleteOxGrid(r){
  return Array.isArray(r)&&r.length===12
   &&OX_ACTIVE.every(i=>Number.isInteger(r[i])&&r[i]>=0&&r[i]<=7)
   &&OX_CORNERS.every(i=>r[i]===99||(Number.isInteger(r[i])&&r[i]>=0&&r[i]<=7));
 }

 function extract(har){
  if(!object(har)||!object(har.log)||!Array.isArray(har.log.entries))throw Error('Нужен исходный HAR с log.entries.');
  if(har.log.entries.length>200000)throw Error('Лимит записей.');
  let nodes=0,bodyBytes=0;
  const refs=new Map(),entries=[];
  const stats={harEntries:har.log.entries.length,ignoredEntries:0,recognizedEntries:0,spinRequests:0,spinResponses:0,gridReplies:0,gameInfoResponses:0,initGrids:0,requestsWithoutResponse:0,responsesWithoutRequest:0,responsesWithoutGrid:0,binaryMessages:0,partialBinaryMessages:0,jsonMessages:0,unknownFieldsRemoved:0,privateFieldsRemoved:0,rejectedValues:0,unavailableBodies:0,unsupportedBodies:0,malformedBodies:0,oversizedBodies:0,localRoundRefs:0,preflightEntries:0,httpErrorEntries:0};
  const diagnostics={binaryIssues:{},binaryUnknownFields:{},unknownJsonValueTypes:{},bodyFormats:{request:{},response:{}},httpStatuses:{},note:"Schema/type metadata only; unknown values, JSON key names, error messages, text fragments, URLs, credentials, balances, IDs and raw bytes are not exported."};
  let lastBodyDiagnostic=null,bodyIssues=[],bodyRequest=false,binaryStage='shuffle';

  function issue(stage,code,field){const detail={stage,code,...(field===undefined?{}:{field})},key=(bodyRequest?'request:':'response:')+stage+':'+(field??'packet')+':'+code;diagnostics.binaryIssues[key]=(diagnostics.binaryIssues[key]||0)+1;if(bodyIssues.length<16)bodyIssues.push(detail);}
  const sizeBucket=n=>n===0?"empty":n<=64?"1-64":n<=256?"65-256":n<=1024?"257-1024":n<=8192?"1025-8192":"over8192";
  function unknownBinary(f,request){const map=diagnostics.binaryUnknownFields,key=(request?"request:":"response:")+(f.n<=2048?f.n:"other")+":"+f.t,slot=Object.hasOwn(map,key)?key:Object.keys(map).length<255?key:"overflow";const row=map[slot]??={count:0,valueClasses:{}};row.count++;const category=f.t===0?(f.v<=1000n?"small-varint":"large-varint"):f.t===1||f.t===5?"fixed-width":"bytes-"+sizeBucket(f.v.length);row.valueClasses[category]=(row.valueClasses[category]||0)+1;}
  function unknownJson(v){const type=v===null?"null":Array.isArray(v)?"array":typeof v;diagnostics.unknownJsonValueTypes[type]=(diagnostics.unknownJsonValueTypes[type]||0)+1;}
  function bodyDone(request,format,details={}){const map=diagnostics.bodyFormats[request?"request":"response"];map[format]=(map[format]||0)+1;lastBodyDiagnostic={format,...details};}
  const touch=()=>{if(++nodes>MAX_NODES)throw Error('Лимит структуры.');};
  function ref(v){if(typeof v!=='string'||!/^\d{1,32}$/.test(v)){stats.rejectedValues++;return undefined;}if(!refs.has(v))refs.set(v,'round-'+(refs.size+1));stats.localRoundRefs=refs.size;return refs.get(v);}
  function num(v){touch();if(numeric(v))return Number(v);stats.rejectedValues++;return undefined;}
  function vector(v,max=100,limit=1e9){if(!Array.isArray(v)||v.length>max){stats.rejectedValues++;return undefined;}return v.map(x=>{const n=num(x);return n!==undefined&&n>=0&&n<=limit?n:null;});}
  // Fortune Ox has 10 paylines (keys 1..10, also tolerate 0) and 12 board positions (0..11)
  function lineMap(v,positions=false){
   if(!object(v)){stats.rejectedValues++;return undefined;}
   const out={};
   for(const[k,x]of Object.entries(v)){
    touch();
    if(!/^(?:[0-9]|10)$/.test(k)){stats.unknownFieldsRemoved++;continue;}
    const z=positions?vector(x,12,11):num(x);
    if(z!==undefined)out[k]=z;
   }
   return out;
  }
  function flag(v){touch();if(v===true||v===false)return v;if(v===0||v===1)return Boolean(v);stats.rejectedValues++;return undefined;}
  function featureCounts(v){touch();if(v===null)return null;if(!object(v)||Object.keys(v).length>2){stats.rejectedValues++;return undefined;}const out={};for(const[k,x]of Object.entries(v)){if(!['1','4'].includes(k)||!Number.isInteger(x)||x<0||x>1000){stats.rejectedValues++;return undefined;}out[k]=x;}return out;}
  function featureCountEntry(bytes){try{if(bytes.length>64)throw Error('map');const fields=protobuf(bytes),key=fields.find(f=>f.n===1),value=fields.find(f=>f.n===2);if(fields.length!==2||!key||!value||key.t!==0||value.t!==0||![1n,4n].includes(key.v)||value.v>1000n)throw Error('map');return{key:Number(key.v),value:Number(value.v)};}catch(e){issue('reviewed-field',errorCode(e),56);stats.rejectedValues++;return undefined;}}

  function gridJson(v,field){
   if(!Array.isArray(v)||v.length!==12){issue('grid-validation','grid-length',field);stats.rejectedValues++;return undefined;}
   let negative=false,emptyActive=false,range=false;
   const out=v.map((raw,idx)=>{
    touch();
    const n=numeric(raw)?Number(raw):NaN;
    if(!Number.isInteger(n)){range=true;return null;}
    if(n<0){negative=true;return null;}
    if(OX_CORNERS.includes(idx)){if(n===99||(n>=0&&n<=7))return n;range=true;return null;}
    if(n>=0&&n<=7)return n;
    if(n===99){emptyActive=true;return null;}
    range=true;return null;
   });
   if(negative){issue('grid-validation','negative-int32-cell',field);stats.rejectedValues++;}
   if(emptyActive){issue('grid-validation','empty-cell-99',field);stats.rejectedValues++;}
   if(range){issue('grid-validation','symbol-range',field);stats.rejectedValues++;}
   return out;
  }

  function si(v){
   if(!object(v))return undefined;
   const out={};
   for(const[k,x]of Object.entries(v)){
    touch();
    let z;
    if(k==='sid'||k==='psid')z=ref(x);
    else if(privateKey.test(k)){stats.privateFieldsRemoved++;continue;}
    else if(flagKeys.has(k))z=x===null?null:flag(x);
    else if(k==='fstc')z=featureCounts(x);
    else if(k==='rc'||k==='wc'){if(x===null)z=null;else if(Number.isInteger(x)&&x>=0&&x<=1000)z=x;else stats.rejectedValues++;}
    else if(scalarKeys.has(k))z=x===null?null:num(x);
    else if(k==='rl'||k==='orl')z=x===null?null:gridJson(x,k);
    else if(k==='wp')z=x===null?null:lineMap(x,true);
    else if(k==='lw'||k==='rw')z=x===null?null:lineMap(x,false);
    else if(k==='rwsp'){
     if(x===null)z=null;
     else if(object(x))z=lineMap(x,false);
     else if(typeof x==='string'&&x.length<=4096){try{z=lineMap(JSON.parse(x),false);}catch{stats.rejectedValues++;}}
     else stats.rejectedValues++;
    }else{stats.unknownFieldsRemoved++;unknownJson(x);continue;}
    if(z!==undefined)out[k]=z;
   }
   return out;
  }

  function json(raw,request,kind){
   if(!object(raw))return null;
   if(request){
    const out={};
    for(const[k,x]of Object.entries(raw)){
     touch();
     if(k==='cs'||k==='ml'){const n=num(x);if(n!==undefined&&n>0)out[k]=n;else if(n!==undefined)stats.rejectedValues++;}
     else if(privateKey.test(k)||['id','gid','sid','psid','wk','atk','tk','otk'].includes(k))stats.privateFieldsRemoved++;
     else{stats.unknownFieldsRemoved++;unknownJson(x);}
    }
    return Object.keys(out).length||kind==='game-info'?out:null;
   }
   const dt=object(raw.dt)?raw.dt:raw;
   const spin=object(dt.si)?dt.si:object(dt.ls?.si)?dt.ls.si:null;
   const out={};
   if(spin)out.si=si(spin);
   if(kind==='game-info'){
    for(const k of Object.keys(dt)){
     if(k==='si'||k==='ls')continue;
     if(k==='cs'||k==='ml'||k==='mxl'||k==='maxwm'){
      const z=Array.isArray(dt[k])?vector(dt[k]):num(dt[k]);
      if(z!==undefined)out[k]=z;
     }else if(k==='wt'&&object(dt.wt)){
      const wt={};
      for(const wk of['mw','bw','mgw','smgw'])if(own(dt.wt,wk)){const n=num(dt.wt[wk]);if(n!==undefined&&n>=0)wt[wk]=n;}
      if(Object.keys(wt).length)out.wt=wt;
     }else if(privateKey.test(k)||['oj','occ','trd','uiogc','jc','gm','ec','gcv','gid'].includes(k)){
      stats.privateFieldsRemoved++;
     }else{
      stats.unknownFieldsRemoved++;unknownJson(dt[k]);
     }
    }
   }
   if(raw.err)out.errorPresent=true;
   if(!Object.keys(out).length)return null;
   return out;
  }

  function packed(bytes,max=100){const out=[];let i=0;while(i<bytes.length){let n;[n,i]=readVar(bytes,i);if(n>1000000000n)fail('packed-range');if(out.length>=max)fail('packed-count');out.push(Number(n));}return out;}

  function gridOxPacked(bytes,field){
   const out=[];let i=0,negative=false,emptyActive=false,range=false;
   while(i<bytes.length){
    let n;[n,i]=readVar(bytes,i);
    if(out.length>=12)fail('packed-count');
    if(n>0xffffffffn&&n<0xffffffff80000000n)fail('packed-range');
    const idx=out.length,v=Number(BigInt.asIntN(32,n));
    if(v<0){negative=true;out.push(null);}
    else if(OX_CORNERS.includes(idx)){if(v===99||(v>=0&&v<=7))out.push(v);else{range=true;out.push(null);}}
    else{if(v>=0&&v<=7)out.push(v);else if(v===99){emptyActive=true;out.push(null);}else{range=true;out.push(null);}}
   }
   if(out.length!==12){issue('grid-validation','grid-length',field);stats.rejectedValues++;return undefined;}
   if(negative){issue('grid-validation','negative-int32-cell',field);stats.rejectedValues++;}
   if(emptyActive){issue('grid-validation','empty-cell-99',field);stats.rejectedValues++;}
   if(range){issue('grid-validation','symbol-range',field);stats.rejectedValues++;}
   return out;
  }

  function binary(bytes,request,kind){
   binaryStage='protobuf-top';
   const fields=protobuf(bytes),out={};
   // Reviewed Fortune Ox tags:
   // Request: 21=cs, 22=ml; private stripped: 1,2,5(id),12(wk)
   // Response: SlotTransactionModel (51..60,71) + COXTransactionModel (17,101..109) + base (1..6,15,16,18,21) + 900 GameInfo
   const known=new Set(request?[21,22]:[1,2,3,4,5,6,15,16,17,18,21,51,52,53,54,55,56,57,58,60,71,101,102,103,104,105,106,107,108,109,900]);
   const privateReqTags=new Set([1,2,5,12]);
   const privateResTags=new Set([8,9,12,13,14,59]);
   let matched=0;
   for(const f of fields){
    touch();
    const{n,t,v}=f;
    let z;
    const wrongWire=!request&&((n===56||n===53||n===58||n===101||n===102||n===900)&&t!==2||[103,104,105,106,107,108,109,71].includes(n)&&t!==0);
    if(!known.has(n)||wrongWire){
     if(request?privateReqTags.has(n):privateResTags.has(n))stats.privateFieldsRemoved++;
     else{stats.unknownFieldsRemoved++;unknownBinary(f,request);}
     continue;
    }
    if(request){
     if(n===21&&t===1)z=num(float(v));
     if(n===22&&t===0)z=num(Number(v));
     if(z!==undefined&&z>0){out[n===21?'cs':'ml']=z;matched++;}else stats.rejectedValues++;
     continue;
    }
    try{
     if((n===1||n===2)&&t===2){z=ref(ascii(v));if(z!==undefined)out[n===1?'sid':'psid']=z;continue;}
     if([3,4,5,51,55,57,60,106,109].includes(n)&&t===0&&v<=1000n)z=Number(v);
     else if(n===71&&t===0){if(v<=0xffffffffn||v>=0xffffffff80000000n){const g=Number(BigInt.asIntN(32,v));if(g>=-1&&g<=10)z=g;}}
     else if([6,15,16,17,18,52,54].includes(n)&&t===1)z=num(float(v));
     else if(n===53&&t===2){z=gridOxPacked(v,53);if(isCompleteOxGrid(z))matched++;}
     else if([103,104,105,107,108].includes(n)&&t===0){if(v<=1n)z=flag(Number(v));}
     else if(n===56&&t===2){const item=featureCountEntry(v);if(item&&!own(out[56]??{},item.key)&&Object.keys(out[56]??{}).length<2){(out[56]??={})[item.key]=item.value;}else if(item)stats.rejectedValues++;continue;}
     else if(n===21&&t===2)z=packed(v);
     else if(n===58&&t===2){try{z=lineMap(JSON.parse(ascii(v)),false);}catch(e){issue('reviewed-field',errorCode(e),58);stats.rejectedValues++;}}
     else if([101,102].includes(n)&&t===2){
      const nested=protobuf(v),key=nested.find(x=>x.n===1&&x.t===0),value=nested.find(x=>x.n===2);
      if(key&&key.v<=10n&&value){
       if(n===102&&value.t===1)z={line:Number(key.v),win:num(float(value.v))};
       else if(n===101&&value.t===2){const pos=protobuf(value.v).find(x=>x.n===1&&x.t===2);if(pos)z={line:Number(key.v),positions:vector(packed(pos.v,12),12,11)};}
      }
     }else if(n===900&&t===2&&kind==='game-info'){
      z={};
      for(const c of protobuf(v)){
       if(c.n===11&&c.t===2&&c.v.length%8===0&&c.v.length<=800)z.coinValues=Array.from({length:c.v.length/8},(_,i)=>num(float(c.v.slice(i*8,i*8+8))));
       else if(c.n===12&&c.t===2)z.betLevels=packed(c.v);
       else if(c.n===13&&c.t===0&&c.v<=100n)z.lines=Number(c.v);
       else if(c.n===23&&c.t===0&&c.v<=100000n)z.maxWinMultiplier=Number(c.v);
       else if(c.n===22&&c.t===2){const p={};for(const a of protobuf(c.v)){if(a.n>=1&&a.n<=4&&a.t===1){const val=num(float(a.v));if(val!==undefined)p[a.n]=val;}else stats.unknownFieldsRemoved++;}z.payoutFields=p;}
       else if([1,4].includes(c.n))stats.privateFieldsRemoved++;
       else{stats.unknownFieldsRemoved++;unknownBinary(c,false);}
      }
      if(Object.keys(z).length)matched++;
     }
     if(z!==undefined){if([101,102].includes(n))(out[n]??=[]).push(z);else out[n]=z;}
     else{if(n===53)delete out[n];stats.rejectedValues++;}
    }catch(e){if(![101,102].includes(n))delete out[n];issue('reviewed-field',errorCode(e),n);stats.rejectedValues++;}
   }
   if(request)return matched?out:null;
   return matched||[1,4].includes(out[3])&&[1,4].includes(out[4])&&typeof out[52]==='number'&&out[52]>0&&Number.isInteger(out[51])&&out[51]>=1&&out[51]<=10?{fields:out}:null;
  }

  function body(content,request,kind){
   bodyIssues=[];bodyRequest=request;binaryStage='shuffle';
   if(!content||typeof content.text!=='string'||!content.text.length){stats.unavailableBodies++;bodyDone(request,'missing-content');return null;}
   let text=content.text;
   if(text.length>MAX_BODY){stats.oversizedBodies++;bodyDone(request,'over-body-limit');return null;}
   bodyBytes+=text.length;if(bodyBytes>MAX_BYTES*2)throw Error('Лимит объёма тел.');
   let bytes,jsonLike=false;
   try{
    if(content.encoding&&content.encoding!=='base64'){stats.unsupportedBodies++;bodyDone(request,'unsupported-har-encoding');return null;}
    if(content.encoding==='base64'){bytes=Uint8Array.from(atob(text),c=>c.charCodeAt(0));try{text=ascii(bytes);}catch{text='';}}
    else if([...text].every(c=>c.charCodeAt(0)<=255))bytes=Uint8Array.from(text,c=>c.charCodeAt(0));
    if(/^\s*[{\[]/.test(text)){
     jsonLike=true;
     try{const raw=JSON.parse(text),data=json(raw,request,kind);if(data){stats.jsonMessages++;bodyDone(request,'json-recognized');return data;}}catch{}
    }
    if(request&&text.includes('=')){
     const form=new URLSearchParams(text),raw=Object.fromEntries(form);
     if(form.has('cs')||form.has('ml')){const data=json(raw,true,kind);if(data){stats.jsonMessages++;bodyDone(request,'form-recognized');return data;}}
    }
    if(bytes&&bytes.length<=8192){
     try{
      const data=binary(unshuffle(bytes),request,kind);
      if(data){
       stats.binaryMessages++;
       if(bodyIssues.length)stats.partialBinaryMessages++;
       bodyDone(request,bodyIssues.length?'binary98-partial':'binary98-recognized',bodyIssues.length?{issues:[...bodyIssues]}:{});
       return data;
      }
      bodyDone(request,'binary-schema-unrecognized',{size:sizeBucket(bytes.length)});
     }catch(e){
      issue(binaryStage,errorCode(e));
      bodyDone(request,jsonLike?'json-schema-or-syntax-unrecognized':'binary98-decode-failed',{size:sizeBucket(bytes.length),issues:[...bodyIssues]});
     }
    }else bodyDone(request,bytes?'over-binary-limit':'non-latin1-text-unrecognized',{size:sizeBucket(text.length)});
    stats.unsupportedBodies++;return null;
   }catch{stats.malformedBodies++;bodyDone(request,'malformed-encoding');return null;}
  }

  for(const e of har.log.entries){
   touch();
   const match=matchEndpoint(e?.request?.url);
   if(!match){stats.ignoredEntries++;continue;}
   stats.recognizedEntries++;
   if(String(e.request?.method||'').toUpperCase()==='OPTIONS'){stats.preflightEntries++;continue;}
   const kind=/^spin$/i.test(match[1])?'spin':'game-info',post=e.request?.postData;
   let input=post;
   const status=Number.isInteger(e.response?.status)&&(e.response.status===0||e.response.status>=100)&&e.response.status<=599?e.response.status:null;
   const statusCategory=status===null?'unavailable':String(status);
   diagnostics.httpStatuses[statusCategory]=(diagnostics.httpStatuses[statusCategory]||0)+1;
   if(status>=400)stats.httpErrorEntries++;
   if(post&&typeof post.text!=='string'&&Array.isArray(post.params))input={text:new URLSearchParams(post.params.filter(p=>typeof p?.name==='string'&&typeof p?.value==='string').map(p=>[p.name,p.value])).toString()};
   const req=body(input,true,kind),requestDiagnostic=lastBodyDiagnostic;
   let requestSequence,row;
   if(req){
    requestSequence=entries.length+1;
    row={sequence:requestSequence,direction:'request',kind,...(requestDiagnostic?.issues?.length?{decodeDiagnostic:requestDiagnostic}:{}),data:req};
    entries.push(row);
    if(kind==='spin')stats.spinRequests++;
   }
   const res=body(e.response?.content,false,kind),responseDiagnostic=lastBodyDiagnostic;
   if(res){
    entries.push({sequence:entries.length+1,direction:'response',kind,...(requestSequence?{replyTo:requestSequence}:{}),...(!req?{requestDiagnostic}:{}),...(responseDiagnostic?.issues?.length?{decodeDiagnostic:responseDiagnostic}:{}),data:res});
    const r=res?.si?.rl??res?.fields?.[53];
    if(kind==='spin'){stats.spinResponses++;if(isCompleteOxGrid(r))stats.gridReplies++;else stats.responsesWithoutGrid++;}
    else{stats.gameInfoResponses++;if(isCompleteOxGrid(r))stats.initGrids++;}
    if(!req)stats.responsesWithoutRequest++;
   }else if(req){
    row.responseDiagnostic={...responseDiagnostic,httpStatus:status,...(typeof e.response?._error==='string'&&e.response._error?{transportErrorReported:true}:{})};
    if(kind==='spin')stats.requestsWithoutResponse++;
   }
  }

  // Build empirical spin and bonus-trigger statistics strictly from already-sanitized entries.
  const analytics=summarize(entries);

  const warnings=[];
  if(!stats.gridReplies)warnings.push('Нет игровых ответов с полной сеткой 3-4-3. Это диагностика: большую серию пока не записывайте. Сохраните исходный HAR у себя и проверьте только этот JSON.');
  if(!stats.gameInfoResponses)warnings.push('Начальный GameInfo не найден (возможен старт HAR уже после загрузки игры).');
  if(stats.requestsWithoutResponse||stats.responsesWithoutRequest||stats.responsesWithoutGrid)warnings.push('Есть неполные пары или ответы без полной сетки. Полнота серии не гарантируется.');
  if(stats.unknownFieldsRemoved||stats.rejectedValues||stats.unsupportedBodies||stats.malformedBodies)warnings.push('Неизвестные поля, неподдержанные значения или форматы тела не скопированы в итоговый JSON.');
  if(stats.preflightEntries)warnings.push('OPTIONS preflight отделены от игровых вызовов и не считаются спинами.');
  if(stats.httpErrorEntries)warnings.push('Обнаружены игровые HTTP-ошибки; в диагностике указаны только коды статуса без текстов.');
  if(stats.partialBinaryMessages)warnings.push('Есть частично прочитанные пакеты (например, с пустыми/отрицательными ячейками при респине); непроверяемые ячейки помечены null.');
  if(stats.oversizedBodies)warnings.push('Пропущены тела больше 4 МиБ.');

  const output={
   version:'fortune-ox-cleaner-1',
   schemaRevision:'native-api-ox-1',
   game:'Fortune Ox',
   gameId:98,
   source:'har',
   ordering:'har-entry-request-response-no-deduplication',
   note:'Only Fortune Ox (game 98) Spin and GameInfo/Get fields are retained. Round IDs are replaced with local round-N labels. No URLs, hosts, headers, cookies, tokens, passwords, wallet keys, balances, opaque payloads or raw strings are exported. Empirical summary reflects this capture only, not certified provider RNG/RTP.',
   stats,
   analytics,
   diagnostics,
   entries,
   warnings
  };
  return{output,serialized:JSON.stringify(output,null,2),diagnostic:stats.gridReplies===0};
 }

 function viewSpin(data){
  const si=data?.si,f=data?.fields;
  if(!si&&!f)return null;
  const g=si??f;
  const pick=(name,tag)=>si?si[name]:f[tag];
  const st=pick('st',3),nst=pick('nst',4),tb=pick('tb',15),tbb=pick('tbb',16),tw=pick('tw',17),aw=pick('aw',6),ctw=pick('ctw',54);
  const cs=pick('cs',52),ml=pick('ml',51),rl=pick('rl',53),gwt=pick('gwt',71),sid=pick('sid','sid'),psid=pick('psid','psid');
  const rf=pick('rf',103),rtf=pick('rtf',104),fs=pick('fs',105),rc=pick('rc',106),im=pick('im',107),itw=pick('itw',108),wc=pick('wc',109),fstc=pick('fstc',56);
  const winVal=typeof tw==='number'?tw:(typeof aw==='number'?aw:0);
  const betVal=typeof tb==='number'?tb:(typeof cs==='number'&&typeof ml==='number'?round2(cs*ml*10):null);
  return{sid,psid,st,nst,tb:betVal,tbb,tw:winVal,hasExplicitTw:typeof tw==='number',cs,ml,rl,gwt,rf,rtf,fs,rc,im,itw,wc,fstc};
 }

 function summarize(entries){
  const spinResponses=entries.filter(e=>e.direction==='response'&&e.kind==='spin').map(e=>({seq:e.sequence,...viewSpin(e.data)}));
  const gameInfos=entries.filter(e=>e.direction==='response'&&e.kind==='game-info');
  let normalSpins=0,respinSpins=0,normalWinningSpins=0,respinWinningSpins=0,completeGrids=0;
  let paidBetSum=0,paidBetCount=0,totalWinSum=0,maxWinX=0;
  const winBuckets={'0x':0,'gt0_1x':0,'1_5x':0,'5_10x':0,'10_20x':0,'20_50x':0,'50x_plus':0};
  const gwtCounts={};
  const stakeMap=new Map();

  let respinTriggers=0,teasersTotal=0,teasersWithTrigger=0,teasersNoTrigger=0,fastSpinsNormal=0,fastSpinsRespin=0;
  let multiplier10xCount=0,multiplier10xNormal=0,multiplier10xRespin=0,multiplier10xWinXSum=0,multiplier10xMaxX=0,multiplier10xCountWithBet=0;
  let itwTrueCount=0,itwWithTrigger=0,itwWithTeaser=0;
  const wcMap=new Map();
  let triggerOuterExact=0,triggerOuterShared=0,triggerOuterDiff=0,triggerOuterUnknown=0;

  const symbolCounts={};
  for(let id=0;id<=7;id++)symbolCounts[id]={id,name:SYMBOL_NAMES[id],reel1:0,reel2:0,reel3:0,total:0};
  let normalCompleteForSymbols=0;

  const respinChains=[];
  let activeChain=null;

  function outerAnalysis(rl){
   if(!isCompleteOxGrid(rl))return null;
   const r1=[rl[0],rl[1],rl[2]],r3=[rl[8],rl[9],rl[10]];
   const same=r1[0]===r3[0]&&r1[1]===r3[1]&&r1[2]===r3[2];
   const shared=r1.some(s=>r3.includes(s));
   const r1Uniform=r1[0]===r1[1]&&r1[1]===r1[2];
   const r3Uniform=r3[0]===r3[1]&&r3[1]===r3[2];
   return{same,shared,uniformSymbol:r1Uniform&&r3Uniform&&r1[0]===r3[0]?r1[0]:null};
  }

  for(const s of spinResponses){
   const isRespinStep=s.st!==undefined?s.st===4:s.rf===true;
   const isNormal=!isRespinStep;
   const complete=isCompleteOxGrid(s.rl);
   if(complete)completeGrids++;

   if(isNormal)normalSpins++;else respinSpins++;
   if(s.tw>0){if(isNormal)normalWinningSpins++;else respinWinningSpins++;}
   totalWinSum=round4(totalWinSum+s.tw);

   if(s.tb!==null&&s.tb>0){
    const winX=s.tw/s.tb;
    if(winX>maxWinX)maxWinX=winX;
    const sk=`${s.cs??'?'}|${s.ml??'?'}|${s.tb}`;
    const row=stakeMap.get(sk)??{cs:s.cs??null,ml:s.ml??null,tb:s.tb,normalSpins:0,respinSteps:0,totalWin:0};
    if(isNormal){
     paidBetSum=round4(paidBetSum+s.tb);
     paidBetCount++;
     row.normalSpins++;
    }else{
     row.respinSteps++;
    }
    row.totalWin=round4(row.totalWin+s.tw);
    stakeMap.set(sk,row);
   }

   const bucketBet=s.tb!==null&&s.tb>0?s.tb:(isRespinStep&&activeChain&&activeChain.stakeTb>0?activeChain.stakeTb:null);
   if(bucketBet!==null&&((isNormal&&s.nst!==4)||(isRespinStep&&s.nst===1))){
    const bucketWin=isRespinStep&&activeChain?round4(activeChain.finalWin+s.tw):s.tw;
    const bucketX=bucketWin/bucketBet;
    if(bucketX>maxWinX)maxWinX=bucketX;
    if(bucketWin===0)winBuckets['0x']++;
    else if(bucketX<1)winBuckets.gt0_1x++;
    else if(bucketX<5)winBuckets['1_5x']++;
    else if(bucketX<10)winBuckets['5_10x']++;
    else if(bucketX<20)winBuckets['10_20x']++;
    else if(bucketX<50)winBuckets['20_50x']++;
    else winBuckets['50x_plus']++;
   }

   if(s.gwt!==undefined&&s.gwt!==null){const gk=String(s.gwt);gwtCounts[gk]=(gwtCounts[gk]||0)+1;}

   const isTrigger=isNormal&&s.nst===4;
   if(isTrigger){
    respinTriggers++;
    const oa=outerAnalysis(s.rl);
    if(!oa)triggerOuterUnknown++;
    else if(oa.same)triggerOuterExact++;
    else if(oa.shared)triggerOuterShared++;
    else triggerOuterDiff++;
   }

   if(s.rtf===true){
    teasersTotal++;
    if(s.nst===4)teasersWithTrigger++;else teasersNoTrigger++;
   }
   if(s.fs===true){if(isNormal)fastSpinsNormal++;else fastSpinsRespin++;}

   if(s.im===true){
    multiplier10xCount++;
    if(isNormal)multiplier10xNormal++;else multiplier10xRespin++;
    const mBet=s.tb!==null&&s.tb>0?s.tb:(isRespinStep&&activeChain&&activeChain.stakeTb>0?activeChain.stakeTb:null);
    if(mBet!==null){
     const x=s.tw/mBet;
     multiplier10xWinXSum+=x;
     multiplier10xCountWithBet++;
     if(x>multiplier10xMaxX)multiplier10xMaxX=x;
    }
   }

   if(s.itw===true){
    itwTrueCount++;
    if(isTrigger)itwWithTrigger++;
    if(s.rtf===true)itwWithTeaser++;
   }
   if(Number.isInteger(s.wc)){
    const row=wcMap.get(s.wc)??{wc:s.wc,total:0,normal:0,teasers:0,triggers:0};
    row.total++;
    if(isNormal)row.normal++;
    if(s.rtf===true)row.teasers++;
    if(isTrigger)row.triggers++;
    wcMap.set(s.wc,row);
   }

   if(isNormal&&complete){
    normalCompleteForSymbols++;
    for(const i of [0,1,2]){symbolCounts[s.rl[i]].reel1++;symbolCounts[s.rl[i]].total++;}
    for(const i of [4,5,6,7]){symbolCounts[s.rl[i]].reel2++;symbolCounts[s.rl[i]].total++;}
    for(const i of [8,9,10]){symbolCounts[s.rl[i]].reel3++;symbolCounts[s.rl[i]].total++;}
   }

   // Respin chain tracking
   if(isTrigger){
    if(activeChain){activeChain.completed=false;respinChains.push(activeChain);}
    const oa=outerAnalysis(s.rl);
    activeChain={triggerRound:s.sid??('seq-'+s.seq),endRound:null,steps:0,maxRc:s.rc??0,hadMultiplier10x:s.im===true,finalWin:s.tw,stakeTb:s.tb,finalWinX:null,outerSymbol:oa?.uniformSymbol??null,completed:false};
   }else if(isRespinStep){
    if(!activeChain){
     const oa=outerAnalysis(s.rl);
     activeChain={triggerRound:s.psid??s.sid??('seq-'+s.seq),endRound:null,steps:0,maxRc:s.rc??0,hadMultiplier10x:false,finalWin:0,stakeTb:s.tb,finalWinX:null,outerSymbol:oa?.uniformSymbol??null,completed:false};
    }
    activeChain.steps++;
    if(Number.isInteger(s.rc)&&s.rc>activeChain.maxRc)activeChain.maxRc=s.rc;
    if(s.im===true)activeChain.hadMultiplier10x=true;
    const oa=outerAnalysis(s.rl);
    if(activeChain.outerSymbol===null&&oa?.uniformSymbol!==null&&oa?.uniformSymbol!==undefined)activeChain.outerSymbol=oa.uniformSymbol;
    activeChain.finalWin=round4(activeChain.finalWin+s.tw);
    if(s.tb!==null&&s.tb>0&&activeChain.stakeTb===null)activeChain.stakeTb=s.tb;
    if(s.nst===1){
     activeChain.endRound=s.sid??('seq-'+s.seq);
     activeChain.completed=true;
     activeChain.finalWinX=activeChain.stakeTb>0?round2(activeChain.finalWin/activeChain.stakeTb):null;
     respinChains.push(activeChain);
     activeChain=null;
    }
   }else if(activeChain){
    activeChain.completed=false;
    respinChains.push(activeChain);
    activeChain=null;
   }
  }
  if(activeChain){respinChains.push(activeChain);}

  const gameInfoSummary=gameInfos.map(g=>{
   const d=g.data,f=d?.fields;
   if(f&&f[900])return{coinValues:f[900].coinValues??null,betLevels:f[900].betLevels??null,lines:f[900].lines??null,maxWinMultiplier:f[900].maxWinMultiplier??null,payoutFields:f[900].payoutFields??null};
   return{coinValues:d?.cs??null,betLevels:d?.ml??null,lines:d?.mxl??null,maxWinMultiplier:d?.maxwm??null,winThresholds:d?.wt??null};
  });

  const totalActiveCells=normalCompleteForSymbols*10;
  const symbols=Object.values(symbolCounts).map(s=>({...s,sharePct:totalActiveCells>0?round2((s.total/totalActiveCells)*100):0}));

  return{
   spins:{
    totalSpinResponses:spinResponses.length,
    completeGridResponses:completeGrids,
    normalSpins,
    respinSpins,
    normalWinningSpins,
    respinWinningSpins,
    normalHitRatePct:normalSpins>0?round2((normalWinningSpins/normalSpins)*100):0,
    paidBetCount,
    paidBetSum:round2(paidBetSum),
    totalWinSum:round2(totalWinSum),
    empiricalRtpPct:paidBetSum>0?round2((totalWinSum/paidBetSum)*100):null,
    maxWinMultiplier:round2(maxWinX),
    winBuckets,
    gwtCounts
   },
   bonusAndTriggers:{
    respinTriggers,
    triggerRatePct:normalSpins>0?round2((respinTriggers/normalSpins)*100):0,
    oneTriggerPerNormalSpins:respinTriggers>0?round2(normalSpins/respinTriggers):null,
    respinTeasers:{total:teasersTotal,withTrigger:teasersWithTrigger,noTrigger:teasersNoTrigger},
    fastSpins:{normal:fastSpinsNormal,respin:fastSpinsRespin},
    multiplier10x:{total:multiplier10xCount,normal:multiplier10xNormal,respin:multiplier10xRespin,avgWinX:multiplier10xCountWithBet>0?round2(multiplier10xWinXSum/multiplier10xCountWithBet):null,maxWinX:round2(multiplier10xMaxX)},
    wildCollect:{itwTrueCount,itwWithTrigger,itwWithTeaser,wcDistribution:[...wcMap.values()].sort((a,b)=>a.wc-b.wc)},
    triggerOuterReels:{exactMatch:triggerOuterExact,sharedSymbol:triggerOuterShared,different:triggerOuterDiff,unknown:triggerOuterUnknown},
    respinChains:respinChains.slice(0,200)
   },
   symbols:{normalCompleteGrids:normalCompleteForSymbols,totalActiveCells,perSymbol:symbols},
   stakes:[...stakeMap.values()],
   gameInfo:gameInfoSummary
  };
 }

 return Object.freeze({MAX_BYTES,SYMBOL_NAMES,extract});
})();
