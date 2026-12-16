/* Server-only Wild Bounty Showdown adapter; no browser RNG, payout scaling or topup. */
(() => {
  'use strict';
  // Redirect the original analytics loader to a local no-op before it can contact a third party.
  const scriptSrc = Object.getOwnPropertyDescriptor(HTMLScriptElement.prototype, 'src');
  if (scriptSrc?.get && scriptSrc?.set) Object.defineProperty(HTMLScriptElement.prototype, 'src', {
    ...scriptSrc,
    set(value) {
      try { if (new URL(String(value), location.href).hostname === 'www.googletagmanager.com') value = '/offline/analytics-disabled.js'; } catch (_) {}
      scriptSrc.set.call(this, value);
    }
  });
  const TOKEN = 'offline-lab';
  const WBS_COINS = [0.03, 0.1, 0.3, 0.9];
  const initialBalance = 0;
  const state = { balance: initialBalance, spins: 0, id: '0', reels: null, failures: [], events: [], replies: 0, pending: null };
  const from64 = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
  const utf8 = new TextEncoder();
  const text = new TextDecoder();
  const f64 = n => { const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, n, true); return b; };
  const readFloat64 = b => new DataView(b.buffer, b.byteOffset, b.byteLength).getFloat64(0, true);
  const cat = pieces => {
    const out = new Uint8Array(pieces.reduce((n, part) => n + part.length, 0));
    let offset = 0;
    for (const part of pieces) { out.set(part, offset); offset += part.length; }
    return out;
  };
  const vint = value => {
    let n = BigInt.asUintN(64, BigInt(value)); const out = [];
    while (n >= 128n) { out.push(Number((n & 127n) | 128n)); n >>= 7n; }
    out.push(Number(n)); return new Uint8Array(out);
  };
  function readVint(bytes, offset) {
    let n = 0n, shift = 0n;
    while (offset < bytes.length && shift <= 70n) {
      const b = bytes[offset++]; n |= BigInt(b & 127) << shift;
      if (!(b & 128)) return [n, offset];
      shift += 7n;
    }
    throw new Error('Invalid local binary response.');
  }
  function parse(bytes) {
    let i = 0; const fields = [];
    while (i < bytes.length) {
      let tag; [tag, i] = readVint(bytes, i);
      const n = Number(tag >> 3n), t = Number(tag & 7n); let v;
      if (!n) throw new Error('Invalid local field.');
      if (t === 0) [v, i] = readVint(bytes, i);
      else if (t === 1 || t === 5) { const size = t === 1 ? 8 : 4; v = bytes.slice(i, i + size); i += size; }
      else if (t === 2) { let size; [size, i] = readVint(bytes, i); v = bytes.slice(i, i + Number(size)); i += Number(size); }
      else throw new Error('Unsupported local field.');
      if (i > bytes.length) throw new Error('Truncated local response.');
      fields.push({ n, t, v });
    }
    return fields;
  }
  function pack(fields) {
    const chunks = [];
    for (const { n, t, v } of fields) {
      chunks.push(vint(n * 8 + t));
      if (t === 0) chunks.push(vint(v));
      else if (t === 2) chunks.push(vint(v.length), v);
      else chunks.push(v);
    }
    return cat(chunks);
  }
  const get = (fields, n) => fields.find(f => f.n === n);
  function put(fields, n, t, v) {
    const field = get(fields, n);
    if (field) Object.assign(field, { t, v });
    else { fields.push({ n, t, v }); fields.sort((a, b) => a.n - b.n); }
  }
  // The client shuffles a response with a one-byte key from each request.
  // This handles only game 135 (sum = 9). It is transport encoding, not game math.
  function makeRng(seed) {
    let a = BigInt(seed), b = a + 1n;
    return max => {
      let x = a, y = b; a = y;
      x ^= x << 23n; x ^= x >> 17n; x ^= y; x ^= y >> 26n; b = x;
      return Number((y + x) % BigInt(max));
    };
  }
  function unshuffle(input, key) {
    const a = Array.from(input), sum = 9;
    if (a.length < 11 || a[sum % (a.length - 1)] !== key) throw new Error('Unexpected local request.');
    a.splice(sum % (a.length - 1), 1);
    const rng = makeRng(key + sum), order = new Array(a.length - 1);
    for (let i = a.length - 1; i > 0; i--) order[i - 1] = rng(i + 1);
    for (let i = 1; i < a.length; i++) { const j = order[i - 1]; [a[i], a[j]] = [a[j], a[i]]; }
    return new Uint8Array(a);
  }
  function shuffle(input, key) {
    const a = Array.from(input), sum = 9, rng = makeRng(key + sum);
    for (let i = a.length - 1; i > 0; i--) { const j = rng(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    a.splice(sum % a.length, 0, key);
    return new Uint8Array(a);
  }
  const templates = Promise.all([
    fetch('/offline/mock-data.json').then(r => { if (!r.ok) throw new Error('mock-data'); return r.json(); }),
    fetch('/offline/verify-template.json').then(r => { if (!r.ok) throw new Error('verify-template'); return r.json(); }),
    fetch('/offline/wallet-template.json').then(r => { if (!r.ok) throw new Error('wallet-template'); return r.json(); })
  ]);
  const cfg = window.__AURUM_GAME_CONFIG || {};
  const q = new URLSearchParams(location.search);
  const token = q.get('__token') || cfg.token;
  const site = cfg.site || location.origin;
  if (new URL(site, location.href).origin !== location.origin) throw Error('Wild Bounty Showdown requires same-origin wallet');
  const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (token || '') };
  const storageKey = 'wbs.intent.v1.' + (token || 'none');
  let cycle = null, cursor = 0, lastGame = null, boot = null, intent = null;
  const cache = new Map();
  try { intent = JSON.parse(sessionStorage.getItem(storageKey) || 'null'); } catch (_) {}
  const saveIntent = v => {
    intent = v;
    try { v ? sessionStorage.setItem(storageKey, JSON.stringify(v)) : sessionStorage.removeItem(storageKey); } catch (_) {}
  };
  function syncHeader(tokens, nonce) {
    try {
      if (typeof window !== 'undefined' && typeof window.__AURUM_SYNC_HEADER === 'function') window.__AURUM_SYNC_HEADER(tokens, nonce);
      else if (typeof window !== 'undefined' && window.parent && window.parent !== window) window.parent.postMessage({ type: 'sim-balance', tokens: Number(tokens), nonce }, location.origin);
    } catch (_) {}
  }
  if (typeof window !== 'undefined' && typeof window.__AURUM_ON_BALANCE_SYNC === 'function') {
    window.__AURUM_ON_BALANCE_SYNC(msg => {
      const bal = Number(msg && typeof msg === 'object' ? (msg.tokens ?? msg.balance) : msg);
      if (cycle || !Number.isFinite(bal)) return;
      state.balance = bal;
    });
  }
  async function call(path, body) {
    if (!token) throw Error('Open the game from the authorized catalog.');
    for (let attempt = 0; attempt < 3; attempt++) {
      let r;
      try { r = await fetch(path, { headers, ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}) }); }
      catch (e) { if (attempt < 2) continue; throw e; }
      if (r.status >= 500 || r.status === 429) {
        if (attempt < 2) { await new Promise(res => setTimeout(res, r.status === 429 ? (600 + attempt * 500) : 300)); continue; }
      }
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(j.message || 'Wild Bounty Showdown server ' + r.status), { status: r.status, code: j.error, balance: j.balance });
      return j;
    }
  }
  async function start() {
    if (!boot) boot = (async () => {
      const j = await call('/api/sync/start?game=15-wild-bounty-showdown');
      state.balance = j.balance;
      lastGame = j.lastGame;
      if (j.resume) {
        cycle = j.resume;
        cursor = Math.max(0, Math.min(cycle.progress || 0, cycle.result.nativeReplies.length - 1)) + 1;
        saveIntent(null);
      } else if (intent) {
        try {
          const recovered = await call('/api/sync/spin', intent);
          state.balance = recovered.balance;
          lastGame = recovered.result;
          if (recovered.pending) { cycle = recovered; cursor = 1; }
          saveIntent(null);
        } catch (e) {
          if (e && (e.code === 'insufficient_balance' || (e.status >= 400 && e.status < 500 && e.status !== 409 && e.status !== 429))) saveIntent(null);
          else throw e;
        }
      }
      state.pending = cycle;
      const resumedIdx = cycle ? Math.max(0, Math.min(cycle.progress || 0, cycle.result.nativeReplies.length - 1)) : 0;
      syncHeader(cycle?.result?.nativeReplies?.[resumedIdx]?.fields?.[14] ?? state.balance, j.nonce);
      return j;
    })();
    return boot;
  }
  function bodyBytes(body) {
    if (body instanceof ArrayBuffer) return new Uint8Array(body);
    if (ArrayBuffer.isView(body)) return new Uint8Array(body.buffer, body.byteOffset, body.byteLength);
    throw new Error('Unexpected local request format.');
  }
  const scalar = (n, t, v) => ({ n, t, v: t === 0 ? BigInt(v) : t === 1 ? f64(v) : utf8.encode(String(v)) });
  function nativeFields(f) {
    const fields = [scalar(1, 2, f.sid), scalar(2, 2, f.psid), scalar(8, 2, 'C'), scalar(9, 2, '0_C')];
    const doubles = new Set([6, 12, 13, 14, 15, 16, 17, 18, 52, 54, 115, 117]);
    const packedLists = new Set([21, 53, 104, 105, 106, 111, 112, 114]);
    for (const [k, v] of Object.entries(f)) {
      if (k === 'sid' || k === 'psid' || k === '1' || k === '2' || k === '8' || k === '9') continue;
      const n = Number(k);
      if (packedLists.has(n)) {
        fields.push({ n, t: 2, v: cat(v.map(x => vint(x === null ? -1 : x))) });
      } else if (n === 56) {
        for (const [key, count] of Object.entries(v)) {
          fields.push({ n: 56, t: 2, v: pack([{ n: 1, t: 0, v: BigInt(key) }, { n: 2, t: 0, v: BigInt(count) }]) });
        }
      } else if (n === 58) {
        fields.push(scalar(58, 2, JSON.stringify(v)));
      } else if (n === 59) {
        fields.push(scalar(59, 2, v));
      } else if (n === 101) {
        for (const w of v) {
          fields.push({
            n: 101,
            t: 2,
            v: pack([
              { n: 1, t: 0, v: BigInt(w.symbol) },
              { n: 2, t: 2, v: pack([{ n: 1, t: 2, v: cat(w.positions.map(vint)) }]) },
            ]),
          });
        }
      } else if (n === 102) {
        for (const w of v) {
          fields.push({ n: 102, t: 2, v: pack([{ n: 1, t: 0, v: BigInt(w.symbol) }, { n: 2, t: 1, v: f64(w.win) }]) });
        }
      } else if (n === 103) {
        for (const w of v) {
          fields.push({ n: 103, t: 2, v: pack([{ n: 1, t: 0, v: BigInt(w.symbol) }, { n: 2, t: 0, v: BigInt(w.ways) }]) });
        }
      } else if (n === 107 || n === 113) {
        for (const col of v) {
          fields.push({ n, t: 2, v: col.length ? pack([{ n: 1, t: 2, v: cat(col.map(vint)) }]) : new Uint8Array(0) });
        }
      } else if (n === 119) {
        const fsParts = [];
        if (v.s > 0) fsParts.push({ n: 1, t: 0, v: BigInt(v.s) });
        fsParts.push({ n: 2, t: 0, v: BigInt(v.ts) });
        if (v.as > 0) fsParts.push({ n: 3, t: 0, v: BigInt(v.as) });
        if (v.aw > 0) fsParts.push({ n: 4, t: 1, v: f64(v.aw) });
        fields.push({ n: 119, t: 2, v: pack(fsParts) });
      } else {
        fields.push(scalar(n, doubles.has(n) ? 1 : 0, typeof v === 'boolean' ? Number(v) : v));
      }
    }
    return fields;
  }
  function record(f) {
    state.balance = f[14];
    state.id = f.sid;
    state.reels = f[53];
    state.lastBet = f[15] || f[16] || 0;
    state.lastWin = f[17] || 0;
    state.replies++;
    state.events.push('reply:' + f[3] + '>' + f[4]);
    state.pending = cycle;
    syncHeader(state.balance);
  }
  function infoReply(data, input) {
    const request = bodyBytes(input), key = request[9 % (request.length - 1)];
    if (key === undefined) throw Error('Empty game info');
    const original = parse(from64(data.gameInfo)), nested = parse(get(original, 900).v);
    put(nested, 1, 1, f64(state.balance));
    let fields;
    if (cycle) {
      const resumedIdx = Math.max(0, Math.min(cycle.progress || 0, cycle.result.nativeReplies.length - 1));
      cursor = resumedIdx + 1;
      const f = cycle.result.nativeReplies[resumedIdx].fields;
      fields = nativeFields(f);
      record(f);
    } else if (lastGame?.nativeReplies?.length) {
      const last = lastGame.nativeReplies.at(-1).fields;
      const f = {
        sid: last.sid,
        psid: last.psid,
        3: 1,
        4: 1,
        5: 1,
        14: state.balance,
        21: [1, 11],
        51: last[51],
        52: last[52],
        53: last[53],
        106: last[53],
        109: 1,
        110: 1,
      };
      if (last[112]?.length) { f[111] = last[112]; f[112] = last[112]; }
      fields = nativeFields(f);
      state.id = f.sid;
      state.reels = f[53];
    } else {
      fields = original.filter(f => f.n !== 900);
      put(fields, 14, 1, f64(state.balance));
      put(fields, 109, 0, 1n);
      put(fields, 110, 0, 1n);
    }
    fields.push({ n: 900, t: 2, v: pack(nested) });
    fields.sort((a, b) => a.n - b.n);
    return shuffle(pack(fields), key);
  }
  function lowBalanceReply(key, bet, msg) {
    syncHeader(state.balance);
    if (typeof document === 'undefined' || !document.getElementById('aurum-low-balance-modal')) {
      window.__AURUM_SHOW_LOW_BALANCE({ game: '15-wild-bounty-showdown', balance: state.balance, bet, message: msg, onTopup: 'reload' });
    }
    return shuffle(pack([{ n: 999, t: 2, v: pack([scalar(1, 2, '3200'), scalar(2, 2, msg || 'Insufficient balance'), scalar(3, 2, ''), scalar(4, 0, 1n)]) }]), key);
  }
  if (typeof window !== 'undefined' && typeof document !== 'undefined' && typeof MutationObserver === 'function') {
    let pgObsStarted = false;
    const watchOverlay = () => {
      if (pgObsStarted || !document.documentElement) return;
      pgObsStarted = true;
      const check = () => {
        if (typeof window.__AURUM_SHOW_LOW_BALANCE !== 'function') return;
        const alert = document.querySelector('#game-overlay .slot_alert');
        if (!alert || alert.dataset.aurumBusy === '1') return;
        const holder = alert.closest('.alert_holder') || alert;
        const st = typeof getComputedStyle === 'function' ? getComputedStyle(holder) : null;
        if (st && (st.display === 'none' || st.visibility === 'hidden' || st.opacity === '0')) return;
        if (!/insufficient/i.test(alert.textContent || '')) return;
        alert.dataset.aurumBusy = '1';
        holder.style.opacity = '0';
        holder.style.pointerEvents = 'none';
        const btn = alert.querySelector('.btn_content .button, .button, button');
        if (btn) setTimeout(() => { try { btn.click(); } catch (_) {} setTimeout(() => { try { holder.style.opacity = ''; holder.style.pointerEvents = ''; delete alert.dataset.aurumBusy; } catch (_) {} }, 150); }, 0);
        else setTimeout(() => { try { delete alert.dataset.aurumBusy; } catch (_) {} }, 150);
        syncHeader(state.balance);
        if (!document.getElementById('aurum-low-balance-modal')) {
          window.__AURUM_SHOW_LOW_BALANCE({ game: '15-wild-bounty-showdown', balance: state.balance, bet: state.lastBet || undefined, onTopup: 'reload' });
        }
      };
      const obs = new MutationObserver(check);
      obs.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
    };
    if (document.documentElement) watchOverlay();
    else if (typeof document.addEventListener === 'function') document.addEventListener('DOMContentLoaded', watchOverlay, { once: true });
  }
  async function spinReply(data, input) {
    const request = bodyBytes(input), key = request[9 % (request.length - 1)];
    if (key === undefined) throw Error('Empty spin');
    const decoded = unshuffle(request, key), signature = Array.from(decoded).join(','), query = parse(decoded);
    if (cache.has(signature)) return shuffle(pack(nativeFields(cache.get(signature))), key);
    const fb = get(query, 24);
    if (fb && Number(fb.v) > 0) throw Error('Wild Bounty Showdown does not support feature buy');
    let f;
    if (cycle) {
      const step = cursor;
      if (step >= cycle.result.nativeReplies.length) throw Error('Wild Bounty Showdown cycle exhausted');
      const saved = await call('/api/sync/wbs/step', { id: cycle.id, step });
      f = saved.result.nativeReplies[step].fields;
      cursor++;
      lastGame = saved.result;
      if (cursor >= saved.result.nativeReplies.length) cycle = null;
      else cycle = saved;
    } else {
      const c = get(query, 21), l = get(query, 22);
      if (!c || !l || c.t !== 1 || l.t !== 0) throw Error('Missing or invalid Wild Bounty Showdown stake');
      const coin = readFloat64(c.v), level = Number(l.v);
      if (!WBS_COINS.includes(coin) || !Number.isInteger(level) || level < 1 || level > 10) {
        throw Error('Unsupported Wild Bounty Showdown stake');
      }
      const bet = Math.round(coin * level * 2000) / 100;
      const hasLowUI = typeof window !== 'undefined' && typeof window.__AURUM_SHOW_LOW_BALANCE === 'function';
      if (hasLowUI && state.balance < bet) return lowBalanceReply(key, bet);
      if (!intent) saveIntent({ game: '15-wild-bounty-showdown', coin, level, bet, requestId: crypto.randomUUID() });
      let j;
      try { j = await call('/api/sync/spin', intent); }
      catch (e) {
        if (e && (e.code === 'insufficient_balance' || (e.status >= 400 && e.status < 500 && e.status !== 409 && e.status !== 429))) saveIntent(null);
        if (hasLowUI && e && e.code === 'insufficient_balance' && Number.isFinite(Number(e.balance))) {
          state.balance = Number(e.balance);
          return lowBalanceReply(key, bet, e.message);
        }
        throw e;
      }
      f = j.result.nativeReplies[0].fields;
      state.spins++;
      lastGame = j.result;
      cycle = j.pending ? j : null;
      cursor = 1;
      saveIntent(null);
    }
    record(f);
    cache.set(signature, f);
    if (cache.size > 64) cache.delete(cache.keys().next().value);
    return shuffle(pack(nativeFields(f)), key);
  }
  async function verifyReply(data, template) {
    if (!window.crypto?.subtle) throw new Error('Web Crypto is required. Open using localhost in Chrome or Edge.');
    const reply = JSON.parse(JSON.stringify(template));
    // The client checks a host-bound value. Build it from the dummy token and its
    // own public client constant; no live or captured session credentials are used.
    const key = await crypto.subtle.importKey('raw', from64(data.clientHmacKey), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const digest = await crypto.subtle.sign('HMAC', key, utf8.encode(location.host + '135' + TOKEN + TOKEN));
    reply.dt.ioph = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('').slice(0, 16);
    return reply;
  }
  async function handle(path, body) {
    const [data, verify, wallet] = await templates;
    await start();
    if (/\/verifySession$/i.test(path)) return { value: await verifyReply(data, verify), type: 'json' };
    if (/\/GameName\/Get$/i.test(path)) return { value: { dt: { 135: 'Wild Bounty Showdown' }, err: null }, type: 'json' };
    if (/\/GetByResourcesTypeIds$/i.test(path)) return { value: { dt: [], err: null }, type: 'json' };
    if (/\/GameWallet\/Get$/i.test(path)) {
      const reply = JSON.parse(JSON.stringify(wallet));
      reply.dt.tb = reply.dt.cb = reply.dt.ch.cb = state.balance;
      return { value: reply, type: 'json' };
    }
    if (/\/ServerManager\/RefreshWallet$/i.test(path)) return { value: { dt: true, err: null }, type: 'json' };
    if (/\/GameRule\/Get$/i.test(path)) return { value: { dt: { rtp: { Default: { min: 96.75, max: 96.75 } }, grtpi: [], ows: { itare: false, tart: 0, igare: false, gart: 0 }, jws: null }, err: null }, type: 'json' };
    // No fake provider history: authoritative local cycles live in sim_spins.
    if (/\/BetSummary\/Get$/i.test(path)) return { value: { dt: { lut: 0, bs: null }, err: null }, type: 'json' };
    if (/\/BetHistory\/Get$/i.test(path)) return { value: { dt: { bh: [] }, err: null }, type: 'json' };
    if (/\/wild-bounty-sd\/v\d+\/GameInfo\/Get$/i.test(path)) return { value: infoReply(data, body), type: 'binary' };
    if (/\/wild-bounty-sd\/v\d+\/Spin$/i.test(path)) return { value: await spinReply(data, body), type: 'binary' };
    throw new Error('Local test does not implement ' + path);
  }
  let responseQueue = Promise.resolve();
  const proto = XMLHttpRequest.prototype;
  const nativeOpen = proto.open, nativeSend = proto.send, nativeAbort = proto.abort;
  const nativeHeader = proto.getResponseHeader, nativeHeaders = proto.getAllResponseHeaders;
  const simulatedProps = ['readyState', 'status', 'statusText', 'response', 'responseText', 'responseURL'];
  proto.open = function(method, url, ...rest) {
    if (this.__visualLab) { for (const name of simulatedProps) { try { delete this[name]; } catch (_) {} } }
    this.__visualLab = null;
    // Extract the public asset/API path even when the stock client constructs an
    // invalid host such as api.0.0.1 from a numeric loopback address.
    const raw = String(url);
    let parsed; try { parsed = new URL(raw, location.href); } catch (_) {}
    const fallback = raw.match(/^https?:\/\/[^/]+(\/(?:web-api|game-api|135|shared|loader)\/[^?#]*)/i);
    const pathname = parsed?.pathname || fallback?.[1] || '';
    if ((/^\/(web-api|game-api)\//i).test(pathname)) {
      this.__visualLab = { path: pathname, ready: false, cancelled: false, type: '' };
      // Native XHR stays same-origin, but send() below never goes to a server.
      return nativeOpen.call(this, method, '/offline/no-network', ...rest);
    }
    if ((/^\/(135|shared|loader)\//i).test(pathname) && /^https?:/i.test(raw)) {
      // Public static resources are reproduced byte-for-byte on this computer.
      // Drop provider signing queries; the local server does not require them.
      return nativeOpen.call(this, method, pathname, ...rest);
    }
    return nativeOpen.call(this, method, url, ...rest);
  };
  proto.getResponseHeader = function(name) {
    const m = this.__visualLab;
    if (!m) return nativeHeader.call(this, name);
    if (!m.ready) return null;
    if (String(name).toLowerCase() === 'content-type') return m.type;
    return null;
  };
  proto.getAllResponseHeaders = function() {
    const m = this.__visualLab;
    if (!m) return nativeHeaders.call(this);
    return m.ready ? `content-type: ${m.type}\r\n` : '';
  };
  proto.abort = function() {
    if (this.__visualLab) { this.__visualLab.cancelled = true; return; }
    return nativeAbort.call(this);
  };
  proto.send = function(body) {
    const m = this.__visualLab;
    if (!m) return nativeSend.apply(this, arguments);
    const xhr = this;
    const work = responseQueue.then(() => handle(m.path, body));
    responseQueue = work.catch(() => {});
    work.then(result => {
      if (m.cancelled || xhr.__visualLab !== m) return;
      const type = result.type === 'binary' ? 'application/octet-stream' : 'application/json';
      const bytes = result.type === 'binary' ? result.value : utf8.encode(JSON.stringify(result.value));
      const raw = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
      const string = result.type === 'json' ? text.decode(bytes) : '';
      const response = xhr.responseType === 'arraybuffer' ? raw : xhr.responseType === 'json' ? result.value : string;
      for (const [name, value] of Object.entries({ readyState: 4, status: 200, statusText: 'OK', response, responseText: string, responseURL: location.origin + m.path })) {
        Object.defineProperty(xhr, name, { configurable: true, enumerable: true, get: () => value });
      }
      m.type = type; m.ready = true;
      xhr.dispatchEvent(new Event('readystatechange'));
      xhr.dispatchEvent(new ProgressEvent('load', { lengthComputable: true, loaded: bytes.length, total: bytes.length }));
      xhr.dispatchEvent(new ProgressEvent('loadend', { lengthComputable: true, loaded: bytes.length, total: bytes.length }));
    }).catch(error => {
      if (m.cancelled) return;
      if (error && error.__aurumLowBalance && typeof window.__AURUM_SHOW_LOW_BALANCE === 'function') {
        window.__AURUM_SHOW_LOW_BALANCE({ game: error.game || '15-wild-bounty-showdown', balance: error.balance, bet: error.bet, message: error.message, onTopup: 'reload' });
        xhr.dispatchEvent(new ProgressEvent('error'));
        xhr.dispatchEvent(new ProgressEvent('loadend'));
        return;
      }
      state.failures.push(String(error?.message || error));
      console.error('[Wild Bounty Showdown server]', error);
      if (!document.getElementById('wbs-server-error')) {
        const el = document.createElement('div');
        el.id = 'wbs-server-error';
        el.style = 'position:fixed;inset:20% 10%;z-index:99999;background:#211b1b;color:white;padding:32px;font:18px sans-serif';
        el.textContent = 'Wild Bounty Showdown: ' + String(error.message || error) + ' — please refresh the page. Your bet will not be charged twice.';
        document.body.append ? document.body.append(el) : document.body.appendChild(el);
      }
      xhr.dispatchEvent(new ProgressEvent('error'));
      xhr.dispatchEvent(new ProgressEvent('loadend'));
    });
  };
  window.__wildBountyVisualLab = Object.freeze({
    getState: () => ({ balance: state.balance, spins: state.spins, lastBet: state.lastBet, lastWin: state.lastWin, replies: state.replies, pending: !!state.pending, events: state.events.slice(), failures: state.failures.slice() }),
    note: 'Server virtual-token model; analytically calibrated probabilities (RTP ~96.75%), not provider RNG.'
  });
})();
