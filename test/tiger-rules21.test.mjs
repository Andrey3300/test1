import test from'node:test';
import assert from'node:assert/strict';
import fs from'node:fs';
import {execFileSync}from'node:child_process';
import {TIGER_PAYS,TIGER_LINES,tigerStake,evaluateTigerLines,evaluateTigerRespinFrame,calculateTigerSettlement}from'../lib/tiger-rules21.js';
import {auditTigerRecording}from'../tools/audit-tiger-recording.mjs';

test('Tiger payouts are extracted statically from unchanged native GConstants',()=>{
 const expected=fs.readFileSync('lib/tiger-rules21.json','utf8');
 const actual=execFileSync('python3',['-B','-c',`import importlib.util,json
s=importlib.util.spec_from_file_location('tiger','tools/extract-tiger-rules.py')
m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
print(json.dumps(m.extract_rules(),ensure_ascii=False,indent=2))`],{encoding:'utf8'});
 assert.equal(actual,expected);assert.deepEqual(TIGER_PAYS,{0:250,2:100,3:25,4:10,5:8,6:5,7:3});
});
test('Tiger canonical five line IDs and column-major indexing',()=>{
 assert.deepEqual(TIGER_LINES,{1:[1,4,7],2:[0,3,6],3:[2,5,8],4:[0,4,8],5:[2,4,6]});
 const r=evaluateTigerLines([5,3,4,5,7,4,5,2,6],.3,2);
 assert.deepEqual(r.wins,[{line:2,positions:[0,3,6],symbol:5,payout:8,winCents:480,win:4.8}]);
});
test('Tiger all512 three-symbol lines: wild substitution, all-wild and nonpaying scatter',()=>{
 for(let a=0;a<8;a++)for(let b=0;b<8;b++)for(let c=0;c<8;c++){
  const grid=[a,2,3,b,4,5,c,6,7],line=evaluateTigerLines(grid,.1,1).wins.find(w=>w.line===2);
  const nonwild=[a,b,c].filter(x=>x!==0),s=nonwild[0]??0;
  const expected=nonwild.every(x=>x===s)?TIGER_PAYS[s]??0:0;
  assert.equal(line?.payout??0,expected,`${a}/${b}/${c}`);
 }
});
test('Tiger every native denomination/level uses integer cents, no payout rescaling',()=>{
 for(const coin of[.03,.1,.3,.9])for(let level=1;level<=10;level++){
  const r=calculateTigerSettlement({grid:Array(9).fill(6),coin,level,from:1,to:1});
  assert.equal(r.creditCents,5*5*10*Math.round(coin*100)*level);assert.equal(r.debitCents,5*Math.round(coin*100)*level);
  assert.equal(r.net,(r.creditCents-r.debitCents)/100);
 }
});
test('Tiger full-screen paytable arithmetic: x10 once, not per-line amount mutation',()=>{
 const base=calculateTigerSettlement({grid:Array(9).fill(5),coin:.3,level:2,from:1,to:1});
 assert.equal(base.lineWin,24);assert.equal(base.multiplier,10);assert.equal(base.credit,240);assert.equal(base.net,237);assert.equal(base.wins[0].win,4.8);
 const terminal=calculateTigerSettlement({grid:Array(9).fill(6),coin:.3,level:2,from:4,to:1});
 assert.equal(terminal.lineWin,15);assert.equal(terminal.credit,150);assert.equal(terminal.debit,0);assert.equal(terminal.net,150);
 // Derived arithmetic upper bound, NOT a recovered provider cap or occurrence rate.
 const wild=calculateTigerSettlement({grid:Array(9).fill(0),coin:.3,level:2,from:1,to:1});assert.equal(wild.credit/wild.bet,2500);
});
test('Tiger trigger defers line wins; unobserved intermediate respin cannot be settled',()=>{
 const trigger=calculateTigerSettlement({grid:[6,2,5,6,2,7,6,6,6],coin:.3,level:2,from:1,to:4});
 assert.equal(trigger.lineWin,3);assert.equal(trigger.debit,3);assert.equal(trigger.credit,0);assert.equal(trigger.net,-3);assert.equal(trigger.pending,true);
 const middle=calculateTigerSettlement({grid:[6,2,5,6,2,7,6,6,6],coin:.3,level:2,from:4,to:4});
 assert.equal(middle.debit,0);assert.equal(middle.supported,false);assert.equal(middle.credit,null);assert.equal(middle.pending,true);
});
test('Tiger three horizontal wins get x10; partial respin terminals still refuse settlement',()=>{
 const mixed=calculateTigerSettlement({grid:[5,6,7,5,6,7,5,6,7],coin:.3,level:2,from:1,to:1});
 assert.equal(mixed.wins.length,3);assert.equal(mixed.supported,true);assert.equal(mixed.lineWin,9.6);assert.equal(mixed.credit,96);assert.equal(mixed.multiplier,10);
 const partial=calculateTigerSettlement({grid:[6,2,5,6,2,7,6,6,6],coin:.3,level:2,from:4,to:1});
 assert.equal(partial.supported,false);assert.equal(partial.net,null);
});
test('Tiger reference calculator rejects malformed grids, fractional minor units, levels and states',()=>{
 for(const coin of[NaN,Infinity,0,-1,.001,'0.3'])assert.throws(()=>tigerStake(coin,2));
 for(const level of[0,11,1.5,'2',NaN])assert.throws(()=>tigerStake(.3,level));
 for(const grid of[[],Array(9),Array(9).fill(-1),Array(9).fill(99),Array(9).fill('6')])assert.throws(()=>evaluateTigerLines(grid,.3,2));
 assert.throws(()=>calculateTigerSettlement({grid:Array(9).fill(6),coin:.3,level:2,from:2,to:1}));
});
const response=(sequence,from,to,fields={})=>({sequence,direction:'response',kind:'spin',replyTo:sequence-1,data:{fields:{3:from,4:to,51:2,52:.3,53:[5,3,4,5,7,4,5,2,6],58:{2:8},101:[{line:2,positions:[0,3,6]}],102:[{line:2,win:4.8}],17:4.8,18:1.8,...fields}}});
const request=sequence=>({sequence,direction:'request',kind:'spin',data:{cs:.3,ml:2}});
const capture=entries=>({version:'fortune-tiger-cleaner-2',gameId:126,schemaRevision:'native-api-1',entries});
test('Tiger audit recomputes lines/totals/net and flags tampering; absent total is not fabricated',()=>{
 const rows=[request(1),response(2,1,1)],r=auditTigerRecording(capture(rows));assert.equal(r.totalMatches,1);assert.equal(r.netMatches,1);assert.equal(r.lineMismatchResponses,0);assert.equal(r.complete,true);
 const bad=structuredClone(rows);bad[1].data.fields[102][0].win=999;const b=auditTigerRecording(capture(bad));assert.equal(b.lineMismatchResponses,1);assert.deepEqual(b.mismatchSequences,[2]);
 const missing=structuredClone(rows);delete missing[1].data.fields[17];const m=auditTigerRecording(capture(missing));assert.equal(m.totalCompared,0);assert.equal(m.totalOmitted,1);assert.equal(m.nonzeroTotalOmitted,1);
 assert.throws(()=>auditTigerRecording(capture([request(1),request(1)])));assert.throws(()=>auditTigerRecording({log:{entries:[]}}));
});
test('Tiger audit never fills undecoded steps even when feature count is consistent',()=>{
 const tr=response(2,1,4,{53:[6,2,5,6,2,7,6,6,6],58:{2:5},102:[{line:2,win:3}],18:-3,106:6,108:true});delete tr.data.fields[17];
 const terminal=response(6,4,1,{53:Array(9).fill(6),58:{1:5,2:5,3:5,4:5,5:5},101:Object.entries(TIGER_LINES).map(([n,p])=>({line:Number(n),positions:[...p]})),102:[1,2,3,4,5].map(line=>({line,win:3})),17:150,18:150,56:{4:3},106:6});
 const failed=n=>({...request(n),responseDiagnostic:{format:'binary126-decode-failed',httpStatus:200}});
 const r=auditTigerRecording(capture([request(1),tr,failed(3),failed(4),request(5),terminal]));
 assert.equal(r.spinResponses,2);assert.equal(r.deferredResponses,1);assert.equal(r.complete,false);assert.deepEqual(r.features[0].undecodedRequests,[3,4]);assert.equal(r.features[0].reportedRespinCount,3);assert.equal(r.features[0].observedContinuations,1);assert.equal(r.totalMatches,1);assert.deepEqual(r.mismatchSequences,[]);
});

