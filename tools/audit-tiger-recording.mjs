// Read-only audit of sanitized data. No raw HAR intake, scene import or DB access.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL}from'node:url';
import {calculateTigerSettlement}from'../lib/tiger-rules21.js';
const own=(o,k)=>Object.hasOwn(o,k),equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b),near=(a,b)=>typeof a==='number'&&Number.isFinite(a)&&Math.abs(a-b)<1e-7;
export function auditTigerRecording(data){
 if(!['fortune-tiger-cleaner-2','fortune-tiger-cleaner-3'].includes(data?.version)||data?.gameId!==126||!Array.isArray(data.entries))throw Error('Expected sanitized Tiger v2/v3 recording');
 const summary={version:'tiger-rules-audit-3',schemaRevision:data.schemaRevision??null,spinRequests:0,spinResponses:0,linesCompared:0,lineMismatchResponses:0,lineUnverifiableResponses:0,partialResponses:[],maskedGridResponses:[],transportComplete:false,calculationComplete:false,totalUnverifiable:0,unverifiedTotalOmitted:0,totalCompared:0,totalMatches:0,totalOmitted:0,zeroTotalOmitted:0,nonzeroTotalOmitted:0,netCompared:0,netMatches:0,baseSettlements:0,respinSettlements:0,deferredResponses:0,x10Settlements:0,uniformX10:0,mixedX10:0,missingFeatureTerminals:0,orphanFeatureContinuations:0,lastReadableState:null,unsupportedSettlements:0,undecodedResponses:[],features:[],mismatchSequences:[],unknownResponseTags:[],complete:false};
 const responses=[],requests=new Set();let active=null,activeRoot=null,activeStart=0,lastSequence=0;const seen=new Set();
 for(const e of data.entries){
  if(!Number.isSafeInteger(e.sequence)||e.sequence<1||seen.has(e.sequence)||e.sequence<=lastSequence)throw Error('Invalid/duplicate local sequence');seen.add(e.sequence);lastSequence=e.sequence;
  if(e.kind!=='spin')continue;
  if(e.direction==='request'){
   summary.spinRequests++;requests.add(e.sequence);
   if(e.responseDiagnostic)summary.undecodedResponses.push({sequence:e.sequence,format:e.responseDiagnostic.format,httpStatus:e.responseDiagnostic.httpStatus});
  }else if(e.direction==='response')responses.push(e);
 }
 const closeFeature=(status,boundary,resumedAt=null)=>{
  active.status=status;
  active.undecodedRequests=summary.undecodedResponses.filter(r=>r.sequence>activeStart&&r.sequence<boundary).map(r=>r.sequence);
  if(resumedAt!==null)active.resumedAt=resumedAt;
  if(status==='missing-terminal')summary.missingFeatureTerminals++;
  summary.features.push(active);active=null;activeRoot=null;
 };
 const feature=(trigger,symbol)=>({trigger,terminal:null,symbol,observedContinuations:0,reportedRespinCount:null,undecodedRequests:[],credit:null});
 for(const e of responses){
  summary.spinResponses++;const f=e.data?.fields;
  if(!f)throw Error('This auditor requires reviewed binary fields');
  if(!requests.has(e.replyTo)||e.replyTo>=e.sequence)throw Error('Invalid local request pairing');
  const fullGrid=Array.isArray(f[53])&&f[53].length===9&&f[53].every(v=>Number.isInteger(v)&&v>=0&&v<=7);
  const issues=e.decodeDiagnostic?.issues??[];
  if(issues.length)summary.partialResponses.push(e.sequence);
  const masked=data.version==='fortune-tiger-cleaner-3'&&f[3]===4&&[1,4].includes(f[4])&&Number.isInteger(f[106])&&f[106]>=2&&f[106]<=7&&Array.isArray(f[53])&&f[53].length===9&&Array.from(f[53]).every(v=>v===null||v===0||v===f[106])&&f[53].includes(null)&&issues.length===1&&issues[0].stage==='grid-validation'&&issues[0].code==='negative-int32-cell'&&issues[0].field===53;
  if(masked)summary.maskedGridResponses.push(e.sequence);
  const result=fullGrid||masked?calculateTigerSettlement({grid:f[53],coin:f[52],level:f[51],from:f[3],to:f[4],masked,featureSymbol:f[106]}):{supported:false,pending:f[4]===4,wins:[],from:f[3],to:f[4],credit:null,net:null};
  const predicted=result.wins.map(w=>({line:w.line,positions:w.positions,payout:w.payout,win:w.win}));
  const actual=(f[101]??[]).map(p=>({line:p.line,positions:p.positions,payout:f[58]?.[p.line],win:(f[102]??[]).find(w=>w.line===p.line)?.win})).sort((a,b)=>a.line-b.line);
  let mismatch=false;
  if(!fullGrid&&!masked||issues.some(i=>[58,101,102].includes(i.field)))summary.lineUnverifiableResponses++;
  else{summary.linesCompared++;mismatch=!equal(predicted,actual)||(f[102]??[]).length!==predicted.length||Object.keys(f[58]??{}).length!==predicted.length;if(mismatch)summary.lineMismatchResponses++;}
  if(!result.supported)summary.unsupportedSettlements++;
  else if(result.pending)summary.deferredResponses++;
  else{if(result.from===1)summary.baseSettlements++;else summary.respinSettlements++;if(result.multiplier===10){summary.x10Settlements++;if(result.uniform)summary.uniformX10++;else summary.mixedX10++;}}
  if(own(f,17)){if(!result.supported)summary.totalUnverifiable++;else{summary.totalCompared++;if(near(f[17],result.credit))summary.totalMatches++;else mismatch=true;}}
  else{summary.totalOmitted++;if(!result.supported)summary.unverifiedTotalOmitted++;else if(result.credit===0)summary.zeroTotalOmitted++;else summary.nonzeroTotalOmitted++;}
  if(own(f,18)&&result.supported){summary.netCompared++;if(near(f[18],result.net))summary.netMatches++;else mismatch=true;}
  if(mismatch)summary.mismatchSequences.push(e.sequence);
  summary.lastReadableState={sequence:e.sequence,from:f[3],to:f[4]};
  // Gaps may hide a terminal. Never attach a later trigger/terminal to that root.
  if(active&&f[3]===1)closeFeature('missing-terminal',e.sequence,e.sequence);
  if(active&&f[3]===4&&activeRoot&&f.psid&&activeRoot!==f.psid)closeFeature('missing-terminal',e.sequence,e.sequence);
  if(f[3]===1&&f[4]===4){active=feature(e.sequence,f[106]??null);activeRoot=f.sid??null;activeStart=e.sequence;}
  else if(f[3]===4){
   if(!active){active=feature(null,f[106]??null);activeStart=e.sequence;summary.orphanFeatureContinuations++;}
   active.observedContinuations++;
   if(f[4]===1){active.terminal=e.sequence;active.reportedRespinCount=f[56]?.[4]??null;active.credit=own(f,17)?f[17]:null;closeFeature(active.trigger===null?'missing-trigger':'observed-terminal',e.sequence);}
  }
 }
 if(active)closeFeature('open-at-end',lastSequence+1);
 summary.unknownResponseTags=Object.keys(data.diagnostics?.binaryUnknownFields??{}).filter(k=>k.startsWith('response:'));
 summary.transportComplete=summary.undecodedResponses.length===0&&summary.spinRequests===summary.spinResponses&&summary.features.every(f=>f.status==='observed-terminal')&&summary.missingFeatureTerminals===0&&summary.orphanFeatureContinuations===0;
 summary.calculationComplete=summary.transportComplete&&summary.lineUnverifiableResponses===0&&summary.mismatchSequences.length===0&&summary.unsupportedSettlements===0&&summary.nonzeroTotalOmitted===0&&summary.totalUnverifiable===0;
 // Complete normal symbol grids remain distinct from explicitly masked feature frames.
 summary.complete=summary.calculationComplete&&summary.partialResponses.length===0;

 return summary;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 if(!process.argv[2])throw Error('Usage: node tools/audit-tiger-recording.mjs sanitized-v2.json [report.json]');
 const report=auditTigerRecording(JSON.parse(fs.readFileSync(process.argv[2],'utf8'))),text=JSON.stringify(report,null,2)+'\n';
 if(process.argv[3])fs.writeFileSync(process.argv[3],text);else process.stdout.write(text);
 if(report.mismatchSequences.length||report.unsupportedSettlements)process.exitCode=1;
}
