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

test('Registration and profile reject malformed email addresses while allowing valid or empty email', { timeout: 30000 }, async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aurum-email-'));
  fs.copyFileSync(path.join(REPO_ROOT, 'server.js'), path.join(tmpDir, 'server.js'));
  fs.copyFileSync(path.join(REPO_ROOT, 'package.json'), path.join(tmpDir, 'package.json'));
  copyDir(path.join(REPO_ROOT, 'lib'), path.join(tmpDir, 'lib'));
  copyDir(path.join(REPO_ROOT, 'site'), path.join(tmpDir, 'site'));
  fs.mkdirSync(path.join(tmpDir, 'games'), { recursive: true });
  for (const g of MATH21) fs.mkdirSync(path.join(tmpDir, 'games', g.id), { recursive: true });
  const aviatorDir = path.join(tmpDir, 'games', '23-aviator');
  fs.mkdirSync(aviatorDir, { recursive: true });
  fs.copyFileSync(path.join(REPO_ROOT, 'games/23-aviator/demo-model.mjs'), path.join(aviatorDir, 'demo-model.mjs'));

  const port = 19850 + Math.floor(Math.random() * 350);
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

  const regInvalidEmails = [
    '23123123',
    'user@domain',
    'user@domain.',
    'user@.com',
    'user@dom..com',
    '@domain.com',
    'a b@domain.com',
  ];
  const allInvalidEmails = [
    ...regInvalidEmails,
    'plainaddress',
    'user@domain.c',
    'a'.repeat(72) + '@test.com',
  ];

  // 1. Invalid email on registration is rejected before user creation
  for (let i = 0; i < regInvalidEmails.length; i++) {
    const uname = `bad_em_${i}`;
    const r = await reqJson(base, '/api/auth/register', {
      method: 'POST',
      body: { username: uname, email: regInvalidEmails[i], password: 'password123' },
    });
    assert.equal(r.status, 400, `Expected 400 for email=${JSON.stringify(regInvalidEmails[i])}`);
    assert.match(r.data.error || '', /valid email/i);
  }

  // Verify rejected usernames were NOT created in DB (can now register with valid email)
  const validReg = await reqJson(base, '/api/auth/register', {
    method: 'POST',
    body: { username: 'bad_em_0', email: 'player@site.domain', password: 'password123' },
  });
  assert.equal(validReg.status, 200);
  assert.equal(validReg.data.user.email, 'player@site.domain');
  const token = validReg.data.token;

  // 2. Empty email remains optional on registration
  const emptyReg = await reqJson(base, '/api/auth/register', {
    method: 'POST',
    body: { username: 'no_email_user', email: '   ', password: 'password123' },
  });
  assert.equal(emptyReg.status, 200);
  assert.equal(emptyReg.data.user.email, '');

  // 3. Invalid email on /api/profile is rejected without overwriting existing email
  for (const bad of allInvalidEmails) {
    const r = await reqJson(base, '/api/profile', {
      method: 'POST',
      token,
      body: { email: bad },
    });
    assert.equal(r.status, 400, `Expected 400 on /api/profile for email=${JSON.stringify(bad)}`);
  }
  const meAfterBad = await reqJson(base, '/api/me', { token });
  assert.equal(meAfterBad.data.user.email, 'player@site.domain');

  // 4. Valid update and clearing email on /api/profile succeed
  const okProf = await reqJson(base, '/api/profile', {
    method: 'POST',
    token,
    body: { email: 'next.name+1@sub.site.com' },
  });
  assert.equal(okProf.status, 200);
  assert.equal(okProf.data.user.email, 'next.name+1@sub.site.com');

  const clearProf = await reqJson(base, '/api/profile', {
    method: 'POST',
    token,
    body: { email: '' },
  });
  assert.equal(clearProf.status, 200);
  assert.equal(clearProf.data.user.email, '');
});
