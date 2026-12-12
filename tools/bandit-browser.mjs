// Native WebGL/UI browser verification for Le Bandit (1309).
// Outcome search is restricted to a disposable /tmp DB.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { BANDIT, banditDraw } from '../lib/bandit21.js';
import { fairRng } from '../lib/engines.js';

const modules = process.env.BROWSER_MODULES;
const site = process.env.TEST_SITE || 'http://127.0.0.1:18917';
const file = process.env.TEST_DB;
assert.ok(modules && file?.startsWith('/tmp/'));

const { default: c } = await import(pathToFileURL(path.join(modules, '@sparticuz/chromium/build/index.js')));
const { chromium } = await import(pathToFileURL(path.join(modules, 'playwright-core/index.mjs')));
const db = new DatabaseSync(file);
db.exec('PRAGMA busy_timeout=10000');

const folder = 'reports/le-bandit-model/';
const report = { errors: [], httpErrors: [], external: [], scenarios: [] };
fs.mkdirSync(folder, { recursive: true });

const username = 'banditb_' + Date.now().toString(36);
const auth = await (await fetch(site + '/api/auth/register', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username, password: 'isolated-test' }),
})).json();
assert.ok(auth.token);

const user = db.prepare('SELECT id,client_seed FROM users WHERE username=?').get(username);
const stake = { betAmount: 200 };
const ldLibraryPath = ['/tmp/al2023/lib', '/tmp', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const args = Array.from(new Set([...c.args, '--enable-webgl', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader']));
const browser = await chromium.launch({
  executablePath: await c.executablePath(),
  args,
  headless: true,
  env: { ...process.env, LD_LIBRARY_PATH: ldLibraryPath },
});

try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 }, locale: 'ru-RU' });
  p.on('pageerror', e => report.errors.push(e.message));
  p.on('response', r => {
    if (r.status() >= 400) report.httpErrors.push({ path: new URL(r.url()).pathname, status: r.status() });
  });
  p.on('request', r => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith(site + '/')) {
      report.external.push(new URL(r.url()).origin);
    }
  });

  const url = `${site}/__game/${BANDIT}/game.html?__token=${encodeURIComponent(auth.token)}&__site=${encodeURIComponent(site)}&__game=${BANDIT}`;

  async function launch() {
    await p.goto(url);
    const waitFrame = async () => {
      for (let i = 0; i < 60; i++) {
        const gf = p.frames().find(f => f.url().includes('1309'));
        if (gf) {
          const ready = await gf.evaluate(() => Boolean(document.getElementById('webgl') && window.__banditVisualLab)).catch(() => false);
          if (ready) return gf;
        }
        await p.waitForTimeout(300);
      }
      throw Error('Le Bandit game frame did not initialize');
    };
    const gf = await waitFrame();
    await p.waitForTimeout(4500);
    // Dismiss pre-splash / intro splash if PlaceBetBtn is not yet visible
    for (let attempt = 0; attempt < 8; attempt++) {
      const idle = await gf.evaluate(() => Boolean(document.getElementById('PlaceBetBtn')?.offsetParent)).catch(() => false);
      if (idle) break;
      const preBtn = gf.locator('#PreSplashClose');
      if (await preBtn.isVisible().catch(() => false)) {
        await preBtn.click().catch(() => {});
      }
      await p.mouse.click(640, 580, { delay: 60 });
      await p.waitForTimeout(1200);
    }
    await gf.waitForFunction(() => Boolean(window.__banditVisualLab), undefined, { timeout: 30000 });
    assert.deepEqual(await gf.evaluate(() => window.__banditVisualLab.getState().failures), []);
    return gf;
  }

  function seedFor(label, accept, opts = stake) {
    const nonce = db.prepare('SELECT nonce FROM sim_accounts WHERE user_id=?').get(user.id).nonce + 1;
    for (let i = 0; i < 50000; i++) {
      const seed = 'bandit-browser-' + label + '-' + i;
      const h = crypto.createHmac('sha256', seed).update(`bandit-v1:${user.client_seed}:${nonce}`).digest('hex');
      const r = banditDraw(fairRng(h, 'bandit-v1', 0), opts);
      if (accept(r)) {
        db.prepare('UPDATE users SET server_seed=? WHERE id=?').run(seed, user.id);
        return { r, nonce };
      }
    }
    throw Error('No seed for ' + label);
  }

  let gf = await launch();

  const choices = [
    ['loss', r => !r.fs && !r.totalWin && r.events.length === 1, stake, 'spin'],
    ['cascade-win', r => !r.fs && r.totalWin > 0 && r.events.length >= 2 && !r.events.some(e => e.c?.actions?.some(a => a.at === 'activator')), stake, 'spin'],
    ['rainbow', r => !r.fs && r.totalWin > 0 && r.events.some(e => e.c?.actions?.some(a => a.at === 'mult' || a.at === 'collect')), stake, 'spin'],
    ['buy-free-spins', r => r.fs && r.fs.kind === 'fs_consume' && r.fs.awarded === 8 && r.totalWin > 0, { betAmount: 200, buyBonus: 'fs_consume' }, 'buy-fs_consume'],
    ['pending-reload', r => !r.fs && r.totalWin > 0 && r.events.length >= 2, stake, 'spin'],
  ];

  for (const [label, accept, opts, trigger] of choices.filter(([lbl]) => !process.env.SCENARIOS || process.env.SCENARIOS.split(',').includes(lbl))) {
    const { r, nonce } = seedFor(label, accept, opts);
    assert.equal(nonce, report.scenarios.length + 1, 'Unexpected extra paid spin');
    const old = await gf.evaluate(() => window.__banditVisualLab.getState());
    let gated = null;
    if (label === 'pending-reload') {
      await p.route('**/api/sync/bandit/finish', route => { gated = route; });
    }

    if (trigger === 'spin') {
      await gf.locator('#PlaceBetBtn').click({ timeout: 20000 });
    } else if (trigger === 'buy-fs_consume') {
      await p.mouse.click(132, 725, { delay: 60 });
      await gf.locator('[data-feature-buy-id-cta="fs_consume"]').click({ timeout: 15000 });
      await gf.locator('#FeatureBuyConfirmButton').click({ timeout: 15000 });
    }

    await gf.waitForFunction(
      n => window.__banditVisualLab.getState().spins > n || window.__banditVisualLab.getState().failures.length,
      old.spins,
      { timeout: 30000 }
    );

    if (label === 'pending-reload') {
      // Wait while win presentation tries to reach /api/sync/bandit/finish
      for (let w = 0; w < 80 && !gated; w++) {
        await p.mouse.click(640, 400).catch(() => {});
        await p.waitForTimeout(250);
      }
      assert.ok(gated, 'Client should request /api/sync/bandit/finish after win presentation');
      const pending = db.prepare('SELECT * FROM bandit_cycles WHERE user_id=? AND pending=1').get(user.id);
      assert.ok(pending);
      const balance = db.prepare('SELECT tokens FROM sim_accounts WHERE user_id=?').get(user.id).tokens;
      await gated.abort();
      await p.unroute('**/api/sync/bandit/finish');
      gf = await launch();
      assert.equal(db.prepare('SELECT nonce FROM sim_accounts WHERE user_id=?').get(user.id).nonce, nonce);
      assert.equal(db.prepare('SELECT tokens FROM sim_accounts WHERE user_id=?').get(user.id).tokens, balance);
      report.pendingReload = { sameCycle: true, noNewDebit: true, sameBalance: true };
    }

    // Nudge canvas during FS intro/outro/win celebration overlays until win_presentation_complete resolves
    for (let step = 0; step < 300; step++) {
      const st = await gf.evaluate(() => window.__banditVisualLab.getState());
      if (!st.pending && (await gf.evaluate(() => document.getElementById('hacksaw-casino')?.getAttribute('data-state') === 'idle'))) {
        break;
      }
      if (st.failures.length) break;
      await p.mouse.click(640, 420).catch(() => {});
      await p.waitForTimeout(500);
    }
    await p.waitForTimeout(500);

    const state = await gf.evaluate(() => window.__banditVisualLab.getState());
    console.log(label, { spins: state.spins, balance: state.balance, pending: state.pending, failures: state.failures });
    assert.deepEqual(state.failures, []);
    assert.equal(state.pending, false);

    const row = db.prepare('SELECT * FROM sim_spins WHERE user_id=? ORDER BY id DESC LIMIT 1').get(user.id);
    const saved = JSON.parse(row.result_json);
    assert.equal(row.nonce, nonce);
    assert.equal(row.win, r.totalWin);
    assert.equal(saved.events.length, r.events.length);
    assert.equal(state.balance, db.prepare('SELECT tokens FROM sim_accounts WHERE user_id=?').get(user.id).tokens);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM sim_spins WHERE user_id=? AND nonce=?').get(user.id, nonce).n, 1);

    await p.screenshot({ path: folder + label + '.png' });
    report.scenarios.push({
      label,
      bet: row.bet,
      win: row.win,
      events: r.events.length,
      fs: r.fs ? { kind: r.fs.kind, awarded: r.fs.awarded, played: r.fs.played } : null,
      state,
    });
  }

  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.httpErrors, []);
  assert.deepEqual(report.external, []);
  report.passed = true;
  console.log('BANDIT BROWSER PASS', report.scenarios.length, 'scenarios');
} finally {
  fs.writeFileSync(folder + 'browser.json', JSON.stringify(report, null, 2) + '\n');
  await browser.close();
  db.close();
}
