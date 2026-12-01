// Free, local virtual-token faucet. Never touches users.balance/cash transactions.
export const TOKEN_TOPUP_LIMITS=Object.freeze({min:1,max:100000000,balanceMax:1000000000});
export function tokenWalletSchema(db){db.exec(`CREATE TABLE IF NOT EXISTS sim_token_topups (
 id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL,
 request_id TEXT NOT NULL, amount REAL NOT NULL, created_at INTEGER NOT NULL,
 UNIQUE(user_id,request_id));
 CREATE INDEX IF NOT EXISTS sim_token_topups_user ON sim_token_topups(user_id,id);`);}
function fail(status,message){throw Object.assign(new Error(message),{status});}
export function addTestTokens(db,uid,body){
 const {amount,requestId}=body??{},L=TOKEN_TOPUP_LIMITS;
 if(typeof amount!=='number'||!Number.isFinite(amount)||amount<L.min||amount>L.max||Math.abs(Math.round(amount*100)/100-amount)>1e-9)fail(400,'Введите от 1 до 100 000 000 жетонов, не более двух знаков после запятой.');
 if(typeof requestId!=='string'||!/^[A-Za-z0-9_-]{8,100}$/.test(requestId))fail(400,'Нужен корректный идентификатор запроса пополнения.');
 const cents=Math.round(amount*100);
 db.exec('BEGIN IMMEDIATE');
 try{
  db.prepare('INSERT OR IGNORE INTO sim_accounts(user_id,tokens,nonce) VALUES(?,10000,0)').run(uid);
  const old=db.prepare('SELECT id,amount FROM sim_token_topups WHERE user_id=? AND request_id=?').get(uid,requestId);
  const account=db.prepare('SELECT tokens,nonce FROM sim_accounts WHERE user_id=?').get(uid);
  if(old){
   if(Math.round(old.amount*100)!==cents)fail(409,'Этот запрос уже использован для другой суммы.');
   db.exec('COMMIT');return {id:old.id,tokens:account.tokens,balance:account.tokens,nonce:account.nonce,amount:old.amount,replayed:true};
  }
  const next=Math.round(account.tokens*100)+cents;
  if(!Number.isSafeInteger(next)||next>L.balanceMax*100)fail(409,'Лимит тестового баланса — 1 000 000 000 жетонов.');
  const tokens=next/100;
  db.prepare('UPDATE sim_accounts SET tokens=? WHERE user_id=?').run(tokens,uid);
  const row=db.prepare('INSERT INTO sim_token_topups(user_id,request_id,amount,created_at) VALUES(?,?,?,?)').run(uid,requestId,cents/100,Date.now());
  db.exec('COMMIT');return {id:Number(row.lastInsertRowid),tokens,balance:tokens,nonce:account.nonce,amount:cents/100,replayed:false};
 }catch(e){db.exec('ROLLBACK');throw e;}
}
export function testTokenHistory(db,uid){return db.prepare('SELECT id,amount,created_at FROM sim_token_topups WHERE user_id=? ORDER BY id DESC LIMIT 20').all(uid);}
