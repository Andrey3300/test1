const TOKEN_KEY = 'aurum_admin_token';
const CUR = 'жет.';
let ME = null;
let CUR_SEC = 'dash';
let GAMES_META = null;
const SEC_PARAMS = {};

const SECTIONS = [
  ['dash', 'Дашборд', 'chart'],
  ['users', 'Игроки', 'user'],
  ['games', 'Игры и RTP', 'dice'],
  ['lab', 'Лаборатория RTP', 'flask'],
  ['spins', 'Спины', 'history'],
  ['settings', 'Настройки', 'settings'],
  ['team', 'Команда', 'shield'],
  ['audit', 'Журнал', 'lock'],
];
const SEC_LABEL = Object.fromEntries(SECTIONS.map(([id, l]) => [id, l]));

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtInt = n => (Number(n) || 0).toLocaleString('ru-RU');
const fmtDate = ts => new Date(ts).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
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
    <div class="row-btns"><button class="btn btn-ghost" data-close>Отмена</button><button class="btn ${danger ? 'btn-red' : 'btn-acc'}" id="cf-yes">${esc(yesLabel)}</button></div>`);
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
    const e = new Error(j.message || j.error || 'Ошибка запроса');
    e.status = r.status;
    throw e;
  }
  return j;
}

async function gamesMeta() {
  if (GAMES_META) return GAMES_META;
  try { const r = await api('/api/admin/games', null, 'GET'); GAMES_META = r.games; }
  catch { GAMES_META = []; }
  return GAMES_META;
}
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
    ${ME.root ? '<span class="tag gold">ROOT</span>' : ME.role === 'admin' ? '<span class="tag info">админ</span>' : '<span class="tag violet">модер</span>'}`;
  renderSidebar();
  const first = SECTIONS.find(([id]) => can(id));
  go(first ? first[0] : 'dash');
}

function renderSidebar() {
  const items = SECTIONS.filter(([id]) => can(id));
  $('#sidebar').innerHTML = items.map(([id, label, ic]) =>
    `<button class="nav-i ${CUR_SEC === id ? 'active' : ''}" data-sec="${id}">${icon(ic, 16)}<span>${label}</span></button>`
  ).join('') + `<div class="nav-sep"></div><div class="nav-note">AURUM OPS · серверная панель.<br>Игроки видят только сайт.</div>`;
  $('#sidebar').querySelectorAll('[data-sec]').forEach(b => b.addEventListener('click', () => {
    $('#sidebar').classList.remove('open');
    go(b.dataset.sec);
  }));
}