test('Tiger independent capture mixed wild screen: four winning lines, two different payout symbols, x10',()=>{
 const r=calculateTigerSettlement({grid:[4,6,6,0,0,0,0,0,6],coin:.3,level:2,from:1,to:1});
 assert.deepEqual(r.wins.map(w=>w.line),[1,2,3,5]);assert.deepEqual(r.wins.map(w=>w.payout),[5,10,5,5]);
 assert.equal(r.uniform,false);assert.equal(r.multiplierEligible,true);assert.equal(r.lineWin,15);assert.equal(r.credit,150);assert.equal(r.net,147);
});
test('Tiger independent capture wildcard respin terminal pays x10 without requiring all nine literal symbols equal',()=>{
 const r=calculateTigerSettlement({grid:[7,7,0,7,7,7,7,7,7],coin:.3,level:2,from:4,to:1});
 assert.equal(r.uniform,false);assert.equal(r.supported,true);assert.equal(r.lineWin,9);assert.equal(r.credit,90);assert.equal(r.debit,0);assert.equal(r.net,90);
 const three=calculateTigerSettlement({grid:[6,6,6,2,6,2,6,6,6],coin:.3,level:2,from:1,to:1});
 assert.deepEqual(three.wins.map(w=>w.line),[1,4,5]);assert.equal(three.multiplier,1);assert.equal(three.credit,9);
});
test('Tiger gap-aware audit closes missing terminal at resumed base and does not merge the next root',()=>{
 const tr=n=>{const r=response(n,1,4,{18:-3,106:5});delete r.data.fields[17];return r;};
 const failed=n=>({...request(n),responseDiagnostic:{format:'binary126-decode-failed',httpStatus:200}});
 const r=auditTigerRecording(capture([request(1),tr(2),failed(3),request(4),response(5,1,1),request(6),tr(7)]));
 assert.equal(r.spinResponses,3);assert.equal(r.lineMismatchResponses,0);assert.equal(r.missingFeatureTerminals,1);assert.equal(r.complete,false);assert.equal(r.features.length,2);
 assert.equal(r.features[0].terminal,null);assert.equal(r.features[0].credit,null);assert.equal(r.features[0].status,'missing-terminal');assert.equal(r.features[0].resumedAt,5);assert.deepEqual(r.features[0].undecodedRequests,[3]);
 assert.equal(r.features[1].trigger,7);assert.equal(r.features[1].status,'open-at-end');assert.deepEqual(r.features[1].undecodedRequests,[]);
});
test('Tiger gap-aware audit reports orphan terminal and parent mismatch instead of inventing a link',()=>{
 const tr=response(2,1,4,{sid:'round-1',psid:'round-1',18:-3});delete tr.data.fields[17];
 const terminal=response(4,4,1,{sid:'round-3',psid:'round-2',53:Array(9).fill(6),58:{1:5,2:5,3:5,4:5,5:5},101:Object.entries(TIGER_LINES).map(([n,p])=>({line:Number(n),positions:[...p]})),102:[1,2,3,4,5].map(line=>({line,win:3})),17:150,18:150,56:{4:1},106:6});
 const r=auditTigerRecording(capture([request(1),tr,request(3),terminal]));
 assert.equal(r.complete,false);assert.equal(r.features.length,2);assert.equal(r.missingFeatureTerminals,1);assert.equal(r.orphanFeatureContinuations,1);assert.equal(r.features[0].terminal,null);assert.equal(r.features[1].trigger,null);assert.equal(r.features[1].terminal,4);assert.equal(r.features[1].status,'missing-trigger');assert.deepEqual(r.features[1].undecodedRequests,[]);
});
test('Tiger audit rejects reordered local sequences rather than infer features from shuffled history',()=>{
 assert.throws(()=>auditTigerRecording(capture([request(3),request(1)])),/sequence/);
});

