// Native-client smoke: deterministic fake transport, real renderer/controls.
// SITE=http://127.0.0.1:18880 SPLASH_BROWSER_MODULES=/tmp/splash-browser/node_modules node tools/test-splash-browser.mjs
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL}from 'node:url';
import assert from 'node:assert/strict';
// Optional browser dependencies live outside the repo, never in production.
const modules=process.env.SPLASH_BROWSER_MODULES;assert.ok(modules,'SPLASH_BROWSER_MODULES must point to optional node_modules');
const {default:chromium}=await import(pathToFileURL(path.join(modules,'@sparticuz/chromium/build/index.js')));
const {chromium:pw}=await import(pathToFileURL(path.join(modules,'playwright-core/index.mjs')));
import {engine21Spin,mulberry32}from '../lib/engine21.js';
import {bonus21Options}from '../lib/bonus21.js';
import {normRounds}from '../lib/protocol21.js';
import {splashScenario}from './splash-scenarios.mjs';
const scenario=process.env.SCENARIO;
if(scenario)assert.ok(['features','cap','down-retrigger','reference'].includes(scenario));
const site=process.env.SITE;assert.ok(site&&new URL(site).hostname==='127.0.0.1','Explicit loopback static SITE required');
const output=process.env.OUTPUT||'reports/splash-refinement-2026-11-29/browser.json';
const purchaseType=Number(process.env.PURCHASE_TYPE??0);assert.equal(purchaseType,0);
const browser=await pw.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const report={note:'Native Chromium client with deterministic fake authoritative transport; no real wallet.',requests:[],errors:[],states:[]};
let balance=1000000,id=0;const rng=mulberry32(Number(process.env.SEED||26));
try{
 const page=await browser.newPage({viewport:{width:640,height:422}});
 page.on('pageerror',e=>{report.errors.push(e.message);console.log('PAGEERROR',e.message)});
 page.on('console',msg=>{if(msg.type()==='error'){report.errors.push(msg.text().slice(0,600));console.log('CONSOLE',msg.text().slice(0,600))}});
 await page.route('**/api/sync/**',async route=>{
  const req=route.request(),body=req.postDataJSON()||{};report.requests.push({path:new URL(req.url()).pathname,body});let response;
  if(req.url().includes('/start'))response={balance,k:1};
  else if(req.url().includes('/settle'))response={balance};
  else if(req.url().includes('/spin')){
   const p=bonus21Options('06-big-bass-splash',body.bet,!!body.buy,body.purchaseType,body.ante),r=id===0&&scenario?splashScenario(scenario,p.stake):engine21Spin('06-big-bass-splash',rng,p.stake,p.options);
   balance=Math.round((balance-body.bet+r.totalWin)*100)/100;
   response={id:++id,balance,win:r.totalWin,fs:!!r.fs,rounds:normRounds(r),k:r.totalWin/body.bet};
   (report.results??=[]).push({cost:body.bet,win:r.totalWin,fs:r.fs});
  }else throw Error('Unexpected route');
  await route.fulfill({json:response});
 });
 await page.goto(site+'/play/index.html?__token=test&__site='+encodeURIComponent(site)+'&__game=06-big-bass-splash',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__bassVisualLab?.getState().replies>0&&typeof XT==='function',{timeout:30000});
 await page.waitForTimeout(7000);await page.mouse.click(513,285);
 await page.evaluate(()=>{XT.TriggerEvent(Vars.Evt_DataToCode_IntroClosePressed);XT.SetBool(Vars.FastPlay,true);});
 await page.waitForFunction(()=>XT.GetBool(Vars.CanSpin),{timeout:30000});
 console.log('pre',await page.evaluate(()=>({canSpin:XT.GetBool(Vars.CanSpin),feature:XT.GetObject(Vars.FeaturePurchase),state:window.__bassVisualLab.getState()})));
 await page.evaluate(type=>{XT.GetObject(Vars.FeaturePurchase).purchaseIndex=type;XT.TriggerEvent(Vars.Evt_DataToCode_Pressed_Spin);},['down-retrigger','reference'].includes(scenario)?-2:purchaseType);
 for(let i=0;i<600;i++){
  await page.waitForTimeout(1500);
  const state=await page.evaluate(()=>({lab:window.__bassVisualLab.getState(),canSpin:XT.GetBool(Vars.CanSpin),free:XT.GetBool(Vars.Logic_IsFreeSpin)}));
  assert.deepEqual(state.lab.failures,[],'bridge must not fail silently');
  report.states.push({...state,lab:{...state.lab,events:state.lab.events.slice(-1)}});if(i%15===0)await page.screenshot({path:output.replace(/\.json$/,'.png')});if(i%5===0)console.log('progress',i,state.lab.spins,state.lab.replies,state.lab.pending,state.free,state.canSpin);
  if(state.lab.spins>0&&!state.lab.pending){report.completed=true;break;}
  await page.mouse.click(320,211);

 }
 assert.equal(report.completed,true,'native purchase must finish and collect');
 // Close the real result overlay with ordinary pointer input, then verify the
 // next normal paid spin. pending=null alone is not proof of a usable UI.
 for(let i=0;i<50;i++){
  const ready=await page.evaluate(()=>!XT.GetBool(Vars.Logic_IsFreeSpin)&&XT.GetBool(Vars.CanSpin));
  if(ready){report.returnedToBase=true;break;}
  await page.mouse.click(320,211);await page.waitForTimeout(1200);
 }
 assert.equal(report.returnedToBase,true,'native UI must exit FS');
 // CanSpin can become true before the completion overlay releases input.
 // Use the actual spin button and retry only while no next paid cycle exists.
 await page.waitForTimeout(1500);await page.mouse.click(527,379);
 for(let i=0;i<600;i++){
  await page.waitForTimeout(1200);
  const state=await page.evaluate(()=>({lab:window.__bassVisualLab.getState(),canSpin:XT.GetBool(Vars.CanSpin),free:XT.GetBool(Vars.Logic_IsFreeSpin)}));
  if(state.lab.spins===2&&!state.lab.pending&&!state.free&&state.canSpin){report.nextNormalSpinCompleted=true;break;}
  if(state.lab.spins===1&&!state.free&&state.canSpin){report.nextSpinPointerRetry=true;await page.mouse.click(527,379);}else await page.mouse.click(320,211);
 }
 assert.equal(report.nextNormalSpinCompleted,true,'next native normal spin must complete');
 assert.equal(report.requests.filter(r=>r.path.includes('/spin')).length,2,'one debit per paid cycle');
 assert.equal(report.requests.filter(r=>r.path.includes('/spin'))[1].body.buy,0);
 assert.deepEqual(report.errors,[]);
 await page.screenshot({path:output.replace(/\.json$/,'.png')});
 report.final=await page.evaluate(()=>window.__bassVisualLab.getState());
 assert.equal(report.final.balance,balance);assert.deepEqual(report.final.failures,[]);console.log('COMPLETE',report.completed,report.results,report.final);
}finally{fs.writeFileSync(output,JSON.stringify(report,null,2));await browser.close();}
