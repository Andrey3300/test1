import { db, isRoot, isStaff } from './db.js';
import { MATH_ALL, mathGrade } from './games21.js';
import { mathMetaEn } from './games21-en.js';
import { getSettings } from './settings.js';
import { ensureSpinSeedSchema, labAllConfigs, labConfigFor, listLabRuns, runLabSimulation, verifySpinBySeed } from './spin-seeds.js';

const round2 = x => Math.round(x * 100) / 100;
function permsOf(u) { try { return JSON.parse(u.perms || '{}'); } catch { return {}; } }

export async function handleLabAdmin(req, res, url, { json, readBody, getUser }) {
  const p = url.pathname.replace(/^\/api\/admin/, '') || '/';
  const method = req.method;

  const isHandled =
    (method === 'GET' && (p === '/games' || p === '/lab/config' || p === '/lab/runs' || p === '/spins')) ||
    (method === 'POST' && (p === '/lab/simulate' || p === '/lab/verify'));

  if (!isHandled) return false;

  const u = getUser(req);
  if (!u || !isStaff(u)) { json(res, 401, { error: 'unauthorized' }); return true; }
  if (u.blocked && !isRoot(u)) { json(res, 403, { error: 'blocked' }); return true; }

  const need = (sec, lvl) => {
    if (u.role === 'admin') return true;
    if ((Number(permsOf(u)[sec]) || 0) >= lvl) return true;
    json(res, 403, { error: 'forbidden', message: 'Insufficient permissions for this section' });
    return false;
  };

  ensureSpinSeedSchema(db);

  if (method === 'GET' && p === '/games') {
    const pm = permsOf(u);
    if (u.role !== 'admin' && (Number(pm.games) || 0) < 1 && (Number(pm.lab) || 0) < 1) {
      json(res, 403, { error: 'forbidden', message: 'Insufficient permissions for this section' });
      return true;
    }
    const measured = Object.fromEntries(
      db.prepare('SELECT game_id, COUNT(*) c, COALESCE(SUM(bet),0) b, COALESCE(SUM(win),0) w FROM sim_spins GROUP BY game_id')
        .all().map(r => [r.game_id, r])
    );
    const list = MATH_ALL.map(g => {
      const row = db.prepare('SELECT * FROM games WHERE id = ?').get(g.id);
      const m = measured[g.id];
      const grade = mathGrade(g);
      const meta = mathMetaEn(g, grade);
      return {
        id: g.id, name: g.name, provider: g.provider, engine: g.engine, grid: g.grid,
        summary: meta.summary, grade, syms: meta.syms, bandLabels: g.bandLabels || null,
        payBasis: g.payBasis, scatter: meta.scatter, fs: meta.fs, specials: meta.specials,
        rtpPub: g.rtpPub, hitFreq: g.hitFreq || null, vol: meta.vol, maxWinX: g.maxWinX, source: g.source,
        enabled: row ? row.enabled : 1,
        plays: m?.c || 0, simSpins: m?.c || 0,
        simRtp: m && m.b > 0 ? round2(m.w / m.b * 100) : null,
        labConfig: labConfigFor(g.id),
      };
    });
    json(res, 200, { games: list, target: getSettings().rtp.defaultTarget });
    return true;
  }

  if (method === 'GET' && p === '/lab/config') {
    if (!need('lab', 1)) return true;
    json(res, 200, { configs: labAllConfigs(), runs: listLabRuns(db, 20) });
    return true;
  }

  if (method === 'GET' && p === '/lab/runs') {
    if (!need('lab', 1)) return true;
    json(res, 200, { runs: listLabRuns(db, Number(url.searchParams.get('limit')) || 25) });
    return true;
  }

  if (method === 'POST' && p === '/lab/simulate') {
    if (!need('lab', 2)) return true;
    const body = await readBody(req);
    try {
      const result = runLabSimulation(db, u.id, body || {});
      json(res, 200, result);
    } catch (err) {
      if (!err.status) console.error('lab simulate failed', err);
      json(res, err.status || 500, { error: 'lab_simulate', message: err.status ? err.message : 'Simulation error' });
    }
    return true;
  }

  if (method === 'POST' && p === '/lab/verify') {
    if (!need('lab', 1)) return true;
    const body = await readBody(req);
    try {
      const result = verifySpinBySeed(db, body || {});
      json(res, 200, result);
    } catch (err) {
      if (!err.status) console.error('lab verify failed', err);
      json(res, err.status || 500, { error: 'lab_verify', message: err.status ? err.message : 'Spin replay error' });
    }
    return true;
  }

  if (method === 'GET' && p === '/spins') {
    if (!need('spins', 1)) return true;
    const limit = Math.max(1, Math.min(200, Number(url.searchParams.get('limit')) || 60));
    const gid = url.searchParams.get('gameId');
    const uid = url.searchParams.get('userId');
    const seedQ = String(url.searchParams.get('seed') || '').trim();
    let sql = `
      SELECT s.id, s.user_id, s.game_id, s.bet, s.win, s.nonce, s.feature AS fs,
             s.model_grade, s.created_at, u.username, u.server_seed, u.client_seed,
             ss.seed AS recorded_seed, ss.replay_json
      FROM sim_spins s
      LEFT JOIN users u ON u.id = s.user_id
      LEFT JOIN spin_seeds ss ON ss.spin_id = s.id
    `;
    const where = [];
    const args = [];
    if (gid) { where.push('s.game_id = ?'); args.push(gid); }
    if (uid) { where.push('s.user_id = ?'); args.push(Number(uid)); }
    if (seedQ) {
      where.push("(ss.seed LIKE ? OR (u.server_seed || ':' || u.client_seed || ':' || s.nonce) LIKE ?)");
      args.push(`%${seedQ}%`, `%${seedQ}%`);
    }
    if (where.length) sql += ' WHERE ' + where.join(' AND ');
    sql += ' ORDER BY s.created_at DESC LIMIT ?';
    args.push(limit);

    const spins = db.prepare(sql).all(...args).map(s => {
      let replayMeta = null;
      if (s.replay_json) {
        try {
          const rp = JSON.parse(s.replay_json);
          replayMeta = { kind: rp.kind, buyBonus: rp.stake?.buyBonus || null, options: rp.options || null };
        } catch {}
      }
      return {
        id: s.id,
        user_id: s.user_id,
        game_id: s.game_id,
        bet: s.bet,
        win: s.win,
        nonce: s.nonce,
        fs: s.fs,
        model_grade: s.model_grade,
        created_at: s.created_at,
        username: s.username,
        seed: s.recorded_seed || `${s.server_seed}:${s.client_seed}:${s.nonce}`,
        seedRecorded: !!s.recorded_seed,
        replayMeta,
      };
    });
    json(res, 200, { spins });
    return true;
  }

  return false;
}
