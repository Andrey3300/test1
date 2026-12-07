// Synthetic HAR only; verifies the actual standalone UI/download with network offline.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const modules = process.env.BROWSER_MODULES;
assert.ok(modules, 'BROWSER_MODULES env required');
const { default: c } = await import(pathToFileURL(path.join(modules, '@sparticuz/chromium/build/index.js')));
const { chromium } = await import(pathToFileURL(path.join(modules, 'playwright-core/index.mjs')));
const browser = await chromium.launch({ executablePath: await c.executablePath(), args: c.args, headless: true });
const report = { errors: [], networkAfterLoad: [], passed: false };
const mockSrc = fs.readFileSync('games/07-fortune-rabbit-ka/rabbit-mock-data.js', 'utf8');
const fx = new Function('window', mockSrc + '\nreturn window.__KA_RABBIT_FIXTURES;')({});
const startReq = { un: 'PRIVATE_USER', pn: 'x', ak: 'PRIVATE_KEY', gn: 'FortuneRabbit', loc: 'ru-RU', to: 'PRIVATE_TOKEN', cr: 'RUB', gm: 0, tb: 'PRIVATE', mi: -1, mc: 1 };
const spinReq = () => ({ gn: 'FortuneRabbit', sel: 5, sid: 'PRIVATE_SID', cps: 2, atb: 0, dn: 0.01, psp: 'PRIVATE_PSP' });
const startBody = () => ({ ...structuredClone(fx.start), bl: 1000000, un: 'PRIVATE', si: 'PRIVATE', lgn: 'Fortune Rabbit Lock 2 Spin' });
function entry(body, { reqData, path, status = 200 } = {}) {
  const e = { request: { method: 'POST', url: 'https://PRIVATE_HOST' + path } };
  if (reqData !== undefined) e.request.postData = { text: JSON.stringify(reqData) };
  e.response = { status, content: { mimeType: 'application/json', text: JSON.stringify(body) } };
  return e;
}
const coin = fx.features.coin.map(f => entry(f, { reqData: spinReq(), path: '/kaga/ftg_1010/command/spin' }));
const spins = Array.from({ length: 200 }, (_, i) => entry(fx.spins[i % fx.spins.length], { reqData: spinReq(), path: '/kaga/ftg_1010/command/spin' }));
const full = [
  entry(startBody(), { reqData: startReq, path: '/kaga/ftg_1010/rmp/startGame' }),
  entry(fx.start.sgr, { reqData: { gn: 'FortuneRabbit', lbi: 0 }, path: '/kaga/ftg_1010/command/selectGame' }),
  ...coin, ...spins,
];
try {
  const context = await browser.newContext({ acceptDownloads: true });
  const p = await context.newPage({ viewport: { width: 1100, height: 900 } });
  p.on('pageerror', e => report.errors.push(e.message));
  await p.goto(pathToFileURL(path.resolve('tools/fortune-rabbit-ka-har-sanitizer/index.html')).href);
  await context.setOffline(true);
  p.on('request', r => { if (!r.url().startsWith('blob:')) report.networkAfterLoad.push(r.url().split(':')[0]); });
  await p.locator('#file').setInputFiles({ name: 'synthetic.har', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ log: { entries: full } })) });
  await p.waitForFunction(() => document.getElementById('status').textContent.includes('Готово'));
  assert.equal(await p.locator('#download').isDisabled(), true);
  assert.match(await p.locator('#previewNote').textContent(), /сокращён/);
  assert.equal(await p.locator('#filename').textContent(), 'fortune-rabbit-ka-sanitized.json');
  await p.locator('#confirmed').check();
  const got = p.waitForEvent('download');
  await p.locator('#download').click();
  const download = await got;
  assert.equal(download.suggestedFilename(), 'fortune-rabbit-ka-sanitized.json');
  const data = fs.readFileSync(await download.path(), 'utf8');
  const out = JSON.parse(data);
  assert.equal(out.version, 'fortune-rabbit-ka-cleaner-1');
  assert.equal(out.nativeGame, 'FortuneRabbit');
  assert.equal(out.stats.gridReplies, coin.length + spins.length);
  assert.equal(out.entries.length, full.length * 2);
  assert.ok(data.length > 240000);
  assert.ok(!data.includes('PRIVATE'));
  assert.ok(!data.includes('1000000'));
  report.offlineDownload = { grids: out.stats.gridReplies, rows: out.entries.length, untruncated: true, noOriginalSecrets: true };
  await p.locator('#clear').click();
  assert.equal(await p.locator('#result').isHidden(), true);
  // Zero-grid diagnostic
  await p.locator('#file').setInputFiles({ name: 'diag.har', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ log: { entries: [entry(startBody(), { reqData: startReq, path: '/kaga/ftg_1010/rmp/startGame' }), entry(fx.start.sgr, { reqData: { gn: 'FortuneRabbit', lbi: 0 }, path: '/kaga/ftg_1010/command/selectGame' })] } })) });
  await p.waitForFunction(() => document.getElementById('filename').textContent === 'fortune-rabbit-ka-diagnostic.json');
  report.zeroGridDiagnostic = true;
  // Broken file safe
  await p.locator('#clear').click();
  await p.locator('#file').setInputFiles({ name: 'broken.har', mimeType: 'application/json', buffer: Buffer.from('{PRIVATE_BROKEN') });
  await p.waitForFunction(() => document.getElementById('status').textContent.includes('Неверный'));
  assert.ok(!(await p.locator('body').innerText()).includes('PRIVATE'));
  report.badFileSafe = true;
  await p.screenshot({ path: 'reports/fortune-rabbit-ka-cleaner/page.png', fullPage: true });
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.networkAfterLoad, []);
  report.passed = true;
} finally {
  fs.mkdirSync('reports/fortune-rabbit-ka-cleaner', { recursive: true });
  fs.writeFileSync('reports/fortune-rabbit-ka-cleaner/browser.json', JSON.stringify(report, null, 2) + '\n');
  await browser.close();
}
console.log('Offline UI/download PASS');
