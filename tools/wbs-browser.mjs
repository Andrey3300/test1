// Native canvas presentation for Wild Bounty Showdown (game 135).
// Outcome search is restricted to a disposable /tmp DB.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { WBS, wbsDraw } from '../lib/wbs21.js';
import { fairRng } from '../lib/engines.js';

const modules = process.env.BROWSER_MODULES;
const site = process.env.TEST_SITE || 'http://127.0.0.1:18935';
const file = process.env.TEST_DB;
assert.ok(modules && file?.startsWith('/tmp/'));

const { default: c } = await import(pathToFileURL(path.join(modules, '@sparticuz/chromium/build/index.js')));
const { chromium } = await import(pathToFileURL(path.join(modules, 'playwright-core/index.mjs')));
const db = new DatabaseSync(file);
db.exec('PRAGMA busy_timeout=10000');

const folder = 'reports/wild-bounty-model/';
const report = { errors: [], httpErrors: [], external: [], scenarios: [] };
fs.mkdirSync(folder, { recursive: true });

const username = 'wbsb_' + Date.now().toString(36);
const auth = await (await fetch(site + '/api/auth/register', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username, password: 'isolated-test' }),
})).json();
assert.ok(auth.token);

const user = db.prepare('SELECT id,client_seed FROM users WHERE username=?').get(username);
const stake = { coin: 0.3, level: 2, bet: 12 };
const ldLibraryPath = ['/tmp/al2023/lib', '/tmp', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const browser = await chromium.launch({
  executablePath: await c.executablePath(),
  args: c.args,
  headless: true,
  env: { ...process.env, LD_LIBRARY_PATH: ldLibraryPath },
});

try {
  const p = await browser.newPage({ viewport: { width: 1100, height: 850 }, locale: 'en-US' });
  p.on('pageerror', e => report.errors.push(e.message));
  p.on('response', r => {
    if (r.status() >= 400) report.httpErrors.push({ path: new URL(r.url()).pathname, status: r.status() });
  });
  p.on('request', r => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith(site + '/')) {
      report.external.push(new URL(r.url()).origin);
    }
  });

  const rotate = s => '03' + s.replace(/[a-z]/gi, ch => {
    const n = ch.charCodeAt(0);
    const a = n >= 97 ? 97 : 65;
    return String.fromCharCode(a + (n - a + 3) % 26);
  }).replace(/\./g, '=');
  const host = new URL(site).host;
  const q = new URLSearchParams({
    ot: 'offline-lab',
    l: 'en',
    btt: '2',
    ao: rotate(host),
    or: rotate(host),
    __token: auth.token,
    __game: WBS,
    __site: site,
    __hv: 'offline',
    __sv: '010601offline',
  });
  const url = site + '/__game/' + WBS + '/135/index.html?' + q;

  async function launch() {
    await p.goto(url);
    const startBtn = p.locator('text=GET STARTED');
    await startBtn.waitFor({ timeout: 60000 });
    const box = await startBtn.boundingBox();
    await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { delay: 60 });
    await p.waitForTimeout(12000);
    assert.deepEqual(await p.evaluate(() => window.__wildBountyVisualLab.getState().failures), []);
  }

  function seedFor(label, accept) {
    const nonce = db.prepare('SELECT nonce FROM sim_accounts WHERE user_id=?').get(user.id).nonce + 1;
    for (let i = 0; i < 400000; i++) {
      const seed = 'wbs-browser-' + label + '-' + i;
      const h = crypto.createHmac('sha256', seed).update(`wbs-v1:${user.client_seed}:${nonce}`).digest('hex');
      const r = wbsDraw(fairRng(h, 'wbs-v1', 0), stake);
      if (accept(r)) {
        db.prepare('UPDATE users SET server_seed=? WHERE id=?').run(seed, user.id);
        return { r, nonce };
      }
    }
    throw Error('No seed for ' + label);
  }

  await launch();

  const choices = [
    ['loss', r => !r.fs && !r.totalWin && r.nativeReplies.length === 1],
    ['gold-cascade', r => !r.fs && r.totalWin > 0 && r.nativeReplies.length === 3 && r.nativeReplies.some(x => x.fields[114]?.length > 0)],
    ['multi-cascade', r => !r.fs && r.nativeReplies.length >= 4 && r.nativeReplies.some(x => x.fields[109] >= 4)],
    ['free-spins', r => r.fs && r.nativeReplies.length >= 13 && r.nativeReplies.length <= 16],
    ['pending-reload', r => !r.fs && r.nativeReplies.length >= 3],
  ];

  for (const [label, accept] of choices.filter(([lbl]) => !process.env.SCENARIOS || process.env.SCENARIOS.split(',').includes(lbl))) {
    const { r, nonce } = seedFor(label, accept);
    assert.equal(nonce, report.scenarios.length + 1, 'Unexpected extra paid spin');
    const old = await p.evaluate(() => window.__wildBountyVisualLab.getState());
    let gated = null;
    if (label === 'pending-reload') {
      await p.route('**/api/sync/wbs/step', route => { gated = route; });
    }
    await p.mouse.click(550, 765, { delay: 60 });
    await p.waitForFunction(
      n => window.__wildBountyVisualLab.getState().spins > n || window.__wildBountyVisualLab.getState().failures.length,
      old.spins,
      { timeout: 25000 }
    ).catch(async e => {
      await p.screenshot({ path: '/tmp/wbs-browser-failure.png' });
      console.log('BODY', await p.locator('body').innerText());
      throw e;
    });

    if (label === 'pending-reload') {
      for (let w = 0; w < 80 && !gated; w++) await p.waitForTimeout(250);
      assert.ok(gated, 'Native client should request cascade/FS step');
      const pending = db.prepare('SELECT * FROM wbs_cycles WHERE user_id=? AND pending=1').get(user.id);
      assert.ok(pending);
      const balance = db.prepare('SELECT tokens FROM sim_accounts WHERE user_id=?').get(user.id).tokens;
      await gated.abort();
      await p.unroute('**/api/sync/wbs/step');
      await launch();
      assert.equal(db.prepare('SELECT nonce FROM sim_accounts WHERE user_id=?').get(user.id).nonce, nonce);
      assert.equal(db.prepare('SELECT tokens FROM sim_accounts WHERE user_id=?').get(user.id).tokens, balance);
      report.pendingReload = { sameCycle: true, noNewDebit: true, sameBalance: true };
    }

    await p.waitForFunction(() => {
      const s = window.__wildBountyVisualLab.getState();
      return !s.pending || s.failures.length;
    }, undefined, { timeout: 240000 }).catch(async e => {
      await p.screenshot({ path: '/tmp/wbs-browser-failure.png' });
      console.log('STUCK', await p.evaluate(() => window.__wildBountyVisualLab.getState()));
      console.log('BODY', await p.locator('body').innerText());
      throw e;
    });

    // Wait for cascades/FS/win-banner presentation before dismissing
    await p.waitForTimeout(r.fs ? 6500 : r.totalWin ? 6000 : 3000);
    const state = await p.evaluate(() => window.__wildBountyVisualLab.getState());
    console.log(label, state);
    assert.deepEqual(state.failures, []);
    assert.equal(state.pending, false);

    const row = db.prepare('SELECT * FROM sim_spins WHERE user_id=? ORDER BY id DESC LIMIT 1').get(user.id);
    const saved = JSON.parse(row.result_json);
    assert.equal(row.nonce, nonce);
    assert.equal(row.win, r.totalWin);
    assert.deepEqual(saved.nativeReplies.map(x => x.fields[53]), r.nativeReplies.map(x => x.fields[53]));
    assert.equal(state.balance, db.prepare('SELECT tokens FROM sim_accounts WHERE user_id=?').get(user.id).tokens);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM sim_spins WHERE user_id=? AND nonce=?').get(user.id, nonce).n, 1);

    await p.screenshot({ path: folder + label + '.png' });
    report.scenarios.push({
      label,
      bet: row.bet,
      win: row.win,
      frames: r.nativeReplies.length,
      fs: r.fs ? { awarded: r.fs.awarded, played: r.fs.played } : null,
      state,
    });

    // Dismiss any big-win (center) or FS TotalWin COLLECT button (550, 602) before next spin
    for (const [cx, cy] of [[550, 450], [550, 602], [550, 602], [550, 450]]) {
      await p.mouse.click(cx, cy, { delay: 60 });
      await p.waitForTimeout(1800);
    }
    assert.equal(
      db.prepare('SELECT nonce FROM sim_accounts WHERE user_id=?').get(user.id).nonce,
      nonce,
      'Overlay dismissal must not trigger a paid spin'
    );
  }

  const nonce = db.prepare('SELECT nonce FROM sim_accounts WHERE user_id=?').get(user.id).nonce;
  const balance = await p.evaluate(() => window.__wildBountyVisualLab.getState().balance);
  await launch();
  assert.equal(db.prepare('SELECT nonce FROM sim_accounts WHERE user_id=?').get(user.id).nonce, nonce);
  assert.equal(await p.evaluate(() => window.__wildBountyVisualLab.getState().balance), balance);
  report.finishedReload = { noDebit: true, sameBalance: true };
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.external, []);
  assert.deepEqual(report.httpErrors, []);
  report.passed = true;
} finally {
  fs.writeFileSync(folder + 'browser.json', JSON.stringify(report, null, 2) + '\n');
  db.close();
  await browser.close();
}
