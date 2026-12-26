const $ = id => document.getElementById(id);
const GAME_ID = '24-jetx';
const API = '/api/jetx';
const WALLET_SYNC_KEY = 'aurum.wallet.sync.v1';
const walletTabId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
const POLL_MS = 500;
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
    stake: 5,
    target: 2,
    collectedAt: null,
    payout: 0,
    input: $(`stake-${number}`),
    targetInput: $(`target-${number}`),
    targetWrap: $(`auto-options-${number}`),
    autoButton: $(`auto-mode-${number}`),
    action: $(`slot-action-${number}`),
    actionTitle: $(`action-title-${number}`),
    actionAmount: $(`action-amount-${number}`),
    message: $(`slot-state-${number}`),
    validation: '',
    pendingRequestId: '',
  };
});

const balanceOutput = $('balance-value');
const statusOutput = $('round-status');
const multiplierOutput = $('multiplier');
const countdownOutput = $('countdown');
const playfield = $('playfield');
const boardPhase = $('board-phase');
const boardMessage = $('board-message');
const planeMarker = $('plane-marker');
const betHistoryList = $('bet-history');
const crashHistoryList = $('recent-crashes');

let config = null;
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
let refreshAfterSettleId = null;
let historyPayload = { rounds: [], stats: {} };

function credits(value) {
  return moneyFormat.format(Math.max(0, Number(value) || 0));
}

function usd(value) {
  return `$ ${credits(value)}`;
}

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function signedCredits(value) {
  const amount = round2(value);
  return `${amount >= 0 ? '+' : '−'}${credits(Math.abs(amount))}`;
}

function multiplierValue(value) {
  return Math.floor((Number(value) + 1e-10) * 100) / 100;
}

function multiplierText(value) {
  return `${multiplierValue(value).toFixed(2)}×`;
}

function crashText(value) {
  return Number(value) < 1 ? '<1.00×' : multiplierText(value);
}

