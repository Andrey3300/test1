// Native renderer + isolated HTTP/SQLite. Prescan is test-only feature coverage,
// not a change to live selection. No fake /pf responses, clock or RAF patches.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import assert from 'node:assert/strict';import {pathToFileURL}from 'node:url';import {DatabaseSync}from 'node:sqlite';import {hotSpin}from '../lib/hot21.js';import {fairRng}from '../lib/engines.js';
const site=process.env.SITE,dbPath=process.env.TEST_DB,modules=process.env.BROWSER_MODULES,kind=process.env.SCENARIO||'bonus35';assert.ok(site&&new URL(site).hostname==='127.0.0.1'&&dbPath&&fs.realpathSync(dbPath).startsWith('/tmp/')&&modules);assert.ok(['bonus35','bonusSmall'].includes(kind));
const {default:c}=await import(pathToFileURL(path.join(modules,'@sparticuz/chromium/build/index.js'))),{chromium}=await import(pathToFileURL(path.join(modules,'playwright-core/index.mjs')));
const username='hb_'+Date.now().toString(36),auth=await(await fetch(site+'/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password:'isolated-hot-test'})})).json();assert.ok(auth.token);
const db=new DatabaseSync(dbPath),u=db.prepare('SELECT * FROM users WHERE username=?').get(username),folder=(process.env.REPORT_DIR||'reports/hot-hot-fruit-fix')+'/';db.exec('PRAGMA busy_timeout=10000');
function expected(n){const seed=crypto.createHmac('sha256',u.server_seed).update(`hot-v1:${u.client_seed}:${n}`).digest('hex');return hotSpin(fairRng(seed,'hot-v1',0),7.5);}
let nonce=1;while(!(expected(nonce).fs&&(kind==='bonus35'?expected(nonce).baseWin>0:expected(nonce).baseWin===0)))nonce++;db.prepare('UPDATE sim_accounts SET tokens=1000000,nonce=? WHERE user_id=?').run(nonce-1,u.id);
const b=await chromium.launch({executablePath:await c.executablePath(),args:c.args,headless:true}),report={scenario:kind,note:'Real native renderer + isolated wallet. Prescanned nonce for coverage, not an odds test.',errors:[],states:[],calls:[]};
try{
 const page=await b.newPage({viewport:{width:640,height:400}});page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,300));});page.on('request',r=>{if(r.url().includes('/api/sync/'))report.calls.push({path:new URL(r.url()).pathname,body:r.postDataJSON()||{}});});
 await page.goto(site+'/__game/02-hot-hot-fruit/index.html?__token='+auth.token+'&__site='+encodeURIComponent(site)+'&__game=02-hot-hot-fruit');await page.waitForFunction(()=>window.__hotFruitVisualLab?.getState().events.includes('init'),{timeout:60000});await page.waitForTimeout(12000);await page.mouse.click(320,359);await page.waitForFunction(()=>window.__hotFruitVisualLab.getState().spins===1,{timeout:30000});
 const row=db.prepare('SELECT * FROM sim_spins WHERE user_id=?').get(u.id),result=JSON.parse(row.result_json);assert.deepEqual(result,expected(nonce));assert.ok(result.fs);report.win=result.totalWin;report.baseWin=result.baseWin;report.freeWin=result.featureWin;await page.screenshot({path:folder+kind+'-trigger.png'});
 for(let i=0;i<600;i++){
  await page.waitForTimeout(300);const s=await page.evaluate(()=>window.__hotFruitVisualLab.getState());assert.deepEqual(s.failures,[]);report.states.push({pending:s.pending,lastWin:s.lastWin,lastTotalWin:s.lastTotalWin,events:s.events.slice(-2)});
  if(i%30===0){console.log('Hot progress',kind,i,s.pending,s.events.slice(-2));await page.screenshot({path:folder+kind+'-progress.png'});}
  if(s.events.includes('bonus-end')){report.completed=true;break;}
  // Native free-game start/continue panels only. Stop clicking once the cycle ends.
  await page.mouse.click(320,270);
 }
 assert.ok(report.completed,'Native complete6FS transition');await page.waitForTimeout(20000);await page.screenshot({path:folder+kind+'-return.png'});
 let s=await page.evaluate(()=>window.__hotFruitVisualLab.getState());assert.equal(s.freeSteps,6);assert.equal(s.pending,null);assert.equal(s.balance,db.prepare('SELECT tokens FROM sim_accounts WHERE user_id=?').get(u.id).tokens);assert.equal(s.lastTotalWin,result.totalWin);
 for(let i=0;i<240&&s.spins<2;i++){await page.mouse.click(320,270);await page.mouse.click(320,359);await page.waitForTimeout(300);s=await page.evaluate(()=>window.__hotFruitVisualLab.getState());}assert.equal(s.spins,2);report.nextPaidSpin=true;
 const before=db.prepare('SELECT tokens,nonce FROM sim_accounts WHERE user_id=?').get(u.id);await page.reload();await page.waitForFunction(()=>window.__hotFruitVisualLab?.getState().events.includes('init'),{timeout:60000});const after=db.prepare('SELECT tokens,nonce FROM sim_accounts WHERE user_id=?').get(u.id);assert.deepEqual(after,before);report.reloadNoCredit=true;
 assert.deepEqual(report.errors,[]);assert.ok(!report.calls.some(x=>/settle|topup/.test(x.path)));report.passed=true;fs.writeFileSync(folder+kind+'-browser.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({scenario:kind,passed:true,calls:report.calls.length}));
}finally{await b.close();db.close();}
