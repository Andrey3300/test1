const TOKEN_KEY = 'aurum_admin_token';
const CUR = '$';
let ME = null;
let CUR_SEC = 'dash';
let GAMES_META = null;
let LAB_CFG = null;
let LAB_RUNS = [];
let CASH_COUNTS = { topup: 0, withdraw: 0 };
const SEC_PARAMS = {};

const SECTIONS = [
  ['dash', 'Dashboard', 'chart'],
  ['users', 'Players', 'user'],
  ['topups', 'Top-ups', 'coins'],
  ['withdrawals', 'Withdrawals', 'wallet'],
  ['games', 'Games & RTP', 'dice'],
  ['lab', 'RTP Lab', 'flask'],
  ['spins', 'Spins', 'history'],
  ['settings', 'Settings', 'settings'],
  ['team', 'Team', 'shield'],
  ['audit', 'Audit Log', 'lock'],
];
const SEC_LABEL = Object.fromEntries(SECTIONS.map(([id, l]) => [id, l]));

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const usd = n => { const v = Math.round((Number(n) || 0) * 100) / 100; return (v < 0 ? '-$' : '$') + fmt(Math.abs(v)); };
const signedUsd = n => { const v = Math.round((Number(n) || 0) * 100) / 100; return (v > 0 ? '+$' : v < 0 ? '-$' : '$') + fmt(Math.abs(v)); };
const fmtInt = n => (Number(n) || 0).toLocaleString('en-US');
const fmtDate = ts => new Date(ts).toLocaleString('en-US', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
const can = (sec, lvl = 1) => !!ME && (ME.role === 'admin' || (Number(ME.perms?.[sec]) || 0) >= lvl);

const ICONS = {
  chart: '<path d="M3 3v18h18"/><path d="M7 15v3M12 10v8M17 6v12"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 3-5.5 6.5-5.5s6.5 2 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M17.5 14.7c2.4.6 4 2.3 4 5.3"/>',
  dice: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="8.5" r="1.2" fill="currentColor"/><circle cx="8.5" cy="15.5" r="1.2" fill="currentColor"/>',
  flask: '<path d="M9 3h6"/><path d="M10 3v6l-5.5 9.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3"/><path d="M7.5 15h9"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/><path d="M12 8v4l3 2"/>',
  wallet: '<path d="M3 7a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M16 12h4"/><path d="M3 9h18"/>',
  coins: '<circle cx="9" cy="9" r="6"/><path d="M14.5 5.5a6 6 0 1 1-9 9"/><path d="M9 7v4M7 9h4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/>',
  shield: '<path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6z"/><path d="m9 12 2 2 4-4"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  x: '<path d="M6 6l12 12"/><path d="M18 6 6 18"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="m5.5 5.5 13 13"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>',
  arrowRight: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  sparkles: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9z"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 7 10 7 10-7"/>',
  zap: '<path d="M13 2 4 14h6l-1 8 9-12h-6z"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
};
const icon = (name, size = 16) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

function toast(msg, type = 'info', ms = 3000) {
  const el = document.createElement('div');
  el.className = 'adm-toast t-' + type;
  el.innerHTML = icon(type === 'success' ? 'check' : type === 'error' ? 'x' : 'info', 16) + `<span>${esc(msg)}</span>`;
  $('#adm-toast-root').appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 250); }, ms);
}

function openModal(html, opts = {}) {
  const root = $('#adm-modal-root');
  root.innerHTML = `<div class="scrim"><div class="modal ${opts.wide ? 'wide' : ''}" role="dialog"><button class="modal-x" data-close>${icon('x', 15)}</button>${html}</div></div>`;
  const scrim = root.firstElementChild;
  requestAnimationFrame(() => scrim.classList.add('show'));
  scrim.addEventListener('click', e => { if (e.target === scrim || e.target.closest('[data-close]')) closeModal(); });
  return scrim.querySelector('.modal');
}
function closeModal() {
  const scrim = $('#adm-modal-root .scrim');
  if (!scrim) return;
  scrim.classList.remove('show');
  setTimeout(() => { $('#adm-modal-root').innerHTML = ''; }, 180);
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

function confirmDlg(title, text, yesLabel, onYes, danger = true) {
  const m = openModal(`<h3>${esc(title)}</h3><p style="color:var(--dim);font-size:12.5px;line-height:1.55">${esc(text)}</p>
    <div class="row-btns"><button class="btn btn-ghost" data-close>Cancel</button><button class="btn ${danger ? 'btn-red' : 'btn-acc'}" id="cf-yes">${esc(yesLabel)}</button></div>`);
  m.querySelector('#cf-yes').addEventListener('click', async () => { closeModal(); await onYes(); });
}

async function api(path, body, method = 'POST') {
  const headers = { 'Content-Type': 'application/json' };
  const t = localStorage.getItem(TOKEN_KEY);
  if (t) headers.Authorization = 'Bearer ' + t;
  const r = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  let j = {};
  try { j = await r.json(); } catch {}
  if (!r.ok) {
    if (r.status === 401 && ME) { doLogout(true); }
    const e = new Error(j.message || j.error || 'Request failed');
    e.status = r.status;
    throw e;
  }
  return j;
}

async function gamesMeta(force = false) {
  if (GAMES_META && !force) return GAMES_META;
  try { const r = await api('/api/admin/games', null, 'GET'); GAMES_META = r.games; }
  catch { GAMES_META = []; }
  return GAMES_META;
}
async function labConfigLoad() {
  const r = await api('/api/admin/lab/config', null, 'GET');
  LAB_CFG = r.configs || {};
  LAB_RUNS = r.runs || [];
  return r;
}
const getGameCfg = id => LAB_CFG?.[id] || GAMES_META?.find(g => g.id === id)?.labConfig || {
  bets: [1], defaultBet: 1, modes: [{ id: 'normal', label: 'Regular Spin', mult: 1 }],
};
const gameName = id => GAMES_META?.find(g => g.id === id)?.name || id;

/* ================= auth / shell ================= */

function showLogin() {
  ME = null;
  $('#adm-app').hidden = true;
  $('#adm-login').hidden = false;
  $('#login-err').classList.remove('show');
  $('#login-pass').value = '';
  $('#login-btn').disabled = false;
  setTimeout(() => $('#login-id').focus(), 50);
}

function doLogout(silent) {
  const t = localStorage.getItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_KEY);
  if (t && !silent) fetch('/api/auth/logout', { method: 'POST', headers: { Authorization: 'Bearer ' + t } }).catch(() => {});
  showLogin();
}

async function doLogin() {
  const btn = $('#login-btn');
  const err = $('#login-err');
  btn.disabled = true;
  err.classList.remove('show');
  try {
    const r = await api('/api/admin/login', { email: $('#login-id').value.trim(), password: $('#login-pass').value });
    localStorage.setItem(TOKEN_KEY, r.token);
    ME = r.user;
    showApp();
  } catch (e) {
    err.textContent = e.message;
    err.classList.add('show');
    btn.disabled = false;
  }
}

function showApp() {
  $('#adm-login').hidden = true;
  $('#adm-app').hidden = false;
  $('#me-chip').innerHTML = `${icon(ME.root ? 'shield' : 'user', 14)}<span class="who">${esc(ME.username)}</span>
    ${ME.root ? '<span class="tag gold">ROOT</span>' : ME.role === 'admin' ? '<span class="tag info">admin</span>' : '<span class="tag violet">moder</span>'}`;
  renderSidebar();
  refreshCashCounts();
  const first = SECTIONS.find(([id]) => can(id));
  go(first ? first[0] : 'dash');
}

function renderSidebar() {
  const items = SECTIONS.filter(([id]) => can(id));
  const badge = id => {
    const n = id === 'topups' ? CASH_COUNTS.topup : id === 'withdrawals' ? CASH_COUNTS.withdraw : 0;
    return n > 0 ? `<i class="cnt" title="${n} pending">${n > 99 ? '99+' : n}</i>` : '';
  };
  $('#sidebar').innerHTML = items.map(([id, label, ic]) =>
    `<button class="nav-i ${CUR_SEC === id ? 'active' : ''}" data-sec="${id}">${icon(ic, 16)}<span>${label}</span>${badge(id)}</button>`
  ).join('') + `<div class="nav-sep"></div><div class="nav-note">AURUM OPS · server console.<br>Players only see the catalog site.</div>`;
  $('#sidebar').querySelectorAll('[data-sec]').forEach(b => b.addEventListener('click', () => {
    $('#sidebar').classList.remove('open');
    go(b.dataset.sec);
  }));
}

async function refreshCashCounts() {
  if (!can('topups') && !can('withdrawals')) return;
  try { CASH_COUNTS = (await api('/api/admin/cash/counts', null, 'GET')).counts; } catch {}
  renderSidebar();
}

async function go(sec, params = {}) {
  CUR_SEC = sec;
  SEC_PARAMS[sec] = params;
  renderSidebar();
  $('#top-title').textContent = SEC_LABEL[sec] || '';
  const main = $('#main');
  if (!can(sec)) {
    main.innerHTML = `<div class="card"><div class="empty">${icon('lock', 30)}<div style="margin-top:10px">No permission for this section. Contact an administrator.</div></div></div>`;
    return;
  }
  main.innerHTML = '<div class="spinner"></div>';
  try {
    await PAGES[sec](main, params);
  } catch (e) {
    if (e.status === 401) return;
    main.innerHTML = `<div class="card"><div class="empty">${icon('x', 28)}<div style="margin-top:10px">${esc(e.message)}</div></div></div>`;
  }
}

/* ================= dashboard ================= */

