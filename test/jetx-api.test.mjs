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

test('JetX HTTP routes authenticate, serve the local shell, expose catalog/admin math, and settle through site virtual credits', { timeout: 30000 }, async t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aurum-jetx-api-'));
  fs.copyFileSync(path.join(ROOT, 'server.js'), path.join(tmp, 'server.js'));
  fs.copyFileSync(path.join(ROOT, 'package.json'), path.join(tmp, 'package.json'));
  copyDir(path.join(ROOT, 'lib'), path.join(tmp, 'lib'));
  copyDir(path.join(ROOT, 'site'), path.join(tmp, 'site'));
  copyDir(path.join(ROOT, 'games/24-jetx'), path.join(tmp, 'games/24-jetx'));
  const aviatorDir = path.join(tmp, 'games', '23-aviator');
  fs.mkdirSync(aviatorDir, { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'games/23-aviator/demo-model.mjs'), path.join(aviatorDir, 'demo-model.mjs'));

  const port = 25000 + Math.floor(Math.random() * 500);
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
    const timer = setTimeout(() => reject(new Error(`JetX test server startup timeout: ${output}`)), 15000);
    server.stdout.on('data', chunk => {
      output += chunk.toString();
      if (output.includes('Ready. Site:')) { clearTimeout(timer); resolve(); }
    });
    server.stderr.on('data', chunk => { output += chunk.toString(); });
    server.on('exit', code => { clearTimeout(timer); reject(new Error(`JetX test server exited (${code}): ${output}`)); });
  });

  assert.equal((await request(base, '/api/jetx/config')).status, 401);
  assert.equal((await request(base, '/api/jetx/history')).status, 401);
  const catalog = await request(base, '/api/sim/games');
  assert.equal(catalog.status, 200);
  const catalogGame = catalog.data.games.find(game => game.id === '24-jetx');
  assert.equal(catalogGame.engine, 'crash');
  assert.equal(catalogGame.roundBased, true);

  const shell = await fetch(`${base}/__game/24-jetx/index.html`);
  assert.equal(shell.status, 200);
  const html = await shell.text();
  assert.match(html, /JetX · локальная серверная FUN MODE/);
  assert.match(html, /96,5%/);
  assert.match(html, /Board\.aspx/);
  assert.match(html, /__game-bootstrap\.js\?game=24-jetx/);
  const image = await fetch(`${base}/__game/24-jetx/assets/plane.webp`);
  assert.equal(image.status, 200);
  assert.equal(image.headers.get('content-type'), 'image/webp');
  const bootstrap = await fetch(`${base}/__game-bootstrap.js?game=24-jetx`);
  assert.equal(bootstrap.status, 200);

  const registration = await request(base, '/api/auth/register', {
    method: 'POST', body: { username: 'jetx_api_player', password: 'password123' },
  });
  assert.equal(registration.status, 200);
  const token = registration.data.token;
  assert.ok(token);
  const reset = await request(base, '/api/sim/reset', { method: 'POST', token, body: {} });
  assert.equal(reset.status, 200);
  assert.equal(reset.data.tokens, 10000);

  const config = await request(base, '/api/jetx/config', { token });
  assert.equal(config.status, 200);
  assert.equal(config.data.gameId, '24-jetx');
  assert.equal(config.data.targetRtp, 96.5);
  assert.equal(config.data.modelGrade, 'approx');
  assert.match(config.data.modelAssumptions, /not a certified or provider-confirmed RTP/i);
  const simSpin = await request(base, '/api/sim/spin', {
    method: 'POST', token, body: { game: '24-jetx', bet: 1 },
  });
  assert.equal(simSpin.status, 400);
  assert.equal(simSpin.data.code, 'ROUND_BASED_GAME');

  const started = await request(base, '/api/jetx/round/start', {
    method: 'POST', token,
    body: { requestId: 'jetx-http-slot-one', slot: 1, bet: 5, mode: 'auto', target: 2 },
  });
  assert.equal(started.status, 200);
  assert.equal(started.data.status, 'betting');
  assert.equal(started.data.tokens, 9995);
  const joined = await request(base, '/api/jetx/round/join', {
    method: 'POST', token,
    body: { requestId: 'jetx-http-slot-two', roundId: started.data.roundId, slot: 2, bet: 2, mode: 'manual' },
  });
  assert.equal(joined.status, 200);
  assert.equal(joined.data.betTotal, 7);
  assert.equal(joined.data.tokens, 9993);
  const resumed = await request(base, '/api/jetx/round/resume', { token });
  assert.equal(resumed.status, 200);
  assert.equal(resumed.data.active, true);
  assert.equal(resumed.data.round.roundId, started.data.roundId);
  const history = await request(base, '/api/jetx/history?limit=10', { token });
  assert.equal(history.status, 200);
  assert.equal(history.data.rounds.length, 0);
});
