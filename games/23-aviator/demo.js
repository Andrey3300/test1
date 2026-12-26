import {
  DEMO_HOUSE_EDGE,
  DEMO_MAX_CRASH,
  multiplierAt,
  probabilityToReach,
} from './demo-model.mjs';

const $ = id => document.getElementById(id);
const GAME_ID = '23-aviator';
const API = '/api/aviator';
const WALLET_SYNC_KEY = 'aurum.wallet.sync.v1';
const walletTabId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
const MIN_BET = 1;
const MAX_BET = 1000;
const MIN_TARGET = 1.01;
const MAX_TARGET = 50;
const MAX_ROUND_HISTORY = 18;
const MAX_BET_HISTORY = 24;
const POLL_MS = 700;
const PLANE_SPRITE_BASE = 'assets/images/canvas/plane/spribe/plane-';
const moneyFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function readGameContext() {
  let cfg = {};
  try { cfg = window.__AURUM_GAME_CONFIG || {}; } catch {}
  try {
    if (window.parent && window.parent !== window) cfg = window.parent.__AURUM_GAME_CONFIG || cfg;
  } catch {}
  let token = String(cfg.token || '');
  if (!token) {
    try { token = localStorage.getItem('aurum_token') || ''; } catch {}
  }
  return { token, game: cfg.game || GAME_ID };
}

const gameContext = readGameContext();
const slots = [0, 1].map(index => {
  const number = index + 1;
  return {
    index,
    number,
    mode: 'manual',
    status: 'idle',
    stake: 0,
    target: 2,
    collectedAt: null,
    payout: 0,
    input: $(`stake-${number}`),
    targetInput: $(`target-${number}`),
    targetWrap: $(`auto-options-${number}`),
    manualButton: $(`manual-mode-${number}`),
    autoButton: $(`auto-mode-${number}`),
    action: $(`slot-action-${number}`),
    actionTitle: $(`action-title-${number}`),
    actionAmount: $(`action-amount-${number}`),
    message: $(`slot-state-${number}`),
    math: $(`slot-math-${number}`),
    validation: '',
    pendingRequestId: '',
    nextQueuedBet: null,
  };
});

const balanceOutput = $('balance-value');
const statusOutput = $('round-status');
const multiplierOutput = $('multiplier');
const countdownOutput = $('countdown');
const playfield = $('playfield');
const curve = $('flight-curve');
const curveGlow = $('flight-glow');
const planeMarker = $('plane-marker');
const planeSprite = $('plane-sprite');
const betHistoryList = $('bet-history');
const crashHistoryList = $('recent-crashes');

let balance = null;
let nonce = 0;
let walletChannel = null;
try { if (typeof BroadcastChannel === 'function') walletChannel = new BroadcastChannel('aurum-wallet-sync'); } catch {}
let serverOffsetMs = 0;
let state = 'booting';
let activeRound = null;
let latestRound = null;
let animationId = 0;
let pollTimer = 0;
let apiBusy = false;
let refreshBusy = false;
let roundsStarted = 0;
let wins = 0;
let losses = 0;
let totalWagered = 0;
let totalReturned = 0;
let recentRounds = [];
let recentBets = [];
let activeBets = [];

function credits(value) {
  return moneyFormat.format(Math.max(0, Number(value) || 0));
}

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function signedCredits(value) {
  return `${value >= 0 ? '+' : '−'}${credits(Math.abs(value))}`;
}

function multiplierText(value) {
  const shown = Math.floor((Number(value) + 1e-10) * 100) / 100;
  return `${shown.toFixed(2)}×`;
}

function crashText(value) {
  return Number(value) < 1 ? '<1.00×' : multiplierText(value);
}

function makeRequestId() {
  try {
    if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') return globalThis.crypto.randomUUID();
  } catch {}
  return `aviator-${Date.now()}-${++requestCounter}`;
}
let requestCounter = 0;

async function api(path, body) {
  if (!gameContext.token) throw new Error('Sign in through the site account to use the virtual site balance.');
  const response = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      Authorization: `Bearer ${gameContext.token}`,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
    credentials: 'same-origin',
  });
  let data = {};
  try { data = await response.json(); } catch {}
  if (!response.ok) {
    const error = new Error(data.message || data.error || 'Aviator server request failed.');
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
}

function announce(message) {
  statusOutput.textContent = message;
}

function clearValidation(slot) {
  slot.validation = '';
  slot.message.classList.remove('error');
}

function setSlotMessage(slot, message, kind = '') {
  slot.message.textContent = message;
  slot.message.classList.toggle('error', kind === 'error');
  slot.message.classList.toggle('success', kind === 'success');
}

