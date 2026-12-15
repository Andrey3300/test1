/* Server-only Le Bandit adapter; no browser RNG, scene picking, payout scaling, or topup. */
(() => {
  'use strict';
  const data = window.BANDIT_FIXTURES;
  if (!data) throw new Error('Local test fixtures are missing');

  const clone = x => JSON.parse(JSON.stringify(x));
  const BET_LEVELS = [
    10, 20, 40, 60, 80, 100, 120, 140, 160, 180, 200,
    300, 400, 500, 600, 700, 800, 900, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 7500, 10000,
    15000, 20000, 25000, 30000, 35000, 40000, 45000, 50000, 75000, 100000, 125000, 150000, 175000, 200000,
  ];
  const ALLOWED_BETS = new Set(BET_LEVELS);
  const BONUS_GAMES = [
    { bonusGameId: 'mod_bonus', betCostMultiplier: '3', expectedRtp: 96.28 },
    { bonusGameId: 'mod_activator', betCostMultiplier: '50', expectedRtp: 96.36 },
    { bonusGameId: 'fs_consume', betCostMultiplier: '100', expectedRtp: 96.3 },
    { bonusGameId: 'fs_progressive', betCostMultiplier: '250', expectedRtp: 96.4 },
  ];
  const BONUS_MULT = Object.fromEntries(BONUS_GAMES.map(b => [b.bonusGameId, Number(b.betCostMultiplier)]));
  const CURRENCY = 'USD';

  const cfg = window.__AURUM_GAME_CONFIG || {};
  const q = new URLSearchParams(location.search);
  const token = q.get('__token') || cfg.token || window.AURUM?.cfg?.token || '';
  const site = q.get('__site') || cfg.site || window.AURUM?.cfg?.site || location.origin;
  if (new URL(site, location.href).origin !== location.origin) {
    throw Error('Le Bandit requires same-origin wallet');
  }
  const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token };
  const storageKey = 'bandit.intent.v1.' + (token || 'none');

  let balanceCents = 0;
  let pending = null;
  let spins = 0;
  let boot = null;
  let intent = null;
  const history = [];
  const events = [];
  const failures = [];

  try { intent = JSON.parse(sessionStorage.getItem(storageKey) || 'null'); } catch (_) {}
  const saveIntent = v => {
    intent = v;
    try { v ? sessionStorage.setItem(storageKey, JSON.stringify(v)) : sessionStorage.removeItem(storageKey); } catch (_) {}
  };

  function record(event, details) {
    history.push({ event, ...details });
    if (history.length > 60) history.shift();
    events.push(event);
    if (events.length > 120) events.shift();
  }

  function notifyBalance(tokens, nonce) {
    try {
      if (typeof window !== 'undefined' && typeof window.__AURUM_SYNC_HEADER === 'function') {
        window.__AURUM_SYNC_HEADER(tokens, nonce);
      } else if (typeof window !== 'undefined' && window.parent && window.parent !== window && Number.isFinite(Number(tokens))) {
        window.parent.postMessage({ type: 'sim-balance', tokens: Number(tokens), nonce }, location.origin);
      }
    } catch (_) {}
  }

  if (typeof window !== 'undefined' && typeof window.__AURUM_ON_BALANCE_SYNC === 'function') {
    window.__AURUM_ON_BALANCE_SYNC(msg => {
      const bal = Number(msg && typeof msg === 'object' ? (msg.tokens ?? msg.balance) : msg);
      if (pending || !Number.isFinite(bal)) return;
      balanceCents = Math.round(bal * 100);
      syncHacksawBalance();
    });
  }

  function showErrorPanel(msg) {
    if (typeof document === 'undefined' || !document.body) return;
    if (document.getElementById('bandit-server-error')) return;
    const el = document.createElement('div');
    el.id = 'bandit-server-error';
    el.style = 'position:fixed;inset:20% 10%;z-index:99999;background:#211b1b;color:white;padding:32px;font:18px sans-serif';
    el.textContent = 'Le Bandit: ' + String(msg || 'Server error') + ' — refresh the page. Your stake will not be charged twice.';
    document.body.append ? document.body.append(el) : document.body.appendChild(el);
  }

  async function call(path, body) {
    if (!token) throw Error('Open the game from the authorized catalog.');
    for (let attempt = 0; attempt < 3; attempt++) {
      let r;
      try {
        r = await fetch(site + path, { headers, ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}) });
      } catch (e) {
        if (attempt < 2) continue;
        throw e;
      }
      if (r.status >= 500 || r.status === 429) {
        if (attempt < 2) { await new Promise(res => setTimeout(res, r.status === 429 ? (600 + attempt * 500) : 300)); continue; }
      }
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(Error(j.message || 'Le Bandit server ' + r.status), { status: r.status, code: j.error, balance: j.balance });
      return j;
    }
  }

  async function start() {
    if (!boot) {
      boot = (async () => {
        const j = await call('/api/sync/start?game=17-le-bandit');
        balanceCents = Math.round((Number(j.balance) || 0) * 100);
        if (j.resume) {
          const res = j.resume;
          pending = {
            id: res.id,
            roundId: res.roundId,
            winCents: res.result.totalWinCents,
            finalBalanceCents: res.balanceCents,
            stake: res.stake,
            events: res.result.events,
          };
          balanceCents = res.balanceCents;
          saveIntent(null);
        } else if (intent) {
          try {
            const recovered = await call('/api/sync/spin', intent);
            balanceCents = recovered.balanceCents;
            if (recovered.pending) {
              pending = {
                id: recovered.id,
                roundId: recovered.roundId,
                winCents: recovered.result.totalWinCents,
                finalBalanceCents: recovered.balanceCents,
                stake: recovered.stake,
                events: recovered.result.events,
              };
            }
            saveIntent(null);
          } catch (e) {
            if (e && (e.code === 'insufficient_balance' || (e.status >= 400 && e.status < 500 && e.status !== 409 && e.status !== 429))) saveIntent(null);
            else throw e;
          }
        }
        return j;
      })();
    }
    return boot;
  }

  let suppressInsufficientDialog = false;
  let suppressTimer = null;
  let dialogHooked = false;

  function getHacksawChannel(name) {
    try {
      const pub = typeof window !== 'undefined' && window.hacksawCasino && window.hacksawCasino.PubSub;
      return pub && typeof pub.getChannel === 'function' ? pub.getChannel(name) : null;
    } catch (_) {
      return null;
    }
  }

  function syncHacksawBalance() {
    try {
      const casino = getHacksawChannel('casino');
      if (casino && typeof casino.publish === 'function') casino.publish('updateInGameBalance', {});
    } catch (_) {}
  }

  function closeNativeErrorDialogIfOpen() {
    try {
      const ui = getHacksawChannel('ui');
      if (!ui || typeof ui.publish !== 'function' || typeof document === 'undefined') return false;
      const dlg = document.getElementById('Dialog');
      if (!dlg || dlg.getAttribute('data-dialog-identifier') !== 'error') return false;
      const uuid = dlg.getAttribute('data-dialog-uuid');
      ui.publish('closeDialog', uuid ? { uuid } : {});
      return true;
    } catch (_) {
      return false;
    }
  }

  function enableHacksawUi() {
    try {
      closeNativeErrorDialogIfOpen();
      const ui = getHacksawChannel('ui');
      if (ui && typeof ui.publish === 'function') ui.publish('enableUi', {});
    } catch (_) {}
  }

  function hookHacksawUi() {
    if (dialogHooked) return;
    const ui = getHacksawChannel('ui');
    if (!ui || typeof ui.subscribe !== 'function') return;
    dialogHooked = true;
    ui.subscribe('dialogShown', ev => {
      if (!suppressInsufficientDialog || !ev || ev.identifier !== 'error') return;
      suppressInsufficientDialog = false;
      if (suppressTimer) { clearTimeout(suppressTimer); suppressTimer = null; }
      closeNativeErrorDialogIfOpen();
      ui.publish('enableUi', {});
    });
  }

  function armSuppressInsufficientDialog() {
    suppressInsufficientDialog = true;
    if (suppressTimer) clearTimeout(suppressTimer);
    suppressTimer = setTimeout(() => {
      suppressInsufficientDialog = false;
      suppressTimer = null;
    }, 2000);
    hookHacksawUi();
  }

  function insufficient(msg) {
    return { statusCode: 5, statusMessage: msg || 'Not enough test balance or invalid test bet', accountBalance: { balance: String(balanceCents), currencyCode: CURRENCY } };
  }
  function showLowBalanceUI(betCents, msg) {
    notifyBalance(balanceCents / 100);
    if (typeof window !== 'undefined' && typeof window.__AURUM_SHOW_LOW_BALANCE === 'function') {
      armSuppressInsufficientDialog();
      window.__AURUM_SHOW_LOW_BALANCE({
        game: '17-le-bandit',
        balance: balanceCents / 100,
        bet: betCents / 100,
        message: msg,
        onTopup: b => {
          balanceCents = Math.round(Number(b) * 100);
          notifyBalance(balanceCents / 100);
          syncHacksawBalance();
          enableHacksawUi();
        },
        onClose: () => {
          enableHacksawUi();
        },
      });
    }
  }

  async function api(path, request) {
    await start();
    if (path === '/play/authenticate') {
      const auth = clone(data.auth);
      auth.languageCode = 'en';
      auth.betLevels = BET_LEVELS.map(String);
      auth.defaultBetLevel = '200';
      auth.bonusGames = clone(BONUS_GAMES);
      auth.maxFeatureCost = '0';
      auth.maxFeatureSpinCost = '0';
      if (pending) {
        const preCreditCents = Math.max(0, pending.finalBalanceCents - pending.winCents);
        auth.accountBalance = { balance: String(preCreditCents), currencyCode: CURRENCY };
        auth.roundId = String(pending.roundId);
        auth.roundStatus = 'wfwpc';
        auth.events = clone(pending.events);
        auth.possibleActions = [];
        auth.gameState = {
          roundStatus: 'wfwpc',
          bet: {
            betAmount: String(pending.stake.betCents),
            ...(pending.stake.buyBonus ? { buyBonus: pending.stake.buyBonus } : {}),
            buyBonusBetMultiplier: String(pending.stake.multiplier),
          },
        };
        notifyBalance(preCreditCents / 100);
      } else {
        auth.accountBalance = { balance: String(balanceCents), currencyCode: CURRENCY };
        notifyBalance(balanceCents / 100);
      }
      record('authenticate', { balanceCents, resuming: !!pending });
      return auth;
    }

    if (path === '/meta/gameInfo') {
      const info = clone(data.paytable);
      info.rtp = 96.34;
      info.hitFrequency = 32.47;
      info.maximumWinMultiplier = '10000';
      info.gameSpecificInfo = { maxWinMultiplier: 10000 };
      return info;
    }

    if (path === '/play/balance') {
      const shown = pending ? Math.max(0, pending.finalBalanceCents - pending.winCents) : balanceCents;
      return { statusCode: 0, statusMessage: '', accountBalance: { balance: String(shown), currencyCode: CURRENCY } };
    }

    if (
      path === '/play/gameLaunch' ||
      path === '/play/gameError' ||
      path === '/play/keepAlive' ||
      path === '/play/timeCheck' ||
      path === '/play/endSessionBeacon'
    ) {
      return { statusCode: 0, statusMessage: '' };
    }

    if (path === '/play/bet') {
      const instruction = request.continueInstructions;
      if (instruction && instruction.action === 'win_presentation_complete') {
        if (!pending || String(request.roundId) !== String(pending.roundId)) {
          return { statusCode: 1, statusMessage: 'No matching local round' };
        }
        const done = pending;
        const finished = await call('/api/sync/bandit/finish', { id: done.id, roundId: String(done.roundId) });
        balanceCents = finished.balanceCents;
        pending = null;
        notifyBalance(finished.tokens, finished.nonce);
        record('confirm', { roundId: done.roundId, win: done.winCents, balanceCents });
        return {
          statusCode: 0,
          statusMessage: '',
          accountBalance: { currencyCode: CURRENCY, balance: String(balanceCents) },
          round: { status: 'completed', jackpotWin: null, roundId: done.roundId, possibleActions: [], events: [] },
          offer: null,
        };
      }

      if (instruction || pending || !Array.isArray(request.bets) || request.bets.length !== 1) {
        return { statusCode: 1, statusMessage: 'Unsupported local action' };
      }

      const rawBet = request.bets[0];
      const betAmount = Number(rawBet.betAmount);
      const buyBonus = rawBet.buyBonus || null;
      if (!Number.isSafeInteger(betAmount) || !ALLOWED_BETS.has(betAmount)) {
        record('rejected-bet', { betAmount, balanceCents });
        return insufficient();
      }
      if (buyBonus !== null && BONUS_MULT[buyBonus] == null) {
        record('rejected-bonus', { betAmount, buyBonus });
        return insufficient();
      }
      const totalCostCents = betAmount * (buyBonus ? BONUS_MULT[buyBonus] : 1);
      if (totalCostCents > balanceCents) {
        record('rejected-bet', { totalCostCents, balanceCents });
        showLowBalanceUI(totalCostCents);
        return insufficient();
      }

      if (!intent) {
        const requestId =
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : 'bandit-' + Date.now().toString(36) + '-' + (++spins);
        saveIntent({
          game: '17-le-bandit',
          betAmount,
          ...(buyBonus ? { buyBonus } : {}),
          requestId,
        });
      }

      let res;
      try {
        res = await call('/api/sync/spin', intent);
      } catch (e) {
        if (e && (e.code === 'insufficient_balance' || (e.status >= 400 && e.status < 500 && e.status !== 409 && e.status !== 429))) saveIntent(null);
        if (e && e.code === 'insufficient_balance' && Number.isFinite(Number(e.balance))) {
          balanceCents = Math.round(Number(e.balance) * 100);
          showLowBalanceUI(totalCostCents, e.message);
          return insufficient(e.message);
        }
        throw e;
      }
      saveIntent(null);
      spins++;
      balanceCents = res.balanceCents;
      const r = res.result;
      const winCents = r.totalWinCents;
      const roundId = res.roundId;
      const isWfwpc = r.roundStatus === 'wfwpc';
      const displayCents = isWfwpc ? Math.max(0, balanceCents - winCents) : balanceCents;

      if (isWfwpc) {
        pending = {
          id: res.id,
          roundId,
          winCents,
          finalBalanceCents: balanceCents,
          stake: res.stake,
          events: r.events,
        };
        notifyBalance(displayCents / 100, res.nonce);
      } else {
        pending = null;
        notifyBalance(res.tokens, res.nonce);
      }

      record('spin', { spins, betAmount, buyBonus, totalCostCents, winCents, balanceCents, roundId, status: r.roundStatus });
      return {
        accountBalance: { balance: String(displayCents), currencyCode: CURRENCY },
        statusCode: 0,
        statusMessage: '',
        offer: null,
        round: {
          status: r.roundStatus,
          roundId,
          possibleActions: [],
          events: r.events,
        },
      };
    }

    record('unknown-endpoint', { path });
    return { statusCode: 1, statusMessage: 'This feature is not implemented in the offline test' };
  }

  let responseQueue = Promise.resolve();
  const apiPrefix = new URL('local-api/', location.href).pathname.replace(/\/$/, '');
  const proto = XMLHttpRequest.prototype;
  const realOpen = proto.open;
  const realSend = proto.send;
  const realAbort = proto.abort;
  const simulatedProps = ['readyState', 'status', 'statusText', 'response', 'responseText', 'getAllResponseHeaders', 'getResponseHeader'];

  proto.open = function(method, url, ...rest) {
    if (this.__banditApi) {
      for (const prop of simulatedProps) { try { delete this[prop]; } catch (_) {} }
    }
    this.__banditApi = null;
    const target = new URL(String(url), location.href);
    const localMatch = /(?:^|\/)local-api(\/(?:play|meta)\/.*)$/.exec(target.pathname);
    if (target.origin === location.origin && (target.pathname.startsWith(apiPrefix + '/') || localMatch)) {
      const apiPath = target.pathname.startsWith(apiPrefix + '/') ? target.pathname.slice(apiPrefix.length) : localMatch[1];
      this.__banditApi = { method: String(method).toUpperCase(), path: apiPath, cancelled: false };
      return realOpen.call(this, method, '/offline/no-network', ...rest);
    }
    return realOpen.call(this, method, url, ...rest);
  };

  proto.abort = function() {
    if (this.__banditApi) { this.__banditApi.cancelled = true; return; }
    return realAbort.call(this);
  };

  function emitXhr(xhr, name) {
    if (typeof xhr.dispatchEvent === 'function' && typeof Event === 'function') {
      xhr.dispatchEvent(new Event(name));
      return;
    }
    const fn = xhr['on' + name];
    if (typeof fn === 'function') fn.call(xhr);
  }

  proto.send = function(body) {
    if (!this.__banditApi) return realSend.call(this, body);
    const xhr = this;
    const route = this.__banditApi;
    const bodyText = typeof Blob !== 'undefined' && body instanceof Blob ? body.text() : Promise.resolve(body == null ? '' : String(body));

    const work = responseQueue.then(async () => {
      const text = await bodyText;
      const request = text ? JSON.parse(text) : {};
      return api(route.path, request);
    });
    responseQueue = work.catch(() => {});

    work.then(result => {
      if (route.cancelled || xhr.__banditApi !== route) return;
      const responseText = JSON.stringify(result);
      const bytes = typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(responseText) : null;
      Object.defineProperties(xhr, {
        readyState: { configurable: true, value: 4 },
        status: { configurable: true, value: 200 },
        statusText: { configurable: true, value: 'OK' },
        response: { configurable: true, value: xhr.responseType === 'arraybuffer' && bytes ? bytes.buffer : responseText },
        responseText: { configurable: true, value: responseText },
        getAllResponseHeaders: { configurable: true, value: () => 'content-type: application/json; charset=utf-8\r\n' },
        getResponseHeader: { configurable: true, value: header => String(header).toLowerCase() === 'content-type' ? 'application/json; charset=utf-8' : null },
      });
      emitXhr(xhr, 'readystatechange');
      emitXhr(xhr, 'load');
      emitXhr(xhr, 'loadend');
    }).catch(error => {
      if (route.cancelled) return;
      const msg = String(error?.message || error);
      failures.push(msg);
      console.error('[Le Bandit server]', error);
      showErrorPanel(msg);
      Object.defineProperties(xhr, {
        readyState: { configurable: true, value: 4 },
        status: { configurable: true, value: 0 },
        response: { configurable: true, value: null },
      });
      emitXhr(xhr, 'readystatechange');
      emitXhr(xhr, 'error');
      emitXhr(xhr, 'loadend');
    });
  };

  if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
    const sendBeacon = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = (url, body) => {
      try {
        const u = new URL(String(url), location.href);
        if (u.origin === location.origin && (u.pathname.startsWith(apiPrefix + '/') || /(?:^|\/)local-api\//.test(u.pathname))) {
          return true;
        }
      } catch (_) {}
      return sendBeacon(url, body);
    };
  }

  const labApi = Object.freeze({
    getState: () => clone({
      balance: balanceCents / 100,
      balanceCents,
      pending: !!pending,
      roundId: pending?.roundId || null,
      spins,
      events,
      failures,
      history,
    }),
    note: 'Server virtual-token model; calibrated 6-mode cluster/rainbow/FS model (~96.34%), not provider RNG.',
  });
  Object.defineProperty(window, '__banditVisualLab', { value: labApi });
  Object.defineProperty(window, '__banditLab', { value: labApi });
})();
