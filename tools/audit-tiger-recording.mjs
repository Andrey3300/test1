// Read-only audit of sanitized data. No raw HAR intake, scene import or DB access.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL}from'node:url';
import {calculateTigerSettlement}from'../lib/tiger-rules21.js';
const own=(o,k)=>Object.hasOwn(o,k),equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b),near=(a,b)=>typeof a==='number'&&Number.isFinite(a)&&Math.abs(a-b)<1e-7;
export function auditTigerRecording(data){
 if(data?.version!=='fortune-tiger-cleaner-2'||data?.gameId!==126||!Array.isArray(data.entries))throw Error('Expected sanitized Tiger v2 recording');
 const summary={version:'tiger-rules-audit-1',schemaRevision:data.schemaRevision??null,spinRequests:0,spinResponses:0,linesCompared:0,lineMismatchResponses:0,totalCompared:0,totalMatches:0,totalOmitted:0,zeroTotalOmitted:0,nonzeroTotalOmitted:0,netCompared:0,netMatches:0,baseSettlements:0,respinSettlements:0,deferredResponses:0,uniformX10:0,unsupportedSettlements:0,undecodedResponses:[],features:[],mismatchSequences:[],unknownResponseTags:[],complete:false};
 const responses=[],requests=new Set();let active=null;const seen=new Set();
 for(const e of data.entries){
  if(!Number.isSafeInteger(e.sequence)||e.sequence<1||seen.has(e.sequence))throw Error('Invalid/duplicate local sequence');seen.add(e.sequence);
  if(e.kind!=='spin')continue;
  if(e.direction==='request'){
   summary.spinRequests++;requests.add(e.sequence);
   if(e.responseDiagnostic)summary.undecodedResponses.push({sequence:e.sequence,format:e.responseDiagnostic.format,httpStatus:e.responseDiagnostic.httpStatus});
  }else if(e.direction==='response')responses.push(e);
 }
 for(const e of responses){
  summary.spinResponses++;const f=e.data?.fields;
  if(!f)throw Error('This auditor requires reviewed binary fields');
  if(!requests.has(e.replyTo)||e.replyTo>=e.sequence)throw Error('Invalid local request pairing');
  const result=calculateTigerSettlement({grid:f[53],coin:f[52],level:f[51],from:f[3],to:f[4]});
  const predicted=result.wins.map(w=>({line:w.line,positions:w.positions,payout:w.payout,win:w.win}));
  const actual=(f[101]??[]).map(p=>({line:p.line,positions:p.positions,payout:f[58]?.[p.line],win:(f[102]??[]).find(w=>w.line===p.line)?.win})).sort((a,b)=>a.line-b.line);
  summary.linesCompared++;let mismatch=!equal(predicted,actual)||(f[102]??[]).length!==predicted.length||Object.keys(f[58]??{}).length!==predicted.length;
  if(mismatch)summary.lineMismatchResponses++;
  if(!result.supported)summary.unsupportedSettlements++;
  else if(result.pending)summary.deferredResponses++;
  else{if(result.from===1)summary.baseSettlements++;else summary.respinSettlements++;if(result.multiplier===10)summary.uniformX10++;}
  if(own(f,17)){summary.totalCompared++;if(result.supported&&near(f[17],result.credit))summary.totalMatches++;else mismatch=true;}
  else{summary.totalOmitted++;if(result.credit===0)summary.zeroTotalOmitted++;else summary.nonzeroTotalOmitted++;}
  if(own(f,18)&&result.supported){summary.netCompared++;if(near(f[18],result.net))summary.netMatches++;else mismatch=true;}
  if(mismatch)summary.mismatchSequences.push(e.sequence);
  if(f[3]===1&&f[4]===4){
   if(active)throw Error('Overlapping feature roots');
   active={trigger:e.sequence,terminal:null,symbol:f[106]??null,observedContinuations:0,reportedRespinCount:null,undecodedRequests:[],credit:null};
  }else if(f[3]===4){
   if(!active)throw Error('Feature continuation without trigger');active.observedContinuations++;
   if(f[4]===1){active.terminal=e.sequence;active.reportedRespinCount=f[56]?.[4]??null;active.credit=own(f,17)?f[17]:null;active.undecodedRequests=summary.undecodedResponses.filter(r=>r.sequence>active.trigger&&r.sequence<e.sequence).map(r=>r.sequence);summary.features.push(active);active=null;}
  }
 }
 if(active)summary.features.push(active);
 summary.unknownResponseTags=Object.keys(data.diagnostics?.binaryUnknownFields??{}).filter(k=>k.startsWith('response:'));
 summary.complete=summary.undecodedResponses.length===0&&summary.spinRequests===summary.spinResponses&&!active&&summary.mismatchSequences.length===0&&summary.unsupportedSettlements===0&&summary.nonzeroTotalOmitted===0;
 return summary;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 if(!process.argv[2])throw Error('Usage: node tools/audit-tiger-recording.mjs sanitized-v2.json [report.json]');
 const report=auditTigerRecording(JSON.parse(fs.readFileSync(process.argv[2],'utf8'))),text=JSON.stringify(report,null,2)+'\n';
 if(process.argv[3])fs.writeFileSync(process.argv[3],text);else process.stdout.write(text);
 if(report.mismatchSequences.length||report.unsupportedSettlements)process.exitCode=1;
}