function makeRequestId() {
  try {
    if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') return globalThis.crypto.randomUUID();
  } catch {}
  return `jetx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

async function api(path, body) {
  if (!gameContext.token) throw new Error('Войди через аккаунт сайта, чтобы использовать его виртуальный баланс.');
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
    const error = new Error(data.message || data.error || 'Ошибка локального сервера JetX.');
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
}

function announce(message, kind = '') {
  statusOutput.textContent = message;
  statusOutput.classList.toggle('error', kind === 'error');
  statusOutput.classList.toggle('success', kind === 'success');
}

function notifyParentBalance(tokens, balanceNonce) {
  const amount = Number(tokens);
  if (!Number.isFinite(amount)) return;
  const message = { type: 'sim-balance', tokens: amount, nonce: Number(balanceNonce) || 0 };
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
  if (balance !== nextBalance || nonce !== nextNonce) {
    balance = nextBalance;
    nonce = nextNonce;
    balanceOutput.textContent = credits(balance);
    notifyParentBalance(balance, nonce);
  } else {
    balanceOutput.textContent = credits(balance);
  }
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

function serverNow() {
  return Date.now() + serverOffsetMs;
}

function currentMultiplier() {
  if (!activeRound) return 1;
  const elapsed = Math.max(0, serverNow() - Number(activeRound.startAt));
  const maxCrash = Number(config?.maxCrash) || 1000;
  return Math.min(maxCrash, Math.exp(elapsed / 5000));
}

function setSlotMessage(slot, message, kind = '') {
  slot.message.textContent = message;
  slot.message.classList.toggle('error', kind === 'error');
  slot.message.classList.toggle('success', kind === 'success');
}

function slotBetInRound(slot) {
  if (!activeRound) return null;
  return (Array.isArray(activeRound.bets) ? activeRound.bets : []).find(bet => Number(bet.slot) === slot.number) || null;
}

function updateSlot(slot) {
  const betInActiveRound = slotBetInRound(slot);
  const editingLocked = apiBusy || state === 'booting' || state === 'unavailable' || Boolean(betInActiveRound);
  const stake = readStake(slot);
  slot.input.disabled = editingLocked;
  slot.targetInput.disabled = editingLocked || slot.mode !== 'auto';
  slot.autoButton.disabled = editingLocked;
  slot.autoButton.checked = slot.mode === 'auto';
  slot.targetWrap.hidden = slot.mode !== 'auto';
  for (const amount of [20, 50, 100]) $(`quick-${amount}-${slot.number}`).disabled = editingLocked;
  const minimumBet = Number(config?.minBet) || 1;
  const maximumBet = Number(config?.maxBet) || 1000;
  const maxAvailable = balance === null ? 0 : Math.min(balance, maximumBet);
  $(`quick-max-${slot.number}`).disabled = editingLocked || maxAvailable < minimumBet;
  $(`target-decrease-${slot.number}`).disabled = editingLocked || slot.mode !== 'auto';
  $(`target-increase-${slot.number}`).disabled = editingLocked || slot.mode !== 'auto';
  $(`reset-slot-${slot.number}`).disabled = editingLocked;
  $(`decrease-${slot.number}`).disabled = editingLocked || stake === null || stake <= minimumBet;
  $(`increase-${slot.number}`).disabled = editingLocked || stake === null || stake >= maximumBet;
  slot.action.classList.remove('is-cashout', 'is-cancel');
  const actionUnavailable = apiBusy || state === 'booting' || state === 'unavailable' || stake === null || balance === null || stake > balance;

  if (activeRound?.status === 'betting' && betInActiveRound?.status === 'active') {
    slot.actionTitle.textContent = 'ОТМЕНИТЬ';
    slot.actionAmount.textContent = usd(betInActiveRound.bet);
    slot.action.disabled = apiBusy;
    slot.action.classList.add('is-cancel');
    setSlotMessage(slot, 'Ставка списана сервером · окно ставок ещё открыто');
    return;
  }
  if (state === 'countdown' && slot.status === 'cancelled') {
    slot.actionTitle.textContent = 'ОТМЕНЕНО';
    slot.actionAmount.textContent = 'Слот закрыт';
    slot.action.disabled = true;
    setSlotMessage(slot, 'Возврат зачислен · повторная ставка в этом раунде недоступна');
    return;
  }
  if (activeRound?.status === 'flying' && betInActiveRound?.status === 'active') {
    const shown = multiplierText(currentMultiplier());
    slot.actionTitle.textContent = 'ЗАБРАТЬ';
    slot.actionAmount.textContent = `${usd(betInActiveRound.bet)} × ${shown}`;
    slot.action.disabled = apiBusy;
    slot.action.classList.add('is-cashout');
    setSlotMessage(slot, slot.mode === 'auto'
      ? `Автосбор при ${Number(betInActiveRound.autoTarget).toFixed(2)}× · сервер рассчитал исход`
      : `Сейчас ${shown} · момент сбора проверяет сервер`);
    return;
  }
  if (activeRound && betInActiveRound?.status === 'collected') {
    slot.actionTitle.textContent = 'СОБРАНО';
    slot.actionAmount.textContent = usd(betInActiveRound.win);
    slot.action.disabled = true;
    setSlotMessage(slot, `Сервер начислил ${credits(betInActiveRound.win)} виртуальных USD на ${multiplierText(betInActiveRound.collectedAt)}`, 'success');
    return;
  }
  if (activeRound && betInActiveRound?.status === 'lost') {
    slot.actionTitle.textContent = 'КРАХ';
    slot.actionAmount.textContent = usd(betInActiveRound.bet);
    slot.action.disabled = true;
    setSlotMessage(slot, 'Ставка завершена · исход зафиксирован сервером', 'error');
    return;
  }
  if (activeRound && betInActiveRound?.status === 'cancelled') {
    slot.actionTitle.textContent = 'ОТМЕНЕНО';
    slot.actionAmount.textContent = 'Возвращено';
    slot.action.disabled = Boolean(activeRound);
    setSlotMessage(slot, 'Возврат зачислен на виртуальный баланс сайта');
    return;
  }
  if (state === 'flying' && !betInActiveRound) {
    slot.actionTitle.textContent = 'СЛЕДУЮЩИЙ РАУНД';
    slot.actionAmount.textContent = usd(stake || 0);
    slot.action.disabled = true;
    setSlotMessage(slot, 'Окно ставок закрыто · этот слот можно использовать после краха');
    return;
  }

  slot.actionTitle.textContent = state === 'countdown' ? 'ДОБАВИТЬ СТАВКУ' : 'СТАВКА';
  slot.actionAmount.textContent = usd(stake ?? 0);
  slot.action.disabled = actionUnavailable || (state === 'countdown' && Boolean(betInActiveRound));
  if (slot.validation) setSlotMessage(slot, slot.validation, 'error');
  else if (state === 'countdown') setSlotMessage(slot, 'Окно открыто · можно занять второй слот');
  else if (state === 'complete') setSlotMessage(slot, slot.status === 'collected'
    ? `Последний серверный сбор: ${credits(slot.payout)} USD · можно начать новый раунд`
    : slot.status === 'bust' ? 'Последний серверный раунд завершился крахом' : 'Готов к следующему локальному раунду');
  else if (state === 'ready') setSlotMessage(slot, 'Нажми, чтобы поставить виртуальные кредиты сайта');
  else if (state === 'booting') setSlotMessage(slot, 'Подключаем сервер JetX local…');
  else if (state === 'unavailable') setSlotMessage(slot, 'Войди в аккаунт сайта, чтобы играть виртуальными кредитами.', 'error');
}

function updateAllSlots() {
  for (const slot of slots) updateSlot(slot);
  const refreshButton = $('reset-demo');
  if (refreshButton) refreshButton.disabled = apiBusy || state === 'booting' || state === 'unavailable';
}

function updateFlightVisual(elapsedMs, rawMultiplier) {
  const maxCrash = Number(config?.maxCrash) || 1000;
  const visible = Math.max(1, Math.min(Number(rawMultiplier) || 1, maxCrash));
  const elapsed = Math.max(0, Number(elapsedMs) || 0);
  const x = Math.min(850, 420 + elapsed * 0.045);
  const y = Math.max(62, 190 - Math.log(visible) * 56);
  const pitch = Math.min(26, Math.max(0, Math.log(visible) * 22));
  planeMarker.setAttribute('transform', `translate(${x} ${y}) rotate(${-pitch.toFixed(1)})`);
}

function renderCrashHistory() {
  const rounds = Array.isArray(historyPayload.rounds) ? historyPayload.rounds.slice(0, 18) : [];
  if (!rounds.length) {
    crashHistoryList.innerHTML = '<li class="history-empty">История появится после первого завершённого раунда</li>';
    return;
  }
  crashHistoryList.replaceChildren(...rounds.map(round => {
    const item = document.createElement('li');
    const crash = Number(round.crashPoint);
    item.textContent = crashText(crash);
    item.title = `Раунд ${round.roundId || round.id} · серверный исход`;
    if (crash < 1.5) item.classList.add('is-low');
    else if (crash < 2.5) item.classList.add('is-mid');
    return item;
  }));
}

function betHistoryRows(round) {
  const bets = Array.isArray(round?.bets) ? round.bets : [];
  return bets.map(bet => ({
    roundId: round.roundId || round.id,
    slot: Number(bet.slot),
    status: String(bet.status || ''),
    bet: Number(bet.bet) || 0,
    collectedAt: bet.collectedAt == null ? null : Number(bet.collectedAt),
    win: Number(bet.win) || 0,
  }));
}

function renderBetHistory() {
  const rows = [];
  if (activeRound) rows.push(...betHistoryRows(activeRound));
  for (const round of (Array.isArray(historyPayload.rounds) ? historyPayload.rounds : [])) {
    if (activeRound && Number(round.id || round.roundId) === Number(activeRound.roundId)) continue;
    rows.push(...betHistoryRows(round));
  }
  if (!rows.length) {
    betHistoryList.innerHTML = '<li class="ledger-empty">История ставок появится после первого завершённого раунда.</li>';
    return;
  }
  betHistoryList.innerHTML = rows.slice(0, 30).map(row => {
    const outcome = row.status === 'collected' ? 'СОБРАНО' : row.status === 'lost' ? 'КРАХ' : row.status === 'active' ? 'В ИГРЕ' : row.status === 'cancelled' ? 'ОТМЕНЕНО' : '—';
    const outcomeClass = row.status === 'collected' ? 'outcome-win' : row.status === 'lost' ? 'outcome-loss' : '';
    const multiplier = row.collectedAt == null ? '—' : multiplierText(row.collectedAt);
    return `<li class="ledger-row"><span>#${Number(row.roundId) || '—'}</span><span class="${outcomeClass}">Слот ${Number(row.slot) || '—'} · ${outcome}</span><span>${credits(row.bet)}</span><span>${multiplier}</span><span>${credits(row.win)}</span></li>`;
  }).join('');
}

