// Native renderer and account UI against an isolated HTTP server. No outcome mocks.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL}from 'node:url';
import assert from 'node:assert/strict';
const site=process.env.SITE,modules=process.env.BROWSER_MODULES;assert.ok(site&&new URL(site).hostname==='127.0.0.1'&&modules);
const {default:chromium}=await import(pathToFileURL(path.join(modules,'@sparticuz/chromium/build/index.js'))),{chromium:pw}=await import(pathToFileURL(path.join(modules,'playwright-core/index.mjs')));
const folder='reports/fallen-english-funding-2026-11-29/',game='20-book-of-the-fallen',report={checks:[],rules:[],errors:[]};
async function api(path,body,token){const r=await fetch(site+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});assert.equal(r.status,200,path);return r.json();}
const auth=await api('/api/auth/register',{username:'ui_'+Date.now().toString(36),password:'isolated-ui-test'}),token=auth.token;
const browser=await pw.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try{
 const page=await browser.newPage({viewport:{width:1280,height:900}});page.on('pageerror',e=>report.errors.push(e.message));
 await page.goto(site);await page.evaluate(t=>localStorage.setItem('aurum_token',t),token);await page.reload();
 await page.locator('.bal-chip').click();await page.locator('#token-history').getByText('Пополнений пока нет').waitFor();
 await page.locator('[data-token-amount="1000000"]').click();assert.equal(await page.locator('#token-amount').inputValue(),'1000000');
 await page.locator('#token-amount').fill('100000.25');await page.locator('#token-topup-form [type="submit"]').click();await page.locator('#wallet-msg.ok').waitFor();
 assert.equal((await api('/api/sim/account',undefined,token)).tokens,110000.25);await page.screenshot({path:folder+'funding-desktop.png'});
 await page.reload();await page.locator('.bal-chip').click();await page.locator('#token-history .tx').waitFor();assert.match(await page.locator('#acc-bal').innerText(),/110/);report.checks.push('UI custom100000.25 added, preset1m selectable, balance/history persist after reload');
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:folder+'funding-mobile.png'});assert.equal(await page.locator('.modal-box').evaluate(el=>{const b=el.getBoundingClientRect();return b.left>=0&&b.right<=innerWidth&&el.scrollWidth<=el.clientWidth;}),true);report.checks.push('funding dialog fits390px without internal horizontal overflow');
 // Emulate response loss AFTER the server has committed the credit, then retry.
 await page.route('**/api/sim/topup',async route=>{if(route.request().method()==='POST'){await route.fetch();await route.abort('failed');}else await route.continue();});
 await page.locator('#token-amount').fill('123.45');await page.locator('#token-topup-form [type="submit"]').click();await page.locator('#wallet-msg.bad').waitFor();assert.equal((await api('/api/sim/account',undefined,token)).tokens,110123.70);
 await page.unroute('**/api/sim/topup');await page.locator('#token-topup-form [type="submit"]').click();await page.locator('#wallet-msg.ok').waitFor();assert.equal((await api('/api/sim/account',undefined,token)).tokens,110123.70);report.checks.push('lost committed top-up response retried from UI without duplicate credit');
 await page.setViewportSize({width:1280,height:720});
 const gameUrl=site+'/__game/'+game+'/play/index.html?__token='+token+'&__site='+encodeURIComponent(site)+'&__game='+game;
 async function loaded(){await page.waitForFunction(()=>window.__fallenVisualLab?.getState().replies>0&&typeof XT==='function',{timeout:60000});await page.waitForTimeout(6000);await page.evaluate(()=>{XT.TriggerEvent(Vars.Evt_DataToCode_IntroClosePressed);XT.SetBool(Vars.FastPlay,true);});await page.waitForTimeout(1500);}
 await page.goto(gameUrl);await loaded();assert.equal(await page.evaluate(()=>UHT_CONFIG.LANGUAGE),'en');await page.mouse.click(182,674);await page.waitForTimeout(1200);
 for(let n=1;n<=7;n++){
  const labels=await page.evaluate(()=>globalRuntime.sceneRoots.flatMap(r=>r.GetComponentsInChildren(UILabel)).map(l=>({name:l.gameObject.name,text:l.text})));if(n===1)assert.ok(labels.some(l=>l.text==='GAME RULES'));assert.equal(labels.find(l=>l.name==='PageIndexLabel')?.text,n+'/7');assert.ok(!labels.some(l=>/[А-Яа-яЁё]/.test(l.text)),`English rules page${n}`);report.rules.push({page:n,labels});
  if([1,4,7].includes(n))await page.screenshot({path:folder+'rules-page-'+n+'.png'});
  if(n<7){await page.mouse.click(295,569);await page.waitForTimeout(600);}
 }
 report.checks.push('English configuration and all7 native rules pages contain no Cyrillic');
 // Pre-buy through the real API, then let the native renderer resume the real bonus.
 const buy=await api('/api/sync/spin',{game,bet:200,buy:1,purchaseType:1,requestId:'english-bonus-'+Date.now().toString(36)},token);assert.equal(buy.result.pendingChoice,true);
 await page.goto(gameUrl);await loaded();
 for(let i=0;i<200;i++){
  await page.waitForTimeout(500);const s=await page.evaluate(()=>window.__fallenVisualLab.getState());assert.deepEqual(s.failures,[]);
  if(s.pending?.phase>=6&&s.pending?.phase<=9){
   const labels=await page.evaluate(()=>globalRuntime.sceneRoots.flatMap(r=>r.GetComponentsInChildren(UILabel)).filter(l=>/Free spin|^of$/.test(l.text)).map(l=>({text:l.text,width:l.width,fontSize:l.fontSize,bounds:l.pixiObject?.getBounds?.()})));
   assert.ok(labels.some(l=>l.text==='Free spin'));report.header={phase:s.pending.phase,labels};await page.screenshot({path:folder+'free-spin-desktop.png'});
   await page.setViewportSize({width:640,height:422});await page.waitForTimeout(300);await page.screenshot({path:folder+'free-spin-small.png'});await page.setViewportSize({width:1280,height:720});break;
  }
  await page.mouse.click(s.pending?.nextAction==='doMysteryScatter'?850:640,s.pending?.nextAction==='doMysteryScatter'?380:360);
 }
 assert.ok(report.header,'reach native bonus header');report.checks.push('native English free-spin header visible beside selected symbol at1280x720 and640x422 (screenshots)');
 // Keep going to a real collect; no extra paid action is injected.
 for(let i=0;i<220;i++){
  const s=await page.evaluate(()=>window.__fallenVisualLab.getState());assert.deepEqual(s.failures,[]);if(!s.pending&&s.rounds>0){report.final={balance:s.balance,rounds:s.rounds};break;}
  await page.mouse.click(640,360);await page.waitForTimeout(500);
 }
 assert.ok(report.final,'native English bonus collects');assert.equal(report.final.balance,(await api('/api/sim/account',undefined,token)).tokens);report.checks.push('native English purchase/resume/choice/free spins/collect matches persisted token balance');
 assert.deepEqual(report.errors,[]);report.passed=true;console.log(report.checks);
}finally{fs.writeFileSync(folder+'browser.json',JSON.stringify(report,null,2));await browser.close();}
