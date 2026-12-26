import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { MATH21 } from '../lib/games21.js';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else if (entry.isFile()) fs.copyFileSync(s, d);
  }
}

async function reqJson(base, p, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const res = await fetch(base + p, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = {};
  try { data = await res.json(); } catch {}
  return { status: res.status, data };
}

function spinPayloadFor(gameId, idx) {
  const rid = `labtest_${gameId.replace(/[^a-z0-9]/gi, '_')}_${idx}_${Date.now()}`;
  switch (gameId) {
    case '01-fortune-tiger':
      return { game: gameId, coin: 0.1, level: 2, bet: 1, requestId: rid };
    case '02-hot-hot-fruit':
      return { game: gameId, coinValue: 0.1, betLevel: 1, numLines: 15, bet: 1.5, requestId: rid };
    case '07-fortune-rabbit-ka':
      return { game: gameId, bet: 1, requestId: rid };
    case '11-book-of-dead':
      return { game: gameId, coin: 1, lines: 10, denom: 10, bet: 1, requestId: rid };
    case '12-zeus-vs-hades':
      return { game: gameId, bet: 1, ind: 0, l: 15, requestId: rid };
    case '13-walking-dead-2':
      return { game: gameId, bet: 1, requestId: rid };
    case '14-fortune-ox':
      return { game: gameId, coin: 0.1, level: 1, bet: 1, requestId: rid };
    case '15-wild-bounty-showdown':
      return { game: gameId, coin: 0.1, level: 1, bet: 2, requestId: rid };
    case '16-shining-crown':
      return { game: gameId, denomination: 10, lines: 10, bet: 1, requestId: rid };
    case '17-le-bandit':
      return { game: gameId, betAmount: 100, buyBonus: null, requestId: rid };
    case '18-lucky-streak-3':
      return { game: gameId, betPerLine: 2, denomination: 0.1, lines: 5, bet: 1, requestId: rid };
    case '19-crown-coins':
      return { game: gameId, betPerLine: 2, denomination: 0.1, lines: 5, bet: 1, requestId: rid };
    case '20-book-of-the-fallen':
      return { game: gameId, bet: 100, buy: 1, purchaseType: 1, requestId: rid };
    case '21-cash-eruption':
      return { game: gameId, betPerPattern: 5, lines: 20, bet: 1, requestId: rid };
    default:
      return { game: gameId, bet: 1, requestId: rid };
  }
}

async function settleIfPending(base, token, gameId, spinData) {
  const stepFinishMap = {
    '01-fortune-tiger': ['/api/sync/tiger/step', '/api/sync/tiger/finish'],
    '02-hot-hot-fruit': ['/api/sync/hot/step', '/api/sync/hot/finish'],
    '07-fortune-rabbit-ka': ['/api/sync/rabbit/step', '/api/sync/rabbit/finish'],
    '11-book-of-dead': [null, '/api/sync/book/collect'],
    '13-walking-dead-2': ['/api/sync/walking/step', '/api/sync/walking/finish'],
    '14-fortune-ox': ['/api/sync/ox/step', '/api/sync/ox/finish'],
    '15-wild-bounty-showdown': ['/api/sync/wbs/step', '/api/sync/wbs/finish'],
    '16-shining-crown': [null, '/api/sync/crown/collect'],
    '17-le-bandit': [null, '/api/sync/bandit/finish'],
    '18-lucky-streak-3': ['/api/sync/streak/step', '/api/sync/streak/finish'],
    '19-crown-coins': ['/api/sync/coins/step', '/api/sync/coins/finish'],
    '21-cash-eruption': ['/api/sync/eruption/step', '/api/sync/eruption/finish'],
  };
  if (gameId === '20-book-of-the-fallen' && spinData.result?.pendingChoice) {
    const ch = await reqJson(base, '/api/sync/fallen/choice', {
      method: 'POST', token, body: { id: spinData.id, ind: 0 },
    });
    assert.equal(ch.status, 200, 'fallen choice failed: ' + JSON.stringify(ch.data));
    return ch.data;
  }
  if (spinData.needsCollect || (spinData.pending && !stepFinishMap[gameId] && gameId !== '20-book-of-the-fallen')) {
    const st = await reqJson(base, '/api/sync/settle', {
      method: 'POST', token, body: { id: spinData.id },
    });
    assert.equal(st.status, 200, 'pragmatic settle failed: ' + JSON.stringify(st.data));
    return st.data;
  }
  if (spinData.pending && stepFinishMap[gameId]) {
    const [stepPath, finishPath] = stepFinishMap[gameId];
    const last = (spinData.result?.nativeReplies?.length || spinData.result?.nativeFrames?.length || spinData.result?.rounds?.length || 1) - 1;
    let cur = spinData;
    if (stepPath && last >= 1) {
      for (let s = 1; s <= last; s++) {
        const sr = await reqJson(base, stepPath, {
          method: 'POST', token, body: { id: spinData.id, step: s },
        });
        assert.equal(sr.status, 200, `step ${s} failed for ${gameId}: ` + JSON.stringify(sr.data));
        cur = sr.data;
      }
    }
    if (cur.pending && finishPath) {
      const fin = await reqJson(base, finishPath, {
        method: 'POST', token, body: { id: spinData.id },
      });
      assert.equal(fin.status, 200, `finish failed for ${gameId}: ` + JSON.stringify(fin.data));
      cur = fin.data;
    }
    return cur;
  }
  return spinData;
}

test('Admin Lab + 21-game Spin Seed Recording & Replay Verification', { timeout: 120000 }, async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aurum-lab21-'));
  fs.copyFileSync(path.join(REPO_ROOT, 'server.js'), path.join(tmpDir, 'server.js'));
  fs.copyFileSync(path.join(REPO_ROOT, 'package.json'), path.join(tmpDir, 'package.json'));
  copyDir(path.join(REPO_ROOT, 'lib'), path.join(tmpDir, 'lib'));
  copyDir(path.join(REPO_ROOT, 'site'), path.join(tmpDir, 'site'));
  // Minimal games stub dir so GAME_IDS is populated if referenced
  fs.mkdirSync(path.join(tmpDir, 'games'), { recursive: true });
  for (const g of MATH21) fs.mkdirSync(path.join(tmpDir, 'games', g.id), { recursive: true });
  const aviatorDir = path.join(tmpDir, 'games', '23-aviator');
  fs.mkdirSync(aviatorDir, { recursive: true });
  fs.copyFileSync(path.join(REPO_ROOT, 'games/23-aviator/demo-model.mjs'), path.join(aviatorDir, 'demo-model.mjs'));

  const port = 18940 + Math.floor(Math.random() * 500);
  const base = `http://127.0.0.1:${port}`;
  const srv = spawn(process.execPath, ['server.js'], {
    cwd: tmpDir,
    env: { ...process.env, HOST: '127.0.0.1', PORT: String(port), NO_OPEN: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  t.after(() => {
    try { srv.kill('SIGKILL'); } catch {}
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  });

  await new Promise((resolve, reject) => {
    let out = '';
    const timer = setTimeout(() => reject(new Error('Server start timeout: ' + out)), 15000);
    srv.stdout.on('data', chunk => {
      out += chunk.toString();
      if (out.includes('Ready. Site:')) { clearTimeout(timer); resolve(); }
    });
    srv.stderr.on('data', chunk => { out += chunk.toString(); });
    srv.on('exit', code => { clearTimeout(timer); reject(new Error(`Server exited early (${code}): ${out}`)); });
  });

  // 1. Auth guard check
  const unauth = await reqJson(base, '/api/admin/lab/config');
  assert.equal(unauth.status, 401);

  const admLogin = await reqJson(base, '/api/admin/login', {
    method: 'POST', body: { email: 'superadmin@admin.com', password: '654321' },
  });
  assert.equal(admLogin.status, 200);
  const admToken = admLogin.data.token;
  assert.ok(admToken);

  // 2. Moderator permissions guard (view-only lab:1 cannot simulate, can verify)
  const modRes = await reqJson(base, '/api/admin/staff', {
    method: 'POST',
    token: admToken,
    body: {
      username: 'labviewer1',
      email: 'labviewer@aurum.local',
      password: 'password123',
      role: 'moder',
      perms: { lab: 1, games: 1, spins: 1 },
    },
  });
  assert.equal(modRes.status, 200);
  const modLogin = await reqJson(base, '/api/admin/login', {
    method: 'POST', body: { email: 'labviewer1', password: 'password123' },
  });
  assert.equal(modLogin.status, 200);
  const modToken = modLogin.data.token;

  const modCfg = await reqJson(base, '/api/admin/lab/config', { token: modToken });
  assert.equal(modCfg.status, 200);
  const modSim = await reqJson(base, '/api/admin/lab/simulate', {
    method: 'POST', token: modToken, body: { gameId: '01-fortune-tiger', spins: 100 },
  });
  assert.equal(modSim.status, 403);

  // 3. Config & games endpoints cover 21 slot models, Mines, Aviator, and local JetX crash models.
  const gamesRes = await reqJson(base, '/api/admin/games', { token: admToken });
  assert.equal(gamesRes.status, 200);
  assert.equal(gamesRes.data.games.length, 24);
  const aviatorGame = gamesRes.data.games.find(g => g.id === '23-aviator');
  assert.equal(aviatorGame.engine, 'crash');
  assert.equal(aviatorGame.rtpPub, null, 'Aviator math is an independent local model, not an official RTP reference');
  assert.ok(aviatorGame.labConfig.modes.some(mode => mode.id === 'auto_2'));
  const jetxGame = gamesRes.data.games.find(g => g.id === '24-jetx');
  assert.equal(jetxGame.engine, 'crash');
  assert.equal(jetxGame.rtpPub, null, 'JetX is an independent local model, not official provider math');
  assert.deepEqual(jetxGame.labConfig.modes.map(mode => mode.target), [1.5, 2, 3, 5, 10, 25, 50, 100]);
  assert.match(jetxGame.specials, /96\.5%/);
  assert.match(jetxGame.specials, /not official, certified, or reconstructed SmartSoft\/JetX math or RTP/i);
  const minesGame = gamesRes.data.games.find(g => g.id === '22-mines');
  assert.equal(minesGame.engine, 'mines');
  assert.equal(minesGame.rtpPub, null, 'The supplied Mines rules do not establish official RTP');
  assert.ok(minesGame.labConfig.boardSizes.includes(6));
  assert.deepEqual(minesGame.labConfig.bombLimits, [8, 15, 24, 35]);
  for (const g of gamesRes.data.games) {
    assert.ok(g.labConfig?.bets?.length >= 1, `${g.id} missing labConfig.bets`);
    assert.ok(g.labConfig?.modes?.length >= 1, `${g.id} missing labConfig.modes`);
  }

  // Invalid bet rejection
  const badBet = await reqJson(base, '/api/admin/lab/simulate', {
    method: 'POST', token: admToken, body: { gameId: '18-lucky-streak-3', spins: 200, bet: 250 },
  });
  assert.equal(badBet.status, 400);

  // 4. Real player spins across ALL 21 games -> spin_seeds recorded -> verified via /api/admin/lab/verify
  const reg = await reqJson(base, '/api/auth/register', {
    method: 'POST', body: { username: 'seedplayer1', password: 'password123' },
  });
  assert.equal(reg.status, 200);
  const pToken = reg.data.token;

  const topup = await reqJson(base, '/api/sim/topup', {
    method: 'POST', token: pToken, body: { amount: 10000, requestId: 'topup_seedplayer_1' },
  });
  assert.equal(topup.status, 200);

  const simGames = await reqJson(base, '/api/sim/games');
  assert.equal(simGames.status, 200);
  const simMines = simGames.data.games.find(g => g.id === '22-mines');
  assert.equal(simMines?.engine, 'mines');
  assert.equal(simMines?.roundBased, true);
  assert.equal(simMines?.rtpReference, null);
  const genericMinesSpin = await reqJson(base, '/api/sim/spin', {
    method: 'POST', token: pToken, body: { game: '22-mines', bet: 1 },
  });
  assert.equal(genericMinesSpin.status, 400);
  assert.equal(genericMinesSpin.data.code, 'ROUND_BASED_GAME');

  const minesNoAuth = await reqJson(base, '/api/mines/round/start', {
    method: 'POST', body: { bet: 1, fieldIndex: 0, bombCount: 1 },
  });
  assert.equal(minesNoAuth.status, 401);
  const minesCfg = await reqJson(base, '/api/mines/config', { token: pToken });
  assert.equal(minesCfg.status, 200);
  assert.deepEqual(minesCfg.data.probData.fieldSize, [3, 4, 5, 6]);
  assert.equal(minesCfg.data.probData.initialGiftSpotTable.length, 35);

  const minesBefore = await reqJson(base, '/api/sim/account', { token: pToken });
  const minesStartBody = { bet: 1, fieldIndex: 0, bombCount: 1, requestId: 'mines-server-round-1' };
  const minesStart = await reqJson(base, '/api/mines/round/start', { method: 'POST', token: pToken, body: minesStartBody });
  assert.equal(minesStart.status, 200, JSON.stringify(minesStart.data));
  assert.equal(minesStart.data.tokens, Math.round((minesBefore.data.tokens - 1) * 100) / 100);
  assert.equal('bombGrid' in minesStart.data, false, 'Server must not send hidden mine locations to the browser');
  assert.equal('giftAtStep' in minesStart.data, false, 'Server must not send future gift outcomes to the browser');
  const minesStartRetry = await reqJson(base, '/api/mines/round/start', { method: 'POST', token: pToken, body: minesStartBody });
  assert.equal(minesStartRetry.status, 200);
  assert.equal(minesStartRetry.data.idempotent, true);
  assert.equal(minesStartRetry.data.tokens, minesStart.data.tokens, 'Retry must not debit a second bet');
  const staleMinesCashout = await reqJson(base, '/api/mines/round/cashout', { method: 'POST', token: pToken, body: { roundId: minesStart.data.roundId + 1 } });
  assert.equal(staleMinesCashout.status, 409, 'A stale tab must not cash out a different round');
  assert.equal(staleMinesCashout.data.code, 'STALE_ROUND');
  const staleMinesPick = await reqJson(base, '/api/mines/round/pick', { method: 'POST', token: pToken, body: { roundId: minesStart.data.roundId + 1, colIndex: 0, rowIndex: 0 } });
  assert.equal(staleMinesPick.status, 409, 'A stale tab must not pick on a different round');
  assert.equal(staleMinesPick.data.code, 'STALE_ROUND');
  const prematureCashout = await reqJson(base, '/api/mines/round/cashout', { method: 'POST', token: pToken, body: { roundId: minesStart.data.roundId } });
  assert.equal(prematureCashout.status, 409, 'Take Win requires at least one pick');
  const invalidMinesPick = await reqJson(base, '/api/mines/round/pick', { method: 'POST', token: pToken, body: { roundId: minesStart.data.roundId, colIndex: -1, rowIndex: 0 } });
  assert.equal(invalidMinesPick.status, 400);
  const minesPick = await reqJson(base, '/api/mines/round/pick', { method: 'POST', token: pToken, body: { roundId: minesStart.data.roundId, colIndex: 0, rowIndex: 0 } });
  assert.equal(minesPick.status, 200, JSON.stringify(minesPick.data));
  const minesFinal = minesPick.data.isEnd
    ? minesPick
    : await reqJson(base, '/api/mines/round/cashout', { method: 'POST', token: pToken, body: { roundId: minesStart.data.roundId } });
  assert.equal(minesFinal.status, 200);
  assert.equal(minesFinal.data.isEnd, true);
  assert.equal(typeof minesFinal.data.id, 'number');
  assert.ok(minesFinal.data.result.modelAssumptions.includes('provisional sandbox values'));
  const minesReplay = await reqJson(base, '/api/admin/lab/verify', {
    method: 'POST', token: admToken, body: { spinId: minesFinal.data.id },
  });
  assert.equal(minesReplay.status, 200, JSON.stringify(minesReplay.data));
  assert.equal(minesReplay.data.matched, true, 'Mines server round must replay against the recorded payout');
  assert.equal(minesReplay.data.totalWin, minesFinal.data.win);

  const recordedIds = [];
  for (let i = 0; i < MATH21.length; i++) {
    const g = MATH21[i];
    const payload = spinPayloadFor(g.id, i);
    const sp = await reqJson(base, '/api/sync/spin', { method: 'POST', token: pToken, body: payload });
    assert.equal(sp.status, 200, `Spin failed for ${g.id}: ${JSON.stringify(sp.data)}`);
    const settled = await settleIfPending(base, pToken, g.id, sp.data);
    const finalWin = settled.win ?? sp.data.win;

    const listRes = await reqJson(base, `/api/admin/spins?gameId=${encodeURIComponent(g.id)}&limit=5`, { token: admToken });
    assert.equal(listRes.status, 200);
    const entry = listRes.data.spins.find(s => s.id === sp.data.id);
    assert.ok(entry, `${g.id} spin #${sp.data.id} missing from /api/admin/spins`);
    assert.equal(entry.seedRecorded, true, `${g.id} spin_seeds not recorded`);
    assert.ok(entry.seed, `${g.id} seed empty`);

    // Seed search query returns this spin
    const searchRes = await reqJson(base, `/api/admin/spins?seed=${encodeURIComponent(entry.seed)}&gameId=${encodeURIComponent(g.id)}`, { token: admToken });
    assert.equal(searchRes.status, 200);
    assert.ok(searchRes.data.spins.some(s => s.id === sp.data.id), `${g.id} seed search did not find spin`);

    // Replay by spinId
    const verById = await reqJson(base, '/api/admin/lab/verify', {
      method: 'POST', token: admToken, body: { spinId: sp.data.id },
    });
    assert.equal(verById.status, 200, `verify by spinId failed for ${g.id}: ${JSON.stringify(verById.data)}`);
    assert.equal(verById.data.matched, true, `${g.id} replay win mismatch: ${verById.data.totalWin} vs ${finalWin}`);
    assert.ok(Array.isArray(verById.data.grid) && verById.data.grid.length >= 3, `${g.id} replay missing grid`);
    assert.ok(Array.isArray(verById.data.rounds) && verById.data.rounds.length >= 1, `${g.id} replay missing rounds`);
    if (g.id === '07-fortune-rabbit-ka') {
      assert.deepEqual(verById.data.grid.map(c => c.length), [3, 4, 4, 4, 3], 'Rabbit 3-4-4-4-3 column layout');
    }

    // Replay by raw seed + gameId (as an admin pasting a seed into Lab Verify)
    const verBySeed = await reqJson(base, '/api/admin/lab/verify', {
      method: 'POST', token: admToken, body: { gameId: g.id, seed: entry.seed },
    });
    assert.equal(verBySeed.status, 200);
    assert.equal(verBySeed.data.matched, true);
    assert.equal(verBySeed.data.totalWin, verById.data.totalWin);
    recordedIds.push(sp.data.id);
  }
  assert.equal(recordedIds.length, 21);

  // Additional pragmatic purchase/ante spin recording & verification
  const buySpin = await reqJson(base, '/api/sync/spin', {
    method: 'POST', token: pToken,
    body: { game: '05-sugar-rush-1000', bet: 100, buy: 1, purchaseType: 0, requestId: 'sugar_buy_seed_test_1' },
  });
  assert.equal(buySpin.status, 200);
  await settleIfPending(base, pToken, '05-sugar-rush-1000', buySpin.data);
  const buyVer = await reqJson(base, '/api/admin/lab/verify', {
    method: 'POST', token: admToken, body: { spinId: buySpin.data.id },
  });
  assert.equal(buyVer.status, 200);
  assert.equal(buyVer.data.matched, true);
  assert.ok(buyVer.data.rounds.length > 1, 'Sugar Rush purchase should replay multi-round FS');

  // 5. RTP Lab simulate + notable spin replay across all 21 games & special modes
  const cfgAll = modCfg.data.configs;
  for (const g of MATH21) {
    const cfg = cfgAll[g.id];
    for (const mode of cfg.modes) {
      const simRes = await reqJson(base, '/api/admin/lab/simulate', {
        method: 'POST', token: admToken,
        body: { gameId: g.id, spins: 250, bet: cfg.defaultBet, mode: mode.id, seed: 'ci-lab-21' },
      });
      assert.equal(simRes.status, 200, `Lab sim failed for ${g.id}/${mode.id}: ${JSON.stringify(simRes.data)}`);
      assert.equal(simRes.data.engine21, true);
      assert.equal(simRes.data.spins, 250);
      assert.ok(simRes.data.runId > 0);
      assert.ok(Number.isFinite(simRes.data.totalRtp) && simRes.data.totalRtp >= 0);
      const bucketSum = Object.values(simRes.data.buckets).reduce((a, b) => a + b, 0);
      assert.equal(bucketSum, 250, `${g.id}/${mode.id} bucket sum mismatch`);
      assert.ok(simRes.data.notableSpins.length >= 1, `${g.id}/${mode.id} missing notableSpins`);

      const top = simRes.data.notableSpins[0];
      const topVer = await reqJson(base, '/api/admin/lab/verify', {
        method: 'POST', token: admToken,
        body: { gameId: g.id, seed: top.seed, bet: cfg.defaultBet, mode: mode.id },
      });
      assert.equal(topVer.status, 200);
      assert.ok(Math.abs(topVer.data.totalWin - top.win) < 0.011, `Notable spin mismatch for ${g.id}/${mode.id}: ${topVer.data.totalWin} vs ${top.win}`);
    }
  }

  // Mines now uses the shared server engine/Lab with an explicit board, mine count, and cashout strategy.
  const minesLab = await reqJson(base, '/api/admin/lab/simulate', {
    method: 'POST', token: admToken,
    body: { gameId: '22-mines', spins: 250, bet: 1, mode: 'normal', seed: 'ci-lab-mines', fieldIndex: 0, bombCount: 1, cashoutAfter: 8 },
  });
  assert.equal(minesLab.status, 200, JSON.stringify(minesLab.data));
  assert.equal(minesLab.data.engine21, true);
  assert.equal(minesLab.data.engine, 'mines');
  assert.equal(minesLab.data.rtpPub, null, 'Do not invent an official Mines RTP reference');
  assert.deepEqual(minesLab.data.options, { fieldIndex: 0, bombCount: 1, cashoutAfter: 8 });
  assert.equal(minesLab.data.featureRateLabel, 'Gift hit rate');
  assert.match(minesLab.data.modelAssumptions, /provisional sandbox values/);
  const minesLabTop = minesLab.data.notableSpins[0];
  const minesLabReplay = await reqJson(base, '/api/admin/lab/verify', {
    method: 'POST', token: admToken,
    body: { gameId: '22-mines', seed: minesLabTop.seed, bet: 1, mode: 'normal' },
  });
  assert.equal(minesLabReplay.status, 200, JSON.stringify(minesLabReplay.data));
  assert.ok(Math.abs(minesLabReplay.data.totalWin - minesLabTop.win) < 0.011);

  // High-spin benchmark run (50k spins) on 01-fortune-tiger
  const bigSim = await reqJson(base, '/api/admin/lab/simulate', {
    method: 'POST', token: admToken,
    body: { gameId: '01-fortune-tiger', spins: 50000, bet: 1, mode: 'normal', seed: 'big50k' },
  });
  assert.equal(bigSim.status, 200);
  assert.equal(bigSim.data.spins, 50000);
  assert.ok(bigSim.data.totalRtp > 60 && bigSim.data.totalRtp < 140, `50k tiger RTP sanity: ${bigSim.data.totalRtp}`);

  // 6. Persisted lab_runs retrieval & existing admin routes still work
  const runsRes = await reqJson(base, '/api/admin/lab/runs?limit=50', { token: admToken });
  assert.equal(runsRes.status, 200);
  assert.ok(runsRes.data.runs.length >= 45, `Expected >=45 persisted runs across modes, got ${runsRes.data.runs.length}`);

  const statsRes = await reqJson(base, '/api/admin/stats', { token: admToken });
  assert.equal(statsRes.status, 200);
  assert.ok(statsRes.data.spins >= 22);

  const settingsRes = await reqJson(base, '/api/admin/settings', { token: admToken });
  assert.equal(settingsRes.status, 200);
});