async function pageDash(main) {
  const s = await api('/api/admin/stats', null, 'GET');
  await gamesMeta();
  const canSpins = can('spins');
  const tile = (val, label, color, sub = '') => `<div class="stat" style="--sc:${color}"><b>${val}</b><span>${label}</span>${sub ? `<small>${sub}</small></div>` : '</div>'}`;
  const spinRows = s.recentSpins.map(x => `<tr><td class="mono">${fmtDate(x.created_at)}</td><td>${esc(x.username || '#' + x.user_id)}</td><td>${esc(gameName(x.game_id))}</td><td class="num">${usd(x.bet)}</td><td class="num ${x.win > 0 ? 'pos' : ''}">${usd(x.win)}</td><td>${x.fs ? `<span class="tag gold">${x.game_id === '22-mines' ? 'Gift' : 'FS'}</span>` : '—'}</td>${canSpins ? `<td><button class="btn btn-ghost btn-sm" data-dspin="${x.id}" title="Verify spin by seed">${icon('shield', 13)}</button></td>` : ''}</tr>`).join('');
  const userRows = s.recentUsers.map(u => `<tr><td>${esc(u.username)}</td><td class="mono">${esc(u.email || '—')}</td><td class="num gold-t">${usd(u.tokens)}</td><td>${u.blocked ? '<span class="tag bad">blocked</span>' : '<span class="tag ok">active</span>'}</td><td class="mono">${fmtDate(u.created_at)}</td></tr>`).join('');
  const topRows = s.topGames.map(g => {
    const ggr = g.b - g.w;
    return `<tr><td>${esc(gameName(g.game_id))}</td><td class="num">${fmtInt(g.c)}</td><td class="num">${usd(g.b)}</td><td class="num ${ggr >= 0 ? 'pos' : 'neg'}">${usd(ggr)}</td><td class="num">${g.b > 0 ? (g.w / g.b * 100).toFixed(1) + '%' : '—'}</td></tr>`;
  }).join('');
  main.innerHTML = `
  <div class="page-head"><h1>Simulator Dashboard</h1><p>Spins and USD overview</p>
    <button class="btn btn-ghost btn-sm" id="dash-refresh" style="margin-left:auto">${icon('refresh', 14)} Refresh</button></div>
  <div class="stat-grid">
    ${tile(fmtInt(s.users), 'Players', 'var(--accent)')}
    ${tile(fmtInt(s.spins), 'Total Spins', 'var(--violet)', `today: ${fmtInt(s.todaySpins)}`)}
    ${tile(usd(s.turnover), 'Total USD Wagered', 'var(--gold)')}
    ${tile(usd(s.ggr), 'Net Bets − Payouts', s.ggr >= 0 ? 'var(--green)' : 'var(--red)', `today: ${usd(s.todayGgr)}`)}
    ${tile(usd(s.biggest), 'Max Win', 'var(--gold)')}
    ${tile(fmtInt(s.staff), 'Staff', 'var(--violet)')}
  </div>
  <div class="grid-2">
    <div class="card"><div class="card-h">${icon('history', 15)} Recent Spins</div>
      <div class="table-wrap"><table class="tbl"><thead><tr><th>Time</th><th>Player</th><th>Game</th><th class="num">Bet</th><th class="num">Win</th><th>Feature</th>${canSpins ? '<th></th>' : ''}</tr></thead>
      <tbody>${spinRows || `<tr><td colspan="${canSpins ? 7 : 6}" class="empty">No spins yet</td></tr>`}</tbody></table></div></div>
    <div class="card"><div class="card-h">${icon('users', 15)} New Players</div>
      <div class="table-wrap"><table class="tbl"><thead><tr><th>Username</th><th>Email</th><th class="num">Balance</th><th>Status</th><th>Created</th></tr></thead>
      <tbody>${userRows || '<tr><td colspan="5" class="empty">No players yet</td></tr>'}</tbody></table></div></div>
  </div>
  <div class="card"><div class="card-h">${icon('chart', 15)} Top Games by Spins <span class="sub">amounts shown in USD</span></div>
    <div class="table-wrap"><table class="tbl"><thead><tr><th>Game</th><th class="num">Spins</th><th class="num">Turnover</th><th class="num">GGR</th><th class="num">Observed RTP</th></tr></thead>
    <tbody>${topRows || '<tr><td colspan="5" class="empty">No data yet</td></tr>'}</tbody></table></div></div>`;
  main.querySelector('#dash-refresh').addEventListener('click', () => go('dash'));
  main.querySelectorAll('[data-dspin]').forEach(btn => btn.addEventListener('click', () => {
    const x = s.recentSpins.find(sp => sp.id === Number(btn.dataset.dspin));
    if (x) openVerifyModal({ ...x, spinId: x.id });
  }));
}

/* ================= users ================= */

async function pageUsers(main, params) {
  const q = params.q || '';
  const r = await api('/api/admin/users' + (q ? '?q=' + encodeURIComponent(q) : ''), null, 'GET');
  const act = can('users', 2);
  const rows = r.users.map(u => `<tr>
    <td class="mono">#${u.id}</td>
    <td><b>${esc(u.username)}</b><div style="font-size:10.5px;color:var(--faint)">${esc(u.email || 'no email set')}</div></td>
    <td class="num gold-t"><b>${usd(u.tokens)}</b></td>
    <td class="num">${fmtInt(u.spins)}</td>
    <td class="num">${usd(u.turnover)}</td>
    <td class="num ${u.net >= 0 ? 'pos' : 'neg'}">${signedUsd(u.net)}</td>
    <td>${u.verified ? '<span class="tag ok">yes</span>' : '<span class="tag dim">no</span>'}</td>
    <td>${u.blocked ? '<span class="tag bad">blocked</span>' : '<span class="tag ok">active</span>'}</td>
    <td class="mono">${fmtDate(u.createdAt)}</td>
    <td><div class="acts">
      ${act ? `${!u.verified ? `<button class="btn btn-ghost btn-sm" data-ver="${u.id}" title="Verify">${icon('check', 13)}</button>` : ''}
      ${u.blocked ? `<button class="btn btn-green btn-sm" data-unblock="${u.id}">${icon('check', 13)} Unblock</button>`
        : `<button class="btn btn-red btn-sm" data-block="${u.id}">${icon('ban', 13)} Block</button>`}` : ''}
      ${can('spins') ? `<button class="btn btn-ghost btn-sm" data-uspins="${u.id}" title="Player spins">${icon('history', 13)}</button>` : ''}
    </div></td></tr>`).join('');
  main.innerHTML = `
  <div class="page-head"><h1>Players</h1><p>${fmtInt(r.users.length)} accounts · regular players only</p></div>
  <div class="toolbar">
    <input class="inp grow" id="u-q" placeholder="Search by username or email…" value="${esc(q)}" style="max-width:340px">
    <button class="btn btn-acc btn-sm" id="u-search">${icon('search', 14)} Search</button>
    <button class="btn btn-ghost btn-sm" id="u-refresh">${icon('refresh', 14)} Refresh</button>
  </div>
  <div class="card"><div class="table-wrap"><table class="tbl">
    <thead><tr><th>ID</th><th>Player</th><th class="num">Balance</th><th class="num">Spins</th><th class="num">Wagered</th><th class="num">Win − Bet</th><th>Verified</th><th>Status</th><th>Created</th><th></th></tr></thead>
    <tbody>${rows || '<tr><td colspan="10" class="empty">No matching players</td></tr>'}</tbody></table></div></div>`;
  const search = () => go('users', { q: main.querySelector('#u-q').value.trim() });
  main.querySelector('#u-search').addEventListener('click', search);
  main.querySelector('#u-q').addEventListener('keydown', e => { if (e.key === 'Enter') search(); });
  main.querySelector('#u-refresh').addEventListener('click', () => go('users', { q }));
  main.querySelectorAll('[data-uspins]').forEach(b => b.addEventListener('click', () => go('spins', { userId: b.dataset.uspins })));
  if (!act) return;
  const byId = id => r.users.find(x => x.id === Number(id));
  main.querySelectorAll('[data-block]').forEach(b => b.addEventListener('click', () => {
    const u = byId(b.dataset.block);
    confirmDlg('Block account?', `${u.username} will no longer be able to sign in or play.`, 'Block', async () => {
      try { await api(`/api/admin/users/${u.id}/block`, {}); toast(`${u.username} blocked`, 'success'); go('users', { q }); } catch (e) { toast(e.message, 'error'); }
    });
  }));
  main.querySelectorAll('[data-unblock]').forEach(b => b.addEventListener('click', async () => {
    const u = byId(b.dataset.unblock);
    try { await api(`/api/admin/users/${u.id}/unblock`, {}); toast(`${u.username} unblocked`, 'success'); go('users', { q }); } catch (e) { toast(e.message, 'error'); }
  }));
  main.querySelectorAll('[data-ver]').forEach(b => b.addEventListener('click', async () => {
    const u = byId(b.dataset.ver);
    try { await api(`/api/admin/users/${u.id}/verify`, {}); toast(`${u.username} verified`, 'success'); go('users', { q }); } catch (e) { toast(e.message, 'error'); }
  }));
}

/* ================= cash requests ================= */

const CASH_STATUS = { pending: ['warn', 'pending'], approved: ['ok', 'approved'], rejected: ['bad', 'rejected'] };

