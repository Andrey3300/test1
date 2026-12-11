'use strict';
// Wild Bounty Showdown / PG Soft game 135 only (e.g. slotslaunch.com/pocket-games-soft/wild-bounty-showdown).
// Reviewed JSON fields and binary protobuf tags from client 135/assets/main/index.5119d.js.
// No raw buffers, URLs, hostnames, headers, cookies, tokens, passwords, balances or unknown strings exported.
const WbsHarSanitizer=(()=>{
 const MAX_BYTES=128*1024*1024,MAX_BODY=4*1024*1024,MAX_NODES=3000000;
 const REEL_ROWS=[3,4,5,5,4,3],GRID_SIZE=24;
 const REEL_INDEXES=[[0,1,2],[3,4,5,6],[7,8,9,10,11],[12,13,14,15,16],[17,18,19,20],[21,22,23]];
 const SYMBOL_NAMES={0:'WILD',1:'SCATTER',2:'H1_BANDIT',3:'H2_GUN',4:'H3_HAT',5:'H4_WHISKEY',6:'L1_A',7:'L2_K',8:'L3_Q',9:'L4_J'};
 const VALID_STATES=new Set([1,4,21,22]);
 const FSTC_KEYS=new Set(['1','4','21','22']);
 const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),own=(v,k)=>Object.hasOwn(v,k);
 const numeric=v=>(typeof v==='number'||typeof v==='string'&&/^-?(?:\d{1,10}(?:\.\d{1,8})?|\.\d{1,8})$/.test(v))&&Number.isFinite(Number(v))&&Math.abs(Number(v))<=1e9;
 // Reviewed scalar fields across TransactionModel / SlotTransactionModel / WBSSlotTransactionModel
 const scalarKeys=new Set('st nst pf aw tb tbb tw np cs ml ctw cwc pcwc fb gwt sc gm ngm ssaw twbm maxwm mxl'.split(' '));
 const flagKeys=new Set('imw'.split(' '));
 const privateKey=/token|session|balance|player|user|auth|cookie|secret|password|email|header|url|host|currency|^bl$|^blb$|^blab$|^atk$|^tk$|^otk$|^btt$|^hashr$|^wid$|^wt$|^wk$|^pid$|^pcd$|^nkn$|^cc$|^ioph$|^lau$|^bau$|^geu$|^sdn$|^cid$|^uid$/i;
 const binaryCodes=new Set('truncated-varint varint-overflow varint-too-long too-many-fields invalid-tag truncated-fixed truncated-bytes unsupported-wire short-shuffle packed-range packed-count invalid-utf8 nested-field grid-length negative-int32-cell symbol-range'.split(' '));
 const fail=code=>{const e=Error('Binary decoding failed');e.binaryCode=code;throw e;};
 const errorCode=e=>binaryCodes.has(e?.binaryCode)?e.binaryCode:'nested-field';
 const utf8=new TextDecoder('utf-8',{fatal:true});
 const round2=n=>Math.round((n+Number.EPSILON)*100)/100;
 const round4=n=>Math.round((n+Number.EPSILON)*10000)/10000;

 function readVar(bytes,start){let n=0n,s=0n,i=start;for(let k=0;k<10;k++){if(i>=bytes.length)fail('truncated-varint');const b=bytes[i++];if(k===9&&b>1)fail('varint-overflow');n|=BigInt(b&127)<<s;if(b<128)return[n,i];s+=7n;}fail('varint-too-long');}
 function protobuf(bytes){let i=0;const fields=[];while(i<bytes.length){if(fields.length>20000)fail('too-many-fields');let tag;[tag,i]=readVar(bytes,i);const n=Number(tag>>3n),t=Number(tag&7n);if(n<1||n>536870911)fail('invalid-tag');let v;if(t===0)[v,i]=readVar(bytes,i);else if(t===1||t===5){const size=t===1?8:4;if(i+size>bytes.length)fail('truncated-fixed');v=bytes.slice(i,i+size);i+=size;}else if(t===2){let size;[size,i]=readVar(bytes,i);if(size>BigInt(bytes.length-i))fail('truncated-bytes');v=bytes.slice(i,i+Number(size));i+=Number(size);}else fail('unsupported-wire');fields.push({n,t,v});}return fields;}
 // PG Soft game 135 transport shuffle: constant sum = 9
 function unshuffle(bytes){if(bytes.length<11)fail('short-shuffle');const a=Array.from(bytes),pos=9%(a.length-1),key=a[pos];a.splice(pos,1);let x=BigInt(key+9),y=x+1n;const order=[];for(let i=a.length-1;i>0;i--){let z=x,w=y;x=w;z^=z<<23n;z^=z>>17n;z^=w;z^=w>>26n;y=z;order[i-1]=Number((w+z)%BigInt(i+1));}for(let i=1;i<a.length;i++){const j=order[i-1];[a[i],a[j]]=[a[j],a[i]];}return new Uint8Array(a);}
 const float=b=>new DataView(b.buffer,b.byteOffset,b.byteLength).getFloat64(0,true),ascii=b=>{try{return utf8.decode(b);}catch{fail('invalid-utf8');}};

 function matchEndpoint(rawUrl){
  if(typeof rawUrl!=='string'||!rawUrl)return null;
  let u;try{u=new URL(rawUrl);}catch{return null;}
  const direct=u.pathname.match(/\/wild-bounty(?:-sd|-showdown)?\/v\d+\/(Spin|GameInfo\/Get)\/?$/i);
  if(direct)return direct;
  // Support proxy wrappers (e.g. ?url=.../wild-bounty-sd/v4/Spin) without ever storing or exporting the URL
  for(const k of['url','target','endpoint','path']){
   const val=u.searchParams.get(k);
   if(!val)continue;
   let p=val;
   try{p=new URL(val,u.origin).pathname;}catch{}
   const wrapped=p.match(/\/wild-bounty(?:-sd|-showdown)?\/v\d+\/(Spin|GameInfo\/Get)\/?$/i);
   if(wrapped)return wrapped;
  }
  return null;
 }

 function isCompleteWbsGrid(r){
  return Array.isArray(r)&&r.length===GRID_SIZE&&r.every(c=>Number.isInteger(c)&&c>=0&&c<=9);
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
  function ref(v){if(v===null)return null;if(v==='')return undefined;if(typeof v!=='string'||!/^\d{1,32}$/.test(v)){stats.rejectedValues++;return undefined;}if(!refs.has(v))refs.set(v,'round-'+(refs.size+1));stats.localRoundRefs=refs.size;return refs.get(v);}
  function num(v){touch();if(numeric(v))return Number(v);stats.rejectedValues++;return undefined;}
  function vector(v,max=100,limit=1e9){if(!Array.isArray(v)||v.length>max){stats.rejectedValues++;return undefined;}return v.map(x=>{const n=num(x);return n!==undefined&&n>=0&&n<=limit?n:null;});}
  function intVectorStrict(v,max=24,min=0,limit=23){
   if(!Array.isArray(v)||v.length>max){stats.rejectedValues++;return undefined;}
   const out=[];
   for(const x of v){touch();const n=numeric(x)?Number(x):NaN;if(!Number.isInteger(n)||n<min||n>limit){stats.rejectedValues++;return undefined;}out.push(n);}
   return out;
  }
  // Wild Bounty Showdown maps wp/lw/snww/rwsp by symbol ID (0..9)
  function symbolMap(v,mode='num'){
   if(!object(v)){stats.rejectedValues++;return undefined;}
   const out={};
   for(const[k,x]of Object.entries(v)){
    touch();
    if(!/^[0-9]$/.test(k)){stats.unknownFieldsRemoved++;continue;}
    let z;
    if(mode==='pos')z=intVectorStrict(x,GRID_SIZE,0,GRID_SIZE-1);
    else if(mode==='ways'){const n=num(x);if(n!==undefined&&Number.isInteger(n)&&n>=0&&n<=3600)z=n;else if(n!==undefined)stats.rejectedValues++;}
    else z=num(x);
    if(z!==undefined)out[k]=z;
   }
   return out;
  }
  function reelDropLists(v,limit){
   if(Array.isArray(v)){
    if(v.length>6){stats.rejectedValues++;return undefined;}
    const out=[];
    for(const col of v){
     if(col===null){out.push([]);continue;}
     const list=intVectorStrict(col,12,0,limit);
     if(list===undefined)return undefined;
     out.push(list);
    }
    return out;
   }
   if(object(v)){
    const out=[[],[],[],[],[],[]];
    for(const[k,col]of Object.entries(v)){
     touch();
     if(!/^[0-5]$/.test(k)){stats.unknownFieldsRemoved++;continue;}
     if(col===null)continue;
     const list=intVectorStrict(col,12,0,limit);
     if(list===undefined)return undefined;
     out[Number(k)]=list;
    }
    return out;
   }
   stats.rejectedValues++;
   return undefined;
  }
  function freeSpinJson(v){
   if(v===null)return null;
   if(!object(v)){stats.rejectedValues++;return undefined;}
   const out={};
   for(const[k,x]of Object.entries(v)){
    touch();
    if(k==='s'||k==='ts'||k==='as'){
     const n=num(x);
     if(n!==undefined&&Number.isInteger(n)&&n>=0&&n<=1000)out[k]=n;
     else if(n!==undefined)stats.rejectedValues++;
    }else if(k==='aw'){
     const n=num(x);
     if(n!==undefined&&n>=0)out[k]=n;
     else if(n!==undefined)stats.rejectedValues++;
    }else if(privateKey.test(k)){
     stats.privateFieldsRemoved++;
    }else{
     stats.unknownFieldsRemoved++;unknownJson(x);
    }
   }
   return out;
  }
  function flag(v){touch();if(v===true||v===false)return v;if(v===0||v===1)return Boolean(v);stats.rejectedValues++;return undefined;}
  function featureCounts(v){touch();if(v===null)return null;if(!object(v)||Object.keys(v).length>8){stats.rejectedValues++;return undefined;}const out={};for(const[k,x]of Object.entries(v)){if(!FSTC_KEYS.has(k)||!Number.isInteger(x)||x<0||x>10000){stats.rejectedValues++;return undefined;}out[k]=x;}return out;}
  function featureCountEntry(bytes){try{if(bytes.length>64)throw Error('map');const fields=protobuf(bytes),key=fields.find(f=>f.n===1),value=fields.find(f=>f.n===2);if(fields.length!==2||!key||!value||key.t!==0||value.t!==0||!FSTC_KEYS.has(String(key.v))||value.v>10000n)throw Error('map');return{key:Number(key.v),value:Number(value.v)};}catch(e){issue('reviewed-field',errorCode(e),56);stats.rejectedValues++;return undefined;}}

  function gridJson(v,field){
   if(!Array.isArray(v)||v.length!==GRID_SIZE){issue('grid-validation','grid-length',field);stats.rejectedValues++;return undefined;}
   let negative=false,range=false;
   const out=v.map(raw=>{
    touch();
    const n=numeric(raw)?Number(raw):NaN;
    if(!Number.isInteger(n)){range=true;return null;}
    if(n<0){negative=true;return null;}
    if(n>=0&&n<=9)return n;
    range=true;return null;
   });
   if(negative){issue('grid-validation','negative-int32-cell',field);stats.rejectedValues++;}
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
    else if(k==='fs')z=freeSpinJson(x);
    else if(k==='ge')z=x===null?null:vector(x,16,1000);
    else if(k==='st'||k==='nst'){if(x===null)z=null;else if(Number.isInteger(x)&&VALID_STATES.has(x))z=x;else stats.rejectedValues++;}
    else if(k==='gm'||k==='ngm'){if(x===null)z=null;else if(Number.isInteger(x)&&x>=0&&x<=10000)z=x;else stats.rejectedValues++;}
    else if(k==='sc'){if(x===null)z=null;else if(Number.isInteger(x)&&x>=0&&x<=GRID_SIZE)z=x;else stats.rejectedValues++;}
    else if(k==='fb'){if(x===null)z=null;else if(Number.isInteger(x)&&x>=0&&x<=10)z=x;else stats.rejectedValues++;}
    else if(scalarKeys.has(k))z=x===null?null:num(x);
    else if(k==='rl'||k==='orl')z=x===null?null:gridJson(x,k);
    else if(k==='wpl'||k==='prbr'||k==='gsb'||k==='gs'||k==='wgs')z=x===null?null:intVectorStrict(x,GRID_SIZE,0,GRID_SIZE-1);
    else if(k==='rns')z=x===null?null:reelDropLists(x,9);
    else if(k==='ngs')z=x===null?null:reelDropLists(x,GRID_SIZE-1);
    else if(k==='wp')z=x===null?null:symbolMap(x,'pos');
    else if(k==='lw')z=x===null?null:symbolMap(x,'num');
    else if(k==='snww')z=x===null?null:symbolMap(x,'ways');
    else if(k==='rwsp'){
     if(x===null)z=null;
     else if(object(x))z=symbolMap(x,'num');
     else if(typeof x==='string'&&x.length<=4096){try{z=symbolMap(JSON.parse(x),'num');}catch{stats.rejectedValues++;}}
     else stats.rejectedValues++;
    }else{stats.unknownFieldsRemoved++;unknownJson(x);continue;}
    if(z!==undefined)out[k]=z;
   }
   return out;
  }

  function sanitizeGcs(gcs){
   if(!object(gcs))return undefined;
   const out={};
   for(const[k,v]of Object.entries(gcs)){
    touch();
    if(k==='bf'&&object(v)){
     const bf={};
     for(const[bk,bv]of Object.entries(v)){
      touch();
      if(bk==='is'){const f=flag(bv);if(f!==undefined)bf.is=f;}
      else if(bk==='bm'||bk==='t'){const n=num(bv);if(n!==undefined&&n>=0)bf[bk]=n;else if(n!==undefined)stats.rejectedValues++;}
      else if(bk==='bms'){const vec=vector(bv,20,10000);if(vec!==undefined)bf.bms=vec;}
      else if(privateKey.test(bk))stats.privateFieldsRemoved++;
      else{stats.unknownFieldsRemoved++;unknownJson(bv);}
     }
     if(Object.keys(bf).length)out.bf=bf;
    }else if(privateKey.test(k))stats.privateFieldsRemoved++;
    else{stats.unknownFieldsRemoved++;unknownJson(v);}
   }
   return Object.keys(out).length?out:undefined;
  }

  function json(raw,request,kind){
   if(!object(raw))return null;
   if(request){
    const out={};
    for(const[k,x]of Object.entries(raw)){
     touch();
     if(k==='cs'||k==='ml'){const n=num(x);if(n!==undefined&&n>0)out[k]=n;else if(n!==undefined)stats.rejectedValues++;}
     else if(k==='fb'){
      if(x===undefined||x===null||x===false||x===0)out.fb=0;
      else if(x===2||x==='2')out.fb=2;
      else stats.rejectedValues++;
     }else if(privateKey.test(k)||['id','gid','sid','psid','wk','atk','tk','otk','crl','btt'].includes(k))stats.privateFieldsRemoved++;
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
     }else if(k==='gcs'){
      const gcs=sanitizeGcs(dt.gcs);
      if(gcs)out.gcs=gcs;
     }else if(privateKey.test(k)||['oj','occ','trd','uiogc','jc','gm','ec','gcv','gid','fb'].includes(k)){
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

  function gridWbsPacked(bytes,field){
   const out=[];let i=0,negative=false,range=false;
   while(i<bytes.length){
    let n;[n,i]=readVar(bytes,i);
    if(out.length>=GRID_SIZE)fail('packed-count');
    if(n>0xffffffffn&&n<0xffffffff80000000n)fail('packed-range');
    const v=Number(BigInt.asIntN(32,n));
    if(v<0){negative=true;out.push(null);}
    else if(v>=0&&v<=9)out.push(v);
    else{range=true;out.push(null);}
   }
   if(out.length!==GRID_SIZE){issue('grid-validation','grid-length',field);stats.rejectedValues++;return undefined;}
   if(negative){issue('grid-validation','negative-int32-cell',field);stats.rejectedValues++;}
   if(range){issue('grid-validation','symbol-range',field);stats.rejectedValues++;}
   return out;
  }

  function decodeNullableInt32(f,max=100000){
   if(f.t===0){return f.v<=BigInt(max)?Number(f.v):undefined;}
   if(f.t===2){
    const sub=protobuf(f.v);
    const val=sub.find(x=>x.n===1&&x.t===0);
    if(val&&val.v<=BigInt(max))return Number(val.v);
   }
   return undefined;
  }

  function binary(bytes,request,kind){
   binaryStage='protobuf-top';
   const fields=protobuf(bytes),out={};
   // Reviewed Wild Bounty Showdown tags (game 135):
   // Request: 21=cs, 22=ml, 24=fb; private stripped: 1,2,5(id),12(wk)
   // Response: SlotTransactionModel (51..60,71) + WBSSlotTransactionModel (101..119, no 116) + base (1..6,15,16,17,18,21) + 900 GameInfo
   const known=new Set(request?[21,22,24]:[1,2,3,4,5,6,15,16,17,18,21,51,52,53,54,55,56,57,58,60,71,101,102,103,104,105,106,107,108,109,110,111,112,113,114,115,117,118,119,900]);
   const privateReqTags=new Set([1,2,5,12]);
   const privateResTags=new Set([8,9,12,13,14,59]);
   const bytesTags=new Set([21,53,56,58,101,102,103,106,107,113,119,900]);
   const varintTags=new Set([3,4,5,51,55,57,71,108,109,110,118]);
   const floatTags=new Set([6,15,16,17,18,52,54,115,117]);
   const repeatedIntTags=new Set([104,105,111,112,114]);
   let matched=0;
   for(const f of fields){
    touch();
    const{n,t,v}=f;
    let z;
    const wrongWire=request
     ?(n===21&&t!==1||n===22&&t!==0||n===24&&t!==0&&t!==2)
     :(bytesTags.has(n)&&t!==2||varintTags.has(n)&&t!==0||floatTags.has(n)&&t!==1||n===60&&t!==0&&t!==2||repeatedIntTags.has(n)&&t!==0&&t!==2);
    if(!known.has(n)||wrongWire){
     if(request?privateReqTags.has(n):privateResTags.has(n))stats.privateFieldsRemoved++;
     else{stats.unknownFieldsRemoved++;unknownBinary(f,request);}
     continue;
    }
    if(request){
     if(n===21){z=num(float(v));if(z!==undefined&&z>0){out.cs=z;matched++;}else stats.rejectedValues++;}
     else if(n===22){z=num(Number(v));if(z!==undefined&&z>0){out.ml=z;matched++;}else stats.rejectedValues++;}
     else if(n===24){
      const fb=decodeNullableInt32(f,10);
      if(fb===0||fb===2){out.fb=fb;matched++;}else stats.rejectedValues++;
     }
     continue;
    }
    try{
     if((n===1||n===2)&&t===2){z=ref(ascii(v));if(z!==undefined)out[n===1?'sid':'psid']=z;continue;}
     if((n===3||n===4)&&t===0){const s=Number(v);if(VALID_STATES.has(s))z=s;}
     else if([5,51,55,57].includes(n)&&t===0&&v<=1000n)z=Number(v);
     else if(n===60){const fb=decodeNullableInt32(f,10);if(fb!==undefined)z=fb;}
     else if(n===71&&t===0){if(v<=0xffffffffn||v>=0xffffffff80000000n){const g=Number(BigInt.asIntN(32,v));if(g>=-1&&g<=10)z=g;}}
     else if(floatTags.has(n)&&t===1)z=num(float(v));
     else if((n===53||n===106)&&t===2){z=gridWbsPacked(v,n);if(n===53&&isCompleteWbsGrid(z))matched++;}
     else if(n===108&&t===0&&v<=BigInt(GRID_SIZE))z=Number(v);
     else if((n===109||n===110)&&t===0&&v<=10000n)z=Number(v);
     else if(n===118&&t===0&&v<=1n)z=flag(Number(v));
     else if(n===56&&t===2){const item=featureCountEntry(v);if(item&&!own(out[56]??{},item.key)&&Object.keys(out[56]??{}).length<8){(out[56]??={})[item.key]=item.value;}else if(item)stats.rejectedValues++;continue;}
     else if(n===21&&t===2)z=packed(v,16);
     else if(n===58&&t===2){try{z=symbolMap(JSON.parse(ascii(v)),'num');}catch(e){issue('reviewed-field',errorCode(e),58);stats.rejectedValues++;}}
     else if(repeatedIntTags.has(n)){
      if(t===2)z=intVectorStrict(packed(v,GRID_SIZE),GRID_SIZE,0,GRID_SIZE-1);
      else{const cell=Number(v);if(cell>=0&&cell<GRID_SIZE&&(out[n]?.length??0)<GRID_SIZE){(out[n]??=[]).push(cell);continue;}stats.rejectedValues++;continue;}
     }else if([101,102,103].includes(n)&&t===2){
      const nested=protobuf(v),key=nested.find(x=>x.n===1&&x.t===0),value=nested.find(x=>x.n===2);
      if(key&&key.v<=9n&&value){
       if(n===102&&value.t===1)z={symbol:Number(key.v),win:num(float(value.v))};
       else if(n===103&&value.t===0&&value.v<=3600n)z={symbol:Number(key.v),ways:Number(value.v)};
       else if(n===101&&value.t===2){const pos=protobuf(value.v).find(x=>x.n===1&&x.t===2);if(pos)z={symbol:Number(key.v),positions:intVectorStrict(packed(pos.v,GRID_SIZE),GRID_SIZE,0,GRID_SIZE-1)};}
      }
     }else if((n===107||n===113)&&t===2){
      const cur=out[n]??[];
      if(cur.length>=6){stats.rejectedValues++;continue;}
      if(v.length===0){cur.push([]);out[n]=cur;continue;}
      const nested=protobuf(v),list=nested.find(x=>x.n===1&&x.t===2);
      const maxVal=n===107?9:GRID_SIZE-1;
      if(list){
       const vals=intVectorStrict(packed(list.v,12),12,0,maxVal);
       if(vals!==undefined){cur.push(vals);out[n]=cur;continue;}
      }else if(nested.length&&nested.length<=12&&nested.every(x=>x.n===1&&x.t===0)){
       const vals=intVectorStrict(nested.map(x=>Number(x.v)),12,0,maxVal);
       if(vals!==undefined){cur.push(vals);out[n]=cur;continue;}
      }
      stats.rejectedValues++;continue;
     }else if(n===119&&t===2){
      const fsObj={};
      let ok=true;
      for(const c of protobuf(v)){
       if((c.n===1||c.n===2||c.n===3)&&c.t===0&&c.v<=1000n){fsObj[c.n===1?'s':c.n===2?'ts':'as']=Number(c.v);}
       else if(c.n===4&&c.t===1){const aw=num(float(c.v));if(aw!==undefined&&aw>=0)fsObj.aw=aw;else ok=false;}
       else{stats.unknownFieldsRemoved++;unknownBinary(c,false);}
      }
      if(ok&&Object.keys(fsObj).length)z=fsObj;
     }else if(n===900&&t===2&&kind==='game-info'){
      z={};
      for(const c of protobuf(v)){
       if(c.n===11&&c.t===2&&c.v.length%8===0&&c.v.length<=800)z.coinValues=Array.from({length:c.v.length/8},(_,i)=>num(float(c.v.slice(i*8,i*8+8))));
       else if(c.n===12&&c.t===2)z.betLevels=packed(c.v);
       else if(c.n===13&&c.t===0&&c.v<=100n)z.lines=Number(c.v);
       else if(c.n===23){const m=decodeNullableInt32(c,100000);if(m!==undefined)z.maxWinMultiplier=m;else stats.rejectedValues++;}
       else if(c.n===22&&c.t===2){const p={};for(const a of protobuf(c.v)){if(a.n>=1&&a.n<=4&&a.t===1){const val=num(float(a.v));if(val!==undefined)p[a.n]=val;}else stats.unknownFieldsRemoved++;}z.payoutFields=p;}
       else if([1,4].includes(c.n))stats.privateFieldsRemoved++;
       else{stats.unknownFieldsRemoved++;unknownBinary(c,false);}
      }
      if(Object.keys(z).length)matched++;
     }
     if(z!==undefined){
      if([101,102,103].includes(n))(out[n]??=[]).push(z);
      else if(repeatedIntTags.has(n))out[n]=z;
      else out[n]=z;
     }else{if(n===53)delete out[n];stats.rejectedValues++;}
    }catch(e){if(![101,102,103,107,113].includes(n))delete out[n];issue('reviewed-field',errorCode(e),n);stats.rejectedValues++;}
   }
   if(request)return matched?out:null;
   return matched||VALID_STATES.has(out[3])&&VALID_STATES.has(out[4])&&typeof out[52]==='number'&&out[52]>0&&Number.isInteger(out[51])&&out[51]>=1&&out[51]<=10?{fields:out}:null;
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
     if(form.has('cs')||form.has('ml')||form.has('fb')){const data=json(raw,true,kind);if(data){stats.jsonMessages++;bodyDone(request,'form-recognized');return data;}}
    }
    if(bytes&&bytes.length<=8192){
     try{
      const data=binary(unshuffle(bytes),request,kind);
      if(data){
       stats.binaryMessages++;
       if(bodyIssues.length)stats.partialBinaryMessages++;
       bodyDone(request,bodyIssues.length?'binary135-partial':'binary135-recognized',bodyIssues.length?{issues:[...bodyIssues]}:{});
       return data;
      }
      bodyDone(request,'binary-schema-unrecognized',{size:sizeBucket(bytes.length)});
     }catch(e){
      issue(binaryStage,errorCode(e));
      bodyDone(request,jsonLike?'json-schema-or-syntax-unrecognized':'binary135-decode-failed',{size:sizeBucket(bytes.length),issues:[...bodyIssues]});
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
    if(kind==='spin'){stats.spinResponses++;if(isCompleteWbsGrid(r))stats.gridReplies++;else stats.responsesWithoutGrid++;}
    else{stats.gameInfoResponses++;if(isCompleteWbsGrid(r))stats.initGrids++;}
    if(!req)stats.responsesWithoutRequest++;
   }else if(req){
    row.responseDiagnostic={...responseDiagnostic,httpStatus:status,...(typeof e.response?._error==='string'&&e.response._error?{transportErrorReported:true}:{})};
    if(kind==='spin')stats.requestsWithoutResponse++;
   }
  }

  // Build empirical spin, cascade, gold-frame and Free Spins statistics strictly from already-sanitized entries.
  const analytics=summarize(entries);

  const warnings=[];
  if(!stats.gridReplies)warnings.push('Нет игровых ответов с полной сеткой 3-4-5-5-4-3 (24 ячейки). Это диагностика: большую серию пока не записывайте. Сохраните исходный HAR у себя и проверьте только этот JSON.');
  if(!stats.gameInfoResponses)warnings.push('Начальный GameInfo не найден (возможен старт HAR уже после загрузки игры).');
  if(stats.requestsWithoutResponse||stats.responsesWithoutRequest||stats.responsesWithoutGrid)warnings.push('Есть неполные пары или ответы без полной сетки. Полнота серии не гарантируется.');
  if(stats.unknownFieldsRemoved||stats.rejectedValues||stats.unsupportedBodies||stats.malformedBodies)warnings.push('Неизвестные поля, неподдержанные значения или форматы тела не скопированы в итоговый JSON.');
  if(stats.preflightEntries)warnings.push('OPTIONS preflight отделены от игровых вызовов и не считаются спинами.');
  if(stats.httpErrorEntries)warnings.push('Обнаружены игровые HTTP-ошибки; в диагностике указаны только коды статуса без текстов.');
  if(stats.partialBinaryMessages)warnings.push('Есть частично прочитанные пакеты (непроверяемые ячейки помечены null).');
  if(stats.oversizedBodies)warnings.push('Пропущены тела больше 4 МиБ.');

  const output={
   version:'wild-bounty-cleaner-1',
   schemaRevision:'native-api-wbs-1',
   game:'Wild Bounty Showdown',
   gameId:135,
   source:'har',
   ordering:'har-entry-request-response-no-deduplication',
   note:'Only Wild Bounty Showdown (game 135) Spin and GameInfo/Get fields are retained. Round IDs are replaced with local round-N labels. No URLs, hosts, headers, cookies, tokens, passwords, wallet keys, balances, opaque payloads or raw strings are exported. Empirical summary reflects this capture only, not certified provider RNG/RTP.',
   stats,
   analytics,
   diagnostics,
   entries,
   warnings
  };
  return{output,serialized:JSON.stringify(output,null,2),diagnostic:stats.gridReplies===0};
 }

 function viewSpin(data,reqData){
  const si=data?.si,f=data?.fields;
  if(!si&&!f)return null;
  const pick=(name,tag)=>si?si[name]:f[tag];
  const st=pick('st',3),nst=pick('nst',4),tbRaw=pick('tb',15),tbb=pick('tbb',16),twRaw=pick('tw',17),aw=pick('aw',6),ctw=pick('ctw',54);
  const cs=pick('cs',52),ml=pick('ml',51),rl=pick('rl',53),orl=pick('orl',106),gwt=pick('gwt',71),sid=pick('sid','sid'),psid=pick('psid','psid');
  const fbRes=pick('fb',60),fbReq=reqData?.fb;
  const fb=fbRes===2||fbReq===2?2:(fbRes??fbReq??0);
  const sc=pick('sc',108),gm=pick('gm',109),ngm=pick('ngm',110),gsb=pick('gsb',111),gs=pick('gs',112),ngs=pick('ngs',113),wgs=pick('wgs',114);
  const rns=pick('rns',107),prbr=pick('prbr',105),wpl=pick('wpl',104),ssaw=pick('ssaw',115),twbm=pick('twbm',117),imw=pick('imw',118),fs=pick('fs',119),fstc=pick('fstc',56);
  const isNormalRoot=st===1;
  const fallbackBet=isNormalRoot&&typeof cs==='number'&&typeof ml==='number'?round2(cs*ml*20*(fb===2?75:1)):null;
  const tb=typeof tbRaw==='number'&&tbRaw>0?tbRaw:(isNormalRoot?fallbackBet:0);
  const tw=typeof twRaw==='number'?twRaw:0;
  return{sid,psid,st,nst,tb,tbb,tw,aw,ctw,cs,ml,fb,rl,orl,gwt,sc,gm,ngm,gsb,gs,ngs,wgs,rns,prbr,wpl,ssaw,twbm,imw,fs,fstc};
 }

 function summarize(entries){
  const bySeq=new Map(entries.map(e=>[e.sequence,e]));
  const spinResponses=entries
   .filter(e=>e.direction==='response'&&e.kind==='spin')
   .map(e=>{
    const reqEntry=e.replyTo?bySeq.get(e.replyTo):null;
    return{seq:e.sequence,...viewSpin(e.data,reqEntry?.data)};
   });
  const gameInfos=entries.filter(e=>e.direction==='response'&&e.kind==='game-info');

  let normalRootSpins=0,featureBuyRootSpins=0,baseCascadeSteps=0,freeSpinRootSteps=0,freeSpinCascadeSteps=0;
  let normalWinningRounds=0,normalInitialHitSpins=0,featureBuyWinningRounds=0,completeGrids=0;
  let normalBetSum=0,normalBetCount=0,featureBuyBetSum=0,featureBuyBetCount=0;
  let baseWinSum=0,freeSpinWinSum=0,normalTotalWinSum=0,featureBuyWinSum=0,totalWinSum=0;
  let maxWinX=0,maxWinCapHits=0;

  const winBuckets={'0x':0,'gt0_1x':0,'1_5x':0,'5_10x':0,'10_20x':0,'20_50x':0,'50_100x':0,'100x_plus':0};
  const gwtCounts={};
  const stakeMap=new Map();

  const baseDepthCounts={},fsDepthCounts={},gmHistogram={base:{},freeSpin:{}};
  let stepsWithGoldFrames=0,totalGoldFramesSeen=0,goldReel3Count=0,goldReel4Count=0;
  let goldTransformsTotal=0,goldTransformsBase=0,goldTransformsFs=0;
  let baseInitialGoldSum=0,baseInitialCountForGold=0;

  let naturalFsTriggers=0,featureBuyTriggers=0,retriggerEvents=0,retriggerSpinsAwarded=0;
  const triggerScatterMap={};
  const fsSessions=[];
  const baseCascadeSamples=[];

  const symbolCounts={};
  for(let id=0;id<=9;id++)symbolCounts[id]={id,name:SYMBOL_NAMES[id],reel1:0,reel2:0,reel3:0,reel4:0,reel5:0,reel6:0,total:0,goldOnBaseInit:0};
  let normalCompleteForSymbols=0;

  let activeBase=null;
  let activeFs=null;

  function bucketWin(win,paidBet,baseBet,isFeatureBuy){
   const baseDenom=baseBet>0?baseBet:paidBet;
   if(baseDenom>0){
    const bx=win/baseDenom;
    if(bx>maxWinX)maxWinX=bx;
   }
   if(!(paidBet>0)||isFeatureBuy)return;
   const x=win/paidBet;
   if(win===0)winBuckets['0x']++;
   else if(x<1)winBuckets.gt0_1x++;
   else if(x<5)winBuckets['1_5x']++;
   else if(x<10)winBuckets['5_10x']++;
   else if(x<20)winBuckets['10_20x']++;
   else if(x<50)winBuckets['20_50x']++;
   else if(x<100)winBuckets['50_100x']++;
   else winBuckets['100x_plus']++;
  }

  for(const s of spinResponses){
   const st=s.st??1,nst=s.nst??1,isFsStep=st===21||st===22;
   const complete=isCompleteWbsGrid(s.rl);
   if(complete)completeGrids++;
   if(s.imw===true)maxWinCapHits++;
   if(s.gwt!==undefined&&s.gwt!==null){const gk=String(s.gwt);gwtCounts[gk]=(gwtCounts[gk]||0)+1;}

   if(st===1){
    if(s.fb===2)featureBuyRootSpins++;else normalRootSpins++;
    if(s.tw>0&&s.fb!==2)normalInitialHitSpins++;
   }else if(st===4)baseCascadeSteps++;
   else if(st===21)freeSpinRootSteps++;
   else if(st===22)freeSpinCascadeSteps++;

   totalWinSum=round4(totalWinSum+s.tw);
   if(isFsStep)freeSpinWinSum=round4(freeSpinWinSum+s.tw);
   else baseWinSum=round4(baseWinSum+s.tw);

   if(Number.isInteger(s.gm)&&s.gm>0){
    const target=isFsStep?gmHistogram.freeSpin:gmHistogram.base;
    const gk=String(s.gm);target[gk]=(target[gk]||0)+1;
   }

   if(Array.isArray(s.gs)&&s.gs.length){
    stepsWithGoldFrames++;
    totalGoldFramesSeen+=s.gs.length;
    for(const pos of s.gs){
     if(pos>=7&&pos<=11)goldReel3Count++;
     else if(pos>=12&&pos<=16)goldReel4Count++;
    }
   }
   if(st===1&&s.fb!==2){
    baseInitialCountForGold++;
    baseInitialGoldSum+=Array.isArray(s.gs)?s.gs.length:0;
   }
   if(Array.isArray(s.wgs)&&s.wgs.length){
    goldTransformsTotal+=s.wgs.length;
    if(isFsStep)goldTransformsFs+=s.wgs.length;else goldTransformsBase+=s.wgs.length;
   }

   if(st===1&&complete&&s.fb!==2){
    normalCompleteForSymbols++;
    for(let col=0;col<6;col++){
     const rk='reel'+(col+1);
     for(const pos of REEL_INDEXES[col]){
      const sym=s.rl[pos];
      symbolCounts[sym][rk]++;
      symbolCounts[sym].total++;
     }
    }
    if(Array.isArray(s.gs)){
     const orig=isCompleteWbsGrid(s.orl)?s.orl:s.rl;
     for(const pos of s.gs){
      const sym=orig[pos];
      if(symbolCounts[sym])symbolCounts[sym].goldOnBaseInit++;
     }
    }
   }

   // Stake attribution: only st=1 root spins carry a bet
   if(st===1&&s.tb>0){
    const baseCost=typeof s.cs==='number'&&typeof s.ml==='number'?round2(s.cs*s.ml*20):s.fb===2?round2(s.tb/75):s.tb;
    const sk=`${s.cs??'?'}|${s.ml??'?'}|${baseCost}`;
    const row=stakeMap.get(sk)??{cs:s.cs??null,ml:s.ml??null,baseBet:baseCost,normalSpins:0,featureBuys:0,normalBetSum:0,featureBuyBetSum:0,normalWinSum:0,featureBuyWinSum:0};
    if(s.fb===2){
     featureBuyBetSum=round4(featureBuyBetSum+s.tb);
     featureBuyBetCount++;
     row.featureBuys++;
     row.featureBuyBetSum=round4(row.featureBuyBetSum+s.tb);
    }else{
     normalBetSum=round4(normalBetSum+s.tb);
     normalBetCount++;
     row.normalSpins++;
     row.normalBetSum=round4(row.normalBetSum+s.tb);
    }
    stakeMap.set(sk,row);
   }

   // Track base cascade chain & Free Spin sessions
   if(st===1){
    if(activeBase){activeBase.completed=false;baseCascadeSamples.push(activeBase);activeBase=null;}
    if(activeFs){activeFs.completed=false;fsSessions.push(activeFs);activeFs=null;}
    const baseCost=typeof s.cs==='number'&&typeof s.ml==='number'?round2(s.cs*s.ml*20):s.fb===2&&s.tb>0?round2(s.tb/75):s.tb;
    const stakeRow=s.tb>0?stakeMap.get(`${s.cs??'?'}|${s.ml??'?'}|${baseCost}`):null;
    const roundTotalAtStep=s.tw;
    if(s.fb===2){featureBuyWinSum=round4(featureBuyWinSum+s.tw);if(stakeRow)stakeRow.featureBuyWinSum=round4(stakeRow.featureBuyWinSum+s.tw);}
    else{normalTotalWinSum=round4(normalTotalWinSum+s.tw);if(stakeRow)stakeRow.normalWinSum=round4(stakeRow.normalWinSum+s.tw);}

    if(nst===1){
     const dk='0';baseDepthCounts[dk]=(baseDepthCounts[dk]||0)+1;
     if(s.tw>0){if(s.fb===2)featureBuyWinningRounds++;else normalWinningRounds++;}
     bucketWin(roundTotalAtStep,s.tb,baseCost,s.fb===2);
    }else if(nst===4){
     activeBase={round:s.sid??('seq-'+s.seq),isFeatureBuy:s.fb===2,stakeTb:s.tb,baseCost,stakeRow,cascades:1,win:s.tw,maxGm:s.gm??1,goldTransforms:s.wgs?.length??0,scatters:s.sc??0,completed:false};
    }else if(nst===21){
     if(s.fb===2)featureBuyTriggers++;else naturalFsTriggers++;
     const scKey=String(s.sc??0);triggerScatterMap[scKey]=(triggerScatterMap[scKey]||0)+1;
     const dk=s.tw>0?'1':'0';baseDepthCounts[dk]=(baseDepthCounts[dk]||0)+1;
     if(s.tw>0&&s.fb!==2)normalWinningRounds++;
     activeFs={triggerRound:s.sid??('seq-'+s.seq),endRound:null,isFeatureBuy:s.fb===2,stakeTb:s.tb,baseCost,stakeRow,triggerScatters:s.sc??null,triggerBaseWin:s.tw,freeSpinsPlayed:0,totalSpinsAwarded:s.fs?.ts??null,retriggers:0,retriggeredSpins:0,currentSpinRetriggered:false,cascadeSteps:0,currentSpinCascades:0,maxMultiplier:s.gm??8,goldTransforms:s.wgs?.length??0,fsWin:0,totalWin:s.tw,totalWinBaseX:null,totalWinPaidX:null,hitMaxWin:s.imw===true,completed:false};
    }
   }else if(st===4){
    if(!activeBase)activeBase={round:s.psid??s.sid??('seq-'+s.seq),isFeatureBuy:s.fb===2,stakeTb:0,baseCost:0,stakeRow:null,cascades:0,win:0,maxGm:1,goldTransforms:0,scatters:0,completed:false};
    activeBase.win=round4(activeBase.win+s.tw);
    if(s.tw>0)activeBase.cascades++;
    if(Number.isInteger(s.gm)&&s.gm>activeBase.maxGm)activeBase.maxGm=s.gm;
    activeBase.goldTransforms+=s.wgs?.length??0;
    if(Number.isInteger(s.sc)&&s.sc>activeBase.scatters)activeBase.scatters=s.sc;
    if(activeBase.isFeatureBuy){featureBuyWinSum=round4(featureBuyWinSum+s.tw);if(activeBase.stakeRow)activeBase.stakeRow.featureBuyWinSum=round4(activeBase.stakeRow.featureBuyWinSum+s.tw);}
    else{normalTotalWinSum=round4(normalTotalWinSum+s.tw);if(activeBase.stakeRow)activeBase.stakeRow.normalWinSum=round4(activeBase.stakeRow.normalWinSum+s.tw);}

    if(nst===1){
     const dk=String(activeBase.cascades);baseDepthCounts[dk]=(baseDepthCounts[dk]||0)+1;
     if(activeBase.win>0){if(activeBase.isFeatureBuy)featureBuyWinningRounds++;else normalWinningRounds++;}
     bucketWin(activeBase.win,activeBase.stakeTb,activeBase.baseCost,activeBase.isFeatureBuy);
     activeBase.completed=true;
     if(baseCascadeSamples.length<200)baseCascadeSamples.push(activeBase);
     activeBase=null;
    }else if(nst===21){
     const dk=String(activeBase.cascades);baseDepthCounts[dk]=(baseDepthCounts[dk]||0)+1;
     if(activeBase.win>0&&!activeBase.isFeatureBuy)normalWinningRounds++;
     if(activeBase.isFeatureBuy)featureBuyTriggers++;else naturalFsTriggers++;
     const scKey=String(s.sc??activeBase.scatters??0);triggerScatterMap[scKey]=(triggerScatterMap[scKey]||0)+1;
     activeFs={triggerRound:activeBase.round,endRound:null,isFeatureBuy:activeBase.isFeatureBuy,stakeTb:activeBase.stakeTb,baseCost:activeBase.baseCost,stakeRow:activeBase.stakeRow,triggerScatters:s.sc??activeBase.scatters??null,triggerBaseWin:activeBase.win,freeSpinsPlayed:0,totalSpinsAwarded:s.fs?.ts??null,retriggers:0,retriggeredSpins:0,currentSpinRetriggered:false,cascadeSteps:0,currentSpinCascades:0,maxMultiplier:8,goldTransforms:activeBase.goldTransforms,fsWin:0,totalWin:activeBase.win,totalWinBaseX:null,totalWinPaidX:null,hitMaxWin:s.imw===true,completed:false};
     activeBase=null;
    }
   }else if(isFsStep){
    if(!activeFs)activeFs={triggerRound:s.psid??s.sid??('seq-'+s.seq),endRound:null,isFeatureBuy:s.fb===2,stakeTb:0,baseCost:0,stakeRow:null,triggerScatters:null,triggerBaseWin:0,freeSpinsPlayed:0,totalSpinsAwarded:s.fs?.ts??null,retriggers:0,retriggeredSpins:0,currentSpinRetriggered:false,cascadeSteps:0,currentSpinCascades:0,maxMultiplier:8,goldTransforms:0,fsWin:0,totalWin:0,totalWinBaseX:null,totalWinPaidX:null,hitMaxWin:false,completed:false};
    if(st===21){
     if(activeFs.freeSpinsPlayed>0){const fk=String(activeFs.currentSpinCascades);fsDepthCounts[fk]=(fsDepthCounts[fk]||0)+1;}
     activeFs.freeSpinsPlayed++;
     activeFs.currentSpinCascades=s.tw>0?1:0;
     activeFs.currentSpinRetriggered=false;
    }else{
     activeFs.cascadeSteps++;
     if(s.tw>0)activeFs.currentSpinCascades++;
    }
    activeFs.fsWin=round4(activeFs.fsWin+s.tw);
    activeFs.totalWin=round4(activeFs.triggerBaseWin+activeFs.fsWin);
    if(activeFs.isFeatureBuy){featureBuyWinSum=round4(featureBuyWinSum+s.tw);if(activeFs.stakeRow)activeFs.stakeRow.featureBuyWinSum=round4(activeFs.stakeRow.featureBuyWinSum+s.tw);}
    else{normalTotalWinSum=round4(normalTotalWinSum+s.tw);if(activeFs.stakeRow)activeFs.stakeRow.normalWinSum=round4(activeFs.stakeRow.normalWinSum+s.tw);}

    if(s.fs){
     if(Number.isInteger(s.fs.ts))activeFs.totalSpinsAwarded=s.fs.ts;
     if(Number.isInteger(s.fs.as)&&s.fs.as>0&&!activeFs.currentSpinRetriggered){activeFs.currentSpinRetriggered=true;activeFs.retriggers++;activeFs.retriggeredSpins+=s.fs.as;retriggerEvents++;retriggerSpinsAwarded+=s.fs.as;}
    }
    if(Number.isInteger(s.gm)&&s.gm>activeFs.maxMultiplier)activeFs.maxMultiplier=s.gm;
    activeFs.goldTransforms+=s.wgs?.length??0;
    if(s.imw===true)activeFs.hitMaxWin=true;

    if(nst===1){
     const fk=String(activeFs.currentSpinCascades);fsDepthCounts[fk]=(fsDepthCounts[fk]||0)+1;
     activeFs.endRound=s.sid??('seq-'+s.seq);
     activeFs.completed=true;
     if(activeFs.totalWin>0&&activeFs.isFeatureBuy)featureBuyWinningRounds++;
     const baseDenom=activeFs.baseCost>0?activeFs.baseCost:activeFs.stakeTb;
     const paidDenom=activeFs.stakeTb>0?activeFs.stakeTb:activeFs.baseCost;
     activeFs.totalWinBaseX=baseDenom>0?round2(activeFs.totalWin/baseDenom):null;
     activeFs.totalWinPaidX=paidDenom>0?round2(activeFs.totalWin/paidDenom):null;
     bucketWin(activeFs.totalWin,activeFs.stakeTb,activeFs.baseCost,activeFs.isFeatureBuy);
     fsSessions.push(activeFs);
     activeFs=null;
    }
   }
  }
  if(activeBase){baseCascadeSamples.push(activeBase);}
  if(activeFs){fsSessions.push(activeFs);}

  const gameInfoSummary=gameInfos.map(g=>{
   const d=g.data,f=d?.fields;
   if(f&&f[900])return{coinValues:f[900].coinValues??null,betLevels:f[900].betLevels??null,lines:f[900].lines??null,maxWinMultiplier:f[900].maxWinMultiplier??null,payoutFields:f[900].payoutFields??null};
   return{coinValues:d?.cs??null,betLevels:d?.ml??null,lines:d?.mxl??null,maxWinMultiplier:d?.maxwm??null,winThresholds:d?.wt??null,featureBuy:d?.gcs?.bf??null};
  });

  const totalActiveCells=normalCompleteForSymbols*GRID_SIZE;
  const symbols=Object.values(symbolCounts).map(s=>({...s,sharePct:totalActiveCells>0?round2((s.total/totalActiveCells)*100):0}));
  const totalBetSum=round2(normalBetSum+featureBuyBetSum);

  return{
   spins:{
    totalSpinResponses:spinResponses.length,
    completeGridResponses:completeGrids,
    normalRootSpins,
    featureBuyRootSpins,
    baseCascadeSteps,
    freeSpinRootSteps,
    freeSpinCascadeSteps,
    normalWinningRounds,
    normalInitialHitSpins,
    featureBuyWinningRounds,
    normalHitRatePct:normalRootSpins>0?round2((normalWinningRounds/normalRootSpins)*100):0,
    normalInitialHitRatePct:normalRootSpins>0?round2((normalInitialHitSpins/normalRootSpins)*100):0,
    normalBetCount,
    normalBetSum:round2(normalBetSum),
    featureBuyBetCount,
    featureBuyBetSum:round2(featureBuyBetSum),
    totalBetSum,
    baseWinSum:round2(baseWinSum),
    freeSpinWinSum:round2(freeSpinWinSum),
    normalTotalWinSum:round2(normalTotalWinSum),
    featureBuyWinSum:round2(featureBuyWinSum),
    totalWinSum:round2(totalWinSum),
    normalEmpiricalRtpPct:normalBetSum>0?round2((normalTotalWinSum/normalBetSum)*100):null,
    featureBuyEmpiricalRtpPct:featureBuyBetSum>0?round2((featureBuyWinSum/featureBuyBetSum)*100):null,
    overallEmpiricalRtpPct:totalBetSum>0?round2((totalWinSum/totalBetSum)*100):null,
    maxWinMultiplier:round2(maxWinX),
    maxWinCapHits,
    winBuckets,
    gwtCounts
   },
   cascadesAndMultipliers:{
    baseDepthCounts,
    fsDepthCounts,
    multiplierHistogram:gmHistogram,
    goldFrames:{
     stepsWithGoldFrames,
     totalGoldFramesSeen,
     avgGoldFramesOnBaseInitial:baseInitialCountForGold>0?round2(baseInitialGoldSum/baseInitialCountForGold):0,
     reel3Count:goldReel3Count,
     reel4Count:goldReel4Count,
     winningTransformsTotal:goldTransformsTotal,
     winningTransformsBase:goldTransformsBase,
     winningTransformsFs:goldTransformsFs
    }
   },
   freeSpinsAndFeatureBuy:{
    naturalTriggers:naturalFsTriggers,
    triggerRatePct:normalRootSpins>0?round2((naturalFsTriggers/normalRootSpins)*100):0,
    oneTriggerPerNormalSpins:naturalFsTriggers>0?round2(normalRootSpins/naturalFsTriggers):null,
    featureBuyTriggers,
    retriggerEvents,
    retriggerSpinsAwarded,
    triggerScatterCounts:triggerScatterMap,
    sessions:fsSessions.slice(0,200).map(({stakeRow:_sr,currentSpinRetriggered:_csr,...rest})=>rest)
   },
   symbols:{normalCompleteGrids:normalCompleteForSymbols,totalActiveCells,perSymbol:symbols},
   stakes:[...stakeMap.values()],
   gameInfo:gameInfoSummary
  };
 }

 return Object.freeze({MAX_BYTES,GRID_SIZE,REEL_ROWS,SYMBOL_NAMES,extract});
})();
