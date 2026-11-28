/* AURUM sync: кошелёк сайта через /api/sync (демо-привязка баланса к игре). */
const AURUM_MULT=1;
const AURUM=(()=>{const AURUM_FETCH=window.fetch.bind(window),q=new URLSearchParams(location.search),cfg=window.__AURUM_GAME_CONFIG||{},token=q.get('__token')||cfg.token,site=q.get('__site')||cfg.site,game=q.get('__game')||cfg.game||'';
if(!token||!site)return null;let lastId=null,acc=0,K=1,O=null,FAIL=null,LIVE=false;
const H={'Content-Type':'application/json','Authorization':'Bearer '+token};
const toR=v=>Math.round((v/AURUM_MULT+Number.EPSILON)*100)/100;
const fromR=v=>Math.round(v*AURUM_MULT*100)/100;
async function call(path,body){try{const r=await AURUM_FETCH(site+path,body?{method:'POST',headers:H,body:JSON.stringify(body)}:{headers:H});if(!r.ok){FAIL=r.status;return null}return await r.json()}catch(e){FAIL='net';return null}}
async function callRetry(path,body,retryNet=true){let j=await call(path,body);if(j==null&&((retryNet&&FAIL==='net')||FAIL===429)){await new Promise(r=>setTimeout(r,FAIL===429?1000:400));j=await call(path,body)}return j}
async function send(id,win){try{const j=await callRetry('/api/sync/settle',{id,win:toR(win)});if(!j&&LIVE)console.warn('[offline-bridge] settle failed: '+String(FAIL));return j&&typeof j.balance==='number'?fromR(j.balance):null}catch(e){console.warn('[offline-bridge] settle error: '+(e&&e.message||e));return null}}
return{k:()=>K,outcome:()=>O,async start(){const j=await callRetry('/api/sync/start?game='+encodeURIComponent(game));if(j)LIVE=true;if(j&&typeof j.k==='number'&&j.k>0)K=j.k;if(j)O={win:j.win!=null?fromR(j.win):0,fs:!!j.fs};return j&&typeof j.balance==='number'?fromR(j.balance):null},
async topup(def){try{const j=await call('/api/sync/topup',{amount:toR(def)});if(!j&&LIVE)console.warn('[offline-bridge] topup failed: '+String(FAIL));return j&&typeof j.balance==='number'?fromR(j.balance):null}catch(e){return null}},
async spin(bet){acc=0;let j=null;try{j=await callRetry('/api/sync/spin',{game,bet:toR(bet)},false)}catch(e){FAIL='net'}if(!j){O=null;if(LIVE)console.warn('[offline-bridge] spin failed: '+String(FAIL));return null}if(j&&j.error)console.warn('[offline-bridge] sync error: '+(j.message||JSON.stringify(j.error)));lastId=j&&j.id!=null?j.id:null;if(j&&typeof j.k==='number'&&j.k>0)K=j.k;if(j)O={win:j.win!=null?fromR(j.win):0,fs:!!j.fs};return j&&typeof j.balance==='number'?fromR(j.balance):null},
async settle(win){if(lastId==null)return null;acc=Math.round((acc+win)*100)/100;return send(lastId,acc)},
async settleAbs(win){if(lastId==null)return null;acc=win;return send(lastId,acc)}}})();
/* Wild Bounty Showdown visual research adapter.
   Everything here is fictitious and local: no real session, no money, no RTP.
   The original game's engine and visual files are left separate and unchanged. */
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
  const initialBalance = 100000;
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
  // This handles only game 135. It is transport encoding, not game math.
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
  function amount(n) { return n.toFixed(2).replace(/0$/, ''); }
  function cents(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }
  function bodyBytes(body) {
    if (body instanceof ArrayBuffer) return new Uint8Array(body);
    if (ArrayBuffer.isView(body)) return new Uint8Array(body.buffer, body.byteOffset, body.byteLength);
    throw new Error('Unexpected local request format.');
  }
  function infoReply(data, input) {
    const request = bodyBytes(input), key = request[9 % (request.length - 1)], fields = parse(from64(data.gameInfo));
    if (key === undefined) throw new Error('Empty local game-info request.');
    put(fields, 1, 2, utf8.encode(state.id)); put(fields, 2, 2, utf8.encode(state.id));
    put(fields, 14, 1, f64(state.balance));
    if (state.reels) put(fields, 53, 2, new Uint8Array(state.reels));
    const info = get(fields, 900);
    if (info) { const nested = parse(info.v); put(nested, 1, 1, f64(state.balance)); info.v = pack(nested); }
    return shuffle(pack(fields), key);
  }
  async function spinReply(data, input) {
    const request = bodyBytes(input), key = request[9 % (request.length - 1)];
    if (key === undefined) throw new Error('Empty local spin request.');
    const query = parse(unshuffle(request, key));
    const c = get(query, 21), l = get(query, 22);
    const coin = c ? readFloat64(c.v) : 0.3, level = l ? Number(l.v) : 2;
    if (!Number.isFinite(coin) || coin <= 0 || coin > 100000 || !Number.isInteger(level) || level < 1 || level > 10) throw new Error('Unsupported local test stake.');
    const bet = cents(coin * level * 20), pending = state.pending, phase = pending ? pending.phase : 0;
    if (pending && (bet !== pending.bet || coin !== pending.coin || level !== pending.level)) throw new Error('Unexpected stake during the test cascade.');
    if (!pending && state.balance < bet) { state.balance = (AURUM ? await AURUM.topup(initialBalance) : null) ?? initialBalance; state.events.push('balance-reset'); }
    const before = state.balance, count = phase ? state.spins : ++state.spins;
    // Фаза C: серверный спин (только фаза 0), сценарий и масштаб диктует серверный исход.
    if (AURUM && !pending) await AURUM.spin(bet);
    const o = AURUM ? AURUM.outcome() : null;
    let scenario;
    if (pending) scenario = pending.scenario;
    else if (o) {
      if (!(o.win > 0)) scenario = 'loss';
      else scenario = Math.abs(Math.log(o.win / (3 * bet))) <= Math.abs(Math.log(o.win / (0.85 * bet))) ? 'single' : 'double';
    } else scenario = pickScene([[.22,'single'],[.12,'double']]);
    const ending = phase > 0 && (scenario === 'single' || phase === 3);
    const middle = phase === 2 && scenario === 'double';
    let _k=(AURUM?AURUM.k():1);
    if (o && o.win > 0 && scenario !== 'loss') _k = scenario === 'single' ? o.win / (3 * bet) : o.win / (0.85 * bet);
    const stepWin = ending || scenario === 'loss' ? 0 : scenario === 'single' ? cents(3 * bet * _k) : middle ? cents(0.6 * bet * _k) : cents(0.25 * bet * _k);
    const totalWin = cents((pending ? pending.total : 0) + stepWin);
    const afterBet = phase ? before : cents(before - bet), after = cents(afterBet + stepWin);
    const template = scenario === 'loss' ? data.losses[(count - 1) % data.losses.length] : scenario === 'single' ? (ending ? data.winEnd : data.winStart) : (ending ? data.cascadeEnd : middle ? data.cascadeMiddle : data.cascadeStart);
    const fields = parse(from64(template));
    const id = (9000000000000000000n + BigInt(++state.replies)).toString();
    put(fields,1,2,utf8.encode(id)); put(fields,2,2,utf8.encode(pending ? pending.parent : id));
    for (const [n,value] of [[12,before],[13,afterBet],[14,after],[16,bet],[52,coin]]) put(fields,n,1,f64(value));
    put(fields,51,0,BigInt(level));
    if (!phase) put(fields,15,1,f64(bet));
    if (!ending) put(fields,18,1,f64(cents(stepWin - (phase ? 0 : bet))));
    if (scenario !== 'loss') { put(fields,6,1,f64(totalWin)); put(fields,115,1,f64(totalWin)); }
    if (stepWin) {
      put(fields,17,1,f64(stepWin)); put(fields,54,1,f64(stepWin));
      const baseWin = middle ? cents(stepWin / 2) : stepWin;
      put(fields,117,1,f64(baseWin));
      for (const f of fields.filter(x => x.n === 102)) { const nested=parse(f.v); put(nested,2,1,f64(baseWin)); f.v=pack(nested); }
    }
    const reels=Array.from(get(fields,53).v);
    const report=text.decode(get(fields,59).v).replace(/#MV#[^#]+/g,'#MV#'+amount(bet)).replace(/#MG#[^#]+/g,'#MG#'+amount(stepWin));
    put(fields,59,2,utf8.encode(report));
    state.balance=after; state.id=id; state.reels=reels; state.lastBet=bet; state.lastWin=totalWin;
    if (AURUM) { const _s = await AURUM.settleAbs(totalWin); if (_s != null) state.balance = _s; }
    if (ending) { state.pending=null; state.events.push(`spin:${count}:test-cascade-end`); }
    else if (middle) { state.pending={...pending,total:totalWin,phase:3}; state.events.push(`spin:${count}:test-cascade-win`); }
    else if (scenario !== 'loss') { state.pending={parent:id,bet,coin,level,total:totalWin,scenario,phase:2}; state.events.push(`spin:${count}:test-win-start`); }
    else state.events.push(`spin:${count}:test-loss`);
    return shuffle(pack(fields),key);
  }
  async function verifyReply(data, template) {
    if (!window.crypto?.subtle) throw new Error('Web Crypto is required. Open using localhost in Chrome or Edge.');
    const reply = JSON.parse(JSON.stringify(template));
    // The client checks a host-bound value. Build it from the dummy token and its
    // own public client constant; no live or captured session credentials are used.
    const key = await crypto.subtle.importKey('raw', from64(data.clientHmacKey), { name:'HMAC', hash:'SHA-256' }, false, ['sign']);
    const digest = await crypto.subtle.sign('HMAC', key, utf8.encode(location.host + '135' + TOKEN + TOKEN));
    reply.dt.ioph = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2,'0')).join('').slice(0,16);
    return reply;
  }
  async function handle(path, body) {
    const [data, verify, wallet] = await templates;
    if (AURUM && !AURUM.booted) { AURUM.booted = true; const _b = await AURUM.start(); if (_b != null) state.balance = _b; }
    if (/\/verifySession$/i.test(path)) return { value: await verifyReply(data, verify), type:'json' };
    if (/\/GameName\/Get$/i.test(path)) return { value:{ dt:{ 135:'Wild Bounty Showdown' }, err:null }, type:'json' };
    if (/\/GetByResourcesTypeIds$/i.test(path)) return { value:{ dt:[], err:null }, type:'json' };
    if (/\/GameWallet\/Get$/i.test(path)) {
      const reply = JSON.parse(JSON.stringify(wallet));
      reply.dt.tb = reply.dt.cb = reply.dt.ch.cb = state.balance;
      return { value:reply, type:'json' };
    }
    if (/\/ServerManager\/RefreshWallet$/i.test(path)) return { value:{ dt:true, err:null }, type:'json' };
    if (/\/GameRule\/Get$/i.test(path)) return { value:{ dt:{ rtp:{ Default:{ min:0, max:0 } }, grtpi:[], ows:{ itare:false, tart:0, igare:false, gart:0 }, jws:null }, err:null }, type:'json' };
    // No historical records are fabricated or stored in this visual test.
    if (/\/BetSummary\/Get$/i.test(path)) return { value:{ dt:{ lut:0, bs:null }, err:null }, type:'json' };
    if (/\/BetHistory\/Get$/i.test(path)) return { value:{ dt:{ bh:[] }, err:null }, type:'json' };
    if (/\/wild-bounty-sd\/v\d+\/GameInfo\/Get$/i.test(path)) return { value:infoReply(data, body), type:'binary' };
    if (/\/wild-bounty-sd\/v\d+\/Spin$/i.test(path)) return { value:await spinReply(data, body), type:'binary' };
    throw new Error('Local test does not implement ' + path);
  }
  const proto = XMLHttpRequest.prototype;
  const nativeOpen = proto.open, nativeSend = proto.send, nativeAbort = proto.abort;
  const nativeHeader = proto.getResponseHeader, nativeHeaders = proto.getAllResponseHeaders;
  const simulatedProps = ['readyState','status','statusText','response','responseText','responseURL'];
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
      this.__visualLab = { path:pathname, ready:false, cancelled:false, type:'' };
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
    Promise.resolve().then(() => handle(m.path, body)).then(result => {
      if (m.cancelled || xhr.__visualLab !== m) return;
      const type = result.type === 'binary' ? 'application/octet-stream' : 'application/json';
      const bytes = result.type === 'binary' ? result.value : utf8.encode(JSON.stringify(result.value));
      const raw = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
      const string = result.type === 'json' ? text.decode(bytes) : '';
      const response = xhr.responseType === 'arraybuffer' ? raw : xhr.responseType === 'json' ? result.value : string;
      for (const [name, value] of Object.entries({ readyState:4, status:200, statusText:'OK', response, responseText:string, responseURL:location.origin + m.path })) {
        Object.defineProperty(xhr, name, { configurable:true, enumerable:true, get:() => value });
      }
      m.type = type; m.ready = true;
      xhr.dispatchEvent(new Event('readystatechange'));
      xhr.dispatchEvent(new ProgressEvent('load', { lengthComputable:true, loaded:bytes.length, total:bytes.length }));
      xhr.dispatchEvent(new ProgressEvent('loadend', { lengthComputable:true, loaded:bytes.length, total:bytes.length }));
    }).catch(error => {
      if (m.cancelled) return;
      state.failures.push(String(error?.message || error));
      console.error('[Offline visual test]', error);
      xhr.dispatchEvent(new ProgressEvent('error'));
      xhr.dispatchEvent(new ProgressEvent('loadend'));
    });
  };
  window.__wildBountyVisualLab = Object.freeze({
    getState: () => ({ balance:state.balance, spins:state.spins, lastBet:state.lastBet, lastWin:state.lastWin, replies:state.replies, pending:!!state.pending, events:state.events.slice(), failures:state.failures.slice() }),
    note: 'Local fictitious visual scenarios; not a real-money game or original game mathematics.'
  });
})();