async function pageCash(main, params, kind) {
  const sec = kind === 'withdraw' ? 'withdrawals' : 'topups';
  const status = ['pending', 'approved', 'rejected', 'all'].includes(params.status) ? params.status : 'pending';
  const q = (params.q || '').toLowerCase();
  const r = await api(`/api/admin/cash/requests?kind=${kind}`, null, 'GET');
  const all = r.requests;
  CASH_COUNTS[kind] = all.filter(x => x.status === 'pending').length;
  renderSidebar();
  const act = can(sec, 2);
  const counts = { pending: 0, approved: 0, rejected: 0 };
  for (const x of all) counts[x.status] = (counts[x.status] || 0) + 1;
  const list = all.filter(x => (status === 'all' || x.status === status)
    && (!q || String(x.username || '').toLowerCase().includes(q) || String(x.address || '').toLowerCase().includes(q) || String(x.id) === q));
  const methodTag = m => `<span class="tag violet">${esc(String(m).replace('crypto:', ''))}</span>`;
  const statusTag = s => { const [c, l] = CASH_STATUS[s] || ['dim', s]; return `<span class="tag ${c}">${l}</span>`; };
  const rows = list.map(x => `<tr>
    <td class="mono">#${x.id}</td>
    <td><b>${esc(x.username || '#' + x.user_id)}</b><div style="font-size:10.5px;color:var(--faint)">balance ${usd(x.balance)}</div></td>
    <td>${methodTag(x.method)}</td>
    <td class="num gold-t"><b>${usd(x.amount)}</b></td>
    ${kind === 'withdraw' ? `<td><div class="addr-cell"><span class="mono addr-txt" title="${esc(x.address)}">${esc(x.address)}</span><button class="btn btn-ghost btn-sm" data-copy="${esc(x.address)}" title="Copy address">${icon('copy', 13)}</button></div></td>` : ''}
    <td class="mono">${fmtDate(x.created_at)}</td>
    <td>${statusTag(x.status)}${x.review_note ? `<div class="review-note" title="${esc(x.review_note)}">${esc(x.review_note)}</div>` : ''}</td>
    <td>${x.reviewed_at ? `<b>${esc(x.reviewer || '—')}</b><div class="mono" style="font-size:10.5px;color:var(--faint)">${fmtDate(x.reviewed_at)}</div>` : '<span style="color:var(--faint)">—</span>'}</td>
    <td><div class="acts">${act && x.status === 'pending' ? `
      <button class="btn btn-green btn-sm" data-ok="${x.id}">${icon('check', 13)} Approve</button>
      <button class="btn btn-red btn-sm" data-no="${x.id}">${icon('x', 13)} Reject</button>` : ''}</div></td></tr>`).join('');
  const chip = (id, label, n) => `<button class="btn ${status === id ? 'btn-acc' : 'btn-ghost'} btn-sm" data-st="${id}">${label}${n != null ? ` · ${n}` : ''}</button>`;
  const tile = (val, label, color) => `<div class="stat" style="--sc:${color}"><b>${val}</b><span>${label}</span></div>`;
  const isWd = kind === 'withdraw';
  main.innerHTML = `
  <div class="page-head"><h1>${isWd ? 'Withdrawal Requests' : 'Top-up Requests'}</h1>
    <p>${isWd ? 'Funds are held when a player submits; rejecting refunds the hold' : 'Balance is credited only after approval'}</p>
    <button class="btn btn-ghost btn-sm" id="cash-refresh" style="margin-left:auto">${icon('refresh', 14)} Refresh</button></div>
  <div class="stat-grid">
    ${tile(fmtInt(counts.pending), 'Pending review', 'var(--gold)')}
    ${tile(fmtInt(counts.approved), 'Approved', 'var(--green)')}
    ${tile(fmtInt(counts.rejected), 'Rejected', 'var(--red)')}
    ${tile(usd(all.filter(x => x.status === 'pending').reduce((s, x) => s + x.amount, 0)), 'Pending amount', 'var(--accent)')}
  </div>
  <div class="toolbar">
    ${chip('pending', 'Pending', counts.pending)}${chip('approved', 'Approved', counts.approved)}${chip('rejected', 'Rejected', counts.rejected)}${chip('all', 'All', all.length)}
    <input class="inp grow" id="cash-q" placeholder="Search player, address or #id…" value="${esc(params.q || '')}" style="max-width:300px;margin-left:auto">
    <button class="btn btn-acc btn-sm" id="cash-search">${icon('search', 14)} Search</button>
  </div>
  <div class="card"><div class="table-wrap"><table class="tbl">
    <thead><tr><th>ID</th><th>Player</th><th>Coin</th><th class="num">Amount</th>${isWd ? '<th>Wallet address</th>' : ''}<th>Submitted</th><th>Status</th><th>Reviewed by</th><th></th></tr></thead>
    <tbody>${rows || `<tr><td colspan="${isWd ? 9 : 8}" class="empty">No ${status === 'all' ? '' : status + ' '}requests${q ? ' match your search' : ''}</td></tr>`}</tbody></table></div></div>`;
  const rerender = p => go(sec, { status, q: params.q || '', ...p });
  main.querySelectorAll('[data-st]').forEach(b => b.addEventListener('click', () => rerender({ status: b.dataset.st })));
  const search = () => rerender({ q: main.querySelector('#cash-q').value.trim() });
  main.querySelector('#cash-search').addEventListener('click', search);
  main.querySelector('#cash-q').addEventListener('keydown', e => { if (e.key === 'Enter') search(); });
  main.querySelector('#cash-refresh').addEventListener('click', () => rerender({}));
  main.querySelectorAll('[data-copy]').forEach(b => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); toast('Address copied', 'success'); }
    catch { toast(b.dataset.copy, 'info', 6000); }
  }));
  if (!act) return;
  const byId = id => all.find(x => x.id === Number(id));
  const review = async (x, action, note) => {
    try {
      await api(`/api/admin/cash/requests/${x.id}/review`, { action, note });
      toast(action === 'approve'
        ? (isWd ? `Withdrawal #${x.id} approved · ${usd(x.amount)} paid` : `Top-up #${x.id} approved · ${usd(x.amount)} credited to ${x.username}`)
        : (isWd ? `Withdrawal #${x.id} rejected · ${usd(x.amount)} refunded` : `Top-up #${x.id} rejected`), 'success');
      rerender({});
    } catch (e) { toast(e.message, 'error'); rerender({}); }
  };
  const PRESETS = isWd ? {
    reject: ['Complete KYC verification to withdraw', 'Invalid or unsupported wallet address', 'Source of funds check required', 'Suspicious account activity', 'Withdrawal limit exceeded'],
    approve: ['Payout sent to the wallet', 'Transaction broadcast to the network', 'Processed manually by staff'],
  } : {
    reject: ['Payment not received', 'Transaction not confirmed on the network', 'Paid amount does not match the request', 'Suspicious payment source', 'Complete KYC verification to top up'],
    approve: ['Payment confirmed on the network', 'Transaction verified', 'Credited manually by staff'],
  };
  const reviewDlg = (x, action) => {
    const ok = action === 'approve';
    const title = ok ? (isWd ? 'Confirm payout?' : 'Approve top-up?') : (isWd ? 'Reject withdrawal?' : 'Reject top-up?');
    const summary = ok
      ? (isWd ? `Mark ${usd(x.amount)} to ${x.address} (${x.method.replace('crypto:', '')}) as paid. The funds are already held from ${x.username}'s balance.`
        : `Credit ${usd(x.amount)} to ${x.username}'s balance via ${x.method.replace('crypto:', '')}.`)
      : (isWd ? `The held ${usd(x.amount)} will be refunded to ${x.username}'s balance.`
        : `The request will be declined. No funds are credited to ${x.username}.`);
    const m = openModal(`<h3>${esc(title)}</h3><p style="color:var(--dim);font-size:12.5px;line-height:1.55">${esc(summary)}</p>
      <label class="rv-label">${ok ? 'Comment presets' : 'Reason presets'} <span>· click to fill, then edit freely</span></label>
      <div class="reason-chips">${PRESETS[action].map(p => `<button type="button" class="btn btn-ghost btn-sm reason-chip" data-reason="${esc(p)}">${esc(p)}</button>`).join('')}</div>
      <label class="rv-label" for="rv-note">${ok ? 'Comment shown to the player' : 'Rejection reason shown to the player'}</label>
      <textarea id="rv-note" class="rv-note" rows="3" maxlength="300" placeholder="${ok ? 'Optional comment…' : 'Write your own reason…'}"></textarea>
      <div class="row-btns"><button class="btn btn-ghost" data-close>Cancel</button><button class="btn ${ok ? 'btn-acc' : 'btn-red'}" id="rv-yes">${ok ? 'Approve' : 'Reject'}</button></div>`);
    const ta = m.querySelector('#rv-note');
    m.querySelectorAll('[data-reason]').forEach(b => b.addEventListener('click', () => {
      ta.value = b.dataset.reason;
      m.querySelectorAll('.reason-chip').forEach(c => c.classList.toggle('on', c === b));
      ta.focus();
    }));
    ta.addEventListener('input', () => m.querySelectorAll('.reason-chip').forEach(c => c.classList.toggle('on', c.dataset.reason === ta.value)));
    m.querySelector('#rv-yes').addEventListener('click', async () => { const note = ta.value.trim(); closeModal(); await review(x, action, note); });
  };
  main.querySelectorAll('[data-ok]').forEach(b => b.addEventListener('click', () => reviewDlg(byId(b.dataset.ok), 'approve')));
  main.querySelectorAll('[data-no]').forEach(b => b.addEventListener('click', () => reviewDlg(byId(b.dataset.no), 'reject')));
}
const pageTopups = (main, params) => pageCash(main, params, 'topup');
const pageWithdrawals = (main, params) => pageCash(main, params, 'withdraw');

/* ================= games & RTP ================= */

async function pageGames(main) {
  const r = await api('/api/admin/games', null, 'GET');
  GAMES_META = r.games;
  const act = can('games', 2);
  const engTag = e => e === 'lines' ? '<span class="tag info">lines</span>' : e === 'cluster' ? '<span class="tag violet">cluster</span>' : e === 'ways' ? '<span class="tag info">ways</span>' : e === 'mines' ? '<span class="tag gold">mines</span>' : e === 'crash' ? '<span class="tag violet">crash</span>' : '<span class="tag gold">tumble</span>';
  const gradeTag = gr => gr === 'exact' ? '<span class="tag ok" title="Exact extracted base reel strips and paytable; separate bonus modes may be excluded">exact base</span>' : gr === 'web' ? '<span class="tag info" title="Public provider paytable, unverified locally">web math</span>' : '<span class="tag warn" title="Estimated/approximate parameters">approx math</span>';
  const payRow = g => {
    const head = g.bandLabels ? g.bandLabels.join(' / ') + ' sym.' : '3 / 4 / 5 sym.';
    const syms = (g.syms || []).map(s => `${esc(s.n)}: ${(s.pay || []).join('/')}`).join(' · ');
    const genericMath = `<div><b>${head}</b> → ${syms} (${g.payBasis === 'line' ? '×line' : '×bet'})</div>
      ${g.scatter && g.scatter.pay && g.scatter.pay.length ? `<div>Scatter ${esc(g.scatter.n)}: ${g.scatter.pay.join('/')} ×bet</div>` : (g.scatter ? `<div>${esc(g.scatter.n)}</div>` : '')}`;
    const minesMath = g.engine === 'mines'
      ? `<div>Board multipliers use the exact without-replacement survival probability for the selected board and mine count; server settles every round.</div>`
      : genericMath;
    const aviatorMath = g.engine === 'crash'
      ? `<div>Independent local FUN MODE crash model. Round outcome, crash point, cashout checks, and payouts are generated/settled on this site's server using virtual site credits. ${g.id === '24-jetx' ? 'The 96.5% fixed-target figure is a local design target before cent rounding, not official or verified SmartSoft RTP; the archived original game backend is absent.' : 'This is not a claim about official or recovered provider odds/RTP.'}</div>`
      : null;
    return `<details style="margin-top:5px"><summary style="cursor:pointer;font-size:11px;color:var(--dim)">math &amp; rules</summary>
      <div style="font-size:11px;line-height:1.55;color:var(--dim);margin-top:4px">
      ${aviatorMath || minesMath}
      <div>${esc(g.fs || '')}</div><div>${esc(g.specials || '')}</div>
      <div style="color:var(--faint)">Volatility: ${esc(g.vol || 'Not recovered')}${g.maxWinX != null ? ' · max ×' + g.maxWinX : ''}${g.hitFreq ? ' · hit ' + g.hitFreq + '%' : ''} · source: ${esc(g.source || 'not specified')}</div>
      </div></details>`;
  };
  const canLab = can('lab');
  const rows = r.games.map(g => {
    const rtpCls = g.simRtp == null || g.rtpPub == null ? '' : Math.abs(g.simRtp - g.rtpPub) <= 3 ? 'pos' : 'neg';
    return `<tr data-g="${g.id}">
    <td><b>${esc(g.name)}</b> ${gradeTag(g.grade)}<div style="font-size:10.5px;color:var(--faint)">${esc(g.provider)} · ${esc(g.summary)}</div>${payRow(g)}</td>
    <td>${engTag(g.engine)}</td>
    <td><button class="switch ${g.enabled ? 'on' : ''}" data-en="${g.id}" ${act ? '' : 'disabled'} title="Enable/disable in catalog"></button></td>
    <td class="num ${rtpCls}">${g.simRtp == null ? '—' : g.simRtp.toFixed(1) + '%'}</td>
    <td class="num">${fmtInt(g.simSpins)}</td>
    <td class="num">${g.rtpPub == null ? '—' : g.rtpPub + '%'}</td>
    <td>${g.enabled ? '<span class="tag ok">enabled</span>' : '<span class="tag bad">hidden</span>'}</td>
    <td>${canLab ? `<button class="btn btn-ghost btn-sm" data-lab="${g.id}" title="Open in RTP Lab">${icon('flask', 13)} Lab</button>` : ''}</td>
  </tr>`;
  }).join('');
  main.innerHTML = `
  <div class="page-head"><h1>Games &amp; RTP</h1><p>All ${r.games.length} catalog games are connected to server math models and the RTP Lab. Public theoretical RTP is shown as a reference (${r.target}% target in Settings).</p></div>
  ${act ? '' : '<div class="banner info">' + icon('eye', 15) + ' View-only mode — changes are disabled for your role.</div>'}
  <div class="card"><div class="table-wrap"><table class="tbl">
    <thead><tr><th>Game</th><th>Engine</th><th>On</th><th class="num">Sample RTP</th><th class="num">Spins</th><th class="num">Pub. Ref</th><th>Status</th><th></th></tr></thead>
    <tbody>${rows}</tbody></table></div></div>
  <div class="card"><div class="card-b" style="font-size:12px;color:var(--dim);line-height:1.6">
    ${icon('info', 14)} <b>How it works:</b> disabled games are hidden from the player catalog. Sample RTP and spin counts reflect USD sessions. Outcomes come directly from the server model; the reference target setting does not alter spin results. Expand any game row for rules and source details.
  </div></div>`;
  main.querySelectorAll('[data-lab]').forEach(b => b.addEventListener('click', () => go('lab', { gameId: b.dataset.lab })));
  if (!act) return;
  const save = async (id, patch) => {
    try { await api('/api/admin/games/' + id, patch); toast('Saved: ' + gameName(id), 'success'); GAMES_META = null; go('games'); }
    catch (e) { toast(e.message, 'error'); }
  };
  main.querySelectorAll('[data-en]').forEach(sw => sw.addEventListener('click', () => {
    const id = sw.dataset.en;
    save(id, { enabled: !sw.classList.contains('on') });
  }));
}

/* ================= lab ================= */

const LAB = { gameId: '01-fortune-tiger', spins: 10000, bet: 1, mode: 'normal', seed: '', result: null, fieldIndex: 0, bombCount: 1, cashoutAfter: 1 };

