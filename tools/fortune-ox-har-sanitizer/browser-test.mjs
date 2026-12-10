// Synthetic HAR only; verifies the actual standalone Fortune Ox UI/download with network offline.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const modules = process.env.BROWSER_MODULES;
assert.ok(modules, 'BROWSER_MODULES env var required for Playwright Chromium verification');
const { default: c } = await import(pathToFileURL(path.join(modules, '@sparticuz/chromium/build/index.js')));
const { chromium } = await import(pathToFileURL(path.join(modules, 'playwright-core/index.mjs')));
const browser = await chromium.launch({ executablePath: await c.executablePath(), args: c.args, headless: true });
const report = { errors: [], networkAfterLoad: [], passed: false };

try {
 const context = await browser.newContext({ acceptDownloads: true });
 const p = await context.newPage({ viewport: { width: 1200, height: 960 } });
 p.on('pageerror', e => report.errors.push(e.message));
 await p.goto(pathToFileURL(path.resolve('tools/fortune-ox-har-sanitizer/index.html')).href);
 await context.setOffline(true);
 p.on('request', r => { if (!r.url().startsWith('blob:')) report.networkAfterLoad.push(r.url().split(':')[0]); });

 const si = {
  sid: '999999999999999999',
  psid: '999999999999999999',
  cs: 0.3,
  ml: 2,
  tb: 6,
  rl: [2, 2, 7, 99, 6, 5, 7, 5, 3, 3, 5, 99],
  tw: 4.8,
  rf: false,
  rtf: false,
  fs: false,
  rc: 0,
  im: false,
  itw: true,
  wc: 2,
  fstc: { 1: 1 },
  wp: { 7: [1, 6, 10] },
  lw: { 7: 4.8 },
  bl: 12345,
  atk: 'PRIVATE_TOKEN',
  wk: 'PRIVATE_WALLET_KEY',
  password: 'PRIVATE_PASSWORD'
 };
 const row = {
  request: {
   url: 'https://PRIVATE_HOST/game-api/fortune-ox/v4/Spin?atk=PRIVATE_QUERY',
   postData: { text: JSON.stringify({ cs: 0.3, ml: 2, atk: 'PRIVATE_REQUEST', wk: 'PRIVATE_WK' }) }
  },
  response: { status: 200, content: { text: JSON.stringify({ dt: { si } }) } }
 };

 await p.locator('#file').setInputFiles({
  name: 'synthetic.har',
  mimeType: 'application/json',
  buffer: Buffer.from(JSON.stringify({ log: { entries: Array(1000).fill(row) } }))
 });
 await p.waitForFunction(() => document.getElementById('status').textContent.includes('Готово'));
 assert.equal(await p.locator('#download').isDisabled(), true);
 assert.match(await p.locator('#previewNote').textContent(), /240 000/);
 assert.equal(await p.locator('#filename').textContent(), 'fortune-ox-sanitized-v1.json');

 await p.locator('#secretQuery').fill('PRIVATE_PASSWORD');
 assert.match(await p.locator('#secretResult').textContent(), /0 совпадений/);

 await p.locator('#confirmed').check();
 const got = p.waitForEvent('download');
 await p.locator('#download').click();
 const download = await got;
 assert.equal(download.suggestedFilename(), 'fortune-ox-sanitized-v1.json');
 const data = fs.readFileSync(await download.path(), 'utf8');
 const out = JSON.parse(data);
 assert.equal(out.version, 'fortune-ox-cleaner-1');
 assert.equal(out.schemaRevision, 'native-api-ox-1');
 assert.equal(out.gameId, 98);
 assert.equal(out.stats.gridReplies, 1000);
 assert.equal(out.entries.length, 2000);
 assert.ok(!data.includes('PRIVATE'));
 assert.ok(!data.includes('999999999999999999'));
 assert.deepEqual(report.errors, []);
 assert.deepEqual(report.networkAfterLoad, []);
 report.passed = true;
} finally {
 await browser.close();
}
console.log('Offline Fortune Ox UI/download PASS');
