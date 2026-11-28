export const S = {
  user: null, games: [], live: [], stats: null,
  route: '/', params: {}, soundOn: true,
  _subs: [],
};

export function subscribe(fn) { S._subs.push(fn); }
export function emit() { for (const fn of S._subs) fn(); }

export function setUser(u) { S.user = u; if (u) S.soundOn = u.sound; emit(); }

const TOKEN_KEY = 'aurum_token';
export function getToken() { return localStorage.getItem(TOKEN_KEY); }
export function setToken(t) { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); }

export async function api(path, body, method = 'POST') {
  const headers = { 'Content-Type': 'application/json' };
  const t = getToken();
  if (t) headers.Authorization = 'Bearer ' + t;
  const r = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  let j = {};
  try { j = await r.json(); } catch {}
  if (!r.ok) { const e = new Error(j.message || j.error || 'Ошибка запроса'); e.code = j.error; e.status = r.status; throw e; }
  return j;
}

export const fmt = n => (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fmtInt = n => (Number(n) || 0).toLocaleString('ru-RU');
export const fmtX = n => '×' + (Number(n) || 0).toLocaleString('ru-RU', { maximumFractionDigits: 2 });
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmtDate = ts => new Date(ts).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });

const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  wallet: '<path d="M3 7a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M16 12h4"/><path d="M3 9h18"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>',
  flask: '<path d="M9 3h6"/><path d="M10 3v6l-5.5 9.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3"/><path d="M7.5 15h9"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  volume: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>',
  volumeX: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/>',
  play: '<path d="M7 4.5v15l13-7.5z" fill="currentColor" stroke="none"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.2 6-5.5-3-5.5 3 1.2-6L3.2 9.4l6.1-.8z"/>',
  flame: '<path d="M12 3c1 3-2 4.5-2 7a4 4 0 0 0 8 .5C18 8 14 6 12 3z"/><path d="M12 21a6 6 0 0 1-6-6c0-2 1-3.5 2-4.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  chevronL: '<path d="m15 6-6 6 6 6"/>', chevronR: '<path d="m9 6 6 6-6 6"/>', chevronD: '<path d="m6 9 6 6 6-6"/>',
  x: '<path d="M6 6l12 12"/><path d="M18 6 6 18"/>',
  plus: '<path d="M12 5v14"/><path d="M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/>',
  zap: '<path d="M13 2 4 14h6l-1 8 9-12h-6z"/>',
  repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
  shield: '<path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6z"/><path d="m9 12 2 2 4-4"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/><path d="M6 15h4"/>',
  bitcoin: '<circle cx="12" cy="12" r="9"/><path d="M9.5 7.5h4a2 2 0 0 1 0 4h-4zM9.5 11.5h4.5a2 2 0 0 1 0 4h-4.5zM11 6v1.5M11 16.5V18M13 6v1.5M13 16.5V18"/>',
  bank: '<path d="M3 9 12 4l9 5"/><path d="M4 9v10M20 9v10M8 12v4M12 12v4M16 12v4"/><path d="M2 21h20"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  trophy: '<path d="M8 21h8"/><path d="M12 17v4"/><path d="M7 4h10v6a5 5 0 0 1-10 0z"/><path d="M7 6H4a2 2 0 0 0 2 4h1M17 6h3a2 2 0 0 1-2 4h-1"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 15v3M12 10v8M17 6v12"/>',
  dice: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="8.5" r="1.2" fill="currentColor"/><circle cx="8.5" cy="15.5" r="1.2" fill="currentColor"/>',
  coins: '<circle cx="9" cy="9" r="6"/><path d="M14.5 5.5a6 6 0 1 1-9 9"/><path d="M9 7v4M7 9h4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 7 10 7 10-7"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/><path d="M12 8v4l3 2"/>',
  sparkles: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9z"/>',
  arrowRight: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
  stop: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
  gift: '<rect x="3" y="8" width="18" height="4"/><path d="M5 12v9h14v-9"/><path d="M12 8v13"/><path d="M12 8c-2 0-4-1-4-3s3-2 4 3c1-5 4-4 4-3s-2 3-4 3z"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
};

