// Real HTTP faucet regression. Start a copied server in /tmp; never target production.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const site=process.env.SITE;assert.ok(site&&new URL(site).hostname==='127.0.0.1');
const report={checks:[]},out='reports/fallen-english-funding-2026-11-29/http.json';
async function call(path,body,token){const r=await fetch(site+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});return {status:r.status,data:await r.json()};}
try{
 for(const body of [undefined,{amount:100,requestId:'unauthorized'}])assert.equal((await call('/api/sim/topup',body)).status,401);report.checks.push('GET/POST require authentication');
 const auth=await call('/api/auth/register',{username:'fund_'+Date.now().toString(36),password:'isolated-funding'});assert.equal(auth.status,200);const token=auth.data.token;assert.ok(token);
 const account=async()=>(await call('/api/sim/account',undefined,token)).data;
 for(const amount of [null,'100',-1,0,1.001,100000001])assert.equal((await call('/api/sim/topup',{amount,requestId:'invalid-amount'},token)).status,400);
 assert.equal((await account()).tokens,10000);report.checks.push('invalid inputs cause no balance change');
 const body={amount:100000.25,requestId:'concurrent-credit'};
 const replies=await Promise.all(Array.from({length:6},()=>call('/api/sim/topup',body,token)));
 assert.ok(replies.every(r=>r.status===200));assert.equal(replies.filter(r=>!r.data.replayed).length,1);assert.equal((await account()).tokens,110000.25);
 assert.equal((await call('/api/sim/topup',{...body,amount:2},token)).status,409);report.checks.push('six concurrent identical requests credit once; conflicting retry rejected');
 const buy=await call('/api/sync/spin',{game:'05-sugar-rush-1000',bet:25000,buy:1,purchaseType:1},token);assert.equal(buy.status,200);assert.equal(buy.data.bet,25000);const after=await account();assert.equal(after.tokens,Math.round((110000.25-25000+buy.data.win)*100)/100);assert.equal(after.nonce,1);report.checks.push('funded wallet pays Sugar super purchase25000; persisted settlement and nonce match');
 const newAuth=await call('/api/auth/register',{username:'cap_'+Date.now().toString(36),password:'isolated-funding'}),other=newAuth.data.token;
 for(let i=0;i<9;i++)assert.equal((await call('/api/sim/topup',{amount:100000000,requestId:'cap-request-'+i},other)).status,200);
 assert.equal((await call('/api/sim/topup',{amount:99990000,requestId:'cap-last-request'},other)).status,200);
 assert.equal((await call('/api/sim/topup',{amount:1,requestId:'cap-rejected-request'},other)).status,409);assert.equal((await call('/api/sim/account',undefined,other)).data.tokens,1000000000);report.checks.push('inclusive1b balance cap enforced via HTTP');
 const history=await call('/api/sim/topup',undefined,token);assert.equal(history.data.history.length,1);assert.equal(history.data.history[0].amount,100000.25);assert.equal((await call('/api/sim/topup',undefined,other)).data.history.length,10);report.checks.push('persistent history isolated per account');
 for(const path of ['/api/wallet/deposit','/api/wallet/withdraw'])assert.equal((await call(path,{amount:1000},token)).status,410);report.checks.push('real-money endpoints remain disabled410');
 report.passed=true;console.log(report);
}finally{fs.writeFileSync(out,JSON.stringify(report,null,2));}
