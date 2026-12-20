import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GAMES } from './games.js';
import { MATH_ALL } from './games21.js';
import { randomServerSeed, hashSeed } from './engines.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '..', 'data');
fs.mkdirSync(dataDir, { recursive: true });

export const db = new DatabaseSync(path.join(dataDir, 'casino.db'));

db.exec(`
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  pass_hash TEXT NOT NULL,
  pass_salt TEXT NOT NULL,
  email TEXT DEFAULT '',
  balance REAL NOT NULL DEFAULT 0,
  verified INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  client_seed TEXT NOT NULL,
  server_seed TEXT NOT NULL,
  seed_hash TEXT NOT NULL,
  nonce INTEGER NOT NULL DEFAULT 0,
  deposit_limit REAL NOT NULL DEFAULT 0,
  loss_limit REAL NOT NULL DEFAULT 0,
  self_excluded_until INTEGER NOT NULL DEFAULT 0,
  sound INTEGER NOT NULL DEFAULT 1,
  turbo INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  type TEXT NOT NULL,
  amount REAL NOT NULL,
  status TEXT NOT NULL,
  method TEXT DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS spins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  game_id TEXT NOT NULL,
  bet REAL NOT NULL,
  win REAL NOT NULL,
  seed TEXT NOT NULL,
  nonce INTEGER NOT NULL,
  mode TEXT DEFAULT '',
  fs INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sim_accounts (
  user_id INTEGER PRIMARY KEY,
  tokens REAL NOT NULL DEFAULT 0,
  nonce INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sim_spins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  game_id TEXT NOT NULL,
  bet REAL NOT NULL,
  win REAL NOT NULL,
  nonce INTEGER NOT NULL,
  feature INTEGER NOT NULL DEFAULT 0,
  model_grade TEXT NOT NULL DEFAULT 'approx',
  result_json TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS games (
  id TEXT PRIMARY KEY,
  plays INTEGER NOT NULL DEFAULT 0
);
-- Блок 3.3: активная бонусная сессия — сервер отдаёт фриспины пошагово (fs/fsIndex).
CREATE TABLE IF NOT EXISTS fs_sessions (
  user_id INTEGER PRIMARY KEY,
  game_id TEXT NOT NULL,
  bet REAL NOT NULL,
  spin_id INTEGER,
  rounds_json TEXT NOT NULL,
  fs_total INTEGER NOT NULL,
  fs_index INTEGER NOT NULL DEFAULT 1,
  base_win REAL NOT NULL DEFAULT 0,
  total_win REAL NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tx_user ON transactions(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_spins_user ON spins(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_sim_spins_user ON sim_spins(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_sim_spins_game ON sim_spins(game_id, created_at);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS admin_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  admin_id INTEGER NOT NULL,
  admin_name TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT DEFAULT '',
  detail TEXT DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_admin_log ON admin_log(created_at);
`);

// --- migration: roles / permissions / block state / game availability ---
const userCols = db.prepare('PRAGMA table_info(users)').all().map(c => c.name);
if (!userCols.includes('role')) db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'");
if (!userCols.includes('perms')) db.exec("ALTER TABLE users ADD COLUMN perms TEXT NOT NULL DEFAULT '{}'");
if (!userCols.includes('blocked')) db.exec('ALTER TABLE users ADD COLUMN blocked INTEGER NOT NULL DEFAULT 0');
const gameCols = db.prepare('PRAGMA table_info(games)').all().map(c => c.name);
if (!gameCols.includes('enabled')) db.exec('ALTER TABLE games ADD COLUMN enabled INTEGER NOT NULL DEFAULT 1');
// Existing wallet balances are left untouched; the simulator has its own isolated token ledger.
db.exec('INSERT OR IGNORE INTO sim_accounts (user_id, tokens, nonce) SELECT id, 0, 0 FROM users');

export const ROOT_EMAIL = 'superadmin@admin.com';
export const STAFF_SECTIONS = ['dash', 'users', 'topups', 'withdrawals', 'games', 'lab', 'spins', 'settings', 'team', 'audit'];
export const isRoot = u => String(u && u.email || '').trim().toLowerCase() === ROOT_EMAIL;
export const isStaff = u => !!u && u.role !== 'user';

export function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

