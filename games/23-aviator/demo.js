import {
  DEMO_HOUSE_EDGE,
  DEMO_MAX_CRASH,
  crashPointFromUniform,
  multiplierAt,
  probabilityToReach
} from './demo-model.mjs';

const $ = id => document.getElementById(id);
const START_BALANCE = 30000;
const MAX_BET = 1000;
const MIN_TARGET = 1.01;
const MAX_TARGET = 50;
const COUNTDOWN_MS = 1400;
const MAX_ROUND_HISTORY = 18;
const MAX_BET_HISTORY = 24;
const moneyFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

let balance = START_BALANCE;
let state = 'ready';
let activeRound = null;
let pendingRound = null;
let animationId = 0;
let roundsStarted = 0;
let wins = 0;
let losses = 0;
let totalWagered = 0;
let totalReturned = 0;
let recentRounds = [];
let recentBets = [];

const slots = [0, 1].map(index => {
  const number = index + 1;
  return {
    index,
    number,
    mode: 'manual',
    status: 'idle',
    stake: 0,
    target: 2,
    collectedAt: 0,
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
    validation: ''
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
const betHistoryList = $('bet-history');
const crashHistoryList = $('recent-crashes');

function credits(value) {
  return moneyFormat.format(Math.max(0, value));
}

function floorCredits(value) {
  return Math.floor((value + 1e-9) * 100) / 100;
}

function roundCredits(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function signedCredits(value) {
  return `${value >= 0 ? '+' : '−'}${credits(Math.abs(value))}`;
}

function multiplierText(value) {
  const shown = Math.floor((value + 1e-10) * 100) / 100;
  return `${shown.toFixed(2)}×`;
}

function crashText(value) {
  return value < 1 ? '<1.00×' : multiplierText(value);
}

function randomUniform() {
  if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
    const sample = new Uint32Array(1);
    globalThis.crypto.getRandomValues(sample);
    return sample[0] / 0x100000000;
  }
  return Math.random();
}

function readStake(slot) {
  const value = Number(slot.input.value);
  if (!Number.isFinite(value) || value < 1 || value > MAX_BET) return null;
  return roundCredits(value);
}

function readTarget(slot) {
  const value = Number(slot.targetInput.value);
  if (!Number.isFinite(value) || value < MIN_TARGET || value > MAX_TARGET) return null;
  return value;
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

function updateSlotMath(slot) {
  const target = readTarget(slot);
  if (target === null) {
    slot.math.textContent = 'Цель 1.01×–50×';
    return;
  }
  const chance = probabilityToReach(target, DEMO_HOUSE_EDGE);
  slot.math.textContent = `Цель ${target.toFixed(2)}× · шанс модели ${(chance * 100).toFixed(2)}%`;
}

function updateMathPopover() {
  const target = readTarget(slots[0]);
  $('math-output').textContent = target === null
    ? 'Укажи цель от 1.01× до 50×, чтобы увидеть вероятность.'
    : `Цель ${target.toFixed(2)}× · шанс ${(probabilityToReach(target, DEMO_HOUSE_EDGE) * 100).toFixed(2)}% · теоретический возврат при фиксированной цели 99%`;
}

function updateBalance() {
  balanceOutput.textContent = credits(balance);
}

function updateStats() {
  $('round-count').textContent = String(roundsStarted);
  $('win-count').textContent = String(wins);
  $('loss-count').textContent = String(losses);
  const net = roundCredits(totalReturned - totalWagered);
  $('net-result').textContent = signedCredits(net);
  $('net-result').classList.toggle('negative', net < 0);
}

function slotButtonState(slot) {
  const stake = readStake(slot);
  const pending = state === 'countdown';
  const live = state === 'flying';
  const locked = live || (pending && slot.status === 'queued');

  slot.input.disabled = locked;
  slot.targetInput.disabled = locked || slot.mode !== 'auto';
  slot.manualButton.disabled = locked;
  slot.autoButton.disabled = locked;
  slot.targetWrap.hidden = slot.mode !== 'auto';
  for (const amount of [1, 2, 5, 10]) $(`quick-${amount}-${slot.number}`).disabled = locked;
  $(`decrease-${slot.number}`).disabled = locked || stake === null || stake <= 1;
  $(`increase-${slot.number}`).disabled = locked || stake === null || stake >= MAX_BET;

  slot.action.classList.remove('is-cashout', 'is-cancel');
  if (live) {
    if (slot.status === 'live') {
      slot.actionTitle.textContent = 'ЗАБРАТЬ';
      slot.actionAmount.textContent = 'USD';
      slot.action.disabled = false;
      slot.action.classList.add('is-cashout');
    } else if (slot.status === 'collected') {
      slot.actionTitle.textContent = 'СОБРАНО';
      slot.actionAmount.textContent = `${credits(slot.payout)} USD`;
      slot.action.disabled = true;
    } else if (slot.status === 'bust') {
      slot.actionTitle.textContent = 'ПРОИГРАЛО';
      slot.actionAmount.textContent = `${credits(slot.stake)} USD`;
      slot.action.disabled = true;
    } else {
      slot.actionTitle.textContent = 'РАУНД ИДЁТ';
      slot.actionAmount.textContent = '—';
      slot.action.disabled = true;
    }
    return;
  }

  if (pending && slot.status === 'queued') {
    slot.actionTitle.textContent = 'ОТМЕНИТЬ';
    slot.actionAmount.textContent = `${credits(slot.stake)} USD`;
    slot.action.disabled = false;
    slot.action.classList.add('is-cancel');
    return;
  }

  slot.actionTitle.textContent = 'СТАВКА';
  slot.actionAmount.textContent = `${credits(stake ?? 0)} USD`;
  slot.action.disabled = stake === null || stake > balance || (pending && slot.status !== 'idle');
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

  if (state === 'countdown') {
    setSlotMessage(slot, slot.status === 'queued'
      ? `Зарезервировано ${credits(slot.stake)} виртуальных USD`
      : 'Можно добавить эту ставку в раунд');
  } else if (state === 'flying') {
    if (slot.status === 'live') {
      const now = performance.now();
      const current = multiplierAt(Math.max(0, now - activeRound.startedAt));
      const visible = Math.floor(Math.min(current, DEMO_MAX_CRASH) * 100) / 100;
      const payout = floorCredits(slot.stake * Math.max(1, visible));
      const modeText = slot.mode === 'auto' ? `Авто ${slot.target.toFixed(2)}× · ` : '';
      setSlotMessage(slot, `${modeText}сейчас ${credits(payout)} USD`);
    } else if (slot.status === 'collected') {
      setSlotMessage(slot, `Сбор ${multiplierText(slot.collectedAt)} · ${credits(slot.payout)} USD`, 'success');
    } else if (slot.status === 'bust') {
      setSlotMessage(slot, `Ставка потеряна: ${credits(slot.stake)} USD`, 'error');
    } else {
      setSlotMessage(slot, 'Эта ставка не участвует в текущем раунде');
    }
  } else if (state === 'complete' && slot.status === 'collected') {
    setSlotMessage(slot, `Последний сбор ${multiplierText(slot.collectedAt)} · ${credits(slot.payout)} USD`, 'success');
  } else if (state === 'complete' && slot.status === 'bust') {
    setSlotMessage(slot, `Последний раунд: ставка потеряна`, 'error');
  } else {
    setSlotMessage(slot, slot.mode === 'auto'
      ? `Автосбор ${slot.targetInput.value || '—'}× при достижении цели`
      : 'Нажми, чтобы войти в раунд');
  }
}

function updateAllSlots() {
  for (const slot of slots) updateSlot(slot);
  $('reset-demo').disabled = state === 'flying' || state === 'countdown';
}

function updateFlightVisual(elapsedMs, rawMultiplier) {
  const visible = Math.min(rawMultiplier, DEMO_MAX_CRASH);
  const x = Math.min(770, 18 + Math.max(0, elapsedMs) * 0.043);
  const y = Math.max(36, 310 - Math.log(Math.max(1, visible)) * 60);
  const dx = x - 18;
  const dy = y - 310;
  const d = `M 18 310 C ${18 + dx * 0.28} ${310 + dy * 0.06}, ${18 + dx * 0.72} ${310 + dy * 0.72}, ${x} ${y}`;
  curve.setAttribute('d', d);
  curveGlow.setAttribute('d', d);
  planeMarker.setAttribute('transform', `translate(${x - 20} ${y - 16}) rotate(-12)`);
  multiplierOutput.textContent = multiplierText(visible);
}

function renderCrashHistory() {
  crashHistoryList.replaceChildren();
  if (!recentRounds.length) {
    const empty = document.createElement('li');
    empty.className = 'history-empty';
    empty.textContent = 'Результаты появятся после первого раунда';
    crashHistoryList.append(empty);
    return;
  }
  for (const round of recentRounds) {
    const item = document.createElement('li');
    if (round.crash >= 3) item.className = 'is-high';
    item.textContent = crashText(round.crash);
    item.setAttribute('aria-label', `Раунд ${round.id}: крах ${crashText(round.crash)}`);
    crashHistoryList.append(item);
  }
}

function renderBetHistory() {
  betHistoryList.replaceChildren();
  if (!recentBets.length) {
    const empty = document.createElement('li');
    empty.className = 'ledger-empty';
    empty.textContent = 'Твои виртуальные ставки появятся здесь. Другие игроки и live-ставки не подгружаются.';
    betHistoryList.append(empty);
    return;
  }
  for (const bet of recentBets) {
    const row = document.createElement('li');
    row.className = 'ledger-row';
    const values = [
      `#${bet.round}`,
      `Слот ${bet.slot} · ${bet.result}`,
      credits(bet.stake),
      bet.multiplier ? multiplierText(bet.multiplier) : crashText(bet.crash),
      credits(bet.payout)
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

function recordBet(slot, result, multiplier, payout, crash = activeRound?.crash ?? 0) {
  recentBets.unshift({
    round: activeRound?.id ?? roundsStarted,
    slot: slot.number,
    stake: slot.stake,
    result,
    multiplier,
    payout,
    crash
  });
  recentBets = recentBets.slice(0, MAX_BET_HISTORY);
  renderBetHistory();
}

function startCountdown() {
  if (state === 'complete') {
    for (const slot of slots) {
      slot.status = 'idle';
      slot.stake = 0;
      slot.target = 2;
      slot.collectedAt = 0;
      slot.payout = 0;
      slot.validation = '';
    }
  }
  state = 'countdown';
  pendingRound = { id: roundsStarted + 1, startedAt: performance.now() };
  countdownOutput.textContent = 'СТАВКИ ОТКРЫТЫ';
  playfield.classList.remove('is-collected', 'is-crashed');
  announce('Окно ставок открыто на короткое время. Можно поставить в один или два слота.');
}

function queueSlot(slot) {
  clearValidation(slot);
  const stake = readStake(slot);
  const target = slot.mode === 'auto' ? readTarget(slot) : Number(slot.targetInput.value || 2);
  if (stake === null) {
    slot.validation = 'Ставка должна быть от 1 до 1,000 виртуальных USD.';
    updateSlot(slot);
    return;
  }
  if (slot.mode === 'auto' && (target === null || target > MAX_TARGET)) {
    slot.validation = 'Цель автосбора должна быть от 1.01× до 50×.';
    updateSlot(slot);
    return;
  }
  if (stake > balance) {
    slot.validation = 'Недостаточно виртуальных USD. Уменьши ставку или сбрось демо.';
    updateSlot(slot);
    return;
  }

  if (state === 'ready' || state === 'complete') startCountdown();
  if (state !== 'countdown' || slot.status !== 'idle') return;

  balance = roundCredits(balance - stake);
  totalWagered = roundCredits(totalWagered + stake);
  slot.stake = stake;
  slot.target = target;
  slot.status = 'queued';
  slot.validation = '';
  updateBalance();
  updateStats();
  updateAllSlots();
  if (!animationId) animationId = requestAnimationFrame(tickCountdown);
}

function cancelQueuedSlot(slot) {
  if (state !== 'countdown' || slot.status !== 'queued') return;
  balance = roundCredits(balance + slot.stake);
  totalWagered = roundCredits(Math.max(0, totalWagered - slot.stake));
  slot.status = 'idle';
  slot.stake = 0;
  slot.validation = '';
  updateBalance();
  updateStats();
  if (!slots.some(item => item.status === 'queued')) {
    cancelAnimationFrame(animationId);
    animationId = 0;
    pendingRound = null;
    state = 'ready';
    countdownOutput.textContent = '';
    announce('Все ставки отменены. Можно настроить слоты и начать снова.');
  }
  updateAllSlots();
}

function tickCountdown(now) {
  if (state !== 'countdown' || !pendingRound) {
    animationId = 0;
    return;
  }
  if (!slots.some(slot => slot.status === 'queued')) {
    state = 'ready';
    pendingRound = null;
    animationId = 0;
    countdownOutput.textContent = '';
    updateAllSlots();
    return;
  }
  const remaining = COUNTDOWN_MS - Math.max(0, now - pendingRound.startedAt);
  if (remaining <= 0) {
    animationId = 0;
    beginFlight();
    return;
  }
  countdownOutput.textContent = `СТАВКИ ЗАКРОЮТСЯ ЧЕРЕЗ ${(remaining / 1000).toFixed(1)} С`;
  animationId = requestAnimationFrame(tickCountdown);
}

function beginFlight() {
  const queued = slots.filter(slot => slot.status === 'queued');
  if (!queued.length || !pendingRound) {
    state = 'ready';
    pendingRound = null;
    updateAllSlots();
    return;
  }
  roundsStarted += 1;
  activeRound = {
    id: roundsStarted,
    crash: crashPointFromUniform(randomUniform()),
    startedAt: performance.now(),
    current: 1
  };
  pendingRound = null;
  for (const slot of queued) slot.status = 'live';
  state = 'flying';
  countdownOutput.textContent = '';
  playfield.classList.remove('is-collected', 'is-crashed');
  announce(`Раунд ${activeRound.id} начался. Забери каждую ставку до краха.`);
  updateStats();
  updateAllSlots();
  animationId = requestAnimationFrame(tickFlight);
}

function collectSlot(slot, multiplier, automatic = false) {
  if (slot.status !== 'live' || !activeRound) return;
  const collectedAt = Math.max(1, Math.floor((multiplier + 1e-10) * 100) / 100);
  const payout = floorCredits(slot.stake * collectedAt);
  slot.status = 'collected';
  slot.collectedAt = collectedAt;
  slot.payout = payout;
  balance = roundCredits(balance + payout);
  totalReturned = roundCredits(totalReturned + payout);
  wins += 1;
  recordBet(slot, automatic ? 'авто-сбор' : 'сбор', collectedAt, payout);
  updateBalance();
  updateStats();
  updateSlot(slot);
  if (automatic) announce(`Слот ${slot.number}: автосбор ${multiplierText(collectedAt)} · возвращено ${credits(payout)} виртуальных USD.`);
  else announce(`Слот ${slot.number}: собрано ${multiplierText(collectedAt)} · возвращено ${credits(payout)} виртуальных USD.`);
}

function crashRound(crash) {
  if (state !== 'flying' || !activeRound) return;
  cancelAnimationFrame(animationId);
  const round = activeRound;
  const elapsed = Math.max(0, performance.now() - round.startedAt);
  updateFlightVisual(elapsed, Math.max(1, Math.min(crash, multiplierAt(elapsed))));
  for (const slot of slots) {
    if (slot.status !== 'live') continue;
    slot.status = 'bust';
    losses += 1;
    recordBet(slot, 'крах', 0, 0, crash);
  }
  recentRounds.unshift({ id: round.id, crash });
  recentRounds = recentRounds.slice(0, MAX_ROUND_HISTORY);
  activeRound = null;
  state = 'complete';
  playfield.classList.add('is-crashed');
  playfield.classList.remove('is-collected');
  multiplierOutput.textContent = crashText(crash);
  countdownOutput.textContent = '';
  announce(crash < 1
    ? 'Мгновенный крах ниже 1.00×. Незакрытые виртуальные ставки проиграли.'
    : `Крах на ${multiplierText(crash)}. Раунд завершён; можно ставить в следующем.`);
  updateBalance();
  updateStats();
  updateAllSlots();
  renderCrashHistory();
}

function tickFlight(now) {
  if (state !== 'flying' || !activeRound) {
    animationId = 0;
    return;
  }
  const elapsed = Math.max(0, now - activeRound.startedAt);
  const current = multiplierAt(elapsed);
  activeRound.current = current;
  updateFlightVisual(elapsed, current);

  for (const slot of slots) {
    if (slot.status === 'live' && slot.mode === 'auto' && activeRound.crash >= slot.target && current >= slot.target) {
      collectSlot(slot, slot.target, true);
    }
  }
  if (current >= activeRound.crash) {
    crashRound(activeRound.crash);
    animationId = 0;
    return;
  }
  for (const slot of slots) if (slot.status === 'live') updateSlot(slot);
  animationId = requestAnimationFrame(tickFlight);
}

function cashOutSlot(slot) {
  if (state !== 'flying' || slot.status !== 'live' || !activeRound) return;
  const now = performance.now();
  const elapsed = Math.max(0, now - activeRound.startedAt);
  const current = multiplierAt(elapsed);
  updateFlightVisual(elapsed, current);
  if (current >= activeRound.crash) {
    crashRound(activeRound.crash);
    animationId = 0;
    return;
  }
  collectSlot(slot, current, false);
}

function activateSlot(slot) {
  if (state === 'flying') {
    cashOutSlot(slot);
    return;
  }
  if (state === 'countdown' && slot.status === 'queued') {
    cancelQueuedSlot(slot);
    return;
  }
  if (state === 'countdown' && slot.status !== 'idle') return;
  if (state === 'ready' || state === 'complete' || (state === 'countdown' && slot.status === 'idle')) {
    queueSlot(slot);
  }
}

function setMode(slot, mode) {
  if (state === 'flying' || (state === 'countdown' && slot.status === 'queued')) return;
  slot.mode = mode;
  clearValidation(slot);
  updateSlot(slot);
  updateMathPopover();
}

function adjustStake(slot, value) {
  if (state === 'flying' || (state === 'countdown' && slot.status === 'queued')) return;
  const current = readStake(slot) ?? 1;
  const next = Math.min(MAX_BET, Math.max(1, roundCredits(value ?? current)));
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

function resetDemo() {
  if (state === 'flying' || state === 'countdown') return;
  cancelAnimationFrame(animationId);
  animationId = 0;
  balance = START_BALANCE;
  state = 'ready';
  activeRound = null;
  pendingRound = null;
  roundsStarted = 0;
  wins = 0;
  losses = 0;
  totalWagered = 0;
  totalReturned = 0;
  recentRounds = [];
  recentBets = [];
  for (const slot of slots) {
    slot.mode = 'manual';
    slot.status = 'idle';
    slot.stake = 0;
    slot.target = 2;
    slot.collectedAt = 0;
    slot.payout = 0;
    slot.input.value = '1.00';
    slot.targetInput.value = '2.00';
    slot.validation = '';
  }
  multiplierOutput.textContent = '1.00×';
  countdownOutput.textContent = '';
  curve.setAttribute('d', 'M 18 310');
  curveGlow.setAttribute('d', 'M 18 310');
  planeMarker.setAttribute('transform', 'translate(2 293) rotate(-12)');
  playfield.classList.remove('is-collected', 'is-crashed');
  announce('Демо сброшено. Баланс снова 30,000 виртуальных USD.');
  updateBalance();
  updateStats();
  updateAllSlots();
  renderCrashHistory();
  renderBetHistory();
  setTab('bets');
}

function configureSlot(slot) {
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
  $(`decrease-${slot.number}`).addEventListener('click', () => adjustStake(slot, (readStake(slot) ?? 1) - 1));
  $(`increase-${slot.number}`).addEventListener('click', () => adjustStake(slot, (readStake(slot) ?? 1) + 1));
  for (const amount of [1, 2, 5, 10]) {
    $(`quick-${amount}-${slot.number}`).addEventListener('click', () => adjustStake(slot, amount));
  }
}

for (const slot of slots) configureSlot(slot);
$('reset-demo').addEventListener('click', resetDemo);
$('tab-my-bets').addEventListener('click', () => setTab('bets'));
$('tab-stats').addEventListener('click', () => setTab('stats'));

// Optional inspection of the archived Spribe UI. This is not the playable local demo.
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
    lang: 'ru',
    token: 'offline-research-placeholder'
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

updateBalance();
updateStats();
updateAllSlots();
renderCrashHistory();
renderBetHistory();
updateMathPopover();
setTab('bets');
announce('Поставь виртуальную ставку в одном или обоих слотах, чтобы начать раунд.');
