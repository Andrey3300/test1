/* AURUM PlayDemo — catalog + server-backed dollar (USD) simulations. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const catalog = Array.isArray(window.PLAYDEMO_CATALOG) ? window.PLAYDEMO_CATALOG : [];
  const gameById = new Map(catalog.map(g => [g.id, g]));
  const disabledGames = new Set();
  fetch('/api/games', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => {
    if (!j || !Array.isArray(j.games)) return;
    const on = new Set(j.games.map(g => g.id));
    catalog.forEach(g => { if (!on.has(g.id)) disabledGames.add(g.id); });
    if (disabledGames.size) { renderRails(); renderGrid(); }
  }).catch(() => {});
  const groups = {
    featured: ['01-fortune-tiger','06-big-bass-splash','15-wild-bounty-showdown','22-mines','24-jetx','07-fortune-rabbit-ka','03-gates-olympus-1000','05-sugar-rush-1000','17-le-bandit','11-book-of-dead','09-sweet-bonanza-1000','21-cash-eruption','14-fortune-ox','04-gates-olympus'],
    new: ['24-jetx','22-mines','08-gates-super-scatter','20-book-of-the-fallen','13-walking-dead-2','19-crown-coins','16-shining-crown','18-lucky-streak-3','21-cash-eruption','17-le-bandit','14-fortune-ox','15-wild-bounty-showdown'],
    popular: ['04-gates-olympus','10-big-bass-bonanza','05-sugar-rush-1000','01-fortune-tiger','09-sweet-bonanza-1000','12-zeus-vs-hades','07-fortune-rabbit-ka','06-big-bass-splash','11-book-of-dead','08-gates-super-scatter','17-le-bandit','14-fortune-ox']
  };
  const SECTION_LABEL = { featured:'Featured', new:'New', popular:'Popular' };
  const titles = { all:'All Games', featured:'Featured Games', new:'New Releases', popular:'Popular Games', favorites:'Favorites' };
  const keys = { favorites:'aurum.favorites.v1' };
  const safeRead = (k, f) => { try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : f; } catch { return f; } };
  const safeWrite = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
  let favorites = new Set((safeRead(keys.favorites, []) || []).filter(id => gameById.has(id)));
  let filter = 'all', toastTimer = null, searchTimer = null;
  const esc = v => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icon = n => `<svg aria-hidden="true"><use href="#i-${n}"></use></svg>`;
  const money = n => (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 });
  const usd = n => {
    const v = Math.round((Number(n) || 0) * 100) / 100;
    return (v < 0 ? '-$' : '$') + money(Math.abs(v));
  };
  const drawer = $('#side-menu'), menuOpen = $('#menu-open'), search = $('#search'), grid = $('#game-grid');
  const gamePage = $('#game-page'), modalRoot = $('#modal-root');
  let frame = $('#game-frame');

  // ---- auth ----
  const TOKEN_KEY = 'aurum_token';
  let memToken = null;
  const getToken = () => { try { return localStorage.getItem(TOKEN_KEY) || memToken; } catch { return memToken; } };
  const setToken = t => { memToken = t || null; try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch {} };
  let me = null;
  const walletTabId = Math.random().toString(36).slice(2) + Date.now().toString(36);
  let walletChannel = null;
  try { if (typeof BroadcastChannel === 'function') walletChannel = new BroadcastChannel('aurum-wallet-sync'); } catch {}
  function applySyncedBalance(tokens, nonce) {
    if (!me) return;
    const t = Number(tokens);
    if (!Number.isFinite(t) || t < 0) return;
    me.tokens = t;
    if (nonce != null) me.pf = { ...(me.pf || {}), nonce: Number(nonce) || me.pf?.nonce || 0 };
    renderAuth();
    const accBal = document.querySelector('#acc-bal');
    if (accBal) accBal.textContent = usd(t);
  }
  function broadcastBalance(tokens, nonce) {
    const msg = { type: 'sim-balance', tokens: Number(tokens), ...(nonce != null ? { nonce } : {}), source: walletTabId };
    try { if (walletChannel) walletChannel.postMessage(msg); } catch {}
    try { localStorage.setItem('aurum.wallet.sync.v1', JSON.stringify({ ...msg, ts: Date.now() })); } catch {}
  }
  if (walletChannel) {
    walletChannel.addEventListener('message', ev => {
      const d = ev?.data;
      if (d?.type === 'sim-balance' && d.source !== walletTabId) applySyncedBalance(d.tokens, d.nonce);
    });
  }
  window.addEventListener('storage', ev => {
    if (ev.key === 'aurum.wallet.sync.v1' && ev.newValue) {
      try { const d = JSON.parse(ev.newValue); if (d?.type === 'sim-balance' && d.source !== walletTabId) applySyncedBalance(d.tokens, d.nonce); } catch {}
    }
  });
  async function api(path, body, method) {
    method = method || (body ? 'POST' : 'GET');
    const headers = { 'Content-Type':'application/json' };
    const t = getToken(); if (t) headers.Authorization = 'Bearer ' + t;
    const r = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    let j = {}; try { j = await r.json(); } catch {}
    if (!r.ok) { const e = new Error(j.message || j.error || 'Request failed'); e.status = r.status; throw e; }
    return j;
  }
  function showToast(text) { const el = $('#toast'); el.textContent = text; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2800); }

  // ---- support chat widget ----
  const supFab = $('#support-fab'), supPanel = $('#support-panel'), supLink = $('#support-link'),
        supHandle = $('#support-handle'), supFallback = $('#support-fallback'),
        supMsg = $('#support-msg'), supTyping = $('#support-typing');
  let supOpen = false, supRevealed = false, supUrl;
  function applySupportState() {
    if (!supRevealed) return;
    supTyping.hidden = true;
    supMsg.hidden = false;
    const ok = typeof supUrl === 'string' && supUrl.startsWith('https://t.me/');
    supLink.hidden = !ok;
    supFallback.hidden = ok || supUrl === undefined;
    if (ok) {
      supLink.href = supUrl;
      supHandle.textContent = '@' + supUrl.slice('https://t.me/'.length);
    } else {
      supFallback.textContent = supUrl === null
        ? 'Couldn’t load the support contact — please try again in a moment.'
        : 'Our Telegram contact is being set up — please check back a little later.';
    }
  }
  function openSupport() {
    if (supOpen) return;
    supOpen = true;
    supPanel.classList.add('open');
    supPanel.removeAttribute('inert');
    supPanel.setAttribute('aria-hidden', 'false');
    supFab.classList.add('on', 'seen');
    supFab.setAttribute('aria-expanded', 'true');
    supFab.setAttribute('aria-label', 'Close support chat');
    $('#support-close').focus({ preventScroll: true });
    if (!supRevealed) setTimeout(() => { supRevealed = true; applySupportState(); }, 850);
    api('/api/auth/config', null, 'GET')
      .then(cfg => { supUrl = String(cfg.supportTelegram || ''); applySupportState(); })
      .catch(() => { supUrl = null; applySupportState(); });
  }
  function closeSupport() {
    if (!supOpen) return;
    supOpen = false;
    supPanel.classList.remove('open');
    supPanel.setAttribute('inert', '');
    supPanel.setAttribute('aria-hidden', 'true');
    supFab.classList.remove('on');
    supFab.setAttribute('aria-expanded', 'false');
    supFab.setAttribute('aria-label', 'Open support chat');
  }

  // ---- catalog urls ----
  function gameUrl(id) {
    if (!gameById.has(id)) return null;
    // The local crash-game shells read same-origin site context; never put the site token in their URLs.
    if (id === '23-aviator') return '/__game/23-aviator/index.html';
    if (id === '24-jetx') return '/__game/24-jetx/index.html';
    const q = new URLSearchParams({ __token:getToken() || '', __site:location.origin, __game:id });
    const direct = {
      '01-fortune-tiger':'/126/index.html',
      '14-fortune-ox':'/98/index.html',
      '15-wild-bounty-showdown':'/135/index.html'
    }[id];
    if (direct) {
      const host = location.host.replace(/[a-z]/gi, c => {
        const n = c.charCodeAt(0), base = n >= 97 ? 97 : 65;
        return String.fromCharCode(base + (n - base + 3) % 26);
      }).replace(/\./g, '=');
      q.set('ot', 'offline-lab'); q.set('l', 'en'); q.set('btt', '2');
      q.set('ao', '03' + host); q.set('or', '03' + host);
      q.set('__hv', 'offline'); q.set('__sv', '010601offline');
    }
    return '/__game/' + encodeURIComponent(id) + (direct || '/index.html') + '?' + q.toString();
  }

  // ---- cards / rendering ----
  const primaryGroup = id => ['featured','new','popular'].find(g => groups[g].includes(id)) || '';
  function card(game, group = '') {
    const id = esc(game.id), name = esc(game.name), marked = favorites.has(game.id);
    const sec = group || primaryGroup(game.id);
    const badge = sec ? `<span class="tag tag-${sec}">${SECTION_LABEL[sec]}</span>` : '';
    return `<article class="game-card" data-card="${id}"><a class="card-main" href="#/game/${id}" aria-label="Open ${name}"><img src="assets/covers/${id}.webp" alt="" decoding="async"><span class="card-name">${name}</span><span class="card-labels">${badge}</span></a><button class="card-heart${marked ? ' is-favorite' : ''}" type="button" data-favorite="${id}" aria-label="${marked ? 'Remove from favorites' : 'Add to favorites'}: ${name}" aria-pressed="${marked}">${icon('heart')}</button></article>`;
  }
  function renderRails() { Object.entries(groups).forEach(([n, ids]) => { const el = $(`#rail-${n}`); if (el) el.innerHTML = ids.map(id => gameById.get(id)).filter(Boolean).map(g => card(g, n)).join(''); }); }
  function matchingGames() {
    let list = catalog.filter(g => !disabledGames.has(g.id));
    if (groups[filter]) list = groups[filter].map(id => gameById.get(id)).filter(g => g && !disabledGames.has(g.id));
    else if (filter === 'favorites') list = list.filter(g => favorites.has(g.id));
    const t = search.value.trim().toLocaleLowerCase();
    if (t) list = list.filter(g => `${g.name} ${g.provider}`.toLocaleLowerCase().includes(t));
    return list;
  }
  function renderGrid() {
    const m = matchingGames();
    grid.innerHTML = m.map(g => card(g)).join('');
    $('#all-title').textContent = titles[filter] || titles.all;
    $('#result-count').textContent = `Showing ${m.length} of ${catalog.length} · Click a card to open`;
    const empty = $('#empty-state'); empty.hidden = m.length > 0;
    if (!m.length) {
      if (search.value.trim()) { $('#empty-title').textContent = 'No matches found'; $('#empty-text').textContent = 'Try a different game title or provider.'; }
      else if (filter === 'favorites') { $('#empty-title').textContent = 'No favorite games yet'; $('#empty-text').textContent = 'Click the heart icon on a game card to add it here.'; }
      else { $('#empty-title').textContent = 'No games available'; $('#empty-text').textContent = 'Try adjusting your search or filter.'; }
    }
    $$('[data-filter]').forEach(b => { const a = b.dataset.filter === filter; b.classList.toggle('active', a); if (b.classList.contains('category-button')) b.setAttribute('aria-pressed', String(a)); });
    $('#clear-search').hidden = !search.value;
  }
  const renderAll = () => { renderRails(); renderGrid(); };
  const scrollToGames = () => $('#all-games').scrollIntoView({ behavior:'smooth', block:'start' });
  function applyFilter(next, scroll = true) { filter = Object.prototype.hasOwnProperty.call(titles, next) ? next : 'all'; renderGrid(); if (scroll) scrollToGames(); }
  function openDrawer() { $('#drawer-backdrop').hidden = false; drawer.inert = false; drawer.setAttribute('aria-hidden','false'); drawer.classList.add('open'); menuOpen.setAttribute('aria-expanded','true'); $('#menu-close').focus(); }
  function closeDrawer() { drawer.classList.remove('open'); drawer.inert = true; drawer.setAttribute('aria-hidden','true'); $('#drawer-backdrop').hidden = true; menuOpen.setAttribute('aria-expanded','false'); }

  // ---- auth header ----
  function renderAuth() {
    const ha = $('#header-auth'), da = $('#drawer-auth');
    if (!me) {
      const html = `<button class="auth-btn ghost" type="button" data-auth="login">Sign In</button><button class="auth-btn solid" type="button" data-auth="register">Sign Up</button>`;
      ha.innerHTML = html; da.innerHTML = `<div class="drawer-auth-row">${html}</div>`;
    } else {
      const staff = me.role && me.role !== 'user';
      ha.innerHTML = `<button class="bal-chip" type="button" data-account title="USD balance"><span>USD · TOP UP</span><strong>${usd(me.tokens)}</strong></button>`
        + `<div class="user-chip"><button class="user-btn" type="button" data-account>${icon('user')}<span>Logged as <b>${esc(me.username)}</b></span></button>`
        + (staff ? `<a class="user-admin" href="/admin" target="_blank" rel="noopener" title="Admin Panel">${icon('shield')}</a>` : '')
        + `<button class="user-logout" type="button" data-logout title="Sign Out">${icon('logout')}</button></div>`;
      da.innerHTML = `<div class="drawer-auth-row in"><button class="auth-btn solid" type="button" data-account>${icon('wallet')} ${usd(me.tokens)}</button><button class="auth-btn ghost" type="button" data-logout>${icon('logout')} Sign Out</button></div>`;
    }
  }
  async function loadMe() {
    if (!getToken()) { me = null; renderAuth(); return; }
    try { const j = await api('/api/me', null, 'GET'); me = j.user; }
    catch (e) { if (e.status === 401) setToken(null); me = null; }
    renderAuth();
  }

  // ---- modals ----
  const modalBgSelectors = ['.site-header', '#drawer-backdrop', '#side-menu', 'main.main-content', '.footer', '#game-page'];
  let modalCloseTimer = null, modalClosing = false, modalLastFocus = null, modalBgState = null;
  function lockModalBackground() {
    if (modalBgState) return;
    modalBgState = modalBgSelectors.map(sel => $(sel)).filter(Boolean).map(el => {
      const prev = { el, inert: !!el.inert, ariaHidden: el.getAttribute('aria-hidden') };
      el.inert = true;
      el.setAttribute('aria-hidden', 'true');
      return prev;
    });
  }
  function unlockModalBackground() {
    if (!modalBgState) return;
    for (const s of modalBgState) {
      s.el.inert = s.inert;
      if (s.ariaHidden === null) s.el.removeAttribute('aria-hidden');
      else s.el.setAttribute('aria-hidden', s.ariaHidden);
    }
    modalBgState = null;
  }
  const getModalFocusable = box => $$('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])', box)
    .filter(el => !el.hidden && !el.closest('[hidden]') && !(el.closest('details:not([open])') && el.tagName !== 'SUMMARY') && (el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0));
  function openModal(html, wide, focusSelector) {
    clearTimeout(modalCloseTimer); modalCloseTimer = null; modalClosing = false;
    if (!modalBgState && document.activeElement instanceof HTMLElement && !modalRoot.contains(document.activeElement)) {
      modalLastFocus = document.activeElement;
    }
    lockModalBackground();
    document.body.classList.add('modal-open');
    modalRoot.innerHTML = `<div class="modal-scrim"><div class="modal-box${wide ? ' wide' : ''}" role="dialog" aria-modal="true" tabindex="-1"><button class="modal-x" type="button" data-close aria-label="Close">×</button>${html}</div></div>`;
    const scrim = modalRoot.firstElementChild;
    const box = scrim.querySelector('.modal-box');
    let downOnScrim = false;
    requestAnimationFrame(() => scrim.classList.add('show'));
    scrim.addEventListener('pointerdown', e => { downOnScrim = e.target === scrim; });
    scrim.addEventListener('click', e => {
      const shouldClose = Boolean(e.target.closest('[data-close]')) || (downOnScrim && e.target === scrim);
      downOnScrim = false;
      if (shouldClose) closeModal();
    });
    const target = (focusSelector && box.querySelector(focusSelector)) || box;
    target.focus({ preventScroll: true });
    return box;
  }
  function closeModal() {
    const scrim = modalRoot.firstElementChild;
    if (!scrim || modalClosing) return;
    modalClosing = true;
    document.body.classList.remove('modal-open');
    unlockModalBackground();
    const restore = modalLastFocus;
    modalLastFocus = null;
    if (restore && restore.isConnected && !restore.closest('[inert], [hidden]')) {
      try { restore.focus({ preventScroll: true }); } catch {}
    }
    scrim.classList.remove('show');
    modalCloseTimer = setTimeout(() => { modalRoot.innerHTML = ''; modalClosing = false; modalCloseTimer = null; }, 180);
  }

  let authConfig = null;
  function formatAuthRegNote(cfg) {
    if (!cfg) return 'New accounts receive the configured USD welcome bonus (if enabled) upon registration.';
    if (cfg.registrationOpen === false) return 'Registration is currently closed by the administrator.';
    const wb = Number(cfg.welcomeBonus);
    if (Number.isFinite(wb) && wb > 0) return `New accounts receive a ${usd(wb)} welcome bonus in dollars upon registration.`;
    return 'New accounts start with $0.00. You can add dollars in Account after signing up.';
  }

  function openAuth(mode) {
    const reg = mode === 'register';
    const box = openModal(`
      <div class="auth-head"><span class="auth-logo">AURUM</span><h2>${reg ? 'Create Account' : 'Sign In'}</h2></div>
      <div class="auth-tabs"><button type="button" data-tab="login" class="${reg ? '' : 'on'}">Sign In</button><button type="button" data-tab="register" class="${reg ? 'on' : ''}">Sign Up</button></div>
      <form class="auth-form" id="auth-form" novalidate>
        <div class="auth-err" id="auth-err" hidden></div>
        <label>Username<input name="username" required minlength="3" maxlength="20" autocomplete="username" placeholder="player"></label>
        <label class="reg-only"${reg ? '' : ' hidden'}>Email<input name="email" type="email" autocomplete="email" placeholder="you@mail.com"></label>
        <label>Password<input name="password" type="password" required minlength="6" autocomplete="${reg ? 'new-password' : 'current-password'}" placeholder="••••••"></label>
        <button class="auth-submit" type="submit">${reg ? 'Create Account' : 'Sign In'}</button>
        <p class="auth-note" id="auth-note" data-mode="${reg ? 'register' : 'login'}">${reg ? esc(formatAuthRegNote(authConfig)) : 'No account yet? Switch to the Sign Up tab.'}</p>
      </form>`, false, 'input[name="username"]');
    if (reg) {
      const noteEl = box.querySelector('#auth-note');
      api('/api/auth/config', null, 'GET').then(cfg => {
        authConfig = cfg;
        if (noteEl && noteEl.isConnected && noteEl.dataset.mode === 'register') noteEl.textContent = formatAuthRegNote(cfg);
      }).catch(() => {});
    }
    box.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => openAuth(b.dataset.tab)));
    const isValidEmail = v => /^[^\s@]+@(?:[^\s@.]+\.)+[^\s@.]{2,}$/.test(v) && v.length <= 80;
    box.querySelector('#auth-form').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target, err = box.querySelector('#auth-err'), btn = f.querySelector('.auth-submit');
      const payload = { username: f.username.value.trim(), password: f.password.value };
      if (reg) {
        const email = f.email.value.trim();
        if (email && !isValidEmail(email)) {
          err.textContent = 'Enter a valid email address (e.g. name@example.com)';
          err.hidden = false;
          f.email.focus({ preventScroll: true });
          return;
        }
        payload.email = email;
      }
      err.hidden = true; btn.disabled = true;
      try {
        const j = await api(reg ? '/api/auth/register' : '/api/auth/login', payload);
        setToken(j.token); me = j.user; renderAuth(); closeModal();
        showToast(reg ? `Account created. Welcome, ${me.username}!` : `Welcome back, ${me.username}!`);
        route();
      } catch (er) {
        err.textContent = er.message; err.hidden = false; btn.disabled = false;
        if (!box.contains(document.activeElement)) f.username.focus({ preventScroll: true });
      }
    });
  }

  // ---- cashier methods (crypto requests are reviewed by staff before credit/payout) ----
  const CRYPTO_ASSETS = [
    { code:'BTC',  name:'Bitcoin',  network:'Bitcoin network',   rate:97000, glyph:'₿', prefix:'bc1q',  hex:false, decimals:8,
      re:/^(bc1[a-z0-9]{20,60}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/, example:'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq', hint:'Bitcoin address starting with bc1q… or 1… / 3…' },
    { code:'ETH',  name:'Ethereum', network:'Ethereum · ERC-20', rate:3400,  glyph:'Ξ', prefix:'0x',    hex:true,  decimals:6,
      re:/^0x[a-fA-F0-9]{40}$/, example:'0x71C7656EC7ab88b098defB751B7401B5f6d8976F', hint:'Ethereum address: 0x followed by 40 hex characters' },
    { code:'USDT', name:'Tether',   network:'Tron · TRC-20',     rate:1,     glyph:'₮', prefix:'T',     hex:false, decimals:2,
      re:/^T[a-km-zA-HJ-NP-Z1-9]{33}$/, example:'TJRyWwFs9wTFGZgZJbracsaG2u2SWsKj9C', hint:'Tron (TRC-20) address: starts with T, 34 characters' },
    { code:'TON',  name:'Toncoin',  network:'TON network',       rate:5.4,   glyph:'◈', prefix:'UQ',    hex:false, decimals:4,
      re:/^[A-Za-z0-9_-]{48}$/, example:'UQCD39VS5jcptHL8vMjEXrzGaRcCVYto7HUn4bpAOg8xqB2N', hint:'TON address: 48 letters, digits, - or _' },
    { code:'LTC',  name:'Litecoin', network:'Litecoin network',  rate:105,   glyph:'Ł', prefix:'ltc1q', hex:false, decimals:8,
      re:/^(ltc1[a-z0-9]{20,60}|[LM][a-km-zA-HJ-NP-Z1-9]{25,34})$/, example:'ltc1qg42tkwuuxefutzxezdkdel397gfwm7zjgul4at', hint:'Litecoin address starting with ltc1q… or L… / M…' },
    { code:'SOL',  name:'Solana',   network:'Solana · SPL',      rate:190,   glyph:'◎', prefix:'',      hex:false, decimals:4,
      re:/^[1-9A-HJ-NP-Za-km-z]{32,44}$/, example:'9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM', hint:'Solana address: 32–44 base58 characters' }
  ];
  const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const prng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  function demoAddress(asset, uid) {
    const r = prng(hashStr('aurum:' + uid + ':' + asset.code));
    const chars = asset.hex ? '0123456789abcdef' : '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    const len = asset.hex ? 40 : 34;
    let s = asset.prefix;
    for (let i = 0; i < len; i++) s += chars[Math.floor(r() * chars.length)];
    return s;
  }
  function demoQrSvg(text) {
    const r = prng(hashStr('qr:' + text)), n = 21, cells = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const inFinder = (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9);
      if (!inFinder && r() < .44) cells.push(`<rect x="${x}" y="${y}" width="1" height="1"/>`);
    }
    const finder = (x, y) => `<rect x="${x}" y="${y}" width="7" height="7" fill="#211b70"/><rect x="${x + 1}" y="${y + 1}" width="5" height="5" fill="#fff"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" fill="#211b70"/>`;
    return `<svg viewBox="0 0 21 21" aria-hidden="true"><rect width="21" height="21" fill="#fff"/><g fill="#211b70">${cells.join('')}</g>${finder(0, 0)}${finder(14, 0)}${finder(0, 14)}</svg>`;
  }
  const topupMethodLabel = m => m === 'card' ? 'Bank Card' : typeof m === 'string' && m.startsWith('crypto:') ? 'Crypto · ' + m.slice(7) : 'Dollars';

  async function openAccount() {
    if (!me) { openAuth('login'); return; }
    const box = openModal(`
      <div class="acc-head"><h2>Account</h2><span class="acc-user">Logged as <b>${esc(me.username)}</b></span></div>
      <div class="acc-bal"><span>DOLLARS (USD)</span><strong id="acc-bal">${usd(me.tokens)}</strong></div>
      <div class="acc-tabs"><button type="button" data-atab="wallet" class="on">Top Up</button><button type="button" data-atab="withdraw">Withdraw</button><button type="button" data-atab="profile">Profile</button></div>
      <div class="acc-pane" id="pane-wallet">
        <h3 class="acc-sub">Payment method</h3>
        <form id="token-topup-form" class="money-form">
          <div id="pay-crypto-pane">
            <div class="coin-row" role="radiogroup" aria-label="Cryptocurrency">
              ${CRYPTO_ASSETS.map((a, i) => `<button type="button" class="coin-chip${i === 0 ? ' on' : ''}" data-coin="${a.code}" role="radio" aria-checked="${i === 0}" title="${a.name}"><span>${a.glyph}</span>${a.code}</button>`).join('')}
            </div>
            <div class="crypto-pay">
              <div class="crypto-qr" id="crypto-qr" aria-hidden="true"></div>
              <div class="crypto-pay-info">
                <span class="crypto-net"><b id="crypto-net"></b></span>
                <div class="crypto-addr"><code id="crypto-addr"></code><button type="button" id="crypto-copy" aria-label="Copy deposit address">${icon('copy')}</button></div>
                <p class="crypto-rate" id="crypto-rate"></p>
                <p class="crypto-send" id="crypto-send"></p>
              </div>
            </div>
          </div>
          <label for="token-amount">Top-up amount in USD (add to balance)</label>
          <div class="token-presets" aria-label="Quick amount presets">
            <button type="button" data-token-amount="10">+$10</button>
            <button type="button" data-token-amount="100">+$100</button>
            <button type="button" data-token-amount="500">+$500</button>
            <button type="button" data-token-amount="1000">+$1,000</button>
          </div>
          <div class="money-row"><input id="token-amount" name="amount" type="number" min="1" max="100000000" step="0.01" value="100" inputmode="decimal" required aria-describedby="token-limits"></div>
          <p id="token-limits" class="token-hint">From $1 to $100,000,000 per request. The balance is credited after the request is approved.</p>
          <button class="acc-btn green" type="submit">Top Up</button>
        </form>
        <p class="token-hint">If a game is already open, finish the current round and reopen it to refresh the in-game counter.</p>
        <div class="acc-msg" id="wallet-msg" role="status" aria-live="polite" hidden></div>
        <h3 class="acc-sub">Recent activity</h3><div id="token-history" class="tx-list"><p class="tx-empty">Loading…</p></div>
        <p class="acc-sub">Seed: <span class="mono">${esc(me.pf?.clientSeed || '—')}</span> · nonce: ${Number(me.pf?.nonce || 0)}</p>
      </div>
      <div class="acc-pane" id="pane-withdraw" hidden>
        <h3 class="acc-sub">Withdrawal method</h3>
        <form id="wd-form" class="money-form">
          <div class="coin-row" role="radiogroup" aria-label="Cryptocurrency">
            ${CRYPTO_ASSETS.map((a, i) => `<button type="button" class="coin-chip${i === 0 ? ' on' : ''}" data-wcoin="${a.code}" role="radio" aria-checked="${i === 0}" title="${a.name}"><span>${a.glyph}</span>${a.code}</button>`).join('')}
          </div>
          <label for="wd-address">Your wallet address · <span id="wd-net"></span></label>
          <div class="money-row"><input id="wd-address" name="address" type="text" autocomplete="off" spellcheck="false" required aria-describedby="wd-addr-hint"></div>
          <p id="wd-addr-hint" class="token-hint"></p>
          <label for="wd-amount">Amount in USD (from balance)</label>
          <div class="token-presets" aria-label="Quick amount presets">
            <button type="button" data-wd-amount="10">$10</button>
            <button type="button" data-wd-amount="100">$100</button>
            <button type="button" data-wd-amount="500">$500</button>
            <button type="button" data-wd-amount="1000">$1,000</button>
            <button type="button" id="wd-max">Max</button>
          </div>
          <div class="money-row"><input id="wd-amount" name="amount" type="number" min="1" max="100000000" step="0.01" value="100" inputmode="decimal" required aria-describedby="wd-limits"></div>
          <p id="wd-limits" class="token-hint">Available: <b id="wd-available">${usd(me.tokens)}</b>. The amount is held until review; rejected requests are refunded.</p>
          <button class="acc-btn green" type="submit">Request Withdrawal</button>
        </form>
        <div class="acc-msg" id="wd-msg" role="status" aria-live="polite" hidden></div>
        <h3 class="acc-sub">Recent activity</h3><div id="wd-history" class="tx-list"><p class="tx-empty">Loading…</p></div>
      </div>
      <div class="acc-pane" id="pane-profile" hidden>
        <form id="prof-form" class="prof-form" novalidate>
          <label>Email<input name="email" type="email" value="${esc(me.email || '')}" placeholder="you@mail.com"></label>
          <div class="prof-toggles"><label class="tgl"><input name="sound" type="checkbox"${me.sound ? ' checked' : ''}> Sound</label><label class="tgl"><input name="turbo" type="checkbox"${me.turbo ? ' checked' : ''}> Turbo</label></div>
          <button class="acc-btn" type="submit">Save Profile</button>
        </form>
        <div class="acc-msg" id="prof-msg" hidden></div>
        <button class="acc-logout" type="button" data-logout>${icon('logout')} Sign Out</button>
      </div>`, true);
    box.querySelectorAll('[data-atab]').forEach(b => b.addEventListener('click', () => {
      box.querySelectorAll('[data-atab]').forEach(x => x.classList.toggle('on', x === b));
      box.querySelector('#pane-wallet').hidden = b.dataset.atab !== 'wallet';
      box.querySelector('#pane-withdraw').hidden = b.dataset.atab !== 'withdraw';
      box.querySelector('#pane-profile').hidden = b.dataset.atab !== 'profile';
    }));
    const accountOwner=me.id;
    const setBal = (v, nonce) => { if(me?.id!==accountOwner)return; applySyncedBalance(v, nonce); broadcastBalance(v, nonce); refreshAvailable(); };
    const msg = (el, text, ok) => { el.textContent = text; el.className = 'acc-msg' + (ok ? ' ok' : ' bad'); el.hidden = false; };
    const balanceReady=api('/api/sim/account',null,'GET').then(j=>{applySyncedBalance(j.tokens,j.nonce);refreshAvailable();}).catch(()=>{});
    const wdAvailableEl=box.querySelector('#wd-available');
    function refreshAvailable(){ if(me?.id===accountOwner) wdAvailableEl.textContent=usd(me.tokens); }
    const STATUS_LABEL={pending:'Pending',approved:'Approved',rejected:'Rejected'};
    const history = async () => {
      try {
        const j = await api('/api/sim/cash/requests', null, 'GET');
        const reqRows = j.requests.map(r => ({ ts:r.created_at, html:(() => {
          const wd=r.kind==='withdraw', coin=String(r.method).replace('crypto:','');
          const note=r.review_note?`<p class="tx-note${r.status==='rejected'?' tx-note-bad':''}">${r.status==='rejected'?'Rejection reason: ':'Note: '}${esc(r.review_note)}</p>`:'';
          return `<div class="tx"><span class="tx-type ${wd?'tx-withdraw':'tx-deposit'}">${wd?'Withdraw':'Top up'} · ${esc(coin)}</span><span class="tx-status st-${esc(r.status)}">${STATUS_LABEL[r.status]||esc(r.status)}</span><time>${esc(new Date(r.created_at).toLocaleString('en-US'))}</time><strong class="tx-amt">${wd?'−':'+'}${usd(r.amount)}</strong>${note}</div>`;
        })() }));
        const creditRows = (j.credits||[]).map(row => ({ ts:row.created_at, html:(() => {
          const m=row.method||'card', crypto=String(m).startsWith('crypto:');
          return `<div class="tx"><span class="tx-type ${crypto?'tx-bonus':'tx-deposit'}">${esc(topupMethodLabel(m))}</span><span class="tx-status st-approved">Credited</span><time>${esc(new Date(row.created_at).toLocaleString('en-US'))}</time><strong class="tx-amt">+${usd(row.amount)}</strong></div>`;
        })() }));
        const rows = [...reqRows, ...creditRows].sort((a,b)=>b.ts-a.ts).slice(0,25).map(r=>r.html).join('');
        const html = rows || '<p class="tx-empty">No activity yet</p>';
        box.querySelector('#token-history').innerHTML = html;
        box.querySelector('#wd-history').innerHTML = html;
      } catch {
        box.querySelector('#token-history').textContent = 'History unavailable. Reopen Account to try again.';
        box.querySelector('#wd-history').textContent = 'History unavailable. Reopen Account to try again.';
      }
    };
    history();
    const pollTimer = setInterval(() => {
      if (!box.isConnected) { clearInterval(pollTimer); return; }
      history();
      api('/api/sim/account',null,'GET').then(j=>{ if(box.isConnected&&me?.id===accountOwner){applySyncedBalance(j.tokens,j.nonce);refreshAvailable();} }).catch(()=>{});
    }, 6000);
    const topupForm=box.querySelector('#token-topup-form'), amountInput=box.querySelector('#token-amount'), submitBtn=topupForm.querySelector('[type="submit"]');
    let coin=CRYPTO_ASSETS[0];
    const addrEl=box.querySelector('#crypto-addr'), netEl=box.querySelector('#crypto-net'), rateEl=box.querySelector('#crypto-rate'), sendEl=box.querySelector('#crypto-send'), qrEl=box.querySelector('#crypto-qr');
    const currentMethod=()=>'crypto:'+coin.code;
    function refreshSend(){
      const v=Number(amountInput.value)||0;
      sendEl.textContent=`You send ≈ ${(v/coin.rate).toFixed(coin.decimals)} ${coin.code}`;
      submitBtn.textContent=v>=1?`Top Up · ${usd(v)}`:'Top Up';
    }
    function refreshCrypto(){
      const addr=demoAddress(coin,accountOwner);
      netEl.textContent=coin.network;
      addrEl.textContent=addr;
      qrEl.innerHTML=demoQrSvg(addr);
      rateEl.textContent=`Test rate: 1 ${coin.code} ≈ ${usd(coin.rate)}`;
      refreshSend();
    }
    box.querySelectorAll('[data-coin]').forEach(b=>b.addEventListener('click',()=>{
      coin=CRYPTO_ASSETS.find(a=>a.code===b.dataset.coin)||CRYPTO_ASSETS[0];
      box.querySelectorAll('[data-coin]').forEach(x=>{const on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-checked',String(on));});
      refreshCrypto();
    }));
    box.querySelector('#crypto-copy').addEventListener('click',async()=>{
      const txt=addrEl.textContent;
      try{await navigator.clipboard.writeText(txt);showToast('Address copied');}
      catch{
        const ta=document.createElement('textarea');ta.value=txt;ta.style.position='fixed';ta.style.opacity='0';box.appendChild(ta);ta.select();
        try{document.execCommand('copy');showToast('Address copied');}catch{showToast('Copy failed — select the address manually');}
        ta.remove();
      }
    });
    amountInput.addEventListener('input',refreshSend);
    refreshCrypto();
    let pendingTopup=null;
    box.querySelectorAll('[data-token-amount]').forEach(b=>b.addEventListener('click',()=>{ amountInput.value=b.dataset.tokenAmount; refreshSend(); amountInput.focus(); }));
    topupForm.addEventListener('submit',async e=>{
      e.preventDefault();
      if(!topupForm.reportValidity())return;
      const amount=Number(amountInput.value),method=currentMethod();
      if(submitBtn.disabled)return;
      // Reuse the key after a lost response; retrying must not create a second request.
      if(!pendingTopup||pendingTopup.amount!==amount||pendingTopup.method!==method)pendingTopup={amount,method,requestId:Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')};
      submitBtn.disabled=true;
      try {
        await balanceReady;
        const j=await api('/api/sim/cash/topup',pendingTopup);pendingTopup=null;
        msg(box.querySelector('#wallet-msg'),j.replayed?`Request for ${usd(amount)} is already submitted — waiting for review.`:`Top-up request for ${usd(amount)} via ${topupMethodLabel(method)} submitted. The balance is credited after approval.`,true);
        history();
      } catch(er) { msg(box.querySelector('#wallet-msg'),er.message+' If the response was lost, retry the same amount without closing Account.',false); }
      finally { submitBtn.disabled=false;refreshSend(); }
    });
    // ---- withdraw ----
    const wdForm=box.querySelector('#wd-form'), wdAmount=box.querySelector('#wd-amount'), wdAddr=box.querySelector('#wd-address'), wdSubmit=wdForm.querySelector('[type="submit"]');
    let wcoin=CRYPTO_ASSETS[0], pendingWd=null;
    const wdNetEl=box.querySelector('#wd-net'), wdHintEl=box.querySelector('#wd-addr-hint');
    function refreshWd(){
      wdNetEl.textContent=wcoin.network;
      wdAddr.placeholder=wcoin.example;
      wdHintEl.textContent=wcoin.hint;
      const v=Number(wdAmount.value)||0;
      wdSubmit.textContent=v>=1?`Request Withdrawal · ${usd(v)}`:'Request Withdrawal';
    }
    box.querySelectorAll('[data-wcoin]').forEach(b=>b.addEventListener('click',()=>{
      wcoin=CRYPTO_ASSETS.find(a=>a.code===b.dataset.wcoin)||CRYPTO_ASSETS[0];
      box.querySelectorAll('[data-wcoin]').forEach(x=>{const on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-checked',String(on));});
      refreshWd();
    }));
    box.querySelectorAll('[data-wd-amount]').forEach(b=>b.addEventListener('click',()=>{ wdAmount.value=b.dataset.wdAmount; refreshWd(); wdAmount.focus(); }));
    box.querySelector('#wd-max').addEventListener('click',()=>{
      wdAmount.value=Math.max(0,Math.min(Math.floor((me?.tokens||0)*100)/100,100000000));
      refreshWd(); wdAmount.focus();
    });
    wdAmount.addEventListener('input',refreshWd);
    refreshWd();
    wdForm.addEventListener('submit',async e=>{
      e.preventDefault();
      if(!wdForm.reportValidity())return;
      const amount=Number(wdAmount.value),method='crypto:'+wcoin.code,address=wdAddr.value.trim();
      if(wdSubmit.disabled)return;
      const m=box.querySelector('#wd-msg');
      if(!wcoin.re.test(address)){msg(m,'Invalid '+wcoin.code+' wallet address. '+wcoin.hint+'.',false);wdAddr.focus();return;}
      if(me?.id===accountOwner&&amount>me.tokens){msg(m,'Amount exceeds your available balance.',false);wdAmount.focus();return;}
      if(!pendingWd||pendingWd.amount!==amount||pendingWd.method!==method||pendingWd.address!==address)pendingWd={amount,method,address,requestId:Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')};
      wdSubmit.disabled=true;
      try {
        await balanceReady;
        const j=await api('/api/sim/cash/withdraw',pendingWd);pendingWd=null;setBal(j.tokens,j.nonce);
        msg(m,j.replayed?`Request for ${usd(amount)} is already submitted — waiting for review.`:`Withdrawal request for ${usd(amount)} submitted. The amount is held until review; a rejection refunds it.`,true);
        history();
      } catch(er) { msg(m,er.message+' If the response was lost, retry the same request without closing Account.',false); }
      finally { wdSubmit.disabled=false;refreshWd(); }
    });
    box.querySelector('#prof-form').addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target, m = box.querySelector('#prof-msg');
      const email = f.email.value.trim();
      if (email && !(/^[^\s@]+@(?:[^\s@.]+\.)+[^\s@.]{2,}$/.test(email) && email.length <= 80)) {
        msg(m, 'Enter a valid email address (e.g. name@example.com)', false);
        f.email.focus({ preventScroll: true });
        return;
      }
      try { const j = await api('/api/profile', { email, sound: f.sound.checked, turbo: f.turbo.checked }); me = j.user; renderAuth(); msg(m, 'Profile saved', true); }
      catch (er) { msg(m, er.message, false); }
    });
  }

  async function logout() {
    try { await api('/api/auth/logout', {}, 'POST'); } catch {}
    setToken(null); me = null; renderAuth(); closeModal();
    if (location.hash.startsWith('#/game/')) location.hash = '';
    else if (!gamePage.hidden) leaveGame();
    showToast('Signed out');
  }

  // ---- game page router ----
  function stopFrame() { const fresh = frame.cloneNode(false); fresh.removeAttribute('src'); frame.replaceWith(fresh); frame = fresh; }
  function enterGame(game) {
    document.body.classList.add('playing'); gamePage.hidden = false; closeSupport();
    $('#gp-title').textContent = game.name; $('#gp-provider').textContent = game.provider || '';
    // The local Aviator shell uses the site's virtual-token API. Its separately sandboxed captured-client iframe never receives this context.
    window.__AURUM_GAME_CONFIG = { token:getToken(), site:location.origin, game:game.id };
    const url = gameUrl(game.id), sep = $('#gp-separate');
    if (url) sep.href = url; else sep.removeAttribute('href');
    stopFrame(); frame.src = url || 'about:blank';
    if (!url) showToast('Game unavailable: verify that the server is running');
    window.scrollTo(0, 0);
  }
  function leaveGame() { document.body.classList.remove('playing'); gamePage.hidden = true; stopFrame(); loadMe(); }
  function route() {
    const m = location.hash.match(/^#\/game\/(.+)$/);
    const id = m ? decodeURIComponent(m[1]) : null;
    const game = id && gameById.get(id);
    closeDrawer();
    if (game && !disabledGames.has(game.id)) {
      if (!getToken()) { leaveGame(); openAuth('login'); return; }
      enterGame(game);
    } else leaveGame();
  }

  function init() {
    if (!catalog.length) { grid.innerHTML = '<p>Catalog failed to load. Check catalog.js.</p>'; return; }
    renderAll(); renderAuth(); loadMe();

    document.addEventListener('click', event => {
      if (supOpen && !event.target.closest('#support-widget')) closeSupport();
      const rail = event.target.closest('[data-rail]');
      if (rail) { const el = $(`#rail-${rail.dataset.rail}`); if (el) el.scrollBy({ left:Number(rail.dataset.dir) * Math.max(el.clientWidth * .75, 320), behavior:'smooth' }); return; }
      const fav = event.target.closest('[data-favorite]');
      if (fav) {
        const id = fav.dataset.favorite; if (!gameById.has(id)) return;
        favorites.has(id) ? favorites.delete(id) : favorites.add(id);
        safeWrite(keys.favorites, [...favorites]); renderAll();
        const f = document.querySelector(`[data-favorite="${CSS.escape(id)}"]`); if (f) f.focus({ preventScroll:true });
        showToast(favorites.has(id) ? 'Added to favorites' : 'Removed from favorites'); return;
      }
      if (event.target.closest('[data-logout]')) { logout(); return; }
      if (event.target.closest('[data-account]')) { openAccount(); return; }
      const auth = event.target.closest('[data-auth]');
      if (auth) { openAuth(auth.dataset.auth); return; }
      const cat = event.target.closest('[data-filter], [data-see], [data-footer-view]');
      if (cat) { event.preventDefault(); applyFilter(cat.dataset.filter || cat.dataset.see || cat.dataset.footerView); return; }
      const dl = event.target.closest('[data-drawer-view]');
      if (dl) { closeDrawer(); applyFilter(dl.dataset.drawerView); }
    });
    menuOpen.addEventListener('click', openDrawer);
    supFab.addEventListener('click', () => { supOpen ? closeSupport() : openSupport(); });
    $('#support-close').addEventListener('click', () => { closeSupport(); supFab.focus(); });
    $('#menu-close').addEventListener('click', () => { closeDrawer(); menuOpen.focus(); });
    $('#drawer-backdrop').addEventListener('click', closeDrawer);
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (modalRoot.firstElementChild && !modalClosing) closeModal();
        else if (drawer.classList.contains('open')) { closeDrawer(); menuOpen.focus(); }
        else if (supOpen) { closeSupport(); supFab.focus(); }
        return;
      }
      if (e.key === 'Tab' && modalRoot.firstElementChild && !modalClosing) {
        const box = modalRoot.querySelector('.modal-box');
        if (!box) return;
        const list = getModalFocusable(box);
        if (!list.length) { e.preventDefault(); box.focus({ preventScroll: true }); return; }
        const first = list[0], last = list[list.length - 1];
        if (!box.contains(document.activeElement)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus({ preventScroll: true });
        } else if (e.shiftKey && (document.activeElement === first || document.activeElement === box)) {
          e.preventDefault();
          last.focus({ preventScroll: true });
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus({ preventScroll: true });
        }
      }
    });
    document.addEventListener('focusin', e => {
      if (!modalRoot.firstElementChild || modalClosing) return;
      const box = modalRoot.querySelector('.modal-box');
      if (!box || box.contains(e.target)) return;
      const list = getModalFocusable(box);
      const target = list.find(el => el.tagName === 'INPUT') || list[0] || box;
      target.focus({ preventScroll: true });
    });
    search.addEventListener('input', () => { renderGrid(); clearTimeout(searchTimer); if (search.value.trim()) searchTimer = setTimeout(scrollToGames, 600); });
    $('#search-form').addEventListener('submit', e => { e.preventDefault(); clearTimeout(searchTimer); renderGrid(); scrollToGames(); });
    $('#clear-search').addEventListener('click', () => { search.value = ''; renderGrid(); search.focus(); });
    $('#empty-reset').addEventListener('click', () => { search.value = ''; applyFilter('all', false); });
    $('#gp-back').addEventListener('click', () => { if (location.hash) location.hash = ''; else leaveGame(); });
    $('#gp-full').addEventListener('click', () => { const s = $('#gp-stage'); if (s && s.requestFullscreen) s.requestFullscreen().catch(() => showToast('Fullscreen unavailable')); else showToast('Fullscreen unavailable'); });
    window.addEventListener('message', event => {
      if (event.origin !== location.origin || !frame || event.data?.type !== 'sim-balance' || !me) return;
      let allowed = false;
      try {
        for (let w = event.source; w; w = w.parent) {
          if (w === frame.contentWindow) { allowed = true; break; }
          if (w === w.parent) break;
        }
      } catch {}
      if (!allowed) return;
      const tokens = Number(event.data.tokens);
      if (!Number.isFinite(tokens) || tokens < 0) return;
      applySyncedBalance(tokens, event.data.nonce);
    });
    window.addEventListener('hashchange', route);
    route();
  }
  init();
})();
