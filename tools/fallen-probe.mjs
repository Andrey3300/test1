// Actual bridge in VM, isolated in-memory wallet transport (no working DB).
import fs from 'node:fs';
import vm from 'node:vm';
import {DatabaseSync} from 'node:sqlite';
import {FALLEN,fallenSchema,fallenPaid,fallenChoose,fallenResume} from '../lib/fallen-wallet21.js';
import {normRounds} from '../lib/protocol21.js';
export {FALLEN};
export function fallenTestDb(file=':memory:'){
 const db=new DatabaseSync(file);db.exec(`CREATE TABLE sim_accounts(user_id INTEGER PRIMARY KEY,tokens REAL,nonce INTEGER);INSERT INTO sim_accounts VALUES(1,1000000,0);
 CREATE TABLE sim_spins(id INTEGER PRIMARY KEY,user_id INTEGER,game_id TEXT,bet REAL,win REAL,nonce INTEGER,feature INTEGER,model_grade TEXT,result_json TEXT,created_at INTEGER);
 CREATE TABLE games(id TEXT PRIMARY KEY,plays INTEGER);`);fallenSchema(db);return db;
}
export function fallenProbe({seed='13',scripted,balance:initial=1000000}={}){
 const db=fallenTestDb();db.prepare('UPDATE sim_accounts SET tokens=?').run(initial);
 const data=JSON.parse(fs.readFileSync(new URL('../games/'+FALLEN+'/offline/mock-data.json',import.meta.url)));
 let seedCount=0,fail=null,loseSpin=false,current=null,scriptNext=0,scriptBalance=initial;
 const requests=[],responses=[],scriptIds=new Map();
 const balance=()=>scripted?scriptBalance:db.prepare('SELECT tokens FROM sim_accounts WHERE user_id=1').get().tokens;
 function scriptReply(result,id){return {id,win:result.totalWin,balance:scriptBalance,result,rounds:normRounds(result)};}
 class XHR{open(){}send(){}abort(){}getResponseHeader(){}getAllResponseHeaders(){}}
 class Tag{get src(){return ''}set src(_) {}}
 const sandbox={console,URL,URLSearchParams,Response,TextEncoder,TextDecoder,ArrayBuffer,Event,setTimeout,navigator:{},XMLHttpRequest:XHR,
 HTMLScriptElement:class extends Tag{},HTMLIFrameElement:class extends Tag{},HTMLImageElement:class extends Tag{},
 location:{search:`?__token=test&__site=http://local&__game=${FALLEN}`,href:'http://local/play/index.html',origin:'http://local',hostname:'local'},
 fetch:async(url,init)=>{
  if(url==='/offline/mock-data.json')return Response.json(data);
  const b=init?.body?JSON.parse(init.body):{};requests.push({url,body:b});
  if(fail&&url.includes(fail))return Response.json({message:'test unavailable'},{status:503});
  let o;
  try{
   if(url.includes('/start'))o={balance:balance(),resume:scripted?null:fallenResume(db,1)};
   else if(url.includes('/spin')){
    if(scripted){
     if(scriptIds.has(b.requestId))o=scriptIds.get(b.requestId);
     else{current=scripted[scriptNext++];const base=current.rounds[0],pending=!!current.fs;
      const partial={...current,rounds:[base],pendingChoice:pending,totalWin:base.win,featureWin:0,fs:pending?{awarded:10,played:0,win:0}:null};
      scriptBalance=Math.round((scriptBalance-b.bet+partial.totalWin)*100)/100;o=scriptReply(partial,scriptNext);scriptIds.set(b.requestId,o);
     }
    }else o=fallenPaid(db,1,b,()=>seed+'-'+seedCount++);
    if(loseSpin){loseSpin=false;throw new Error('simulated lost committed response');}
   }else if(url.includes('/choice')){
    if(scripted){if(current.selected!==b.ind+3)throw Error('Scripted symbol mismatch');scriptBalance=Math.round((scriptBalance+current.featureWin)*100)/100;o=scriptReply(current,scriptNext);}
    else o=fallenChoose(db,1,b);
   }else if(url.includes('/settle'))o={balance:balance()};
   else throw Error('Unexpected URL '+url);
   responses.push(o);return Response.json(o);
  }catch(e){if(e.message.includes('lost committed'))throw e;return Response.json({message:e.message},{status:e.status||500});}
 }};
 sandbox.window=sandbox;vm.createContext(sandbox);vm.runInContext(fs.readFileSync(new URL('../games/'+FALLEN+'/offline/fallen-bridge.js',import.meta.url),'utf8'),sandbox);
 const call=async(action,extra={})=>{const r=await sandbox.fetch('http://local/gameService',{method:'POST',body:new URLSearchParams({action,c:'.10',l:'10',...extra}).toString()});return Object.fromEntries(new URLSearchParams(await r.text()));};
 return {db,requests,responses,call,balance,sandbox,state:()=>sandbox.__fallenVisualLab.getState(),fail:v=>{fail=v},loseNextSpin:()=>{loseSpin=true},
 async cycle(extra={},ind=0){const replies=[await call('doSpin',extra)];let n=0;while(this.state().pending){if(n++>1000)throw Error('Fallen cycle hung');const action=this.state().pending.nextAction;replies.push(await call(action,action==='doMysteryScatter'?{ind:String(ind)}:Object.fromEntries(Object.entries(extra).filter(([k])=>k!=='pur'&&k!=='ind'))));}return replies;}};
}