function renderStats() {
  const stats = historyPayload.stats || {};
  $('round-count').textContent = String(Number(stats.rounds) || 0);
  $('win-count').textContent = String(Number(stats.wins) || 0);
  $('loss-count').textContent = String(Number(stats.losses) || 0);
  const net = round2(Number(stats.returned || 0) - Number(stats.wagered || 0));
  $('net-result').textContent = signedCredits(net);
  $('net-result').classList.toggle('negative', net < 0);
}

function startAnimationLoop() {
  if (!animationId) animationId = requestAnimationFrame(tickBoard);
}

function stopAnimationLoop() {
  if (animationId) cancelAnimationFrame(animationId);
  animationId = 0;
}

function startHeartbeat() {
  if (!pollTimer) pollTimer = window.setInterval(() => refreshRound(true), POLL_MS);
}

function stopHeartbeatIfIdle() {
  if (activeRound && ['betting', 'flying'].includes(activeRound.status)) return;
  if (pollTimer) window.clearInterval(pollTimer);
  pollTimer = 0;
  stopAnimationLoop();
}

function tickBoard() {
  animationId = 0;
  if (state === 'countdown' && activeRound) {
    const remaining = Math.max(0, Number(activeRound.startAt) - serverNow());
    multiplierOutput.textContent = '1.00×';
    countdownOutput.textContent = String(Math.ceil(remaining / 1000));
    boardMessage.textContent = remaining > 0 ? 'СДЕЛАЙ СТАВКУ' : 'ГОТОВЬСЯ К ПОЛЁТУ';
  } else if (state === 'flying' && activeRound) {
    const elapsed = Math.max(0, serverNow() - Number(activeRound.startAt));
    const current = currentMultiplier();
    updateFlightVisual(elapsed, current);
    multiplierOutput.textContent = multiplierText(current);
    countdownOutput.textContent = '';
    boardMessage.textContent = 'СБОР ПОДТВЕРЖДАЕТ ЛОКАЛЬНЫЙ СЕРВЕР';
    for (const slot of slots) if (slot.status === 'live') updateSlot(slot);
  }
  if (activeRound && ['betting', 'flying'].includes(activeRound.status)) animationId = requestAnimationFrame(tickBoard);
}

