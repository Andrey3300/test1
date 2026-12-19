import crypto from 'node:crypto';
import { db, audit, isRoot, isStaff, hashPassword, createUser, publicUser, ROOT_EMAIL, STAFF_SECTIONS } from './db.js';
import { MATH21, math21ById, mathSummary, mathGrade } from './games21.js';
import { hashSeed, fairRng } from './engines.js';
import { engine21Sim, engine21Spin } from './engine21.js';
import { getSettings, saveSettings, MAX_WELCOME_BONUS, parseSupportTelegram } from './settings.js';
import { listCashRequests, reviewCashRequest, cashPendingCounts } from './cash-requests21.js';

const round2 = x => Math.round(x * 100) / 100;
const gameRow = id => db.prepare('SELECT * FROM games WHERE id = ?').get(id);

function permsOf(u) { try { return JSON.parse(u.perms || '{}'); } catch { return {}; } }

export async function handleAdmin(req, res, url, H) {
  const { json, readBody, createSession, getUser } = H;
  const p = url.pathname.replace(/^\/api\/admin/, '') || '/';
  const method = req.method;
  const body = (method === 'POST' || method === 'PUT' || method === 'DELETE') ? await readBody(req) : {};

  if (method === 'POST' && p === '/login') {
    const ident = String(body.email || body.username || '').trim().toLowerCase();
    const row = db.prepare('SELECT * FROM users WHERE lower(email) = ? OR lower(username) = ?').get(ident, ident);
    if (!row || !isStaff(row)) return json(res, 401, { error: 'Неверный логин или пароль' });
    const hash = hashPassword(String(body.password || ''), row.pass_salt);
    if (!crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(row.pass_hash))) return json(res, 401, { error: 'Неверный логин или пароль' });
    if (row.blocked && !isRoot(row)) return json(res, 403, { error: 'Аккаунт заблокирован' });
    const token = createSession(row.id);
    return json(res, 200, { token, user: { id: row.id, username: row.username, email: row.email, role: row.role, perms: permsOf(row), root: isRoot(row) } });
  }

  const u = getUser(req);
  if (!u || !isStaff(u)) return json(res, 401, { error: 'unauthorized' });
  if (u.blocked && !isRoot(u)) return json(res, 403, { error: 'blocked' });

  const need = (sec, lvl) => {
    if (u.role === 'admin') return true;
    if ((Number(permsOf(u)[sec]) || 0) >= lvl) return true;
    json(res, 403, { error: 'forbidden', message: 'Недостаточно прав в этом разделе' });
    return false;
  };
  const adminOnly = () => {
    if (u.role === 'admin') return true;
    json(res, 403, { error: 'forbidden', message: 'Только для администраторов' });
    return false;
  };
  const targetUser = id => db.prepare('SELECT * FROM users WHERE id = ?').get(Number(id));
  const adminCount = () => db.prepare("SELECT COUNT(*) c FROM users WHERE role = 'admin'").get().c;

  if (method === 'GET' && p === '/cash/counts') {
    const canTop = u.role === 'admin' || (Number(permsOf(u).topups) || 0) >= 1;
    const canWd = u.role === 'admin' || (Number(permsOf(u).withdrawals) || 0) >= 1;
    if (!canTop && !canWd) return json(res, 403, { error: 'forbidden', message: 'Недостаточно прав в этом разделе' });
    const c = cashPendingCounts(db);
    return json(res, 200, { counts: { topup: canTop ? c.topup : 0, withdraw: canWd ? c.withdraw : 0 } });
  }
  if (method === 'GET' && p === '/cash/requests') {
    const kind = url.searchParams.get('kind') === 'withdraw' ? 'withdraw' : 'topup';
    if (!need(kind === 'withdraw' ? 'withdrawals' : 'topups', 1)) return;
    const status = ['pending', 'approved', 'rejected'].includes(url.searchParams.get('status')) ? url.searchParams.get('status') : null;
    const q = String(url.searchParams.get('q') || '').trim().toLowerCase();
    let requests = listCashRequests(db, { kind, status, limit: 200 });
    if (q) requests = requests.filter(r => String(r.username || '').toLowerCase().includes(q) || String(r.address || '').toLowerCase().includes(q) || String(r.id) === q || String(r.request_id).toLowerCase().includes(q));
    return json(res, 200, { requests });
  }
  const cashReview = p.match(/^\/cash\/requests\/(\d+)\/review$/);
  if (method === 'POST' && cashReview) {
    const id = Number(cashReview[1]);
    const existing = db.prepare('SELECT kind FROM sim_cash_requests WHERE id = ?').get(id);
    if (!existing) return json(res, 404, { error: 'not_found', message: 'Заявка не найдена.' });
    if (!need(existing.kind === 'withdraw' ? 'withdrawals' : 'topups', 2)) return;
    try {
      const note = String(body.note ?? '').trim().slice(0, 300);
      const out = reviewCashRequest(db, u.id, id, String(body.action || ''), note);
      audit(u, 'cash_' + String(body.action), 'cashreq:' + id, `${out.request.kind} ${out.request.method} $${out.request.amount} user:${out.request.user_id}${note ? ' · ' + note : ''}`);
      return json(res, 200, out);
    } catch (err) {
      if (!err.status) console.error('Cash review failed', err);
      return json(res, err.status || 500, { error: 'cash_review', message: err.status ? err.message : 'Не удалось обработать заявку.' });
    }
  }

  if (method === 'GET' && p === '/me') {
    return json(res, 200, { user: { id: u.id, username: u.username, email: u.email, role: u.role, perms: permsOf(u), root: isRoot(u) }, sections: STAFF_SECTIONS });
  }

  if (method === 'GET' && p === '/stats') {
    if (!need('dash', 1)) return;
    const day = new Date(); day.setHours(0, 0, 0, 0); const ds = day.getTime();
    const agg = db.prepare('SELECT COUNT(*) c, COALESCE(SUM(bet),0) b, COALESCE(SUM(win),0) w, COALESCE(MAX(win),0) m FROM sim_spins').get();
    const today = db.prepare('SELECT COUNT(*) c, COALESCE(SUM(bet),0) b, COALESCE(SUM(win),0) w FROM sim_spins WHERE created_at >= ?').get(ds);
    const users = db.prepare("SELECT COUNT(*) c FROM users WHERE role = 'user'").get().c;
    const staff = db.prepare("SELECT COUNT(*) c FROM users WHERE role != 'user'").get().c;
    const recentSpins = db.prepare('SELECT s.*, u.username FROM sim_spins s LEFT JOIN users u ON u.id = s.user_id ORDER BY s.created_at DESC LIMIT 8').all();
    const recentUsers = db.prepare("SELECT u.id, u.username, u.email, a.tokens, u.created_at, u.blocked FROM users u LEFT JOIN sim_accounts a ON a.user_id = u.id WHERE u.role = 'user' ORDER BY u.created_at DESC LIMIT 6").all();
    const topGames = db.prepare('SELECT game_id, COUNT(*) c, COALESCE(SUM(bet),0) b, COALESCE(SUM(win),0) w FROM sim_spins GROUP BY game_id ORDER BY c DESC LIMIT 6').all();
    return json(res, 200, {
      users, staff, spins: agg.c, turnover: round2(agg.b), ggr: round2(agg.b - agg.w), biggest: round2(agg.m),
      todaySpins: today.c, todayGgr: round2(today.b - today.w),
      recentSpins, recentUsers, topGames,
    });
  }

  if (method === 'GET' && p === '/users') {
    if (!need('users', 1)) return;
    const q = String(url.searchParams.get('q') || '').trim().toLowerCase();
    const rows = db.prepare("SELECT * FROM users WHERE role = 'user' ORDER BY created_at DESC LIMIT 200").all();
    const stats = Object.fromEntries(db.prepare('SELECT user_id, COUNT(*) c, COALESCE(SUM(bet),0) b, COALESCE(SUM(win),0) w FROM sim_spins GROUP BY user_id').all().map(r => [r.user_id, r]));
    let list = rows.map(r => ({ ...publicUser(r), spins: stats[r.id]?.c || 0, turnover: round2(stats[r.id]?.b || 0), net: round2((stats[r.id]?.w || 0) - (stats[r.id]?.b || 0)) }));
    if (q) list = list.filter(x => x.username.toLowerCase().includes(q) || (x.email || '').toLowerCase().includes(q));
    return json(res, 200, { users: list });
  }

  const userAct = p.match(/^\/users\/(\d+)\/(block|unblock|verify)$/);
  if (method === 'POST' && userAct) {
    if (!need('users', 2)) return;
    const t = targetUser(userAct[1]);
    if (!t || t.role !== 'user') return json(res, 400, { error: 'Только обычные игроки управляются здесь' });
    const act = userAct[2];
    if (act === 'block') { db.prepare('UPDATE users SET blocked = 1 WHERE id = ?').run(t.id); audit(u, 'user.block', t.username); }
    if (act === 'unblock') { db.prepare('UPDATE users SET blocked = 0 WHERE id = ?').run(t.id); audit(u, 'user.unblock', t.username); }
    if (act === 'verify') { db.prepare('UPDATE users SET verified = 1 WHERE id = ?').run(t.id); audit(u, 'user.verify', t.username); }
    return json(res, 200, { user: publicUser(targetUser(t.id)) });
  }

  if (method === 'GET' && p === '/games') {
    const pm = permsOf(u);
    if (u.role !== 'admin' && (Number(pm.games) || 0) < 1 && (Number(pm.lab) || 0) < 1) return json(res, 403, { error: 'forbidden', message: 'Недостаточно прав в этом разделе' });
    const measured = Object.fromEntries(db.prepare('SELECT game_id, COUNT(*) c, COALESCE(SUM(bet),0) b, COALESCE(SUM(win),0) w FROM sim_spins GROUP BY game_id').all().map(r => [r.game_id, r]));
    const list = MATH21.map(g => {
      const row = gameRow(g.id); const m = measured[g.id];
      return { id: g.id, name: g.name, provider: g.provider, engine: g.engine, grid: g.grid, summary: mathSummary(g), grade: mathGrade(g), syms: g.syms, bandLabels: g.bandLabels || null, payBasis: g.payBasis, scatter: g.scatter || null, fs: g.fs, specials: g.specials, rtpPub: g.rtpPub, hitFreq: g.hitFreq || null, vol: g.vol, maxWinX: g.maxWinX, source: g.source, enabled: row ? row.enabled : 1, plays: m?.c || 0, simSpins: m?.c || 0, simRtp: m && m.b > 0 ? round2(m.w / m.b * 100) : null };
    });
    return json(res, 200, { games: list, target: getSettings().rtp.defaultTarget });
  }

  const gameAct = p.match(/^\/games\/([a-z0-9-]+)$/);
  if (method === 'POST' && gameAct) {
    if (!need('games', 2)) return;
    const g = math21ById(gameAct[1]);
    if (!g) return json(res, 404, { error: 'game not found' });
    const row = gameRow(g.id);
    const enabled = body.enabled === undefined ? (row ? row.enabled : 1) : (body.enabled ? 1 : 0);
    db.prepare('INSERT INTO games (id, plays, enabled) VALUES (?, 0, ?) ON CONFLICT(id) DO UPDATE SET enabled = excluded.enabled').run(g.id, enabled);
    audit(u, 'game.update', g.id, `enabled=${enabled}`);
    return json(res, 200, { ok: true });
  }

  if (method === 'GET' && p === '/settings') { if (!need('settings', 1)) return; return json(res, 200, { settings: getSettings() }); }
  if (method === 'POST' && p === '/settings') {
    if (!need('settings', 2)) return;
    const patch = (body && typeof body === 'object' && !Array.isArray(body)) ? { ...body } : {};
    if (patch.welcomeBonus !== undefined) {
      const wb = Number(patch.welcomeBonus);
      if (typeof patch.welcomeBonus !== 'number' || !Number.isFinite(wb) || wb < 0 || wb > MAX_WELCOME_BONUS || Math.abs(Math.round(wb * 100) - wb * 100) > 1e-6) {
        return json(res, 400, { error: 'bad_welcome_bonus', message: 'Welcome bonus must be between $0 and $1,000,000,000 (up to 2 decimal places).' });
      }
      patch.welcomeBonus = Math.round(wb * 100) / 100;
    }
    if (patch.supportTelegram !== undefined) {
      const tg = parseSupportTelegram(patch.supportTelegram);
      if (tg === null) {
        return json(res, 400, { error: 'bad_support_telegram', message: 'Telegram link must be a t.me link, @username, or username. Leave empty to hide the button.' });
      }
      patch.supportTelegram = tg;
    }
    if (patch.rtp && typeof patch.rtp === 'object' && patch.rtp.defaultTarget !== undefined) {
      const rtp = Number(patch.rtp.defaultTarget);
      if (typeof patch.rtp.defaultTarget !== 'number' || !Number.isFinite(rtp) || rtp < 1 || rtp > 150) {
        return json(res, 400, { error: 'bad_rtp', message: 'Reference RTP must be between 1% and 150%.' });
      }
    }
    const s = saveSettings(patch);
    audit(u, 'settings.save', '', JSON.stringify(patch).slice(0, 200));
    return json(res, 200, { settings: s });
  }

  if (method === 'POST' && p === '/lab/simulate') {
    if (!need('lab', 2)) return;
    const g = math21ById(String(body.gameId || ''));
    if (!g) return json(res, 404, { error: 'game not found' });
    const seedInput = String(body.seed || '') || crypto.randomBytes(8).toString('hex');
    const seedNum = parseInt(crypto.createHash('sha256').update(seedInput).digest('hex').slice(0, 8), 16);
    const m = db.prepare('SELECT COUNT(*) c, COALESCE(SUM(bet),0) b, COALESCE(SUM(win),0) w FROM sim_spins WHERE game_id = ?').get(g.id);
    const measured = { spins: m.c, rtp: m.b > 0 ? round2(m.w / m.b * 100) : null };
    const spins = Math.max(1000, Math.min(500000, Math.floor(Number(body.spins) || 100000)));
    const n = Math.min(spins, 100000), t0 = Date.now();
    const stats = engine21Sim(g.id, n, Number(body.bet) || 1, seedNum);
    return json(res, 200, { engine21:true, totalRtp:round2(stats.rtp*100), hitPct:round2(stats.hit*100), fsPct:round2(stats.fsFreq*100), spins:n, ms:Date.now()-t0, engine:'серверная модель', seed:seedInput, gameId:g.id, gameName:g.name, rtpPub:g.rtpPub, measured, grade:mathGrade(g), featureRateEstimated:!!stats.featureRateEstimated, buckets:stats.buckets, maxWinX:round2(stats.maxWinX), ci95:stats.confidence95.map(x=>round2(x*100)) });
  }

  if (method === 'POST' && p === '/lab/verify') {
    if (!need('lab', 1)) return;
    const g = math21ById(String(body.gameId || ''));
    if (!g) return json(res, 404, { error: 'game not found' });
    const [serverSeed, clientSeed, nonceStr] = String(body.seed || '').split(':');
    const nonce = Number(nonceStr);
    if (!serverSeed || !clientSeed || !Number.isFinite(nonce)) return json(res, 400, { error: 'bad seed' });
    const bet = Number(body.bet) || 1;
    const r = engine21Spin(g.id, fairRng(serverSeed, clientSeed, nonce), bet, { mode:String(body.mode||'') });
    const first = r.rounds?.[0] || {};
    return json(res, 200, { ...r, grid:first.grid || [], baseWin:r.baseWin ?? r.totalWin, featureWin:r.featureWin ?? r.fs?.win ?? 0, roundsCount:r.rounds?.length || 1, hits:first.wins || first.steps?.[0]?.wins || [], note:`${g.engine} · ${g.source}`, seedHash:hashSeed(serverSeed) });
  }

  if (method === 'GET' && p === '/spins') {
    if (!need('spins', 1)) return;
    const limit = Math.max(1, Math.min(200, Number(url.searchParams.get('limit')) || 60));
    const gid = url.searchParams.get('gameId'); const uid = url.searchParams.get('userId');
    let sql = 'SELECT s.id, s.user_id, s.game_id, s.bet, s.win, s.nonce, s.feature AS fs, s.model_grade, s.created_at, u.username, u.server_seed, u.client_seed FROM sim_spins s LEFT JOIN users u ON u.id = s.user_id';
    const where = []; const args = [];
    if (gid) { where.push('s.game_id = ?'); args.push(gid); }
    if (uid) { where.push('s.user_id = ?'); args.push(Number(uid)); }
    if (where.length) sql += ' WHERE ' + where.join(' AND ');
    sql += ' ORDER BY s.created_at DESC LIMIT ?'; args.push(limit);
    const spins = db.prepare(sql).all(...args).map(s => ({ ...s, seed:`${s.server_seed}:${s.client_seed}:${s.nonce}` }));
    return json(res, 200, { spins });
  }

  if (method === 'GET' && p === '/staff') {
    if (!need('team', 1)) return;
    const rows = db.prepare("SELECT * FROM users WHERE role != 'user' ORDER BY role DESC, created_at ASC").all();
    return json(res, 200, { staff: rows.map(r => ({ id: r.id, username: r.username, email: r.email, role: r.role, perms: permsOf(r), blocked: !!r.blocked, root: isRoot(r), createdAt: r.created_at })) });
  }
  if (method === 'POST' && p === '/staff') {
    if (!adminOnly()) return;
    const username = String(body.username || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const role = body.role === 'admin' ? 'admin' : 'moder';
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) return json(res, 400, { error: 'Логин: 3–20 символов' });
    if (password.length < 6) return json(res, 400, { error: 'Пароль: минимум 6 символов' });
    if (db.prepare('SELECT id FROM users WHERE username = ?').get(username)) return json(res, 409, { error: 'Логин занят' });
    if (email && db.prepare('SELECT id FROM users WHERE lower(email) = ?').get(email)) return json(res, 409, { error: 'Email занят' });
    const perms = role === 'moder' ? sanitizePerms(body.perms) : {};
    const uid = createUser(username, password, 0);
    db.prepare('UPDATE users SET email = ?, role = ?, perms = ?, verified = 1 WHERE id = ?').run(email, role, JSON.stringify(perms), uid);
    audit(u, 'staff.create', username, role);
    return json(res, 200, { ok: true, id: uid });
  }

  const staffAct = p.match(/^\/staff\/(\d+)(?:\/(block|unblock))?$/);
  if (staffAct && (method === 'PUT' || method === 'POST' || method === 'DELETE')) {
    if (!adminOnly()) return;
    const t = targetUser(staffAct[1]);
    if (!t || !isStaff(t)) return json(res, 404, { error: 'not found' });
    const sub = staffAct[2];
    const self = t.id === u.id;
    if (method === 'PUT' && !sub) {
      if (isRoot(t) && !self) return json(res, 403, { error: 'protected', message: 'Root-аккаунт защищён' });
      if (self) {
        if (body.password) { const salt = crypto.randomBytes(16).toString('hex'); db.prepare('UPDATE users SET pass_hash = ?, pass_salt = ? WHERE id = ?').run(hashPassword(String(body.password), salt), salt, t.id); audit(u, 'staff.selfpass', t.username); }
        return json(res, 200, { ok: true });
      }
      const role = body.role === 'admin' ? 'admin' : 'moder';
      if (t.role === 'admin' && role !== 'admin' && adminCount() <= 1) return json(res, 400, { error: 'last_admin', message: 'Нельзя разжаловать последнего администратора' });
      const perms = role === 'moder' ? sanitizePerms(body.perms) : {};
      db.prepare('UPDATE users SET role = ?, perms = ? WHERE id = ?').run(role, JSON.stringify(perms), t.id);
      if (body.email !== undefined) db.prepare('UPDATE users SET email = ? WHERE id = ?').run(String(body.email).slice(0, 80), t.id);
      if (body.password) { const salt = crypto.randomBytes(16).toString('hex'); db.prepare('UPDATE users SET pass_hash = ?, pass_salt = ? WHERE id = ?').run(hashPassword(String(body.password), salt), salt, t.id); }
      audit(u, 'staff.update', t.username, role);
      return json(res, 200, { ok: true });
    }
    if (method === 'POST' && sub === 'block') {
      if (isRoot(t)) return json(res, 403, { error: 'protected', message: 'Root-аккаунт защищён' });
      if (self) return json(res, 400, { error: 'cannot_self', message: 'Нельзя заблокировать себя' });
      if (t.role === 'admin' && adminCount() <= 1) return json(res, 400, { error: 'last_admin', message: 'Нельзя заблокировать последнего администратора' });
      db.prepare('UPDATE users SET blocked = 1 WHERE id = ?').run(t.id);
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(t.id);
      audit(u, 'staff.block', t.username);
      return json(res, 200, { ok: true });
    }
    if (method === 'POST' && sub === 'unblock') {
      if (isRoot(t)) return json(res, 403, { error: 'protected' });
      db.prepare('UPDATE users SET blocked = 0 WHERE id = ?').run(t.id);
      audit(u, 'staff.unblock', t.username);
      return json(res, 200, { ok: true });
    }
    if (method === 'DELETE' && !sub) {
      if (isRoot(t)) return json(res, 403, { error: 'protected', message: 'Root-аккаунт защищён' });
      if (self) return json(res, 400, { error: 'cannot_self', message: 'Нельзя удалить себя' });
      if (t.role === 'admin' && adminCount() <= 1) return json(res, 400, { error: 'last_admin', message: 'Нельзя удалить последнего администратора' });
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(t.id);
      db.prepare('DELETE FROM users WHERE id = ?').run(t.id);
      audit(u, 'staff.delete', t.username);
      return json(res, 200, { ok: true });
    }
  }

  if (method === 'GET' && p === '/audit') {
    if (!need('audit', 1)) return;
    return json(res, 200, { log: db.prepare('SELECT * FROM admin_log ORDER BY created_at DESC LIMIT 200').all() });
  }

  return json(res, 404, { error: 'not found' });
}

function sanitizePerms(input) {
  const out = {};
  const src = (input && typeof input === 'object') ? input : {};
  for (const s of STAFF_SECTIONS) out[s] = Math.max(0, Math.min(2, Number(src[s]) || 0));
  return out;
}