test('Tiger audit accepts v3 partial packets but never settles null cells or calls missing lines mismatches',()=>{
 const rows=[request(1),response(2,4,4,{53:[6,6,null,6,6,6,6,6,6],18:0})];
 rows[1].decodeDiagnostic={format:'binary126-partial',issues:[{stage:'grid-validation',code:'negative-int32-cell',field:53}]};
 const c={...capture(rows),version:'fortune-tiger-cleaner-3',schemaRevision:'native-api-2'},r=auditTigerRecording(c);
 assert.equal(r.spinResponses,1);assert.equal(r.linesCompared,0);assert.equal(r.lineUnverifiableResponses,1);assert.equal(r.lineMismatchResponses,0);assert.equal(r.totalUnverifiable,1);assert.equal(r.totalCompared,0);assert.equal(r.unsupportedSettlements,1);assert.equal(r.complete,false);assert.deepEqual(r.partialResponses,[2]);assert.equal(r.orphanFeatureContinuations,1);
});

test('Tiger verified negative-int32 masked frames skip blocked lines without filling cells or paying intermediate wins',()=>{
 const grid=[5,5,5,5,5,null,null,5,5],r=evaluateTigerRespinFrame(grid,.3,2,5);
 assert.deepEqual(r.wins.map(w=>w.line),[1,4]);assert.equal(r.lineWin,9.6);assert.deepEqual(r.grid,grid);
 const step=calculateTigerSettlement({grid,coin:.3,level:2,from:4,to:4,masked:true,featureSymbol:5});
 assert.equal(step.supported,true);assert.equal(step.pending,true);assert.equal(step.debit,0);assert.equal(step.credit,0);assert.equal(step.net,0);
 assert.throws(()=>evaluateTigerLines(grid,.3,2));assert.throws(()=>calculateTigerSettlement({grid,coin:.3,level:2,from:1,to:1,masked:true,featureSymbol:5}));
});
test('Tiger recovered non-full respin terminals credit final lines once, with no x10 or extra stake',()=>{
 for(const [symbol,grid,lines]of [[3,[3,3,3,3,3,3,3,null,3],[2,3,4,5]],[2,[null,null,2,2,null,2,2,null,2],[3]]]){
  const r=calculateTigerSettlement({grid,coin:.3,level:2,from:4,to:1,masked:true,featureSymbol:symbol});
  assert.equal(r.supported,true);assert.equal(r.pending,false);assert.equal(r.multiplier,1);assert.equal(r.credit,60);assert.equal(r.net,60);assert.equal(r.debit,0);assert.deepEqual(r.wins.map(w=>w.line),lines);
 }
});
test('Tiger masked frames require explicit feature symbol and cannot silently accept foreign symbols or arbitrary negative values',()=>{
 const grid=[5,5,5,5,5,null,null,5,5];
 for(const symbol of[0,1,8,undefined,'5'])assert.throws(()=>evaluateTigerRespinFrame(grid,.3,2,symbol));
 for(const bad of[[6,...grid.slice(1)],[-1,...grid.slice(1)],[99,...grid.slice(1)],Array(9)])assert.throws(()=>evaluateTigerRespinFrame(bad,.3,2,5));
 assert.throws(()=>evaluateTigerRespinFrame(Array(9).fill(5),.3,2,5));
 assert.throws(()=>calculateTigerSettlement({grid,coin:.3,level:2,from:4,to:4,masked:'true',featureSymbol:5}));
});
test('Tiger audit recognizes only exact negative-int32 feature mask evidence, not any null/rejected grid',()=>{
 const grid=[3,3,3,3,3,3,3,null,3],e=response(2,4,1,{53:grid,58:{2:25,3:25,4:25,5:25},101:[2,3,4,5].map(line=>({line,positions:[...TIGER_LINES[line]]})),102:[2,3,4,5].map(line=>({line,win:15})),17:60,18:60,106:3});
 e.decodeDiagnostic={format:'binary126-partial',issues:[{stage:'grid-validation',code:'negative-int32-cell',field:53}]};
 const c={...capture([request(1),e]),version:'fortune-tiger-cleaner-3',schemaRevision:'native-api-2'};
 const r=auditTigerRecording(c);assert.equal(r.linesCompared,1);assert.equal(r.totalMatches,1);assert.equal(r.netMatches,1);assert.equal(r.unsupportedSettlements,0);assert.deepEqual(r.maskedGridResponses,[2]);assert.equal(r.complete,false);
 for(const change of['missing','symbol-range','extra','base','v2']){
  const bad=structuredClone(c),f=bad.entries[1];
  if(change==='missing')delete f.decodeDiagnostic;
  if(change==='symbol-range')f.decodeDiagnostic.issues[0].code='symbol-range';
  if(change==='extra')f.decodeDiagnostic.issues.push({stage:'reviewed-field',code:'truncated-bytes',field:101});
  if(change==='base')f.data.fields[3]=1;
  if(change==='v2')bad.version='fortune-tiger-cleaner-2';
  const a=auditTigerRecording(bad);assert.equal(a.linesCompared,0);assert.equal(a.totalUnverifiable,1);assert.equal(a.maskedGridResponses.length,0);
 }
});
