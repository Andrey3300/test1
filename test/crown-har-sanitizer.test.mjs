import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const dir='tools/shining-crown-har-sanitizer/',core=fs.readFileSync(dir+'core.js','utf8'),html=fs.readFileSync(dir+'index.html','utf8'),f=JSON.parse(fs.readFileSync('games/16-shining-crown/offline/crown-fixtures.json'));
function api(){const c={TextDecoder,Uint8Array,atob,URLSearchParams};vm.createContext(c);vm.runInContext(core+';this.api=CrownHarSanitizer',c);return c.api;}
const extract=x=>JSON.parse(JSON.stringify(api().extract(x))),har=entries=>({log:{entries}}),req=()=>({command:'bet',bet:5000,data:{lines:10,denomination:100},token:'PRIVATE_REQUEST'}),reply=scene=>({command:'bet',msg:'success',complex:scene,state:'idle',winAmount:3000,balance:123456789,gameNumber:'PRIVATE_ROUND'});
const entry=(r,s)=>({request:{url:'https://PRIVATE_HOST/path?token=PRIVATE',headers:[{name:'Cookie',value:'PRIVATE_COOKIE'}],postData:{text:JSON.stringify(r)}},response:{headers:[{name:'Set-Cookie',value:'PRIVATE'}],content:{text:JSON.stringify(s)}}});
test('Crown standalone embeds reviewed core and denies network, persistence and executing HAR',()=>{
 assert.equal(html.split('<script id="sanitizer-core">')[1].split('</script>')[0],'\n'+core+'\n');assert.match(html,/connect-src 'none'/);assert.doesNotMatch(core,/\bfetch\s*\(|XMLHttpRequest|new WebSocket|localStorage|eval\s*\(|new Function/);assert.doesNotMatch(html,/innerHTML\s*=/);assert.match(html,/textContent/);
});
test('Crown every local win/loss retains native25-symbol reels, expansions, cells and payouts with HTTP pairing',()=>{
 const scenes=[...f.losses,...f.wins],o=extract(har(scenes.map(s=>entry(req(),reply(s)))));assert.equal(o.output.stats.gridReplies,scenes.length);assert.equal(o.output.stats.betRequests,scenes.length);assert.equal(o.output.stats.missingBetResponses,0);assert.equal(o.diagnostic,false);
 for(let i=0;i<scenes.length;i++){assert.deepEqual(o.output.entries[2*i+1].data.complex,scenes[i]);assert.equal(o.output.entries[2*i+1].replyTo,2*i+1);}assert.equal(o.output.entries[0].data.data.lines,10);assert.equal(o.output.entries[0].data.data.denomination,100);assert.ok(!o.serialized.includes('PRIVATE'));assert.ok(!o.serialized.includes('123456789'));
});
test('Crown safe init/paytable/denomination/restored state retained; init-only is diagnostic not paid outcome',()=>{
 const o=extract(har([entry({command:'show',session:'PRIVATE'},f.show)]));const d=o.output.entries[1].data;assert.deepEqual(d.settings,f.show.settings);assert.deepEqual(d.complex,f.show.complex);assert.deepEqual(d.iData,f.show.iData);assert.equal(o.output.stats.initResponses,1);assert.equal(o.output.stats.paytableReplies,1);assert.equal(o.output.stats.initialGridReplies,1);assert.equal(o.output.stats.gridReplies,0);assert.equal(o.diagnostic,true);assert.ok(!o.serialized.includes('1000000,\n  "language"'));assert.equal(d.balance,undefined);assert.equal(d.gameNumber,undefined);assert.equal(d.portalOptions,undefined);
});
test('Crown title aliases safely retained without declaring renaming; foreign labels never echoed',()=>{
 for(const gameName of ['Shining Crown','Shining Clover','Shining Clower','PRIVATE_TITLE']){const r=structuredClone(f.show);r.iData.gameName=gameName;r.iData.gameType='PRIVATE_TYPE';const o=extract(har([entry({command:'show'},r)]));assert.ok(!o.serialized.includes('PRIVATE'));assert.equal(o.output.entries[1].data.iData.gameName,gameName==='PRIVATE_TITLE'?undefined:gameName);assert.ok(o.output.stats.otherIdentityLabels>0);assert.match(o.output.warnings.join(' '),/не доказывает переименование/);}
});
test('Crown strips hostile keys/private strings at every level, never shifts invalid vector positions or pollutes prototypes',()=>{
 const r=reply(structuredClone(f.wins[0]));r.complex.PRIVATE_KEY=234567891;r.complex.reels[2]='PRIVATE_SYMBOL';r.complex.lines[0].winAmount='PRIVATE_AMOUNT';r.complex.lines[0].token='PRIVATE_NESTED';r.state='PRIVATE_STATE';r.iData={gameName:'PRIVATE_TITLE',gameType:'PRIVATE_TYPE'};r.settings=JSON.parse('{"__proto__":{"polluted":true},"constructor":{"polluted":true},"token":"PRIVATE"}');
 const o=extract(har([entry(req(),r)]));assert.ok(!o.serialized.includes('PRIVATE'));assert.ok(!o.serialized.includes('234567891'));assert.equal(o.output.entries[1].data.complex.reels.length,25);assert.equal(o.output.entries[1].data.complex.reels[2],null);assert.equal(o.output.stats.gridReplies,0);assert.ok(o.output.stats.rejectedValues>=3);assert.equal({}.polluted,undefined);
});
test('Crown collect/gamble/jackpot synthetic transitions retain card/color and amounts, not extra paid bets',()=>{
 const inputs=[entry(req(),reply(f.wins[0])),entry({event:'gamble',data:{color:1}},reply({gameCommand:'gamble',card:0,gambles:3,jackpot:false})),entry({command:'collect'},reply({gameCommand:'collect'})),entry({command:'jackpot'},reply({gameCommand:'jackpot',jackpot:true,card:2}))];const o=extract(har(inputs)).output;assert.equal(o.stats.betRequests,1);assert.equal(o.stats.gambleRequests,1);assert.equal(o.stats.collectRequests,1);assert.equal(o.stats.jackpotMessages,2);assert.equal(o.entries[2].data.data.color,1);assert.equal(o.entries[3].data.complex.card,0);assert.equal(o.entries[3].data.complex.gambles,3);assert.equal(o.stats.betRepliesWithoutGrid,0);
});
test('Crown synthetic FS/scatter/specialExpand matrices survive but are not claimed as observed original mechanics',()=>{
 const r=reply({...f.losses[0],freespins:6,specialExpand:[[1,2],[3,4]],scatters:[{cells:[0,1,2],card:9,winAmount:25,multiplier:1}]});const o=extract(har([entry(req(),r)])).output;assert.deepEqual(o.entries[1].data.complex,r.complex);assert.equal(o.stats.freeSpinReplies,1);assert.equal(o.stats.expansionReplies,1);
});
test('Crown handles renamed URLs, base64UTF8, string complex, form text/params and fixed JSON wrappers',()=>{
 const forms=[{postData:{text:JSON.stringify(req())}},{postData:{text:JSON.stringify(JSON.stringify(req()))}},{postData:{text:new URLSearchParams({command:'bet',bet:'5000',data:JSON.stringify({lines:10,denomination:100}),token:'PRIVATE_FORM'}).toString()}},{postData:{params:[{name:'command',value:'bet'},{name:'bet',value:'5000'},{name:'data',value:JSON.stringify({lines:10})}]}},{postData:{text:JSON.stringify({request:req()})}}];
 for(const form of forms){const e=entry(req(),reply(f.wins[0]));e.request={url:'https://PRIVATE/renamed',...form};e.response.content={encoding:'base64',text:Buffer.from(JSON.stringify({response:{...reply(f.wins[0]),complex:JSON.stringify(f.wins[0])}})).toString('base64')};const o=extract(har([e]));assert.equal(o.output.stats.betRequests,1);assert.equal(o.output.stats.gridReplies,1);assert.deepEqual(o.output.entries[1].data.complex,f.wins[0]);assert.ok(!o.serialized.includes('PRIVATE'));}
});
test('Crown WebSocketHAR JSON/EventForGame/SocketIO frames keep order and local connections, never fake pairing',()=>{
 const frames=[{type:'send',opcode:1,time:123,data:JSON.stringify(req())},{type:'receive',opcode:1,time:124,data:'42'+JSON.stringify(['message',{id:'EventForGame',data:reply(f.wins[0])}])},{type:'receive',opcode:2,time:125,data:'PRIVATE_BINARY'},{type:'receive',data:'PRIVATE_UNSUPPORTED'},{type:'send',data:JSON.stringify({command:'collect'})}];
 const o=extract(har([{request:{url:'wss://PRIVATE?token=PRIVATE'},_webSocketMessages:frames},{_webSocketMessages:[frames[1]]}])).output;assert.equal(o.stats.webSocketFrames,6);assert.equal(o.stats.webSocketMessages,4);assert.equal(o.stats.gridReplies,2);assert.equal(o.stats.unrecognizedWebSocketFrames,2);assert.deepEqual(o.entries.map(x=>x.connection),[1,1,1,2]);for(const row of o.entries){assert.equal(row.replyTo,undefined);assert.equal(row.time,undefined);assert.equal(row.transport,'websocket');}assert.ok(!JSON.stringify(o).includes('PRIVATE'));assert.match(o.warnings.join(' '),/не сведены/);
});
test('Crown repeat outcomes are not deduplicated; multiple transports not falsely chronologically merged',()=>{
 const e=entry(req(),reply(f.losses[0])),o=extract(har([e,e,e])).output;assert.equal(o.entries.length,6);assert.deepEqual(o.entries.map(e=>e.sequence),[1,2,3,4,5,6]);assert.deepEqual(o.entries.filter(e=>e.direction==='response').map(e=>e.replyTo),[1,3,5]);
});
test('Crown empty/bodyless/bad-grid HAR remains diagnostic; missing pairs explicit with no unsafe snippets',()=>{
 const e=entry(req(),reply(f.wins[0]));delete e.response.content.text;const o=extract(har([e,entry(null,reply({gameCommand:'bet',reels:[1,2,3]}))]));assert.equal(o.output.stats.missingBetResponses,1);assert.equal(o.output.stats.orphanHttpBetReplies,1);assert.equal(o.output.stats.betRepliesWithoutGrid,1);assert.equal(o.diagnostic,true);assert.match(o.output.warnings.join(' '),/Большую серию пока не записывайте/);assert.ok(!o.serialized.includes('PRIVATE'));
 for(const reels of [null,{token:'PRIVATE'},[1,2,3,4,5],Array(25).fill('PRIVATE'),Array(25).fill(-1)]){const z=extract(har([entry(req(),reply({gameCommand:'bet',reels}))]));assert.equal(z.output.stats.gridReplies,0);assert.equal(z.diagnostic,true);}
});
test('Crown unknown commands, encodings, malformed JSON and unsafe server errors are counts only',()=>{
 const e=entry({command:'PRIVATE_COMMAND'},{command:'PRIVATE_ERROR',message:'PRIVATE_DETAIL'});const malformed=entry(req(),{});malformed.response.content.text='{"PRIVATE_BROKEN';const encoded=entry(req(),{});encoded.response.content={text:'PRIVATE_ENCODING',encoding:'gzip'};
 const o=extract(har([e,malformed,encoded]));assert.equal(o.output.stats.unsupportedActions,2);assert.equal(o.output.stats.malformedBodies,2);assert.ok(!o.serialized.includes('PRIVATE'));assert.equal(o.diagnostic,true);
});
test('Crown bounded input/depth and oversized bodies; large binary assets skipped without aborting useful game packets',()=>{
 assert.throws(()=>api().extract({format:'shining-crown-intake/v1',entries:[]}));const r=reply(structuredClone(f.wins[0]));let z=r.complex;for(let i=0;i<40;i++)z=z.currentState={};assert.throws(()=>extract(har([entry(req(),r)])),/Лимит/);
 const asset={response:{content:{mimeType:'image/png',encoding:'base64',text:'A'.repeat(4*1024*1024+1)}}},e=entry(req(),{});e.response.content.text='x'.repeat(4*1024*1024+1);const o=extract(har([asset,e,entry(req(),reply(f.wins[0]))]));assert.equal(o.output.stats.gridReplies,1);assert.equal(o.output.stats.oversizedBodies,1);assert.equal(o.output.stats.missingBetResponses,1);assert.match(o.output.warnings.join(' '),/больше4 МБ/);
});
test('Crown export keeps full1000 pairs beyond preview; no raw filenames/session transport data',()=>{
 const o=extract(har(Array.from({length:1000},()=>entry(req(),reply(f.wins[0])))));assert.equal(o.output.entries.length,2000);assert.equal(o.output.stats.gridReplies,1000);assert.ok(o.serialized.length>240000);assert.equal(JSON.parse(o.serialized).entries.at(-1).sequence,2000);assert.ok(!o.serialized.includes('PRIVATE'));
});

test('Crown v2 unknown protocol exposes fixed shapes/code hints, not fabricated results or arbitrary keys/values',()=>{
 const raw={cmd:12,payload:JSON.stringify({reels:Array(25).fill(1),token:'PRIVATE_NESTED',PRIVATE_NESTED_KEY:'PRIVATE'}),PRIVATE_KEY:123456789};const o=extract(har([{request:{method:'POST',url:'https://PRIVATE_HOST/PRIVATE_PATH?token=PRIVATE',postData:{mimeType:'application/json',text:JSON.stringify(raw)}},response:{status:200,content:{mimeType:'application/json',text:JSON.stringify(raw)}}}]));
 assert.equal(o.output.version,'crown-cleaner-4.1');assert.equal(o.output.stats.messages,0);assert.equal(o.diagnostic,true);const d=o.output.wireDiagnostics,g=d.groups[0];assert.equal(d.summary.entries,1);assert.equal(g.route,1);assert.equal(g.firstHarEntry,1);assert.equal(g.numericCommandCodes['12'],2);assert.equal(g.shapes['$.payload:json.reels:array'],2);assert.equal(g.privateFieldsOmitted,2);assert.ok(!o.serialized.includes('PRIVATE'));assert.ok(!o.serialized.includes('123456789'));assert.equal(g.bodyKinds['request:json-object'],1);assert.equal(g.bodyKinds['response:json-object'],1);
});
test('Crown v2 groups routes locally without raw URL/paths/query/credentials or numeric identity samples',()=>{
 const inputs=[1,2].map(n=>({request:{url:'https://PRIVATE_HOST/PRIVATE_ROUTE?token=PRIVATE_'+n+'&cmd=spin&data=PRIVATE',method:'GET'},response:{status:200,content:{mimeType:'application/json',text:JSON.stringify({code:123456789,command:'PRIVATE_COMMAND',session:'PRIVATE',email:'PRIVATE',userId:123456789})}}}));inputs.push({request:{url:'https://PRIVATE_OTHER/PRIVATE_ROUTE',method:'POST',postData:{params:[{name:'cmd',value:'13'},{name:'PRIVATE_KEY',value:'PRIVATE'}]}},response:{status:403,content:{mimeType:'text/html',text:'<html>PRIVATE</html>'}}});
 const o=extract(har(inputs)),d=o.output.wireDiagnostics;assert.equal(d.groups.length,2);assert.deepEqual(d.groups.map(g=>g.entries),[2,1]);assert.equal(d.groups[0].commandWords.spin,2);assert.equal(d.groups[1].numericCommandCodes['13'],1);assert.equal(d.groups[1].statuses['403'],1);assert.equal(d.groups[0].unrecognizedCommandValues,4);assert.ok(!o.serialized.includes('PRIVATE'));assert.ok(!o.serialized.includes('123456789'));assert.equal(d.summary.queryPresent,2);
});
test('Crown v2 separates WS handshake evidence from frames not stored in HAR, with safe binary/unknown frame shapes',()=>{
 const o=extract(har([{request:{method:'GET',url:'wss://PRIVATE/no-frames?token=PRIVATE'},response:{status:101}},{request:{url:'https://PRIVATE/with-frames'},_webSocketMessages:[{type:'receive',opcode:2,data:'PRIVATE_BYTES'},{type:'receive',opcode:1,data:'0'+JSON.stringify({sid:'PRIVATE_SESSION',pingInterval:25000})},{type:'receive',opcode:1,data:'2'},{type:'receive',opcode:1,data:'42'+JSON.stringify(['PRIVATE_EVENT',{cmd:14,token:'PRIVATE'}])}]}]));
 const d=o.output.wireDiagnostics;assert.equal(d.summary.webSocketHandshakeEntries,1);assert.equal(d.summary.entriesWithStoredFrames,1);assert.equal(d.summary.storedFrames,4);assert.equal(d.groups[1].bodyKinds['websocket:nonText'],1);assert.equal(d.groups[1].bodyKinds['websocket:engineIO-json-object'],1);assert.equal(d.groups[1].bodyKinds['websocket:engineIOHeartbeat'],1);assert.equal(d.groups[1].numericCommandCodes['14'],1);assert.equal(o.output.stats.gridReplies,0);assert.ok(!o.serialized.includes('PRIVATE'));
});
test('Crown v2 classifies fixed MIME/body formats and never echoes unknown MIME, markup, parse errors or base64 payloads',()=>{
 const bodies=[['text/html','<html>PRIVATE</html>'],['application/xml','<PRIVATE>PRIVATE</PRIVATE>'],['text/plain','PRIVATE|PRIVATE'],['text/plain','12:PRIVATE'],['text/plain','a'.repeat(40)],['text/plain','?'.repeat(40)],['application/PRIVATE','{"PRIVATE_BROKEN'],['application/json',Buffer.from(JSON.stringify({cmd:15,payload:{PRIVATE_KEY:'PRIVATE'}})).toString('base64'),'base64'],['application/json','PRIVATE','gzip'],['application/json','PRIVATE%%%','base64']];
 const o=extract(har(bodies.map(([mimeType,text,encoding])=>({response:{content:{mimeType,text,encoding}}})))),g=o.output.wireDiagnostics.groups[0];for(const name of ['html','xmlOrMarkup','pipeText','lengthPrefixedText','hexLikeText','otherText','unreadableJson','json-object','unsupportedEncoding','unreadableBase64'])assert.ok(g.bodyKinds['response:'+name],name);assert.equal(g.numericCommandCodes['15'],1);assert.ok(!o.serialized.includes('PRIVATE'));
});
test('Crown v2 bounded local groups and shapes explicitly count truncation without retaining arbitrary nested names',()=>{
 let nested={cmd:99,PRIVATE_KEY:'PRIVATE'};for(let i=0;i<20;i++)nested={data:nested};
 const inputs=Array.from({length:80},(_,i)=>({request:{url:'https://PRIVATE/'+i,method:'PRIVATE_METHOD'},response:{status:0,content:{mimeType:'application/json',text:JSON.stringify(nested)}}}));
 const o=extract(har(inputs)),d=o.output.wireDiagnostics;assert.equal(d.groups.length,64);assert.equal(d.summary.entries,80);assert.equal(d.summary.groupsTruncatedEntries,16);assert.ok(d.groups[0].shapeLimits>0);assert.ok(!o.serialized.includes('PRIVATE'));assert.equal(d.groups[0].methods.other,1);
});
test('Crown v2 diagnostic does not parse or echo large binary/script assets but records missing/oversize body categories',()=>{
 const o=extract(har([{request:{method:'GET'},response:{content:{mimeType:'image/png',text:'PRIVATE'.repeat(700000)}}},{request:{method:'GET'},response:{content:{mimeType:'text/javascript',text:'PRIVATE_SCRIPT'}}},{response:{content:{mimeType:'application/json'}}},{response:{content:{mimeType:'application/json',text:'PRIVATE'.repeat(700000)}}}])),g=o.output.wireDiagnostics.groups[0];assert.equal(o.output.wireDiagnostics.assets.bodyKinds['response:assetSkipped'],2);assert.equal(g.bodyKinds['response:missing'],1);assert.equal(g.bodyKinds['response:oversize'],1);assert.equal(o.output.stats.gridReplies,0);assert.ok(!o.serialized.includes('PRIVATE'));
});

test('Crown v3 regression:102 static assets cannot hide5 late POST bodies in107-entry capture',()=>{
 const inputs=Array.from({length:102},(_,i)=>({request:{url:'https://PRIVATE_HOST/PRIVATE_ASSET_'+i,method:'GET'},response:{status:200,content:{mimeType:i%2?'text/javascript':'image/png',text:'PRIVATE_ASSET_TEXT'}}}));
 for(let i=0;i<5;i++)inputs.push({request:{url:'https://PRIVATE_HOST/PRIVATE_API_'+i,method:'POST',postData:{mimeType:'application/json',text:JSON.stringify({cmd:20+i,payload:{PRIVATE_CONTAINER:{reels:Array(25).fill(1)}}})}},response:{status:200,content:{mimeType:'application/json',text:JSON.stringify({code:i,result:{PRIVATE_WRAPPER:JSON.stringify({reels:Array(25).fill(1)})}})}}});
 const o=extract(har(inputs)),d=o.output.wireDiagnostics;assert.equal(d.summary.entries,107);assert.equal(d.summary.entriesDiagnosed,107);assert.equal(d.summary.requestBodiesDiagnosed,5);assert.equal(d.summary.responseContentsDiagnosed,107);assert.equal(d.summary.assetEntries,102);assert.equal(d.assets.entries,102);assert.equal(d.groups.length,5);assert.equal(d.groups[0].firstHarEntry,103);assert.equal(d.summary.groupsTruncatedEntries,0);for(let i=0;i<5;i++)assert.equal(d.groups[i].numericCommandCodes[String(20+i)],1);assert.equal(o.output.stats.gridReplies,0);assert.equal(o.diagnostic,true);assert.ok(!o.serialized.includes('PRIVATE'));
});
test('Crown v3 non-static overflow bodies are inspected and aggregated rather than skipped after64routes',()=>{
 const inputs=Array.from({length:70},(_,i)=>({request:{url:'https://PRIVATE/'+i,method:'POST',postData:{text:JSON.stringify({cmd:100+i})}},response:{status:200,content:{mimeType:'application/json',text:JSON.stringify({code:200+i})}}}));const o=extract(har(inputs)),d=o.output.wireDiagnostics;
 assert.equal(d.groups.length,64);assert.equal(d.summary.entriesDiagnosed,70);assert.equal(d.summary.requestBodiesDiagnosed,70);assert.equal(d.summary.groupsTruncatedEntries,6);assert.equal(d.overflow.entries,6);assert.equal(d.overflow.bodyKinds['request:json-object'],6);assert.equal(d.overflow.bodyKinds['response:json-object'],6);assert.equal(d.overflow.numericCommandCodes['169'],1);assert.equal(d.overflow.numericCommandCodes['269'],1);assert.match(o.output.warnings.join(' '),/overflow/);assert.ok(!o.serialized.includes('PRIVATE'));
});
test('Crown v3 unknown JSON wrapper names collapse to other while private subtrees and all string samples remain omitted',()=>{
 const raw={PRIVATE_CONTAINER:{reels:Array(25).fill(7),cmd:31,PRIVATE_VALUE:'PRIVATE_STRING'},PRIVATE_STRING_WRAPPER:JSON.stringify({cmd:32,reels:Array(25).fill(7)}),player:{cmd:65000,token:'PRIVATE_PLAYER'},PRIVATE_NUMBER:12345678901};const o=extract(har([{response:{content:{mimeType:'application/json',text:JSON.stringify(raw)}}}])),g=o.output.wireDiagnostics.groups[0];
 assert.equal(g.shapes['$.other.reels:array'],1);assert.equal(g.shapes['$.other:json.reels:array'],1);assert.equal(g.numericCommandCodes['31'],1);assert.equal(g.numericCommandCodes['32'],1);assert.equal(g.numericCommandCodes['65000'],undefined);assert.ok(g.privateFieldsOmitted>0);assert.ok(!o.serialized.includes('PRIVATE'));assert.ok(!o.serialized.includes('12345678901'));assert.equal(o.output.stats.gridReplies,0);
});
test('Crown v3 ambiguous binary/fetch, POST script MIME and command query retain diagnostic priority',()=>{
 const body=JSON.stringify({cmd:33,payload:{reels:Array(25).fill(1)}}),inputs=[{_resourceType:'fetch',request:{method:'GET',url:'https://PRIVATE/1'},response:{content:{mimeType:'application/octet-stream',text:body}}},{request:{method:'POST',url:'https://PRIVATE/2',postData:{text:body}},response:{content:{mimeType:'text/javascript',text:body}}},{request:{method:'GET',url:'https://PRIVATE/3?cmd=spin'},response:{content:{mimeType:'image/png',text:body}}}];
 const o=extract(har(inputs)),d=o.output.wireDiagnostics;assert.equal(d.summary.assetEntries,0);assert.equal(d.groups.length,3);for(const g of d.groups)assert.equal(g.bodyKinds['response:json-object'],1);assert.ok(!o.serialized.includes('PRIVATE'));
});

test('Crown v4 nested JSON-in-array HTTP batches retain all native messages/repeats and never guess per-spin pairing',()=>{
 const pack=values=>({PRIVATE_BATCH:values.map(v=>({PRIVATE_PAYLOAD:JSON.stringify({data:{PRIVATE_PUBLIC_WRAPPER:v},signature:'PRIVATE_SIGNATURE'}),token:'PRIVATE_TOKEN'}))});
 const e=entry(pack([req(),req()]),pack([reply(f.wins[0]),reply(f.wins[0])]));const o=extract(har([e])),d=o.output;
 assert.equal(d.stats.betRequests,2);assert.equal(d.stats.gridReplies,2);assert.equal(d.stats.batchHttpExchanges,1);assert.equal(d.stats.batchMessages,4);assert.ok(d.stats.nestedJsonDecoded>=4);assert.deepEqual(d.entries.map(r=>r.direction),['request','request','response','response']);assert.deepEqual(d.entries.map(r=>r.batchIndex),[1,2,1,2]);
 for(const row of d.entries){assert.equal(row.exchange,1);assert.equal(row.httpBatch,true);assert.equal(row.replyTo,undefined);}assert.deepEqual(d.entries[2].data.complex,f.wins[0]);assert.deepEqual(d.entries[3].data.complex,f.wins[0]);assert.match(d.warnings.join(' '),/пакетные HTTP/);assert.ok(!o.serialized.includes('PRIVATE'));
});
test('Crown v4 a single deep wrapped native packet keeps HTTP pairing and parent totals, without duplicate child scenes',()=>{
 const wrap=value=>({PRIVATE_OUTER:[{PRIVATE_INNER:JSON.stringify({data:{PRIVATE_THIRD:{message:JSON.stringify(value)}}})}]});
 const o=extract(har([entry(wrap(req()),wrap(reply(f.wins[0])))]));assert.equal(o.output.entries.length,2);assert.equal(o.output.stats.gridReplies,1);assert.equal(o.output.stats.batchHttpExchanges,0);assert.equal(o.output.entries[1].replyTo,1);assert.equal(o.output.entries[1].data.winAmount,3000);assert.deepEqual(o.output.entries[1].data.complex,f.wins[0]);assert.ok(!o.serialized.includes('PRIVATE'));
});
test('Crown v4 refuses private subtree discovery and never exports signed envelope metadata or arbitrary wrapper names',()=>{
 const source={player:reply(f.wins[0]),auth:{data:reply(f.wins[0])},session:{payload:JSON.stringify(reply(f.wins[0]))},PRIVATE_PUBLIC:{payload:JSON.stringify(reply(f.wins[0])),signature:'PRIVATE_SIGNATURE',PRIVATE_OPAQUE:'A'.repeat(128)}};
 const o=extract(har([entry(req(),source)]));assert.equal(o.output.stats.gridReplies,1);assert.equal(o.output.entries.length,2);assert.ok(!o.serialized.includes('PRIVATE'));assert.ok(!o.serialized.includes('A'.repeat(128)));assert.ok(o.output.stats.privateFieldsRemoved>=3);assert.deepEqual(o.output.entries[1].data.complex,f.wins[0]);
});
test('Crown v4 unknown wire codes and incomplete grids stay diagnostic, while full unclassified scene gets no invented command',()=>{
 const incomplete={PRIVATE_OUTER:[{PRIVATE_PAYLOAD:JSON.stringify({data:{cmd:111,reels:Array(25).fill(1)}})}]};assert.equal(extract(har([entry(null,incomplete)])).diagnostic,true);
 const scene=structuredClone(f.wins[0]);delete scene.gameCommand;const o=extract(har([entry(null,{PRIVATE_OUTER:[{PRIVATE_PAYLOAD:JSON.stringify(scene)}]})]));assert.equal(o.output.stats.gridReplies,1);assert.equal(o.output.stats.unclassifiedSceneReplies,1);assert.deepEqual(o.output.entries[0].data,scene);assert.equal(o.output.entries[0].data.command,undefined);assert.equal(o.output.stats.betRequests,0);assert.match(o.output.warnings.join(' '),/без распознанной команды/);
 const strips={reels:Array.from({length:5},()=>Array(20).fill(1)),lines:[],scatters:[],expand:[]};assert.equal(extract(har([entry(null,strips)])).output.stats.gridReplies,0);assert.ok(!o.serialized.includes('PRIVATE'));
});
test('Crown v4 diagnostic follows JSON payload past old depth4 but never returns unknown key names or string samples',()=>{
 const raw={PRIVATE_ARRAY:[{PRIVATE_JSON:JSON.stringify({data:{PRIVATE_WRAPPER:{payload:{cmd:112,reels:Array(25).fill(1),token:'PRIVATE_TOKEN'}}}})}]};const o=extract(har([entry(null,raw)])),g=o.output.wireDiagnostics.groups[0];assert.equal(o.output.stats.gridReplies,0);assert.equal(g.numericCommandCodes['112'],1);assert.ok(Object.keys(g.shapes).some(k=>k.endsWith('.reels:array')));assert.ok(!o.serialized.includes('PRIVATE'));
});
test('Crown v4 batch and wrapper limits are explicit, not silent truncation or fabricated results',()=>{
 let deeply=reply(f.wins[0]);for(let i=0;i<20;i++)deeply={payload:deeply};const o=extract(har([entry(null,deeply)]));assert.equal(o.output.stats.gridReplies,0);assert.ok(o.output.stats.wrapperDepthLimited>0);assert.match(o.output.warnings.join(' '),/глубины16/);assert.throws(()=>extract(har([entry(Array.from({length:257},req),null)])),/Лимит пакетов/);
});
test('Crown v4 unsupported outer control command cannot shadow a supported nested native packet',()=>{
 const o=extract(har([entry(req(),{command:'PRIVATE_RPC_COMMAND',data:{PRIVATE_WRAPPER:reply(f.wins[0])}})]));assert.equal(o.output.stats.gridReplies,1);assert.deepEqual(o.output.entries[1].data.complex,f.wins[0]);assert.ok(!o.serialized.includes('PRIVATE'));
});
test('Crown landing explicitly targets Amusnet, excludes Black Lagoon, keeps SCJSlot parser unchanged',()=>{
 assert.match(html,/<title>Shining Crown · Amusnet · локальный очиститель HAR<\/title>/);assert.match(html,/Не для Shining Clover от Black Lagoon Games/);assert.match(html,/Перетащите один HAR Shining Crown — Amusnet/);assert.match(html,/совместимость именно этого живого демо ещё нужно проверить/);
});
test('Crown v4.1: three commandless WS scenes are diagnostic, not recovered spins',()=>{
 const scene=structuredClone(f.wins[0]);delete scene.gameCommand;
 const rows=Array.from({length:3},()=>({request:{url:'wss://PRIVATE_HOST/?sessionKey=PRIVATE'},response:{status:101},_webSocketMessages:[{type:'receive',data:JSON.stringify({PRIVATE_WRAPPER:{currentState:scene}})},...Array.from({length:5},()=>({type:'receive',data:'pong'}))]}));
 const o=extract(har(rows));assert.equal(o.output.stats.gridReplies,3);assert.equal(o.output.stats.unclassifiedSceneReplies,3);assert.equal(o.output.stats.betGridReplies,0);assert.equal(o.output.stats.betRequests,0);assert.equal(o.diagnostic,true);assert.match(o.output.warnings.join(' '),/Стартовые и неклассифицированные/);assert.ok(!o.serialized.includes('PRIVATE'));
});
test('Crown v4.1: nested collect overrides outer bet; only real bet grids unlock sanitized status',()=>{
 const scene=structuredClone(f.wins[0]);const collect={command:'bet',complex:{...scene,gameCommand:'collect'}};
 const c=extract(har([entry({gameCommand:'collect'},collect)]));assert.equal(c.output.stats.gridReplies,1);assert.equal(c.output.stats.betGridReplies,0);assert.equal(c.diagnostic,true);
 const b=extract(har([entry(req(),reply(scene)),entry({gameCommand:'collect'},collect)]));assert.equal(b.output.stats.gridReplies,2);assert.equal(b.output.stats.betGridReplies,1);assert.equal(b.diagnostic,false);
});