export function createUser(username, password, balance = 0) {
  const parsed = Number(balance);
  const initialBalance = Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed * 100) / 100 : 0;
  const salt = crypto.randomBytes(16).toString('hex');
  const serverSeed = randomServerSeed();
  const clientSeed = crypto.randomBytes(6).toString('hex');
  const now = Date.now();
  const r = db.prepare(`INSERT INTO users (username, pass_hash, pass_salt, balance, created_at, client_seed, server_seed, seed_hash)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(username, hashPassword(password, salt), salt, initialBalance, now, clientSeed, serverSeed, hashSeed(serverSeed));
  const uid = Number(r.lastInsertRowid);
  db.prepare('INSERT OR IGNORE INTO sim_accounts (user_id, tokens, nonce) VALUES (?, ?, 0)').run(uid, initialBalance);
  return uid;
}

export function simAccount(userId) {
  db.prepare('INSERT OR IGNORE INTO sim_accounts (user_id, tokens, nonce) VALUES (?, 0, 0)').run(userId);
  return db.prepare('SELECT user_id, tokens, nonce FROM sim_accounts WHERE user_id = ?').get(userId);
}

export function publicUser(u) {
  const account = simAccount(u.id);
  return {
    id: u.id, username: u.username, email: u.email, tokens: Math.round(account.tokens * 100) / 100,
    verified: !!u.verified, createdAt: u.created_at,
    depositLimit: u.deposit_limit, lossLimit: u.loss_limit,
    selfExcludedUntil: u.self_excluded_until, sound: !!u.sound, turbo: !!u.turbo,
    role: u.role || 'user', blocked: !!u.blocked,
    pf: { seedHash: u.seed_hash, clientSeed: u.client_seed, nonce: account.nonce },
  };
}

export function audit(admin, action, target = '', detail = '') {
  db.prepare('INSERT INTO admin_log (admin_id, admin_name, action, target, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(admin.id, admin.username, action, String(target), String(detail), Date.now());
}

export function seedRoot() {
  let root = db.prepare('SELECT * FROM users WHERE lower(email) = ?').get(ROOT_EMAIL);
  if (!root) {
    const uid = createUser('superadmin', '654321', 1000000);
    db.prepare('UPDATE users SET email = ?, role = ?, verified = 1 WHERE id = ?').run(ROOT_EMAIL, 'admin', uid);
    root = db.prepare('SELECT * FROM users WHERE id = ?').get(uid);
  }
  // self-heal: root is always unblocked, always admin, no restrictive perms
  if (root.blocked || root.role !== 'admin' || root.perms !== '{}') {
    db.prepare("UPDATE users SET blocked = 0, role = 'admin', perms = '{}' WHERE id = ?").run(root.id);
  }
  return root;
}

export function seed() {
  for (const g of GAMES) db.prepare('INSERT OR IGNORE INTO games (id, plays) VALUES (?, ?)').run(g.id, Math.floor(Math.random() * 40000) + 5000);
  for (const g of MATH_ALL) db.prepare('INSERT OR IGNORE INTO games (id, plays, enabled) VALUES (?, 0, 1)').run(g.id);
  const existing = db.prepare('SELECT COUNT(*) c FROM users').get().c;
  if (existing > 0) return;
  const uid = createUser('player', 'player123', 5000);
  db.prepare('UPDATE users SET verified = 1, email = ? WHERE id = ?').run('player@aurum.local', uid);
  const now = Date.now(), day = 86400000;
  const tx = db.prepare('INSERT INTO transactions (user_id, type, amount, status, method, created_at) VALUES (?, ?, ?, ?, ?, ?)');
  const seedTx = [
    ['deposit', 2000, 'completed', 'card', 9.5], ['deposit', 1500, 'completed', 'crypto', 8.2],
    ['withdraw', 400, 'completed', 'card', 7.1], ['deposit', 1000, 'completed', 'crypto', 6.3],
    ['withdraw', 250, 'completed', 'crypto', 5.2], ['deposit', 800, 'completed', 'card', 4.4],
    ['deposit', 1200, 'completed', 'crypto', 3.1], ['withdraw', 600, 'completed', 'card', 2.2],
    ['deposit', 500, 'completed', 'card', 1.3], ['withdraw', 300, 'pending', 'crypto', 0.2],
  ];
  for (const [type, amount, status, method, daysAgo] of seedTx) tx.run(uid, type, amount, status, method, now - daysAgo * day);
  const sp = db.prepare('INSERT INTO spins (user_id, game_id, bet, win, seed, nonce, mode, fs, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
  const sample = [
    ['eternal-hot-27', 2, 0], ['eternal-hot-27', 2, 5.4], ['olympus-gates', 1, 0], ['candy-bonanza', 1, 12.8],
    ['eternal-hot-27', 5, 0], ['book-of-gems', 1, 0], ['sugar-storm', 2, 31.5], ['olympus-gates', 2, 0],
    ['golden-wolf', 1, 2.2], ['eternal-hot-27', 2, 0], ['vegas-frog', 1, 0], ['candy-bonanza', 2, 0],
    ['eternal-hot-27', 1, 4.1], ['gem-valhalla', 1, 0], ['olympus-gates', 1, 6.3], ['jester-jewels', 5, 25],
    ['eternal-hot-27', 2, 0], ['fruit-burst', 1, 3.6], ['starlight-crown', 1, 0], ['eternal-hot-27', 2, 18.2],
  ];
  sample.forEach(([gid, bet, win], i) => sp.run(uid, gid, bet, win, crypto.randomBytes(8).toString('hex'), i + 1, '', win > bet * 5 ? 1 : 0, now - (sample.length - i) * 3600000));
  db.prepare('UPDATE users SET nonce = ? WHERE id = ?').run(sample.length, uid);
}
