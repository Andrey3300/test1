// Synthetic HAR only; verifies the actual standalone Le Bandit UI/download with network offline.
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
 await p.goto(pathToFileURL(path.resolve('tools/le-bandit-har-sanitizer/index.html')).href);
 await context.setOffline(true);
 p.on('request', r => { if (!r.url().startsWith('blob:')) report.networkAfterLoad.push(r.url().split(':')[0]); });

 const row = {
  request: {
   method: 'POST',
   url: 'https://PRIVATE_HOST/api/play/bet?token=PRIVATE_QUERY',
   postData: {
    text: JSON.stringify({
     seq: 10,
     sessionUuid: 'PRIVATE_SESSION_UUID',
     bets: [{ betAmount: '100', cheatCode: 'PRIVATE_CHEAT' }],
     password: 'PRIVATE_PASSWORD'
    })
   }
  },
  response: {
   status: 200,
   content: {
    text: JSON.stringify({
     statusCode: 0,
     accountBalance: { currencyCode: 'EUR', balance: '999999' },
     playerId: 'PRIVATE_PLAYER_ID',
     name: 'PRIVATE_ALICE',
     round: {
      status: 'wfwpc',
      roundId: '999999999999999999',
      possibleActions: ['win_presentation_complete'],
      events: [
       {
        et: 2,
        etn: 'reveal',
        en: 1,
        ba: '100',
        bc: '0',
        wa: '400',
        wc: '0',
        awa: '400',
        awc: '0',
        c: {
         reelSet: 'default',
         stops: ['10', '20', '30', '40', '50', '60'],
         grid: '.-123456123456123456123456123456',
         actions: [
          { at: 'activator', data: { p: '12' } },
          { at: 'replace', data: { g: '.-@23456123456123456123456123456' } },
          { at: 'cashWin', data: { winAmount: '400', h: '100000000000000000000000000000' } }
         ]
        }
       }
      ]
     }
    })
   }
  }
 };

 await p.locator('#file').setInputFiles({
  name: 'synthetic-le-bandit.har',
  mimeType: 'application/json',
  buffer: Buffer.from(JSON.stringify({
   log: {
    entries: Array.from({ length: 600 }, (_, i) => {
     const copy = JSON.parse(JSON.stringify(row));
     const resObj = JSON.parse(copy.response.content.text);
     resObj.round.roundId = '999999999999999999_' + i;
     copy.response.content.text = JSON.stringify(resObj);
     return copy;
    })
   }
  }))
 });
 await p.waitForFunction(() => document.getElementById('status').textContent.includes('Готово'));
 assert.equal(await p.locator('#download').isDisabled(), true);
 assert.match(await p.locator('#previewNote').textContent(), /240 000/);
 assert.equal(await p.locator('#filename').textContent(), 'le-bandit-sanitized-v1.json');

 await p.locator('#secretQuery').fill('PRIVATE_PASSWORD');
 assert.match(await p.locator('#secretResult').textContent(), /0 совпадений/);

 await p.locator('#confirmed').check();
 await p.locator('#toggleFullText').click();
 assert.equal(await p.locator('#fullTextBox').isVisible(), true);
 assert.ok((await p.locator('#fullTextArea').inputValue()).includes('"le-bandit-cleaner-1"'));
 const selfDownloadPromise = p.waitForEvent('download');
 await p.locator('#saveSelfHtml').click();
 const selfDl = await selfDownloadPromise;
 assert.equal(selfDl.suggestedFilename(), 'le-bandit-har-cleaner.html');
 const selfHtml = fs.readFileSync(await selfDl.path(), 'utf8');
 assert.ok(selfHtml.includes('LeBanditHarSanitizer'));
 assert.ok(!selfHtml.includes('PRIVATE_PASSWORD'));
 const got = p.waitForEvent('download');
 await p.locator('#download').click();
 const download = await got;
 assert.equal(download.suggestedFilename(), 'le-bandit-sanitized-v1.json');
 const data = fs.readFileSync(await download.path(), 'utf8');
 const out = JSON.parse(data);
 assert.equal(out.version, 'le-bandit-cleaner-1');
 assert.equal(out.schemaRevision, 'hacksaw-le-bandit-1309-1');
 assert.equal(out.gameId, 1309);
 assert.equal(out.analytics.spins.spinRounds, 600);
 assert.equal(out.entries.length, 1200);
 assert.ok(!data.includes('PRIVATE'));
 assert.ok(!data.includes('999999999999999999'));
 assert.deepEqual(report.errors, []);
 assert.deepEqual(report.networkAfterLoad, []);
 report.passed = true;
} finally {
 await browser.close();
}
console.log('Offline Le Bandit UI/download PASS');