function applyRound(round) {
  latestRound = round || null;
  activeRound = round && ['betting', 'flying'].includes(round.status) ? round : null;
  if (Number.isFinite(Number(round?.serverTime))) serverOffsetMs = Number(round.serverTime) - Date.now();
  if (round?.tokens != null) setBalance(round.tokens, round.nonce);

  if (!round) {
    for (const slot of slots) {
      slot.status = 'idle';
      slot.collectedAt = null;
      slot.payout = 0;
      slot.validation = '';
    }
    state = 'ready';
    playfield.classList.remove('is-flying', 'is-crashed', 'is-collected', 'is-countdown');
    boardPhase.textContent = 'СЕРВЕРНЫЙ РАУНД';
    boardMessage.textContent = 'JETX LOCAL · FUN MODE';
    multiplierOutput.textContent = '1.00×';
    countdownOutput.textContent = '';
    updateFlightVisual(0, 1);
    stopHeartbeatIfIdle();
    updateAllSlots();
    renderBetHistory();
    return;
  }

  const status = String(round.status);
  for (const slot of slots) {
    const bet = (Array.isArray(round.bets) ? round.bets : []).find(item => Number(item.slot) === slot.number);
    if (!bet) {
      slot.status = 'idle';
      slot.collectedAt = null;
      slot.payout = 0;
      slot.validation = '';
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
    updateFlightVisual(0, 1);
    playfield.classList.remove('is-flying', 'is-crashed', 'is-collected');
    playfield.classList.add('is-countdown');
    boardPhase.textContent = 'ОКНО СТАВОК ОТКРЫТО';
    announce(`Раунд ${round.roundId}: ставка списана виртуально, окно ставок открыто.`);
    startHeartbeat();
    startAnimationLoop();
  } else if (status === 'flying') {
    state = 'flying';
    playfield.classList.add('is-flying');
    playfield.classList.remove('is-crashed', 'is-collected', 'is-countdown');
    boardPhase.textContent = 'ПОЛЁТ · СБОР ПРОВЕРЯЕТ СЕРВЕР';
    announce(`Раунд ${round.roundId} идёт. Автоматический и ручной сбор рассчитывает сервер.`);
    startHeartbeat();
    startAnimationLoop();
  } else if (status === 'settled') {
    state = 'complete';
    const crash = Number(round.crashPoint ?? round.crash ?? 1);
    const elapsed = Math.max(0, Number(round.crashAt) - Number(round.startAt));
    updateFlightVisual(elapsed, Math.max(1, crash));
    multiplierOutput.textContent = crashText(crash);
    countdownOutput.textContent = '';
    playfield.classList.add('is-crashed');
    playfield.classList.remove('is-flying', 'is-collected', 'is-countdown');
    boardPhase.textContent = 'СЕРВЕРНЫЙ РАУНД ЗАВЕРШЁН';
    boardMessage.textContent = `КРАХ НА ${crashText(crash)}`;
    announce(`Раунд ${round.roundId} сохранён сервером. Крах на ${crashText(crash)}.`, 'success');
    stopHeartbeatIfIdle();
    if (refreshAfterSettleId !== Number(round.roundId)) {
      refreshAfterSettleId = Number(round.roundId);
      loadHistory().catch(error => announce(error.message, 'error'));
    }
  } else {
    state = 'complete';
    countdownOutput.textContent = '';
    playfield.classList.remove('is-flying', 'is-crashed', 'is-collected', 'is-countdown');
    boardPhase.textContent = status === 'cancelled' ? 'СТАВКА ВОЗВРАЩЕНА' : 'ГОТОВ К НОВОМУ РАУНДУ';
    boardMessage.textContent = status === 'cancelled' ? 'РАУНД ОТМЕНЁН' : 'JETX LOCAL · FUN MODE';
    announce(status === 'cancelled' ? 'Раунд отменён до старта, сумма возвращена на виртуальный баланс.' : 'Можно начать новый серверный раунд.');
    stopHeartbeatIfIdle();
  }
  updateAllSlots();
  renderBetHistory();
}

async function loadHistory() {
  const payload = await api(`${API}/history?limit=18`);
  historyPayload = payload || { rounds: [], stats: {} };
  renderCrashHistory();
  renderStats();
  renderBetHistory();
}

async function refreshRound(quiet = false) {
  if (refreshBusy || apiBusy || !gameContext.token) return;
  refreshBusy = true;
  try {
    const data = await api(`${API}/round/resume`);
    if (Number.isFinite(Number(data.serverTime))) serverOffsetMs = Number(data.serverTime) - Date.now();
    if (data.tokens != null) setBalance(data.tokens, data.nonce);
    applyRound(data.round || null);
  } catch (error) {
    if (!quiet) announce(error.message, 'error');
  } finally {
    refreshBusy = false;
  }
}

function readStake(slot) {
  const minBet = Number(config?.minBet) || 1;
  const maxBet = Number(config?.maxBet) || 1000;
  const value = Number(slot.input.value);
  if (!Number.isFinite(value) || value < minBet || value > maxBet || Math.abs(Math.round(value * 100) - value * 100) > 1e-6) return null;
  return round2(value);
}

function readTarget(slot) {
  const minTarget = Number(config?.minTarget) || 1.01;
  const maxTarget = Number(config?.maxTarget) || 100;
  const value = Number(slot.targetInput.value);
  if (!Number.isFinite(value) || value < minTarget || value > maxTarget) return null;
  return Math.round(value * 100) / 100;
}

function clearValidation(slot) {
  slot.validation = '';
  slot.message.classList.remove('error');
}

function validateSlot(slot) {
  clearValidation(slot);
  const bet = readStake(slot);
  const target = slot.mode === 'auto' ? readTarget(slot) : null;
  if (bet === null) slot.validation = `Ставка должна быть от ${config?.minBet || 1} до ${config?.maxBet || 1000} виртуальных USD (до 2 знаков).`;
  else if (slot.mode === 'auto' && target === null) slot.validation = `Автосбор должен быть от ${(config?.minTarget || 1.01).toFixed(2)}× до ${config?.maxTarget || 100}×.`;
  if (slot.validation) {
    updateSlot(slot);
    return null;
  }
  return { bet, target };
}

function nextRequestId(slot) {
  if (!slot.pendingRequestId) slot.pendingRequestId = makeRequestId();
  return slot.pendingRequestId;
}

async function placeBet(slot) {
  const values = validateSlot(slot);
  if (!values || apiBusy) return;
  if (balance != null && values.bet > balance) {
    slot.validation = 'Недостаточно виртуальных средств на балансе сайта. Пополни тестовый баланс в Account или уменьши ставку.';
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
  const joining = state === 'countdown' && activeRound;
  if (joining) payload.roundId = activeRound.roundId;
  apiBusy = true;
  updateAllSlots();
  try {
    const data = await api(`${API}/round/${joining ? 'join' : 'start'}`, payload);
    slot.pendingRequestId = '';
    if (data.tokens != null) setBalance(data.tokens, data.nonce);
    applyRound(data);
  } catch (error) {
    const serverBalance = error.data?.tokens ?? error.data?.balance;
    if (serverBalance != null) setBalance(serverBalance, error.data?.nonce);
    slot.validation = error.message;
    updateSlot(slot);
    announce(error.message, 'error');
    if (error.status === 409) refreshRound(true);
  } finally {
    apiBusy = false;
    updateAllSlots();
  }
}

async function cancelBet(slot) {
  if (state !== 'countdown' || !activeRound || apiBusy) return;
  apiBusy = true;
  updateAllSlots();
  try {
    const data = await api(`${API}/round/cancel`, { roundId: activeRound.roundId, slot: slot.number });
    if (data.tokens != null) setBalance(data.tokens, data.nonce);
    applyRound(data);
  } catch (error) {
    announce(error.message, 'error');
    slot.validation = error.message;
    updateSlot(slot);
    if (error.status === 409) refreshRound(true);
  } finally {
    apiBusy = false;
    updateAllSlots();
  }
}

async function cashOutSlot(slot) {
  if (state !== 'flying' || slot.status !== 'live' || !activeRound || apiBusy) return;
  apiBusy = true;
  updateAllSlots();
  try {
    const data = await api(`${API}/round/cashout`, { roundId: activeRound.roundId, slot: slot.number });
    if (data.tokens != null) setBalance(data.tokens, data.nonce);
    applyRound(data);
  } catch (error) {
    announce(error.message, 'error');
    if (error.status === 409) refreshRound(true);
  } finally {
    apiBusy = false;
    updateAllSlots();
  }
}

async function activateSlot(slot) {
  if (apiBusy || state === 'booting' || state === 'unavailable') return;
  const bet = slotBetInRound(slot);
  if (state === 'countdown' && bet?.status === 'active') {
    await cancelBet(slot);
    return;
  }
  if (state === 'flying' && slot.status === 'live') {
    await cashOutSlot(slot);
    return;
  }
  if (state === 'flying') return;
  if (state === 'countdown' && bet) return;
  if (state === 'ready' || state === 'complete' || state === 'countdown') await placeBet(slot);
}

function setMode(slot, mode) {
  if (slot.input.disabled) return;
  slot.mode = mode;
  slot.pendingRequestId = '';
  clearValidation(slot);
  updateSlot(slot);
}

function adjustStake(slot, value) {
  if (slot.input.disabled) return;
  const current = readStake(slot) ?? (Number(config?.minBet) || 1);
  const next = Math.min(Number(config?.maxBet) || 1000, Math.max(Number(config?.minBet) || 1, round2(value ?? current)));
  slot.input.value = next.toFixed(2);
  slot.pendingRequestId = '';
  clearValidation(slot);
  updateSlot(slot);
}

function adjustTarget(slot, value) {
  if (slot.targetInput.disabled) return;
  const minimum = Number(config?.minTarget) || 1.01;
  const maximum = Number(config?.maxTarget) || 100;
  const current = readTarget(slot) ?? (Number(slot.targetInput.value) || 2);
  const next = Math.min(maximum, Math.max(minimum, Math.round((value ?? current) * 100) / 100));
  slot.targetInput.value = next.toFixed(2);
  slot.pendingRequestId = '';
  clearValidation(slot);
  updateSlot(slot);
}

function resetSlot(slot) {
  if (slot.input.disabled) return;
  const minimum = Number(config?.minBet) || 1;
  const maximum = Number(config?.maxBet) || 1000;
  slot.mode = 'manual';
  slot.input.value = Math.min(maximum, Math.max(minimum, 5)).toFixed(2);
  slot.targetInput.value = '2.00';
  slot.pendingRequestId = '';
  clearValidation(slot);
  updateSlot(slot);
}

function initializeSlot(slot) {
  slot.autoButton.addEventListener('change', () => setMode(slot, slot.autoButton.checked ? 'auto' : 'manual'));
  slot.action.addEventListener('click', () => activateSlot(slot));
  slot.input.addEventListener('input', () => {
    slot.pendingRequestId = '';
    clearValidation(slot);
    updateSlot(slot);
  });
  slot.targetInput.addEventListener('input', () => {
    slot.pendingRequestId = '';
    clearValidation(slot);
    updateSlot(slot);
  });
  $(`decrease-${slot.number}`).addEventListener('click', () => adjustStake(slot, (readStake(slot) ?? 1) - 1));
  $(`increase-${slot.number}`).addEventListener('click', () => adjustStake(slot, (readStake(slot) ?? 1) + 1));
  for (const amount of [20, 50, 100]) $(`quick-${amount}-${slot.number}`).addEventListener('click', () => adjustStake(slot, amount));
  $(`quick-max-${slot.number}`).addEventListener('click', () => adjustStake(slot, Math.min(balance ?? 0, Number(config?.maxBet) || 1000)));
  $(`target-decrease-${slot.number}`).addEventListener('click', () => adjustTarget(slot, (readTarget(slot) ?? 2) - 0.1));
  $(`target-increase-${slot.number}`).addEventListener('click', () => adjustTarget(slot, (readTarget(slot) ?? 2) + 0.1));
  $(`reset-slot-${slot.number}`).addEventListener('click', () => resetSlot(slot));
}

for (const slot of slots) initializeSlot(slot);
$('reset-demo').addEventListener('click', async () => {
  if (apiBusy || refreshBusy) return;
  $('reset-demo').disabled = true;
  try {
    await refreshRound(false);
    await loadHistory();
    announce('Баланс и серверная история обновлены.', 'success');
  } catch (error) {
    announce(error.message, 'error');
  } finally {
    updateAllSlots();
  }
});

function showUnavailable(error) {
  state = 'unavailable';
  balanceOutput.textContent = '—';
  announce(error?.message || 'Не удалось подключить локальную JetX-модель. Войди через каталог и перезагрузи игру.', 'error');
  updateAllSlots();
}

async function initialize() {
  updateAllSlots();
  renderCrashHistory();
  renderBetHistory();
  renderStats();
  if (gameContext.game && gameContext.game !== GAME_ID) {
    showUnavailable(new Error('Неверная конфигурация локальной игры. Перезагрузи JetX из каталога.'));
    return;
  }
  if (!gameContext.token) {
    showUnavailable(new Error('Войди через аккаунт сайта, чтобы использовать его виртуальный баланс.'));
    return;
  }
  try {
    config = await api(`${API}/config`);
    for (const slot of slots) {
      slot.input.min = String(config.minBet);
      slot.input.max = String(config.maxBet);
      slot.targetInput.min = String(config.minTarget);
      slot.targetInput.max = String(config.maxTarget);
    }
    const resume = await api(`${API}/round/resume`);
    if (Number.isFinite(Number(resume.serverTime))) serverOffsetMs = Number(resume.serverTime) - Date.now();
    if (resume.tokens != null) setBalance(resume.tokens, resume.nonce);
    applyRound(resume.round || null);
    await loadHistory();
    if (!activeRound) updateAllSlots();
  } catch (error) {
    showUnavailable(error);
  }
}

window.__JETX_READY = initialize();