function syncLabFormOptions(main, state, ids) {
  const cfg = getGameCfg(state.gameId);
  const betSel = main.querySelector(ids.bet);
  const modeSel = main.querySelector(ids.mode);
  if (!cfg.bets.some(b => Math.abs(b - Number(state.bet)) < 1e-8)) state.bet = cfg.defaultBet;
  if (!cfg.modes.some(m => m.id === state.mode)) state.mode = cfg.modes[0].id;
  betSel.innerHTML = cfg.bets.map(b => `<option value="${b}" ${Math.abs(b - state.bet) < 1e-8 ? 'selected' : ''}>${usd(b)}</option>`).join('');
  modeSel.innerHTML = cfg.modes.map(m => `<option value="${esc(m.id)}" ${m.id === state.mode ? 'selected' : ''}>${esc(m.label)}</option>`).join('');
  return cfg;
}

function renderReplayViewer(box, r, expectedWin = null) {
  if (!r || r.unsupported) {
    box.innerHTML = `<div class="banner info" style="margin:0">${icon('info', 14)} ${esc(r?.message || 'Data unavailable')}</div>`;
    return;
  }
  if (r.gameId === '23-aviator' || r.gameId === '24-jetx') {
    const isJetX = r.gameId === '24-jetx';
    const crashGameName = isJetX ? 'JetX' : 'Aviator';
    const targetWin = expectedWin != null ? expectedWin : (r.dbSpin ? r.dbSpin.win : null);
    const verified = targetWin != null ? (r.matched !== null ? r.matched : Math.abs(r.totalWin - targetWin) < 0.011) : null;
    const badge = verified === true
      ? `<span class="tag ok">${icon('check', 14)} Recorded result matches</span>`
      : verified === false
        ? `<span class="tag bad">${icon('x', 14)} Recorded result mismatch</span>`
        : `<span class="tag info">${icon('shield', 14)} Deterministically replayed (${esc(r.replayKind || 'seed')})</span>`;
    const bets = Array.isArray(r.crashBets) ? r.crashBets : Array.isArray(r.jetxBets) ? r.jetxBets : Array.isArray(r.aviatorBets) ? r.aviatorBets : [];
    box.innerHTML = `<div class="card"><div class="card-h">${icon('shield', 15)} ${crashGameName} · local server-model replay</div><div class="card-b">
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:12px">${badge}
        ${r.dbSpin ? `<span class="tag dim">Log #${r.dbSpin.id} · ${esc(r.dbSpin.username)} · nonce ${r.dbSpin.nonce}</span>` : ''}
      </div>
      <div class="stat-cards" style="margin:0 0 12px">
        <div class="stat-card"><b class="gold-t">${Number(r.crashPoint).toFixed(2)}×</b><span>replayed crash point</span></div>
        <div class="stat-card"><b>${usd(r.bet)}</b><span>total wagered</span></div>
        <div class="stat-card"><b>${usd(r.totalWin)}</b><span>server-recorded / replayed return</span></div>
      </div>
      <div class="table-wrap"><table class="tbl"><thead><tr><th>Slot</th><th class="num">Bet</th><th>Settlement</th><th class="num">Cashout</th><th class="num">Return</th></tr></thead>
        <tbody>${bets.map(b => `<tr><td>${esc(b.slot || '—')}</td><td class="num">${usd(b.bet)}</td><td>${esc(b.settleType || b.status || '—')}</td><td class="num">${b.collectedAt == null ? '—' : Number(b.collectedAt).toFixed(2) + '×'}</td><td class="num ${b.win > 0 ? 'pos' : ''}">${usd(b.win)}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">No bet detail for this sample</td></tr>'}</tbody></table></div>
      <div class="hint" style="margin-top:10px">${esc(r.modelAssumptions || r.note || `Independent local ${crashGameName} FUN MODE model; not official or verified provider mathematics.`)}<br>Seed: <span class="mono">${esc(r.seed || '')}</span></div>
    </div></div>`;
    return;
  }
  const rounds = Array.isArray(r.rounds) && r.rounds.length ? r.rounds : [{ index: 1, mode: 'base', win: r.totalWin, grid: r.grid || [], wins: r.hits || [], stepsCount: 1 }];
  let matchBadge = `<span class="tag info" style="font-size:11.5px;padding:6px 11px">${icon('shield', 14)} Deterministically replayed (${esc(r.replayKind || 'seed')})</span>`;
  const targetWin = expectedWin != null ? expectedWin : (r.dbSpin ? r.dbSpin.win : null);
  if (targetWin != null) {
    const ok = r.matched !== null ? r.matched : Math.abs(r.totalWin - targetWin) < 0.011;
    matchBadge = ok
      ? `<span class="tag ok" style="font-size:11.5px;padding:6px 11px">${icon('check', 14)} Matches recorded spin (${usd(targetWin)}) — verified</span>`
      : `<span class="tag bad" style="font-size:11.5px;padding:6px 11px">${icon('x', 14)} Mismatch! Recorded: ${usd(targetWin)}, replayed: ${usd(r.totalWin)}</span>`;
  }

  box.innerHTML = `
    <div style="margin-bottom:12px;display:flex;align-items:center;gap:8px;flex-wrap:wrap">
      ${matchBadge}
      ${r.dbSpin ? `<span class="tag dim">Log #${r.dbSpin.id} · ${esc(r.dbSpin.username)} · nonce ${r.dbSpin.nonce}</span>` : ''}
      ${r.maxWinReached ? `<span class="tag gold">MAX WIN CAP</span>` : ''}
    </div>
    <div class="stat-cards" style="margin:0 0 12px">
      <div class="stat-card"><b class="gold-t">${usd(r.totalWin)}</b><span>total (${r.bet > 0 ? (r.totalWin / r.bet).toFixed(2) : '0.00'}× of cost ${usd(r.bet)})</span></div>
      <div class="stat-card"><b>${usd(r.baseWin)} / ${usd(r.featureWin)}</b><span>base / bonus · ${r.roundsCount} ${r.truncatedRounds ? '(showing first 60)' : 'round(s)'}</span></div>
      <div class="stat-card"><b class="mono" style="font-size:11px;word-break:break-all">${esc((r.seedHash || '').slice(0, 20))}…</b><span>server seed hash</span></div>
    </div>
    ${rounds.length > 1 ? `<div class="round-pills" id="rv-pills"></div>` : ''}
    <div id="rv-stage"></div>
    <div class="hint" style="margin-top:8px">${esc(r.note || '')} · seed: <span class="mono">${esc(r.seed || '')}</span></div>
  `;

  const symName = sym => {
    const s = String(sym ?? '');
    const mapped = r.symbolNames?.[s];
    return mapped || s;
  };
  const renderRound = idx => {
    const rd = rounds[idx] || rounds[0];
    const winCells = new Set();
    for (const h of (rd.wins || [])) {
      for (const c of (h.cells || [])) {
        if (Array.isArray(c) && c.length >= 2) winCells.add(`${c[0]}:${c[1]}`);
      }
    }
    const grid = Array.isArray(rd.grid) ? rd.grid : [];
    const gridHtml = grid.length
      ? `<div class="reel-board">${grid.map((col, ci) => `<div class="reel-col">${(Array.isArray(col) ? col : []).map((cell, ri) => {
          const isWin = winCells.has(`${ci}:${ri}`);
          const lbl = symName(cell);
          return `<div class="reel-cell ${isWin ? 'win' : ''}" title="${esc(cell)} → ${esc(lbl)}">${esc(lbl)}</div>`;
        }).join('')}</div>`).join('')}</div>`
      : '<div class="hint">No grid recorded for this step</div>';
    const hitsHtml = (rd.wins && rd.wins.length)
      ? `<div class="hit-list">${rd.wins.map(h => {
          const desc = h.label
            ? esc(h.label)
            : `${h.line === 0 ? 'Full Screen' : (h.line != null ? 'Line ' + h.line : 'Combination')}${h.symbol != null ? ' · ' + esc(symName(h.symbol)) : ''}${h.count ? ' ×' + h.count : ''}`;
          return `<div class="hit-item"><span>${desc}</span><b class="pos">+${usd(h.pay)}</b></div>`;
        }).join('')}</div>`
      : `<div class="hint">No winning lines in this round (${usd(rd.win)}).</div>`;
    const orbsHtml = rd.orbs && rd.orbs.length
      ? `<div class="hint" style="margin-top:6px">Multipliers/orbs: ${rd.orbs.map(o => `<span class="tag gold">${o.mult || o}×</span>`).join(' ')}</div>`
      : '';
    box.querySelector('#rv-stage').innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;margin-top:4px">
        <b>${rd.mode === 'base' ? 'Base Round' : `Bonus / Free Spin #${rd.fsIndex || rd.index}`}</b>
        <span class="${rd.win > 0 ? 'pos' : ''}" style="font-weight:700">${usd(rd.win)}${rd.stepsCount > 1 ? ` · cascades: ${rd.stepsCount}` : ''}</span>
      </div>
      ${gridHtml}${hitsHtml}${orbsHtml}
    `;
    box.querySelectorAll('.round-pill').forEach((p, pi) => p.classList.toggle('active', pi === idx));
  };

  if (rounds.length > 1) {
    const pillsEl = box.querySelector('#rv-pills');
    pillsEl.innerHTML = rounds.map((rd, i) => `
      <button type="button" class="round-pill ${i === 0 ? 'active' : ''} ${rd.win > 0 ? 'has-win' : ''}" data-r="${i}">
        ${rd.mode === 'base' ? 'Base' : `FS ${rd.fsIndex || i}`}
        ${rd.win > 0 ? `<b>+${fmt(rd.win)}</b>` : ''}
      </button>
    `).join('');
    pillsEl.querySelectorAll('.round-pill').forEach(btn => btn.addEventListener('click', () => renderRound(Number(btn.dataset.r))));
  }
  renderRound(0);
}

async function pageLab(main, params = {}) {
  const games = await gamesMeta();
  if (!games.length) { main.innerHTML = '<div class="card"><div class="empty">Game list unavailable</div></div>'; return; }
  await labConfigLoad();
  if (params.gameId && games.some(g => g.id === params.gameId)) {
    LAB.gameId = params.gameId;
    LAB.result = null;
  }
  if (!games.find(g => g.id === LAB.gameId)) LAB.gameId = games[0].id;
  const act = can('lab', 2);
  const gameOpts = games.map(g => `<option value="${g.id}" ${LAB.gameId === g.id ? 'selected' : ''}>${esc(g.name)} · ${g.engine}${g.enabled ? '' : ' (off)'}</option>`).join('');
  main.innerHTML = `
  <div class="page-head"><h1>RTP Lab</h1><p>Direct server-math execution for any of the ${games.length} games over X spins with deterministic seeds and spin-by-spin replay.</p></div>
  <div class="card"><div class="card-h">${icon('flask', 15)} Game Simulation</div><div class="card-b">
    <div class="lab-controls">
      <div>
        <div class="fld"><label>Game</label><select class="inp" id="lab-game" ${act ? '' : 'disabled'}>${gameOpts}</select></div>
        <div class="set-grid">
          <div class="fld"><label>Base Bet</label><select class="inp" id="lab-bet" ${act ? '' : 'disabled'}></select></div>
          <div class="fld" id="lab-mode-wrap"><label>Mode / Feature Buy</label><select class="inp" id="lab-mode" ${act ? '' : 'disabled'}></select></div>
        </div>
        <div id="lab-mines-controls" hidden>
          <div class="set-grid">
            <div class="fld"><label>Board size</label><select class="inp" id="lab-mines-field" ${act ? '' : 'disabled'}></select></div>
            <div class="fld"><label>Mine count</label><select class="inp" id="lab-mines-bombs" ${act ? '' : 'disabled'}></select></div>
            <div class="fld"><label>Cashout target</label><select class="inp" id="lab-mines-cashout" ${act ? '' : 'disabled'}></select></div>
          </div>
          <div class="hint" style="margin:-6px 0 12px">Simulation policy: pick fixed cells in row-major order, then cash out after the selected number of safe picks. Any mine ends the round. This policy is replayable from the saved seed.</div>
        </div>
        <div class="hint" id="lab-cost-hint" style="margin:-6px 0 12px"></div>
        <div class="fld"><label>Seed (blank = random)</label>
          <div style="display:flex;gap:8px"><input class="inp mono" id="lab-seed" value="${esc(LAB.seed)}" placeholder="random" ${act ? '' : 'disabled'}><button class="btn btn-ghost" id="lab-rand" style="flex:none" ${act ? '' : 'disabled'}>${icon('refresh', 14)}</button></div>
        </div>
      </div>
      <div>
        <div class="fld">
          <label>Spin Count (X): <b class="gold-t" id="lab-spins-lbl">${fmtInt(LAB.spins)}</b></label>
          <div style="display:flex;gap:10px;align-items:center">
            <input type="range" id="lab-spins" min="100" max="100000" step="100" value="${Math.min(100000, Math.max(100, LAB.spins))}" ${act ? '' : 'disabled'}>
            <input type="number" class="inp mono" id="lab-spins-num" min="100" max="100000" step="100" value="${LAB.spins}" style="width:110px;flex:none" ${act ? '' : 'disabled'}>
          </div>
          <div class="preset-row" id="lab-presets">
            ${[1000, 5000, 10000, 25000, 50000, 100000].map(n => `<button type="button" class="preset-btn ${LAB.spins === n ? 'active' : ''}" data-preset="${n}" ${act ? '' : 'disabled'}>${fmtInt(n)}</button>`).join('')}
          </div>
          <div class="hint" id="lab-spins-hint">Up to 100,000 spins for regular/ante modes; up to 25,000 for feature buys.</div>
        </div>
        <button class="btn btn-gold btn-block" id="lab-run" style="margin-top:12px" ${act ? '' : 'disabled'}>${icon('flask', 16)} Run Simulation</button>
        <div id="lab-status" style="margin-top:10px;font-size:12px;color:var(--dim)"></div>
      </div>
    </div>
  </div></div>
  <div id="lab-result"></div>
  <div class="card"><div class="card-h">${icon('shield', 15)} Spin Replay &amp; Seed Verification <span class="sub">spin log, lab seed, or #id</span></div><div class="card-b">
    <div class="set-grid">
      <div class="fld"><label>Game</label><select class="inp" id="vf-game">${gameOpts}</select></div>
      <div class="fld"><label>Base Bet</label><select class="inp" id="vf-bet"></select></div>
      <div class="fld"><label>Mode</label><select class="inp" id="vf-mode"></select></div>
    </div>
    <div class="fld"><label>Seed (server:client:nonce, lab:seed:index:mode[:Mines settings], or #spinId)</label><input class="inp mono" id="vf-seed" value="${esc(params.seed || '')}" placeholder="server:client:nonce or lab:seed:42:normal[:m0:1:1] or #125"></div>
    <button class="btn btn-acc" id="vf-run">${icon('shield', 15)} Replay Spin</button>
    <div id="vf-result" style="margin-top:14px"></div>
  </div></div>
  <div class="card"><div class="card-h">${icon('history', 15)} Simulation Run History <span class="sub">saved in database</span></div><div id="lab-runs-wrap"></div></div>`;

  const vfState = { gameId: LAB.gameId, bet: LAB.bet, mode: LAB.mode };
  const updateMinesControls = () => {
    const isMines = LAB.gameId === '22-mines';
    const wrap = main.querySelector('#lab-mines-controls');
    const modeWrap = main.querySelector('#lab-mode-wrap');
    wrap.hidden = !isMines;
    modeWrap.hidden = isMines;
    if (!isMines) return;
    const cfg = getGameCfg(LAB.gameId);
    const boardSizes = cfg.boardSizes || [3, 4, 5, 6];
    const bombLimits = cfg.bombLimits || [8, 15, 24, 35];
    const fieldSel = main.querySelector('#lab-mines-field');
    LAB.fieldIndex = Math.max(0, Math.min(boardSizes.length - 1, Number(LAB.fieldIndex) || 0));
    fieldSel.innerHTML = boardSizes.map((n, i) => `<option value="${i}" ${i === LAB.fieldIndex ? 'selected' : ''}>${n}×${n}</option>`).join('');
    const fieldIndex = Number(fieldSel.value);
    const maxBombs = bombLimits[fieldIndex] || 1;
    LAB.bombCount = Math.max(1, Math.min(maxBombs, Math.floor(Number(LAB.bombCount) || 1)));
    const bombSel = main.querySelector('#lab-mines-bombs');
    bombSel.innerHTML = Array.from({ length: maxBombs }, (_, i) => i + 1)
      .map(count => `<option value="${count}" ${count === LAB.bombCount ? 'selected' : ''}>${count}</option>`).join('');
    const maxSafe = boardSizes[fieldIndex] * boardSizes[fieldIndex] - LAB.bombCount;
    LAB.cashoutAfter = Math.max(1, Math.min(maxSafe, Math.floor(Number(LAB.cashoutAfter) || 1)));
    const cashSel = main.querySelector('#lab-mines-cashout');
    cashSel.innerHTML = Array.from({ length: maxSafe }, (_, i) => i + 1)
      .map(count => `<option value="${count}" ${count === LAB.cashoutAfter ? 'selected' : ''}>${count === maxSafe ? `Full clear (${count} safe picks)` : `${count} safe pick${count === 1 ? '' : 's'}`}</option>`).join('');
  };
  const updateLabControls = () => {
    const cfg = syncLabFormOptions(main, LAB, { bet: '#lab-bet', mode: '#lab-mode' });
    updateMinesControls();
    const modeObj = cfg.modes.find(m => m.id === LAB.mode) || cfg.modes[0];
    const maxSp = modeObj?.buy ? 25000 : 100000;
    const cost = Math.round((Number(LAB.bet) * (modeObj?.mult || 1)) * 100) / 100;
    main.querySelector('#lab-cost-hint').innerHTML = modeObj?.mult && modeObj.mult !== 1
      ? `Cost per spin in this mode: <b class="gold-t">${usd(cost)}</b> (×${modeObj.mult} of base bet)`
      : `Cost per spin: <b>${usd(cost)}</b>`;
    const slider = main.querySelector('#lab-spins');
    const numInp = main.querySelector('#lab-spins-num');
    slider.max = String(maxSp);
    numInp.max = String(maxSp);
    if (LAB.spins > maxSp) LAB.spins = maxSp;
    slider.value = String(LAB.spins);
    numInp.value = String(LAB.spins);
    main.querySelector('#lab-spins-lbl').textContent = fmtInt(LAB.spins);
    main.querySelectorAll('#lab-presets .preset-btn').forEach(b => {
      const n = Number(b.dataset.preset);
      b.disabled = !act || n > maxSp;
      b.classList.toggle('active', LAB.spins === n);
    });
  };
  const updateVfControls = () => {
    syncLabFormOptions(main, vfState, { bet: '#vf-bet', mode: '#vf-mode' });
  };
  const setSpins = val => {
    const maxSp = Number(main.querySelector('#lab-spins').max) || 100000;
    LAB.spins = Math.max(100, Math.min(maxSp, Math.floor(Number(val) || 10000)));
    main.querySelector('#lab-spins').value = String(LAB.spins);
    main.querySelector('#lab-spins-num').value = String(LAB.spins);
    main.querySelector('#lab-spins-lbl').textContent = fmtInt(LAB.spins);
    main.querySelectorAll('#lab-presets .preset-btn').forEach(b => b.classList.toggle('active', Number(b.dataset.preset) === LAB.spins));
  };

  updateLabControls();
  updateVfControls();

  const renderRunsTable = () => {
    const wrap = main.querySelector('#lab-runs-wrap');
    if (!LAB_RUNS.length) {
      wrap.innerHTML = '<div class="empty">No saved runs yet — launch a simulation above.</div>';
      return;
    }
    const rows = LAB_RUNS.map((run, idx) => `<tr>
      <td class="mono">${fmtDate(run.createdAt)}</td>
      <td><b>${esc(gameName(run.gameId))}</b><div style="font-size:10.5px;color:var(--faint)">${esc(run.mode)} · bet ${usd(run.bet)} (${usd(run.costPerSpin)})</div></td>
      <td class="num">${fmtInt(run.spins)}</td>
      <td class="num gold-t"><b>${run.totalRtp.toFixed(2)}%</b></td>
      <td class="num">${run.hitPct.toFixed(1)}% / ${run.fsPct.toFixed(2)}% ${run.gameId === '23-aviator' || run.gameId === '24-jetx' ? 'auto' : run.gameId === '22-mines' ? 'gift' : 'FS'}</td>
      <td class="num">${run.maxWinX.toFixed(1)}×</td>
      <td class="mono">${esc(run.seed)}</td>
      <td><div class="acts">
        <button class="btn btn-ghost btn-sm" data-run-load="${idx}">Open</button>
        ${run.notableSpins?.[0] ? `<button class="btn btn-ghost btn-sm" data-run-top="${idx}" title="Replay max win spin">${icon('shield', 13)}</button>` : ''}
      </div></td>
    </tr>`).join('');
    wrap.innerHTML = `<div class="table-wrap"><table class="tbl">
      <thead><tr><th>Time</th><th>Game / Mode</th><th class="num">Spins</th><th class="num">RTP</th><th class="num">Hit / Feature</th><th class="num">Max</th><th>Seed</th><th></th></tr></thead>
      <tbody>${rows}</tbody></table></div>`;
    wrap.querySelectorAll('[data-run-load]').forEach(b => b.addEventListener('click', () => {
      const run = LAB_RUNS[Number(b.dataset.runLoad)];
      const g = games.find(x => x.id === run.gameId);
      LAB.gameId = run.gameId;
      LAB.bet = run.bet;
      LAB.mode = run.mode || 'normal';
      LAB.spins = run.spins;
      LAB.seed = run.seed;
      LAB.fieldIndex = Number(run.options?.fieldIndex ?? 0);
      LAB.bombCount = Number(run.options?.bombCount ?? 1);
      LAB.cashoutAfter = Number(run.options?.cashoutAfter ?? 1);
      main.querySelector('#lab-game').value = LAB.gameId;
      main.querySelector('#lab-seed').value = LAB.seed;
      updateLabControls();
      const loaded = {
        ...run,
        engine21: true,
        gameName: g?.name || run.gameId,
        engine: g?.engine || '',
        grade: g?.grade || 'approx',
        rtpPub: g?.rtpPub ?? null,
        maxWinStakeX: run.bet > 0 ? Math.round((run.maxWinX * run.costPerSpin / run.bet) * 100) / 100 : run.maxWinX,
        measured: { spins: g?.simSpins || 0, rtp: g?.simRtp ?? null },
        modeLabel: run.gameId === '22-mines'
          ? `${(getGameCfg(run.gameId).boardSizes || [3,4,5,6])[run.options?.fieldIndex ?? 0]}×${(getGameCfg(run.gameId).boardSizes || [3,4,5,6])[run.options?.fieldIndex ?? 0]}, ${run.options?.bombCount ?? 1} mines, cash out after ${run.options?.cashoutAfter ?? 1} safe picks`
          : getGameCfg(run.gameId).modes.find(m => m.id === run.mode)?.label || run.mode,
        modelAssumptions: run.gameId === '23-aviator' || run.gameId === '24-jetx' || run.gameId === '22-mines' ? g?.specials || null : null,
        featureRateLabel: run.gameId === '23-aviator' || run.gameId === '24-jetx' ? 'Auto-cashout target hit rate' : run.gameId === '22-mines' ? 'Gift hit rate' : 'Bonus rate',
        featureRateEstimated: run.gameId === '23-aviator' || run.gameId === '24-jetx' || run.gameId === '22-mines',
      };
      LAB.result = loaded;
      drawLabResult(main.querySelector('#lab-result'), loaded, main);
      main.querySelector('#lab-result').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }));
    wrap.querySelectorAll('[data-run-top]').forEach(b => b.addEventListener('click', () => {
      const run = LAB_RUNS[Number(b.dataset.runTop)];
      const top = run.notableSpins?.[0];
      if (!top) return;
      openVerifyModal({ game_id: run.gameId, seed: top.seed, bet: run.bet, mode: run.mode, win: top.win, nonce: top.index });
    }));
  };
  renderRunsTable();

  main.querySelector('#lab-game').addEventListener('change', e => {
    LAB.gameId = e.target.value;
    updateLabControls();
    vfState.gameId = LAB.gameId;
    vfState.bet = LAB.bet;
    vfState.mode = LAB.mode;
    main.querySelector('#vf-game').value = vfState.gameId;
    updateVfControls();
  });
  main.querySelector('#lab-bet').addEventListener('change', e => { LAB.bet = Number(e.target.value); updateLabControls(); });
  main.querySelector('#lab-mode').addEventListener('change', e => { LAB.mode = e.target.value; updateLabControls(); });
  main.querySelector('#lab-mines-field').addEventListener('change', e => { LAB.fieldIndex = Number(e.target.value); LAB.bombCount = 1; LAB.cashoutAfter = 1; updateMinesControls(); });
  main.querySelector('#lab-mines-bombs').addEventListener('change', e => { LAB.bombCount = Number(e.target.value); updateMinesControls(); });
  main.querySelector('#lab-mines-cashout').addEventListener('change', e => { LAB.cashoutAfter = Number(e.target.value); });
  main.querySelector('#lab-seed').addEventListener('input', e => LAB.seed = e.target.value);
  main.querySelector('#lab-rand').addEventListener('click', () => { LAB.seed = Math.random().toString(36).slice(2, 10); main.querySelector('#lab-seed').value = LAB.seed; });
  main.querySelector('#lab-spins').addEventListener('input', e => setSpins(e.target.value));
  main.querySelector('#lab-spins-num').addEventListener('change', e => setSpins(e.target.value));
  main.querySelectorAll('#lab-presets .preset-btn').forEach(b => b.addEventListener('click', () => setSpins(b.dataset.preset)));

  main.querySelector('#lab-run').addEventListener('click', async () => {
    const btn = main.querySelector('#lab-run'); const status = main.querySelector('#lab-status');
    btn.disabled = true; status.innerHTML = '<div class="spinner" style="margin:0"></div>';
    main.querySelector('#lab-result').innerHTML = '';
    try {
      const simBody = { gameId: LAB.gameId, spins: LAB.spins, bet: LAB.bet, mode: LAB.mode, seed: LAB.seed };
      if (LAB.gameId === '22-mines') {
        simBody.fieldIndex = LAB.fieldIndex;
        simBody.bombCount = LAB.bombCount;
        simBody.cashoutAfter = LAB.cashoutAfter;
      }
      const r = await api('/api/admin/lab/simulate', simBody);
      LAB.result = r; LAB.seed = r.seed;
      main.querySelector('#lab-seed').value = r.seed;
      status.innerHTML = `${icon('check', 14)} ${fmtInt(r.spins)} spins (${esc(r.modeLabel || r.mode)}) in <b>${r.ms} ms</b> · seed <span class="mono">${esc(r.seed)}</span>`;
      drawLabResult(main.querySelector('#lab-result'), r, main);
      await labConfigLoad();
      renderRunsTable();
    } catch (e) { status.textContent = e.message; toast(e.message, 'error'); }
    btn.disabled = false;
  });
  if (LAB.result) drawLabResult(main.querySelector('#lab-result'), LAB.result, main);

  main.querySelector('#vf-game').addEventListener('change', e => { vfState.gameId = e.target.value; updateVfControls(); });
  main.querySelector('#vf-bet').addEventListener('change', e => { vfState.bet = Number(e.target.value); });
  main.querySelector('#vf-mode').addEventListener('change', e => { vfState.mode = e.target.value; });

  const runVerify = async () => {
    const box = main.querySelector('#vf-result');
    const rawSeed = main.querySelector('#vf-seed').value.trim();
    if (!rawSeed) { toast('Enter a seed or #spinId', 'error'); return; }
    box.innerHTML = '<div class="spinner" style="margin:8px 0"></div>';
    try {
      const idMatch = rawSeed.match(/^#(\d+)$/);
      const payload = idMatch
        ? { spinId: Number(idMatch[1]) }
        : {
            gameId: main.querySelector('#vf-game').value,
            seed: rawSeed,
            bet: Number(main.querySelector('#vf-bet').value),
            mode: main.querySelector('#vf-mode').value,
          };
      const r = await api('/api/admin/lab/verify', payload);
      renderReplayViewer(box, r);
    } catch (e) { box.innerHTML = `<div class="banner warn" style="margin:0">${icon('x', 14)} ${esc(e.message)}</div>`; }
  };
  main.querySelector('#vf-run').addEventListener('click', runVerify);
  main.querySelector('#vf-seed').addEventListener('keydown', e => { if (e.key === 'Enter') runVerify(); });
  if (params.seed) runVerify();
}

function drawLabResult(box, r, main) {
  if (r.engine21) {
    const featureRateLabel = r.featureRateLabel || 'bonus rate';
    const featureBadgeLabel = r.gameId === '23-aviator' || r.gameId === '24-jetx' ? 'Auto' : r.gameId === '22-mines' ? 'Gift' : 'FS';
    const rtpReference = r.rtpPub == null
      ? (r.gameId === '22-mines' ? 'No official RTP reference is provided by the supplied Mines rules.' : r.gameId === '24-jetx' ? '96.5% is the local model target, not a public or SmartSoft-confirmed RTP.' : 'No public RTP reference is available for this model.')
      : `Public theoretical reference: <b class="gold-t">${r.rtpPub}%</b>.`;
    const entries = Object.entries(r.buckets || {});
    const total = entries.reduce((s, [, n]) => s + Number(n || 0), 0) || 1;
    const distribution = entries.map(([name, n]) => `<div style="display:grid;grid-template-columns:90px 1fr 72px;gap:10px;align-items:center;margin:8px 0;font-size:12px"><span>${esc(name)}</span><div style="height:10px;background:#0c1524;border-radius:8px;overflow:hidden"><i style="display:block;height:100%;width:${Math.max(0, Math.min(100, Number(n || 0) / total * 100))}%;background:var(--blue);border-radius:8px"></i></div><b style="text-align:right">${(Number(n || 0) / total * 100).toFixed(2)}%</b></div>`).join('');
    const notableHtml = Array.isArray(r.notableSpins) && r.notableSpins.length
      ? `<div class="card" style="margin-top:14px"><div class="card-h">${icon('sparkles', 14)} Notable Sample Spins <span class="sub">click to verify by seed</span></div>
          <div class="table-wrap"><table class="tbl"><thead><tr><th>Spin #</th><th>Tag</th><th class="num">Win</th><th class="num">Multiplier</th><th>${featureBadgeLabel}</th><th>Seed</th><th></th></tr></thead>
          <tbody>${r.notableSpins.map((ns, idx) => `<tr>
            <td class="mono">#${fmtInt(ns.index)}</td>
            <td><span class="tag ${ns.win > 0 ? 'gold' : 'dim'}">${esc(ns.tag || 'Spin')}</span></td>
            <td class="num ${ns.win > 0 ? 'pos' : ''}"><b>${usd(ns.win)}</b></td>
            <td class="num">${Number(ns.x || 0).toFixed(2)}×</td>
            <td>${ns.fs ? `<span class="tag gold">${featureBadgeLabel}</span>` : '—'}</td>
            <td class="mono" style="max-width:220px;overflow:hidden;text-overflow:ellipsis" title="${esc(ns.seed)}">${esc(ns.seed)}</td>
            <td><div class="acts">
              <button type="button" class="btn btn-ghost btn-sm" data-ns-ver="${idx}">${icon('shield', 13)} Verify</button>
              <button type="button" class="btn btn-ghost btn-sm" data-ns-fill="${idx}" title="Fill into verification form">↓</button>
            </div></td>
          </tr>`).join('')}</tbody></table></div></div>`
      : '';
    box.innerHTML = `<div class="card"><div class="card-h">${icon('chart', 15)} Simulation Result <span class="sub">${esc(r.gameName)} · ${esc(r.modeLabel || r.mode || '')} · bet ${usd(r.bet)} (${usd(r.costPerSpin || r.bet)}/spin)</span></div><div class="card-b">
      <div class="rtp-dial">
        <div class="rtp-big gold-t">${r.totalRtp.toFixed(2)}<small>%</small></div>
        <div><div style="font-size:14px;font-weight:700">Sample RTP (total payout / total spin cost)</div>
        <div style="color:var(--dim);font-size:12px">95% confidence interval: <b>${r.ci95?.[0] ?? '—'}%–${r.ci95?.[1] ?? '—'}%</b>. ${rtpReference} Runtime: <b>${r.ms} ms</b>.</div></div>
      </div>
      <div class="stat-cards">
        <div class="stat-card"><b>${r.hitPct.toFixed(2)}%</b><span>hit frequency</span></div>
        <div class="stat-card"><b>${r.fsPct.toFixed(2)}%</b><span>${featureRateLabel}${r.fsPct > 0 ? ` (≈ 1 in ${Math.max(1, Math.round(100 / r.fsPct))})` : ''}</span></div>
        <div class="stat-card"><b>${fmtInt(r.spins)}</b><span>simulated spins</span></div>
        <div class="stat-card"><b>${r.maxWinX.toFixed(2)}×</b><span>max win vs cost${r.maxWinStakeX && Math.abs(r.maxWinStakeX - r.maxWinX) > 0.01 ? ` (${r.maxWinStakeX.toFixed(1)}× vs base)` : ''}</span></div>
        <div class="stat-card"><b>${r.measured?.rtp == null ? '—' : r.measured.rtp + '%'}</b><span>live spins RTP (${fmtInt(r.measured?.spins || 0)})</span></div>
      </div>
      <div class="card" style="margin-top:14px"><div class="card-h">Payout Distribution per Spin <span class="sub">relative to spin cost</span></div><div class="card-b">${distribution}</div></div>
      ${notableHtml}
      <div style="font-size:12px;color:var(--dim);line-height:1.6;margin-top:10px">Model grade: <b>${r.grade === 'exact' ? 'extracted local data' : r.grade === 'web' ? 'public payouts' : 'approximate model'}</b>. ${r.modelAssumptions ? esc(r.modelAssumptions) : (r.featureRateEstimated ? 'Bonus trigger rate is estimated from base strips and public RTP.' : '')}</div>
      </div></div>`;
    box.querySelectorAll('[data-ns-ver]').forEach(btn => btn.addEventListener('click', () => {
      const ns = r.notableSpins[Number(btn.dataset.nsVer)];
      openVerifyModal({ game_id: r.gameId, seed: ns.seed, bet: r.bet, mode: r.mode, win: ns.win, nonce: ns.index });
    }));
    box.querySelectorAll('[data-ns-fill]').forEach(btn => btn.addEventListener('click', () => {
      const ns = r.notableSpins[Number(btn.dataset.nsFill)];
      if (!main) return;
      main.querySelector('#vf-game').value = r.gameId;
      main.querySelector('#vf-game').dispatchEvent(new Event('change'));
      main.querySelector('#vf-bet').value = String(r.bet);
      main.querySelector('#vf-mode').value = r.mode || 'normal';
      main.querySelector('#vf-seed').value = ns.seed;
      main.querySelector('#vf-run').click();
      main.querySelector('#vf-result').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }));
    return;
  }
}

/* ================= spins ================= */

async function pageSpins(main, params) {
  const games = await gamesMeta();
  const gid = params.gameId || '';
  const uid = params.userId || '';
  const seed = params.seed || '';
  const limit = params.limit || 60;
  const qs = new URLSearchParams({ limit });
  if (gid) qs.set('gameId', gid);
  if (uid) qs.set('userId', uid);
  if (seed) qs.set('seed', seed);
  const r = await api('/api/admin/spins?' + qs, null, 'GET');
  const rows = r.spins.map(s => {
    const net = s.win - s.bet;
    const modeTag = s.game_id === '23-aviator' || s.game_id === '24-jetx'
      ? '<span class="tag violet">local FUN MODE</span>'
      : s.replayMeta?.buyBonus
        ? `<span class="tag violet">${esc(s.replayMeta.buyBonus)}</span>`
      : s.replayMeta?.options?.forceFs
        ? '<span class="tag violet">buy FS</span>'
        : s.replayMeta?.options?.ante
          ? '<span class="tag info">ante</span>'
          : s.replayMeta?.options?.enhanced
            ? '<span class="tag info">super ante</span>'
            : '';
    return `<tr>
    <td class="mono">#${s.id}</td>
    <td class="mono">${fmtDate(s.created_at)}</td>
    <td>${esc(s.username || '#' + s.user_id)}</td>
    <td>${esc(gameName(s.game_id))} ${modeTag}</td>
    <td class="num">${usd(s.bet)}</td>
    <td class="num ${s.win > 0 ? 'pos' : ''}">${usd(s.win)}</td>
    <td class="num ${net >= 0 ? 'pos' : 'neg'}">${signedUsd(net)}</td>
    <td>${s.fs ? `<span class="tag gold">${s.game_id === '22-mines' ? 'Gift' : 'FS'}</span>` : '—'}</td>
    <td><span class="tag ${s.model_grade==='exact'||s.model_grade==='native'?'ok':'warn'}">${s.model_grade==='exact'?'extracted':s.model_grade==='native'?'native reels':s.model_grade==='web'?'public':'approx'}</span></td>
    <td class="mono" title="${esc(s.seed)}">${esc((s.seed || '').slice(0, 18))}${(s.seed || '').length > 18 ? '…' : ''} ${s.seedRecorded ? '<span class="tag ok" style="padding:1px 5px;font-size:9.5px">saved</span>' : ''}</td>
    <td><button class="btn btn-ghost btn-sm" data-verify="${s.id}" title="Replay &amp; verify">${icon('shield', 13)} Verify</button></td>
  </tr>`;
  }).join('');
  main.innerHTML = `
  <div class="page-head"><h1>Spins</h1><p>Log of all spins with recorded seeds and exact replay verification</p></div>
  <div class="toolbar">
    <select class="inp" id="sp-game" style="max-width:230px"><option value="">All games</option>${games.map(g => `<option value="${g.id}" ${gid === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select>
    <input class="inp" id="sp-uid" type="number" placeholder="Player ID" value="${esc(uid)}" style="width:110px">
    <input class="inp mono grow" id="sp-seed" placeholder="Search by seed…" value="${esc(seed)}" style="max-width:280px">
    <select class="inp" id="sp-limit">${[30, 60, 100, 200].map(n => `<option value="${n}" ${Number(limit) === n ? 'selected' : ''}>${n} rows</option>`).join('')}</select>
    <button class="btn btn-acc btn-sm" id="sp-apply">${icon('search', 14)} Apply</button>
  </div>
  <div class="card"><div class="table-wrap"><table class="tbl">
    <thead><tr><th>ID</th><th>Time</th><th>Player</th><th>Game</th><th class="num">Bet, USD</th><th class="num">Win, USD</th><th class="num">Net</th><th>Bonus</th><th>Model</th><th>Seed</th><th></th></tr></thead>
    <tbody>${rows || '<tr><td colspan="11" class="empty">No spins found</td></tr>'}</tbody></table></div></div>`;
  const apply = () => go('spins', {
    gameId: main.querySelector('#sp-game').value,
    userId: main.querySelector('#sp-uid').value.trim(),
    seed: main.querySelector('#sp-seed').value.trim(),
    limit: main.querySelector('#sp-limit').value,
  });
  main.querySelector('#sp-apply').addEventListener('click', apply);
  main.querySelector('#sp-uid').addEventListener('keydown', e => { if (e.key === 'Enter') apply(); });
  main.querySelector('#sp-seed').addEventListener('keydown', e => { if (e.key === 'Enter') apply(); });
  main.querySelectorAll('[data-verify]').forEach(btn => btn.addEventListener('click', () => {
    const s = r.spins.find(x => x.id === Number(btn.dataset.verify));
    if (s) openVerifyModal({ ...s, spinId: s.id });
  }));
}

function openVerifyModal(s) {
  const titleId = s.spinId ? `#${s.spinId}` : (s.nonce != null ? `#${s.nonce}` : '');
  const m = openModal(`<h3>Spin Replay ${titleId} · ${esc(gameName(s.game_id))}</h3>
    <div class="set-grid" style="margin-bottom:10px">
      ${s.username ? `<div class="fld" style="margin:0"><label>Player</label><div style="font-size:12.5px">${esc(s.username)}</div></div>` : ''}
      ${s.bet != null ? `<div class="fld" style="margin:0"><label>Bet</label><div style="font-size:12.5px">${usd(s.bet)}${s.mode && s.mode !== 'normal' ? ` (${esc(s.mode)})` : ''}</div></div>` : ''}
      ${s.win != null ? `<div class="fld" style="margin:0"><label>Expected Win</label><div class="gold-t" style="font-size:14px;font-weight:800">${usd(s.win)}</div></div>` : ''}
    </div>
    ${s.seed ? `<div class="fld"><label>Seed</label><input class="inp mono" readonly value="${esc(s.seed)}"></div>` : ''}
    <div id="svm-res"><div class="spinner" style="margin:10px 0"></div></div>
    <div class="row-btns"><button class="btn btn-ghost" data-close>Close</button></div>`, { wide: true });
  const payload = s.spinId ? { spinId: s.spinId } : { gameId: s.game_id, seed: s.seed, bet: s.bet, mode: s.mode || '' };
  api('/api/admin/lab/verify', payload).then(r => {
    renderReplayViewer(m.querySelector('#svm-res'), r, s.win ?? null);
  }).catch(e => {
    m.querySelector('#svm-res').innerHTML = `<div class="banner warn" style="margin:0">${icon('x', 14)} ${esc(e.message)}</div>`;
  });
}

/* ================= settings ================= */

async function pageSettings(main) {
  const r = await api('/api/admin/settings', null, 'GET');
  const s = r.settings;
  const act = can('settings', 2);
  const dis = act ? '' : 'disabled';
  const welcomeVal = Number.isFinite(Number(s.welcomeBonus)) && Number(s.welcomeBonus) >= 0 ? Number(s.welcomeBonus) : 0;
  main.innerHTML = `
  <div class="page-head"><h1>Simulator Settings</h1><p>Registration, welcome bonus, support contact, and local mode reference parameters</p></div>
  ${s.maintenance ? '<div class="banner warn">' + icon('zap', 15) + ' Maintenance mode enabled — players cannot run simulations.</div>' : ''}
  ${!act ? '<div class="banner info">' + icon('eye', 15) + ' View-only mode — saving is disabled for your role.</div>' : ''}
  <div class="grid-2">
    <div class="card"><div class="card-h">${icon('settings', 15)} Platform Mode &amp; Registration</div><div class="card-b">
      <div class="tgl-row"><div class="tl"><b>Registration Open</b><span>Allow new players to create accounts</span></div><button class="switch ${s.registrationOpen ? 'on' : ''}" id="st-reg" ${dis}></button></div>
      <div class="tgl-row"><div class="tl"><b>Maintenance Mode</b><span>Blocks gameplay and spins</span></div><button class="switch ${s.maintenance ? 'on' : ''}" id="st-maint" ${dis}></button></div>
      <div class="fld" style="margin-top:14px"><label for="st-welcome">Registration Welcome Bonus, USD</label><input class="inp" id="st-welcome" type="number" min="0" max="1000000000" step="0.01" value="${welcomeVal}" ${dis}><div class="hint">Credited to a player's USD balance upon registration (e.g. 100 or 1000). Set to 0 to register accounts with $0.00.</div></div>
    </div></div>
    <div class="card"><div class="card-h">${icon('chart', 15)} Reference Target</div><div class="card-b">
      <div class="fld"><label>Public RTP Benchmark, %</label><input class="inp" id="st-rtp" type="number" min="1" max="150" step="0.5" value="${s.rtp.defaultTarget}" ${dis}><div class="hint">Some providers release multiple math RTP variants. This field is used strictly as a comparison benchmark and does not alter reel tables or frequencies.</div></div>
    </div></div>
    <div class="card"><div class="card-h">${icon('mail', 15)} Player Support</div><div class="card-b">
      <div class="fld"><label for="st-support">Support Telegram Link</label><input class="inp" id="st-support" type="text" maxlength="120" placeholder="https://t.me/your_support or @username" value="${esc(s.supportTelegram || '')}" ${dis}><div class="hint">Shown in the support chat bubble at the bottom-left of the site. Accepts a t.me link, @username, or username. Leave empty to hide the Telegram button. Applies immediately after saving — no code changes needed.</div></div>
    </div></div>
  </div>
  <button class="btn btn-gold" id="st-save" ${dis}>${icon('check', 16)} Save Settings</button>`;
  if (!act) return;
  ['st-reg', 'st-maint'].forEach(id => main.querySelector('#' + id).addEventListener('click', e => e.currentTarget.classList.toggle('on')));
  main.querySelector('#st-save').addEventListener('click', async () => {
    const num = id => Number(main.querySelector('#' + id).value);
    const rawWelcome = main.querySelector('#st-welcome').value.trim();
    const welcomeBonus = rawWelcome === '' ? 0 : Number(rawWelcome);
    if (!Number.isFinite(welcomeBonus) || welcomeBonus < 0 || welcomeBonus > 1000000000 || Math.abs(Math.round(welcomeBonus * 100) - welcomeBonus * 100) > 1e-6) {
      toast('Welcome bonus must be between $0 and $1,000,000,000 (up to 2 decimal places)', 'error');
      return;
    }
    const patch = {
      registrationOpen: main.querySelector('#st-reg').classList.contains('on'),
      maintenance: main.querySelector('#st-maint').classList.contains('on'),
      welcomeBonus: Math.round(welcomeBonus * 100) / 100,
      supportTelegram: main.querySelector('#st-support').value.trim(),
      rtp: { defaultTarget: num('st-rtp') },
    };
    try { await api('/api/admin/settings', patch); toast('Settings saved and applied', 'success'); go('settings'); }
    catch (e) { toast(e.message, 'error'); }
  });
}

/* ================= team ================= */

function permsGrid(perms = {}) {
  return `<div class="perm-grid">${SECTIONS.map(([id, label]) => {
    const v = Number(perms[id]) || 0;
    return `<div class="perm-row"><span class="pn">${label}</span>
      ${[[0, 'none'], [1, 'view'], [2, 'edit']].map(([n, l]) => `<label><input type="radio" name="perm-${id}" value="${n}" ${v === n ? 'checked' : ''}> ${l}</label>`).join('')}
    </div>`;
  }).join('')}</div>`;
}
function readPerms(root) {
  const out = {};
  for (const [id] of SECTIONS) out[id] = Number(root.querySelector(`input[name="perm-${id}"]:checked`)?.value || 0);
  return out;
}
const permsSummary = p => {
  const n = SECTIONS.filter(([id]) => (Number(p[id]) || 0) > 0).length;
  const full = SECTIONS.filter(([id]) => (Number(p[id]) || 0) === 2).length;
  return n === 0 ? '<span class="tag dim">no access</span>' : `<span class="tag info">${n} sec.</span> <span class="tag violet">${full} editable</span>`;
};

async function pageTeam(main) {
  const r = await api('/api/admin/staff', null, 'GET');
  const isAdmin = ME.role === 'admin';
  const rows = r.staff.map(t => {
    const self = t.id === ME.id;
    const roleTag = t.root ? '<span class="tag gold">' + icon('shield', 12) + ' ROOT · protected</span>' : t.role === 'admin' ? '<span class="tag info">administrator</span>' : '<span class="tag violet">moderator</span>';
    let acts = '';
    if (isAdmin && !t.root) {
      acts = `<button class="btn btn-ghost btn-sm" data-edit="${t.id}">${icon('edit', 13)} ${self ? 'Password' : 'Edit'}</button>
        ${self ? '' : t.blocked ? `<button class="btn btn-green btn-sm" data-sunblock="${t.id}">Unblock</button>` : `<button class="btn btn-red btn-sm" data-sblock="${t.id}">${icon('ban', 13)}</button>`}
        ${self ? '' : `<button class="btn btn-red btn-sm" data-sdel="${t.id}">${icon('trash', 13)}</button>`}`;
    } else if (isAdmin && t.root && self) {
      acts = `<button class="btn btn-ghost btn-sm" data-edit="${t.id}">${icon('edit', 13)} Password</button>`;
    }
    return `<tr><td><b>${esc(t.username)}</b>${self ? ' <span class="tag dim">you</span>' : ''}<div style="font-size:10.5px;color:var(--faint)">${esc(t.email || '—')}</div></td>
    <td>${roleTag}</td><td>${t.root ? '<span class="tag gold">full access</span>' : t.role === 'admin' ? '<span class="tag info">full access</span>' : permsSummary(t.perms)}</td>
    <td>${t.blocked ? '<span class="tag bad">blocked</span>' : '<span class="tag ok">active</span>'}</td>
    <td class="mono">${fmtDate(t.createdAt)}</td><td><div class="acts">${acts}</div></td></tr>`;
  }).join('');
  main.innerHTML = `
  <div class="page-head"><h1>Team</h1><p>Admin console administrators and moderators</p>
    ${isAdmin ? `<button class="btn btn-acc btn-sm" id="team-add" style="margin-left:auto">${icon('plus', 14)} Add Staff</button>` : ''}</div>
  <div class="card"><div class="table-wrap"><table class="tbl">
    <thead><tr><th>Staff Member</th><th>Role</th><th>Access</th><th>Status</th><th>Created</th><th></th></tr></thead>
    <tbody>${rows}</tbody></table></div></div>
  <div class="card"><div class="card-b" style="font-size:12px;color:var(--dim);line-height:1.6">${icon('shield', 14)} The Root account (<span class="mono">${esc('superadmin@admin.com')}</span>) is fully protected: it cannot be blocked, deleted, or modified by others, and is exempt from limits and maintenance blocks. Staff accounts are hidden from the Players list.</div></div>`;
  if (!isAdmin) return;
  const byId = id => r.staff.find(x => x.id === Number(id));

  main.querySelector('#team-add')?.addEventListener('click', () => {
    const m = openModal(`<h3>New Staff Member</h3>
      <div class="set-grid">
        <div class="fld"><label>Username</label><input class="inp" id="ns-user" placeholder="moderator1"></div>
        <div class="fld"><label>Email</label><input class="inp" id="ns-email" type="email" placeholder="mod@aurum.dev"></div>
      </div>
      <div class="set-grid">
        <div class="fld"><label>Password</label><input class="inp" id="ns-pass" type="password" placeholder="minimum 6 characters"></div>
        <div class="fld"><label>Role</label><select class="inp" id="ns-role"><option value="moder">Moderator</option><option value="admin">Administrator</option></select></div>
      </div>
      <div class="fld" id="ns-perms-wrap"><label>Section Permissions</label>${permsGrid({ users: 1, spins: 1 })}</div>
      <div class="hint" style="margin-bottom:6px">Administrators have full access to all sections. Moderators only access the sections checked below.</div>
      <div class="row-btns"><button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-acc" id="ns-ok">Create</button></div>`, { wide: true });
    const roleSel = m.querySelector('#ns-role');
    const syncPerms = () => { m.querySelector('#ns-perms-wrap').style.display = roleSel.value === 'moder' ? '' : 'none'; };
    roleSel.addEventListener('change', syncPerms); syncPerms();
    m.querySelector('#ns-ok').addEventListener('click', async () => {
      try {
        await api('/api/admin/staff', {
          username: m.querySelector('#ns-user').value.trim(), email: m.querySelector('#ns-email').value.trim(),
          password: m.querySelector('#ns-pass').value, role: roleSel.value, perms: readPerms(m),
        });
        closeModal(); toast('Staff member created', 'success'); go('team');
      } catch (e) { toast(e.message, 'error'); }
    });
  });

  main.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => {
    const t = byId(b.dataset.edit);
    const self = t.id === ME.id;
    const m = openModal(`<h3>${self ? 'Change Password' : 'Edit · ' + esc(t.username)}</h3>
      ${self ? '<div class="hint" style="margin-bottom:12px">Only the password can be updated on your own account.</div>' : `
      <div class="set-grid">
        <div class="fld"><label>Email</label><input class="inp" id="es-email" value="${esc(t.email || '')}"></div>
        <div class="fld"><label>Role</label><select class="inp" id="es-role"><option value="moder" ${t.role === 'moder' ? 'selected' : ''}>Moderator</option><option value="admin" ${t.role === 'admin' ? 'selected' : ''}>Administrator</option></select></div>
      </div>`}
      <div class="fld"><label>New Password (leave blank to keep current)</label><input class="inp" id="es-pass" type="password" placeholder="••••••"></div>
      ${self ? '' : `<div class="fld" id="es-perms-wrap"><label>Section Permissions</label>${permsGrid(t.perms)}</div>`}
      <div class="row-btns"><button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-acc" id="es-ok">Save</button></div>`, { wide: !self });
    if (!self) {
      const roleSel = m.querySelector('#es-role');
      const syncPerms = () => { m.querySelector('#es-perms-wrap').style.display = roleSel.value === 'moder' ? '' : 'none'; };
      roleSel.addEventListener('change', syncPerms); syncPerms();
    }
    m.querySelector('#es-ok').addEventListener('click', async () => {
      const payload = { password: m.querySelector('#es-pass').value };
      if (!self) { payload.role = m.querySelector('#es-role').value; payload.email = m.querySelector('#es-email').value.trim(); payload.perms = readPerms(m); }
      try { await api('/api/admin/staff/' + t.id, payload, 'PUT'); closeModal(); toast('Saved', 'success'); go('team'); }
      catch (e) { toast(e.message, 'error'); }
    });
  }));

  main.querySelectorAll('[data-sblock]').forEach(b => b.addEventListener('click', () => {
    const t = byId(b.dataset.sblock);
    confirmDlg('Block staff member?', `${t.username} will lose access to the admin console and all active sessions will be terminated.`, 'Block', async () => {
      try { await api(`/api/admin/staff/${t.id}/block`, {}); toast(`${t.username} blocked`, 'success'); go('team'); } catch (e) { toast(e.message, 'error'); }
    });
  }));
  main.querySelectorAll('[data-sunblock]').forEach(b => b.addEventListener('click', async () => {
    const t = byId(b.dataset.sunblock);
    try { await api(`/api/admin/staff/${t.id}/unblock`, {}); toast(`${t.username} unblocked`, 'success'); go('team'); } catch (e) { toast(e.message, 'error'); }
  }));
  main.querySelectorAll('[data-sdel]').forEach(b => b.addEventListener('click', () => {
    const t = byId(b.dataset.sdel);
    confirmDlg('Delete staff member?', `Account ${t.username} and all of its sessions will be permanently deleted.`, 'Delete', async () => {
      try { await api('/api/admin/staff/' + t.id, null, 'DELETE'); toast(`${t.username} deleted`, 'success'); go('team'); } catch (e) { toast(e.message, 'error'); }
    });
  }));
}

/* ================= audit ================= */

const AUDIT_LABEL = {
  'user.block': 'Player blocked', 'user.unblock': 'Player unblocked', 'user.verify': 'Player verified',
  'user.limits': 'Player limits', 'user.balance': 'Player balance',
  'game.update': 'Game updated', 'settings.save': 'Platform settings saved',
  'deposit.credit': 'Balance credited', 'withdraw.approve': 'Withdrawal approved', 'withdraw.reject': 'Withdrawal rejected',
  'cash_approve': 'Cash request approved', 'cash_reject': 'Cash request rejected',
  'staff.create': 'Staff created', 'staff.update': 'Staff updated', 'staff.selfpass': 'Own password changed',
  'staff.block': 'Staff blocked', 'staff.unblock': 'Staff unblocked', 'staff.delete': 'Staff deleted',
};

async function pageAudit(main) {
  const r = await api('/api/admin/audit', null, 'GET');
  const rows = r.log.map(l => `<tr>
    <td class="mono">${fmtDate(l.created_at)}</td>
    <td><b>${esc(l.admin_name)}</b> <span class="mono" style="color:var(--faint)">#${l.admin_id}</span></td>
    <td><span class="tag info">${esc(AUDIT_LABEL[l.action] || l.action)}</span></td>
    <td>${esc(l.target || '—')}</td>
    <td class="mono" style="max-width:340px;overflow:hidden;text-overflow:ellipsis">${esc(l.detail || '')}</td></tr>`).join('');
  main.innerHTML = `
  <div class="page-head"><h1>Audit Log</h1><p>All staff activity · latest ${r.log.length} entries</p>
    <button class="btn btn-ghost btn-sm" id="au-refresh" style="margin-left:auto">${icon('refresh', 14)} Refresh</button></div>
  <div class="card"><div class="table-wrap"><table class="tbl">
    <thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Target</th><th>Details</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="5" class="empty">Audit log is empty</td></tr>'}</tbody></table></div></div>`;
  main.querySelector('#au-refresh').addEventListener('click', () => go('audit'));
}

const PAGES = { dash: pageDash, users: pageUsers, topups: pageTopups, withdrawals: pageWithdrawals, games: pageGames, lab: pageLab, spins: pageSpins, settings: pageSettings, team: pageTeam, audit: pageAudit };

/* ================= boot ================= */

$('#login-btn').addEventListener('click', doLogin);
$('#login-pass').addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(); });
$('#login-id').addEventListener('keydown', e => { if (e.key === 'Enter') $('#login-pass').focus(); });
$('#logout-btn').addEventListener('click', () => doLogout(false));
$('#menu-btn').innerHTML = icon('menu', 18);
$('#menu-btn').addEventListener('click', () => $('#sidebar').classList.toggle('open'));
document.addEventListener('click', e => {
  if (window.innerWidth <= 900 && $('#sidebar').classList.contains('open') && !e.target.closest('#sidebar') && !e.target.closest('#menu-btn')) $('#sidebar').classList.remove('open');
});

(async function boot() {
  const t = localStorage.getItem(TOKEN_KEY);
  if (t) {
    try {
      const r = await api('/api/admin/me', null, 'GET');
      ME = r.user;
      showApp();
      return;
    } catch {}
  }
  showLogin();
})();
