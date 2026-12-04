import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const dir=new URL('../tools/book-of-dead-har-sanitizer/',import.meta.url),html=fs.readFileSync(new URL('index.html',dir),'utf8'),core=fs.readFileSync(new URL('core.js',dir),'utf8');
const ctx={URL,URLSearchParams,TextDecoder,Uint8Array,atob};vm.createContext(ctx);vm.runInContext(core+';this.api=BookHarSanitizer;',ctx);
const samples=JSON.parse(fs.readFileSync(new URL('../games/11-book-of-dead/offline/samples.json',import.meta.url)));
export function bookEntry(response=samples.losses[0],commands='1 5 10 2',options={}){return {startedDateTime:'2026-01-01T00:00:00Z',serverIPAddress:'192.0.2.11',request:{url:options.url||'https://provider.invalid/casino/PlayServer/flyp?token=URL_SECRET',headers:[{name:'Authorization',value:'Bearer HEADER_SECRET'}],cookies:[{name:'session',value:'COOKIE_SECRET'}],postData:{text:'d=123456\r\nSESSION_SECRET\r\n'+commands+'\r\n\r\n'}},response:{status:200,headers:[{name:'Set-Cookie',value:'RESPONSE_SECRET'}],content:{text:response}}};}
const extract=entries=>ctx.api.extract({log:{entries}});
test('Book standalone HTML embeds exact reviewed core; no external assets, network, storage or HTML interpolation',()=>{
 assert.equal(html.match(/<script id="sanitizer-core">\n([\s\S]*?)\n<\/script>/)[1],core);
 for(const pattern of [/\bfetch\s*\(/,/XMLHttpRequest/,/\bWebSocket\s*\(/,/localStorage\./,/sessionStorage\./,/\.innerHTML\s*=/,/\beval\s*\(/,/new Function/,/<(?:script|link|img|iframe)[^>]+(?:src|href)=/i])assert.ok(!pattern.test(html),String(pattern));
 assert.match(html,/connect-src 'none'/);assert.match(html,/form-action 'none'/);assert.match(html,/base-uri 'none'/);assert.ok(html.includes("a.download=$('filename').textContent"));
});
test('Book native samples retain every non-private numeric record in order, including all ten FS in one response',()=>{
 const responses=[samples.init,...samples.losses,...samples.wins,samples.bonusTrigger,samples.bonusAll],x=extract(responses.map((s,i)=>bookEntry(s,i===0?'104':i===responses.length-1?'2 6':'1 5 10 2')));
 assert.equal(x.output.entries.length,responses.length);assert.equal(x.output.stats.rejectedRecords,0);assert.equal(x.output.stats.unknownRecords,0);assert.equal(x.output.stats.spinFrames,24);
 responses.forEach((s,i)=>{const expected=s.replace(/^d=/,'').split(/\r?\n/).filter(l=>l&& !/^(52|91|57)\b/.test(l)).map(l=>l.trim().split(/\s+/).map(Number));
 const actual=x.output.entries[i].records.filter(r=>r.code!==57).map(r=>[r.code,...r.args]);assert.equal(JSON.stringify(actual),JSON.stringify(expected));});
 assert.equal(x.output.entries[0].records.find(r=>r.code===57).rtp,96);
 assert.equal(x.output.entries.at(-1).records.filter(r=>r.code===1).length,10);
 assert.ok(x.output.entries.at(-1).records.some(r=>r.code===2&&r.args[0]===2));
});
test('Book strips session, packet IDs, balance, identity/time, cookies and unknown text/numeric records',()=>{
 const e=bookEntry(samples.losses[0]+'52 987654321 0 0\n101 1 "USER_SECRET"\n103 "AUTH_SECRET"\n127 "TIME_SECRET"\n91 1 "PLAYER_SECRET"\n999 876543210\n999 "UNKNOWN_SECRET"\n');
 const x=extract([e]);for(const secret of ['SECRET','provider.invalid','192.0.2.11','2026-01-01','987654321','876543210','123456','Authorization','startedDateTime','serverIPAddress'])assert.ok(!x.serialized.includes(secret),secret);
 assert.equal(x.output.unknownRecordCodes.join(','),'999');assert.equal(x.output.stats.unknownRecords,2);assert.equal(x.output.entries[0].commands[0].code,1);
});
test('Book keeps duplicates, request batches, collect, bonus progress and numeric retrigger records, never deduplicates',()=>{
 const e=bookEntry('d=2 2 1 10\n3 0 250 500 19 1\n','7 1\n4 0\n0');const x=extract([e,e]);
 assert.equal(x.output.entries.length,2);assert.equal(x.output.entries[1].sequence,2);assert.equal(x.output.entries[0].commands.map(c=>c.code).join(','),'7,4,0');
 assert.equal(x.output.entries[0].records[0].args.join(','),'2,1,10');assert.equal(x.output.stats.progressCommands,2);assert.equal(x.output.stats.collectCommands,2);
});
test('Book finds validated packets at renamed endpoints; handshake-only exchanges and identity are not exported',()=>{
 const x=extract([bookEntry(undefined,'103 "HANDSHAKE_SECRET"'),bookEntry(undefined,'101 "LOGIN_SECRET"'),bookEntry(undefined,undefined,{url:'https://site.invalid/login'}),bookEntry(undefined,undefined,{url:'https://site.invalid/flypEvil'}),bookEntry()]);
 assert.equal(x.output.entries.length,3);assert.equal(x.output.stats.signatureMatchedOtherEndpoint,2);assert.equal(x.output.stats.handshakePacketsRemoved,2);assert.ok(!x.serialized.includes('SECRET'));
});
test('Book rejects unsafe and malformed known records, unvalidated strings, oversized or opaque numbers',()=>{
 const x=extract([bookEntry('d=1 5 10 2 9\n3 1 999999999999999999999 0 0 1\n2 2 0 0 SECRET\n57 "<custom><RTP Value=\\"96\\" /><token>SECRET</token></custom>"\n54 2 1\n109 SECRET\n3 1 0 0 0 1\n','1 5 10 2\n7 SESSION_SECRET\n1 5 10 2 0\n999 12345')]);
 assert.equal(x.output.entries[0].records.length,1);assert.equal(x.output.stats.rejectedRequests,3);assert.equal(x.output.stats.rejectedRecords,6);assert.ok(!x.serialized.includes('SECRET'));
});
test('Book handles base64 UTF8 replies, form-encoded packets and HAR form params without exporting envelopes',()=>{
 const e=bookEntry();e.response.content={text:Buffer.from(samples.bonusAll).toString('base64'),encoding:'base64'};e.request.postData.text=new URLSearchParams({d:'77\r\nFORM_SESSION_SECRET\r\n2 6\r\n'}).toString();
 const a=extract([e]);assert.equal(a.output.stats.spinFrames,10);assert.ok(!a.serialized.includes('SECRET'));
 e.request.postData={params:[{name:'d',value:'88\nPARAM_SESSION_SECRET\n1 5 10 2\n'},{name:'token',value:'PARAM_TOKEN_SECRET'}]};assert.equal(extract([e]).output.stats.paidSpinCommands,1);
 e.request.postData={text:'d=3&d=SECRET'};assert.equal(extract([e]).output.entries.length,0);
});
test('Book missing/invalid bodies warn and do not fall back to raw data',()=>{
 const entries=[bookEntry(''),bookEntry('RAW_SECRET'),bookEntry('d=<html>SECRET</html>')];entries.push(bookEntry('%%%SECRET'));entries[3].response.content.encoding='base64';entries.push(bookEntry('SECRET'));entries[4].response.content.encoding='gzip';
 const x=extract(entries);assert.equal(x.output.entries.length,5);assert.ok(x.output.entries.every(r=>r.responseUnavailable));assert.ok(x.output.stats.missingResponses>=3);assert.ok(x.output.stats.unreadableResponses>=3);assert.ok(!x.serialized.includes('SECRET'));
 assert.throws(()=>ctx.api.extract({foo:1}),/log.entries/);
});
test('Book longer than preview limit retains full output and repeated grids',()=>{
 const e=bookEntry(samples.bonusAll,'2 6'),x=extract(Array.from({length:200},()=>e));assert.ok(x.serialized.length>240000);assert.equal(JSON.parse(x.serialized).entries.length,200);assert.equal(x.output.stats.spinFrames,2000);
});

test('No flyp path does not discard genuine protocol; unrelated JSON stays diagnostic-only',()=>{
 const real=bookEntry(samples.bonusAll,'2 6',{url:'https://gateway.invalid/casino/PlayServer?opaque=SECRET_PATH'});
 const json=bookEntry('{"balance":123456789,"token":"SECRET_JSON","grid":[1,2,3]}','invalid',{url:'https://site.invalid/track'});json.request.postData.text='{"user":"SECRET_USER"}';
 const x=extract([real,json]);assert.equal(x.output.stats.endpointEntries,0);assert.equal(x.output.stats.signatureMatchedOtherEndpoint,1);assert.equal(x.output.stats.spinFrames,10);assert.equal(x.output.entries.length,1);assert.equal(x.output.diagnostic.requestShapes.jsonLike,1);assert.equal(x.output.diagnostic.responseShapes.jsonLike,1);assert.ok(!x.serialized.includes('SECRET'));assert.ok(!x.serialized.includes('123456789'));assert.ok(!x.serialized.includes('gateway.invalid'));
});
test('Unknown transport produces useful value-free diagnostic for71 entries without leaking names/paths',()=>{
 const e=bookEntry('{"SECRET_DYNAMIC_KEY":"SECRET_RESPONSE"}','',{url:'https://site.invalid/SECRET_PATH?token=SECRET_TOKEN'});e.request.postData.text='{"SECRET_REQUEST":"SECRET_VALUE"}';e.request.method='POST';
 const x=extract(Array.from({length:71},()=>e));assert.equal(x.output.stats.endpointEntries,0);assert.equal(x.output.entries.length,0);assert.equal(x.output.diagnostic.postEntries,71);assert.equal(x.output.diagnostic.responseShapes.jsonLike,71);assert.equal(x.output.diagnostic.requestBodies,71);assert.ok(!x.serialized.includes('SECRET'));assert.ok(!x.serialized.includes('site.invalid'));assert.ok(x.serialized.includes('cleanerVersion'));
});
test('Renamed endpoint supports single fixed JSON wrapper or reordered form d, but not ambiguous wrappers',()=>{
 const e=bookEntry(undefined,undefined,{url:'https://gateway.invalid/packet'});
 e.request.postData.text=JSON.stringify({d:'5\r\nSESSION_SECRET\r\n1 5 10 2\r\n',token:'SECRET'});e.response.content.text=JSON.stringify({data:samples.losses[0],token:'SECRET'});
 let x=extract([e]);assert.equal(x.output.stats.spinFrames,1);assert.ok(!x.serialized.includes('SECRET'));
 e.request.postData.text='token=SECRET&'+new URLSearchParams({d:'5\nSESSION_SECRET\n1 5 10 2\n'});x=extract([e]);assert.equal(x.output.stats.spinFrames,1);
 e.request.postData.text=JSON.stringify({d:'5\nSESSION_SECRET\n1 5 10 2\n',data:'SECRET'});assert.equal(extract([e]).output.entries.length,0);
});
test('WebSocket diagnostics count frames only, without their content or URL',()=>{
 const e={request:{url:'wss://site.invalid/SECRET_PATH'},_webSocketMessages:[{data:'SECRET_ONE'},{data:'SECRET_TWO'}]};const x=extract([e]);assert.equal(x.output.diagnostic.webSocketMessages,2);assert.ok(!x.serialized.includes('SECRET'));assert.equal(x.output.entries.length,0);
});

test('Startup104 parameters are redacted, not silently rejected at a renamed endpoint',()=>{
 const e=bookEntry(samples.init,'104 310 "SECRET_TICKET" "SECRET_USER"',{url:'https://gateway.invalid/PlayServer'});
 const x=extract([e]);assert.equal(x.output.stats.initCommands,1);assert.equal(x.output.stats.initResponses,1);assert.equal(x.output.entries[0].commands[0].parametersRemoved,true);assert.equal(x.output.entries[0].commands[0].args.length,0);assert.ok(!x.serialized.includes('SECRET'));assert.ok(!x.serialized.includes('310'));
});
test('Init records returned in authentication reply survive without exporting credentials or inventing init request',()=>{
 const e=bookEntry('d=103 "SECRET_SESSION"\n101 1 "SECRET_ID"\n'+samples.init.slice(2),'101 "SECRET_AUTH"',{url:'https://gateway.invalid/PlayServer'});
 const x=extract([e]);assert.equal(x.output.entries.length,1);assert.equal(x.output.stats.initCommands,0);assert.equal(x.output.stats.initResponses,1);assert.equal(x.output.stats.startupPacketsRecovered,1);assert.equal(x.output.stats.handshakePacketsRemoved,1);assert.equal(x.output.entries[0].commands.length,0);assert.ok(x.output.entries[0].records.some(r=>r.code===104));assert.ok(!x.serialized.includes('SECRET'));
});
test('Unknown/rejected records expose only bounded numeric code/count shapes; body gaps distinguish spin from keepalive',()=>{
 const x=extract([bookEntry('d=5 "SECRET_ID" 12345678\n6 0 0\n3 SECRET_UNSUPPORTED\n','4 0'),bookEntry('','0'),bookEntry('','1 5 10 2'),bookEntry('d=52 999999 0 0\n','0')]);
 assert.equal(x.output.stats.missingResponses,2);assert.equal(x.output.stats.missingSpinResponses,1);assert.equal(x.output.stats.missingOtherResponses,1);assert.equal(x.output.stats.rejectedRecords,2);assert.ok(!x.serialized.includes('SECRET'));assert.ok(!x.serialized.includes('12345678'));assert.ok(!x.serialized.includes('999999'));
 const shapes=x.output.diagnostic.omittedResponseRecordShapes;assert.equal(shapes.find(r=>r.code===5).argumentCount,2);assert.equal(shapes.find(r=>r.code===5).numericArgumentCount,1);assert.equal(x.output.entries[1].responseBodyMissing,true);assert.equal(x.output.entries[3].responseBodyMissing,undefined);assert.equal(x.output.entries[3].responseNoExportableRecords,true);
});

test('Collect opcode6 without arguments is a valid no-payload event; extra unknown arguments remain rejected',()=>{
 const x=extract([bookEntry('d=6\n6 0\n6 0 0\n','4 0')]);assert.equal(x.output.entries[0].records.length,2);assert.equal(x.output.entries[0].records[0].code,6);assert.equal(x.output.entries[0].records[0].args.length,0);assert.equal(x.output.stats.rejectedRecords,1);
});

test('Validated denominations54 plus setup60 in auth response count as startup even without opcode104',()=>{
 const e=bookEntry('d=54 2 1 2 1\n60 96 0 0 1\n103 "SECRET_SESSION"\n','101 "SECRET_AUTH"',{url:'https://gateway.invalid/PlayServer'});const x=extract([e]);assert.equal(x.output.stats.initResponses,1);assert.equal(x.output.stats.initCommands,0);assert.equal(x.output.stats.startupPacketsRecovered,1);assert.ok(!x.serialized.includes('SECRET'));
});