function notifyParentBalance(tokens, balanceNonce = nonce) {
  if (!Number.isFinite(Number(tokens))) return;
  const message = { type: 'sim-balance', tokens: Number(tokens), nonce: Number(balanceNonce) || 0 };
  try {
    if (window.parent && window.parent !== window) window.parent.postMessage(message, location.origin);
  } catch {}
  try {
    if (typeof window.__AURUM_SYNC_HEADER === 'function') window.__AURUM_SYNC_HEADER(message.tokens, message.nonce);
  } catch {}
  const shared = { ...message, source: walletTabId };
  try { if (walletChannel) walletChannel.postMessage(shared); } catch {}
  try { localStorage.setItem(WALLET_SYNC_KEY, JSON.stringify({ ...shared, ts: Date.now() })); } catch {}
}

function setBalance(tokens, balanceNonce) {
  const value = Number(tokens);
  if (!Number.isFinite(value) || value < 0) return;
  const nextBalance = round2(value);
  const nextNonce = balanceNonce == null ? nonce : (Number(balanceNonce) || 0);
  const changed = balance !== nextBalance || nonce !== nextNonce;
  balance = nextBalance;
  nonce = nextNonce;
  balanceOutput.textContent = credits(balance);
  if (changed) notifyParentBalance(balance, nonce);
  updateAllSlots();
}

function applyWalletSync(data) {
  if (data?.type !== 'sim-balance' || data.source === walletTabId) return;
  const tokens = Number(data.tokens);
  const syncedNonce = data.nonce == null ? null : Number(data.nonce);
  if (!Number.isFinite(tokens) || tokens < 0 || (syncedNonce != null && (!Number.isFinite(syncedNonce) || syncedNonce < nonce))) return;
  setBalance(tokens, syncedNonce);
}
if (walletChannel) walletChannel.addEventListener('message', event => applyWalletSync(event?.data));
window.addEventListener('storage', event => {
  if (event.key !== WALLET_SYNC_KEY || !event.newValue) return;
  try { applyWalletSync(JSON.parse(event.newValue)); } catch {}
});

function updateSlotMath(slot) {
  const target = Number(slot.targetInput.value);
  if (!Number.isFinite(target) || target < MIN_TARGET || target > MAX_TARGET) {
    slot.math.textContent = `Цель ${MIN_TARGET.toFixed(2)}×–${MAX_TARGET}×`;
    return;
  }
  const chance = probabilityToReach(target, DEMO_HOUSE_EDGE);
  slot.math.textContent = `Учебная модель · шанс ${((chance || 0) * 100).toFixed(2)}%`;
}

function updateMathPopover() {
  const target = Number(slots[0].targetInput.value);
  $('math-output').textContent = !Number.isFinite(target) || target < MIN_TARGET || target > MAX_TARGET
    ? 'Укажи цель от 1.01× до 50×, чтобы увидеть учебную вероятность.'
    : `Учебная модель · цель ${target.toFixed(2)}× · шанс ${(probabilityToReach(target, DEMO_HOUSE_EDGE) * 100).toFixed(2)}%. Это не официальная статистика Spribe.`;
}

function currentMultiplier() {
  if (!activeRound) return 1;
  return Math.min(DEMO_MAX_CRASH, multiplierAt(Math.max(0, serverNow() - Number(activeRound.startAt))));
}

function serverNow() {
  return Date.now() + serverOffsetMs;
}

function updateStats() {
  $('round-count').textContent = String(roundsStarted);
  $('win-count').textContent = String(wins);
  $('loss-count').textContent = String(losses);
  const net = round2(totalReturned - totalWagered);
  $('net-result').textContent = signedCredits(net);
  $('net-result').classList.toggle('negative', net < 0);
}

function slotInputsLocked(slot) {
  return apiBusy || state === 'booting' || state === 'unavailable' ||
    (state === 'countdown' && ['queued', 'cancelled'].includes(slot.status)) ||
    Boolean(slot.nextQueuedBet) || (state === 'flying' && slot.status === 'live');
}

