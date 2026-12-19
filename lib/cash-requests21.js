// Cashier requests: player top-up / withdrawal submissions held for staff review.
// Withdrawals hold funds at submission; a rejection refunds the hold.
import { TOPUP_METHODS, TOKEN_TOPUP_LIMITS } from './token-wallet21.js';

export const CASH_KINDS = Object.freeze(['topup', 'withdraw']);
export const WITHDRAW_LIMITS = Object.freeze({ min: 1, max: 100000000 });
const CRYPTO_METHODS = TOPUP_METHODS.filter(m => m.startsWith('crypto:'));
const ADDRESS_RULES = Object.freeze({
  'crypto:BTC': /^(bc1[a-z0-9]{20,60}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/,
  'crypto:LTC': /^(ltc1[a-z0-9]{20,60}|[LM][a-km-zA-HJ-NP-Z1-9]{25,34})$/,
  'crypto:ETH': /^0x[a-fA-F0-9]{40}$/,
  'crypto:USDT': /^T[a-km-zA-HJ-NP-Z1-9]{33}$/,
  'crypto:TON': /^[A-Za-z0-9_-]{48}$/,
  'crypto:SOL': /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
});
export const addressRule = method => ADDRESS_RULES[method] || null;

export function cashRequestsSchema(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS sim_cash_requests (
   id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL,
   kind TEXT NOT NULL, method TEXT NOT NULL, amount REAL NOT NULL,
   address TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'pending',
   request_id TEXT NOT NULL, created_at INTEGER NOT NULL,
   reviewed_at INTEGER, reviewed_by INTEGER, review_note TEXT NOT NULL DEFAULT '',
   UNIQUE(user_id,request_id));
   CREATE INDEX IF NOT EXISTS sim_cash_requests_queue ON sim_cash_requests(kind,status,id);
   CREATE INDEX IF NOT EXISTS sim_cash_requests_user ON sim_cash_requests(user_id,id);`);
  const cols = db.prepare('PRAGMA table_info(sim_cash_requests)').all();
  if (!cols.some(c => c.name === 'review_note')) db.exec("ALTER TABLE sim_cash_requests ADD COLUMN review_note TEXT NOT NULL DEFAULT ''");
}
function fail(status, message) { throw Object.assign(new Error(message), { status }); }
const round2 = x => Math.round(x * 100) / 100;

export function createCashRequest(db, uid, kind, body) {
  if (!CASH_KINDS.includes(kind)) fail(400, 'Неизвестный тип заявки.');
  const { amount, requestId } = body ?? {};
  const method = body?.method ?? 'crypto:USDT';
  const address = kind === 'withdraw' ? String(body?.address ?? '').trim() : '';
  const L = kind === 'topup' ? TOKEN_TOPUP_LIMITS : WITHDRAW_LIMITS;
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < L.min || amount > L.max || Math.abs(Math.round(amount * 100) / 100 - amount) > 1e-9) fail(400, 'Введите от 1 до 100 000 000 жетонов, не более двух знаков после запятой.');
  if (typeof requestId !== 'string' || !/^[A-Za-z0-9_-]{8,100}$/.test(requestId)) fail(400, 'Нужен корректный идентификатор запроса пополнения.');
  if (typeof method !== 'string' || !CRYPTO_METHODS.includes(method)) fail(400, 'Неизвестный способ операции.');
  if (kind === 'withdraw' && !ADDRESS_RULES[method].test(address)) fail(400, 'Некорректный адрес кошелька для выбранной монеты.');
  const cents = Math.round(amount * 100);
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('INSERT OR IGNORE INTO sim_accounts(user_id,tokens,nonce) VALUES(?,0,0)').run(uid);
    const old = db.prepare('SELECT * FROM sim_cash_requests WHERE user_id=? AND request_id=?').get(uid, requestId);
    const acc = db.prepare('SELECT tokens,nonce FROM sim_accounts WHERE user_id=?').get(uid);
    if (old) {
      if (old.kind !== kind || Math.round(old.amount * 100) !== cents || old.method !== method || old.address !== address) fail(409, 'Этот запрос уже использован для другой заявки.');
      db.exec('COMMIT');
      return { request: old, tokens: acc.tokens, nonce: acc.nonce, replayed: true };
    }
    let tokens = acc.tokens;
    if (kind === 'withdraw') {
      if (acc.tokens < amount) fail(409, 'Недостаточно средств для вывода.');
      tokens = round2(acc.tokens - amount);
      db.prepare('UPDATE sim_accounts SET tokens=? WHERE user_id=?').run(tokens, uid);
    }
    const ins = db.prepare('INSERT INTO sim_cash_requests(user_id,kind,method,amount,address,status,request_id,created_at) VALUES(?,?,?,?,?,?,?,?)')
      .run(uid, kind, method, cents / 100, address, 'pending', requestId, Date.now());
    const row = db.prepare('SELECT * FROM sim_cash_requests WHERE id=?').get(Number(ins.lastInsertRowid));
    db.exec('COMMIT');
    return { request: row, tokens, nonce: acc.nonce, replayed: false };
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}

export function reviewCashRequest(db, reviewerId, id, action, note = '') {
  if (action !== 'approve' && action !== 'reject') fail(400, 'Неизвестное действие.');
  const reviewNote = String(note ?? '').trim().slice(0, 300);
  db.exec('BEGIN IMMEDIATE');
  try {
    const row = db.prepare('SELECT * FROM sim_cash_requests WHERE id=?').get(Number(id));
    if (!row) fail(404, 'Заявка не найдена.');
    if (row.status !== 'pending') fail(409, 'Заявка уже обработана.');
    db.prepare('INSERT OR IGNORE INTO sim_accounts(user_id,tokens,nonce) VALUES(?,0,0)').run(row.user_id);
    const acc = db.prepare('SELECT tokens,nonce FROM sim_accounts WHERE user_id=?').get(row.user_id);
    let tokens = acc.tokens;
    if (action === 'approve' && row.kind === 'topup') {
      const next = Math.round(acc.tokens * 100) + Math.round(row.amount * 100);
      if (!Number.isSafeInteger(next) || next > TOKEN_TOPUP_LIMITS.balanceMax * 100) fail(409, 'Лимит тестового баланса — 1 000 000 000 жетонов.');
      tokens = next / 100;
      db.prepare('UPDATE sim_accounts SET tokens=? WHERE user_id=?').run(tokens, row.user_id);
      db.prepare('INSERT INTO sim_token_topups(user_id,request_id,amount,created_at,method) VALUES(?,?,?,?,?)')
        .run(row.user_id, 'cashreq-' + row.id, row.amount, Date.now(), row.method);
    }
    if (action === 'reject' && row.kind === 'withdraw') {
      tokens = round2(acc.tokens + row.amount);
      db.prepare('UPDATE sim_accounts SET tokens=? WHERE user_id=?').run(tokens, row.user_id);
    }
    db.prepare('UPDATE sim_cash_requests SET status=?, reviewed_at=?, reviewed_by=?, review_note=? WHERE id=?')
      .run(action === 'approve' ? 'approved' : 'rejected', Date.now(), reviewerId, reviewNote, row.id);
    db.exec('COMMIT');
    return { request: db.prepare('SELECT * FROM sim_cash_requests WHERE id=?').get(row.id), tokens, nonce: acc.nonce };
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}

export function listCashRequests(db, { kind, status, userId, limit = 100 } = {}) {
  const where = [], args = [];
  if (kind) { where.push('r.kind = ?'); args.push(kind); }
  if (status) { where.push('r.status = ?'); args.push(status); }
  if (userId) { where.push('r.user_id = ?'); args.push(Number(userId)); }
  const sql = `SELECT r.*, u.username, a.tokens AS balance, s.username AS reviewer
   FROM sim_cash_requests r
   LEFT JOIN users u ON u.id = r.user_id
   LEFT JOIN sim_accounts a ON a.user_id = r.user_id
   LEFT JOIN users s ON s.id = r.reviewed_by`
    + (where.length ? ' WHERE ' + where.join(' AND ') : '')
    + ' ORDER BY r.id DESC LIMIT ?';
  args.push(Math.max(1, Math.min(200, Number(limit) || 100)));
  return db.prepare(sql).all(...args);
}

export function cashPendingCounts(db) {
  const rows = db.prepare("SELECT kind, COUNT(*) c FROM sim_cash_requests WHERE status='pending' GROUP BY kind").all();
  const out = { topup: 0, withdraw: 0 };
  for (const r of rows) out[r.kind] = r.c;
  return out;
}