async function go(sec, params = {}) {
  CUR_SEC = sec;
  SEC_PARAMS[sec] = params;
  renderSidebar();
  $('#top-title').textContent = SEC_LABEL[sec] || '';
  const main = $('#main');
  if (!can(sec)) {
    main.innerHTML = `<div class="card"><div class="empty">${icon('lock', 30)}<div style="margin-top:10px">Нет доступа к разделу. Обратитесь к администратору.</div></div></div>`;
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
  const tile = (val, label, color, sub = '') => `<div class="stat" style="--sc:${color}"><b>${val}</b><span>${label}</span>${sub ? `<small>${sub}</small>` : ''}</div>`;
  const spinRows = s.recentSpins.map(x => `<tr><td class="mono">${fmtDate(x.created_at)}</td><td>${esc(x.username || '#' + x.user_id)}</td><td>${esc(gameName(x.game_id))}</td><td class="num">${fmt(x.bet)}</td><td class="num ${x.win > 0 ? 'pos' : ''}">${fmt(x.win)}</td><td>${x.fs ? '<span class="tag gold">FS</span>' : '—'}</td></tr>`).join('');
  const userRows = s.recentUsers.map(u => `<tr><td>${esc(u.username)}</td><td class="mono">${esc(u.email || '—')}</td><td class="num gold-t">${fmt(u.tokens)}</td><td>${u.blocked ? '<span class="tag bad">блок</span>' : '<span class="tag ok">активен</span>'}</td><td class="mono">${fmtDate(u.created_at)}</td></tr>`).join('');
  const topRows = s.topGames.map(g => {
    const ggr = g.b - g.w;
    return `<tr><td>${esc(gameName(g.game_id))}</td><td class="num">${fmtInt(g.c)}</td><td class="num">${fmt(g.b)}</td><td class="num ${ggr >= 0 ? 'pos' : 'neg'}">${fmt(ggr)}</td><td class="num">${g.b > 0 ? (g.w / g.b * 100).toFixed(1) + '%' : '—'}</td></tr>`;
  }).join('');
  main.innerHTML = `
  <div class="page-head"><h1>Дашборд симулятора</h1><p>Спины и виртуальные жетоны</p>
    <button class="btn btn-ghost btn-sm" id="dash-refresh" style="margin-left:auto">${icon('refresh', 14)} Обновить</button></div>
  <div class="stat-grid">
    ${tile(fmtInt(s.users), 'Игроков', 'var(--accent)')}
    ${tile(fmtInt(s.spins), 'Спинов всего', 'var(--violet)', `сегодня: ${fmtInt(s.todaySpins)}`)}
    ${tile(fmt(s.turnover) + ' ' + CUR, 'Всего поставлено жетонов', 'var(--gold)')}
    ${tile(fmt(s.ggr) + ' ' + CUR, 'Баланс ставок − выигрышей', s.ggr >= 0 ? 'var(--green)' : 'var(--red)', `сегодня: ${fmt(s.todayGgr)} ${CUR}`)}
    ${tile(fmt(s.biggest) + ' ' + CUR, 'Макс. выигрыш', 'var(--gold)')}
    ${tile(fmtInt(s.staff), 'Персонал', 'var(--violet)')}
  </div>
  <div class="grid-2">
    <div class="card"><div class="card-h">${icon('history', 15)} Последние спины</div>
      <div class="table-wrap"><table class="tbl"><thead><tr><th>Время</th><th>Игрок</th><th>Игра</th><th class="num">Ставка</th><th class="num">Выигрыш</th><th>FS</th></tr></thead>
      <tbody>${spinRows || '<tr><td colspan="6" class="empty">Пока нет спинов</td></tr>'}</tbody></table></div></div>
    <div class="card"><div class="card-h">${icon('users', 15)} Новые игроки</div>
      <div class="table-wrap"><table class="tbl"><thead><tr><th>Логин</th><th>Email</th><th class="num">Жетоны</th><th>Статус</th><th>Создан</th></tr></thead>
      <tbody>${userRows || '<tr><td colspan="5" class="empty">Пока нет игроков</td></tr>'}</tbody></table></div></div>
  </div>
  <div class="card"><div class="card-h">${icon('chart', 15)} Топ игр по спинам <span class="sub">суммы указаны в виртуальных жетонах</span></div>
    <div class="table-wrap"><table class="tbl"><thead><tr><th>Игра</th><th class="num">Спины</th><th class="num">Оборот</th><th class="num">GGR</th><th class="num">Факт. RTP</th></tr></thead>
    <tbody>${topRows || '<tr><td colspan="5" class="empty">Пока нет данных</td></tr>'}</tbody></table></div></div>`;
  main.querySelector('#dash-refresh').addEventListener('click', () => go('dash'));
}

/* ================= users ================= */

async function pageUsers(main, params) {
  const q = params.q || '';
  const r = await api('/api/admin/users' + (q ? '?q=' + encodeURIComponent(q) : ''), null, 'GET');
  const act = can('users', 2);
  const rows = r.users.map(u => `<tr>
    <td class="mono">#${u.id}</td>
    <td><b>${esc(u.username)}</b><div style="font-size:10.5px;color:var(--faint)">${esc(u.email || 'email не указан')}</div></td>
    <td class="num gold-t"><b>${fmt(u.tokens)}</b></td>
    <td class="num">${fmtInt(u.spins)}</td>
    <td class="num">${fmt(u.turnover)}</td>
    <td class="num ${u.net >= 0 ? 'pos' : 'neg'}">${u.net >= 0 ? '+' : ''}${fmt(u.net)}</td>
    <td>${u.verified ? '<span class="tag ok">да</span>' : '<span class="tag dim">нет</span>'}</td>
    <td>${u.blocked ? '<span class="tag bad">заблокирован</span>' : '<span class="tag ok">активен</span>'}</td>
    <td class="mono">${fmtDate(u.createdAt)}</td>
    <td><div class="acts">
      ${act ? `${!u.verified ? `<button class="btn btn-ghost btn-sm" data-ver="${u.id}" title="Верифицировать">${icon('check', 13)}</button>` : ''}
      ${u.blocked ? `<button class="btn btn-green btn-sm" data-unblock="${u.id}">${icon('check', 13)} Разблок</button>`
        : `<button class="btn btn-red btn-sm" data-block="${u.id}">${icon('ban', 13)} Блок</button>`}` : ''}
      ${can('spins') ? `<button class="btn btn-ghost btn-sm" data-uspins="${u.id}" title="Спины игрока">${icon('history', 13)}</button>` : ''}
    </div></td></tr>`).join('');
  main.innerHTML = `
  <div class="page-head"><h1>Игроки</h1><p>${fmtInt(r.users.length)} аккаунтов · только обычные пользователи</p></div>
  <div class="toolbar">
    <input class="inp grow" id="u-q" placeholder="Поиск по логину или email…" value="${esc(q)}" style="max-width:340px">
    <button class="btn btn-acc btn-sm" id="u-search">${icon('search', 14)} Найти</button>
    <button class="btn btn-ghost btn-sm" id="u-refresh">${icon('refresh', 14)} Обновить</button>
  </div>
  <div class="card"><div class="table-wrap"><table class="tbl">
    <thead><tr><th>ID</th><th>Игрок</th><th class="num">Жетоны</th><th class="num">Спины</th><th class="num">Ставки</th><th class="num">Выигрыш − ставки</th><th>Вериф.</th><th>Статус</th><th>Создан</th><th></th></tr></thead>
    <tbody>${rows || '<tr><td colspan="10" class="empty">Ничего не найдено</td></tr>'}</tbody></table></div></div>`;
  const search = () => go('users', { q: main.querySelector('#u-q').value.trim() });
  main.querySelector('#u-search').addEventListener('click', search);
  main.querySelector('#u-q').addEventListener('keydown', e => { if (e.key === 'Enter') search(); });
  main.querySelector('#u-refresh').addEventListener('click', () => go('users', { q }));
  main.querySelectorAll('[data-uspins]').forEach(b => b.addEventListener('click', () => go('spins', { userId: b.dataset.uspins })));
  if (!act) return;
  const byId = id => r.users.find(x => x.id === Number(id));
  main.querySelectorAll('[data-block]').forEach(b => b.addEventListener('click', () => {
    const u = byId(b.dataset.block);
    confirmDlg('Заблокировать аккаунт?', `${u.username} больше не сможет войти и запускать симуляции.`, 'Заблокировать', async () => {
      try { await api(`/api/admin/users/${u.id}/block`, {}); toast(`${u.username} заблокирован`, 'success'); go('users', { q }); } catch (e) { toast(e.message, 'error'); }
    });
  }));
  main.querySelectorAll('[data-unblock]').forEach(b => b.addEventListener('click', async () => {
    const u = byId(b.dataset.unblock);
    try { await api(`/api/admin/users/${u.id}/unblock`, {}); toast(`${u.username} разблокирован`, 'success'); go('users', { q }); } catch (e) { toast(e.message, 'error'); }
  }));
  main.querySelectorAll('[data-ver]').forEach(b => b.addEventListener('click', async () => {
    const u = byId(b.dataset.ver);
    try { await api(`/api/admin/users/${u.id}/verify`, {}); toast(`${u.username} верифицирован`, 'success'); go('users', { q }); } catch (e) { toast(e.message, 'error'); }
  }));
}

/* ================= games & RTP ================= */

async function pageGames(main) {
  const r = await api('/api/admin/games', null, 'GET');
  GAMES_META = r.games;
  const act = can('games', 2);
  const engTag = e => e === 'lines' ? '<span class="tag info">линии</span>' : e === 'cluster' ? '<span class="tag violet">кластеры</span>' : e === 'ways' ? '<span class="tag info">ways</span>' : '<span class="tag gold">tumble</span>';
  const gradeTag = gr => gr === 'exact' ? '<span class="tag ok" title="Точные локальные базовые ленты и таблица выплат; отдельные бонусные режимы могут не входить">база точная</span>' : gr === 'web' ? '<span class="tag info" title="Публичный paytable провайдера, без локальной проверки">мат. web</span>' : '<span class="tag warn" title="Оценочные/приближённые числа">мат. прибл.</span>';
  const payRow = g => {
    const head = g.bandLabels ? g.bandLabels.join(' / ') + ' симв.' : '3 / 4 / 5 симв.';
    const syms = g.syms.map(s => `${esc(s.n)}: ${s.pay.join('/')}`).join(' · ');
    return `<details style="margin-top:5px"><summary style="cursor:pointer;font-size:11px;color:var(--dim)">математика и правила</summary>
      <div style="font-size:11px;line-height:1.55;color:var(--dim);margin-top:4px">
      <div><b>${head}</b> → ${syms} (${g.payBasis === 'line' ? '×линия' : '×ставка'})</div>
      ${g.scatter && g.scatter.pay && g.scatter.pay.length ? `<div>Скаттер ${esc(g.scatter.n)}: ${g.scatter.pay.join('/')} ×ставка</div>` : (g.scatter ? `<div>${esc(g.scatter.n)}</div>` : '')}
      <div>${esc(g.fs)}</div><div>${esc(g.specials)}</div>
      <div style="color:var(--faint)">Волатильность: ${esc(g.vol)} · макс ×${g.maxWinX}${g.hitFreq ? ' · hit ' + g.hitFreq + '%' : ''} · источник: ${esc(g.source)}</div>
      </div></details>`;
  };
  const rows = r.games.map(g => {
    const rtpCls = g.simRtp == null ? '' : Math.abs(g.simRtp - g.rtpPub) <= 3 ? 'pos' : 'neg';
    return `<tr data-g="${g.id}">
    <td><b>${esc(g.name)}</b> ${gradeTag(g.grade)}<div style="font-size:10.5px;color:var(--faint)">${esc(g.provider)} · ${esc(g.summary)}</div>${payRow(g)}</td>
    <td>${engTag(g.engine)}</td>
    <td><button class="switch ${g.enabled ? 'on' : ''}" data-en="${g.id}" ${act ? '' : 'disabled'} title="Вкл/выкл для игроков"></button></td>
    <td class="num ${rtpCls}">${g.simRtp == null ? '—' : g.simRtp.toFixed(1) + '%'}</td>
    <td class="num">${fmtInt(g.simSpins)}</td>
    <td class="num">${g.rtpPub}%</td>
    <td>${g.enabled ? '<span class="tag ok">в каталоге</span>' : '<span class="tag bad">скрыта</span>'}</td>
  </tr>`;
  }).join('');
  main.innerHTML = `
  <div class="page-head"><h1>Игры и RTP</h1><p>RTP в таблице — фактический результат жетонной выборки и на короткой дистанции может быть выше 100%. Публичный теоретический RTP — справочный ориентир (${r.target}% в настройках).</p></div>
  ${act ? '' : '<div class="banner info">' + icon('eye', 15) + ' Режим просмотра — изменения недоступны с вашими правами.</div>'}
  <div class="card"><div class="table-wrap"><table class="tbl">
    <thead><tr><th>Игра</th><th>Движок</th><th>Вкл</th><th class="num">RTP выборки</th><th class="num">Спинов</th><th class="num">Публ. ориентир</th><th>Статус</th></tr></thead>
    <tbody>${rows}</tbody></table></div></div>
  <div class="card"><div class="card-b" style="font-size:12px;color:var(--dim);line-height:1.6">
    ${icon('info', 14)} <b>Как это работает:</b> выключенная игра скрывается из каталога. RTP выборки и спины считаются только по виртуальным жетонам. Каждый исход определяет серверная модель; целевой ориентир не меняет результат. Источники и правила модели раскрываются в строке игры.
  </div></div>`;
  if (!act) return;
  const save = async (id, patch) => {
    try { await api('/api/admin/games/' + id, patch); toast('Сохранено: ' + gameName(id), 'success'); go('games'); }
    catch (e) { toast(e.message, 'error'); }
  };
  main.querySelectorAll('[data-en]').forEach(sw => sw.addEventListener('click', () => {
    const id = sw.dataset.en;
    save(id, { enabled: !sw.classList.contains('on') });
  }));
}

/* ================= lab ================= */

const LAB = { gameId: '01-fortune-tiger', spins: 10000, bet: 1, seed: '', result: null };

async function pageLab(main) {
  const games = await gamesMeta();
  if (!games.length) { main.innerHTML = '<div class="card"><div class="empty">Список игр недоступен</div></div>'; return; }
  if (!games.find(g => g.id === LAB.gameId)) LAB.gameId = games[0].id;
  const act = can('lab', 2);
  const gameOpts = games.map(g => `<option value="${g.id}" ${LAB.gameId === g.id ? 'selected' : ''}>${esc(g.name)} · ${g.engine}${g.enabled ? '' : ' (выкл)'}</option>`).join('');
  main.innerHTML = `
  <div class="page-head"><h1>Лаборатория RTP</h1><p>Симуляция использует тот же серверный расчёт, что и тестовый аккаунт. Для 17/18/19 доступны извлечённые локальные ленты; у остальных восстановлены правила и выплаты, но частоты лент приблизительны. Публичный RTP — только ориентир. Настройка цели и баланс игрока не подкручивают отдельные результаты.</p></div>
  <div class="card"><div class="card-h">${icon('flask', 15)} Симуляция</div><div class="card-b">
    <div class="lab-controls">
      <div>
        <div class="fld"><label>Игра</label><select class="inp" id="lab-game" ${act ? '' : 'disabled'}>${gameOpts}</select></div>
        <div class="fld"><label>Ставка, жетоны</label><select class="inp" id="lab-bet" ${act ? '' : 'disabled'}>${[0.2, 0.5, 1, 2, 5, 10, 20, 50, 100].map(b => `<option value="${b}" ${LAB.bet === b ? 'selected' : ''}>${b}</option>`).join('')}</select></div>
        <div class="fld"><label>Seed (пусто = случайный)</label>
          <div style="display:flex;gap:8px"><input class="inp mono" id="lab-seed" value="${esc(LAB.seed)}" placeholder="random" ${act ? '' : 'disabled'}><button class="btn btn-ghost" id="lab-rand" style="flex:none" ${act ? '' : 'disabled'}>${icon('refresh', 14)}</button></div>
        </div>
      </div>
      <div>
        <div class="fld"><label>Количество спинов: <b class="gold-t" id="lab-spins-lbl">${fmtInt(LAB.spins)}</b></label>
          <input type="range" id="lab-spins" min="1000" max="20000" step="1000" value="${Math.min(20000,LAB.spins)}" ${act ? '' : 'disabled'}>
          <div class="hint">Больше спинов сужают случайный разброс; время зависит от числа каскадов и бонусов.</div>
        </div>
        <button class="btn btn-gold btn-block" id="lab-run" style="margin-top:14px" ${act ? '' : 'disabled'}>${icon('flask', 16)} Запустить симуляцию</button>
        <div id="lab-status" style="margin-top:12px;font-size:12px;color:var(--dim)"></div>
      </div>
    </div>
  </div></div>
  <div id="lab-result"></div>
  <div class="card"><div class="card-h">${icon('shield', 15)} Проверка спина по сиду <span class="sub">полное воспроизведение результата</span></div><div class="card-b">
    <div class="set-grid">
      <div class="fld"><label>Игра</label><select class="inp" id="vf-game">${gameOpts}</select></div>
      <div class="fld"><label>Ставка</label><input class="inp" id="vf-bet" type="number" step="0.1" value="1"></div>
      <div class="fld"><label>Режим FS</label><select class="inp" id="vf-mode"><option value="">обычный</option><option value="olympus">olympus</option><option value="underworld">underworld</option></select></div>
    </div>
    <div class="fld"><label>Seed (server:client:nonce)</label><input class="inp mono" id="vf-seed" placeholder="serverSeed:clientSeed:nonce"></div>
    <button class="btn btn-acc" id="vf-run">${icon('shield', 15)} Пересчитать спин</button>
    <div id="vf-result" style="margin-top:14px"></div>
  </div></div>`;
  main.querySelector('#lab-game').addEventListener('change', e => LAB.gameId = e.target.value);
  main.querySelector('#lab-bet').addEventListener('change', e => LAB.bet = Number(e.target.value));
  main.querySelector('#lab-seed').addEventListener('input', e => LAB.seed = e.target.value);
  main.querySelector('#lab-rand').addEventListener('click', () => { LAB.seed = Math.random().toString(36).slice(2, 10); main.querySelector('#lab-seed').value = LAB.seed; });
  main.querySelector('#lab-spins').addEventListener('input', e => { LAB.spins = Number(e.target.value); main.querySelector('#lab-spins-lbl').textContent = fmtInt(LAB.spins); });
  main.querySelector('#lab-run').addEventListener('click', async () => {
    const btn = main.querySelector('#lab-run'); const status = main.querySelector('#lab-status');
    btn.disabled = true; status.innerHTML = '<div class="spinner" style="margin:0"></div>';
    main.querySelector('#lab-result').innerHTML = '';
    try {
      const r = await api('/api/admin/lab/simulate', { gameId: LAB.gameId, spins: LAB.spins, bet: LAB.bet, seed: LAB.seed });
      LAB.result = r; LAB.seed = r.seed;
      main.querySelector('#lab-seed').value = r.seed;
      status.innerHTML = r.unsupported ? `${icon('info', 14)} серверная математика недоступна для этой игры` : `${icon('check', 14)} ${r.exact ? fmtInt(r.combos) + ' комбинаций (полный перебор)' : fmtInt(r.spins) + ' спинов'} за ${r.ms} мс · seed <span class="mono">${esc(r.seed)}</span>`;
      drawLabResult(main.querySelector('#lab-result'), r);
    } catch (e) { status.textContent = e.message; }
    btn.disabled = false;
  });
  if (LAB.result) drawLabResult(main.querySelector('#lab-result'), LAB.result);
  main.querySelector('#vf-run').addEventListener('click', async () => {
    const box = main.querySelector('#vf-result');
    box.innerHTML = '<div class="spinner" style="margin:8px 0"></div>';
    try {
      const r = await api('/api/admin/lab/verify', {
        gameId: main.querySelector('#vf-game').value, seed: main.querySelector('#vf-seed').value.trim(),
        bet: Number(main.querySelector('#vf-bet').value), mode: main.querySelector('#vf-mode').value,
      });
      if (r.unsupported) { box.innerHTML = `<div class="banner info" style="margin:0">${icon('info', 14)} ${esc(r.message)}</div>`; return; }
      const gridHtml = r.grid.map(col => `<div style="display:flex;flex-direction:column;gap:3px">${col.map(v => `<div style="width:34px;height:34px;border-radius:6px;background:rgba(245,185,33,.12);border:1px solid rgba(245,185,33,.35);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700" class="mono">${v}</div>`).join('')}</div>`).join('');
      box.innerHTML = `<div class="stat-cards" style="margin:0 0 12px">
        <div class="stat-card"><b class="gold-t">${fmt(r.totalWin)} жет.</b><span>всего · база ${fmt(r.baseWin)} жет.</span></div>
        <div class="stat-card"><b>${r.hits ? r.hits.length : '—'}</b><span>выигрышных групп/линий · бонус ${fmt(r.featureWin)} жет.</span></div>
        <div class="stat-card"><b class="mono" style="font-size:11px;word-break:break-all">${esc(r.seedHash.slice(0, 16))}…</b><span>хэш серверного сида</span></div>
      </div>
      <div style="display:flex;gap:6px;margin-bottom:8px">${gridHtml}</div>
      <div style="font-size:11.5px;color:var(--dim)">${esc(r.note)} · ${r.roundsCount} рассчитанных сцен${r.hits && r.hits.length ? ' · ' + r.hits.map(h => (h.line === 0 ? 'полный экран' : 'линия ' + h.line) + ': символ ' + (h.label||h.sym||h.symbol) + ' = ' + fmt(h.pay??h.win)).join(', ') : ''}</div>`;
    } catch (e) { box.innerHTML = `<div class="banner warn" style="margin:0">${icon('x', 14)} ${esc(e.message)}</div>`; }
  });
}

function drawLabResult(box, r) {
  if (r.engine21) {
    const entries=Object.entries(r.buckets||{});
    const total=entries.reduce((s,[,n])=>s+Number(n||0),0)||1;
    const distribution=entries.map(([name,n])=>`<div style="display:grid;grid-template-columns:90px 1fr 72px;gap:10px;align-items:center;margin:8px 0;font-size:12px"><span>${esc(name)}</span><div style="height:10px;background:#0c1524;border-radius:8px;overflow:hidden"><i style="display:block;height:100%;width:${Math.max(0,Math.min(100,Number(n||0)/total*100))}%;background:var(--blue);border-radius:8px"></i></div><b style="text-align:right">${(Number(n||0)/total*100).toFixed(2)}%</b></div>`).join('');
    box.innerHTML = `<div class="card"><div class="card-h">${icon('chart', 15)} Результат симуляции <span class="sub">${esc(r.gameName)} · ${esc(r.engine)}</span></div><div class="card-b">
      <div class="rtp-dial">
        <div class="rtp-big gold-t">${r.totalRtp.toFixed(2)}<small>%</small></div>
        <div><div style="font-size:14px;font-weight:700">RTP этой выборки (выплаты / ставки)</div>
        <div style="color:var(--dim);font-size:12px">Это результат данного числа спинов, а не теоретический RTP игры: выборка может превысить 100% даже при меньшем долгосрочном RTP. Приблизительный 95% интервал: <b>${r.ci95?.[0] ?? '—'}%–${r.ci95?.[1] ?? '—'}%</b>; редкие крупные выигрыши могут расширить разброс. Публичный теоретический ориентир: <b class="gold-t">${r.rtpPub}%</b>; он не меняет спины.</div></div>
      </div>
      <div class="stat-cards">
        <div class="stat-card"><b>${r.hitPct.toFixed(2)}%</b><span>частота выигрышей</span></div>
        <div class="stat-card"><b>${r.fsPct.toFixed(2)}%</b><span>триггер бонуса (≈ 1 из ${Math.round(100 / Math.max(r.fsPct, 0.01))})</span></div>
        <div class="stat-card"><b>${fmtInt(r.spins)}</b><span>спинов симуляции</span></div>
        <div class="stat-card"><b>${r.maxWinX.toFixed(2)}×</b><span>максимальный выигрыш в выборке</span></div>
        <div class="stat-card"><b>${r.measured.rtp == null ? '—' : r.measured.rtp + '%'}</b><span>RTP жетонных спинов (${fmtInt(r.measured.spins)})</span></div>
      </div>
      <div class="card" style="margin-top:14px"><div class="card-h">Распределение выигрыша за один спин <span class="sub">доля всех спинов по выплате относительно ставки</span></div><div class="card-b">${distribution}</div></div>
      <div style="font-size:12px;color:var(--dim);line-height:1.6;margin-top:10px">Метка модели: <b>${r.grade==='exact'?'извлечённые данные':r.grade==='web'?'публичные выплаты':'приближённые данные'}</b>. У приближённых профилей оценка RTP может заметно отличаться от оригинала. ${r.featureRateEstimated?'Частота бонуса оценена по базовым лентам и публичному RTP; исходная бонусная лента не извлечена.':''} Детали источника показаны в списке игр.</div>
      </div></div>`;
    return;
  }
  if (r.unsupported) {
    box.innerHTML = `<div class="card"><div class="card-h">${icon('info', 15)} ${esc(r.gameName)}</div><div class="card-b">
      <div class="banner info" style="margin:0 0 12px">${icon('info', 14)} ${esc(r.message)}</div>
      <div class="stat-cards" style="margin:0">
        <div class="stat-card"><b class="gold-t">${r.rtpPub}%</b><span>публичный RTP провайдера</span></div>
        <div class="stat-card"><b>${r.measured.rtp == null ? '—' : r.measured.rtp + '%'}</b><span>факт. RTP (${fmtInt(r.measured.spins)} синхр. спинов)</span></div>
      </div></div></div>`;
    return;
  }

}

/* ================= spins ================= */

async function pageSpins(main, params) {
  const games = await gamesMeta();
  const gid = params.gameId || '';
  const uid = params.userId || '';
  const limit = params.limit || 60;
  const qs = new URLSearchParams({ limit });
  if (gid) qs.set('gameId', gid);
  if (uid) qs.set('userId', uid);
  const r = await api('/api/admin/spins?' + qs, null, 'GET');
  const rows = r.spins.map(s => {
    const net = s.win - s.bet;
    return `<tr>
    <td class="mono">#${s.id}</td>
    <td class="mono">${fmtDate(s.created_at)}</td>
    <td>${esc(s.username || '#' + s.user_id)}</td>
    <td>${esc(gameName(s.game_id))}</td>
    <td class="num">${fmt(s.bet)}</td>
    <td class="num ${s.win > 0 ? 'pos' : ''}">${fmt(s.win)}</td>
    <td class="num ${net >= 0 ? 'pos' : 'neg'}">${net >= 0 ? '+' : ''}${fmt(net)}</td>
    <td>${s.fs ? '<span class="tag gold">FS</span>' : '—'}</td>
    <td><span class="tag ${s.model_grade==='exact'||s.model_grade==='native'?'ok':'warn'}">${s.model_grade==='exact'?'извлечённая':s.model_grade==='native'?'ленты игры':s.model_grade==='web'?'публичная':'приближённая'}</span></td>
    <td class="mono">${s.nonce}</td>
  </tr>`;
  }).join('');
  main.innerHTML = `
  <div class="page-head"><h1>Спины</h1><p>Журнал всех вращений на сервере</p></div>
  <div class="toolbar">
    <select class="inp" id="sp-game" style="max-width:240px"><option value="">Все игры</option>${games.map(g => `<option value="${g.id}" ${gid === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select>
    <input class="inp" id="sp-uid" type="number" placeholder="ID игрока" value="${esc(uid)}" style="width:120px">
    <select class="inp" id="sp-limit">${[30, 60, 100, 200].map(n => `<option value="${n}" ${Number(limit) === n ? 'selected' : ''}>${n} записей</option>`).join('')}</select>
    <button class="btn btn-acc btn-sm" id="sp-apply">${icon('search', 14)} Применить</button>
  </div>
  <div class="card"><div class="table-wrap"><table class="tbl">
    <thead><tr><th>ID</th><th>Время</th><th>Игрок</th><th>Игра</th><th class="num">Ставка, жет.</th><th class="num">Выигрыш, жет.</th><th class="num">Итог</th><th>Бонус</th><th>Модель</th><th>Nonce</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="10" class="empty">Спинов не найдено</td></tr>'}</tbody></table></div></div>`;
  const apply = () => go('spins', { gameId: main.querySelector('#sp-game').value, userId: main.querySelector('#sp-uid').value.trim(), limit: main.querySelector('#sp-limit').value });
  main.querySelector('#sp-apply').addEventListener('click', apply);
  main.querySelector('#sp-uid').addEventListener('keydown', e => { if (e.key === 'Enter') apply(); });
}

function openVerifyModal(s) {
  const m = openModal(`<h3>Проверка спина #${s.id} · nonce ${s.nonce}</h3>
    <div class="fld"><label>Игрок / игра</label><div style="font-size:12.5px">${esc(s.username || '#' + s.user_id)} · ${esc(gameName(s.game_id))}</div></div>
    <div class="fld"><label>Seed (server:client:nonce)</label><input class="inp mono" readonly value="${esc(s.seed)}"></div>
    <div class="fld"><label>Записанный выигрыш</label><div class="gold-t" style="font-size:16px;font-weight:800">${fmt(s.win)} ${CUR}</div></div>
    <div id="svm-res"><div class="spinner" style="margin:10px 0"></div></div>
    <div class="row-btns"><button class="btn btn-ghost" data-close>Закрыть</button></div>`, { wide: false });
  api('/api/admin/lab/verify', { gameId: s.game_id, seed: s.seed, bet: s.bet, mode: s.mode || '' }).then(r => {
    if (r.unsupported) { m.querySelector('#svm-res').innerHTML = `<div class="banner info" style="margin:0">${icon('info', 14)} ${esc(r.message)}</div>`; return; }
    const ok = Math.abs(r.totalWin - s.win) < 0.01;
    m.querySelector('#svm-res').innerHTML = `
      <div class="stat-cards" style="margin-bottom:12px">
        <div class="stat-card"><b>${fmt(r.totalWin)} ${CUR}</b><span>пересчитано по сиду</span></div>
        <div class="stat-card"><b>${r.roundsCount}</b><span>сцен результата${r.fs ? ' · бонус +'+fmt(r.featureWin)+' жет.' : ''}</span></div>
      </div>
      ${ok ? '<span class="tag ok" style="font-size:12px;padding:7px 12px">' + icon('check', 14) + ' Совпадает — спин честный</span>'
        : '<span class="tag bad" style="font-size:12px;padding:7px 12px">' + icon('x', 14) + ' Расхождение!</span>'}
      <div class="hint" style="margin-top:10px">Хэш серверного сида: <span class="mono">${esc(r.seedHash)}</span></div>`;
  }).catch(e => { m.querySelector('#svm-res').innerHTML = `<div class="banner warn" style="margin:0">${esc(e.message)}</div>`; });
}

/* ================= settings ================= */

async function pageSettings(main) {
  const r = await api('/api/admin/settings', null, 'GET');
  const s = r.settings;
  const act = can('settings', 2);
  const dis = act ? '' : 'disabled';
  main.innerHTML = `
  <div class="page-head"><h1>Настройки симулятора</h1><p>Регистрация и справочные параметры локального режима</p></div>
  ${s.maintenance ? '<div class="banner warn">' + icon('zap', 15) + ' Включён режим техработ — игроки не могут запускать симуляции.</div>' : ''}
  ${!act ? '<div class="banner info">' + icon('eye', 15) + ' Режим просмотра — сохранение недоступно с вашими правами.</div>' : ''}
  <div class="grid-2">
    <div class="card"><div class="card-h">${icon('settings', 15)} Режим работы</div><div class="card-b">
      <div class="tgl-row"><div class="tl"><b>Регистрация открыта</b><span>Новые игроки могут создавать аккаунты</span></div><button class="switch ${s.registrationOpen ? 'on' : ''}" id="st-reg" ${dis}></button></div>
      <div class="tgl-row"><div class="tl"><b>Технические работы</b><span>Блокирует запуск симуляций</span></div><button class="switch ${s.maintenance ? 'on' : ''}" id="st-maint" ${dis}></button></div>
    </div></div>
    <div class="card"><div class="card-h">${icon('chart', 15)} Справочное значение</div><div class="card-b">
      <div class="fld"><label>Публичный ориентир RTP, %</label><input class="inp" id="st-rtp" type="number" min="1" max="150" step="0.5" value="${s.rtp.defaultTarget}" ${dis}><div class="hint">Некоторые провайдеры выпускают несколько отдельных математических версий RTP. Это поле служит для сравнения и не выбирает такую версию: для неё нужны соответствующие таблицы и частоты барабанов.</div></div>
    </div></div>
  </div>
  <button class="btn btn-gold" id="st-save" ${dis}>${icon('check', 16)} Сохранить настройки</button>`;
  if (!act) return;
  ['st-reg', 'st-maint'].forEach(id => main.querySelector('#' + id).addEventListener('click', e => e.currentTarget.classList.toggle('on')));
  main.querySelector('#st-save').addEventListener('click', async () => {
    const num = id => Number(main.querySelector('#' + id).value);
    const patch = {
      registrationOpen: main.querySelector('#st-reg').classList.contains('on'),
      maintenance: main.querySelector('#st-maint').classList.contains('on'),
      rtp: { defaultTarget: num('st-rtp') },
    };
    try { await api('/api/admin/settings', patch); toast('Настройки сохранены и применены', 'success'); go('settings'); }
    catch (e) { toast(e.message, 'error'); }
  });
}

/* ================= team ================= */

function permsGrid(perms = {}) {
  return `<div class="perm-grid">${SECTIONS.map(([id, label]) => {
    const v = Number(perms[id]) || 0;
    return `<div class="perm-row"><span class="pn">${label}</span>
      ${[[0, 'нет'], [1, 'просмотр'], [2, 'действия']].map(([n, l]) => `<label><input type="radio" name="perm-${id}" value="${n}" ${v === n ? 'checked' : ''}> ${l}</label>`).join('')}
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
  return n === 0 ? '<span class="tag dim">без доступа</span>' : `<span class="tag info">${n} разд.</span> <span class="tag violet">${full} с действиями</span>`;
};

async function pageTeam(main) {
  const r = await api('/api/admin/staff', null, 'GET');
  const isAdmin = ME.role === 'admin';
  const rows = r.staff.map(t => {
    const self = t.id === ME.id;
    const roleTag = t.root ? '<span class="tag gold">' + icon('shield', 12) + ' ROOT · защищён</span>' : t.role === 'admin' ? '<span class="tag info">администратор</span>' : '<span class="tag violet">модератор</span>';
    let acts = '';
    if (isAdmin && !t.root) {
      acts = `<button class="btn btn-ghost btn-sm" data-edit="${t.id}">${icon('edit', 13)} ${self ? 'Пароль' : 'Изменить'}</button>
        ${self ? '' : t.blocked ? `<button class="btn btn-green btn-sm" data-sunblock="${t.id}">Разблок</button>` : `<button class="btn btn-red btn-sm" data-sblock="${t.id}">${icon('ban', 13)}</button>`}
        ${self ? '' : `<button class="btn btn-red btn-sm" data-sdel="${t.id}">${icon('trash', 13)}</button>`}`;
    } else if (isAdmin && t.root && self) {
      acts = `<button class="btn btn-ghost btn-sm" data-edit="${t.id}">${icon('edit', 13)} Пароль</button>`;
    }
    return `<tr><td><b>${esc(t.username)}</b>${self ? ' <span class="tag dim">вы</span>' : ''}<div style="font-size:10.5px;color:var(--faint)">${esc(t.email || '—')}</div></td>
    <td>${roleTag}</td><td>${t.root ? '<span class="tag gold">полный доступ</span>' : t.role === 'admin' ? '<span class="tag info">полный доступ</span>' : permsSummary(t.perms)}</td>
    <td>${t.blocked ? '<span class="tag bad">заблокирован</span>' : '<span class="tag ok">активен</span>'}</td>
    <td class="mono">${fmtDate(t.createdAt)}</td><td><div class="acts">${acts}</div></td></tr>`;
  }).join('');
  main.innerHTML = `
  <div class="page-head"><h1>Команда</h1><p>Администраторы и модераторы панели</p>
    ${isAdmin ? `<button class="btn btn-acc btn-sm" id="team-add" style="margin-left:auto">${icon('plus', 14)} Добавить сотрудника</button>` : ''}</div>
  <div class="card"><div class="table-wrap"><table class="tbl">
    <thead><tr><th>Сотрудник</th><th>Роль</th><th>Доступ</th><th>Статус</th><th>Создан</th><th></th></tr></thead>
    <tbody>${rows}</tbody></table></div></div>
  <div class="card"><div class="card-b" style="font-size:12px;color:var(--dim);line-height:1.6">${icon('shield', 14)} Root-аккаунт (<span class="mono">${esc('superadmin@admin.com')}</span>) защищён на 100%: его нельзя заблокировать, удалить или изменить чужими руками, он иммунен к лимитам и техработам. Персонал невидим в разделе «Игроки».</div></div>`;
  if (!isAdmin) return;
  const byId = id => r.staff.find(x => x.id === Number(id));

  main.querySelector('#team-add')?.addEventListener('click', () => {
    const m = openModal(`<h3>Новый сотрудник</h3>
      <div class="set-grid">
        <div class="fld"><label>Логин</label><input class="inp" id="ns-user" placeholder="moderator1"></div>
        <div class="fld"><label>Email</label><input class="inp" id="ns-email" type="email" placeholder="mod@aurum.dev"></div>
      </div>
      <div class="set-grid">
        <div class="fld"><label>Пароль</label><input class="inp" id="ns-pass" type="password" placeholder="минимум 6 символов"></div>
        <div class="fld"><label>Роль</label><select class="inp" id="ns-role"><option value="moder">Модератор</option><option value="admin">Администратор</option></select></div>
      </div>
      <div class="fld" id="ns-perms-wrap"><label>Права по разделам</label>${permsGrid({ users: 1, spins: 1 })}</div>
      <div class="hint" style="margin-bottom:6px">Администратор имеет полный доступ ко всем разделам. Модератор — только то, что отмечено ниже.</div>
      <div class="row-btns"><button class="btn btn-ghost" data-close>Отмена</button><button class="btn btn-acc" id="ns-ok">Создать</button></div>`, { wide: true });
    const roleSel = m.querySelector('#ns-role');
    const syncPerms = () => { m.querySelector('#ns-perms-wrap').style.display = roleSel.value === 'moder' ? '' : 'none'; };
    roleSel.addEventListener('change', syncPerms); syncPerms();
    m.querySelector('#ns-ok').addEventListener('click', async () => {
      try {
        await api('/api/admin/staff', {
          username: m.querySelector('#ns-user').value.trim(), email: m.querySelector('#ns-email').value.trim(),
          password: m.querySelector('#ns-pass').value, role: roleSel.value, perms: readPerms(m),
        });
        closeModal(); toast('Сотрудник создан', 'success'); go('team');
      } catch (e) { toast(e.message, 'error'); }
    });
  });

  main.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => {
    const t = byId(b.dataset.edit);
    const self = t.id === ME.id;
    const m = openModal(`<h3>${self ? 'Смена пароля' : 'Редактировать · ' + esc(t.username)}</h3>
      ${self ? '<div class="hint" style="margin-bottom:12px">Свой аккаунт можно менять только в части пароля.</div>' : `
      <div class="set-grid">
        <div class="fld"><label>Email</label><input class="inp" id="es-email" value="${esc(t.email || '')}"></div>
        <div class="fld"><label>Роль</label><select class="inp" id="es-role"><option value="moder" ${t.role === 'moder' ? 'selected' : ''}>Модератор</option><option value="admin" ${t.role === 'admin' ? 'selected' : ''}>Администратор</option></select></div>
      </div>`}
      <div class="fld"><label>Новый пароль (пусто — не менять)</label><input class="inp" id="es-pass" type="password" placeholder="••••••"></div>
      ${self ? '' : `<div class="fld" id="es-perms-wrap"><label>Права по разделам</label>${permsGrid(t.perms)}</div>`}
      <div class="row-btns"><button class="btn btn-ghost" data-close>Отмена</button><button class="btn btn-acc" id="es-ok">Сохранить</button></div>`, { wide: !self });
    if (!self) {
      const roleSel = m.querySelector('#es-role');
      const syncPerms = () => { m.querySelector('#es-perms-wrap').style.display = roleSel.value === 'moder' ? '' : 'none'; };
      roleSel.addEventListener('change', syncPerms); syncPerms();
    }
    m.querySelector('#es-ok').addEventListener('click', async () => {
      const payload = { password: m.querySelector('#es-pass').value };
      if (!self) { payload.role = m.querySelector('#es-role').value; payload.email = m.querySelector('#es-email').value.trim(); payload.perms = readPerms(m); }
      try { await api('/api/admin/staff/' + t.id, payload, 'PUT'); closeModal(); toast('Сохранено', 'success'); go('team'); }
      catch (e) { toast(e.message, 'error'); }
    });
  }));

  main.querySelectorAll('[data-sblock]').forEach(b => b.addEventListener('click', () => {
    const t = byId(b.dataset.sblock);
    confirmDlg('Заблокировать сотрудника?', `${t.username} потеряет доступ к панели. Все его сессии будут сброшены.`, 'Заблокировать', async () => {
      try { await api(`/api/admin/staff/${t.id}/block`, {}); toast(`${t.username} заблокирован`, 'success'); go('team'); } catch (e) { toast(e.message, 'error'); }
    });
  }));
  main.querySelectorAll('[data-sunblock]').forEach(b => b.addEventListener('click', async () => {
    const t = byId(b.dataset.sunblock);
    try { await api(`/api/admin/staff/${t.id}/unblock`, {}); toast(`${t.username} разблокирован`, 'success'); go('team'); } catch (e) { toast(e.message, 'error'); }
  }));
  main.querySelectorAll('[data-sdel]').forEach(b => b.addEventListener('click', () => {
    const t = byId(b.dataset.sdel);
    confirmDlg('Удалить сотрудника?', `Аккаунт ${t.username} и все его сессии будут удалены безвозвратно.`, 'Удалить', async () => {
      try { await api('/api/admin/staff/' + t.id, null, 'DELETE'); toast(`${t.username} удалён`, 'success'); go('team'); } catch (e) { toast(e.message, 'error'); }
    });
  }));
}

