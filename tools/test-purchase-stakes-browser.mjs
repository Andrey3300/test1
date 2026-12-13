// Real native renderer + real HTTP wallet, exclusively in an isolated /tmp DB.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL}from 'node:url';
import {execFileSync}from 'node:child_process';
import assert from 'node:assert/strict';
import {DatabaseSync}from 'node:sqlite';
const site=process.env.SITE,dbPath=process.env.TEST_DB,modules=process.env.BROWSER_MODULES;
assert.ok(site&&new URL(site).hostname==='127.0.0.1');assert.ok(dbPath&&fs.realpathSync(dbPath).startsWith('/tmp/'));assert.ok(modules);
const game=process.env.GAME||'05-sugar-rush-1000',sweet=game==='09-sweet-bonanza-1000';assert.ok(sweet||game==='05-sugar-rush-1000');
const name=sweet?'sweet':'sugar',lab='__'+name+'VisualLab',scenario=process.env.SCENARIO||'super',coin=scenario==='small'?.1:2.5,type=scenario==='regular'?0:1,cost=coin*(type?10000:2000);
const folder='reports/purchase-stakes-fix-2026-11-29/',output=folder+name+'-'+scenario+'.json';
const {default:chromium}=await import(pathToFileURL(path.join(modules,'@sparticuz/chromium/build/index.js'))),{chromium:pw}=await import(pathToFileURL(path.join(modules,'playwright-core/index.mjs')));
const username='ps_'+Date.now().toString(36),auth=await(await fetch(site+'/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password:'isolated-stake-test'})})).json();assert.ok(auth.token,JSON.stringify(auth));
const db=new DatabaseSync(dbPath),user=db.prepare('SELECT id FROM users WHERE username=?').get(username),initial=25375.43;db.prepare('UPDATE sim_accounts SET tokens=? WHERE user_id=?').run(initial,user.id);
const account=()=>db.prepare('SELECT * FROM sim_accounts WHERE user_id=?').get(user.id),rows=()=>db.prepare('SELECT bet,win,result_json FROM sim_spins WHERE user_id=? ORDER BY id').all(user.id);
const browser=await pw.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const report={game,scenario,note:'Real Chromium native controls and real isolated HTTP wallet; no scripted outcomes. Balance25375.43; target base50/super25000 unless small/regular control.',requests:[],errors:[],states:[]};
try{
 const page=await browser.newPage({viewport:{width:640,height:422}});page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,500));});
 page.on('request',r=>{if(r.url().includes('/api/sync/'))report.requests.push({path:new URL(r.url()).pathname,body:r.postDataJSON()||{}});});
 if(scenario==='baseline'){
  const source=execFileSync('git',['show','cd9e109:games/'+game+'/offline/'+name+'-bridge.js'],{encoding:'utf8'});
  await page.route('**/offline/'+name+'-bridge.js',r=>r.fulfill({body:source,contentType:'application/javascript'}));
 }
 if(scenario==='lost-response')await page.route('**/api/sync/spin',async r=>{await r.fetch();await r.abort('failed');});
 await page.goto(site+'/__game/'+game+'/play/index.html?__token='+auth.token+'&__site='+encodeURIComponent(site)+'&__game='+game,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(lab=>window[lab]?.getState().replies>0&&typeof XT==='function',lab,{timeout:60000});await page.waitForTimeout(6000);
 await page.evaluate(()=>{XT.TriggerEvent(Vars.Evt_DataToCode_IntroClosePressed);XT.SetBool(Vars.FastPlay,true);});await page.waitForFunction(()=>XT.GetBool(Vars.CanSpin),{timeout:30000});
 report.nativeStake=await page.evaluate(coin=>{
  let n=0;while(CoinManager.GetNextBet()<coin-1e-9&&n++<200)CoinManager.instance.SetSmartBet(true,true);
  return {coin:CoinManager.GetNextBet(),base:CoinManager.GetNextTotalBet(),levels:XT.GetInt(Vars.NumberOfBetLevels),denominations:CoinManager.computedCoinValues};
 },coin);assert.ok(Math.abs(report.nativeStake.coin-coin)<1e-8);assert.equal(report.nativeStake.base,coin*20);
 if(scenario==='declined')db.prepare('UPDATE sim_accounts SET tokens=0 WHERE user_id=?').run(user.id);
 const before=account();await page.evaluate(type=>{XT.GetObject(Vars.FeaturePurchase).purchaseIndex=type;XT.TriggerEvent(Vars.Evt_DataToCode_Pressed_Spin);},type);
 if(['baseline','declined','lost-response'].includes(scenario)){
  if(scenario==='baseline')await page.waitForFunction(lab=>window[lab].getState().failures.length>0,lab,{timeout:15000});
  else await page.waitForSelector('#local-game-request-error',{timeout:15000});
  report.final=await page.evaluate(lab=>window[lab].getState(),lab);report.wallet=account().tokens;
  if(scenario==='baseline'){assert.match(report.final.failures[0],/Unsupported local test stake/);assert.equal(rows().length,0);assert.equal(report.requests.filter(r=>r.path==='/api/sync/spin').length,0);report.reproduced=true;}
  else{
   report.visibleError=await page.locator('#local-game-request-error').innerText();assert.match(report.visibleError,/Do not buy again before checking your balance/);assert.equal(report.requests.filter(r=>r.path==='/api/sync/spin').length,1);
   if(scenario==='declined'){assert.equal(rows().length,0);assert.equal(account().nonce,before.nonce);assert.equal(report.wallet,0);}
   else{assert.equal(rows().length,1);assert.equal(rows()[0].bet,cost);assert.equal(report.wallet,Math.round((initial-cost+rows()[0].win)*100)/100);}
   await page.screenshot({path:output.replace('.json','-error.png')});await page.locator('#local-game-request-error button').click();await page.waitForFunction(lab=>window[lab]?.getState().replies>0,lab,{timeout:30000});
   assert.equal(rows().length,scenario==='declined'?0:1);assert.equal(report.requests.filter(r=>r.path==='/api/sync/spin').length,1);report.reloadNoExtraDebit=true;
  }
 }else{
  for(let i=0;i<300;i++){
   await page.waitForTimeout(900);const s=await page.evaluate(lab=>({lab:window[lab].getState(),free:XT.GetBool(Vars.Logic_IsFreeSpin),canSpin:XT.GetBool(Vars.CanSpin)}),lab);
   assert.deepEqual(s.lab.failures,[]);report.states.push({...s,lab:{...s.lab,events:s.lab.events.slice(-1)}});if(i%15===0)console.log(name,scenario,i,s.lab.spins,s.lab.pending?.phase);
   if(s.lab.spins===1&&!s.lab.pending){report.completed=true;break;}await page.mouse.click(320,211);
  }
  assert.equal(report.completed,true,'native purchase must collect');
  for(let i=0;i<40;i++){if(await page.evaluate(()=>!XT.GetBool(Vars.Logic_IsFreeSpin)&&XT.GetBool(Vars.CanSpin))){report.returnedToBase=true;break;}await page.mouse.click(320,211);await page.waitForTimeout(900);}assert.equal(report.returnedToBase,true);
  await page.waitForTimeout(1500);
  for(let i=0;i<180;i++){
   await page.mouse.click(527,379);await page.waitForTimeout(900);const s=await page.evaluate(lab=>({lab:window[lab].getState(),free:XT.GetBool(Vars.Logic_IsFreeSpin),canSpin:XT.GetBool(Vars.CanSpin)}),lab);
   assert.deepEqual(s.lab.failures,[]);if(s.lab.spins===2&&!s.lab.pending&&!s.free&&s.canSpin){report.nextNormalSpinCompleted=true;break;}await page.mouse.click(320,211);
  }
  assert.equal(report.nextNormalSpinCompleted,true);assert.equal(rows().length,2);assert.equal(rows()[0].bet,cost);assert.equal(rows()[1].bet,coin*20);
  report.final=await page.evaluate(lab=>window[lab].getState(),lab);report.wallet=account().tokens;assert.equal(report.final.balance,report.wallet);
  assert.equal(report.requests.filter(r=>r.path==='/api/sync/spin').length,2);assert.deepEqual(report.errors,[]);
  report.results=rows().map(r=>({cost:r.bet,win:r.win,fs:JSON.parse(r.result_json).fs}));
 }
 await page.screenshot({path:output.replace('.json','.png')});report.passed=true;console.log('PASS',name,scenario,report.results||report.reloadNoExtraDebit||report.reproduced);
}finally{fs.writeFileSync(output,JSON.stringify(report,null,2));db.close();await browser.close();}
