import test from 'node:test';
import assert from 'node:assert/strict';

class FakeClassList {
  constructor() { this.values = new Set(); }
  add(...names) { for (const name of names) this.values.add(name); }
  remove(...names) { for (const name of names) this.values.delete(name); }
  contains(name) { return this.values.has(name); }
  toggle(name, force) {
    const shouldAdd = force === undefined ? !this.values.has(name) : Boolean(force);
    if (shouldAdd) this.values.add(name);
    else this.values.delete(name);
    return shouldAdd;
  }
}

class FakeBroadcastChannel {
  static messages = [];
  constructor(name) { this.name = name; }
  addEventListener() {}
  postMessage(message) { FakeBroadcastChannel.messages.push({ name: this.name, message: structuredClone(message) }); }
  close() {}
}

class FakeElement {
  constructor(id = '') {
    this.id = id;
    this.value = '';
    this.textContent = '';
    this.className = '';
    this.classList = new FakeClassList();
    this.listeners = new Map();
    this.children = [];
    this.attributes = new Map();
    this.disabled = false;
    this.hidden = false;
    this.checked = false;
  }
  addEventListener(type, listener) { this.listeners.set(type, listener); }
  dispatch(type, event = {}) {
    if (this.disabled) return undefined;
    return this.listeners.get(type)?.({ type, target: this, ...event });
  }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = [...children]; }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  focus() {}
}

const jsonResponse = (data, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => structuredClone(data),
});

