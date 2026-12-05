import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync('tools/cash-eruption-har-sanitizer/core.js','utf8');
const core=vm.runInNewContext(source+';CashEruptionHarSanitizer',{TextDecoder,Uint8Array,atob,URLSearchParams});
const fixture=JSON.parse(fs.readFileSync('games/21-cash-eruption/offline/mock-data.json'));
const req={gamePayload:{GameLogicRequest:{TransactionId:'PRIVATE-SESSION',ActionInput:{Action:'play'},PatternSliderInput:{BetPerPattern:'6',PatternsBet:'20'}}}};
const entry=(r=fixture.losses[0],q=req)=>({request:{url:'https://PRIVATE.example/SECRET',headers:[{name:'Cookie',value:'SECRET'}],postData:{text:JSON.stringify(q)}},response:{content:{mimeType:'application/json',text:JSON.stringify(r)}}});
const har=entries=>({log:{entries}});
test('JSON native base, init, paytable and all full bonus fixtures retain structural outcomes',()=>{
 const all=[fixture.init,fixture.paytable,...fixture.losses,...fixture.wins,...fixture.cash.flat(),...fixture.free.flat()];
 const result=core.extract(har(all.map(r=>entry(r))));
 assert.equal(result.diagnostic,false);assert.equal(result.output.stats.initReplies,1);assert.equal(result.output.stats.paytableReplies,1);
 assert.equal(result.output.stats.gameReplies,all.length-2);assert.equal(result.output.stats.repliesWithGrids,all.length-2);
 assert.ok(result.output.stats.cashBonusReplies>10);assert.ok(result.output.stats.freeSpinReplies>=6);
 assert.equal(result.output.stats.rejectedValues,0);assert.equal(result.output.stats.unknownFieldsRemoved,0);
 for(let i=2;i<all.length;i++){
  const original=all[i].RGSResponse.GameLogicResponse,clean=result.output.entries[i*2+1].data;
  for(const k of ['PopulationOutcome','PrizeOutcome','FreeSpinOutcome','KeyValuePairOutcome','LadderOutcome','TriggerOutcome','HighlightOutcome','PatternSliderInput'])assert.equal(JSON.stringify(clean[k]),JSON.stringify(original[k]),k);
 }
 assert.ok(!/PRIVATE|SECRET|LOCAL-TEMPLATE|10000\.00|TransactionId":"LOCAL/.test(result.serialized));
});
test('form request / base64 response and string wrappers',()=>{
 const e=entry();e.request.postData={text:new URLSearchParams({gamePayload:JSON.stringify(req.gamePayload)}).toString()};e.response.content.text=Buffer.from(e.response.content.text).toString('base64');e.response.content.encoding='base64';
 const r=core.extract(har([e]));assert.equal(r.output.stats.repliesWithGrids,1);assert.equal(r.output.stats.playRequests,1);
 const f=entry();f.request.postData={params:[{name:'gamePayload',value:JSON.stringify(req.gamePayload)}]};assert.equal(core.extract(har([f])).output.stats.playRequests,1);
});
test('secrets, unknown branches, metadata and arbitrary strings are not copied',()=>{
 const e=entry();const r=JSON.parse(e.response.content.text),g=r.RGSResponse.GameLogicResponse;
 Object.assign(g,{Balance:'SECRET',CustomSecret:{PopulationOutcome:[{'@name':'SECRET'}]},ExtraInfo:'SECRET'});g.PopulationOutcome.find(p=>p['@name']==='BaseGame.Reels').Entry[0].Cell[0]['#text']='SECRET';g.KeyValuePairOutcome[0]['@name']='SECRET';e.response.content.text=JSON.stringify(r);
 const result=core.extract(har([e]));assert.ok(!result.serialized.includes('SECRET'));assert.ok(result.output.stats.rejectedValues>=2);assert.ok(result.output.stats.privateFieldsRemoved>=3);
});
test('init only, requests only, invalid HTML, unrelated JSON, missing body are diagnostics',()=>{
 for(const entries of [[entry(fixture.init)], [{request:{postData:{text:JSON.stringify(req)}}}], [{response:{content:{text:'<html>SECRET</html>'}}}], [{response:{content:{text:'{"token":"SECRET"}'}}}], [{response:{content:{}}}]]){
  const r=core.extract(har(entries));assert.equal(r.diagnostic,true);assert.equal(r.output.stats.repliesWithGrids,0);assert.ok(!r.serialized.includes('SECRET'));
 }
});
test('WS frames available in HAR inspected without guessed HTTP pairing',()=>{
 const r=core.extract(har([{_webSocketMessages:[{type:'send',opcode:1,data:JSON.stringify(req)},{type:'receive',opcode:1,data:JSON.stringify(fixture.losses[0])}]}]));assert.equal(r.diagnostic,false);assert.equal(r.output.stats.webSocketFrames,2);assert.equal(r.output.entries[1].replyTo,undefined);
});
test('refs preserve equality not original ID, invalid input and body limits',()=>{
 const r=core.extract(har([entry(),entry()]));assert.equal(r.output.entries[0].data.TransactionId,'transaction-1');assert.equal(r.output.entries[2].data.TransactionId,'transaction-1');assert.throws(()=>core.extract(r.output));
 const e=entry();e.response.content.text='x'.repeat(4*1024*1024+1);const d=core.extract(har([e]));assert.equal(d.diagnostic,true);assert.equal(d.output.stats.oversizedBodies,1);
});
test('v2 retains all 15 cell coordinates and bounded native trigger/prize variants',()=>{
 const r=structuredClone(fixture.cash[0][1]);const g=r.RGSResponse.GameLogicResponse;
 g.SymbolListOutcome=[{'@name':'CashEruption.Reels.SymbolList',Symbol:Array.from({length:15},(_,i)=>({'@cellName':`L0C${Math.floor(i/3)}R${i%3}`,'@name':'s01','@transforms':'s02','@moveFrom':''}))}];
 g.TriggerOutcome=[{'@name':'CashEruption.TreasureTriggerMini',Trigger:{'@name':'2 MINI'}},{'@name':'CashEruption.TreasureTriggerBet',Trigger:{'@name':'2 MINI BET 6'}},{'@name':'CashEruptionRemaining',Trigger:{'@name':'8Spin3Bet6'}}];
 g.PrizeOutcome=[{'@name':'CashEruption.TreasurePrize',Prize:{'@name':'2 MINI','@payName':'2 MINI BET 6','@totalPay':'1200'}}];
 const out=core.extract(har([entry(r)]));assert.equal(out.output.version,'cash-eruption-cleaner-3');assert.equal(out.output.stats.rejectedValues,0);
 const z=out.output.entries[1].data;
 for(const k of ['SymbolListOutcome','TriggerOutcome','PrizeOutcome'])assert.equal(JSON.stringify(z[k]),JSON.stringify(g[k]));
});
test('new variant handling stays bounded and diagnostics expose only allowlisted field names',()=>{
 const r=structuredClone(fixture.cash[0][1]);const g=r.RGSResponse.GameLogicResponse;
 g.SymbolListOutcome=[{'@name':'CashEruption.Reels.SymbolList',Symbol:[{'@cellName':'L0C5R0','@name':'SECRET@example.test','@transforms':'SECRET'}]}];
 g.TriggerOutcome=[{'@name':'CashEruptionRemaining',Trigger:{'@name':'8Spin4Bet6'}}];g.PrizeOutcome=[{'@name':'CashEruption.TreasurePrize',Prize:{'@name':'16 MINI','@payName':'2 MINI BET 123456'}}];g.UnknownSecretName='SECRET';
 const out=core.extract(har([entry(r)]));assert.ok(out.output.stats.rejectedValues>=6);assert.equal(out.output.diagnostics.rejectedKnownFields['@cellName'],1);assert.ok(!out.serialized.includes('SECRET'));assert.ok(!out.serialized.includes('UnknownSecretName'));assert.ok(!out.serialized.includes('L0C5R0'));
});
test('v3 preserves dynamic NextSchema through Entry/Cell wrappers and all declared symbols',()=>{
 const r=structuredClone(fixture.losses[0]);const g=r.RGSResponse.GameLogicResponse;
 const pop=(name,text)=>({'@name':name,'@stage':'BaseGame',Entry:{'@name':'r3','@stripIndex':'0',Cell:{'@name':'L0C37R0','@stripIndex':'0','@usid':'0','#text':text}}});
 const schema='abcd00112233445566778899abcd00';assert.equal(schema.length,30);
 g.PopulationOutcome=[pop('BaseGame.NextSchema',schema),pop('FreeSpin.NextSchema','da'),pop('CashEruptionLoop.PositionsNew','600,120'),pop('CashEruptionLoop.PositionsNew1','100,20')];
 const declared=fixture.paytable.RGSResponse.PaytableResponse.PrizeInfo[0].Prize.flatMap(p=>p.Symbol.map(z=>z['@id']));
 for(const symbol of new Set(declared))g.PopulationOutcome.push(pop('BaseGame.Reels',symbol));
 g.PrizeOutcome=[{'@name':'CashEruption.AwardedCells',Prize:{'@name':'Scatter','@payName':'1 v01'}}];
 const out=core.extract(har([entry(r)]));assert.equal(out.output.stats.rejectedValues,0);assert.equal(JSON.stringify(out.output.entries[1].data.PopulationOutcome),JSON.stringify(g.PopulationOutcome));assert.equal(out.output.entries[1].data.PrizeOutcome[0].Prize['@payName'],'1 v01');
});
test('v3 dynamic grammars do not permit raw strings or out-of-context encoded values',()=>{
 const r=structuredClone(fixture.losses[0]);const g=r.RGSResponse.GameLogicResponse;
 const texts=[['BaseGame.NextSchema','abcd00112233445566778899abcd00'],['BaseGame.NextSchema','SECRET@example.test'],['CashEruptionLoop.PositionsNew','120,SECRET'],['BaseGame.Reels','600,120'],['CashEruptionLoop.PositionsNew','1,'.repeat(15)+'1']];
 g.PopulationOutcome=texts.map(([name,text])=>({'@name':name,Entry:{'@name':'r3',Cell:{'@name':'L0C37R0','#text':text,UnexpectedPrivateKey:'SECRET'}}}));
 const out=core.extract(har([entry(r)]));assert.equal(out.output.stats.rejectedValues,4);assert.equal(out.output.diagnostics.unknownFieldParents.Cell,5);assert.ok(!out.serialized.includes('SECRET'));assert.ok(!out.serialized.includes('UnexpectedPrivateKey'));
});
test('native Cash bonus sends empty picker selection; omitted input wrapper does not drop outcomes',()=>{
 const native=fs.readFileSync('games/21-cash-eruption/studios/belgrade/games/CashEruption/general-pfCommunicator-standard-1.6.79/pf-communicator-api3/pfCommunicatorApi3.js','utf8');
 const controller=fs.readFileSync('games/21-cash-eruption/studios/belgrade/games/CashEruption/games-cashEruption-standard-1.0.35/game-controller/gameController.js','utf8');
 const start=native.indexOf('pfCommunicatorApi.PickerInput = function(names)');const end=native.indexOf('\npfCommunicatorApi.PickerInput.__name__',start);assert.ok(start>=0&&end>start);
 const picker=vm.runInNewContext('const pfCommunicatorApi={};'+native.slice(start,end)+';new pfCommunicatorApi.PickerInput([])');assert.equal(JSON.stringify(picker),'{"Pick":[]}');
 assert.match(controller,/publishPickerSelect = function\(\) \{\s*this\.slotModelPort\.getStages\(\)\.getPickerBonusStage\(\)\.getPickerBonusSelectedArray\(\)\.publish\(\[\]\);/);
 const q=structuredClone(req);q.gamePayload.GameLogicRequest.PickerInput=JSON.parse(JSON.stringify(picker));
 const withPicker=core.extract(har([entry(fixture.cash[0][1],q)]));const without=core.extract(har([entry(fixture.cash[0][1])]));
 assert.equal(withPicker.output.stats.unknownFieldsRemoved,1);assert.equal(withPicker.output.diagnostics.unknownFieldParents.PickerInput,1);assert.equal(withPicker.output.stats.rejectedValues,0);
 assert.equal(JSON.stringify(withPicker.output.entries[1].data),JSON.stringify(without.output.entries[1].data));
 // Demonstrates the local client/cleaner behavior; it does not recover or prove
 // the exact stripped values of the uploaded request payloads.
});