function slotButtonState(slot) {
  const stake = readStake(slot);
  const queued = state === 'countdown' && slot.status === 'queued';
  const cancelled = state === 'countdown' && slot.status === 'cancelled';
  const live = state === 'flying' && slot.status === 'live';
  const locked = slotInputsLocked(slot);
  const actionLocked = apiBusy || state === 'booting' || state === 'unavailable';

  slot.input.disabled = locked;
  slot.targetInput.disabled = locked || slot.mode !== 'auto';
  slot.manualButton.disabled = locked;
  slot.autoButton.disabled = locked;
  slot.targetWrap.hidden = slot.mode !== 'auto';
  for (const amount of [1, 2, 5, 10]) $(`quick-${amount}-${slot.number}`).disabled = locked;
  $(`decrease-${slot.number}`).disabled = locked || stake === null || stake <= MIN_BET;
  $(`increase-${slot.number}`).disabled = locked || stake === null || stake >= MAX_BET;

  slot.action.classList.remove('is-cashout', 'is-cancel');
  if (live) {
    slot.actionTitle.textContent = 'ЗАБРАТЬ';
    slot.actionAmount.textContent = multiplierText(currentMultiplier());
    slot.action.disabled = apiBusy;
    slot.action.classList.add('is-cashout');
    return;
  }
  if (slot.nextQueuedBet && ['flying', 'complete'].includes(state)) {
    slot.actionTitle.textContent = 'ОТМЕНИТЬ';
    slot.actionAmount.textContent = `${credits(slot.nextQueuedBet.bet)} USD · след. раунд`;
    slot.action.disabled = actionLocked;
    slot.action.classList.add('is-cancel');
    return;
  }
  if (queued) {
    slot.actionTitle.textContent = 'ОТМЕНИТЬ';
    slot.actionAmount.textContent = `${credits(slot.stake)} USD`;
    slot.action.disabled = actionLocked;
    slot.action.classList.add('is-cancel');
    return;
  }
  if (cancelled) {
    slot.actionTitle.textContent = 'ОТМЕНЕНО';
    slot.actionAmount.textContent = 'Слот закрыт';
    slot.action.disabled = true;
    return;
  }
  if (state === 'flying') {
    slot.actionTitle.textContent = 'СТАВКА';
    slot.actionAmount.textContent = `${credits(stake ?? 0)} USD`;
    slot.action.disabled = actionLocked || stake === null || balance === null || stake > balance;
    return;
  }

  slot.actionTitle.textContent = 'СТАВКА';
  slot.actionAmount.textContent = `${credits(stake ?? 0)} USD`;
  slot.action.disabled = actionLocked || stake === null || balance === null || stake > balance || (state === 'countdown' && slot.status !== 'idle');
}

function updateSlot(slot) {
  slot.manualButton.setAttribute('aria-pressed', String(slot.mode === 'manual'));
  slot.autoButton.setAttribute('aria-pressed', String(slot.mode === 'auto'));
  slotButtonState(slot);
  updateSlotMath(slot);

  if (slot.validation) {
    setSlotMessage(slot, slot.validation, 'error');
    return;
  }
  if (state === 'booting') {
    setSlotMessage(slot, 'Подключаем сервер…');
  } else if (state === 'unavailable') {
    setSlotMessage(slot, 'Войди через аккаунт сайта, чтобы играть виртуальными кредитами.', 'error');
  } else if (state === 'countdown') {
    setSlotMessage(slot, slot.status === 'queued'
      ? `Сервер списал ${credits(slot.stake)} виртуальных USD · ставки ещё открыты`
      : slot.status === 'cancelled'
        ? 'Слот уже отменён · до конца этого раунда повторная ставка недоступна'
        : 'Раунд уже открыт · можно добавить второй слот');
  } else if (slot.nextQueuedBet && ['flying', 'complete'].includes(state)) {
    setSlotMessage(slot, `Следующий раунд: ${credits(slot.nextQueuedBet.bet)} виртуальных USD · нажми красную кнопку, чтобы отменить`);
  } else if (state === 'flying') {
    if (slot.status === 'live') {
      const modeText = slot.mode === 'auto' ? `Авто ${slot.target.toFixed(2)}× · ` : '';
      setSlotMessage(slot, `${modeText}сейчас ${multiplierText(currentMultiplier())} · расчёт выплаты проверит сервер`);
    } else if (slot.status === 'collected') {
      setSlotMessage(slot, `Сбор ${multiplierText(slot.collectedAt || 1)} · сервер начислил ${credits(slot.payout)} USD · можно поставить на следующий раунд`, 'success');
    } else if (slot.status === 'bust') {
      setSlotMessage(slot, `Ставка потеряна: ${credits(slot.stake)} USD · можно поставить на следующий раунд`, 'error');
    } else {
      setSlotMessage(slot, 'Слот свободен · ставка будет на следующий серверный раунд');
    }
  } else if (state === 'complete' && slot.status === 'collected') {
    setSlotMessage(slot, `Серверный сбор ${multiplierText(slot.collectedAt || 1)} · ${credits(slot.payout)} USD`, 'success');
  } else if (state === 'complete' && slot.status === 'bust') {
    setSlotMessage(slot, 'Последний серверный раунд: ставка потеряна', 'error');
  } else {
    setSlotMessage(slot, slot.mode === 'auto'
      ? `Автосбор ${slot.targetInput.value || '—'}× · виртуальный баланс сайта`
      : 'Нажми, чтобы поставить виртуальные кредиты');
  }
}