test('Aviator UI uses authenticated server rounds, joins/cancels slots, cashes out, and refreshes settled history', async () => {
  const globals = ['document', 'window', 'location', 'fetch', 'requestAnimationFrame', 'cancelAnimationFrame', 'BroadcastChannel', 'localStorage'];
  const saved = new Map(globals.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  const elements = new Map();
  const getElement = id => {
    if (!elements.has(id)) elements.set(id, new FakeElement(id));
    return elements.get(id);
  };
  let nextFrameId = 1;
  let nextTimerId = 1;
  let pollCallback = null;
  const frames = new Map();
  const requests = [];
  const parentMessages = [];
  const storageWrites = [];
  const fakeLocalStorage = {
    getItem() { return null; },
    setItem(key, value) { storageWrites.push({ key, value: String(value) }); },
  };
  FakeBroadcastChannel.messages = [];
  const serverNow = Date.now();
  let serverTokens = 100;
  let serverNonce = 0;
  let roundSequence = 0;
  let activeRound = null;
  let savedHistory = [];
  const siteContext = { token: 'site-session-token', game: '23-aviator' };
  const fakeParent = {
    __AURUM_GAME_CONFIG: siteContext,
    postMessage: message => parentMessages.push(message),
  };
  const fakeWindow = {
    parent: fakeParent,
    __AURUM_GAME_CONFIG: undefined,
    setInterval(callback) { pollCallback = callback; return nextTimerId++; },
    clearInterval() { pollCallback = null; },
    addEventListener() {},
  };
  const fakeDocument = {
    getElementById: getElement,
    createElement: tag => new FakeElement(tag),
    addEventListener() {},
  };
  const frame = callback => {
    const id = nextFrameId++;
    frames.set(id, callback);
    return id;
  };
  const cancelFrame = id => frames.delete(id);
  const roundResponse = () => activeRound ? structuredClone({
    queuedBets: [],
    ...activeRound,
    queuedBets: (activeRound.queuedBets || []).filter(bet => bet.status === 'queued'),
    serverTime: serverNow,
    tokens: serverTokens,
    nonce: serverNonce,
  }) : null;
  const historyResponse = () => ({
    rounds: structuredClone(savedHistory),
    stats: {
      rounds: savedHistory.length,
      wins: savedHistory.flatMap(round => round.bets).filter(bet => bet.status === 'collected').length,
      losses: savedHistory.flatMap(round => round.bets).filter(bet => bet.status === 'lost').length,
      wagered: savedHistory.reduce((sum, round) => sum + round.bet, 0),
      returned: savedHistory.reduce((sum, round) => sum + round.win, 0),
      net: savedHistory.reduce((sum, round) => sum + round.win - round.bet, 0),
    },
  });
  const mockFetch = async (input, options = {}) => {
    const url = new URL(String(input), 'https://local.test');
    requests.push({ path: url.pathname + url.search, options });
    if (url.pathname === '/api/aviator/round/resume') {
      return jsonResponse({
        active: Boolean(activeRound && ['betting', 'flying'].includes(activeRound.status)),
        round: roundResponse(),
        tokens: serverTokens,
        nonce: serverNonce,
        serverTime: serverNow,
      });
    }
    if (url.pathname === '/api/aviator/history') return jsonResponse(historyResponse());

    const body = options.body ? JSON.parse(options.body) : {};
    if (url.pathname === '/api/aviator/round/start') {
      assert.ok(!activeRound || activeRound.status === 'settled' || activeRound.status === 'cancelled');
      serverTokens -= body.bet;
      serverNonce += 1;
      roundSequence += 1;
      activeRound = {
        roundId: roundSequence,
        status: 'betting',
        startAt: serverNow + 1400,
        betTotal: body.bet,
        winTotal: 0,
        bets: [{
          id: 1, slot: body.slot, bet: body.bet,
          autoTarget: body.mode === 'auto' ? body.target : null,
          status: 'active', settleType: null, elapsedMs: null, collectedAt: null, win: 0,
        }],
      };
      return jsonResponse(roundResponse());
    }
    if (url.pathname === '/api/aviator/round/join') {
      serverTokens -= body.bet;
      activeRound.betTotal += body.bet;
      activeRound.bets.push({
        id: activeRound.bets.length + 1,
        slot: body.slot,
        bet: body.bet,
        autoTarget: body.mode === 'auto' ? body.target : null,
        status: 'active', settleType: null, elapsedMs: null, collectedAt: null, win: 0,
      });
      return jsonResponse(roundResponse());
    }
    if (url.pathname === '/api/aviator/round/cancel') {
      const bet = activeRound.bets.find(item => item.slot === body.slot);
      bet.status = 'cancelled';
      bet.settleType = 'cancel';
      serverTokens += bet.bet;
      activeRound.betTotal -= bet.bet;
      if (!activeRound.bets.some(item => item.status === 'active')) activeRound.status = 'cancelled';
      return jsonResponse(roundResponse());
    }
    if (url.pathname === '/api/aviator/round/queue') {
      serverTokens -= body.bet;
      activeRound.queuedBets ||= [];
      activeRound.queuedBets.push({
        id: activeRound.queuedBets.length + 1,
        sourceRoundId: activeRound.roundId,
        slot: body.slot,
        bet: body.bet,
        autoTarget: body.mode === 'auto' ? body.target : null,
        status: 'queued',
      });
      return jsonResponse(roundResponse());
    }
    if (url.pathname === '/api/aviator/round/queue/cancel') {
      const queued = activeRound.queuedBets.find(item => item.slot === body.slot && item.status === 'queued');
      queued.status = 'cancelled';
      serverTokens += queued.bet;
      return jsonResponse(roundResponse());
    }
    if (url.pathname === '/api/aviator/round/cashout') {
      const bet = activeRound.bets.find(item => item.slot === body.slot);
      bet.status = 'collected';
      bet.settleType = 'manual';
      bet.elapsedMs = 1000;
      bet.collectedAt = 1.22;
      bet.win = 1.22;
      activeRound.winTotal += bet.win;
      serverTokens += bet.win;
      return jsonResponse(roundResponse());
    }
    return jsonResponse({ error: 'not found' }, 404);
  };

  for (const [name, value] of Object.entries({
    document: fakeDocument,
    window: fakeWindow,
    location: { origin: 'https://local.test' },
    fetch: mockFetch,
    requestAnimationFrame: frame,
    cancelAnimationFrame: cancelFrame,
    BroadcastChannel: FakeBroadcastChannel,
    localStorage: fakeLocalStorage,
  })) {
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  }

  try {
    getElement('stake-1').value = '1.00';
    getElement('stake-2').value = '1.00';
    getElement('target-1').value = '2.00';
    getElement('target-2').value = '2.00';
    getElement('client-viewer').hidden = true;

    await import(`../games/23-aviator/demo.js?ui-test=server-rounds-${Date.now()}`);
    await fakeWindow.__AVIATOR_READY;

    assert.equal(getElement('balance-value').textContent, '100.00');
    assert.match(getElement('round-status').textContent, /серверный раунд/i);
    assert.ok(requests.some(request => request.path === '/api/aviator/round/resume'));
    assert.ok(requests.some(request => request.path.startsWith('/api/aviator/history')));

    const slot1 = getElement('slot-action-1');
    const slot2 = getElement('slot-action-2');
    await slot1.dispatch('click');
    assert.equal(activeRound.status, 'betting');
    assert.equal(getElement('balance-value').textContent, '99.00');
    assert.equal(getElement('action-title-1').textContent, 'ОТМЕНИТЬ');

    await getElement('auto-mode-2').dispatch('click');
    await slot2.dispatch('click');
    assert.equal(activeRound.bets.length, 2);
    assert.equal(activeRound.bets[1].autoTarget, 2);
    assert.equal(getElement('balance-value').textContent, '98.00');
    assert.equal(activeRound.betTotal, 2);

    await slot1.dispatch('click');
    assert.equal(activeRound.bets[0].status, 'cancelled');
    assert.equal(activeRound.status, 'betting');
    assert.equal(getElement('balance-value').textContent, '99.00');
    assert.equal(getElement('action-title-2').textContent, 'ОТМЕНИТЬ');
    assert.equal(getElement('slot-action-1').disabled, true);
    assert.equal(getElement('action-title-1').textContent, 'ОТМЕНЕНО');
    assert.match(getElement('slot-state-1').textContent, /повторная ставка недоступна/);
    const postsAfterCancel = requests.filter(request => request.options.method === 'POST').length;
    await slot1.dispatch('click');
    assert.equal(requests.filter(request => request.options.method === 'POST').length, postsAfterCancel);

    activeRound.status = 'flying';
    activeRound.startAt = serverNow - 1000;
    assert.equal(typeof pollCallback, 'function');
    await pollCallback();
    const flightFrame = frames.values().next().value;
    assert.equal(typeof flightFrame, 'function');
    flightFrame(serverNow);
    assert.match(getElement('plane-sprite').attributes.get('href'), /^assets\/images\/canvas\/plane\/spribe\/plane-[0-3]\.svg$/);
    assert.equal(getElement('action-title-2').textContent, 'ЗАБРАТЬ');
    assert.ok(slot2.classList.contains('is-cashout'));
    assert.equal(getElement('action-title-1').textContent, 'СТАВКА');
    assert.equal(slot1.disabled, false, 'an empty slot can queue a bet for the next round during flight');
    await slot1.dispatch('click');
    assert.equal(activeRound.queuedBets[0].slot, 1);
    assert.equal(getElement('balance-value').textContent, '98.00');
    assert.equal(getElement('action-title-1').textContent, 'ОТМЕНИТЬ');
    assert.ok(slot1.classList.contains('is-cancel'));
    await slot1.dispatch('click');
    assert.equal(activeRound.queuedBets[0].status, 'cancelled');
    assert.equal(getElement('balance-value').textContent, '99.00');
    assert.equal(getElement('action-title-1').textContent, 'СТАВКА');
    assert.equal(slot1.disabled, false);
    await slot2.dispatch('click');
    assert.equal(activeRound.bets[1].status, 'collected');
    assert.equal(getElement('balance-value').textContent, '100.22');
    assert.match(getElement('slot-state-2').textContent, /сервер начислил 1\.22 USD/);

    activeRound.status = 'settled';
    activeRound.crashPoint = 2.45;
    activeRound.crashAt = activeRound.startAt + 4472;
    savedHistory = [{
      id: 1, roundId: 1, crashPoint: 2.45, bet: 1, win: 1.22,
      bets: [structuredClone(activeRound.bets[1])], createdAt: serverNow, settledAt: serverNow + 4472,
    }];
    await pollCallback();
    assert.match(getElement('round-status').textContent, /Крах на 2\.45×/);
    assert.equal(getElement('round-count').textContent, '1');
    assert.equal(getElement('win-count').textContent, '1');
    assert.equal(getElement('recent-crashes').children.length, 1);
    assert.equal(getElement('bet-history').children.length, 1);

    const actionRequests = requests.filter(request => request.options.method === 'POST');
    assert.deepEqual(actionRequests.map(request => new URL(request.path, 'https://local.test').pathname), [
      '/api/aviator/round/start',
      '/api/aviator/round/join',
      '/api/aviator/round/cancel',
      '/api/aviator/round/queue',
      '/api/aviator/round/queue/cancel',
      '/api/aviator/round/cashout',
    ]);
    for (const request of actionRequests) {
      assert.equal(request.options.headers.Authorization, 'Bearer site-session-token');
    }
    const startPayload = JSON.parse(actionRequests[0].options.body);
    const joinPayload = JSON.parse(actionRequests[1].options.body);
    assert.equal(startPayload.slot, 1);
    assert.equal(startPayload.mode, 'manual');
    assert.equal(joinPayload.roundId, 1);
    assert.equal(joinPayload.target, 2);
    assert.ok(parentMessages.some(message => message.type === 'sim-balance' && message.tokens === 99));
    assert.ok(FakeBroadcastChannel.messages.some(({ name, message }) => name === 'aurum-wallet-sync' && message.tokens === 99));
    assert.ok(storageWrites.some(({ key, value }) => key === 'aurum.wallet.sync.v1' && JSON.parse(value).tokens === 99));

    assert.equal(slot1.disabled, false, 'a settled round re-enables the wager action');
    await slot1.dispatch('click');
    assert.equal(activeRound.roundId, 2);
    assert.equal(getElement('action-title-1').textContent, 'ОТМЕНИТЬ');
    assert.equal(getElement('balance-value').textContent, '99.22');
    const allActionRequests = requests.filter(request => request.options.method === 'POST');
    assert.deepEqual(allActionRequests.map(request => new URL(request.path, 'https://local.test').pathname), [
      '/api/aviator/round/start',
      '/api/aviator/round/join',
      '/api/aviator/round/cancel',
      '/api/aviator/round/queue',
      '/api/aviator/round/queue/cancel',
      '/api/aviator/round/cashout',
      '/api/aviator/round/start',
    ]);
  } finally {
    for (const [name, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  }
});
