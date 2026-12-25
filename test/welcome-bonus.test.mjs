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
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = {};
  try { data = await res.json(); } catch {}
  return { status: res.status, data };
}

test('Registration welcomeBonus is controlled by Admin Settings (including 0) instead of hardcoded $10,000', { timeout: 30000 }, async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aurum-wb-'));
  fs.copyFileSync(path.join(REPO_ROOT, 'server.js'), path.join(tmpDir, 'server.js'));
  fs.copyFileSync(path.join(REPO_ROOT, 'package.json'), path.join(tmpDir, 'package.json'));
  copyDir(path.join(REPO_ROOT, 'lib'), path.join(tmpDir, 'lib'));
  copyDir(path.join(REPO_ROOT, 'site'), path.join(tmpDir, 'site'));
  fs.mkdirSync(path.join(tmpDir, 'games'), { recursive: true });
  for (const g of MATH21) fs.mkdirSync(path.join(tmpDir, 'games', g.id), { recursive: true });
  const aviatorDir = path.join(tmpDir, 'games', '23-aviator');
  fs.mkdirSync(aviatorDir, { recursive: true });
  fs.copyFileSync(path.join(REPO_ROOT, 'games/23-aviator/demo-model.mjs'), path.join(aviatorDir, 'demo-model.mjs'));

  const port = 19700 + Math.floor(Math.random() * 400);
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
    srv.on('exit', code => { clearTimeout(timer); reject(new Error(`Server exited (${code}): ${out}`)); });
  });

  // Admin login
  const adm = await reqJson(base, '/api/admin/login', {
    method: 'POST', body: { email: 'superadmin@admin.com', password: '654321' },
  });
  assert.equal(adm.status, 200);
  const admToken = adm.data.token;

  // 1. Default welcomeBonus (1000)
  const cfg0 = await reqJson(base, '/api/auth/config');
  assert.equal(cfg0.status, 200);
  assert.equal(cfg0.data.registrationOpen, true);
  assert.equal(cfg0.data.welcomeBonus, 1000);

  const uDef = await reqJson(base, '/api/auth/register', {
    method: 'POST', body: { username: 'wb_def_1', password: 'password123' },
  });
  assert.equal(uDef.status, 200);
  assert.equal(uDef.data.user.tokens, 1000);
  const accDef = await reqJson(base, '/api/sim/account', { token: uDef.data.token });
  assert.equal(accDef.data.tokens, 1000);

  // 2. Admin sets welcomeBonus = 100
  const save100 = await reqJson(base, '/api/admin/settings', {
    method: 'POST', token: admToken, body: { welcomeBonus: 100 },
  });
  assert.equal(save100.status, 200);
  assert.equal(save100.data.settings.welcomeBonus, 100);

  const cfg100 = await reqJson(base, '/api/auth/config');
  assert.equal(cfg100.data.welcomeBonus, 100);

  const u100 = await reqJson(base, '/api/auth/register', {
    method: 'POST', body: { username: 'wb_100_1', password: 'password123' },
  });
  assert.equal(u100.status, 200);
  assert.equal(u100.data.user.tokens, 100);
  const acc100 = await reqJson(base, '/api/sim/account', { token: u100.data.token });
  assert.equal(acc100.data.tokens, 100);

  // 3. Admin sets welcomeBonus = 0 -> user starts with $0.00 and cannot spin without topping up
  const save0 = await reqJson(base, '/api/admin/settings', {
    method: 'POST', token: admToken, body: { welcomeBonus: 0 },
  });
  assert.equal(save0.status, 200);
  assert.equal(save0.data.settings.welcomeBonus, 0);

  const cfgZero = await reqJson(base, '/api/auth/config');
  assert.equal(cfgZero.data.welcomeBonus, 0);

  const u0 = await reqJson(base, '/api/auth/register', {
    method: 'POST', body: { username: 'wb_zero_1', password: 'password123' },
  });
  assert.equal(u0.status, 200);
  assert.equal(u0.data.user.tokens, 0);
  const acc0 = await reqJson(base, '/api/sim/account', { token: u0.data.token });
  assert.equal(acc0.data.tokens, 0);

  const spinZero = await reqJson(base, '/api/sync/spin', {
    method: 'POST', token: u0.data.token, body: { game: '03-gates-olympus-1000', bet: 1, requestId: 'wb_zero_spin_1' },
  });
  assert.equal(spinZero.status, 409);
  assert.equal(spinZero.data.error, 'insufficient_balance');
  assert.equal(spinZero.data.tokens, 0);

  // 4. Fractional welcomeBonus = 250.55
  const saveFrac = await reqJson(base, '/api/admin/settings', {
    method: 'POST', token: admToken, body: { welcomeBonus: 250.55 },
  });
  assert.equal(saveFrac.status, 200);
  const uFrac = await reqJson(base, '/api/auth/register', {
    method: 'POST', body: { username: 'wb_frac_1', password: 'password123' },
  });
  assert.equal(uFrac.status, 200);
  assert.equal(uFrac.data.user.tokens, 250.55);

  // 5. Invalid welcomeBonus inputs rejected with 400 without corrupting saved setting
  for (const bad of [-1, -0.01, '100', null, true, 1000000001, 12.345]) {
    const badRes = await reqJson(base, '/api/admin/settings', {
      method: 'POST', token: admToken, body: { welcomeBonus: bad },
    });
    assert.equal(badRes.status, 400, `Expected 400 for welcomeBonus=${JSON.stringify(bad)}`);
  }
  const stillFrac = await reqJson(base, '/api/admin/settings', { token: admToken });
  assert.equal(stillFrac.data.settings.welcomeBonus, 250.55);

  // 6. Staff creation still grants 0 tokens regardless of welcomeBonus
  const staffRes = await reqJson(base, '/api/admin/staff', {
    method: 'POST', token: admToken, body: { username: 'wb_mod_1', email: 'mod@aurum.dev', password: 'password123', role: 'moder', perms: { users: 1 } },
  });
  assert.equal(staffRes.status, 200);
  const staffLogin = await reqJson(base, '/api/auth/login', {
    method: 'POST', body: { username: 'wb_mod_1', password: 'password123' },
  });
  assert.equal(staffLogin.status, 200);
  assert.equal(staffLogin.data.user.tokens, 0);
});