function updateAllSlots() {
  for (const slot of slots) updateSlot(slot);
  $('reset-demo').disabled = apiBusy || state === 'booting' || state === 'unavailable';
}

function updateFlightVisual(elapsedMs, rawMultiplier) {
  const visible = Math.max(1, Math.min(rawMultiplier, DEMO_MAX_CRASH));
  const x = Math.min(770, 18 + Math.max(0, elapsedMs) * 0.043);
  const y = Math.max(36, 310 - Math.log(Math.max(1, visible)) * 60);
  const dx = x - 18;
  const dy = y - 310;
  const d = `M 18 310 C ${18 + dx * 0.28} ${310 + dy * 0.06}, ${18 + dx * 0.72} ${310 + dy * 0.72}, ${x} ${y}`;
  curve.setAttribute('d', d);
  curveGlow.setAttribute('d', d);
  planeMarker.setAttribute('transform', `translate(${x} ${y}) rotate(-12)`);
  const planeFrame = Math.floor(Math.max(0, Number(elapsedMs) || 0) / 150) % 4;
  planeSprite.setAttribute('href', `${PLANE_SPRITE_BASE}${planeFrame}.svg`);
  multiplierOutput.textContent = multiplierText(visible);
}

function renderCrashHistory() {
  crashHistoryList.replaceChildren();
  if (!recentRounds.length) {
    const empty = document.createElement('li');
    empty.className = 'history-empty';
    empty.textContent = 'Серверная история появится после первого завершённого раунда';
    crashHistoryList.append(empty);
    return;
  }
  for (const round of recentRounds) {
    const item = document.createElement('li');
    if (Number(round.crash) >= 3) item.className = 'is-high';
    item.textContent = crashText(round.crash);
    item.setAttribute('aria-label', `Раунд ${round.id}: серверный крах ${crashText(round.crash)}`);
    crashHistoryList.append(item);
  }
}

function renderBetHistory() {
  betHistoryList.replaceChildren();
  const rows = [...activeBets, ...recentBets].slice(0, MAX_BET_HISTORY);
  if (!rows.length) {
    const empty = document.createElement('li');
    empty.className = 'ledger-empty';
    empty.textContent = 'История появится после первого серверного раунда.';
    betHistoryList.append(empty);
    return;
  }
  for (const bet of rows) {
    const row = document.createElement('li');
    row.className = 'ledger-row';
    const values = [
      `#${bet.round}`,
      `Слот ${bet.slot} · ${bet.result}`,
      credits(bet.stake),
      bet.multiplier ? multiplierText(bet.multiplier) : crashText(bet.crash),
      credits(bet.payout),
    ];
    values.forEach((value, index) => {
      const cell = document.createElement('span');
      cell.textContent = value;
      if (index === 4) cell.className = bet.payout > bet.stake ? 'positive' : (bet.payout === 0 ? 'negative' : '');
      row.append(cell);
    });
    betHistoryList.append(row);
  }
}

function betRowsFromRound(round) {
  const bets = Array.isArray(round?.bets) ? round.bets : [];
  return bets.filter(bet => bet.status !== 'cancelled').map(bet => ({
    round: round.roundId || round.id,
    slot: bet.slot,
    stake: Number(bet.bet) || 0,
    result: bet.status === 'collected'
      ? (bet.settleType === 'auto' ? 'авто-сбор' : 'сбор')
      : bet.status === 'lost' ? 'крах' : bet.status === 'active' ? 'в игре' : '—',
    multiplier: Number(bet.collectedAt) || 0,
    payout: Number(bet.win) || 0,
    crash: Number(round.crashPoint ?? round.crash) || 0,
  }));
}

function renderHistory(payload = {}) {
  recentRounds = Array.isArray(payload.rounds) ? payload.rounds.map(round => ({
    id: round.roundId || round.id,
    crash: Number(round.crashPoint),
  })) : [];
  recentBets = (Array.isArray(payload.rounds) ? payload.rounds.flatMap(betRowsFromRound) : []).slice(0, MAX_BET_HISTORY);
  const stats = payload.stats || {};
  roundsStarted = Number(stats.rounds) || 0;
  wins = Number(stats.wins) || 0;
  losses = Number(stats.losses) || 0;
  totalWagered = Number(stats.wagered) || 0;
  totalReturned = Number(stats.returned) || 0;
  updateStats();
  renderCrashHistory();
  renderBetHistory();
}

