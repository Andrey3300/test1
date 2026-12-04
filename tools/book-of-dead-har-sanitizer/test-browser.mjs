// Optional Chromium dependencies are supplied outside the repository.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL}from 'node:url';
import assert from 'node:assert/strict';
const modules=process.env.BROWSER_MODULES;assert.ok(modules);
const {default:chromium}=await import(pathToFileURL(path.join(modules,'@sparticuz/chromium/build/index.js'))),{chromium:pw}=await import(pathToFileURL(path.join(modules,'playwright-core/index.mjs')));
const folder='reports/book-of-dead-intake-2026-11-29/',report={network:[],errors:[],checks:[]},data=JSON.parse(fs.readFileSync('games/11-book-of-dead/offline/samples.json'));
function entry(response,commands){return {request:{url:'https://provider.invalid/server/flyp?token=PRIVATE_URL',headers:[{name:'Authorization',value:'PRIVATE_HEADER'}],postData:{text:'d=123456\r\nPRIVATE_SESSION\r\n'+commands+'\r\n'}},response:{status:200,content:{text:response}}};}
const har={log:{entries:[entry(data.init,'104'),entry(data.losses[0],'1 5 10 2'),...Array.from({length:200},()=>entry(data.bonusAll,'2 6')),entry('d=6 0\n52 999999 0 0\n','4 0')]}};
const browser=await pw.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try{
 const page=await browser.newPage({acceptDownloads:true,viewport:{width:1200,height:900}});page.on('request',r=>{if(/^https?:/.test(r.url()))report.network.push(r.url());});page.on('pageerror',e=>report.errors.push(e.message));
 await page.goto(pathToFileURL(path.resolve('tools/book-of-dead-har-sanitizer/index.html')).href);
 await page.locator('#file').setInputFiles({name:'PRIVATE_FILENAME.har',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(har))});await page.locator('#result').waitFor();
 assert.match(await page.locator('#summary').innerText(),/Book of Dead/);assert.match(await page.locator('#previewNote').innerText(),/сокращён/);assert.equal(await page.locator('#download').isDisabled(),true);
 await page.locator('#confirmed').check();const event=page.waitForEvent('download');await page.locator('#download').click();const download=await event;assert.equal(download.suggestedFilename(),'book-of-dead-sanitized.json');
 const raw=fs.readFileSync(await download.path(),'utf8'),out=JSON.parse(raw);assert.ok(raw.length>240000);assert.equal(out.entries.length,203);assert.equal(out.stats.spinFrames,2001);assert.ok(!raw.includes('PRIVATE'));assert.ok(!raw.includes('999999'));assert.equal(out.stats.rejectedRecords,0);assert.equal(out.stats.unknownRecords,0);
 report.export={entries:out.entries.length,frames:out.stats.spinFrames,characters:raw.length};report.checks.push('local file upload, all FS records, full export beyond240k preview, gated download, fixed safe filename and no credentials');
 await page.screenshot({path:folder+'cleaner-desktop.png'});await page.locator('#clear').click();assert.equal(await page.locator('#result').isHidden(),true);assert.equal(await page.locator('#download').isDisabled(),true);assert.equal(await page.locator('#preview').innerText(),'');report.checks.push('clear removes preview and disables stale download');
 await page.locator('#file').setInputFiles({name:'missing.har',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({log:{entries:[entry('','1 5 10 2')]}}))});await page.locator('#result').waitFor();assert.match(await page.locator('#warnings').innerText(),/Нет тел ответов/);assert.equal(await page.locator('#confirmed').isDisabled(),true);report.checks.push('missing response warns and cannot download a misleading gridless file');
 await page.locator('#file').setInputFiles({name:'bad.har',mimeType:'application/json',buffer:Buffer.from('PRIVATE_INVALID_JSON')});await page.waitForFunction(()=>document.getElementById('status').textContent==='Неверный JSON HAR.');assert.ok(!(await page.locator('body').innerText()).includes('PRIVATE_INVALID_JSON'));report.checks.push('JSON parse errors never echo source fragments');
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:folder+'cleaner-mobile.png'});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);report.checks.push('390px page without horizontal overflow');
 assert.deepEqual(report.network,[]);assert.deepEqual(report.errors,[]);report.passed=true;console.log(report);
}finally{fs.writeFileSync(folder+'browser.json',JSON.stringify(report,null,2));await browser.close();}
