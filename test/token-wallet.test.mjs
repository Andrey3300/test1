import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {tokenWalletSchema,addTestTokens,testTokenHistory}from '../lib/token-wallet21.js';
import {fallenTestDb,FALLEN}from '../tools/fallen-probe.mjs';
import {fallenPaid,fallenResume,fallenChoose}from '../lib/fallen-wallet21.js';
function wallet(t){const db=fallenTestDb();tokenWalletSchema(db);t.after(()=>db.close());return db;}
const account=db=>db.prepare('SELECT * FROM sim_accounts WHERE user_id=1').get();
test('Test token top-up adds cents, preserves nonce, never replaces the balance',t=>{
 const db=wallet(t);db.exec('UPDATE sim_accounts SET tokens=10034.43,nonce=19');
 const a=addTestTokens(db,1,{amount:100000.12,requestId:'funding-001'});
 assert.equal(a.tokens,110034.55);assert.equal(a.nonce,19);assert.equal(a.replayed,false);
 assert.equal(account(db).tokens,110034.55);assert.equal(testTokenHistory(db,1)[0].amount,100000.12);
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM sim_spins').get().n,0);
});
test('Lost response: same id is credited only once, conflicting amount is rejected',t=>{
 const db=wallet(t),body={amount:1000000,requestId:'funding-002'};
 addTestTokens(db,1,body);const a=addTestTokens(db,1,body);assert.equal(a.replayed,true);assert.equal(a.tokens,2000000);
 assert.throws(()=>addTestTokens(db,1,{...body,amount:2}),{status:409});
 assert.equal(testTokenHistory(db,1).length,1);assert.equal(account(db).tokens,2000000);
});
test('Invalid amounts and request ids never debit or credit; transactions roll back',t=>{
 const db=wallet(t),before=account(db);
 for(const amount of [undefined,null,'1000',true,{},NaN,Infinity,-1,0,.99,1.001,100000001])assert.throws(()=>addTestTokens(db,1,{amount,requestId:'bad-amount'}),{status:400});
 for(const requestId of [undefined,null,'',{},'x','x'.repeat(101),'<script>'])assert.throws(()=>addTestTokens(db,1,{amount:100,requestId}),{status:400});
 assert.deepEqual(account(db),before);assert.equal(testTokenHistory(db,1).length,0);
 addTestTokens(db,1,{amount:1,requestId:'after-invalid'});assert.equal(account(db).tokens,before.tokens+1);
});
test('Balance and per-request caps have exact inclusive limits; cap failure is atomic',t=>{
 const db=wallet(t);db.exec('UPDATE sim_accounts SET tokens=900000000');
 addTestTokens(db,1,{amount:100000000,requestId:'at-the-limit'});assert.equal(account(db).tokens,1000000000);
 assert.throws(()=>addTestTokens(db,1,{amount:1,requestId:'over-the-limit'}),{status:409});assert.equal(testTokenHistory(db,1).length,1);
 assert.equal(addTestTokens(db,1,{amount:100000000,requestId:'at-the-limit'}).replayed,true);
});
test('History is newest-first, bounded, isolated by user; same request key can belong to different users',t=>{
 const db=wallet(t);
 for(let i=0;i<25;i++)addTestTokens(db,1,{amount:i+1,requestId:'history-'+i});
 addTestTokens(db,2,{amount:7,requestId:'history-24'});
 const h=testTokenHistory(db,1);assert.equal(h.length,20);assert.equal(h[0].amount,25);assert.equal(h.at(-1).amount,6);
 assert.equal(testTokenHistory(db,2).length,1);assert.equal(testTokenHistory(db,2)[0].amount,7);
});
test('Funding during pending Fallen choice preserves round, seed, nonce and later settlement',t=>{
 const db=wallet(t);const spin=fallenPaid(db,1,{bet:200,buy:1,purchaseType:1,requestId:'funded-purchase'},()=> '13');assert.equal(spin.result.pendingChoice,true);
 const before=account(db),cycle=db.prepare('SELECT * FROM fallen_cycles').get(),result=JSON.stringify(fallenResume(db,1).result);
 addTestTokens(db,1,{amount:123456.78,requestId:'mid-round-funding'});
 assert.deepEqual(db.prepare('SELECT * FROM fallen_cycles').get(),cycle);assert.equal(JSON.stringify(fallenResume(db,1).result),result);assert.equal(account(db).nonce,before.nonce);
 const settled=fallenChoose(db,1,{id:spin.id,ind:3});assert.equal(settled.balance,Math.round((before.tokens+123456.78+settled.win-spin.win)*100)/100);assert.equal(fallenResume(db,1),null);
});
test('Audit failure rolls back credit; replay reports current balance without restoring spent tokens',t=>{
 const db=wallet(t),body={amount:100,requestId:'atomic-credit'};
 db.exec("CREATE TRIGGER fail_audit BEFORE INSERT ON sim_token_topups BEGIN SELECT RAISE(ABORT,'test audit failure'); END;");
 assert.throws(()=>addTestTokens(db,1,body),/test audit failure/);assert.equal(account(db).tokens,1000000);assert.equal(testTokenHistory(db,1).length,0);
 db.exec('DROP TRIGGER fail_audit');addTestTokens(db,1,body);db.exec('UPDATE sim_accounts SET tokens=tokens-25000,nonce=1');
 const replay=addTestTokens(db,1,body);assert.equal(replay.replayed,true);assert.equal(replay.tokens,975100);assert.equal(replay.nonce,1);
});
test('Fallen uses English base localization, including the native rules, not Russian overrides',()=>{
 const index=fs.readFileSync(new URL('../games/'+FALLEN+'/play/index.html',import.meta.url),'utf8');assert.match(index,/"lang":"en"/);assert.doesNotMatch(index,/"lang":"ru"/);
 const bridge=fs.readFileSync(new URL('../games/'+FALLEN+'/offline/fallen-bridge.js',import.meta.url),'utf8');assert.match(bridge,/Reload game and check balance/);assert.match(bridge,/Purchases are not retried automatically/);
});
