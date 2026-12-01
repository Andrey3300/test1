// Native renderer + real HTTP/SQLite wallet E2E. Optional browser deps outside repo.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {pathToFileURL}from 'node:url';
import assert from 'node:assert/strict';
import {DatabaseSync}from 'node:sqlite';
import {fairRng}from '../lib/engines.js';
import {fallenSpin,fallenCash as cash}from '../lib/fallen21.js';
const modules=process.env.BROWSER_MODULES,site=process.env.SITE,dbPath=process.env.TEST_DB;
assert.ok(modules&&site&&new URL(site).hostname==='127.0.0.1');assert.ok(dbPath&&fs.realpathSync(dbPath).startsWith('/tmp/'));
const {default:chromium}=await import(pathToFileURL(path.join(modules,'@sparticuz/chromium/build/index.js')));
const {chromium:pw}=await import(pathToFileURL(path.join(modules,'playwright-core/index.mjs')));
const GAME='20-book-of-the-fallen',folder='reports/fallen-fix-2026-11-29/',mode=process.env.SCENARIO||'natural',output=folder+'browser-'+mode+'.json';
const username='fb_'+Date.now().toString(36),login=await(await fetch(site+'/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password:'isolated-native-test'})})).json();assert.ok(login.token);
const db=new DatabaseSync(dbPath),u=db.prepare('SELECT * FROM users WHERE username=?').get(username);db.prepare('UPDATE sim_accounts SET tokens=? WHERE user_id=?').run(1000000,u.id);
let nonce=1;
if(mode==='natural'){
 while(true){const seed=crypto.createHmac('sha256',u.server_seed).update(`fallen-v1:${u.client_seed}:${nonce}`).digest('hex');if(fallenSpin(fairRng(seed,'fallen-v1',0),2,{deferChoice:true}).pendingChoice)break;nonce++;}
 db.prepare('UPDATE sim_accounts SET nonce=? WHERE user_id=?').run(nonce-1,u.id);
}
if(mode==='resume'){const r=await fetch(site+'/api/sync/spin',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+login.token},body:JSON.stringify({game:GAME,bet:200,buy:1,purchaseType:1,requestId:'browser-resume-'+Date.now().toString(36)})});assert.equal(r.status,200);assert.equal((await r.json()).result.pendingChoice,true);}
const browser=await pw.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const report={note:'Native Chromium client + real isolated HTTP wallet. No fake outcome transport. Test sets nonce only to exercise a natural trigger; no probability inference.',mode,requests:[],errors:[],states:[]};
try{
 const page=await browser.newPage({viewport:{width:640,height:422}});
 page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error'){report.errors.push(m.text().slice(0,500));console.log('ERROR',m.text().slice(0,500));}});
 page.on('request',r=>{if(r.url().includes('/api/sync/'))report.requests.push({path:new URL(r.url()).pathname,body:r.postDataJSON()||{}});});
 await page.goto(site+'/__game/'+GAME+'/play/index.html?__token='+login.token+'&__site='+encodeURIComponent(site)+'&__game='+GAME,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__fallenVisualLab?.getState().replies>0&&typeof XT==='function',{timeout:60000});
 await page.waitForTimeout(7000);await page.mouse.click(513,285);
 await page.evaluate(()=>{XT.TriggerEvent(Vars.Evt_DataToCode_IntroClosePressed);XT.SetBool(Vars.FastPlay,true);});
 if(mode!=='resume')await page.waitForFunction(()=>XT.GetBool(Vars.CanSpin),{timeout:30000});
 await page.screenshot({path:folder+'browser-'+mode+'-start.png'});
 if(mode==='purchase')await page.evaluate(()=>{XT.GetObject(Vars.FeaturePurchase).purchaseIndex=1;});
 if(mode==='enhanced')await page.evaluate(()=>{
  const find=(o)=>{if(!o)return null;const c=o.GetComponent?.(MysterySymbolSelectorAntebet_BOF);if(c)return c;for(const t of o.transform?.children||[]){const r=find(t.gameObject);if(r)return r;}return null;};
  for(const root of globalRuntime.sceneRoots){const c=root.GetComponentInChildren(MysterySymbolSelectorAntebet_BOF);if(c){c.ActivateAntebet('3');return;}}
  throw Error('Native enhanced selector missing');
 });
 if(mode!=='resume')await page.evaluate(()=>XT.TriggerEvent(Vars.Evt_DataToCode_Pressed_Spin));
 for(let i=0;i<300;i++){
  await page.waitForTimeout(1000);
  const state=await page.evaluate(()=>({lab:window.__fallenVisualLab.getState(),canSpin:XT.GetBool(Vars.CanSpin),free:XT.GetBool(Vars.Logic_IsFreeSpin),stage:XT.GetObject(Vars.ToStageName)}));
  assert.deepEqual(state.lab.failures,[]);report.states.push({...state,lab:{...state.lab,events:state.lab.events.slice(-1)}});
  if(i%10===0){console.log('progress',i,state.lab.rounds,state.lab.replies,state.lab.pending,state.free,state.canSpin,state.stage);await page.screenshot({path:folder+'browser-'+mode+'-progress.png'});}
  if(state.lab.rounds>0&&!state.lab.pending){report.completed=true;break;}
  if(state.lab.pending?.nextAction==='doMysteryScatter')await page.mouse.click(425,225);else await page.mouse.click(320,211);
 }
 assert.equal(report.completed,true,'native cycle must collect');
 for(let i=0;i<40;i++){if(await page.evaluate(()=>!XT.GetBool(Vars.Logic_IsFreeSpin)&&XT.GetBool(Vars.CanSpin))){report.returnedToBase=true;break;}await page.mouse.click(320,211);await page.waitForTimeout(1000);}
 assert.equal(report.returnedToBase,true);await page.waitForTimeout(1500);
 for(let i=0;i<120;i++){
  await page.mouse.click(527,379);await page.waitForTimeout(1000);
  const s=await page.evaluate(()=>({lab:window.__fallenVisualLab.getState(),canSpin:XT.GetBool(Vars.CanSpin),free:XT.GetBool(Vars.Logic_IsFreeSpin)}));
  if(s.lab.rounds===2&&!s.lab.pending&&!s.free&&s.canSpin){report.nextSpinCompleted=true;break;}
  if(s.lab.pending?.nextAction==='doMysteryScatter')await page.mouse.click(320,211);
 }
 assert.equal(report.nextSpinCompleted,true);
 report.final=await page.evaluate(()=>window.__fallenVisualLab.getState());
 const account=db.prepare('SELECT * FROM sim_accounts WHERE user_id=?').get(u.id),rows=db.prepare('SELECT bet,win,feature,result_json FROM sim_spins WHERE user_id=? ORDER BY id').all(u.id);
 assert.equal(rows.length,2);assert.equal(rows[0].bet,['purchase','resume'].includes(mode)?200:mode==='enhanced'?20:2);assert.equal(report.final.balance,account.tokens);assert.equal(account.tokens,cash(1000000-rows.reduce((s,r)=>s+r.bet,0)+rows.reduce((s,r)=>s+r.win,0)));
 report.results=rows.map(r=>({cost:r.bet,win:r.win,fs:JSON.parse(r.result_json).fs,selected:JSON.parse(r.result_json).selected}));
 assert.equal(report.requests.filter(r=>r.path==='/api/sync/spin').length,mode==='resume'?1:2);assert.deepEqual(report.errors,[]);
 await page.screenshot({path:folder+'browser-'+mode+'.png'});console.log('COMPLETE',mode,report.results,report.final.balance);
}finally{fs.writeFileSync(output,JSON.stringify(report,null,2));db.close();await browser.close();}
