import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(from, to);
    else if (entry.isFile()) fs.copyFileSync(from, to);
  }
}

async function request(base, route, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(base + route, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data = {};
  try { data = await response.json(); } catch {}
  return { status: response.status, data, headers: response.headers };
}

test('Aviator HTTP routes authenticate, use the site token wallet, reject slot spins, and expose isolated research CSPs', { timeout: 30000 }, async t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aurum-aviator-api-'));
  fs.copyFileSync(path.join(ROOT, 'server.js'), path.join(tmp, 'server.js'));
  fs.copyFileSync(path.join(ROOT, 'package.json'), path.join(tmp, 'package.json'));
  copyDir(path.join(ROOT, 'lib'), path.join(tmp, 'lib'));
  copyDir(path.join(ROOT, 'site'), path.join(tmp, 'site'));
  const aviatorDir = path.join(tmp, 'games', '23-aviator');
  fs.mkdirSync(aviatorDir, { recursive: true });
  for (const file of ['index.html', 'client.html', 'demo-model.mjs']) {
    fs.copyFileSync(path.join(ROOT, 'games/23-aviator', file), path.join(aviatorDir, file));
  }

  const port = 23000 + Math.floor(Math.random() * 500);
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, ['server.js'], {
    cwd: tmp,
    env: { ...process.env, HOST: '127.0.0.1', PORT: String(port), NO_OPEN: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  t.after(() => {
    try { server.kill('SIGKILL'); } catch {}
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {}
  });

  await new Promise((resolve, reject) => {
    let output = '';
    const timer = setTimeout(() => reject(new Error(`Aviator test server startup timeout: ${output}`)), 15000);
    server.stdout.on('data', chunk => {
      output += chunk.toString();
      if (output.includes('Ready. Site:')) { clearTimeout(timer); resolve(); }
    });
    server.stderr.on('data', chunk => { output += chunk.toString(); });
    server.on('exit', code => { clearTimeout(timer); reject(new Error(`Aviator test server exited (${code}): ${output}`)); });
  });

  assert.equal((await request(base, '/api/aviator/config')).status, 401);
  const simGames = await request(base, '/api/sim/games');
  assert.equal(simGames.status, 200);
  const catalogEntry = simGames.data.games.find(game => game.id === '23-aviator');
  assert.equal(catalogEntry.engine, 'crash');
  assert.equal(catalogEntry.roundBased, true);

  const registration = await request(base, '/api/auth/register', {
    method: 'POST', body: { username: 'aviator_api_player', password: 'password123' },
  });
  assert.equal(registration.status, 200);
  const token = registration.data.token;
  assert.ok(token);

  const noRound = await request(base, '/api/aviator/round/resume', { token });
  assert.equal(noRound.status, 200);
  assert.equal(noRound.data.active, false);
  assert.equal(noRound.data.round, null);
  const noRoundQueue = await request(base, '/api/aviator/round/queue', {
    method: 'POST', token,
    body: { requestId: 'queue-without-round', roundId: 1, slot: 1, bet: 1, mode: 'manual' },
  });
  assert.equal(noRoundQueue.status, 409);
  assert.equal(noRoundQueue.data.code, 'ROUND_NOT_ACTIVE');
  const noQueuedBet = await request(base, '/api/aviator/round/queue/cancel', {
    method: 'POST', token, body: { roundId: 1, slot: 1 },
  });
  assert.equal(noQueuedBet.status, 409);
  assert.equal(noQueuedBet.data.code, 'NO_QUEUED_BET');
  const config = await request(base, '/api/aviator/config', { token });
  assert.equal(config.status, 200);
  assert.equal(config.data.gameId, '23-aviator');
  assert.match(config.data.modelAssumptions, /not official or recovered Spribe\/Aviator odds/i);

  const adminLogin = await request(base, '/api/admin/login', {
    method: 'POST', body: { email: 'superadmin@admin.com', password: '654321' },
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.data.token;
  const adminGames = await request(base, '/api/admin/games', { token: adminToken });
  const aviatorMeta = adminGames.data.games.find(game => game.id === '23-aviator');
  assert.equal(aviatorMeta.engine, 'crash');
  assert.equal(aviatorMeta.rtpPub, null);
  assert.match(aviatorMeta.specials, /not official/i);

  const disabled = await request(base, '/api/admin/games/23-aviator', {
    method: 'POST', token: adminToken, body: { enabled: false },
  });
  assert.equal(disabled.status, 200);
  const blockedStart = await request(base, '/api/aviator/round/start', {
    method: 'POST', token,
    body: { requestId: 'disabled-round', slot: 1, bet: 1, mode: 'manual' },
  });
  assert.equal(blockedStart.status, 403);
  assert.equal(blockedStart.data.error, 'disabled');
  assert.equal((await request(base, '/api/admin/games/23-aviator', {
    method: 'POST', token: adminToken, body: { enabled: true },
  })).status, 200);

  const wrongSpin = await request(base, '/api/sim/spin', {
    method: 'POST', token, body: { game: '23-aviator', bet: 1 },
  });
  assert.equal(wrongSpin.status, 400);
  assert.equal(wrongSpin.data.code, 'ROUND_BASED_GAME');

  const startBody = { requestId: 'api-round-start', slot: 1, bet: 1, mode: 'manual' };
  const started = await request(base, '/api/aviator/round/start', { method: 'POST', token, body: startBody });
  assert.equal(started.status, 200);
  assert.equal(started.data.status, 'betting');
  assert.equal(started.data.tokens, registration.data.user.tokens - 1);
  const duplicate = await request(base, '/api/aviator/round/start', { method: 'POST', token, body: startBody });
  assert.equal(duplicate.status, 200);
  assert.equal(duplicate.data.roundId, started.data.roundId);
  assert.equal(duplicate.data.tokens, started.data.tokens);

  const resumed = await request(base, '/api/aviator/round/resume', { token });
  assert.equal(resumed.status, 200);
  assert.equal(resumed.data.active, true);
  assert.equal(resumed.data.round.roundId, started.data.roundId);
  assert.equal(resumed.data.round.bets[0].status, 'active');
  const history = await request(base, '/api/aviator/history?limit=10', { token });
  assert.equal(history.status, 200);
  assert.equal(history.data.rounds.length, 0);

  const lab = await request(base, '/api/admin/lab/simulate', {
    method: 'POST', token: adminToken,
    body: { gameId: '23-aviator', spins: 100, bet: 1, mode: 'auto_2', seed: 'http-lab-seed' },
  });
  assert.equal(lab.status, 200);
  assert.equal(lab.data.gameId, '23-aviator');
  assert.match(lab.data.modelAssumptions, /not official or recovered Spribe\/Aviator odds/i);
  const notable = lab.data.notableSpins[0];
  const replay = await request(base, '/api/admin/lab/verify', {
    method: 'POST', token: adminToken,
    body: { gameId: '23-aviator', seed: notable.seed, bet: lab.data.bet, mode: lab.data.mode },
  });
  assert.equal(replay.status, 200);
  assert.equal(replay.data.totalWin, notable.win);

  const shell = await request(base, '/__game/23-aviator/index.html');
  assert.equal(shell.status, 200);
  assert.match(shell.headers.get('content-security-policy'), /connect-src 'self'/);
  const captured = await request(base, '/__game/23-aviator/client.html');
  assert.equal(captured.status, 200);
  assert.match(captured.headers.get('content-security-policy'), /sandbox allow-scripts allow-pointer-lock/);
  assert.match(captured.headers.get('content-security-policy'), /default-src 'none'/);
});
