import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const dir='tools/walking-dead-2-har-sanitizer/',core=fs.readFileSync(dir+'core.js','utf8'),html=fs.readFileSync(dir+'index.html','utf8'),recorder=fs.readFileSync(dir+'recorder.js','utf8'),fixture=JSON.parse(fs.readFileSync('games/13-walking-dead-2/offline/walking-examples.json'));
function api(){const ctx={TextDecoder,Uint8Array,atob,URLSearchParams};vm.createContext(ctx);vm.runInContext(core+';this.api=WalkingHarSanitizer;',ctx);return ctx.api;}
const wire=(data,id='CORRELATION_SECRET')=>'3:::'+JSON.stringify({data,correlationId:id,t:1234567890});
const request=(id=40021)=>({_type:'com.pt.casino.platform.game.GameCommand',gameData:{ID:id,parameters:null},betCost:500,windowId:'WINDOW_SECRET'});
function har(frames){return {log:{entries:[{request:{url:'wss://PRIVATE_HOST/socket.io/1/websocket/TOKEN_SECRET',headers:[{name:'Authorization',value:'AUTH_SECRET'}],cookies:[{name:'session',value:'COOKIE_SECRET'}]},response:{status:101},_webSocketMessages:frames}]}};}
const frame=(data,type='receive',id)=>({type,time:1,data:wire(data,id)});
const plain=x=>JSON.parse(JSON.stringify(x));
function updates(x,out=[]){if(!x||typeof x!=='object')return out;if(Array.isArray(x.symbolUpdates))out.push(x.symbolUpdates);for(const v of Object.values(x))if(v&&typeof v==='object')updates(v,out);return out;}
function slots(x,out=[]){if(!x||typeof x!=='object')return out;if(x.slotsData)out.push(x.slotsData);for(const v of Object.values(x))if(v&&typeof v==='object')slots(v,out);return out;}
function payouts(x,out=[]){if(!x||typeof x!=='object')return out;if(x.payoutData)out.push(x.payoutData);for(const v of Object.values(x))if(v&&typeof v==='object')payouts(v,out);return out;}
test('Walking standalone page/recorder embed the reviewed core exactly; no network/storage/eval in cleaner',()=>{
 assert.equal(html.match(/<script id="sanitizer-core">\n([\s\S]*?)\n<\/script>/)[1],core);
 assert.equal(html.match(/<script id="recorder-source" type="text\/plain">\n([\s\S]*?)\n<\/script>/)[1],recorder);
 assert.equal(recorder,fs.readFileSync(dir+'recorder-template.js','utf8').replace('/* EMBED_CORE */',core));
 for(const s of [html,core,recorder])for(const re of [/\bfetch\s*\(/,/new XMLHttpRequest/,/new WebSocket/,/\b(?:localStorage|sessionStorage)\b/,/\.innerHTML\s*=/,/\beval\s*\(/,/new Function/])assert.doesNotMatch(s,re);
 assert.match(html,/connect-src 'none'/);assert.doesNotMatch(html,/<(?:img|script|link|iframe)[^>]+(?:src|href)=/i);
});
test('Walking keeps all68 native reply grids/transforms/payouts and complete feature steps',()=>{
 const samples=[...fixture.losses,...fixture.wins,...fixture.bonuses.flatMap(b=>b.steps)];assert.equal(samples.length,68);
 const frames=[frame(fixture.init),frame(fixture.state),frame(fixture.config)];samples.forEach((s,i)=>{frames.push(frame(request(i<10?40021:48775),'send','req-'+i),frame(s,'receive','req-'+i));});
 const x=api().extract(har(frames)),out=plain(x.output);assert.equal(out.entries.length,139);assert.equal(out.stats.repliesWithGrids,68);assert.equal(out.stats.unansweredGameRequests,0);assert.equal(out.stats.unmatchedGameResponses,0);
 const replies=out.entries.filter(e=>e.data.gameData?._type==='ryota:GameResponse');assert.equal(replies.length,68);
 replies.forEach((e,i)=>{assert.deepEqual(slots(e.data),slots(samples[i]));assert.deepEqual(updates(e.data),updates(samples[i]));assert.deepEqual(payouts(e.data),payouts(samples[i]));assert.equal(e.data.winAmount,samples[i].winAmount);assert.equal(e.data.gameData.totalWinAmount,samples[i].gameData.totalWinAmount);assert.equal(e.data.gameRoundClosed,samples[i].gameRoundClosed);});
 const rounds=new Set(replies.flatMap(e=>e.data.gameData.playStack.map(s=>s.round)));for(const name of ['HighMultiplier','MovingWilds','StikyWilds','SuperStack','CoinsWave0'])assert.ok(rounds.has(name),name);
});
test('Walking removes credentials/balance/URLs/time, hostile keys and unknown numeric IDs recursively',()=>{
 const response=structuredClone(fixture.wins[0]);Object.assign(response,{balance:9876543210,personalBalance:{amount:9876543210},token:'BODY_SECRET',unknownPlayerObject:{stake:9876543210},strangeNumber:9876543210});Object.assign(response.gameData,{correlationId:'NESTED_SECRET',currentSharedState:{'alice@example.invalid':9876543210,constructor:'PROTO_SECRET',__proto__:{pollution:'SECRET'}}});response.gameData.playStack[0].lastPlayInModeData.slotsData.actions.push({ref:'http://EXFIL_SECRET',symbolUpdates:[{symbol:'TOKEN_SECRET',reelIndex:0,positionOnReel:0,sessionId:9876543210}]});
 const x=api().extract(har([frame(request(),'send'),frame(response)]));for(const value of ['SECRET','PRIVATE_HOST','9876543210','1234567890','example.invalid','Authorization','COOKIE','correlationId','windowId','personalBalance','alice@'])assert.ok(!x.serialized.includes(value),value);assert.ok(x.output.stats.unknownFieldsRemoved>0);assert.ok(x.output.stats.rejectedValues>0);assert.equal(x.output.entries[1].replyTo,1);
});
test('Walking config UUID references are pseudonymized consistently; startup is retained without auth',()=>{
 const x=api().extract(har([frame(fixture.init),frame(fixture.state),frame(fixture.config),frame(fixture.losses[0])]));const text=x.serialized;
 assert.equal(x.output.stats.initMessages,3);assert.ok(!text.includes('offline-session'));assert.ok(!/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(text));
 const c=x.output.entries[2].data.data[0].content.game.costConfiguration[0],r=x.output.entries[3].data.gameData;assert.equal(c.uuid,r.stakeCostUuid);assert.equal(c.parameters.startingMode,r.stakeCostParameters.startingMode);assert.equal(x.output.entries[0].data.currency,'USD');
});
test('Walking HTTP JSON, Socket.IO polling batches and base64 bodies are supported without endpoint allowlist',()=>{
 const r=wire(request()),s=wire(fixture.losses[0]),body='\ufffd'+s.length+'\ufffd'+s+'\ufffd4\ufffd2:::';
 const x=api().extract({log:{entries:[{request:{url:'https://PRIVATE_ENDPOINT/poll?session=SECRET',postData:{text:r}},response:{content:{text:Buffer.from(body).toString('base64'),encoding:'base64'}}}]}});
 assert.equal(x.output.stats.repliesWithGrids,1);assert.equal(x.output.stats.spinRequests,1);assert.equal(x.output.entries[1].replyTo,1);assert.ok(!x.serialized.includes('SECRET'));
 const direct=api().extract({log:{entries:[{request:{postData:{text:JSON.stringify({data:request(),correlationId:'SECRET'})}},response:{content:{text:JSON.stringify({data:fixture.losses[0],correlationId:'SECRET'})}}}]}});assert.equal(direct.output.stats.repliesWithGrids,1);
});
test('Walking zero-frame HAR diagnoses missing WS payload, never invents spins or blames late start',()=>{
 const x=api().extract({log:{entries:[{request:{url:'https://SECRET/socket.io/1/TOKEN'},response:{status:101,content:{text:'SECRET:40:40:websocket,xhr-polling'}}}]}});assert.equal(x.output.entries.length,0);assert.equal(x.output.stats.repliesWithGrids,0);assert.match(x.output.warnings.join(' '),/HAR часто не содержит WebSocket/);assert.match(x.output.warnings.join(' '),/не доказывает поздний старт/);assert.ok(!x.serialized.includes('SECRET'));
});
test('Walking duplicates, correlation reuse, timestamp merge and per-socket namespaces preserve every response',()=>{
 const h=har([frame(request(),'send'),frame(fixture.losses[0]),frame(request(),'send'),frame(fixture.losses[0])]);h.log.entries[0]._webSocketMessages.forEach((f,i)=>f.time=i+1);
 const other=structuredClone(h.log.entries[0]);other._webSocketMessages=other._webSocketMessages.slice(0,2);other._webSocketMessages.forEach(f=>f.time+=.5);h.log.entries.push(other);const x=api().extract(h).output;assert.equal(x.ordering,'timestamp-merged');assert.equal(x.entries.length,6);assert.equal(x.stats.unansweredGameRequests,0);assert.deepEqual(plain(x.entries.filter(e=>e.direction==='response').map(e=>e.replyTo)),[1,2,5]);assert.equal(x.entries[0].sequence,1);assert.ok(!JSON.stringify(x).includes('CORRELATION'));
});
test('Walking missing reply, unsupported fields/types and malformed packets warn without value pass-through',()=>{
 const x=api().extract(har([frame(request(),'send'),'3:::BAD_SECRET','\ufffd999\ufffdSECRET',wire({data:'SECRET',_type:'UNSUPPORTED_SECRET'})].map(f=>typeof f==='string'?{type:'receive',data:f}:f)));
 assert.equal(x.output.stats.unansweredGameRequests,1);assert.equal(x.output.stats.malformedMessages,2);assert.equal(x.output.stats.ignoredMessages,1);assert.ok(!x.serialized.includes('SECRET'));assert.ok(x.output.warnings.length>0);
 assert.throws(()=>api().extract({notHar:'SECRET'}),/не HAR/);const c=api().create();assert.throws(()=>c.message('x'.repeat(4*1024*1024+1),'receive'),/Лимит/);
});
test('Walking does not truncate full JSON to the240k preview limit',()=>{
 const x=api().extract(har(Array.from({length:120},(_,i)=>frame(fixture.bonuses[i%5].steps[0]))));assert.ok(x.serialized.length>240000);assert.equal(x.output.entries.length,120);assert.equal(JSON.parse(x.serialized).stats.repliesWithGrids,120);
});
function recorderBox(){
 const logs=[],files=[],native=[];class Socket extends EventTarget{send(...args){native.push({self:this,args});return 42;}reply(s){this.dispatchEvent(new MessageEvent('message',{data:s}));}}
 const original=Socket.prototype.send;const ctx={console:{info:s=>logs.push(s),warn:s=>logs.push(s)},WebSocket:Socket,TextDecoder,Uint8Array,atob,Blob,URLSearchParams,URL:{createObjectURL:b=>{files.push(b);return 'blob:local';},revokeObjectURL(){}},setTimeout:fn=>fn(),document:{body:{append(){}},createElement:()=>({click(){},remove(){}})}};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(recorder,ctx);return {ctx,Socket,original,files,native,logs};
}
test('Walking live recorder observes an already-open socket, forwards sends exactly once, exports only safe JSON and stops cleanly',async()=>{
 const r=recorderBox(),socket=new r.Socket();const payload=wire(request());assert.equal(socket.send(payload,'secondArg'),42);socket.reply(wire(fixture.wins[0]));assert.equal(r.native.length,1);assert.equal(r.native[0].self,socket);assert.deepEqual(r.native[0].args,[payload,'secondArg']);
 assert.equal(r.ctx.__walkingRecorder.status().repliesWithGrids,1);r.ctx.__walkingRecorder.download();const out=JSON.parse(await r.files[0].text());assert.equal(out.source,'live-local');assert.equal(out.stats.unansweredGameRequests,0);assert.ok(!JSON.stringify(out).includes('SECRET'));assert.equal(out.entries[1].replyTo,1);
 vm.runInContext(recorder,r.ctx);assert.equal(socket.send(wire(request(48775))),42);socket.reply(wire(fixture.losses[0]));assert.equal(r.ctx.__walkingRecorder.status().messages,4);
 r.ctx.__walkingRecorder.stop();assert.equal(r.Socket.prototype.send,r.original);assert.equal(r.ctx.__walkingRecorder.active,false);socket.send(payload);socket.reply(wire(fixture.losses[0]));assert.equal(r.ctx.__walkingRecorder.status().messages,4);assert.ok(!r.logs.join(' ').includes('SECRET'));
});
test('Walking recorder handles reconnect, ignores pre-install replies and never claims recovered startup',()=>{
 const r=recorderBox(),a=new r.Socket(),b=new r.Socket();a.reply(wire(fixture.init));a.send(wire(request()));a.reply(wire(fixture.losses[0]));b.send(wire(request()));b.reply(wire(fixture.losses[0]));assert.equal(r.ctx.__walkingRecorder.status().initMessages,0);assert.equal(r.ctx.__walkingRecorder.status().repliesWithGrids,2);assert.equal(r.ctx.__walkingRecorder.status().unansweredGameRequests,0);r.ctx.__walkingRecorder.stop();
});

test('Walking Socket.IO form/JSON-string wrappers retain payload, not surrounding auth parameters',()=>{
 const a=api(),collector=a.create(),r=wire(request()),s=wire(fixture.losses[0]);
 collector.message(new URLSearchParams({d:JSON.stringify(r),token:'FORM_SECRET'}).toString(),'send','test');
 collector.message(JSON.stringify(s),'receive','test');const out=collector.result();assert.equal(out.output.stats.repliesWithGrids,1);assert.equal(out.output.stats.unansweredGameRequests,0);assert.ok(!out.serialized.includes('SECRET'));
});

test('Walking accepts bare typed HTTP replies and HAR d-params; unavailable body counted once',()=>{
 const out=api().extract({log:{entries:[{request:{postData:{params:[{name:'d',value:wire(request())},{name:'token',value:'PARAM_SECRET'}]}},response:{content:{text:JSON.stringify(fixture.losses[0])}}},{response:{content:{encoding:'base64',text:'INVALID!'}}}]}});
 assert.equal(out.output.stats.repliesWithGrids,1);assert.equal(out.output.stats.spinRequests,1);assert.equal(out.output.stats.unavailableBodies,1);assert.ok(!out.serialized.includes('SECRET'));
});
