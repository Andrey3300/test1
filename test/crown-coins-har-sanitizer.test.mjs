import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const folder='tools/crown-coins-har-sanitizer/',src=fs.readFileSync(folder+'core.js','utf8'),c={TextDecoder,Uint8Array,atob};vm.runInNewContext(src+';globalThis.cleaner=CrownCoinsHarSanitizer;',c);const extract=h=>JSON.parse(JSON.stringify(c.cleaner.extract(h)));
const fctx={window:{}};vm.runInNewContext(fs.readFileSync('games/19-crown-coins/games-wgl/endorphina2/CrownCoins/offline/coins-fixtures.js','utf8'),fctx);const F=JSON.parse(JSON.stringify(fctx.window.COINS_FIXTURES));
const packet=(method,payload,requestId='secret-request-id')=>({'@type':'MethodInvocation',method,payload,requestId,traceId:'SECRET_TRACE'});
const frame=(type,p)=>({type,opcode:1,data:JSON.stringify(p)});
const ws=frames=>({log:{entries:[{request:{url:'https://SECRET_HOST/?token=SECRET_TOKEN',headers:[{name:'Cookie',value:'SECRET_COOKIE'}]},_webSocketMessages:frames}]}});
const pair=(method,req,res,id)=>[frame('send',packet(method,req,id)),frame('receive',packet(method,res,id))];
const bet={'@type':'logic.api.gamelogic.slot.Slot_Betting_Parameters',denom:'0.01',bet_per_line:1,num_of_lines:5,extra_bet:0,bonusId:null,buyInId:null};
const native={'@type':'GameResponse',data:F.bonus,balance:{balance:'SECRET_BALANCE'},jackpot:null};
test('Crown Coins native WS pilot keeps paytable, help, paid grid, states and bonus steps',()=>{
 const frames=[...pair('GET_PAYTABLE_INFO',null,F.paytable,'a'),...pair('GET_DYNAMIC_HELP_INFO',bet,F.help,'b'),...pair('GET_LAST_GAME',null,F.initial,'c'),...pair('START_GAME',bet,native,'d'),...pair('START_FEATURE',['logic.api.gamelogic.FeatureID','RABBITS_WIN'],F.bonusStart,'e'),...F.bonusSteps.flatMap((s,i)=>pair('STEP_FEATURE',{'@type':'logic.api.gamelogic.rabbits.Rabbits_Action'}, {'@type':'logic.api.gamelogic.FeatureStateWrapper',state:s,historyItem:F.bonus},'s'+i)),...pair('END_GAME',null,{'@type':'GameResponse',data:{...F.bonus,status:'FINISHED'}},'end')];
 const r=extract(ws(frames));assert.equal(r.diagnostic,false);assert.equal(r.output.stats.repliesWithGrids,1);assert.equal(r.output.stats.unansweredRequests,0);assert.equal(r.output.stats.unmatchedResponses,0);assert.equal(r.output.stats.rejectedValues,0);assert.equal(r.output.stats.unknownFieldsRemoved,0);assert.deepEqual(r.output.entries[1].data,F.paytable);assert.deepEqual(r.output.entries[3].data,F.help);assert.deepEqual(r.output.entries[8].data,['logic.api.gamelogic.FeatureID','RABBITS_WIN']);
 const game=r.output.entries[7].data.data;assert.deepEqual(game.features,F.bonus.features);assert.equal(game.round,undefined);for(const s of ['SECRET_HOST','SECRET_TOKEN','SECRET_COOKIE','SECRET_BALANCE','SECRET_TRACE','secret-request-id'])assert.ok(!r.serialized.includes(s),s);
});
test('all local scenes keep their feature content, including second Treasury and gamble',()=>{
 for(const value of [F.initial,...F.losses,...F.wins,F.charge,F.bonus,F.bonusStart,...F.bonusSteps,F.bonus2,F.bonus2Start,...F.bonus2Steps,F.gambleStart,F.gambleStep]){
 const r=extract(ws(pair('STEP_FEATURE',null,value,'x')));assert.equal(r.output.stats.rejectedValues,0);assert.equal(r.output.stats.unknownFieldsRemoved,0);const expected=structuredClone(value);delete expected.round;assert.deepEqual(r.output.entries[1].data,expected);
 }
});
test('private and unknown fields/values are never copied even in diagnostic labels',()=>{
 const v={...F.wins[0],player:{id:17},session:'CANARY_SESSION',traceId:'CANARY_TRACE',surpriseUnknownName:'CANARY_UNKNOWN',features:[{...F.wins[0].features[0],status:'CANARY_STATUS','@type':'CANARY_TYPE',current_win:'CANARY_WIN'}]};
 const r=extract(ws(pair('START_GAME',{...bet,token:'CANARY_TOKEN'},v)));assert.ok(r.output.stats.rejectedValues>=3);assert.ok(r.output.stats.unknownFieldsRemoved>=1);assert.ok(!r.serialized.includes('CANARY'));assert.ok(!r.serialized.includes('surpriseUnknownName'));
});
test('empty/static HAR and init only are diagnostic, not a successful spin capture',()=>{
 assert.equal(extract({log:{entries:[]}}).diagnostic,true);assert.equal(extract(ws(pair('GET_LAST_GAME',null,F.initial))).diagnostic,true);assert.equal(extract(ws([frame('receive',packet('START_GAME',F.wins[0]))])).diagnostic,true);
});
test('pairing is scoped per WS connection, uses method/id, not guessed order',()=>{
 const a=ws([frame('send',packet('START_GAME',bet,'same'))]),b=ws([frame('receive',packet('START_GAME',F.wins[0],'same'))]);a.log.entries.push(b.log.entries[0]);const r=extract(a);assert.equal(r.diagnostic,true);assert.equal(r.output.stats.unmatchedResponses,1);assert.equal(r.output.stats.unansweredRequests,1);
 const m=extract(ws([frame('send',packet('START_GAME',bet,'same')),frame('receive',packet('END_GAME',F.wins[0],'same'))]));assert.equal(m.output.entries[1].replyTo,undefined);
});
test('HTTP JSON/base64/wrapped JSON works without URLs or headers',()=>{
 const req=packet('START_GAME',bet,'h'),rep=packet('START_GAME',native,'h');const har={log:{entries:[{request:{postData:{text:JSON.stringify({data:JSON.stringify(req)})}},response:{content:{text:Buffer.from(JSON.stringify(rep)).toString('base64'),encoding:'base64',mimeType:'application/json'}}}]}};
 const r=extract(har);assert.equal(r.diagnostic,false);assert.equal(r.output.entries[1].replyTo,1);assert.equal(r.output.stats.unansweredRequests,0);
});
test('malformed, oversized, unsupported binary and unavailable content give safe counters',()=>{
 const h=ws([{type:'receive',opcode:2,data:'CANARY_BINARY'},{type:'receive',opcode:1,data:'{"CANARY_BROKEN"'}]);h.log.entries.push({response:{content:{text:'CANARY_BAD',encoding:'gzip'}}},{response:{content:{}}},{response:{content:{text:'x'.repeat(4*1024*1024+1)}}});const r=extract(h);assert.equal(r.output.stats.malformedBodies,1);assert.equal(r.output.stats.oversizedBodies,1);assert.equal(r.output.stats.unsupportedEncodings,1);assert.ok(!r.serialized.includes('CANARY'));
});
test('numeric bounds/string injection and depth limits fail closed',()=>{
 const r=extract(ws(pair('START_GAME',{...bet,bet_per_line:1e20,denom:'https://CANARY'},F.wins[0])));assert.equal(r.output.stats.rejectedValues,2);assert.ok(!r.serialized.includes('CANARY'));
 let v=F.wins[0];for(let i=0;i<40;i++)v={data:v};assert.throws(()=>extract(ws(pair('START_GAME',bet,v))));assert.throws(()=>extract({log:{entries:new Array(200001)}}));
});
test('risk player_choice is kept as numeric action, arbitrary names/START_FEATURE strings rejected',()=>{
 const r=extract(ws([...pair('STEP_FEATURE',{'@type':'logic.api.gamelogic.gamble.BTD_Gamble_Action',player_choice:2,bet:50},F.gambleStep,'g'),...pair('START_FEATURE',['logic.api.gamelogic.FeatureID','CANARY'],null,'b')]));assert.equal(r.output.entries[0].data.player_choice,2);assert.equal(r.output.entries[2].data,null);assert.ok(!r.serialized.includes('CANARY'));
});
test('UI is standalone, CSP blocks network, core byte matches source, uses safe text preview',()=>{
 const html=fs.readFileSync(folder+'index.html','utf8');assert.ok(html.includes(src.trim()));assert.ok(html.includes("connect-src 'none'"));assert.ok(html.includes("$('summary').textContent='';"));assert.ok(!html.includes('s.playRequests'));assert.ok(!html.includes('Cash Eruption'));assert.ok(!/<script[^>]+src=/i.test(html));assert.ok(!/fetch\(|XMLHttpRequest|localStorage|innerHTML|eval\(/.test(html));assert.ok(html.includes('textContent=result.serialized.slice(0,240000)'));
});
test('native frontend number requestId and string responseId pair without cross-connection guessing',()=>{
 const r=extract(ws([frame('send',packet('START_GAME',bet,17)),frame('receive',packet('START_GAME',native,'17'))]));assert.equal(r.diagnostic,false);assert.equal(r.output.stats.unmatchedResponses,0);assert.equal(r.output.stats.unansweredRequests,0);assert.equal(r.output.entries[0].requestRef,r.output.entries[1].requestRef);assert.equal(r.output.entries[1].replyTo,1);
 const leading=extract(ws([frame('send',packet('START_GAME',bet,17)),frame('receive',packet('START_GAME',native,'017'))]));assert.equal(leading.diagnostic,true);
});
test('unknown-value diagnostics disclose types, not unknown names or values; WS parse issues separate from HTTP',()=>{
 const h=ws(pair('START_GAME',bet,{...native,CANARY_UNKNOWN:null,data:{...F.bonus,betting_param:{...bet,CANARY_FIELD:null}}},1));h.log.entries.push({response:{content:{text:'{"CANARY_INVALID"'}}});const r=extract(h);assert.equal(r.output.diagnostics.unknownFieldValueTypes.root.null,1);assert.equal(r.output.diagnostics.unknownFieldValueTypes.betting_param.null,1);assert.equal(r.output.diagnostics.bodyIssues.http.malformedBodies,1);assert.deepEqual(r.output.diagnostics.bodyIssues.websocket,{});assert.ok(!r.serialized.includes('CANARY'));
});
test('requestId canonicalization follows reviewed native queue string key',()=>{
 const native=fs.readFileSync('games/19-crown-coins/games-wgl/endorphina2/CrownCoins/wgl-frontend/main.bundle.js','utf8');assert.ok(native.includes('registerMethodInvocation(t,i){this.Wq.set(t.toString(),i)}'));assert.ok(native.includes('getMethodInvocation(t){return this.Wq.get(t.toString())}'));
});
