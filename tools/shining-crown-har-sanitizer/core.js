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
 // Diagnostic shapes only: never copy a body, URL, unknown key or arbitrary
 // string into the result. This inspector does not broaden the outcome parser.
 function wireInspector(){
  const known=new Set('command gamecommand cmd action method event eventtype type code module d q a c v p data payload message request response result responsedata requestdata arguments events packets params args body complex settings currentstate reels symbols matrix cells lines scatters expand specialexpand paytablecoef bets denominations bet denomination numberoflines winamount totalwinamount success error status state game gamename gametype version'.split(' '));
  const wrappers=new Set('d q a c v p data payload message request response result responsedata requestdata arguments events packets params args body'.split(' '));
  const commandKeys=new Set('command gamecommand cmd action method event eventtype type code'.split(' '));
  const words=new Set('show init start bet spin play collect gamble jackpot event restore freeSpin freespin bonus game message request response result settings getSettings getBalance balance ping pong login auth authenticate open close error success keepalive'.split(' '));
  const groups=[],routes=new Map(),summary={entries:0,entriesDiagnosed:0,assetEntries:0,requestBodiesDiagnosed:0,responseContentsDiagnosed:0,webSocketHandshakeEntries:0,entriesWithStoredFrames:0,storedFrames:0,requestBodyContainers:0,responseContentContainers:0,queryPresent:0,groupsTruncatedEntries:0,inspectionBudgetExceeded:0};
  const newGroup=(route,index)=>({route,firstHarEntry:index,entries:0,methods:{},statuses:{},responseMime:{},requestMime:{},bodyKinds:{},bodySizes:{},shapes:{},arraySizes:{},stringKinds:{},commandWords:{},numericCommandCodes:{},privateFieldsOmitted:0,unknownFieldsOmitted:0,unrecognizedCommandValues:0,nestedJsonUnreadable:0,shapeLimits:0});
  const assets=newGroup('assets',null),overflow=newGroup('overflow',null);
  let chars=0,visits=0;
  const add=(map,key)=>map[key]=(map[key]||0)+1;
  const mime=value=>{if(typeof value!=='string')return 'unknown';value=value.toLowerCase().split(';')[0].trim();
   if(/json/.test(value))return 'json';if(/javascript|ecmascript/.test(value))return 'javascript';if(/html/.test(value))return 'html';if(/xml/.test(value))return 'xml';if(value==='text/css')return 'css';if(value==='text/event-stream')return 'eventStream';if(/x-www-form-urlencoded|multipart\/form-data/.test(value))return 'form';if(/^(image|audio|video|font)\//.test(value)||/font|octet-stream|protobuf|wasm/.test(value))return 'binary';if(value.startsWith('text/'))return 'text';return 'other';};
  const type=v=>v===null?'null':Array.isArray(v)?'array':typeof v==='object'?'object':typeof v==='number'?'number':typeof v==='boolean'?'boolean':typeof v==='string'?'string':'other';
  const size=n=>n===0?'empty':n<100?'under100':n<1000?'under1k':n<10000?'under10k':n<100000?'under100k':'100kPlus';
  const sensitive=/token|session|balance|player|user|email|cookie|header|password|secret|auth|timestamp|currency|language|gamenumber|url|host|origin|address|^ip$|id$|^gin$|^time$|^date$/i;
  function shape(v,g,path='$',depth=0){
   if(++visits>200000||depth>12){g.shapeLimits++;return;}
   add(g.shapes,path+':'+type(v));
   if(Array.isArray(v)){add(g.arraySizes,size(v.length));for(const x of v.slice(0,3))shape(x,g,path+'[]',depth+1);return;}
   if(typeof v==='string'){
    const t=v.trim();add(g.stringKinds,/^[{[\"]/.test(t)?'jsonLike':/^-?\d+(?:\.\d+)?$/.test(t)?'numericLike':/^[A-Za-z0-9+/]{40,}={0,2}$/.test(t)?'base64Like':'other');
   }
   if(!object(v))return;
   let count=0;for(const [raw,x]of Object.entries(v)){
    if(++count>100){g.shapeLimits++;break;}
    const k=raw.toLowerCase();if(sensitive.test(k)){g.privateFieldsOmitted++;continue;}
    const allowed=known.has(k);if(!allowed)g.unknownFieldsOmitted++;
    // Unknown names collapse to a fixed placeholder, never an input key.
    const next=path+'.'+(allowed?k:'other');shape(x,g,next,depth+1);
    if(commandKeys.has(k)){
     if(typeof x==='string'&&words.has(x))add(g.commandWords,x);
     else if((typeof x==='number'||typeof x==='string'&&/^\d{1,5}$/.test(x))&&Number.isInteger(Number(x))&&Number(x)>=0&&Number(x)<=65535)add(g.numericCommandCodes,String(Number(x)));
     else g.unrecognizedCommandValues++;
    }
    if((!allowed||wrappers.has(k))&&typeof x==='string'&&x.length<=MAX_BODY&&/^[{[\"]/.test(x.trim())){
     try{const decoded=JSON.parse(x);if(typeof decoded!=='string')shape(decoded,g,next+':json',depth+1);}catch{g.nestedJsonUnreadable++;}
    }
   }
  }
  function inspectText(text,encoding,g,channel){
   if(typeof text!=='string'){add(g.bodyKinds,channel+':missing');return;}
   add(g.bodySizes,size(text.length));if(!text.length){add(g.bodyKinds,channel+':empty');return;}
   if(text.length>MAX_BODY){add(g.bodyKinds,channel+':oversize');return;}
   chars+=text.length;if(chars>MAX_BYTES){summary.inspectionBudgetExceeded++;return;}
   if(encoding&&encoding!=='base64'){add(g.bodyKinds,channel+':unsupportedEncoding');return;}
   try{if(encoding==='base64')text=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(text),c=>c.charCodeAt(0)));}
   catch{add(g.bodyKinds,channel+':unreadableBase64');return;}
   text=text.trim();let prefix='';
   if(/^42(?:\d+)?\[/.test(text)){prefix='socketIO-';text=text.slice(text.indexOf('['));}
   else if(/^[04]\{/.test(text)){prefix='engineIO-';text=text.slice(1);}
   if(/^[{[\"]/.test(text)){
    try{const v=JSON.parse(text);add(g.bodyKinds,channel+':'+prefix+'json-'+type(v));shape(v,g);if(typeof v==='string'&&/^[{[]/.test(v.trim())){try{shape(JSON.parse(v),g,'$:json');}catch{g.nestedJsonUnreadable++;}}}
    catch{add(g.bodyKinds,channel+':'+prefix+'unreadableJson');}return;
   }
   if(/^\s*<(?:!doctype\s+html|html|head|body)/i.test(text)){add(g.bodyKinds,channel+':html');return;}
   if(text.startsWith('<')){add(g.bodyKinds,channel+':xmlOrMarkup');return;}
   if(text.includes('=')&&!(text.includes('\n')||text.includes('{')||text.includes(';'))){
    add(g.bodyKinds,channel+':formLike');const form=new URLSearchParams(text),obj={};let n=0;for(const [k,v]of form){if(++n>100){g.shapeLimits++;break;}if(known.has(k.toLowerCase())&&!sensitive.test(k))obj[k.toLowerCase()]=v;else g.unknownFieldsOmitted++;}shape(obj,g);return;
   }
   const kind=text==='2'||text==='3'?'engineIOHeartbeat':/^\d+:/.test(text)?'lengthPrefixedText':text.includes('|')?'pipeText':/^[0-9a-f]{32,}$/i.test(text)?'hexLikeText':/^[A-Za-z0-9+/]{40,}={0,2}$/.test(text)?'base64LikeText':'otherText';
   add(g.bodyKinds,channel+':'+kind);
  }
  function inspect(e,index){
   summary.entries++;const r=e?.request||{},c=e?.response?.content,post=r.postData,url=typeof r.url==='string'?r.url:'',frames=Array.isArray(e?._webSocketMessages)?e._webSocketMessages:null;
   if(/^wss?:/i.test(url)||e?.response?.status===101||e?._resourceType==='websocket')summary.webSocketHandshakeEntries++;
   if(frames){summary.entriesWithStoredFrames++;summary.storedFrames+=frames.length;}
   if(post)summary.requestBodyContainers++;if(c)summary.responseContentContainers++;if(url.includes('?'))summary.queryPresent++;
   // Static assets share a fixed bucket and cannot exhaust detailed route slots.
   // Non-static overflow still receives full bounded format/shape diagnostics.
   const resource=typeof e?._resourceType==='string'?e._resourceType.toLowerCase():'',isWs=/^wss?:/i.test(url)||e?.response?.status===101||resource==='websocket';
   const staticMime=/^(?:image|audio|video|font)\//i.test(c?.mimeType||'')||/^(?:text\/css|(?:text|application)\/(?:javascript|ecmascript)|application\/(?:wasm|font|x-font))/i.test(c?.mimeType||'');
   const query=url.includes('?')?url.split('?')[1].split('#')[0]:'';let commandQuery=false;
   if(query.length<=MAX_BODY)for(const k of new URLSearchParams(query).keys())if(commandKeys.has(k.toLowerCase())){commandQuery=true;break;}
   const isAsset=!post&&!frames&&!isWs&&!commandQuery&&!['xhr','fetch','document'].includes(resource)&&['GET','HEAD'].includes(r.method)&&(staticMime||['script','stylesheet','image','font','media'].includes(resource));
   let g;
   if(isAsset){g=assets;summary.assetEntries++;}
   else{
    const key=url.length<=8192?url.split('?')[0].split('#')[0]:'@long-route';g=routes.get(key);
    if(!g){if(groups.length>=64){summary.groupsTruncatedEntries++;g=overflow;}else{g=newGroup(groups.length+1,index+1);routes.set(key,g);groups.push(g);}}
   }
   if(g.firstHarEntry===null)g.firstHarEntry=index+1;
   summary.entriesDiagnosed++;
   g.entries++;add(g.methods,['GET','POST','PUT','PATCH','DELETE','OPTIONS','HEAD'].includes(r.method)?r.method:'other');
   add(g.statuses,Number.isInteger(e?.response?.status)&&e.response.status>=100&&e.response.status<=599?String(e.response.status):'other');add(g.responseMime,mime(c?.mimeType));
   if(url.includes('?')){const q=url.split('?')[1].split('#')[0];if(q.length<=MAX_BODY){const obj={};let n=0;for(const [k,v]of new URLSearchParams(q)){if(++n>100){g.shapeLimits++;break;}if(known.has(k.toLowerCase())&&!sensitive.test(k))obj[k.toLowerCase()]=v;else g.unknownFieldsOmitted++;}shape(obj,g,'$query');}}
   if(post){summary.requestBodiesDiagnosed++;add(g.requestMime,mime(post.mimeType));if(typeof post.text==='string')inspectText(post.text,post.encoding,g,'request');else if(Array.isArray(post.params)){const obj={};for(const p of post.params.slice(0,100)){if(typeof p?.name==='string'&&known.has(p.name.toLowerCase())&&!sensitive.test(p.name))obj[p.name.toLowerCase()]=p.value;else g.unknownFieldsOmitted++;}add(g.bodyKinds,'request:formParams');shape(obj,g);}else add(g.bodyKinds,'request:missing');}
   if(c){summary.responseContentsDiagnosed++;if(isAsset)add(g.bodyKinds,'response:assetSkipped');else inspectText(c.text,c.encoding,g,'response');}
   if(frames){for(const f of frames.slice(0,200000)){if(f?.opcode!==undefined&&f.opcode!==1){add(g.bodyKinds,'websocket:nonText');continue;}inspectText(f?.data,undefined,g,'websocket');}}
  }
  return {inspect,result:{version:'wire-shapes-3',note:'Bounded format/type hints only, not decoded outcomes. Static assets share one bucket. Overflow routes are still inspected. Unknown non-private names collapse to other; private subtrees are omitted. No raw URLs/paths/unknown names/string samples.',summary,groups,assets,overflow}};
 }
 function extract(har){
  if(!object(har)||!object(har.log)||!Array.isArray(har.log.entries))throw Error('Нужен исходный HAR с log.entries.');
  if(har.log.entries.length>MAX_ITEMS)throw Error('Лимит записей HAR.');
  const stats={harEntries:har.log.entries.length,recognizedEntries:0,messages:0,requests:0,responses:0,httpMessages:0,webSocketFrames:0,webSocketMessages:0,unrecognizedWebSocketFrames:0,initResponses:0,betRequests:0,gridReplies:0,betGridReplies:0,initialGridReplies:0,betRepliesWithoutGrid:0,missingBetResponses:0,orphanHttpBetReplies:0,collectRequests:0,gambleRequests:0,jackpotMessages:0,expansionReplies:0,freeSpinReplies:0,paytableReplies:0,identityLabels:0,otherIdentityLabels:0,privateFieldsRemoved:0,unknownFieldsRemoved:0,rejectedValues:0,unsupportedActions:0,malformedBodies:0,unavailableBodies:0,oversizedBodies:0,ignoredBodies:0,nestedJsonDecoded:0,wrapperDepthLimited:0,batchHttpExchanges:0,batchMessages:0,unclassifiedSceneReplies:0};
  const entries=[],wire=wireInspector();let nodes=0,bytes=0,connections=0;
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
  let discoveryNodes=0;
  function findPackets(input){
   const found=[];
   const frame=o=>{
    if(!object(o)||!Array.isArray(o.reels)||!Array.isArray(o.lines))return false;
    if(typeof (o.gameCommand??o.command)==='string')return true;
    const symbol=n=>finite(n)&&Number.isInteger(Number(n))&&Number(n)>=0&&Number(n)<=255;
    const r=o.reels,shape=r.length===25&&r.every(symbol)||r.length===5&&r.every(c=>Array.isArray(c)&&[3,5].includes(c.length)&&c.every(symbol));
    return shape&&Array.isArray(o.scatters)&&Array.isArray(o.expand);
   };
   function visit(v,depth=0){
    if(++discoveryNodes>300000)throw Error('Лимит поиска пакетов. Разделите HAR.');
    if(depth>16){stats.wrapperDepthLimited++;return;}
    if(typeof v==='string'){
     const t=v.trim();if(!/^[{[\"]/.test(t))return;if(v.length>MAX_BODY){stats.oversizedBodies++;return;}
     try{const decoded=JSON.parse(v);stats.nestedJsonDecoded++;visit(decoded,depth+1);}catch(e){if(e instanceof SyntaxError)stats.malformedBodies++;else throw e;}return;
    }
    if(Array.isArray(v)){if(v.length>20000)throw Error('Лимит массива пакетов.');for(const x of v)visit(x,depth+1);return;}
    if(!object(v))return;
    // Prefer a native envelope over its own nested scene: one original outcome,
    // not duplicate parent+child grids. Do not infer commands from wire codes.
    const action=v.command??v.event??v.gameCommand;
    const nativeEnvelope=frame(v)||frame(v.complex)||object(v.complex)&&typeof v.complex.gameCommand==='string'||object(v.settings)&&object(v.complex)||typeof v.complex==='string'&&typeof action==='string';
    if(nativeEnvelope&&(action===undefined||actions.has(action))){found.push(v);if(found.length>256)throw Error('Лимит пакетов в одном теле.');return;}
    const before=found.length;
    for(const [k,x]of Object.entries(v)){
     if(privateKey.test(k)){stats.privateFieldsRemoved++;continue;}
     if(object(x)||Array.isArray(x)||typeof x==='string'&&/^[{[\"]/.test(x.trim()))visit(x,depth+1);
    }
    // Keep simple native requests/control replies and legacy error diagnostics.
    if(found.length===before&&typeof action==='string'){found.push(v);if(found.length>256)throw Error('Лимит пакетов в одном теле.');}
   }
   visit(input);return found;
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
  function message(raw,direction,transport,replyTo,connection,meta={},hasRequest=false){
   const action=raw.command??raw.event??raw.gameCommand;if(action!==undefined&&!actions.has(action)){stats.unsupportedActions++;return null;}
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
   const request=direction==='request',row={sequence:entries.length+1,direction,transport,...meta,data:safe};if(replyTo)row.replyTo=replyTo;if(connection)row.connection=connection;
   entries.push(row);stats.messages++;stats[request?'requests':'responses']++;stats[transport==='http'?'httpMessages':'webSocketMessages']++;
   const pm=safe.complex||safe,cmd=pm.gameCommand||safe.command||safe.event;
   if(request){if(cmd==='bet')stats.betRequests++;if(cmd==='collect')stats.collectRequests++;if(cmd==='gamble')stats.gambleRequests++;}
   else{
    if(safe.settings){stats.initResponses++;if(safe.settings.paytableCoef)stats.paytableReplies++;}
    if(grid(pm.reels)||grid(pm.currentState?.reels)){stats[safe.settings?'initialGridReplies':'gridReplies']++;if(!safe.settings&&cmd==='bet')stats.betGridReplies++;if(!safe.settings&&cmd===undefined)stats.unclassifiedSceneReplies++;}
    else if(cmd==='bet')stats.betRepliesWithoutGrid++;
    if(transport==='http'&&cmd==='bet'&&!replyTo&&!hasRequest)stats.orphanHttpBetReplies++;
    if(Array.isArray(pm.expand)&&pm.expand.length||Array.isArray(pm.specialExpand)&&pm.specialExpand.length)stats.expansionReplies++;
    if(Number(pm.freespins)>0||Number(pm.freeSpins)>0||Number(pm.remainingFreeSpins)>0)stats.freeSpinReplies++;
   }
   if(cmd==='jackpot'||pm.jackpot===true)stats.jackpotMessages++;
   return row;
  }
  for(const [harIndex,e] of har.log.entries.entries()){
   wire.inspect(e,harIndex);
   const before=entries.length,post=e?.request?.postData;let requestInput=null;
   if(post){if(typeof post.text==='string')requestInput=decode(post.text,post.encoding);else if(Array.isArray(post.params)){
    const form=new URLSearchParams();for(const p of post.params)if(typeof p?.name==='string'&&typeof p.value==='string')form.append(p.name,p.value);requestInput=decode(form.toString());
   }}
   const requests=requestInput===null?[]:findPackets(requestInput);
   const c=e?.response?.content,binary=c&&/^(?:image\/|audio\/|video\/|font\/|application\/(?:font|x-font))/i.test(c.mimeType||'');
   if(binary&&!requests.length)stats.ignoredBodies++;
   const responseInput=c&&(!binary||requests.length)?decode(c.text,c.encoding):null,responses=responseInput===null?[]:findPackets(responseInput);
   if(requestInput!==null&&!requests.length)stats.ignoredBodies++;if(responseInput!==null&&!responses.length)stats.ignoredBodies++;
   const batch=requests.length>1||responses.length>1,exchange=harIndex+1;let onlyRequest=null,replyCount=0,acceptedRequests=0;
   if(batch){stats.batchHttpExchanges++;stats.batchMessages+=requests.length+responses.length;}
   for(const [i,r]of requests.entries()){
    const row=message(r,'request','http',null,null,batch?{httpBatch:true,exchange,batchIndex:i+1}:{});if(row)acceptedRequests++;if(!batch)onlyRequest=row;
   }
   for(const [i,r]of responses.entries())if(message(r,'response','http',batch?null:onlyRequest?.sequence,null,batch?{httpBatch:true,exchange,batchIndex:i+1}:{},acceptedRequests>0))replyCount++;
   if(!replyCount)for(const r of requests)if((r.command??r.event??r.gameCommand)==='bet')stats.missingBetResponses++;
   if(Array.isArray(e?._webSocketMessages)){
    if(e._webSocketMessages.length>MAX_ITEMS)throw Error('Лимит WebSocket кадров.');const connection=++connections;
    for(const [frameIndex,f]of e._webSocketMessages.entries()){
     stats.webSocketFrames++;const direction=f?.type==='send'?'request':f?.type==='receive'?'response':null;
     if(!direction||f.opcode!==undefined&&f.opcode!==1){stats.unrecognizedWebSocketFrames++;continue;}
     const decoded=decode(f.data),packets=decoded===null?[]:findPackets(decoded);let count=0;
     for(const [i,r]of packets.entries())if(message(r,direction,'websocket',null,connection,packets.length>1?{frame:frameIndex+1,batchIndex:i+1}:{}))count++;
     if(!count)stats.unrecognizedWebSocketFrames++;
    }
   }
   if(entries.length>before)stats.recognizedEntries++;
  }
  const warnings=[
   'Название Crown / Clover / Clower само по себе не доказывает переименование или одинаковые правила. Идентичность демо проверяется по короткой очищенной записи и экрану игры.',
   'Обычный HAR не сохраняет iframe postMessage и может не содержать WebSocket-кадры. Нулевые сетки не доказывают поздний старт или отсутствие тел в оригинале. Сохраните исходный HAR у себя; сначала проверим диагностику.',
  ];
  if(!stats.betGridReplies)warnings.push('Нет распознанных ответов bet с полной сеткой SCJSlot. Стартовые и неклассифицированные сетки не считаются вращениями. Это только диагностика. Большую серию пока не записывайте.');
  if(!stats.betGridReplies)warnings.push('v4.1 ищет разрешённые SCJSlot-пакеты внутри JSON-обёрток и массивов без исполнения содержимого; диагностика: ресурсы отдельно, все записи проверяются даже при лимите подробных маршрутов, без URL и сырых значений. Если прикрепление HAR запрещено, не обходите ограничение — пришлите этот JSON. Повторно обработайте тот же сохранённый исходный HAR, без новых спинов.');
  if(stats.batchHttpExchanges)warnings.push('Найдены пакетные HTTP-тела. Сообщения сохранены по порядку внутри тела; exchange — локальная HTTP-группа, не ID раунда. Индивидуальные replyTo для пакетов не выдумываются. Закрытость игровых циклов нужно проверить отдельно.');
  if(stats.unclassifiedSceneReplies)warnings.push('Есть похожие на SCJSlot сетки без распознанной команды/режима. Сохранены только исходные разрешённые поля; режимы и выплаты не придуманы. Это ещё не проверенные платные циклы.');
  if(stats.wrapperDepthLimited)warnings.push('Поиск игровых пакетов достиг глубины16. Часть вложенных данных не прочитана; полнота не подтверждена.');
  if(!stats.initResponses)warnings.push('Не найден ответ с settings/init. Это не доказательство позднего старта; сначала переобработайте сохранённый оригинал.');
  if(stats.missingBetResponses||stats.betRepliesWithoutGrid||stats.orphanHttpBetReplies)warnings.push('Есть запросы bet без распознанного ответа, ответы bet без сетки или без HTTP-пары. Полнота не подтверждена.');
  if(stats.webSocketMessages)warnings.push('WebSocket сообщения сохранены в порядке кадров внутри соединения; HTTP и разные соединения не сведены в глобальный временной порядок. Пары WebSocket-запросов/ответов не выдумываются.');
  if(stats.unknownFieldsRemoved||stats.unsupportedActions||stats.rejectedValues||stats.unrecognizedWebSocketFrames)warnings.push('Часть полей, команд, значений или кадров не поддержана и не экспортирована. Пришлите короткий тест/диагностику; неизвестные имена и сырые значения не копируются.');
  if(stats.otherIdentityLabels)warnings.push('Есть другое неподдержанное обозначение игры/типа. Оно удалено; совместимость этой версии не подтверждена.');
  if(stats.oversizedBodies)warnings.push('Тела больше4 МБ пропущены. Полнота не подтверждена.');
  if(wire.result.summary.groupsTruncatedEntries||wire.result.summary.inspectionBudgetExceeded||[...wire.result.groups,wire.result.assets,wire.result.overflow].some(g=>g.shapeLimits))warnings.push('Расширенная диагностика достигла лимита подробных маршрутов, глубины или объёма. Маршруты сверх лимита объединены в overflow и тоже проверяются; признаки структуры могут быть неполными; это не обрезает уже поддержанные игровые кадры. Счётчики лимитов находятся в wireDiagnostics.');
  if(stats.malformedBodies)warnings.push('Есть нечитаемые тела. Сырые фрагменты и тексты ошибок не экспортируются.');
  const output={format:'shining-crown-intake/v1',version:'crown-cleaner-4.1',game:'Shining Crown / Clover / Clower (identity unverified)',source:'har',ordering:'har-entry-http-pair-then-stored-websocket-order',stats,wireDiagnostics:wire.result,entries,warnings};
  return {output,serialized:JSON.stringify(output,null,2),diagnostic:stats.betGridReplies===0};
 }
 return Object.freeze({MAX_BYTES,extract});
})();
