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
