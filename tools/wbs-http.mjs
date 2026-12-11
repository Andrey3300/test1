// Requires a disposable copied server and /tmp SQLite file. Never alters a real wallet.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { WBS, WBS_COINS, wbsDraw } from '../lib/wbs21.js';
import { fairRng } from '../lib/engines.js';

const site = process.env.TEST_SITE || 'http://127.0.0.1:18935';
const file = process.env.TEST_DB;
assert.ok(file?.startsWith('/tmp/'));
const db = new DatabaseSync(file);
db.exec('PRAGMA busy_timeout=10000');

const report = { stakes: [], rejections: 0 };
const stake = { coin: 0.3, level: 2, bet: 12 };

try {
  const username = 'wbsh_' + Date.now().toString(36);
  const auth = await (await fetch(site + '/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: 'isolated-test' }),
  })).json();
  assert.ok(auth.token);

  const user = db.prepare('SELECT id, client_seed FROM users WHERE username = ?').get(username);
  const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + auth.token };
  const req = async (p, b, status = 200) => {
    const r = await fetch(site + p, { headers, ...(b ? { method: 'POST', body: JSON.stringify(b) } : {}) });
    assert.equal(r.status, status, p + ': ' + await r.clone().text());
    return r.json();
  };

  async function finish(r) {
    for (let step = 1; step < r.result.nativeReplies.length; step++) {
      for (let retry = 0; retry < 2; retry++) {
        assert.equal((await req('/api/sync/wbs/step', { id: r.id, step })).balance, r.balance);
      }
    }
    assert.equal((await req('/api/sync/wbs/finish', { id: r.id })).balance, r.balance);
  }

  await req('/api/sync/start?game=' + WBS);

  for (const coin of WBS_COINS) {
    for (let level = 1; level <= 10; level++) {
      const bet = Math.round(coin * level * 2000) / 100;
      const body = { game: WBS, coin, level, bet, requestId: 'http-wbs-' + Math.round(coin * 100) + '-' + level };
      const before = db.prepare('SELECT * FROM sim_accounts WHERE user_id = ?').get(user.id);
      const [r, dup] = await Promise.all([req('/api/sync/spin', body), req('/api/sim/spin', body)]);
      assert.equal(dup.id, r.id);
      assert.deepEqual(r.result, dup.result);
      assert.equal(r.balance, Math.round((before.tokens - bet + r.win) * 100) / 100);
      assert.equal(r.nonce, before.nonce + 1);
      assert.equal(r.result.nativeReplies.at(-1).fields[14], r.balance);
      await finish(r);
      report.stakes.push({ coin, level, bet, win: r.win, frames: r.result.nativeReplies.length });
    }
  }

  const nonce = db.prepare('SELECT nonce FROM sim_accounts WHERE user_id = ?').get(user.id).nonce + 1;
  let chosen;
  for (let i = 0; i < 200000; i++) {
    const seed = 'wbs-http-' + i;
    const h = crypto.createHmac('sha256', seed).update(`wbs-v1:${user.client_seed}:${nonce}`).digest('hex');
    const r = wbsDraw(fairRng(h, 'wbs-v1', 0), stake);
    if (r.fs && r.nativeReplies.length >= 14) {
      chosen = seed;
      break;
    }
  }
  assert.ok(chosen, 'Should find a multi-step Free Spins seed');
  db.prepare('UPDATE users SET server_seed = ? WHERE id = ?').run(chosen, user.id);

  const body = { game: WBS, ...stake, requestId: 'http-wbs-feature-once' };
  const r = await req('/api/sync/spin', body);
  assert.ok(r.pending);
  assert.equal((await req('/api/sync/start?game=' + WBS)).resume.id, r.id);
  await req('/api/sync/wbs/finish', { id: r.id }, 409);
  await req('/api/sim/spin', { ...body, requestId: 'http-wbs-pending-next' }, 409);
  await req('/api/sync/wbs/step', { id: r.id, step: 2 }, 409);
  await req('/api/sync/wbs/step', { id: r.id, step: 1, win: 999999 }, 400);
  report.rejections += 4;

  await finish(r);
  assert.equal((await req('/api/sync/start?game=' + WBS)).resume, null);
  assert.equal((await req('/api/sync/settle', { id: r.id, win: 999999 })).balance, r.balance);
  const dup = await req('/api/sync/spin', body);
  assert.equal(dup.id, r.id);
  assert.equal(dup.balance, r.balance);

  for (const x of [
    { coin: '.3' }, { level: '2' }, { bet: '12' }, { coin: 0.2 }, { bet: 6 },
    { buy: 1 }, { purchase: 1 }, { ante: true }, { fb: 2 }, { featureBuy: 2 },
    { fs: true }, { forceFs: true }, { gamble: true }, { scenario: 'full' },
    { win: 999 }, { profile: 0 }, { grid: [] }, { stops: [0, 0, 0] },
  ]) {
    await req('/api/sync/spin', { ...body, ...x }, 400);
    report.rejections++;
  }

  assert.equal(db.prepare('SELECT nonce FROM sim_accounts WHERE user_id = ?').get(user.id).nonce, 41);
  report.feature = {
    frames: r.result.nativeReplies.length,
    fsAwarded: r.result.fs?.awarded,
    fsPlayed: r.result.fs?.played,
    win: r.win,
    persisted: true,
    paidOnce: true,
    idempotentSteps: true,
    settleDoesNotCredit: true,
  };
  report.passed = true;
  console.log('WBS HTTP PASS', report.stakes.length, report.rejections, 'FS frames:', r.result.nativeReplies.length);
} finally {
  db.close();
  fs.mkdirSync('reports/wild-bounty-model', { recursive: true });
  fs.writeFileSync('reports/wild-bounty-model/http.json', JSON.stringify(report, null, 2) + '\n');
}