function applyRound(round) {
  latestRound = round || null;
  if (!round) {
    activeRound = null;
    state = 'ready';
    clearSlotRoundState();
    multiplierOutput.textContent = '1.00×';
    countdownOutput.textContent = '';
    playfield.classList.remove('is-collected', 'is-crashed');
    updateAllSlots();
    stopHeartbeatIfIdle();
    return;
  }

  const status = String(round.status || '');
  activeRound = ['betting', 'flying'].includes(status) ? round : null;
  if (Number.isFinite(Number(round.serverTime))) serverOffsetMs = Number(round.serverTime) - Date.now();
  for (const slot of slots) {
    const bet = (Array.isArray(round.bets) ? round.bets : []).find(item => Number(item.slot) === slot.number);
    const queuedNext = (Array.isArray(round.queuedBets) ? round.queuedBets : []).find(item => Number(item.slot) === slot.number && item.status === 'queued');
    slot.nextQueuedBet = queuedNext ? { ...queuedNext } : null;
    slot.validation = '';
    if (!bet) {
      slot.status = 'idle';
      slot.stake = 0;
      slot.collectedAt = null;
      slot.payout = 0;
      continue;
    }
    slot.stake = Number(bet.bet) || 0;
    slot.target = bet.autoTarget == null ? 2 : Number(bet.autoTarget);
    slot.mode = bet.autoTarget == null ? 'manual' : 'auto';
    slot.input.value = slot.stake.toFixed(2);
    slot.targetInput.value = slot.target.toFixed(2);
    slot.collectedAt = bet.collectedAt == null ? null : Number(bet.collectedAt);
    slot.payout = Number(bet.win) || 0;
    slot.status = bet.status === 'active'
      ? (status === 'betting' ? 'queued' : 'live')
      : bet.status === 'collected' ? 'collected'
        : bet.status === 'lost' ? 'bust'
          : bet.status === 'cancelled' ? 'cancelled' : 'idle';
    slot.validation = '';
    slot.pendingRequestId = '';
  }

  if (status === 'betting') {
    state = 'countdown';
    playfield.classList.remove('is-collected', 'is-crashed');
    announce(`Раунд ${round.roundId}: окно виртуальных ставок открыто.`);
    startHeartbeat();
    startAnimationLoop();
  } else if (status === 'flying') {
    state = 'flying';
    playfield.classList.remove('is-collected', 'is-crashed');
    announce(`Раунд ${round.roundId} идёт. Множитель отображается; cashout проверяет сервер.`);
    startHeartbeat();
    startAnimationLoop();
  } else if (status === 'settled') {
    state = 'complete';
    activeRound = null;
    const crash = Number(round.crashPoint ?? round.crash ?? 1);
    updateFlightVisual(Math.max(0, Number(round.crashAt) - Number(round.startAt)), Math.max(1, crash));
    multiplierOutput.textContent = crashText(crash);
    countdownOutput.textContent = '';
    playfield.classList.add('is-crashed');
    playfield.classList.remove('is-collected');
    announce(`Раунд ${round.roundId} сохранён сервером. Крах на ${crashText(crash)}.`);
    stopHeartbeatIfIdle();
  } else {
    state = 'ready';
    activeRound = null;
    clearSlotRoundState();
    countdownOutput.textContent = '';
    if (status === 'cancelled') announce('Ставка отменена сервером и возвращена на виртуальный баланс.');
    stopHeartbeatIfIdle();
  }
  updateAllSlots();
  renderBetHistoryWithActive();
}

function clearSlotRoundState() {
  for (const slot of slots) {
    slot.status = 'idle';
    slot.stake = 0;
    slot.collectedAt = null;
    slot.payout = 0;
    slot.validation = '';
    slot.nextQueuedBet = null;
  }
}

function renderBetHistoryWithActive() {
  activeBets = activeRound
    ? betRowsFromRound(activeRound).map(bet => ({ ...bet, result: bet.result === 'в игре' ? (state === 'countdown' ? 'ожидает' : 'в игре') : bet.result }))
    : [];
  renderBetHistory();
}

function startAnimationLoop() {
  if (!animationId) animationId = requestAnimationFrame(tickBoard);
}

function stopAnimationLoop() {
  if (animationId) cancelAnimationFrame(animationId);
  animationId = 0;
}

