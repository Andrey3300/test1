/* Readable local-only recorder for a user-started Walking Dead 2 session.
 * Run in the GAME frame after loading, before the first test spin. It does not
 * reload, authenticate, change stakes, spin, force bonuses or send requests.
 * Existing sockets are observed when their next native send occurs. Startup
 * messages before installation cannot be recovered. No raw messages are stored.
 */
(()=>{
 'use strict';
 if(window.__walkingRecorder?.active){console.info('Walking recorder already active.');return;}
 /* EMBED_CORE */
 const collector=WalkingHarSanitizer.create(),proto=window.WebSocket?.prototype;
 if(!proto||typeof proto.send!=='function')throw Error('WebSocket unavailable. Select the game frame.');
 const original=proto.send,sockets=new Map();let active=true,fault=false;
 function capture(text,direction,scope){if(!active||fault||typeof text!=='string')return;try{collector.message(text,direction,scope);}catch{fault=true;console.warn('Walking recorder reached a safe limit. Stop and download this part.');}}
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
 function download(){
  const url=URL.createObjectURL(new Blob([output()],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='walking-dead-2-sanitized.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 function stop(){if(active){active=false;if(proto.send===wrapped)proto.send=original;for(const [socket,{listener}]of sockets)socket.removeEventListener('message',listener);sockets.clear();}download();console.info('Walking recorder stopped; sanitized JSON downloaded. Review before sharing.');}
 window.__walkingRecorder=Object.freeze({get active(){return active;},status:()=>({...collector.result({source:'live-local'}).output.stats,recorderLimitReached:fault}),download,stop});
 console.info('Walking recorder active locally. Do2–3 test spins, then __walkingRecorder.status(). Export: __walkingRecorder.download(). Finish: __walkingRecorder.stop(). No startup before installation is recovered.');
})();
