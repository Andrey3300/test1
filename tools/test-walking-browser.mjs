// Real native renderer + isolated HTTP/SQLite. Nonce prescan selects an actual
// model bonus for coverage only, never changes live/production outcome selection.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import assert from 'node:assert/strict';import {pathToFileURL}from 'node:url';import {DatabaseSync}from 'node:sqlite';import {walkingSpin}from '../lib/walking21.js';import {fairRng}from '../lib/engines.js';
const site=process.env.SITE,dbPath=process.env.TEST_DB,modules=process.env.BROWSER_MODULES,kind=process.env.SCENARIO||'HighMultiplier';assert.ok(site&&new URL(site).hostname==='127.0.0.1'&&dbPath&&fs.realpathSync(dbPath).startsWith('/tmp/')&&modules);assert.ok(['HighMultiplier','CoinsWave0'].includes(kind));
const {default:c}=await import(pathToFileURL(path.join(modules,'@sparticuz/chromium/build/index.js'))),{chromium}=await import(pathToFileURL(path.join(modules,'playwright-core/index.mjs')));
const username='wb_'+Date.now().toString(36),auth=await(await fetch(site+'/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password:'isolated-walking-test'})})).json();assert.ok(auth.token);
const db=new DatabaseSync(dbPath),u=db.prepare('SELECT * FROM users WHERE username=?').get(username),folder=(process.env.REPORT_DIR||'reports/walking-dead-2-frequency-fix')+'/';
db.exec('PRAGMA busy_timeout=10000');
function expected(n){const seed=crypto.createHmac('sha256',u.server_seed).update(`walking-v1:${u.client_seed}:${n}`).digest('hex');return walkingSpin(fairRng(seed,'walking-v1',0),5);}
let nonce=1;while(expected(nonce).nativeReplies[0].gameData.nextRound!==kind)nonce++;db.prepare('UPDATE sim_accounts SET tokens=1000000,nonce=? WHERE user_id=?').run(nonce-1,u.id);
const b=await chromium.launch({executablePath:await c.executablePath(),args:c.args,headless:true}),report={scenario:kind,note:'Real native client + real isolated wallet. Prescanned model nonce for feature coverage, not odds test.',errors:[],states:[],calls:[]};
try{
 const page=await b.newPage({viewport:{width:640,height:400}});
 page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,300));});page.on('request',r=>{if(r.url().includes('/api/sync/'))report.calls.push({path:new URL(r.url()).pathname,body:r.postDataJSON()||{}});});
 const click=(x,y)=>page.mouse.click(x/2,y/2);
 // Use the actual catalog entry, including its scoped redirect/bootstrap.
 await page.goto(site+'/__game/13-walking-dead-2/index.html?__token='+auth.token+'&__site='+encodeURIComponent(site)+'&__game=13-walking-dead-2');
 await page.waitForFunction(()=>window.__walkingLab?.getState().events.includes('init'),{timeout:60000});await page.waitForTimeout(12000);await click(640,670);await page.waitForTimeout(1500);await click(1130,578);await click(1145,410);
 await page.waitForFunction(()=>window.__walkingLab.getState().spins===1,{timeout:30000});
 const row=db.prepare('SELECT * FROM sim_spins WHERE user_id=?').get(u.id),result=JSON.parse(row.result_json);assert.deepEqual(result,expected(nonce));assert.ok(result.fs);
 await page.screenshot({path:folder+kind+'-trigger.png'});
 for(let i=0;i<600;i++){
  await page.waitForTimeout(300);const s=await page.evaluate(()=>window.__walkingLab.getState());assert.deepEqual(s.failures,[]);report.states.push({pending:s.pending,events:s.events.slice(-2)});
  if(i%20===0){console.log('Walking progress',kind,i,s.pending,s.events.slice(-2));await page.screenshot({path:folder+kind+'-progress.png'});}
  if(s.events.includes('bonus-end')){report.completed=true;break;}
  // Native bonus intro/summary and spin controls; no synthetic game responses.
  await click(640,575);await click(640,670);await click(1145,410);
 }
 assert.ok(report.completed,'Native complete bonus transition');await page.waitForTimeout(3500);await page.screenshot({path:folder+kind+'-return.png'});
 let s=await page.evaluate(()=>window.__walkingLab.getState());assert.equal(s.pending,null);assert.equal(s.balance,Math.round(db.prepare('SELECT tokens FROM sim_accounts WHERE user_id=?').get(u.id).tokens*100));assert.equal(s.lastTotalWin,result.nativeReplies.at(-1).gameData.totalWinAmount);
 for(let i=0;i<200&&s.spins<2;i++){await click(640,575);await click(640,670);await click(1145,410);await page.waitForTimeout(300);s=await page.evaluate(()=>window.__walkingLab.getState());}assert.equal(s.spins,2);report.nextPaidSpin=true;
 const before=db.prepare('SELECT tokens,nonce FROM sim_accounts WHERE user_id=?').get(u.id);await page.reload();await page.waitForFunction(()=>window.__walkingLab?.getState().events.includes('init'),{timeout:60000});const after=db.prepare('SELECT tokens,nonce FROM sim_accounts WHERE user_id=?').get(u.id);assert.deepEqual(after,before);report.reloadNoCredit=true;
 assert.deepEqual(report.errors,[]);assert.ok(!report.calls.some(x=>/settle|topup/.test(x.path)));report.passed=true;fs.writeFileSync(folder+kind+'-browser.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({scenario:kind,passed:true,calls:report.calls.length}));
}finally{await b.close();db.close();}
