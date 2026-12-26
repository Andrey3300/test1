#!/usr/bin/env node
import { TIGER,tigerSchema,tigerResume,tigerPaid,tigerCollect,tigerProgress,tigerLast } from './lib/tiger-wallet21.js';
import { OX,oxSchema,oxResume,oxPaid,oxCollect,oxProgress,oxLast } from './lib/ox-wallet21.js';
import { WBS,wbsSchema,wbsResume,wbsPaid,wbsCollect,wbsProgress,wbsLast } from './lib/wbs-wallet21.js';
import { BANDIT,banditSchema,banditResume,banditPaid,banditFinish,banditLast } from './lib/bandit-wallet21.js';
import { RABBIT,rabbitSchema,rabbitResume,rabbitPaid,rabbitCollect,rabbitProgress,rabbitLast } from './lib/rabbit-wallet21.js';
import { STREAK,streakSchema,streakResume,streakPaid,streakCollect,streakProgress,streakLast } from './lib/streak-wallet21.js';
/* AURUM PlayDemo — local catalog and server simulator.
 * Site, admin console, virtual USD balance, and game engines run from a single
 * process. Local state is stored in data/casino.db.
 * Run: node server.js
 */
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { db, createUser, hashPassword, publicUser, simAccount, seed, seedRoot, isStaff, isRoot } from './lib/db.js';
import { MATH21, MATH_ALL, mathGrade } from './lib/games21.js';
import { fairRng } from './lib/engines.js';
import { getSettings, sanitizeWelcomeBonus } from './lib/settings.js';
import { engine21Spin } from './lib/engine21.js';
import { normRounds } from './lib/protocol21.js';
import { bonus21Options } from './lib/bonus21.js';
import { handleAdmin } from './lib/admin.js';
import { handleLabAdmin } from './lib/lab-admin.js';
import { ensureSpinSeedSchema, recordSpinSeed } from './lib/spin-seeds.js';
import { MINES22_ID } from './lib/mines22.js';
import { ensureMinesSchema, minesCashout, minesConfig, minesOddsForRequest, minesPickRound, minesResumeRound, minesStartRound } from './lib/mines-wallet22.js';
import { AVIATOR23_ID } from './lib/aviator-model23.js';
import { ensureAviatorSchema, aviatorCancelBet, aviatorCancelQueuedBet, aviatorCashout, aviatorJoinRound, aviatorPublicConfig, aviatorQueueNextBet, aviatorResumeRound, aviatorRoundHistory, aviatorStartRound } from './lib/aviator-wallet23.js';
import { JETX_ID } from './lib/jetx-model24.js';
import { ensureJetXSchema, jetxCancelBet, jetxCashout, jetxJoinRound, jetxPublicConfig, jetxResumeRound, jetxRoundHistory, jetxStartRound } from './lib/jetx-wallet24.js';
import { FALLEN, fallenSchema, fallenResume, fallenPaid, fallenChoose } from './lib/fallen-wallet21.js';
import { BOOK,bookSchema,bookResume,bookPaid,bookCollect,bookProgress } from './lib/book-wallet21.js';
import { WALKING,walkingSchema,walkingResume,walkingPaid,walkingCollect,walkingProgress } from './lib/walking-wallet21.js';
import { HOT,hotSchema,hotResume,hotPaid,hotCollect,hotProgress } from './lib/hot-wallet21.js';
import { CROWN,crownSchema,crownResume,crownPaid,crownCollect } from './lib/crown-wallet21.js';
import { ERUPTION,eruptionSchema,eruptionResume,eruptionPaid,eruptionCollect,eruptionProgress } from './lib/eruption-wallet21.js';
import { COINS,coinsSchema,coinsResume,coinsPaid,coinsCollect,coinsProgress,coinsLast } from './lib/coins-wallet21.js';
import { PRAGMATIC_GAMES, pragmaticSchema, pragmaticResume, pragmaticPaid, pragmaticSettle } from './lib/pragmatic-wallet21.js';
import { tokenWalletSchema, addTestTokens, testTokenHistory, TOKEN_TOPUP_LIMITS } from './lib/token-wallet21.js';
import { cashRequestsSchema, createCashRequest, listCashRequests, WITHDRAW_LIMITS } from './lib/cash-requests21.js';
import { gameBootstrap } from './lib/game-bootstrap.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const SITE_DIR = path.join(ROOT, 'site');

const HOST = process.env.HOST || '127.0.0.1';
const SITE_PORT = Number(process.env.PORT || 8870);
const AUTO_OPEN = process.env.NO_OPEN !== '1';
const DAY = 86400000;
const round2 = x => Math.round(x * 100) / 100;


seed();
seedRoot();
ensureSpinSeedSchema(db);
ensureMinesSchema(db);
ensureAviatorSchema(db);
ensureJetXSchema(db);
fallenSchema(db);
tokenWalletSchema(db);
cashRequestsSchema(db);
bookSchema(db);
walkingSchema(db);
hotSchema(db);
crownSchema(db);
eruptionSchema(db);
coinsSchema(db);
streakSchema(db);
tigerSchema(db);
oxSchema(db);
wbsSchema(db);
banditSchema(db);
rabbitSchema(db);
pragmaticSchema(db);

const MIME = {
  '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8', '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8', '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8',
  '.atlas': 'text/plain; charset=utf-8', '.strings': 'text/plain; charset=utf-8',
  '.fnt': 'application/xml; charset=utf-8', '.plist': 'application/xml; charset=utf-8',
  '.php': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.avif': 'image/avif',
  '.bmp': 'image/bmp', '.tga': 'image/x-tga', '.dds': 'image/vnd-ms.dds',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.eot': 'application/vnd.ms-fontobject',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.oga': 'audio/ogg', '.wav': 'audio/wav',
  '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.flac': 'audio/flac', '.opus': 'audio/ogg',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.m4v': 'video/mp4',
  '.wasm': 'application/wasm', '.bin': 'application/octet-stream',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json',
  '.atf': 'application/octet-stream', '.pvr': 'application/octet-stream',
  '.ktx': 'image/ktx', '.ktx2': 'image/ktx2', '.basis': 'application/octet-stream', '.pkm': 'application/octet-stream',
  '.zip': 'application/zip', '.dat': 'application/octet-stream',
};
const mimeOf = (name) => MIME[path.extname(name).toLowerCase()] || 'application/octet-stream';

// --- Static file handler for a single root directory ---
function makeHandler(rootDir) {
  return async function handle(req, res) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8', 'Allow': 'GET, HEAD' });
      res.end('Method Not Allowed');
      return;
    }
    let raw;
    try { raw = decodeURIComponent(req.url.split('?')[0].split('#')[0]); }
    catch { res.writeHead(400); res.end('Bad Request'); return; }
    if (raw.includes('\0')) { res.writeHead(400); res.end('Bad Request'); return; }

    let rel = raw.replace(/^\/+/, '') || 'index.html';
    let filePath = path.resolve(rootDir, rel);
    if (filePath !== rootDir && !filePath.startsWith(rootDir + path.sep)) {
      res.writeHead(403); res.end('Forbidden'); return;
    }
    try {
      let st = await stat(filePath);
      if (st.isDirectory()) {
        filePath = path.join(filePath, 'index.html');
        st = await stat(filePath);
      }
      if (!st.isFile()) { res.writeHead(404); res.end('Not Found'); return; }

      const total = st.size;
      const type = mimeOf(filePath);
      const range = req.headers.range;
      let startByte = 0, endByte = total - 1, status = 200;
      if (range) {
        const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
        if (!m || (!m[1] && !m[2])) {
          res.writeHead(416, { 'Content-Range': `bytes */${total}` }); res.end(); return;
        }
        if (m[1]) { startByte = parseInt(m[1], 10); if (m[2]) endByte = Math.min(parseInt(m[2], 10), total - 1); }
        else { const sz = parseInt(m[2], 10); startByte = Math.max(0, total - sz); }
        if (startByte > endByte || startByte >= total) {
          res.writeHead(416, { 'Content-Range': `bytes */${total}` }); res.end(); return;
        }
        status = 206;
      }
      const length = Math.max(0, endByte - startByte + 1);
      const headers = {
        'Content-Type': type,
        'Content-Length': String(length),
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      };
      if (status === 206) headers['Content-Range'] = `bytes ${startByte}-${endByte}/${total}`;
      // Intentionally omit X-Frame-Options / frame-ancestors so the site can embed games in an iframe.
      res.writeHead(status, headers);
      if (req.method === 'HEAD') { res.end(); return; }
      const stream = createReadStream(filePath, { start: startByte, end: endByte });
      stream.on('error', () => { try { res.destroy(); } catch {} });
      res.on('close', () => stream.destroy());
      stream.pipe(res);
    } catch {
      if (res.headersSent) { try { res.end(); } catch {} return; }
      try { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Not Found'); } catch {}
    }
  };
}

const EXTRA_GAMES = [
  { id: '22-mines', name: 'Mines', provider: 'Fa Chai Gaming', engine: 'mines' }
];
const AVIATOR_GAME_ID = AVIATOR23_ID;
const AVIATOR_MAIN_BUNDLE = 'main.41c3b83d282727f1.js';
// The local Aviator shell can use the site API; the separately sandboxed captured client must not receive the site bootstrap.
const ISOLATED_RESEARCH_GAME_IDS = new Set([AVIATOR_GAME_ID]);
const GAME_IDS = new Set([
  ...MATH_ALL.map(g => g.id),
  ...EXTRA_GAMES.map(g => g.id)
]);