function tickBoard() {
  animationId = 0;
  if (state === 'countdown' && activeRound) {
    const remaining = Math.max(0, Number(activeRound.startAt) - serverNow());
    if (remaining > 0) {
      countdownOutput.textContent = `СТАВКИ ЗАКРОЮТСЯ ЧЕРЕЗ ${(remaining / 1000).toFixed(1)} С`;
    } else {
      countdownOutput.textContent = '';
      state = 'flying';
      announce(`Раунд ${activeRound.roundId} начался по времени сервера.`);
      refreshRound(true);
    }
    updateAllSlots();
  } else if (state === 'flying' && activeRound) {
    const elapsed = Math.max(0, serverNow() - Number(activeRound.startAt));
    const current = Math.min(multiplierAt(elapsed), DEMO_MAX_CRASH);
    updateFlightVisual(elapsed, current);
    for (const slot of slots) if (slot.status === 'live') updateSlot(slot);
  } else {
    stopAnimationLoop();
    return;
  }
  animationId = requestAnimationFrame(tickBoard);
}

function startHeartbeat() {
  if (pollTimer) return;
  pollTimer = window.setInterval(() => refreshRound(true), POLL_MS);
}

function stopHeartbeatIfIdle() {
  if (['betting', 'flying'].includes(activeRound?.status)) return;
  if (pollTimer) window.clearInterval(pollTimer);
  pollTimer = 0;
  stopAnimationLoop();
}

async function refreshRound(quiet = false) {
  if (refreshBusy || apiBusy || !gameContext.token) return;
  refreshBusy = true;
  try {
    const data = await api(`${API}/round/resume`);
    if (Number.isFinite(Number(data.serverTime))) serverOffsetMs = Number(data.serverTime) - Date.now();
    if (data.tokens != null) setBalance(data.tokens, data.nonce);
    if (data.round) {
      const previousStatus = latestRound?.status;
      applyRound(data.round);
      if (data.settledRound || (data.round.status === 'settled' && previousStatus !== 'settled')) await loadHistory();
    } else if (!data.active) {
      applyRound(null);
    }
  } catch (error) {
    if (!quiet) announce(error.message);
  } finally {
    refreshBusy = false;
  }
}

async function loadHistory() {
  const data = await api(`${API}/history?limit=${MAX_ROUND_HISTORY}`);
  renderHistory(data);
}

function readStake(slot) {
  const value = Number(slot.input.value);
  if (!Number.isFinite(value) || value < MIN_BET || value > MAX_BET || Math.abs(Math.round(value * 100) - value * 100) > 1e-6) return null;
  return round2(value);
}

function readTarget(slot) {
  const value = Number(slot.targetInput.value);
  if (!Number.isFinite(value) || value < MIN_TARGET || value > MAX_TARGET) return null;
  return Math.round(value * 100) / 100;
}

function nextRequestId(slot) {
  if (!slot.pendingRequestId) slot.pendingRequestId = makeRequestId();
  return slot.pendingRequestId;
}

function validateSlot(slot) {
  clearValidation(slot);
  const bet = readStake(slot);
  const target = slot.mode === 'auto' ? readTarget(slot) : null;
  if (bet === null) {
    slot.validation = `Ставка должна быть от ${MIN_BET} до ${MAX_BET} виртуальных USD (до 2 знаков).`;
  } else if (slot.mode === 'auto' && target === null) {
    slot.validation = `Цель автосбора должна быть от ${MIN_TARGET.toFixed(2)}× до ${MAX_TARGET}×.`;
  }
  if (slot.validation) {
    updateSlot(slot);
    return null;
  }
  return { bet, target };
}

async function queueSlot(slot) {
  const values = validateSlot(slot);
  if (!values || apiBusy) return;
  if (balance != null && values.bet > balance) {
    slot.validation = 'Недостаточно виртуальных средств на балансе сайта. Открой Account, пополни тестовый баланс или уменьши ставку.';
    updateSlot(slot);
    return;
  }
  const payload = {
    requestId: nextRequestId(slot),
    slot: slot.number,
    bet: values.bet,
    mode: slot.mode,
    ...(slot.mode === 'auto' ? { target: values.target } : {}),
  };
  if (state === 'countdown' && activeRound) payload.roundId = activeRound.roundId;
  apiBusy = true;
  updateAllSlots();
  try {
    const data = state === 'countdown'
      ? await api(`${API}/round/join`, payload)
      : await api(`${API}/round/start`, payload);
    slot.pendingRequestId = '';
    if (data.tokens != null) setBalance(data.tokens, data.nonce);
    applyRound(data);
  } catch (error) {
    const serverBalance = error.data?.tokens ?? error.data?.balance;
    if (serverBalance != null) setBalance(serverBalance, error.data?.nonce);
    slot.validation = error.message;
    updateSlot(slot);
    announce(error.message);
  } finally {
    apiBusy = false;
    updateAllSlots();
  }
}

