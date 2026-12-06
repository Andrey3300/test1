'use strict';
// Fortune Tiger / PG game126 only. Reviewed JSON fields and binary protobuf tags.
// No raw buffers, URLs, unknown field names/values, credentials or balance exported.
const TigerHarSanitizer=(()=>{
 const MAX_BYTES=128*1024*1024,MAX_BODY=4*1024*1024,MAX_NODES=3000000;
 const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),own=(v,k)=>Object.hasOwn(v,k);
 const numeric=v=>(typeof v==='number'||typeof v==='string'&&/^-?(?:\d{1,10}(?:\.\d{1,8})?|\.\d{1,8})$/.test(v))&&Number.isFinite(Number(v))&&Math.abs(Number(v))<=1e9;
 const scalarKeys=new Set('st nst pf aw tb tbb tw np cs ml sw gw gwt imw ctw cwc pcwc wc wbn wfg maxwm mxl'.split(' '));
 const privateKey=/token|session|balance|player|user|auth|cookie|secret|password|email|header|url|host|currency|^bl$|^blb$|^blab$|^atk$|^tk$|^hashr$|^ge$|^wid$|^wt$|^wk$/i;
 const binaryCodes=new Set('truncated-varint varint-overflow varint-too-long too-many-fields invalid-tag truncated-fixed truncated-bytes unsupported-wire short-shuffle packed-range packed-count invalid-utf8 nested-field grid-length negative-int32-cell symbol-range'.split(' '));
 const fail=code=>{const e=Error('Binary decoding failed');e.binaryCode=code;throw e;};
 const errorCode=e=>binaryCodes.has(e?.binaryCode)?e.binaryCode:'nested-field';
 const utf8=new TextDecoder('utf-8',{fatal:true});
 function readVar(bytes,start){let n=0n,s=0n,i=start;for(let k=0;k<10;k++){if(i>=bytes.length)fail('truncated-varint');const b=bytes[i++];if(k===9&&b>1)fail('varint-overflow');n|=BigInt(b&127)<<s;if(b<128)return[n,i];s+=7n;}fail('varint-too-long');}
 function protobuf(bytes){let i=0;const fields=[];while(i<bytes.length){if(fields.length>20000)fail('too-many-fields');let tag;[tag,i]=readVar(bytes,i);const n=Number(tag>>3n),t=Number(tag&7n);if(n<1||n>536870911)fail('invalid-tag');let v;if(t===0)[v,i]=readVar(bytes,i);else if(t===1||t===5){const size=t===1?8:4;if(i+size>bytes.length)fail('truncated-fixed');v=bytes.slice(i,i+size);i+=size;}else if(t===2){let size;[size,i]=readVar(bytes,i);if(size>BigInt(bytes.length-i))fail('truncated-bytes');v=bytes.slice(i,i+Number(size));i+=Number(size);}else fail('unsupported-wire');fields.push({n,t,v});}return fields;}
 function unshuffle(bytes){if(bytes.length<11)fail('short-shuffle');const a=Array.from(bytes),key=a[9%(a.length-1)];a.splice(9%(a.length-1),1);let x=BigInt(key+9),y=x+1n;const order=[];for(let i=a.length-1;i>0;i--){let z=x,w=y;x=w;z^=z<<23n;z^=z>>17n;z^=w;z^=w>>26n;y=z;order[i-1]=Number((w+z)%BigInt(i+1));}for(let i=1;i<a.length;i++){const j=order[i-1];[a[i],a[j]]=[a[j],a[i]];}return new Uint8Array(a);}
 const float=b=>new DataView(b.buffer,b.byteOffset,b.byteLength).getFloat64(0,true),ascii=b=>{try{return utf8.decode(b);}catch{fail('invalid-utf8');}};
 function extract(har){
  if(!object(har)||!object(har.log)||!Array.isArray(har.log.entries))throw Error('Нужен исходный HAR с log.entries.');if(har.log.entries.length>200000)throw Error('Лимит записей.');
  let nodes=0,bodyBytes=0;const refs=new Map(),entries=[],stats={harEntries:har.log.entries.length,recognizedEntries:0,spinRequests:0,spinResponses:0,gridReplies:0,gameInfoResponses:0,initGrids:0,requestsWithoutResponse:0,responsesWithoutRequest:0,responsesWithoutGrid:0,binaryMessages:0,partialBinaryMessages:0,jsonMessages:0,unknownFieldsRemoved:0,privateFieldsRemoved:0,rejectedValues:0,unavailableBodies:0,unsupportedBodies:0,malformedBodies:0,oversizedBodies:0,localRoundRefs:0,preflightEntries:0,httpErrorEntries:0};
  const diagnostics={binaryIssues:{},binaryUnknownFields:{},unknownJsonValueTypes:{},bodyFormats:{request:{},response:{}},httpStatuses:{},note:"Schema/type metadata only; unknown values, JSON key names, error messages, text fragments, IDs and raw bytes are not exported."};let lastBodyDiagnostic=null,bodyIssues=[],bodyRequest=false,binaryStage='shuffle';
  function issue(stage,code,field){const detail={stage,code,...(field===undefined?{}:{field})},key=(bodyRequest?'request:':'response:')+stage+':'+(field??'packet')+':'+code;diagnostics.binaryIssues[key]=(diagnostics.binaryIssues[key]||0)+1;if(bodyIssues.length<16)bodyIssues.push(detail);}
  const sizeBucket=n=>n===0?"empty":n<=64?"1-64":n<=256?"65-256":n<=1024?"257-1024":n<=8192?"1025-8192":"over8192";
  function unknownBinary(f,request){const map=diagnostics.binaryUnknownFields,key=(request?"request:":"response:")+(f.n<=2048?f.n:"other")+":"+f.t,slot=Object.hasOwn(map,key)?key:Object.keys(map).length<255?key:"overflow";const row=map[slot]??={count:0,valueClasses:{}};row.count++;const category=f.t===0?(f.v<=1000n?"small-varint":"large-varint"):f.t===1||f.t===5?"fixed-width":"bytes-"+sizeBucket(f.v.length);row.valueClasses[category]=(row.valueClasses[category]||0)+1;}
  function unknownJson(v){const type=v===null?"null":Array.isArray(v)?"array":typeof v;diagnostics.unknownJsonValueTypes[type]=(diagnostics.unknownJsonValueTypes[type]||0)+1;}
  function bodyDone(request,format,details={}){const map=diagnostics.bodyFormats[request?"request":"response"];map[format]=(map[format]||0)+1;lastBodyDiagnostic={format,...details};}
  const touch=()=>{if(++nodes>MAX_NODES)throw Error('Лимит структуры.');};
  function ref(v){if(typeof v!=='string'||!/^\d{1,32}$/.test(v)){stats.rejectedValues++;return undefined;}if(!refs.has(v))refs.set(v,'round-'+(refs.size+1));stats.localRoundRefs=refs.size;return refs.get(v);}
  function num(v){touch();if(numeric(v))return Number(v);stats.rejectedValues++;return undefined;}
  function vector(v,max=100,limit=1e9){if(!Array.isArray(v)||v.length>max){stats.rejectedValues++;return undefined;}return v.map(x=>{const n=num(x);return n!==undefined&&n>=0&&n<=limit?n:null;});}
  function lineMap(v,positions=false){if(!object(v)){stats.rejectedValues++;return undefined;}const out={};for(const[k,x]of Object.entries(v)){touch();if(!/^[0-5]$/.test(k)){stats.unknownFieldsRemoved++;continue;}const z=positions?vector(x,9,8):num(x);if(z!==undefined)out[k]=z;}return out;}
  // Native API declarations: GSlotTransactionModel ist104/fws106/irs108;
  // SlotTransactionModel fstc56 is map<int32,int32>, not opaque bytes.
  function flag(v){touch();if(v===true||v===false)return v;if(v===0||v===1)return Boolean(v);stats.rejectedValues++;return undefined;}
  function symbol(v){touch();if(Number.isInteger(v)&&v>=0&&v<=7)return v;stats.rejectedValues++;return undefined;}
  function featureCounts(v){touch();if(v===null)return null;if(!object(v)||Object.keys(v).length>2){stats.rejectedValues++;return undefined;}const out={};for(const[k,x]of Object.entries(v)){if(!['1','4'].includes(k)||!Number.isInteger(x)||x<0||x>1000){stats.rejectedValues++;return undefined;}out[k]=x;}return out;}
  function featureCountEntry(bytes){try{if(bytes.length>64)throw Error('map');const fields=protobuf(bytes),key=fields.find(f=>f.n===1),value=fields.find(f=>f.n===2);if(fields.length!==2||!key||!value||key.t!==0||value.t!==0||![1n,4n].includes(key.v)||value.v>1000n)throw Error('map');return{key:Number(key.v),value:Number(value.v)};}catch(e){issue('reviewed-field',errorCode(e),56);stats.rejectedValues++;return undefined;}}
  function si(v){if(!object(v))return undefined;const out={};for(const[k,x]of Object.entries(v)){touch();let z;
   if(k==='sid'||k==='psid')z=ref(x);
   else if(privateKey.test(k)){stats.privateFieldsRemoved++;continue;}
   else if(k==='ist'||k==='irs')z=x===null?null:flag(x);
   else if(k==='fws')z=symbol(x);
   else if(k==='fstc')z=featureCounts(x);
   else if(scalarKeys.has(k))z=x===null?null:num(x);
   else if(k==='rl'||k==='orl')z=vector(x,9,7);
   else if(k==='wp')z=x===null?null:lineMap(x,true);
   else if(k==='lw'||k==='rw')z=x===null?null:lineMap(x);
   else{stats.unknownFieldsRemoved++;unknownJson(x);continue;}
   if(z!==undefined)out[k]=z;
  }return out;}
  function json(raw,request,kind){if(!object(raw))return null;
   if(request){const out={};for(const[k,x]of Object.entries(raw)){touch();if(k==='cs'||k==='ml'){const n=num(x);if(n!==undefined)out[k]=n;}else if(privateKey.test(k)||['id','gid','sid','psid'].includes(k))stats.privateFieldsRemoved++;else{stats.unknownFieldsRemoved++;unknownJson(x);}}return Object.keys(out).length||kind==='game-info'?out:null;}
   const dt=object(raw.dt)?raw.dt:raw;const spin=object(dt.si)?dt.si:object(dt.ls?.si)?dt.ls.si:null;const out={};if(spin)out.si=si(spin);
   if(kind==='game-info')for(const k of['cs','ml','mxl','maxwm'])if(own(dt,k)){const z=Array.isArray(dt[k])?vector(dt[k]):num(dt[k]);if(z!==undefined)out[k]=z;}
   if(raw.err)out.errorPresent=true;if(!Object.keys(out).length)return null;return out;
  }
  function packed(bytes,max=100){const out=[];let i=0;while(i<bytes.length){let n;[n,i]=readVar(bytes,i);if(n>1000000000n)fail('packed-range');if(out.length>=max)fail('packed-count');out.push(Number(n));}return out;}
  // Keep only reviewed game symbols. Negative int32/EMPTY-like cells become null,
  // not guessed symbols; record a fixed reason without copying the rejected value.
  function gridPacked(bytes,field){const out=[];let i=0,negative=false,range=false;while(i<bytes.length){let n;[n,i]=readVar(bytes,i);if(out.length>=9)fail('packed-count');if(n>0xffffffffn&&n<0xffffffff80000000n)fail('packed-range');const v=Number(BigInt.asIntN(32,n));if(v<0)negative=true;else if(v>7)range=true;out.push(v>=0&&v<=7?v:null);}if(out.length!==9){issue('grid-validation','grid-length',field);stats.rejectedValues++;return undefined;}if(negative){issue('grid-validation','negative-int32-cell',field);stats.rejectedValues++;}if(range){issue('grid-validation','symbol-range',field);stats.rejectedValues++;}return out;}
  function binary(bytes,request,kind){binaryStage='protobuf-top';const fields=protobuf(bytes),out={},known=new Set(request?[21,22]:[1,2,3,4,5,6,15,16,17,18,21,51,52,53,54,55,56,57,58,101,102,103,104,105,106,107,108,900]);let matched=0;
   for(const f of fields){touch();const{n,t,v}=f;let z;if(!known.has(n)||!request&&([104,106,108].includes(n)&&t!==0||n===56&&t!==2)){if([8,9,12,13,14,59,71].includes(n)||request&&[1,2].includes(n))stats.privateFieldsRemoved++;else{stats.unknownFieldsRemoved++;unknownBinary(f,request);}continue;}
    if(request){if(n===21&&t===1)z=num(float(v));if(n===22&&t===0)z=num(Number(v));if(z!==undefined){out[n===21?'cs':'ml']=z;matched++;}else stats.rejectedValues++;continue;}
    try{
    if((n===1||n===2)&&t===2){z=ref(ascii(v));if(z!==undefined)out[n===1?'sid':'psid']=z;continue;}
    if([3,4,5,51,55,57,103,105].includes(n)&&t===0&&v<=1000n)z=Number(v);
    else if([6,15,16,17,18,52,54].includes(n)&&t===1)z=num(float(v));
    else if([53,107].includes(n)&&t===2){z=gridPacked(v,n);if(z?.length===9&&z.every(x=>Number.isInteger(x)))matched++;}
    else if([104,108].includes(n)&&t===0){if(v<=1n)z=flag(Number(v));}
    else if(n===106&&t===0){if(v<=7n)z=symbol(Number(v));}
    else if(n===56&&t===2){const item=featureCountEntry(v);if(item&&!own(out[56]??{},item.key)&&(Object.keys(out[56]??{}).length<2)){(out[56]??={})[item.key]=item.value;}else if(item)stats.rejectedValues++;continue;}
    else if(n===21&&t===2)z=packed(v);
    else if(n===58&&t===2){try{z=lineMap(JSON.parse(ascii(v)));}catch(e){issue('reviewed-field',errorCode(e),58);stats.rejectedValues++;}}
    else if([101,102].includes(n)&&t===2){const nested=protobuf(v),key=nested.find(f=>f.n===1&&f.t===0),value=nested.find(f=>f.n===2);if(key&&key.v<=5n&&value){if(n===102&&value.t===1)z={line:Number(key.v),win:num(float(value.v))};else if(n===101&&value.t===2){const pos=protobuf(value.v).find(f=>f.n===1&&f.t===2);if(pos)z={line:Number(key.v),positions:vector(packed(pos.v,9),9,8)};}}}
    else if(n===900&&t===2&&kind==='game-info'){z={};for(const c of protobuf(v)){if(c.n===11&&c.t===2&&c.v.length%8===0&&c.v.length<=800)z.coinValues=Array.from({length:c.v.length/8},(_,i)=>num(float(c.v.slice(i*8,i*8+8))));else if(c.n===12&&c.t===2)z.betLevels=packed(c.v);else if(c.n===13&&c.t===0&&c.v<=100n)z.lines=Number(c.v);else if(c.n===22&&c.t===2){const p={};for(const a of protobuf(c.v)){if(a.n>=1&&a.n<=4&&a.t===1){const v=num(float(a.v));if(v!==undefined)p[a.n]=v;}else stats.unknownFieldsRemoved++;}z.payoutFields=p;}else stats.privateFieldsRemoved++;}if(Object.keys(z).length)matched++;}
    if(z!==undefined){if([101,102].includes(n))(out[n]??=[]).push(z);else out[n]=z;}else{if([53,107].includes(n))delete out[n];stats.rejectedValues++;}
    }catch(e){if(![101,102].includes(n))delete out[n];issue('reviewed-field',errorCode(e),n);stats.rejectedValues++;}
   }
   if(request)return matched?out:null;return matched||[1,4].includes(out[3])&&[1,4].includes(out[4])&&typeof out[52]==='number'&&out[52]>0&&Number.isInteger(out[51])&&out[51]>=1&&out[51]<=10?{fields:out}:null;
  }
  function body(content,request,kind){bodyIssues=[];bodyRequest=request;binaryStage='shuffle';
   if(!content||typeof content.text!=='string'||!content.text.length){stats.unavailableBodies++;bodyDone(request,'missing-content');return null;}
   let text=content.text;if(text.length>MAX_BODY){stats.oversizedBodies++;bodyDone(request,'over-body-limit');return null;}bodyBytes+=text.length;if(bodyBytes>MAX_BYTES*2)throw Error('Лимит объёма тел.');
   let bytes,jsonLike=false;try{
    if(content.encoding&&content.encoding!=='base64'){stats.unsupportedBodies++;bodyDone(request,'unsupported-har-encoding');return null;}
    if(content.encoding==='base64'){bytes=Uint8Array.from(atob(text),c=>c.charCodeAt(0));try{text=ascii(bytes);}catch{text='';}}
    else if([...text].every(c=>c.charCodeAt(0)<=255))bytes=Uint8Array.from(text,c=>c.charCodeAt(0));
    if(/^\s*[{\[]/.test(text)){jsonLike=true;try{const raw=JSON.parse(text),data=json(raw,request,kind);if(data){stats.jsonMessages++;bodyDone(request,'json-recognized');return data;}}catch{}}
    if(request&&text.includes('=')){const form=new URLSearchParams(text),raw=Object.fromEntries(form);if(form.has('cs')||form.has('ml')){const data=json(raw,true,kind);if(data){stats.jsonMessages++;bodyDone(request,'form-recognized');return data;}}}
    if(bytes&&bytes.length<=8192){try{const data=binary(unshuffle(bytes),request,kind);if(data){stats.binaryMessages++;if(bodyIssues.length)stats.partialBinaryMessages++;bodyDone(request,bodyIssues.length?'binary126-partial':'binary126-recognized',bodyIssues.length?{issues:[...bodyIssues]}:{});return data;}bodyDone(request,'binary-schema-unrecognized',{size:sizeBucket(bytes.length)});}catch(e){issue(binaryStage,errorCode(e));bodyDone(request,jsonLike?'json-schema-or-syntax-unrecognized':'binary126-decode-failed',{size:sizeBucket(bytes.length),issues:[...bodyIssues]});}}
    else bodyDone(request,bytes?'over-binary-limit':'non-latin1-text-unrecognized',{size:sizeBucket(text.length)});
    stats.unsupportedBodies++;return null;
   }catch{stats.malformedBodies++;bodyDone(request,'malformed-encoding');return null;}
  }
  function grid(data){const r=data?.si?.rl??data?.fields?.[53];return Array.isArray(r)&&r.length===9&&r.every(n=>Number.isInteger(n)&&n>=0&&n<=7);}
  for(const e of har.log.entries){touch();let path;try{path=new URL(e?.request?.url).pathname;}catch{continue;}const match=path.match(/\/fortune-tiger\/v\d+\/(Spin|GameInfo\/Get)\/?$/i);if(!match)continue;stats.recognizedEntries++;
   // Browser CORS OPTIONS are not game calls; do not count them as missing bodies.
   if(String(e.request?.method||'').toUpperCase()==='OPTIONS'){stats.preflightEntries++;continue;}
   const kind=/^spin$/i.test(match[1])?'spin':'game-info',post=e.request?.postData;let input=post;
   const status=Number.isInteger(e.response?.status)&&(e.response.status===0||e.response.status>=100)&&e.response.status<=599?e.response.status:null,statusCategory=status===null?'unavailable':String(status);diagnostics.httpStatuses[statusCategory]=(diagnostics.httpStatuses[statusCategory]||0)+1;if(status>=400)stats.httpErrorEntries++;
   if(post&&typeof post.text!=='string'&&Array.isArray(post.params))input={text:new URLSearchParams(post.params.filter(p=>typeof p.name==='string'&&typeof p.value==='string').map(p=>[p.name,p.value])).toString()};
   const req=body(input,true,kind),requestDiagnostic=lastBodyDiagnostic;let requestSequence,row;if(req){requestSequence=entries.length+1;row={sequence:requestSequence,direction:'request',kind,...(requestDiagnostic?.issues?.length?{decodeDiagnostic:requestDiagnostic}:{}),data:req};entries.push(row);if(kind==='spin')stats.spinRequests++;}
   const res=body(e.response?.content,false,kind),responseDiagnostic=lastBodyDiagnostic;if(res){entries.push({sequence:entries.length+1,direction:'response',kind,...(requestSequence?{replyTo:requestSequence}:{}),...(!req?{requestDiagnostic}:{}),...(responseDiagnostic?.issues?.length?{decodeDiagnostic:responseDiagnostic}:{}),data:res});if(kind==='spin'){stats.spinResponses++;if(grid(res))stats.gridReplies++;else stats.responsesWithoutGrid++;}else{stats.gameInfoResponses++;if(grid(res))stats.initGrids++;}if(!req)stats.responsesWithoutRequest++;}
   else if(req){row.responseDiagnostic={...responseDiagnostic,httpStatus:status,...(typeof e.response?._error==='string'&&e.response._error?{transportErrorReported:true}:{})};if(kind==='spin')stats.requestsWithoutResponse++;}
  }
  const warnings=[];if(!stats.gridReplies)warnings.push('Нет игровых ответов с полной сеткой3×3. Это диагностика: большую серию пока не записывайте. Сохраните исходный HAR у себя и пришлите только этот JSON.');
  if(!stats.gameInfoResponses)warnings.push('Начальный GameInfo не найден. Сначала попробуйте имеющийся HAR; отсутствие init не доказывает причину.');
  if(stats.requestsWithoutResponse||stats.responsesWithoutRequest||stats.responsesWithoutGrid)warnings.push('Есть неполные пары/ответы без сеток. Полнота записи не подтверждена.');
  if(stats.unknownFieldsRemoved||stats.rejectedValues||stats.unsupportedBodies||stats.malformedBodies)warnings.push('Есть неизвестные поля, неподдержанные значения или формат тела. Они не скопированы. Сначала проверим короткий очищенный тест, не повторяйте большую серию.');
  if(stats.preflightEntries)warnings.push('OPTIONS preflight отделены от игровых вызовов; они не считаются спинами и пропущенными ответами.');
  if(stats.httpErrorEntries)warnings.push('Есть игровые HTTP-ошибки. Коды и категории формата есть в диагностике, без текста ошибок.');
  if(stats.partialBinaryMessages)warnings.push('Есть частично прочитанные пакеты. Непроверенные ячейки помечены null, не угаданы; причины в decodeDiagnostic. Такие сетки нельзя использовать как полные игровые исходы.');
  if(stats.oversizedBodies)warnings.push('Есть игровые тела больше4МиБ; они пропущены.');
  const output={version:'fortune-tiger-cleaner-3',schemaRevision:'native-api-2',game:'Fortune Tiger',gameId:126,source:'har',ordering:'har-entry-request-response-no-deduplication',note:'Spin requests are transport calls, not proven paid spins. Round IDs replaced with local references. Binary keys are reviewed protobuf tag numbers, not a complete recovered math schema. No original URL, headers, credentials, balances, opaque bytes or raw strings exported.',stats,diagnostics,entries,warnings};
  return{output,serialized:JSON.stringify(output,null,2),diagnostic:stats.gridReplies===0};
 }
 return Object.freeze({MAX_BYTES,extract});
})();