function aviatorClientCsp(hostHeader) {
  const rawHost = String(hostHeader || '').toLowerCase();
  const host = /^(?:[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?)(?::[0-9]{1,5})?$/.test(rawHost) ? rawHost : '';
  const localSources = host ? [`http://${host}`, `https://${host}`] : ["'self'"];
  const local = localSources.join(' ');
  return [
    'sandbox allow-scripts allow-pointer-lock',
    "default-src 'none'",
    `script-src 'unsafe-inline' 'unsafe-eval' ${local}`,
    `style-src 'unsafe-inline' ${local}`,
    `img-src data: blob: ${local}`,
    `font-src data: ${local}`,
    `media-src data: blob: ${local}`,
    `connect-src ${local}`,
    `worker-src blob: ${local}`,
    `frame-src ${local}`,
    `base-uri ${local}`,
    "form-action 'none'",
    "object-src 'none'",
    "frame-ancestors 'self'"
  ].join('; ');
}

function aviatorShellCsp() {
  return [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "media-src 'self' data: blob:",
    "connect-src 'self'",
    "worker-src 'none'",
    "frame-src 'self'",
    "base-uri 'self'",
    "form-action 'none'",
    "object-src 'none'",
    "frame-ancestors 'self'"
  ].join('; ');
}

async function serveGameAsset(req, res, url) {
  const match = url.pathname.match(/^\/__game\/([a-z0-9-]+)(\/.*)?$/i);
  if (!match || !GAME_IDS.has(match[1])) { res.writeHead(404); res.end('Not Found'); return; }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow:'GET, HEAD' }); res.end('Method Not Allowed'); return; }
  const isAviator = match[1] === AVIATOR_GAME_ID;
  let rel;
  try { rel = decodeURIComponent((match[2] || '/index.html').replace(/^\//, '')) || 'index.html'; }
  catch { res.writeHead(400); res.end('Bad Request'); return; }
  if (rel.includes('\0')) { res.writeHead(400); res.end('Bad Request'); return; }
  const root = path.resolve(ROOT, 'games', match[1]), file = path.resolve(root, rel);
  if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403); res.end('Forbidden'); return; }
  try {
    let target = file, st = await stat(target);
    if (st.isDirectory()) { target = path.join(target, 'index.html'); st = await stat(target); }
    if (!st.isFile()) { res.writeHead(404); res.end('Not Found'); return; }
    const ext = path.extname(target).toLowerCase(), prefix = '/__game/' + match[1];
    const contentType = match[1] === '21-cash-eruption' && ext === '.ogg' ? 'video/ogg' : mimeOf(target);
    const headers = { 'Content-Type':contentType, 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'strict-origin-when-cross-origin' };
    if (isAviator) {
      // The client runs in a sandbox with an opaque origin; allow only anonymous reads of its local bundle.
      headers['Access-Control-Allow-Origin'] = '*';
      headers['Referrer-Policy'] = 'no-referrer';
    }
    if (isAviator && rel === 'index.html') headers['Content-Security-Policy'] = aviatorShellCsp();
    if (isAviator && rel === 'client.html') headers['Content-Security-Policy'] = aviatorClientCsp(req.headers.host);
    if (target.endsWith(path.join('shared', 'service-worker', 'sw.js'))) headers['Service-Worker-Allowed'] = prefix + '/';
    if (ext === '.html' || ext === '.htm' || ext === '.css') {
      let content = await readFile(target, 'utf8');
      if (ext === '.html') {
        const rootAttribute = /((?:src|href|action|poster|data)\s*=\s*['"])\/(?!\/|api\/|__game\/)/gi;
        content = content.replace(rootAttribute, (_, lead) => lead + prefix + '/');
        content = content.replace(/url\((\s*['"]?)\/(?!\/|api\/|__game\/)/gi, 'url($1' + prefix + '/');
        const relative = path.relative(root, target).replace(/\\/g, '/');
        // IGT fetches devHeader.html as text and extracts every <script> from it.
        // The Aviator research client is deliberately isolated from the generic site-wallet bootstrap.
        if (!/(?:^|\/)devHeader\.html$/i.test(relative) && !isAviator) {
          const bootstrap = '<script src="/__game-bootstrap.js?game=' + match[1] + '"></script>';
          content = /<head[^>]*>/i.test(content) ? content.replace(/<head[^>]*>/i, m => m + bootstrap) : bootstrap + content;
        }
      } else {
        content = content.replace(/url\((\s*['"]?)\/(?!\/|api\/|__game\/)/gi, 'url($1' + prefix + '/');
      }
      const body = Buffer.from(content, 'utf8');
      headers['Content-Length'] = String(body.length);
      res.writeHead(200, headers);
      if (req.method === 'HEAD') res.end(); else res.end(body);
      return;
    }
    if (isAviator && rel === AVIATOR_MAIN_BUNDLE) {
      const source = await readFile(target, 'utf8');
      const capturedConfigPath = 'appConfigPath:"https://app-config.spribegaming.com/aviator/"';
      const localConfigPath = 'appConfigPath:location.protocol+"//"+location.host+"/__game/23-aviator/config/app-config-demo.json?operator="';
      if (source.split(capturedConfigPath).length !== 2) {
        res.writeHead(500, { 'Content-Type':'text/plain; charset=utf-8', 'Cache-Control':'no-store' });
        res.end('Aviator client config adapter did not match the captured build.');
        return;
      }
      const body = Buffer.from(source.replace(capturedConfigPath, localConfigPath), 'utf8');
      headers['Content-Length'] = String(body.length);
      res.writeHead(200, headers);
      if (req.method === 'HEAD') res.end(); else res.end(body);
      return;
    }
    headers['Content-Length'] = String(st.size);
    headers['Accept-Ranges'] = 'bytes';
    const range = req.headers.range;
    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
      if (!m || (!m[1] && !m[2])) { res.writeHead(416, { 'Content-Range':'bytes */' + st.size }); res.end(); return; }
      let start = 0, end = st.size - 1;
      if (m[1]) { start = parseInt(m[1], 10); if (m[2]) end = Math.min(parseInt(m[2], 10), st.size - 1); }
      else start = Math.max(0, st.size - parseInt(m[2], 10));
      if (start > end || start >= st.size) { res.writeHead(416, { 'Content-Range':'bytes */' + st.size }); res.end(); return; }
      headers['Content-Length'] = String(end - start + 1);
      headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + st.size;
      res.writeHead(206, headers);
      if (req.method === 'HEAD') { res.end(); return; }
      createReadStream(target, { start, end }).pipe(res);
      return;
    }
    res.writeHead(200, headers);
    if (req.method === 'HEAD') { res.end(); return; }
    createReadStream(target).pipe(res);
  } catch {
    if (!res.headersSent) { res.writeHead(404, { 'Content-Type':'text/plain; charset=utf-8' }); res.end('Not Found'); }
    else res.end();
  }
}

// ============================ BACKEND (auth / wallet / admin) ============================
const LOCKED_ERR_EN = new Map([
  ['Кассовые функции отключены; здесь используются только виртуальные жетоны.', 'Cashier features are disabled; only dollars (USD) are used here.'],
  ['Неверный логин или пароль', 'Invalid username or password'],
  ['Аккаунт заблокирован', 'Account is blocked'],
  ['Недостаточно прав в этом разделе', 'Insufficient permissions for this section'],
  ['Только для администраторов', 'Administrators only'],
  ['Только обычные игроки управляются здесь', 'Only regular player accounts can be managed here'],
  ['Логин: 3–20 символов', 'Username must be 3–20 characters'],
  ['Пароль: минимум 6 символов', 'Password must be at least 6 characters'],
  ['Логин занят', 'Username is already taken'],
  ['Email занят', 'Email is already in use'],
  ['Root-аккаунт защищён', 'Root account is protected'],
  ['Нельзя разжаловать последнего администратора', 'Cannot demote the last administrator'],
  ['Нельзя заблокировать себя', 'Cannot block your own account'],
  ['Нельзя заблокировать последнего администратора', 'Cannot block the last administrator'],
  ['Нельзя удалить себя', 'Cannot delete your own account'],
  ['Нельзя удалить последнего администратора', 'Cannot delete the last administrator'],
  ['Введите от 1 до 100 000 000 жетонов, не более двух знаков после запятой.', 'Enter between $1 and $100,000,000, with up to two decimal places.'],
  ['Нужен корректный идентификатор запроса пополнения.', 'A valid top-up request ID is required.'],
  ['Неизвестный способ пополнения.', 'Unknown top-up method.'],
  ['Неизвестный тип заявки.', 'Unknown request type.'],
  ['Неизвестный способ операции.', 'Unknown payment method.'],
  ['Некорректный адрес кошелька для выбранной монеты.', 'Invalid wallet address for the selected coin.'],
  ['Недостаточно средств для вывода.', 'Insufficient balance for this withdrawal.'],
  ['Этот запрос уже использован для другой заявки.', 'This request ID has already been used for a different request.'],
  ['Заявка не найдена.', 'Request not found.'],
  ['Заявка уже обработана.', 'This request has already been reviewed.'],
  ['Неизвестное действие.', 'Unknown action.'],
  ['Этот запрос уже использован для другой суммы.', 'This request ID has already been used for a different amount.'],
  ['Лимит тестового баланса — 1 000 000 000 жетонов.', 'Maximum balance limit is $1,000,000,000.'],
  ['Insufficient Fallen credits', 'Insufficient balance. Top up or reset your balance in Account.'],
  ['серверная модель', 'server model'],
]);
function localizeApiPayload(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return data;
  let copy = null;
  for (const k of ['error', 'message', 'engine']) {
    if (typeof data[k] === 'string' && LOCKED_ERR_EN.has(data[k])) {
      if (!copy) copy = { ...data };
      copy[k] = LOCKED_ERR_EN.get(data[k]);
    }
  }
  return copy || data;
}
function sendSyncSpinError(res, u, err, code, fallbackMsg) {
  if (err?.status === 409 && /insufficient|not enough|no credit|low balance/i.test(String(err.message || ''))) {
    const acc = simAccount(u.id);
    return json(res, 409, {
      error: 'insufficient_balance',
      code: 'INSUFFICIENT_BALANCE',
      message: 'Insufficient balance. Top up your balance or lower the bet.',
      balance: acc.tokens,
      tokens: acc.tokens,
      balanceCents: Math.round(acc.tokens * 100),
      nonce: acc.nonce,
    });
  }
  if (!err?.status) console.error(fallbackMsg, err);
  return json(res, err?.status || 500, { error: code, message: err?.status ? err.message : fallbackMsg });
}

function json(res, code, data) {
  const body = JSON.stringify(localizeApiPayload(data));
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > 65536) { reject(new Error('body too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch { reject(new Error('bad json')); } });
    req.on('error', reject);
  });
}
const rateBuckets = new Map();
function rateLimit(key, limit, windowMs) {
  const now = Date.now();
  const b = rateBuckets.get(key) || { count: 0, reset: now + windowMs };
  if (now > b.reset) { b.count = 0; b.reset = now + windowMs; }
  b.count++;
  rateBuckets.set(key, b);
  return b.count <= limit;
}
function createSession(uid) {
  const token = crypto.randomBytes(24).toString('hex');
  const now = Date.now();
  db.prepare('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run(token, uid, now, now + 7 * DAY);
  return token;
}
function getUser(req) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return null;
  const s = db.prepare('SELECT * FROM sessions WHERE token = ?').get(token);
  if (!s || s.expires_at < Date.now()) return null;
  return db.prepare('SELECT * FROM users WHERE id = ?').get(s.user_id) || null;
}
function guardActive(u, res) {
  if (isStaff(u)) return true;
  if (u.blocked) { json(res, 403, { error: 'blocked', message: 'Account is blocked' }); return false; }
  if (u.self_excluded_until > Date.now()) { json(res, 403, { error: 'self_excluded', until: u.self_excluded_until }); return false; }
  if (getSettings().maintenance) { json(res, 503, { error: 'maintenance', message: 'Site is under maintenance, please check back later' }); return false; }
  return true;
}

async function handleApi(req, res, url) {
  const p = url.pathname;
  const method = req.method;
  const ip = req.socket.remoteAddress || 'local';
  const body = (method === 'POST') ? await readBody(req) : {};
  const u = getUser(req);
  const needAuth = () => { if (!u) { json(res, 401, { error: 'unauthorized' }); return false; } return true; };

  // Native game visuals call this compatibility API. It uses the same isolated
  // virtual-token ledger and engine as the catalog simulator; cash endpoints stay disabled.
  if (/^\/api\/games\/[a-z0-9-]+\/spin$/.test(p) || ['/api/wallet/deposit','/api/wallet/withdraw','/api/transactions','/api/spins','/api/stats'].includes(p)) {
    return json(res, 410, { error: 'disabled', message: 'Game actions are only available in local mode with USD.' });
  }

  if (p.startsWith('/api/sync/')) {
    if (!needAuth()) return;
    if (p === '/api/sync/start' && method === 'GET') {
      if (!guardActive(u, res)) return;
      const gameId = String(url.searchParams.get('game') || '');
      const game = MATH21.find(g => g.id === gameId);
      if (!game) return json(res, 404, { error:'game', message:'Game not found.' });
      const gameStatus = db.prepare('SELECT enabled FROM games WHERE id = ?').get(game.id);
      if (gameStatus && !gameStatus.enabled) return json(res, 403, { error:'disabled', message:'Game is disabled by administrator.' });
      const account = simAccount(u.id);
      return json(res, 200, { balance:account.tokens, tokens:account.tokens, nonce:account.nonce, seedHash:u.seed_hash, clientSeed:u.client_seed, k:1, win:0, fs:false, ...(game.id===TIGER?{resume:tigerResume(db,u.id),lastGame:tigerLast(db,u.id)}:game.id===OX?{resume:oxResume(db,u.id),lastGame:oxLast(db,u.id)}:game.id===WBS?{resume:wbsResume(db,u.id),lastGame:wbsLast(db,u.id)}:game.id===BANDIT?{resume:banditResume(db,u.id),lastGame:banditLast(db,u.id)}:game.id===RABBIT?{resume:rabbitResume(db,u.id),lastGame:rabbitLast(db,u.id)}:game.id===FALLEN?{resume:fallenResume(db,u.id)}:game.id===BOOK?{resume:bookResume(db,u.id)}:game.id===WALKING?{resume:walkingResume(db,u.id)}:game.id===HOT?{resume:hotResume(db,u.id)}:game.id===CROWN?{resume:crownResume(db,u.id)}:game.id===ERUPTION?{resume:eruptionResume(db,u.id)}:game.id===STREAK?{resume:streakResume(db,u.id),lastGame:streakLast(db,u.id)}:game.id===COINS?{resume:coinsResume(db,u.id),lastGame:coinsLast(db,u.id)}:PRAGMATIC_GAMES.has(game.id)?{resume:pragmaticResume(db,u.id,game.id)}:{}) });
    }
    if (p === '/api/sync/topup' && method === 'POST') {
      return json(res, 410, { error:'disabled', message:'Top-ups are available via /api/sim/topup in your Account.' });
    }
    if (['/api/sync/rabbit/finish','/api/sync/rabbit/step'].includes(p) && method==='POST') {
      if (!guardActive(u,res)) return;
      try { return json(res,200,p.endsWith('finish')?rabbitCollect(db,u.id,body):rabbitProgress(db,u.id,body)); }
      catch(err){if(!err.status)console.error('Rabbit cycle failed',err);return json(res,err.status||500,{error:'rabbit_cycle',message:err.status?err.message:'Rabbit cycle failed'});}
    }
    if (['/api/sync/tiger/finish','/api/sync/tiger/step'].includes(p) && method==='POST') {
      if (!guardActive(u,res)) return;
      try { return json(res,200,p.endsWith('finish')?tigerCollect(db,u.id,body):tigerProgress(db,u.id,body)); }
      catch(err){if(!err.status)console.error('Tiger cycle failed',err);return json(res,err.status||500,{error:'tiger_cycle',message:err.status?err.message:'Tiger cycle failed'});}
    }
    if (['/api/sync/ox/finish','/api/sync/ox/step'].includes(p) && method==='POST') {
      if (!guardActive(u,res)) return;
      try { return json(res,200,p.endsWith('finish')?oxCollect(db,u.id,body):oxProgress(db,u.id,body)); }
      catch(err){if(!err.status)console.error('Ox cycle failed',err);return json(res,err.status||500,{error:'ox_cycle',message:err.status?err.message:'Ox cycle failed'});}
    }
    if (['/api/sync/wbs/finish','/api/sync/wbs/step'].includes(p) && method==='POST') {
      if (!guardActive(u,res)) return;
      try { return json(res,200,p.endsWith('finish')?wbsCollect(db,u.id,body):wbsProgress(db,u.id,body)); }
      catch(err){if(!err.status)console.error('Wild Bounty Showdown cycle failed',err);return json(res,err.status||500,{error:'wbs_cycle',message:err.status?err.message:'Wild Bounty Showdown cycle failed'});}
    }
    if (p === '/api/sync/bandit/finish' && method === 'POST') {
      if (!guardActive(u,res)) return;
      try { return json(res,200,banditFinish(db,u.id,body)); }
      catch(err){if(!err.status)console.error('Le Bandit finish failed',err);return json(res,err.status||500,{error:'bandit_cycle',message:err.status?err.message:'Le Bandit finish failed'});}
    }
    if (['/api/sync/streak/finish','/api/sync/streak/step'].includes(p) && method==='POST') {
      if (!guardActive(u,res)) return;
      try { return json(res,200,p.endsWith('finish')?streakCollect(db,u.id,body):streakProgress(db,u.id,body)); }
      catch(err){if(!err.status)console.error('Streak cycle failed',err);return json(res,err.status||500,{error:'streak_cycle',message:err.status?err.message:'Streak cycle failed'});}
    }
    if (['/api/sync/coins/finish','/api/sync/coins/step'].includes(p) && method==='POST') {
      if (!guardActive(u,res)) return;
      try { return json(res,200,p.endsWith('finish')?coinsCollect(db,u.id,body):coinsProgress(db,u.id,body)); }
      catch(err){if(!err.status)console.error('Coins cycle failed',err);return json(res,err.status||500,{error:'coins_cycle',message:err.status?err.message:'Coins cycle failed'});}
    }
    if (['/api/sync/eruption/finish','/api/sync/eruption/step'].includes(p) && method==='POST') {
      if (!guardActive(u,res)) return;
      try { return json(res,200,p.endsWith('finish')?eruptionCollect(db,u.id,body):eruptionProgress(db,u.id,body)); }
      catch(err){if(!err.status)console.error('Cash Eruption cycle failed',err);return json(res,err.status||500,{error:'eruption_cycle',message:err.status?err.message:'Cash Eruption cycle failed'});}
    }
    if (p==='/api/sync/crown/collect' && method==='POST') {
      if (!guardActive(u,res)) return;
      try { return json(res,200,crownCollect(db,u.id,body)); }
      catch(err){if(!err.status)console.error('Crown collect failed',err);return json(res,err.status||500,{error:'crown_cycle',message:err.status?err.message:'Crown cycle failed'});}
    }
    if (['/api/sync/hot/finish','/api/sync/hot/step'].includes(p) && method==='POST') {
      if (!guardActive(u,res)) return;
      try { return json(res,200,p.endsWith('finish')?hotCollect(db,u.id,body):hotProgress(db,u.id,body)); }
      catch(err){if(!err.status)console.error('Hot cycle failed',err);return json(res,err.status||500,{error:'hot_cycle',message:err.status?err.message:'Hot cycle failed'});}
    }
    if (['/api/sync/walking/finish','/api/sync/walking/step'].includes(p) && method==='POST') {
      if (!guardActive(u,res)) return;
      try { return json(res,200,p.endsWith('finish')?walkingCollect(db,u.id,body):walkingProgress(db,u.id,body)); }
      catch(err){if(!err.status)console.error('Walking cycle failed',err);return json(res,err.status||500,{error:'walking_cycle',message:err.status?err.message:'Walking cycle failed'});}
    }
    if (['/api/sync/book/collect','/api/sync/book/progress'].includes(p) && method==='POST') {
      if (!guardActive(u,res)) return;
      try { return json(res,200,p.endsWith('collect')?bookCollect(db,u.id,body):bookProgress(db,u.id,body)); }
      catch(err){if(!err.status)console.error('Book cycle failed',err);return json(res,err.status||500,{error:'book_cycle',message:err.status?err.message:'Book cycle failed'});}
    }
    if (p === '/api/sync/fallen/choice' && method === 'POST') {
      if (!guardActive(u, res)) return;
      try {
        const out = fallenChoose(db, u.id, body);
        try {
          const cyc = db.prepare('SELECT seed, stake, options_json, choice FROM fallen_cycles WHERE user_id=? AND spin_id=?').get(u.id, out.id);
          if (cyc && cyc.choice !== null && cyc.choice !== undefined) {
            const opts = JSON.parse(cyc.options_json || '{}');
            opts.fsSymbol = Number(cyc.choice) + 3;
            recordSpinSeed(db, { spinId: out.id, userId: u.id, gameId: FALLEN, nonce: out.nonce, tag: 'fallen-v1', derivedSeed: cyc.seed, stake: cyc.stake, bet: out.bet, options: opts });
          }
        } catch {}
        return json(res, 200, out);
      }
      catch (err) { if (!err.status) console.error('Fallen choice failed',err); return json(res, err.status||500, {error:'fallen_choice',message:err.status?err.message:'Fallen settlement failed'}); }
    }
    if (p === '/api/sync/spin' && method === 'POST') {
      if (!guardActive(u, res)) return;
      const rateGame = String(body.game || '');
      if (rateGame === JETX_ID) return json(res, 400, { error:'round_based_game', code:'ROUND_BASED_GAME', message:'JetX uses server-managed crash rounds. Use /api/jetx/round/start, /join, /cashout, and /resume.' });
      if (!rateLimit(`sync:${u.id}:${rateGame}`, 400, 60000) || !rateLimit(`sync-all:${u.id}`, 2400, 60000)) return json(res, 429, { error:'rate', message:'Too many spins, please wait a moment.' });
      const game = MATH21.find(g => g.id === rateGame);
      const bet = round2(Number(body.bet));
      if (!game) return json(res, 404, { error:'game', message:'Game not found.' });
      const gameStatus = db.prepare('SELECT enabled FROM games WHERE id = ?').get(game.id);
      if (gameStatus && !gameStatus.enabled) return json(res, 403, { error:'disabled', message:'Game is disabled by administrator.' });
      if (game.id===TIGER) {
        simAccount(u.id);
        try { return json(res,200,tigerPaid(db,u.id,body,()=>crypto.createHmac('sha256',u.server_seed).update(`tiger-v1:${u.client_seed}:${simAccount(u.id).nonce+1}`).digest('hex'))); }
        catch(err){return sendSyncSpinError(res,u,err,'tiger_spin','Tiger spin failed');}
      }
      if (game.id===OX) {
        simAccount(u.id);
        try { return json(res,200,oxPaid(db,u.id,body,()=>crypto.createHmac('sha256',u.server_seed).update(`ox-v1:${u.client_seed}:${simAccount(u.id).nonce+1}`).digest('hex'))); }
        catch(err){return sendSyncSpinError(res,u,err,'ox_spin','Ox spin failed');}
      }
      if (game.id===WBS) {
        simAccount(u.id);
        try { return json(res,200,wbsPaid(db,u.id,body,()=>crypto.createHmac('sha256',u.server_seed).update(`wbs-v1:${u.client_seed}:${simAccount(u.id).nonce+1}`).digest('hex'))); }
        catch(err){return sendSyncSpinError(res,u,err,'wbs_spin','Wild Bounty Showdown spin failed');}
      }
      if (game.id===BANDIT) {
        simAccount(u.id);
        try { return json(res,200,banditPaid(db,u.id,body,()=>crypto.createHmac('sha256',u.server_seed).update(`bandit-v1:${u.client_seed}:${simAccount(u.id).nonce+1}`).digest('hex'))); }
        catch(err){return sendSyncSpinError(res,u,err,'bandit_spin','Le Bandit spin failed');}
      }
      if (game.id===RABBIT) {
        simAccount(u.id);
        try { return json(res,200,rabbitPaid(db,u.id,body,()=>crypto.createHmac('sha256',u.server_seed).update(`rabbit-v1:${u.client_seed}:${simAccount(u.id).nonce+1}`).digest('hex'))); }
        catch(err){return sendSyncSpinError(res,u,err,'rabbit_spin','Rabbit spin failed');}
      }
      if (game.id===STREAK) {
        simAccount(u.id);
        try { return json(res,200,streakPaid(db,u.id,body,()=>crypto.createHmac('sha256',u.server_seed).update(`streak-v1:${u.client_seed}:${simAccount(u.id).nonce+1}`).digest('hex'))); }
        catch(err){return sendSyncSpinError(res,u,err,'streak_spin','Lucky Streak spin failed');}
      }
      if (game.id===COINS) {
        simAccount(u.id);
        try { return json(res,200,coinsPaid(db,u.id,body,()=>crypto.createHmac('sha256',u.server_seed).update(`coins-v1:${u.client_seed}:${simAccount(u.id).nonce+1}`).digest('hex'))); }
        catch(err){return sendSyncSpinError(res,u,err,'coins_spin','Crown Coins spin failed');}
      }
      if (game.id===ERUPTION) {
        simAccount(u.id);
        try { return json(res,200,eruptionPaid(db,u.id,body,()=>crypto.createHmac('sha256',u.server_seed).update(`eruption-v1:${u.client_seed}:${simAccount(u.id).nonce+1}`).digest('hex'))); }
        catch(err){return sendSyncSpinError(res,u,err,'eruption_spin','Cash Eruption spin failed');}
      }
      if (game.id===CROWN) {
        simAccount(u.id);
        try { return json(res,200,crownPaid(db,u.id,body,()=>crypto.createHmac('sha256',u.server_seed).update(`crown-v1:${u.client_seed}:${simAccount(u.id).nonce+1}`).digest('hex'))); }
        catch(err){return sendSyncSpinError(res,u,err,'crown_spin','Crown spin failed');}
      }
      if (game.id===HOT) {
        simAccount(u.id);
        try { return json(res,200,hotPaid(db,u.id,body,()=>crypto.createHmac('sha256',u.server_seed).update(`hot-v1:${u.client_seed}:${simAccount(u.id).nonce+1}`).digest('hex'))); }
        catch(err){return sendSyncSpinError(res,u,err,'hot_spin','Hot spin failed');}
      }
      if (game.id===WALKING) {
        simAccount(u.id);
        try { return json(res,200,walkingPaid(db,u.id,body,()=>crypto.createHmac('sha256',u.server_seed).update(`walking-v1:${u.client_seed}:${simAccount(u.id).nonce+1}`).digest('hex'))); }
        catch(err){return sendSyncSpinError(res,u,err,'walking_spin','Walking spin failed');}
      }
      if (game.id===BOOK) {
        simAccount(u.id);
        try { return json(res,200,bookPaid(db,u.id,body,()=>crypto.createHmac('sha256',u.server_seed).update(`book-v1:${u.client_seed}:${simAccount(u.id).nonce+1}`).digest('hex'))); }
        catch(err){return sendSyncSpinError(res,u,err,'book_spin','Book spin failed');}
      }
      if (game.id===FALLEN) {
        simAccount(u.id);
        try {
          const out = fallenPaid(db,u.id,body,()=>crypto.createHmac('sha256',u.server_seed).update(`fallen-v1:${u.client_seed}:${simAccount(u.id).nonce+1}`).digest('hex'));
          try {
            const cyc = db.prepare('SELECT seed, stake, options_json, choice FROM fallen_cycles WHERE user_id=? AND spin_id=?').get(u.id, out.id);
            if (cyc) {
              const opts = JSON.parse(cyc.options_json || '{}');
              if (cyc.choice !== null && cyc.choice !== undefined) opts.fsSymbol = Number(cyc.choice) + 3;
              else if (out.result?.pendingChoice) opts.deferChoice = true;
              recordSpinSeed(db, { spinId: out.id, userId: u.id, gameId: FALLEN, nonce: out.nonce, tag: 'fallen-v1', derivedSeed: cyc.seed, stake: cyc.stake, bet: out.bet, options: opts });
            }
          } catch {}
          return json(res, 200, out);
        }
        catch (err) { return sendSyncSpinError(res, u, err, 'fallen_spin', 'Fallen settlement failed'); }
      }
      if (PRAGMATIC_GAMES.has(game.id)) {
        simAccount(u.id);
        try { return json(res, 200, pragmaticPaid(db, u, game, body, { fairRng, engine21Spin, bonus21Options, mathGrade })); }
        catch (err) { return sendSyncSpinError(res, u, err, 'pragmatic_spin', 'Failed to calculate spin.'); }
      }
      // Feature buy: bet = full purchase cost (may exceed the normal spin cap).
      const bought = Number(body.buy) > 0 || Number(body.purchase) > 0;
      // Step-by-step bonus delivery — {fs:true, fsIndex:n}: zero bet and no balance
      // change (total bonus payout was already credited by the initiating spin).
      if (body.fs) {
        const sess = db.prepare('SELECT * FROM fs_sessions WHERE user_id = ?').get(u.id);
        if (!sess || sess.game_id !== game.id) return json(res, 409, { error:'no_fs_session', message:'No active bonus session for this game.' });
        const account = simAccount(u.id);
        let rounds = [];
        try { rounds = JSON.parse(sess.rounds_json) || []; } catch {}
        const fsTotal = Number(sess.fs_total) || 0;
        const n = Number(body.fsIndex) || Number(sess.fs_index) || 1;
        if (!(n >= 1) || n > fsTotal || !rounds[n]) {
          db.prepare('DELETE FROM fs_sessions WHERE user_id = ?').run(u.id);
          return json(res, 200, { balance:account.tokens, tokens:account.tokens, bet:0, win:0, fs:true, done:true, fsTotal, rounds:[] });
        }
        const round = rounds[n];
        const cum = round2(Number(sess.base_win) + rounds.slice(1, n + 1).reduce((s, r) => s + (Number(r.win) || 0), 0));
        db.prepare('UPDATE fs_sessions SET fs_index = ? WHERE user_id = ?').run(n + 1, u.id);
        return json(res, 200, { balance:account.tokens, tokens:account.tokens, bet:0, win:0, fs:true, fsIndex:n, fsTotal, total:cum, round, rounds:[round], done:false, nonce:account.nonce });
      }
      if (!(bet >= 0.1) || bet > (bought ? 1000000 : 1000)) return json(res, 400, { error:'bad bet', message:bought ? 'Purchase cost must not exceed $1,000,000.' : 'Bet must be between $0.10 and $1,000.' });
      const account = simAccount(u.id);
      if (account.tokens < bet) return json(res, 409, { error:'insufficient_balance', code:'INSUFFICIENT_BALANCE', message:'Insufficient balance. Top up or reset your balance in Account.', balance:account.tokens, tokens:account.tokens, balanceCents:Math.round(account.tokens*100), nonce:account.nonce });
      const nonce = account.nonce + 1;
      const rng = fairRng(u.server_seed, u.client_seed, nonce);
      let purchase;
      try { purchase = bonus21Options(game.id, bet, bought, body.purchaseType ?? 0, body.ante ?? false, body.ind); }
      catch { return json(res, 400, { error:'bad_purchase', message:'Unknown bet or bonus purchase option.' }); }
      let result;
      try { result = engine21Spin(game.id, rng, purchase.stake, purchase.options); }
      catch (err) { console.error('sim spin failed', game.id, err); return json(res, 500, { error:'simulation', message:'Failed to calculate spin.' }); }
      const win = round2(Math.max(0, Number(result.totalWin) || 0));
      const tokens = round2(account.tokens - bet + win);
      const now = Date.now();
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare('UPDATE sim_accounts SET tokens = ?, nonce = ? WHERE user_id = ?').run(tokens, nonce, u.id);
        const row = db.prepare('INSERT INTO sim_spins (user_id, game_id, bet, win, nonce, feature, model_grade, result_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .run(u.id, game.id, bet, win, nonce, result.fs ? 1 : 0, result.modelGrade || mathGrade(game), JSON.stringify(result), now);
        // Track active bonus session (or clear the previous one).
        if (result.fs && Number(result.fs.played ?? result.fs.awarded ?? 0) > 0) {
          const rounds = normRounds(result);
          const baseWin = round2(Number(rounds[0]?.win) || 0);
          const fsTotal = Number(result.fs.played ?? result.fs.awarded ?? 0);
          db.prepare('INSERT OR REPLACE INTO fs_sessions (user_id, game_id, bet, spin_id, rounds_json, fs_total, fs_index, base_win, total_win, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
            .run(u.id, game.id, bet, Number(row.lastInsertRowid), JSON.stringify(rounds), fsTotal, 1, baseWin, win, now);
        } else db.prepare('DELETE FROM fs_sessions WHERE user_id = ?').run(u.id);
        db.prepare('INSERT OR IGNORE INTO games (id, plays) VALUES (?, 0)').run(game.id);
        db.prepare('UPDATE games SET plays = plays + 1 WHERE id = ?').run(game.id);
        const id = Number(row.lastInsertRowid);
        recordSpinSeed(db, { spinId: id, userId: u.id, gameId: game.id, nonce, serverSeed: u.server_seed, clientSeed: u.client_seed, stake: purchase.stake, bet, options: purchase.options });
        db.exec('COMMIT');
        return json(res, 200, { id, balance:tokens, tokens, bet, win, k:bet > 0 ? win / bet : 1, fs:!!result.fs, buy:bought, nonce, seedHash:u.seed_hash, clientSeed:u.client_seed, result, rounds:normRounds(result), replay:{ bet, win, fs:!!result.fs, buy:bought, grade: result.modelGrade || mathGrade(game) } });
      } catch (err) {
        db.exec('ROLLBACK');
        console.error('sim spin settlement failed', game.id, err);
        return json(res, 500, { error:'settlement', message:'Failed to save spin result.' });
      }
    }
    if (p === '/api/sync/settle' && method === 'POST') {
      if (!guardActive(u, res)) return;
      try { return json(res, 200, pragmaticSettle(db, u.id, body)); }
      catch (err) {
        if (!err.status) console.error('Settle failed', err);
        return json(res, err.status || 500, { error: 'settle', message: err.status ? err.message : 'Settle failed' });
      }
    }
    return json(res, 404, { error:'not_found' });
  }

  if (p.startsWith('/api/aviator/')) {
    if (!needAuth()) return;
    if (method === 'GET' && p === '/api/aviator/config') return json(res, 200, aviatorPublicConfig());
    if (method === 'GET' && p === '/api/aviator/history') {
      try { return json(res, 200, aviatorRoundHistory(db, u, url.searchParams.get('limit'))); }
      catch (err) {
        if (!err.status) console.error('Aviator history failed', err);
        return json(res, err.status || 500, { error: err.code || 'aviator_history', message: err.status ? err.message : 'Aviator history could not be loaded.' });
      }
    }
    if (method === 'GET' && p === '/api/aviator/round/resume') {
      if (!rateLimit(`aviator:${u.id}`, 180, 60000)) return json(res, 429, { error: 'rate', message: 'Too many Aviator requests. Please wait.' });
      try { return json(res, 200, aviatorResumeRound(db, u)); }
      catch (err) {
        if (!err.status) console.error('Aviator resume failed', err);
        return json(res, err.status || 500, { error: err.code || 'aviator_resume', message: err.status ? err.message : 'Aviator round could not be resumed.' });
      }
    }
    if (method !== 'POST') return json(res, 405, { error: 'method', message: 'Method not allowed.' });
    const operation = {
      '/api/aviator/round/start': 'start',
      '/api/aviator/round/join': 'join',
      '/api/aviator/round/cancel': 'cancel',
      '/api/aviator/round/cashout': 'cashout',
      '/api/aviator/round/queue': 'queue',
      '/api/aviator/round/queue/cancel': 'queue-cancel',
    }[p];
    if (!operation) return json(res, 404, { error: 'not_found', message: 'Aviator route not found.' });
    if (!rateLimit(`aviator:${u.id}`, 180, 60000)) return json(res, 429, { error: 'rate', message: 'Too many Aviator requests. Please wait.' });
    if (operation === 'start' || operation === 'join' || operation === 'queue') {
      if (!guardActive(u, res)) return;
      const gameStatus = db.prepare('SELECT enabled FROM games WHERE id = ?').get(AVIATOR_GAME_ID);
      if (gameStatus && !gameStatus.enabled) return json(res, 403, { error: 'disabled', message: 'Aviator is disabled by administrator.' });
    }
    try {
      const result = operation === 'start' ? aviatorStartRound(db, u, body)
        : operation === 'join' ? aviatorJoinRound(db, u, body)
          : operation === 'cancel' ? aviatorCancelBet(db, u, body)
            : operation === 'queue' ? aviatorQueueNextBet(db, u, body)
              : operation === 'queue-cancel' ? aviatorCancelQueuedBet(db, u, body)
                : aviatorCashout(db, u, body);
      return json(res, 200, result);
    } catch (err) {
      if (!err.status) console.error(`Aviator ${operation} failed`, err);
      return json(res, err.status || 500, {
        error: err.code || `aviator_${operation}`,
        code: err.code || 'AVIATOR_ERROR',
        message: err.status ? err.message : 'Aviator server request failed.',
        ...(err.balance != null ? { balance: err.balance } : {}),
        ...(err.tokens != null ? { tokens: err.tokens } : {}),
        ...(err.nonce != null ? { nonce: err.nonce } : {}),
      });
    }
  }

  if (p.startsWith('/api/jetx/')) {
    if (!needAuth()) return;
    if (method === 'GET' && p === '/api/jetx/config') return json(res, 200, jetxPublicConfig());
    if (method === 'GET' && p === '/api/jetx/history') {
      try { return json(res, 200, jetxRoundHistory(db, u, url.searchParams.get('limit'))); }
      catch (err) {
        if (!err.status) console.error('JetX history failed', err);
        return json(res, err.status || 500, { error: err.code || 'jetx_history', message: err.status ? err.message : 'JetX history could not be loaded.' });
      }
    }
    if (method === 'GET' && p === '/api/jetx/round/resume') {
      if (!rateLimit(`jetx:${u.id}`, 240, 60000)) return json(res, 429, { error: 'rate', message: 'Too many JetX requests. Please wait.' });
      try { return json(res, 200, jetxResumeRound(db, u)); }
      catch (err) {
        if (!err.status) console.error('JetX resume failed', err);
        return json(res, err.status || 500, { error: err.code || 'jetx_resume', message: err.status ? err.message : 'JetX round could not be resumed.' });
      }
    }
    if (method !== 'POST') return json(res, 405, { error: 'method', message: 'Method not allowed.' });
    const operation = {
      '/api/jetx/round/start': 'start',
      '/api/jetx/round/join': 'join',
      '/api/jetx/round/cancel': 'cancel',
      '/api/jetx/round/cashout': 'cashout',
    }[p];
    if (!operation) return json(res, 404, { error: 'not_found', message: 'JetX route not found.' });
    if (!rateLimit(`jetx:${u.id}`, 240, 60000)) return json(res, 429, { error: 'rate', message: 'Too many JetX requests. Please wait.' });
    if (operation === 'start' || operation === 'join') {
      if (!guardActive(u, res)) return;
      const gameStatus = db.prepare('SELECT enabled FROM games WHERE id = ?').get(JETX_ID);
      if (gameStatus && !gameStatus.enabled) return json(res, 403, { error: 'disabled', message: 'JetX is disabled by administrator.' });
    }
    try {
      const result = operation === 'start' ? jetxStartRound(db, u, body)
        : operation === 'join' ? jetxJoinRound(db, u, body)
          : operation === 'cancel' ? jetxCancelBet(db, u, body)
            : jetxCashout(db, u, body);
      return json(res, 200, result);
    } catch (err) {
      if (!err.status) console.error(`JetX ${operation} failed`, err);
      return json(res, err.status || 500, {
        error: err.code || `jetx_${operation}`,
        code: err.code || 'JETX_ERROR',
        message: err.status ? err.message : 'JetX server request failed.',
        ...(err.balance != null ? { balance: err.balance } : {}),
        ...(err.tokens != null ? { tokens: err.tokens } : {}),
        ...(err.nonce != null ? { nonce: err.nonce } : {}),
      });
    }
  }

  if (p.startsWith('/api/mines/')) {
    if (!needAuth()) return;
    if (method === 'GET' && p === '/api/mines/config') return json(res, 200, minesConfig());
    if (method !== 'POST') return json(res, 405, { error: 'method', message: 'Method not allowed.' });

    const fail = (err, operation) => {
      if (!err.status) console.error(`Mines ${operation} failed`, err);
      return json(res, err.status || 500, {
        error: err.code || 'mines',
        code: err.code || 'MINES_ERROR',
        message: err.status ? err.message : 'Mines server request failed.',
        ...(err.balance != null ? { balance: err.balance } : {}),
        ...(err.tokens != null ? { tokens: err.tokens } : {}),
        ...(err.balanceCents != null ? { balanceCents: err.balanceCents } : {}),
      });
    };
    const gameEnabled = () => {
      const row = db.prepare('SELECT enabled FROM games WHERE id = ?').get(MINES22_ID);
      return !row || !!row.enabled;
    };

    if (p === '/api/mines/odds') {
      try { return json(res, 200, minesOddsForRequest(body)); }
      catch (err) { return fail(err, 'odds'); }
    }
    if (p === '/api/mines/round/start') {
      if (!guardActive(u, res)) return;
      if (!gameEnabled()) return json(res, 403, { error: 'disabled', message: 'Mines is disabled by administrator.' });
      if (!rateLimit(`mines:${u.id}`, 180, 60000)) return json(res, 429, { error: 'rate', message: 'Too many Mines requests, please wait.' });
      try { return json(res, 200, minesStartRound(db, u, body)); }
      catch (err) { return fail(err, 'start'); }
    }
    if (p === '/api/mines/round/pick') {
      if (!guardActive(u, res)) return;
      if (!gameEnabled()) return json(res, 403, { error: 'disabled', message: 'Mines is disabled by administrator; cash out the active round.' });
      if (!rateLimit(`mines:${u.id}`, 180, 60000)) return json(res, 429, { error: 'rate', message: 'Too many Mines requests, please wait.' });
      try { return json(res, 200, minesPickRound(db, u, body)); }
      catch (err) { return fail(err, 'pick'); }
    }
    if (p === '/api/mines/round/cashout') {
      if (!rateLimit(`mines:${u.id}`, 180, 60000)) return json(res, 429, { error: 'rate', message: 'Too many Mines requests, please wait.' });
      try { return json(res, 200, minesCashout(db, u, body)); }
      catch (err) { return fail(err, 'cashout'); }
    }
    if (p === '/api/mines/round/resume') {
      try { return json(res, 200, minesResumeRound(db, u)); }
      catch (err) { return fail(err, 'resume'); }
    }
    return json(res, 404, { error: 'not_found', message: 'Mines route not found.' });
  }

  if (method === 'GET' && p === '/api/sim/games') {
    const enabled = new Set(db.prepare('SELECT id FROM games WHERE enabled = 1').all().map(row => row.id));
    return json(res, 200, { games: MATH_ALL.filter(g => enabled.has(g.id)).map(g => ({ id:g.id, name:g.name, provider:g.provider, grid:g.grid, engine:g.engine, rtpReference:g.rtpPub, grade:mathGrade(g), source:g.source, roundBased:g.engine === 'mines' || g.engine === 'crash' })) });
  }
  if (method === 'GET' && p === '/api/sim/account') {
    if (!needAuth()) return;
    const a = simAccount(u.id);
    return json(res, 200, { tokens:a.tokens, nonce:a.nonce, seedHash:u.seed_hash, clientSeed:u.client_seed });
  }
  if (p === '/api/sim/topup' && (method === 'POST' || method === 'GET')) {
    if (!needAuth()) return;
    if (!guardActive(u, res)) return;
    if (method === 'GET') return json(res, 200, { history:testTokenHistory(db,u.id), limits:TOKEN_TOPUP_LIMITS });
    if (!rateLimit(`topup:${u.id}`, 30, 60000)) return json(res, 429, { error:'rate', message:'Too many top-ups. Please wait a minute.' });
    try { return json(res, 200, addTestTokens(db,u.id,body)); }
    catch(err) { if (!err.status) console.error('Token top-up failed',err); return json(res,err.status||500,{error:'token_topup',message:err.status?err.message:'Failed to add funds. Please retry the same request.'}); }
  }
  if (p === '/api/sim/cash/topup' && method === 'POST') {
    if (!needAuth()) return;
    if (!guardActive(u, res)) return;
    if (!rateLimit(`cashtopup:${u.id}`, 30, 60000)) return json(res, 429, { error:'rate', message:'Too many requests. Please wait a minute.' });
    try { return json(res, 200, createCashRequest(db, u.id, 'topup', body)); }
    catch(err) { if (!err.status) console.error('Cash top-up request failed',err); return json(res,err.status||500,{error:'cash_request',message:err.status?err.message:'Failed to submit the request. Please retry the same request.'}); }
  }
  if (p === '/api/sim/cash/withdraw' && method === 'POST') {
    if (!needAuth()) return;
    if (!guardActive(u, res)) return;
    if (!rateLimit(`cashwd:${u.id}`, 30, 60000)) return json(res, 429, { error:'rate', message:'Too many requests. Please wait a minute.' });
    try { return json(res, 200, createCashRequest(db, u.id, 'withdraw', body)); }
    catch(err) { if (!err.status) console.error('Cash withdrawal request failed',err); return json(res,err.status||500,{error:'cash_request',message:err.status?err.message:'Failed to submit the request. Please retry the same request.'}); }
  }
  if (p === '/api/sim/cash/requests' && method === 'GET') {
    if (!needAuth()) return;
    const credits = db.prepare("SELECT id,amount,created_at,method FROM sim_token_topups WHERE user_id=? AND request_id NOT LIKE 'cashreq-%' ORDER BY id DESC LIMIT 20").all(u.id);
    return json(res, 200, { requests:listCashRequests(db, { userId:u.id, limit:40 }), credits, limits:{ topup:TOKEN_TOPUP_LIMITS, withdraw:WITHDRAW_LIMITS } });
  }
  if (method === 'POST' && p === '/api/sim/reset') {
    if (!needAuth()) return;
    db.prepare('UPDATE sim_accounts SET tokens = 10000 WHERE user_id = ?').run(u.id);
    const a = simAccount(u.id);
    return json(res, 200, { tokens:a.tokens, nonce:a.nonce });
  }
  if (method === 'POST' && p === '/api/sim/spin') {
    if (!needAuth()) return;
    if (!guardActive(u, res)) return;
    if (String(body.game || '') === MINES22_ID) {
      return json(res, 400, { error:'round_based_game', code:'ROUND_BASED_GAME', message:'Mines uses server-managed rounds. Use /api/mines/round/start, /pick, and /cashout.' });
    }
    if (String(body.game || '') === AVIATOR_GAME_ID) {
      return json(res, 400, { error:'round_based_game', code:'ROUND_BASED_GAME', message:'Aviator uses server-managed crash rounds. Use /api/aviator/round/start, /join, /cashout, and /resume.' });
    }
    if (String(body.game || '') === JETX_ID) {
      return json(res, 400, { error:'round_based_game', code:'ROUND_BASED_GAME', message:'JetX uses server-managed crash rounds. Use /api/jetx/round/start, /join, /cashout, and /resume.' });
    }
    if (!rateLimit(`sim:${u.id}`, 120, 60000)) return json(res, 429, { error:'rate', message:'Too many spins, please wait a moment.' });
    const game = MATH21.find(g => g.id === String(body.game || ''));
    const bet = round2(Number(body.bet));
    if (!game) return json(res, 404, { error:'game', message:'Game not found.' });
    const gameStatus = db.prepare('SELECT enabled FROM games WHERE id = ?').get(game.id);
    if (gameStatus && !gameStatus.enabled) return json(res, 403, { error:'disabled', message:'Game is disabled by administrator.' });
    if (game.id===TIGER) {
      simAccount(u.id);
      try { return json(res,200,tigerPaid(db,u.id,body,()=>crypto.createHmac('sha256',u.server_seed).update(`tiger-v1:${u.client_seed}:${simAccount(u.id).nonce+1}`).digest('hex'))); }
      catch(err){return sendSyncSpinError(res,u,err,'tiger_spin','Tiger paid failed');}
    }
    if (game.id===OX) {
      simAccount(u.id);
      try { return json(res,200,oxPaid(db,u.id,body,()=>crypto.createHmac('sha256',u.server_seed).update(`ox-v1:${u.client_seed}:${simAccount(u.id).nonce+1}`).digest('hex'))); }
      catch(err){return sendSyncSpinError(res,u,err,'ox_spin','Ox paid failed');}
    }
    if (game.id===WBS) {
      simAccount(u.id);
      try { return json(res,200,wbsPaid(db,u.id,body,()=>crypto.createHmac('sha256',u.server_seed).update(`wbs-v1:${u.client_seed}:${simAccount(u.id).nonce+1}`).digest('hex'))); }
      catch(err){return sendSyncSpinError(res,u,err,'wbs_spin','Wild Bounty Showdown paid failed');}
    }
    if (game.id===BANDIT) {
      simAccount(u.id);
      try { return json(res,200,banditPaid(db,u.id,body,()=>crypto.createHmac('sha256',u.server_seed).update(`bandit-v1:${u.client_seed}:${simAccount(u.id).nonce+1}`).digest('hex'))); }
      catch(err){return sendSyncSpinError(res,u,err,'bandit_spin','Le Bandit paid failed');}
    }
    if (game.id===RABBIT) {
      simAccount(u.id);
      try { return json(res,200,rabbitPaid(db,u.id,body,()=>crypto.createHmac('sha256',u.server_seed).update(`rabbit-v1:${u.client_seed}:${simAccount(u.id).nonce+1}`).digest('hex'))); }
      catch(err){return sendSyncSpinError(res,u,err,'rabbit_spin','Rabbit paid failed');}
    }
    if (game.id===STREAK) {
      simAccount(u.id);
      try { return json(res,200,streakPaid(db,u.id,body,()=>crypto.createHmac('sha256',u.server_seed).update(`streak-v1:${u.client_seed}:${simAccount(u.id).nonce+1}`).digest('hex'))); }
      catch(err){return sendSyncSpinError(res,u,err,'streak_spin','Lucky Streak paid failed');}
    }
    if (game.id===COINS) {
      simAccount(u.id);
      try { return json(res,200,coinsPaid(db,u.id,body,()=>crypto.createHmac('sha256',u.server_seed).update(`coins-v1:${u.client_seed}:${simAccount(u.id).nonce+1}`).digest('hex'))); }
      catch(err){return sendSyncSpinError(res,u,err,'coins_spin','Crown Coins paid failed');}
    }
    if (game.id===ERUPTION) {
      simAccount(u.id);
      try { return json(res,200,eruptionPaid(db,u.id,body,()=>crypto.createHmac('sha256',u.server_seed).update(`eruption-v1:${u.client_seed}:${simAccount(u.id).nonce+1}`).digest('hex'))); }
      catch(err){return sendSyncSpinError(res,u,err,'eruption_spin','Cash Eruption paid failed');}
    }
    if (!(bet >= 0.1) || bet > 1000) return json(res, 400, { error:'bad bet', message:'Bet must be between $0.10 and $1,000.' });
    const account = simAccount(u.id);
    if (account.tokens < bet) return json(res, 409, { error:'insufficient_balance', code:'INSUFFICIENT_BALANCE', message:'Insufficient balance. Top up your balance or lower the bet.', balance:account.tokens, tokens:account.tokens, balanceCents:Math.round(account.tokens*100), nonce:account.nonce });
    const nonce = account.nonce + 1;
    // Per-draw HMAC stream: same server/client seeds and nonce reproduce the same server result.
    const rng = fairRng(u.server_seed, u.client_seed, nonce);
    let simOptions = {};
    if (game.id === '12-zeus-vs-hades') {
      try { simOptions = bonus21Options(game.id, bet, false, 0, false, body.ind).options; }
      catch { return json(res, 400, { error:'bad_bet', message:'Unknown bet or Zeus/Hades side.' }); }
    }
    let result;
    try { result = engine21Spin(game.id, rng, bet, simOptions); }
    catch (err) { console.error('sim spin failed', game.id, err); return json(res, 500, { error:'simulation', message:'Failed to calculate spin.' }); }
    const win = round2(Math.max(0, Number(result.totalWin) || 0));
    const tokens = round2(account.tokens - bet + win);
    const now = Date.now();
    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare('UPDATE sim_accounts SET tokens = ?, nonce = ? WHERE user_id = ?').run(tokens, nonce, u.id);
      const row = db.prepare('INSERT INTO sim_spins (user_id, game_id, bet, win, nonce, feature, model_grade, result_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .run(u.id, game.id, bet, win, nonce, result.fs ? 1 : 0, result.modelGrade || mathGrade(game), JSON.stringify(result), now);
      db.prepare('INSERT OR IGNORE INTO games (id, plays) VALUES (?, 0)').run(game.id);
      db.prepare('UPDATE games SET plays = plays + 1 WHERE id = ?').run(game.id);
      const id = Number(row.lastInsertRowid);
      recordSpinSeed(db, { spinId: id, userId: u.id, gameId: game.id, nonce, serverSeed: u.server_seed, clientSeed: u.client_seed, stake: bet, bet, options: simOptions });
      db.exec('COMMIT');
      return json(res, 200, { id, tokens, bet, win, nonce, seedHash:u.seed_hash, clientSeed:u.client_seed, game:{id:game.id,name:game.name,grade:result.modelGrade || mathGrade(game),source:game.source}, result });
    } catch (err) {
      db.exec('ROLLBACK');
      console.error('sim spin settlement failed', game.id, err);
      return json(res, 500, { error:'settlement', message:'Failed to save spin result.' });
    }
  }

  if (method === 'GET' && p === '/api/auth/config') {
    const st = getSettings();
    return json(res, 200, {
      registrationOpen: !!st.registrationOpen,
      welcomeBonus: sanitizeWelcomeBonus(st.welcomeBonus, 0),
      supportTelegram: st.supportTelegram || '',
    });
  }

  const EMAIL_RE = /^[^\s@]+@(?:[^\s@.]+\.)+[^\s@.]{2,}$/;

  if (method === 'POST' && p === '/api/auth/register') {
    if (!rateLimit('reg:' + ip, 10, 60000)) return json(res, 429, { error: 'rate' });
    const st = getSettings();
    if (!st.registrationOpen) return json(res, 403, { error: 'Registration is currently closed' });
    const username = String(body.username || '').trim();
    const password = String(body.password || '');
    const email = body.email === undefined || body.email === null ? '' : String(body.email).trim();
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) return json(res, 400, { error: 'Username: 3–20 characters (letters, digits, _)' });
    if (email && (!EMAIL_RE.test(email) || email.length > 80)) return json(res, 400, { error: 'Enter a valid email address (e.g. name@example.com)' });
    if (password.length < 6 || password.length > 64) return json(res, 400, { error: 'Password: minimum 6 characters' });
    if (db.prepare('SELECT id FROM users WHERE username = ?').get(username)) return json(res, 409, { error: 'Username is already taken' });
    const welcomeBonus = sanitizeWelcomeBonus(st.welcomeBonus, 0);
    const uid = createUser(username, password, welcomeBonus);
    if (email) db.prepare('UPDATE users SET email = ? WHERE id = ?').run(email, uid);
    const token = createSession(uid);
    return json(res, 200, { token, user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(uid)) });
  }

  if (method === 'POST' && p === '/api/auth/login') {
    if (!rateLimit('login:' + ip, 15, 60000)) return json(res, 429, { error: 'Too many attempts, please wait a minute' });
    const ident = String(body.username || body.email || '').trim().toLowerCase();
    const row = db.prepare('SELECT * FROM users WHERE lower(username) = ? OR lower(email) = ?').get(ident, ident);
    if (!row) return json(res, 401, { error: 'Invalid username or password' });
    const hash = hashPassword(String(body.password || ''), row.pass_salt);
    if (!crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(row.pass_hash))) return json(res, 401, { error: 'Invalid username or password' });
    if (row.blocked && !isRoot(row)) return json(res, 403, { error: 'Account is blocked' });
    const token = createSession(row.id);
    return json(res, 200, { token, user: publicUser(row) });
  }

  if (method === 'POST' && p === '/api/auth/logout') {
    const h = req.headers.authorization || '';
    if (h.startsWith('Bearer ')) db.prepare('DELETE FROM sessions WHERE token = ?').run(h.slice(7));
    return json(res, 200, { ok: true });
  }

  if (method === 'GET' && p === '/api/me') {
    if (!needAuth()) return;
    return json(res, 200, { user: publicUser(u) });
  }

  if (method === 'POST' && p === '/api/profile') {
    if (!needAuth()) return;
    let nextEmail;
    if (body.email !== undefined) {
      nextEmail = body.email === null ? '' : String(body.email).trim();
      if (nextEmail && (!EMAIL_RE.test(nextEmail) || nextEmail.length > 80)) {
        return json(res, 400, { error: 'Enter a valid email address (e.g. name@example.com)' });
      }
    }
    if (body.sound !== undefined) db.prepare('UPDATE users SET sound = ? WHERE id = ?').run(body.sound ? 1 : 0, u.id);
    if (body.turbo !== undefined) db.prepare('UPDATE users SET turbo = ? WHERE id = ?').run(body.turbo ? 1 : 0, u.id);
    if (nextEmail !== undefined) db.prepare('UPDATE users SET email = ? WHERE id = ?').run(nextEmail, u.id);
    return json(res, 200, { user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(u.id)) });
  }

  if (method === 'POST' && p === '/api/profile/verify') {
    if (!needAuth()) return;
    db.prepare('UPDATE users SET verified = 1 WHERE id = ?').run(u.id);
    return json(res, 200, { user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(u.id)) });
  }

  if (method === 'POST' && p === '/api/profile/exclude') {
    if (!needAuth()) return;
    const hours = Number(body.hours);
    if (![24, 168, 8760].includes(hours)) return json(res, 400, { error: 'bad hours' });
    const until = Date.now() + hours * 3600000;
    db.prepare('UPDATE users SET self_excluded_until = ? WHERE id = ?').run(until, u.id);
    return json(res, 200, { user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(u.id)) });
  }

  if (method === 'GET' && p === '/api/games') {
    const rows = Object.fromEntries(db.prepare('SELECT * FROM games').all().map(r => [r.id, r]));
    const counts = Object.fromEntries(db.prepare('SELECT game_id, COUNT(*) c FROM sim_spins GROUP BY game_id').all().map(r => [r.game_id, r.c]));
    const games = MATH_ALL.filter(g => rows[g.id] ? rows[g.id].enabled : true)
      .map(g => ({
            id: g.id, name: g.name, provider: g.provider, engine: g.engine,
            roundBased: g.engine === 'mines' || g.engine === 'crash',
            ...(g.clientOnly ? { clientOnly: true } : {}),
            plays: counts[g.id] || 0
      }));
    return json(res, 200, { games, live: [] });
  }

  return json(res, 404, { error: 'not found' });
}
// ========================== /BACKEND ==========================

const dispHost = () => (HOST === '0.0.0.0' ? '127.0.0.1' : HOST);

process.on('uncaughtException', (e) => { try { console.error('[uncaught]', e && (e.stack || e.message)); } catch {} });
process.on('unhandledRejection', (e) => { try { console.error('[unhandled]', e && (e.stack || e.message || e)); } catch {} });

function listen(handler, startPort, label, fallbackBase) {
  return new Promise((resolve) => {
    let port = startPort, attempt = 0, jumped = false;
    const server = http.createServer(handler);
    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE' && attempt < 80) {
        attempt++;
        if (!jumped && fallbackBase) { port = fallbackBase; jumped = true; } else { port++; }
        server.listen(port, HOST);
        return;
      }
      console.warn(`  [!] ${label}: failed to bind port (${err.code}) — skipping.`);
      resolve(null);
    });
    server.listen(port, HOST, () => {
      const shifted = port !== startPort ? `  (port ${startPort} busy → ${port})` : '';
      console.log(`  [ok] ${label.padEnd(28)} http://${dispHost()}:${port}/${shifted}`);
      resolve({ server, port });
    });
  });
}

function openBrowser(url) {
  try {
    const cmd = process.platform === 'win32' ? 'cmd' : (process.platform === 'darwin' ? 'open' : 'xdg-open');
    const args = process.platform === 'win32' ? ['/c', 'start', '', url] : [url];
    spawn(cmd, args, { detached: true, stdio: 'ignore' }).unref();
  } catch {}
}

(async function main() {
  const staticSite = makeHandler(SITE_DIR);

  async function siteHandler(req, res) {
    try {
      const url = new URL(req.url, 'http://localhost');
      const p = url.pathname;
      if (p.startsWith('/api/admin/')) {
        if (await handleLabAdmin(req, res, url, { json, readBody, getUser })) return;
        return await handleAdmin(req, res, url, { json, readBody, createSession, getUser });
      }
      if (p.startsWith('/api/')) return await handleApi(req, res, url);
      if (p === '/__game-bootstrap.js') {
        const id = url.searchParams.get('game') || '';
        if (!GAME_IDS.has(id) || ISOLATED_RESEARCH_GAME_IDS.has(id)) { res.writeHead(404); res.end('Not Found'); return; }
        const body = gameBootstrap(id);
        res.writeHead(200, { 'Content-Type':'application/javascript; charset=utf-8', 'Content-Length':String(Buffer.byteLength(body)), 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer' });
        res.end(body);
        return;
      }
      if (p.startsWith('/__game/')) return await serveGameAsset(req, res, url);
      if (p === '/mines-har-cleaner' || p === '/mines-har-cleaner/index.html') {
        res.writeHead(302, { Location: '/mines-har-cleaner/', 'Cache-Control': 'no-store' });
        res.end();
        return;
      }
      if (p === '/mines-har-cleaner/') {
        const htmlBuf = await readFile(path.join(ROOT, 'tools/mines-har-sanitizer/index.html'));
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Length': String(htmlBuf.length),
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
          'Referrer-Policy': 'no-referrer'
        });
        res.end(req.method === 'HEAD' ? undefined : htmlBuf);
        return;
      }
      if (p === '/mines-har-cleaner/mines-har-cleaner-v1.zip') {
        const zipBuf = await readFile(path.join(ROOT, 'downloads/mines-har-cleaner-v1.zip'));
        res.writeHead(200, {
          'Content-Type': 'application/zip',
          'Content-Disposition': 'attachment; filename="mines-har-cleaner-v1.zip"',
          'Content-Length': String(zipBuf.length),
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
          'Referrer-Policy': 'no-referrer'
        });
        res.end(req.method === 'HEAD' ? undefined : zipBuf);
        return;
      }
      if (p === '/admin' || p === '/admin/' || p.startsWith('/admin/')) { req.url = '/admin.html'; return staticSite(req, res); }
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end('Method Not Allowed'); return; }
      if (!p.startsWith('/api/') && !p.startsWith('/__game/')) {
        try {
          const ref = req.headers.referer ? new URL(req.headers.referer) : null;
          const source = ref?.pathname.match(/^\/__game\/([a-z0-9-]+)(?:\/|$)/i);
          const gameId = source ? source[1] : (url.searchParams.get('__game') || ref?.searchParams.get('__game'));
          if (gameId && GAME_IDS.has(gameId)) {
            const rel = decodeURIComponent(p).replace(/^\/+/, '') || 'index.html';
            const candidate = path.resolve(SITE_DIR, rel);
            const withinSite = candidate === SITE_DIR || candidate.startsWith(SITE_DIR + path.sep);
            let siteFile = false;
            if (withinSite) { try { const st = await stat(candidate); siteFile = st.isFile() || st.isDirectory(); } catch {} }
            if (!siteFile) {
              const gameUrl = new URL('/__game/' + gameId + p + url.search, url.origin);
              return await serveGameAsset(req, res, gameUrl);
            }
          }
        } catch {}
      }
      return staticSite(req, res);
    } catch (e) {
      if (!res.headersSent) json(res, 500, { error: 'server error' });
      else res.end();
    }
  }

  console.log('\n  AURUM PlayDemo — Local Game Engine Lab\n');
  const siteRes = await listen(siteHandler, SITE_PORT, 'SITE + ADMIN', SITE_PORT + 1);
  const sitePort = siteRes ? siteRes.port : SITE_PORT;
  const url = `http://${dispHost()}:${sitePort}/`;
  console.log(`\n  Ready. Site: ${url}`);
  console.log(`  Admin: ${url}admin · superadmin@admin.com / 654321`);
  console.log('  The catalog launches game clients; outcomes and USD balances are computed by the server.\n');
  if (AUTO_OPEN) openBrowser(url);
})().catch((err) => {
  console.error('Startup error:', err.message);
  process.exit(1);
});