async function cancelQueuedSlot(slot) {
  if (state !== 'countdown' || !activeRound || slot.status !== 'queued' || apiBusy) return;
  apiBusy = true;
  updateAllSlots();
  let refreshAfter = false;
  try {
    const data = await api(`${API}/round/cancel`, { roundId: activeRound.roundId, slot: slot.number });
    if (data.tokens != null) setBalance(data.tokens, data.nonce);
    applyRound(data);
  } catch (error) {
    announce(error.message);
    slot.validation = error.message;
    updateSlot(slot);
    refreshAfter = error.status === 409;
  } finally {
    apiBusy = false;
    updateAllSlots();
  }
  if (refreshAfter) await refreshRound(true);
}

async function queueNextSlot(slot) {
  const values = validateSlot(slot);
  if (!values || apiBusy) return;
  if (state !== 'flying' || !activeRound) {
    await refreshRound(true);
    return;
  }
  if (balance != null && values.bet > balance) {
    slot.validation = 'Недостаточно виртуальных средств для ставки на следующий раунд.';
    updateSlot(slot);
    return;
  }
  const payload = {
    requestId: nextRequestId(slot),
    roundId: activeRound.roundId,
    slot: slot.number,
    bet: values.bet,
    mode: slot.mode,
    ...(slot.mode === 'auto' ? { target: values.target } : {}),
  };
  apiBusy = true;
  updateAllSlots();
  let refreshAfter = false;
  try {
    const data = await api(`${API}/round/queue`, payload);
    slot.pendingRequestId = '';
    if (data.tokens != null) setBalance(data.tokens, data.nonce);
    applyRound(data);
  } catch (error) {
    slot.validation = error.message;
    updateSlot(slot);
    announce(error.message);
    refreshAfter = error.status === 409;
  } finally {
    apiBusy = false;
    updateAllSlots();
  }
  if (refreshAfter) await refreshRound(true);
}

async function cancelNextQueuedSlot(slot) {
  if (!slot.nextQueuedBet || apiBusy) return;
  apiBusy = true;
  updateAllSlots();
  let refreshAfter = false;
  try {
    const data = await api(`${API}/round/queue/cancel`, {
      roundId: slot.nextQueuedBet.sourceRoundId,
      slot: slot.number,
    });
    slot.pendingRequestId = '';
    if (data.tokens != null) setBalance(data.tokens, data.nonce);
    applyRound(data);
    if (data.settledRound || data.status === 'settled') await loadHistory();
  } catch (error) {
    announce(error.message);
    refreshAfter = true;
  } finally {
    apiBusy = false;
    updateAllSlots();
  }
  if (refreshAfter) await refreshRound(true);
}

async function cashOutSlot(slot) {
  if (state !== 'flying' || slot.status !== 'live' || !activeRound || apiBusy) return;
  apiBusy = true;
  updateAllSlots();
  let refreshAfter = false;
  try {
    const data = await api(`${API}/round/cashout`, { roundId: activeRound.roundId, slot: slot.number });
    if (data.tokens != null) setBalance(data.tokens, data.nonce);
    applyRound(data);
    if (data.status === 'settled' || data.settledRound) await loadHistory();
    refreshAfter = data.status === 'settled' && Array.isArray(data.queuedBets) && data.queuedBets.length > 0;
  } catch (error) {
    announce(error.message);
    refreshAfter = true;
  } finally {
    apiBusy = false;
    updateAllSlots();
  }
  if (refreshAfter) await refreshRound(true);
}

async function activateSlot(slot) {
  if (apiBusy || state === 'booting' || state === 'unavailable') return;
  if (slot.nextQueuedBet) {
    await cancelNextQueuedSlot(slot);
    return;
  }
  if (state === 'flying') {
    if (slot.status === 'live') await cashOutSlot(slot);
    else await queueNextSlot(slot);
    return;
  }
  if (state === 'countdown' && slot.status === 'queued') {
    await cancelQueuedSlot(slot);
    return;
  }
  if ((state === 'ready' || state === 'complete' || state === 'countdown') && (slot.status === 'idle' || state === 'complete')) {
    await queueSlot(slot);
  }
}

function setMode(slot, mode) {
  if (slotInputsLocked(slot)) return;
  slot.mode = mode;
  clearValidation(slot);
  updateSlot(slot);
  updateMathPopover();
}

function adjustStake(slot, value) {
  if (slotInputsLocked(slot)) return;
  const current = readStake(slot) ?? MIN_BET;
  const next = Math.min(MAX_BET, Math.max(MIN_BET, round2(value ?? current)));
  slot.input.value = next.toFixed(2);
  clearValidation(slot);
  updateSlot(slot);
}

function setTab(tab) {
  const isBets = tab === 'bets';
  $('tab-my-bets').setAttribute('aria-selected', String(isBets));
  $('tab-stats').setAttribute('aria-selected', String(!isBets));
  $('my-bets-pane').hidden = !isBets;
  $('stats-pane').hidden = isBets;
}

