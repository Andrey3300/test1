// Requires a disposable copied server and /tmp SQLite file. Never alters a real wallet.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { BANDIT, BANDIT_BET_LEVELS, BANDIT_BONUS_MODES, banditDraw } from '../lib/bandit21.js';
import { BANDIT_RULES } from '../lib/bandit-rules21.js';
import { fairRng } from '../lib/engines.js';

const site = process.env.TEST_SITE || 'http://127.0.0.1:18917';
const file = process.env.TEST_DB;
assert.ok(file?.startsWith('/tmp/'));
const db = new DatabaseSync(file);
db.exec('PRAGMA busy_timeout=10000');

const report = { stakes: [], buys: [], rejections: 0 };

try {
  const username = 'bandith_' + Date.now().toString(36);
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

  async function finishIfPending(r) {
    if (!r.pending) {
      assert.equal(r.result.roundStatus, 'completed');
      return r.balance;
    }
    assert.equal(r.result.roundStatus, 'wfwpc');
    const f1 = await req('/api/sync/bandit/finish', { id: r.id, roundId: r.roundId });
    const f2 = await req('/api/sync/bandit/finish', { id: r.id, roundId: r.roundId });
    assert.equal(f1.pending, false);
    assert.equal(f2.pending, false);
    assert.equal(f1.balance, r.balance);
    assert.equal(f2.balance, r.balance);
    return f1.balance;
  }

  await req('/api/sync/start?game=' + BANDIT);

  // Test all 43 bet levels (topup when tokens fall below max bet)
  for (const betAmount of BANDIT_BET_LEVELS) {
    const acc = db.prepare('SELECT tokens FROM sim_accounts WHERE user_id = ?').get(user.id);
    if (acc.tokens < betAmount / 100 + 2500) {
      db.prepare('UPDATE sim_accounts SET tokens = 50000 WHERE user_id = ?').run(user.id);
    }
    const before = db.prepare('SELECT * FROM sim_accounts WHERE user_id = ?').get(user.id);
    const body = { game: BANDIT, betAmount, requestId: 'http-bandit-' + betAmount };
    const [r, dup] = await Promise.all([req('/api/sync/spin', body), req('/api/sim/spin', body)]);
    assert.equal(dup.id, r.id);
    assert.deepEqual(r.result, dup.result);
    assert.equal(r.balance, Math.round((before.tokens - r.bet + r.win) * 100) / 100);
    assert.equal(r.nonce, before.nonce + 1);
    await finishIfPending(r);
    report.stakes.push({ betAmount, bet: r.bet, win: r.win, pending: r.pending });
  }

  // Test all 4 Bonus Buy modes cleanly
  db.prepare('UPDATE sim_accounts SET tokens = 100000 WHERE user_id = ?').run(user.id);
  for (const [mode, cfg] of Object.entries(BANDIT_RULES.bonusGames)) {
    const before = db.prepare('SELECT * FROM sim_accounts WHERE user_id = ?').get(user.id);
    const betAmount = 200;
    const body = { game: BANDIT, betAmount, buyBonus: mode, requestId: 'http-bandit-buy-' + mode };
    const r = await req('/api/sync/spin', body);
    assert.equal(r.bet, Math.round((betAmount / 100) * cfg.betCostMultiplier * 100) / 100);
    assert.equal(r.balance, Math.round((before.tokens - r.bet + r.win) * 100) / 100);
    if (mode.startsWith('fs_') || mode === 'mod_activator') {
      if (r.win > 0 || r.result.fs) assert.equal(r.pending, true);
    }
    await finishIfPending(r);
    report.buys.push({ mode, bet: r.bet, win: r.win, pending: r.pending });
  }

  // Deterministic pending wfwpc spin -> blocked next spin (409) -> resume -> finish -> read-only settle
  const nextNonce = db.prepare('SELECT nonce FROM sim_accounts WHERE user_id = ?').get(user.id).nonce + 1;
  let winSeed;
  for (let i = 0; i < 10000; i++) {
    const seed = 'bandit-http-' + i;
    const h = crypto.createHmac('sha256', seed).update(`bandit-v1:${user.client_seed}:${nextNonce}`).digest('hex');
    const r = banditDraw(fairRng(h, 'bandit-v1', 0), { betAmount: 200 });
    if (r.roundStatus === 'wfwpc' && r.totalWin > 0) {
      winSeed = seed;
      break;
    }
  }
  assert.ok(winSeed);
  db.prepare('UPDATE users SET server_seed = ? WHERE id = ?').run(winSeed, user.id);

  const pBody = { game: BANDIT, betAmount: 200, requestId: 'http-bandit-pending-check' };
  const pr = await req('/api/sync/spin', pBody);
  assert.equal(pr.pending, true);
  assert.equal((await req('/api/sync/start?game=' + BANDIT)).resume.roundId, pr.roundId);
  await req('/api/sync/spin', { game: BANDIT, betAmount: 200, requestId: 'http-bandit-blocked-1' }, 409);
  await req('/api/sim/spin', { game: BANDIT, betAmount: 200, requestId: 'http-bandit-blocked-2' }, 409);
  report.rejections += 2;

  await finishIfPending(pr);
  assert.equal((await req('/api/sync/start?game=' + BANDIT)).resume, null);
  assert.equal((await req('/api/sync/settle', { id: pr.id, win: 999999 })).balance, pr.balance);
  const replay = await req('/api/sync/spin', pBody);
  assert.equal(replay.id, pr.id);
  assert.equal(replay.balance, pr.balance);

  // Strict payload rejections
  for (const x of [
    { betAmount: '200' }, { betAmount: 15 }, { betAmount: 0 }, { betAmount: 200, buyBonus: 'fs_epic' },
    { betAmount: 200, buy: 1 }, { betAmount: 200, purchase: 1 }, { betAmount: 200, ante: true },
    { betAmount: 200, fb: 2 }, { betAmount: 200, featureBuy: 2 }, { betAmount: 200, fs: true },
    { betAmount: 200, forceFs: true }, { betAmount: 200, gamble: true }, { betAmount: 200, scenario: 'win' },
    { betAmount: 200, win: 999 }, { betAmount: 200, profile: 0 }, { betAmount: 200, grid: [] },
    { betAmount: 200, stops: [0, 0, 0, 0, 0, 0] },
  ]) {
    await req('/api/sync/spin', { game: BANDIT, ...x, requestId: 'bad-' + report.rejections }, 400);
    report.rejections++;
  }

  assert.equal(db.prepare('SELECT nonce FROM sim_accounts WHERE user_id = ?').get(user.id).nonce, 48);
  report.pendingCycleVerified = true;
  report.settleDoesNotCredit = true;
  report.passed = true;
  console.log('BANDIT HTTP PASS', report.stakes.length, 'stakes,', report.buys.length, 'buys,', report.rejections, 'rejections');
} finally {
  db.close();
  fs.mkdirSync('reports/le-bandit-model', { recursive: true });
  fs.writeFileSync('reports/le-bandit-model/http.json', JSON.stringify(report, null, 2) + '\n');
}