export function icon(name, size = 20, cls = '') {
  return `<svg class="ic ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

export function toast(msg, type = 'info', ms = 3200) {
  const root = document.getElementById('toast-root');
  const el = document.createElement('div');
  el.className = 'toast toast-' + type;
  el.innerHTML = icon(type === 'success' ? 'check' : type === 'error' ? 'x' : type === 'win' ? 'trophy' : 'info', 18) + `<span>${esc(msg)}</span>`;
  root.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 300); }, ms);
}

export function openModal(html, opts = {}) {
  const root = document.getElementById('modal-root');
  root.innerHTML = `<div class="modal-scrim ${opts.wide ? 'wide' : ''}"><div class="modal ${opts.cls || ''}" role="dialog">${opts.hideClose ? '' : `<button class="modal-x" data-close>${icon('x', 20)}</button>`}${html}</div></div>`;
  const scrim = root.firstElementChild;
  requestAnimationFrame(() => scrim.classList.add('show'));
  scrim.addEventListener('click', e => { if (e.target === scrim || e.target.closest('[data-close]')) closeModal(); });
  return scrim.querySelector('.modal');
}
export function closeModal() {
  const root = document.getElementById('modal-root');
  const scrim = root.firstElementChild;
  if (!scrim) return;
  scrim.classList.remove('show');
  setTimeout(() => { root.innerHTML = ''; }, 200);
}

export function countUp(el, to, { prefix = '', suffix = '', dur = 700, decimals = 2 } = {}) {
  const from = Number(el.dataset.val || 0);
  const t0 = Date.now();
  if (el._cuTimer) clearTimeout(el._cuTimer);
  const render = v => { el.textContent = prefix + v.toLocaleString('ru-RU', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix; };
  function step() {
    const p = Math.min(1, (Date.now() - t0) / dur);
    const e = 1 - Math.pow(1 - p, 3);
    render(from + (to - from) * e);
    if (p < 1) el._cuTimer = setTimeout(step, 30);
    else { el.dataset.val = to; el._cuTimer = null; }
  }
  step();
}

let AC = null, master = null;
function ctx() {
  if (!AC) {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain();
    master.gain.value = 0.5;
    master.connect(AC.destination);
  }
  if (AC.state === 'suspended') AC.resume();
  return AC;
}
export function setMuted(m) { S.soundOn = !m; if (master) master.gain.value = m ? 0 : 0.5; }
function tone(freq, dur, type = 'sine', vol = 0.3, delay = 0, slide = 0) {
  if (!S.soundOn) return;
  const ac = ctx();
  const t = ac.currentTime + delay;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master);
  o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.2, delay = 0, hp = 800) {
  if (!S.soundOn) return;
  const ac = ctx();
  const t = ac.currentTime + delay;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buf;
  const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
  const g = ac.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t);
}
export const sfx = {
  click: () => tone(660, 0.06, 'triangle', 0.15),
  hover: () => {},
  spin: () => { noise(0.35, 0.12, 0, 400); tone(180, 0.3, 'sawtooth', 0.08, 0, 120); },
  stop: i => { tone(140 + i * 20, 0.12, 'square', 0.18); noise(0.06, 0.1, 0, 1200); },
  tick: () => tone(1200, 0.03, 'square', 0.05),
  win: tier => { const base = [523, 659, 784, 1046]; const n = Math.min(4, 2 + tier); for (let i = 0; i < n; i++) tone(base[i % 4] * (i >= 4 ? 2 : 1), 0.18, 'triangle', 0.22, i * 0.07); },
  bigwin: () => { const seq = [523, 659, 784, 1046, 1318, 1568]; seq.forEach((f, i) => tone(f, 0.3, 'triangle', 0.25, i * 0.09)); noise(0.6, 0.08, 0.1, 2000); },
  coin: () => { tone(1568, 0.08, 'square', 0.12); tone(2093, 0.1, 'square', 0.1, 0.05); },
  deposit: () => { tone(784, 0.12, 'triangle', 0.2); tone(1046, 0.16, 'triangle', 0.2, 0.1); },
  error: () => tone(180, 0.25, 'sawtooth', 0.2, 0, -60),
  fs: () => { [659, 784, 988, 1318].forEach((f, i) => tone(f, 0.25, 'triangle', 0.22, i * 0.1)); },
};

export const ASSET_V = '4';

export function symbolHTML(sym, cls = '') {
  if (sym === 'wild') return `<div class="sym sym-wild ${cls}"><svg viewBox="0 0 120 76" aria-hidden="true"><rect x="3" y="3" width="114" height="70" rx="14" fill="#2a1806" stroke="#f0b429" stroke-width="3.5"/><rect x="9" y="9" width="102" height="58" rx="10" fill="none" stroke="rgba(255,215,106,.4)" stroke-width="1.5"/><rect x="12" y="12" width="96" height="24" rx="8" fill="rgba(255,255,255,.09)"/><text x="60" y="40" text-anchor="middle" dominant-baseline="central" font-family="Unbounded, Manrope, sans-serif" font-weight="900" font-size="27" letter-spacing="2" fill="#ffd76a" stroke="#8a5a10" stroke-width="1" paint-order="stroke">WILD</text></svg></div>`;
  const meta = window.__symMeta?.[sym];
  const img = meta?.img;
  if (!img) return `<div class="sym sym-fallback ${cls}">${esc(sym)}</div>`;
  return `<div class="sym ${cls}"><img src="${img}?v=${ASSET_V}" alt="" draggable="false" loading="lazy"></div>`;
}

export function buildSymMeta(games) {
  window.__symMeta = {};
  for (const g of games) for (const s of g.symbols) window.__symMeta[s.id] = s;
}
