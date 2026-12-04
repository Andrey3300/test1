// Isolated native Chromium + real HTTP/SQLite. Optional deps outside Git.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import assert from 'node:assert/strict';import {pathToFileURL}from 'node:url';import {DatabaseSync}from 'node:sqlite';
import {bookSpin}from '../lib/book21.js';import {fairRng}from '../lib/engines.js';
const site=process.env.SITE,dbPath=process.env.TEST_DB,modules=process.env.BROWSER_MODULES;
assert.ok(site&&new URL(site).hostname==='127.0.0.1'&&dbPath&&fs.realpathSync(dbPath).startsWith('/tmp/')&&modules);
const {default:c}=await import(pathToFileURL(path.join(modules,'@sparticuz/chromium/build/index.js'))),{chromium}=await import(pathToFileURL(path.join(modules,'playwright-core/index.mjs')));
const username='bb_'+Date.now().toString(36),j=await(await fetch(site+'/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password:'isolated-book-test'})})).json();assert.ok(j.token);
const db=new DatabaseSync(dbPath),u=db.prepare('SELECT * FROM users WHERE username=?').get(username),folder=(process.env.REPORT_DIR||'reports/book-of-dead-fix-2026-11-29')+'/';
function expected(n){const seed=crypto.createHmac('sha256',u.server_seed).update(`book-v1:${u.client_seed}:${n}`).digest('hex');return bookSpin(fairRng(seed,'book-v1',0),1);}
let nonce=1;while(true){const r=expected(nonce);if(r.fs&&r.rounds.some(r=>r.featurePay>0))break;nonce++;}
db.prepare('UPDATE sim_accounts SET nonce=?,tokens=? WHERE user_id=?').run(nonce-1,1000000,u.id);
const b=await chromium.launch({executablePath:await c.executablePath(),args:c.args,headless:true}),report={note:'Real HTTP/native client. Test advances isolated nonce to a natural trigger with expansion; not an odds sample.',errors:[],states:[],requests:[]};
try{
 const page=await b.newPage({viewport:{width:1200,height:800}});
 page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,300));});
 page.on('request',r=>{if(r.url().includes('/api/sync/'))report.requests.push({path:new URL(r.url()).pathname,body:r.postDataJSON()||{}});});
 await page.goto(site+'/__game/11-book-of-dead/play/index.html?__token='+j.token+'&__site='+encodeURIComponent(site)+'&__game=11-book-of-dead');
 await page.waitForFunction(()=>window.__bookVisualLab?.getState().events.includes('init'),{timeout:60000});await page.waitForTimeout(7000);
 await page.mouse.click(600,650);await page.waitForTimeout(1000);await page.mouse.click(900,735);
 await page.waitForFunction(()=>window.__bookVisualLab.getState().spins===1,{timeout:20000});
 const row=db.prepare('SELECT * FROM sim_spins WHERE user_id=?').get(u.id),result=JSON.parse(row.result_json);assert.ok(result.fs);assert.deepEqual(result,expected(nonce));
 await page.screenshot({path:folder+'browser-trigger.png'});
 let expanded=false;
 for(let i=0;i<90;i++){
  await page.waitForTimeout(1000);const s=await page.evaluate(()=>window.__bookVisualLab.getState());assert.deepEqual(s.failures,[]);report.states.push({pending:s.pending,events:s.events.slice(-2)});
  if(i%10===0){console.log('Book progress',i,s.pending,s.events.slice(-2));await page.screenshot({path:folder+'browser-progress.png'});}
  const frame=Number(s.events.filter(e=>e.startsWith('bonus-frame:')).at(-1)?.split(':')[1]);if(Number.isInteger(frame)&&result.rounds[frame+1]?.featurePay>0)await page.screenshot({path:folder+'browser-expansion.png'});
  if(s.events.some(e=>e.startsWith('bonus-frame:'))&&!expanded){await page.screenshot({path:folder+'browser-free.png'});expanded=true;}
  if(s.events.some(e=>e.startsWith('collect:'))){report.collected=true;break;}
  await page.mouse.click(600,400);await page.mouse.click(900,735);
 }
 assert.ok(report.collected,'Native bonus must collect');await page.waitForTimeout(2500);await page.screenshot({path:folder+'browser-return.png'});
 const s=await page.evaluate(()=>window.__bookVisualLab.getState());assert.equal(s.pending,null);assert.equal(s.balance,Math.round(db.prepare('SELECT tokens FROM sim_accounts WHERE user_id=?').get(u.id).tokens*100));
 // A subsequent native base spin proves transition back, not merely a wire ack.
 if(s.spins<2)await page.mouse.click(900,735);await page.waitForFunction(()=>window.__bookVisualLab.getState().spins>=2,{timeout:20000});
 report.nextBaseSpin=true;
 const beforeReload=db.prepare('SELECT tokens,nonce FROM sim_accounts WHERE user_id=?').get(u.id);await page.reload();await page.waitForFunction(()=>window.__bookVisualLab?.getState().events.includes('init'),{timeout:60000});
 assert.deepEqual(db.prepare('SELECT tokens,nonce FROM sim_accounts WHERE user_id=?').get(u.id),beforeReload);assert.equal(db.prepare('SELECT COUNT(*) n FROM book_cycles WHERE user_id=? AND pending=1').get(u.id).n,0);report.reloadNoDoubleCredit=true;
 report.fsPlayed=result.fs.played;report.expansionRounds=result.rounds.filter(r=>r.featurePay>0).length;report.win=result.totalWin;report.selected=result.selected;
 assert.deepEqual(report.errors,[]);console.log(JSON.stringify({...report,states:report.states.length}));
}finally{db.close();fs.writeFileSync(folder+'browser.json',JSON.stringify(report,null,2)+'\n');await Promise.race([b.close(),new Promise(r=>setTimeout(r,5000))]);}process.exit(0);
