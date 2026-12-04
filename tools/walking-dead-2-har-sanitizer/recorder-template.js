/* Readable local-only recorder for a user-started Walking Dead 2 session.
 * Run in the GAME frame after loading, before the first test spin. It does not
 * reload, authenticate, change stakes, spin, force bonuses or send requests.
 * Existing sockets are observed when their next native send occurs. Startup
 * messages before installation cannot be recovered. No raw messages are persisted; pending decoding uses bounded volatile memory.
 */
(()=>{
 'use strict';
 if(window.__walkingRecorder?.active){console.info('A Walking recorder is already active. Stop/download it before installing v2.');return;}
 /* EMBED_CORE */
 const collector=WalkingHarSanitizer.create(),proto=window.WebSocket?.prototype;
 if(!proto||typeof proto.send!=='function')throw Error('WebSocket unavailable. Select the game frame.');
 const original=proto.send,sockets=new Map();let active=true,fault=false,pending=Promise.resolve(),pendingMessages=0,queuedBytes=0;
 function fail(){if(!fault)console.warn('Walking recorder reached a safe limit. Stop and download this part.');fault=true;}
 function capture(text,direction,scope){
  if(!active||fault||typeof text!=='string')return;
  const bytes=text.length*2;if(queuedBytes+bytes>WalkingHarSanitizer.MAX_BYTES){fail();return;}
  pendingMessages++;queuedBytes+=bytes;
  // Original socket traffic is never delayed. Only local parsing is serialized,
  // including decompression, to preserve request/response and bonus-step order.
  pending=pending.then(()=>collector.messageAsync(text,direction,scope)).catch(fail).finally(()=>{pendingMessages--;queuedBytes-=bytes;});
 }
 function wrapped(payload){
  if(active&&!sockets.has(this)){
   const scope='live-'+(sockets.size+1),listener=e=>capture(e.data,'receive',scope);
   sockets.set(this,{scope,listener});this.addEventListener('message',listener);
  }
  if(active)capture(payload,'send',sockets.get(this).scope);
  return original.apply(this,arguments);
 }
 proto.send=wrapped;
 function output(){const r=collector.result({source:'live-local',stats:{recorderLimitReached:fault}});if(fault)r.output.warnings.push('Рекордер остановил обработку по лимиту; продолжение в этом файле отсутствует.');return JSON.stringify(r.output,null,2);}
 async function download(){
  await pending;
  const url=URL.createObjectURL(new Blob([output()],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='walking-dead-2-sanitized-v2.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 async function stop(){if(active){active=false;if(proto.send===wrapped)proto.send=original;for(const [socket,{listener}]of sockets)socket.removeEventListener('message',listener);sockets.clear();}await download();console.info('Walking recorder stopped; sanitized JSON downloaded. Review before sharing.');}
 window.__walkingRecorder=Object.freeze({version:'walking-cleaner-2-zlib',get active(){return active;},status:()=>({...collector.result({source:'live-local'}).output.stats,recorderLimitReached:fault,pendingMessages}),flush:()=>pending,download,stop});
 console.info('Walking recorder active locally. Do2–3 test spins, then __walkingRecorder.status(). Export: __walkingRecorder.download(). Finish: __walkingRecorder.stop(). No startup before installation is recovered.');
})();