async function refreshServerData() {
  if (apiBusy || refreshBusy || !gameContext.token) return;
  refreshBusy = true;
  $('reset-demo').disabled = true;
  try {
    const resume = await api(`${API}/round/resume`);
    if (resume.tokens != null) setBalance(resume.tokens, resume.nonce);
    if (resume.round) applyRound(resume.round);
    else applyRound(null);
    await loadHistory();
    announce('Баланс и серверная история обновлены.');
  } catch (error) {
    announce(error.message);
  } finally {
    refreshBusy = false;
    updateAllSlots();
  }
}

function initializeSlot(slot) {
  slot.manualButton.addEventListener('click', () => setMode(slot, 'manual'));
  slot.autoButton.addEventListener('click', () => setMode(slot, 'auto'));
  slot.action.addEventListener('click', () => activateSlot(slot));
  slot.input.addEventListener('input', () => {
    clearValidation(slot);
    updateSlot(slot);
  });
  slot.targetInput.addEventListener('input', () => {
    clearValidation(slot);
    updateSlot(slot);
    updateMathPopover();
  });
  $(`decrease-${slot.number}`).addEventListener('click', () => adjustStake(slot, (readStake(slot) ?? MIN_BET) - 1));
  $(`increase-${slot.number}`).addEventListener('click', () => adjustStake(slot, (readStake(slot) ?? MIN_BET) + 1));
  for (const amount of [1, 2, 5, 10]) $(`quick-${amount}-${slot.number}`).addEventListener('click', () => adjustStake(slot, amount));
}

for (const slot of slots) initializeSlot(slot);
$('reset-demo').addEventListener('click', refreshServerData);
$('tab-my-bets').addEventListener('click', () => setTab('bets'));
$('tab-stats').addEventListener('click', () => setTab('stats'));

// Optional inspection of the archived Spribe UI. This nested frame is sandboxed,
// does not receive the site token, and is never used to play or settle local rounds.
const openClientButton = $('load-client');
const closeClientButton = $('close-client');
const clientViewer = $('client-viewer');
const clientWrap = $('frame-wrap');

function closeClient() {
  clientViewer.hidden = true;
  openClientButton.setAttribute('aria-expanded', 'false');
  clientWrap.replaceChildren();
  openClientButton.focus();
}

openClientButton.addEventListener('click', () => {
  if (!clientViewer.hidden) return;
  const frame = document.createElement('iframe');
  const params = new URLSearchParams({
    user: 'research_guest',
    operator: 'demo',
    currency: 'USD',
    lang: 'ru'
  });
  frame.title = 'Захваченный интерфейс Aviator без live-сервера';
  frame.setAttribute('sandbox', 'allow-scripts allow-pointer-lock');
  frame.setAttribute('allow', 'autoplay; fullscreen');
  frame.setAttribute('allowfullscreen', '');
  frame.setAttribute('referrerpolicy', 'no-referrer');
  frame.src = `client.html?${params.toString()}`;
  clientWrap.replaceChildren(frame);
  clientViewer.hidden = false;
  openClientButton.setAttribute('aria-expanded', 'true');
  closeClientButton.focus({ preventScroll: true });
});

closeClientButton.addEventListener('click', closeClient);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !clientViewer.hidden) closeClient();
});

function showUnavailable(error) {
  state = 'unavailable';
  balanceOutput.textContent = '—';
  announce(error?.message || 'Не удалось подключить виртуальный баланс сайта. Войди через каталог и перезагрузи игру.');
  updateAllSlots();
}

async function initialize() {
  updateAllSlots();
  updateStats();
  renderCrashHistory();
  renderBetHistory();
  updateMathPopover();
  setTab('bets');
  if (gameContext.game && gameContext.game !== GAME_ID) {
    showUnavailable(new Error('Неверная конфигурация локальной игры. Перезагрузи Aviator из каталога.'));
    return;
  }
  if (!gameContext.token) {
    showUnavailable(new Error('Войди через аккаунт сайта, чтобы использовать его виртуальный баланс.'));
    return;
  }
  try {
    const resume = await api(`${API}/round/resume`);
    if (resume.tokens != null) setBalance(resume.tokens, resume.nonce);
    if (resume.round) applyRound(resume.round);
    else applyRound(null);
    await loadHistory();
    if (!activeRound && latestRound?.status !== 'settled') {
      state = 'ready';
      announce('Поставь виртуальные кредиты сайта в один или оба слота, чтобы начать серверный раунд.');
      updateAllSlots();
    }
  } catch (error) {
    showUnavailable(error);
  }
}

window.__AVIATOR_READY = initialize();
