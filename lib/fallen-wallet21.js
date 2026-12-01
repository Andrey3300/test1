// Dedicated two-stage wallet for native symbol choice. Synchronous transactions;
// private per-cycle seeds remain in SQLite, never in API/result/history JSON.
import crypto from 'node:crypto';
import {fairRng} from './engines.js';
import {fallenSpin,fallenCash as cash} from './fallen21.js';
import {bonus21Options} from './bonus21.js';
import {normRounds} from './protocol21.js';
export const FALLEN='20-book-of-the-fallen';
export function fallenSchema(db){db.exec(`CREATE TABLE IF NOT EXISTS fallen_cycles (
 user_id INTEGER NOT NULL, request_id TEXT NOT NULL, spin_id INTEGER NOT NULL UNIQUE,
 seed TEXT NOT NULL, stake REAL NOT NULL, options_json TEXT NOT NULL,
 choice INTEGER, pending INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(user_id,request_id));
 CREATE UNIQUE INDEX IF NOT EXISTS fallen_one_pending ON fallen_cycles(user_id) WHERE pending=1;`);}
function fail(status,message){throw Object.assign(new Error(message),{status});}
function response(db,uid,spinId){
 const row=db.prepare('SELECT * FROM sim_spins WHERE id=? AND user_id=?').get(spinId,uid);
 const account=db.prepare('SELECT * FROM sim_accounts WHERE user_id=?').get(uid),result=JSON.parse(row.result_json);
 return {id:row.id,balance:account.tokens,tokens:account.tokens,bet:row.bet,win:row.win,nonce:row.nonce,k:row.win/row.bet,fs:!!result.fs,buy:result.mode==='purchase',result,rounds:normRounds(result)};
}
export function fallenResume(db,uid){const row=db.prepare('SELECT spin_id FROM fallen_cycles WHERE user_id=? AND pending=1').get(uid);return row?response(db,uid,row.spin_id):null;}
export function fallenPaid(db,uid,body,seedFactory=()=>crypto.randomBytes(32).toString('hex')){
 const key=body.requestId;
 if(typeof key!=='string'||!/^[A-Za-z0-9_-]{8,100}$/.test(key))fail(400,'Fallen requires a stable requestId');
 const old=db.prepare('SELECT * FROM fallen_cycles WHERE user_id=? AND request_id=?').get(uid,key);
 const bought=Number(body.buy)>0||Number(body.purchase)>0;
 let purchase;try{purchase=bonus21Options(FALLEN,Number(body.bet),bought,body.purchaseType??0,body.ante??false,body.ind);}catch{fail(400,'Unsupported Fallen stake/mode');}
 const cost=cash(Number(body.bet));
 if(Math.abs(cost-Number(body.bet))>1e-8)fail(400,'Fallen cost requires cents');
 if(old){if(old.stake!==purchase.stake||old.options_json!==JSON.stringify(purchase.options))fail(409,'requestId already used with a different stake/mode');return response(db,uid,old.spin_id);}
 if(fallenResume(db,uid))fail(409,'Choose the pending Fallen bonus symbol first');
 const account=db.prepare('SELECT * FROM sim_accounts WHERE user_id=?').get(uid);
 if(!account||account.tokens<cost)fail(409,'Insufficient Fallen credits');
 const seed=seedFactory(),result=fallenSpin(fairRng(seed,'fallen-v1',0),purchase.stake,{...purchase.options,deferChoice:true});
 const win=result.totalWin,nonce=account.nonce+1,now=Date.now();
 db.exec('BEGIN IMMEDIATE');try{
  db.prepare('UPDATE sim_accounts SET tokens=?,nonce=? WHERE user_id=?').run(cash(account.tokens-cost+win),nonce,uid);
  const row=db.prepare('INSERT INTO sim_spins(user_id,game_id,bet,win,nonce,feature,model_grade,result_json,created_at) VALUES(?,?,?,?,?,?,?,?,?)').run(uid,FALLEN,cost,win,nonce,result.fs?1:0,'approx',JSON.stringify(result),now);
  db.prepare('INSERT INTO fallen_cycles(user_id,request_id,spin_id,seed,stake,options_json,pending) VALUES(?,?,?,?,?,?,?)').run(uid,key,Number(row.lastInsertRowid),seed,purchase.stake,JSON.stringify(purchase.options),result.pendingChoice?1:0);
  db.prepare('INSERT OR IGNORE INTO games(id,plays) VALUES(?,0)').run(FALLEN);db.prepare('UPDATE games SET plays=plays+1 WHERE id=?').run(FALLEN);
  db.exec('COMMIT');return response(db,uid,Number(row.lastInsertRowid));
 }catch(e){db.exec('ROLLBACK');throw e;}
}
export function fallenChoose(db,uid,body){
 if(!Number.isInteger(body.id)||!Number.isInteger(body.ind)||body.ind<0||body.ind>8)fail(400,'Invalid Fallen spin/choice');
 const cycle=db.prepare('SELECT * FROM fallen_cycles WHERE user_id=? AND spin_id=?').get(uid,body.id);
 if(!cycle)fail(404,'Fallen spin not found');
 if(!cycle.pending){if(cycle.choice!==body.ind)fail(409,'Fallen symbol is already fixed or no bonus');return response(db,uid,body.id);}
 const options=JSON.parse(cycle.options_json),result=fallenSpin(fairRng(cycle.seed,'fallen-v1',0),cycle.stake,{...options,fsSymbol:body.ind+3});
 const before=db.prepare('SELECT win,result_json FROM sim_spins WHERE id=?').get(body.id);
 if(JSON.parse(before.result_json).baseWin!==result.baseWin)throw new Error('Fallen staged base mismatch');
 const delta=cash(result.totalWin-before.win);
 db.exec('BEGIN IMMEDIATE');try{
  db.prepare('UPDATE sim_accounts SET tokens=ROUND(tokens+?,2) WHERE user_id=?').run(delta,uid);
  db.prepare('UPDATE sim_spins SET win=?,result_json=? WHERE id=?').run(result.totalWin,JSON.stringify(result),body.id);
  db.prepare('UPDATE fallen_cycles SET choice=?,pending=0 WHERE spin_id=?').run(body.ind,body.id);
  db.exec('COMMIT');return response(db,uid,body.id);
 }catch(e){db.exec('ROLLBACK');throw e;}
}