/* ================= audit ================= */

const AUDIT_LABEL = {
  'user.block': 'Блокировка игрока', 'user.unblock': 'Разблокировка игрока', 'user.verify': 'Верификация игрока',
  'user.limits': 'Лимиты игрока', 'user.balance': 'Баланс игрока',
  'game.update': 'Настройка игры', 'settings.save': 'Настройки платформы',
  'deposit.credit': 'Начисление баланса', 'withdraw.approve': 'Вывод одобрен', 'withdraw.reject': 'Вывод отклонён',
  'staff.create': 'Сотрудник создан', 'staff.update': 'Сотрудник изменён', 'staff.selfpass': 'Смена своего пароля',
  'staff.block': 'Блокировка сотрудника', 'staff.unblock': 'Разблокировка сотрудника', 'staff.delete': 'Сотрудник удалён',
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
  <div class="page-head"><h1>Журнал действий</h1><p>Все действия персонала · последние ${r.log.length} записей</p>
    <button class="btn btn-ghost btn-sm" id="au-refresh" style="margin-left:auto">${icon('refresh', 14)} Обновить</button></div>
  <div class="card"><div class="table-wrap"><table class="tbl">
    <thead><tr><th>Время</th><th>Кто</th><th>Действие</th><th>Цель</th><th>Детали</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="5" class="empty">Журнал пока пуст</td></tr>'}</tbody></table></div></div>`;
  main.querySelector('#au-refresh').addEventListener('click', () => go('audit'));
}

const PAGES = { dash: pageDash, users: pageUsers, games: pageGames, lab: pageLab, spins: pageSpins, settings: pageSettings, team: pageTeam, audit: pageAudit };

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
