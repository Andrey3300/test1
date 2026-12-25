import {
  DEMO_HOUSE_EDGE,
  DEMO_MAX_CRASH,
  crashPointFromUniform,
  expectedGrossReturn,
  multiplierAt,
  probabilityToReach
} from './demo-model.mjs';

const $ = id => document.getElementById(id);
const betInput = $('bet-amount');
const targetInput = $('cashout-target');
const autoInput = $('auto-cashout');
const roundButton = $('round-action');
const resetButton = $('reset-demo');
const statusLine = $('round-status');
const multiplierOutput = $('multiplier');
const playfield = $('playfield');
const curve = $('flight-curve');
const curveGlow = $('flight-glow');
const planeMarker = $('plane-marker');
const currentPayout = $('current-payout');
const roundHistory = $('round-history');

const START_BALANCE = 1000;
const MAX_BET = 1000;
const MIN_TARGET = 1.01;
const MAX_TARGET = 50;
const MAX_HISTORY = 6;
const moneyFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

let balance = START_BALANCE;
let state = 'ready';
let activeRound = null;
let animationId = 0;
let roundsStarted = 0;
let wins = 0;
let losses = 0;
let totalWagered = 0;
let totalReturned = 0;
let recentRounds = [];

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
  const sign = value >= 0 ? '+' : '−';
  return `${sign}${credits(Math.abs(value))}`;
}

function multiplierText(value) {
  const cents = Math.floor((value + 1e-10) * 100) / 100;
  return `${cents.toFixed(2)}×`;
}

function readBet() {
  const bet = Number(betInput.value);
  if (!Number.isFinite(bet) || bet < 1 || bet > MAX_BET) return null;
  return roundCredits(bet);
}

function readTarget() {
  const target = Number(targetInput.value);
  if (!Number.isFinite(target) || target < MIN_TARGET || target > MAX_TARGET) return null;
  return target;
}

function randomUniform() {
  if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
    const sample = new Uint32Array(1);
    globalThis.crypto.getRandomValues(sample);
    return sample[0] / 0x100000000;
  }
  return Math.random();
}

function setStatus(message, kind = '') {
  statusLine.textContent = message;
  statusLine.className = `round-status${kind ? ` ${kind}` : ''}`;
}

function renderHistory() {
  roundHistory.replaceChildren();
  if (!recentRounds.length) {
    const empty = document.createElement('li');
    empty.className = 'history-empty';
    empty.textContent = 'No rounds yet. Start one to see the local model in action.';
    roundHistory.append(empty);
    return;
  }

  for (const round of recentRounds) {
    const item = document.createElement('li');
    item.className = `history-item ${round.won ? 'is-win' : 'is-loss'}`;

    const badge = document.createElement('span');
    badge.className = 'history-badge';
    badge.textContent = round.won ? 'COLLECTED' : 'BUST';

    const detail = document.createElement('span');
    detail.className = 'history-detail';
    if (round.won) {
      detail.textContent = `Round ${round.id} · ${multiplierText(round.collectedAt)} · payout ${credits(round.payout)}`;
    } else {
      const crashLabel = round.crash < 1 ? '<1.00× instant' : `${multiplierText(round.crash)} crash`;
      detail.textContent = `Round ${round.id} · ${crashLabel} · bet ${credits(round.bet)}`;
    }

    const net = document.createElement('span');
    net.className = 'history-net';
    net.textContent = signedCredits(round.net);

    item.append(badge, detail, net);
    roundHistory.append(item);
  }
}

function renderStats() {
  $('balance-value').textContent = credits(balance);
  $('rounds-value').textContent = String(roundsStarted);
  $('record-value').textContent = `${wins} / ${losses}`;
  $('net-value').textContent = signedCredits(roundCredits(totalReturned - totalWagered));
  $('net-value').classList.toggle('negative', totalReturned < totalWagered);
}

function updateMath() {
  const bet = readBet();
  const target = readTarget();
  const valid = bet !== null && target !== null;
  $('math-error').hidden = valid;
  $('math-summary').hidden = !valid;

  if (valid) {
    const chance = probabilityToReach(target, DEMO_HOUSE_EDGE);
    const expected = expectedGrossReturn(bet, target, DEMO_HOUSE_EDGE);
    const expectedNet = expected - bet;
    $('math-target-label').textContent = `${target.toFixed(2)}×`;
    $('math-chance').textContent = `${(chance * 100).toFixed(2)}%`;
    $('math-hit-payout').textContent = `${credits(floorCredits(bet * target))} credits`;
    $('math-expected-return').textContent = `${credits(expected)} credits`;
    $('math-expected-net').textContent = `${signedCredits(expectedNet)} credits`;
  }

  updateControls();
}

function updateControls() {
  const flying = state === 'flying';
  betInput.disabled = flying;
  targetInput.disabled = flying;
  autoInput.disabled = flying;
  resetButton.disabled = flying;

  if (flying) {
    roundButton.textContent = 'Cash out now';
    roundButton.disabled = false;
    roundButton.classList.add('is-cashout');
  } else {
    roundButton.textContent = roundsStarted ? 'Start next round' : 'Start virtual round';
    roundButton.disabled = !readBet() || !readTarget() || readBet() > balance;
    roundButton.classList.remove('is-cashout');
  }

  if (!flying && readBet() !== null && readBet() > balance) {
    $('bet-error').textContent = 'Bet exceeds the remaining virtual balance.';
    $('bet-error').hidden = false;
  } else {
    $('bet-error').hidden = true;
  }
}

function updateFlightVisual(elapsedMs, rawMultiplier) {
  const visibleMultiplier = Math.min(rawMultiplier, DEMO_MAX_CRASH);
  const x = Math.min(770, 30 + Math.max(0, elapsedMs) * 0.042);
  const y = Math.max(42, 312 - Math.log(Math.max(1, visibleMultiplier)) * 60);
  const dx = x - 30;
  const dy = y - 312;
  const d = `M 30 312 C ${30 + dx * 0.28} ${312 + dy * 0.05}, ${30 + dx * 0.72} ${312 + dy * 0.7}, ${x} ${y}`;
  curve.setAttribute('d', d);
  curveGlow.setAttribute('d', d);
  planeMarker.setAttribute('transform', `translate(${x - 20} ${y - 16}) rotate(-12)`);
  multiplierOutput.textContent = multiplierText(visibleMultiplier);
  const payoutMultiplier = Math.floor((visibleMultiplier + 1e-10) * 100) / 100;
  currentPayout.textContent = `${credits(floorCredits(activeRound.bet * payoutMultiplier))} credits`;
}

function recordRound({ won, collectedAt = 0, automatic = false, crash = activeRound.crash }) {
  if (state !== 'flying' || !activeRound) return;
  cancelAnimationFrame(animationId);

  const round = activeRound;
  const payout = won ? floorCredits(round.bet * collectedAt) : 0;
  balance = roundCredits(balance + payout);
  totalReturned = roundCredits(totalReturned + payout);
  const net = roundCredits(payout - round.bet);
  if (won) wins += 1;
  else losses += 1;

  recentRounds.unshift({
    id: round.id,
    bet: round.bet,
    crash,
    won,
    collectedAt,
    payout,
    net,
    automatic
  });
  recentRounds = recentRounds.slice(0, MAX_HISTORY);
  activeRound = null;
  state = 'complete';
  playfield.classList.toggle('is-collected', won);
  playfield.classList.toggle('is-crashed', !won);

  if (won) {
    multiplierOutput.textContent = multiplierText(collectedAt);
    currentPayout.textContent = `${credits(payout)} credits returned`;
    setStatus(
      `${automatic ? 'Auto-collected' : 'Collected'} at ${multiplierText(collectedAt)}. ${credits(payout)} virtual credits returned; net ${signedCredits(net)}.`,
      'success'
    );
  } else {
    multiplierOutput.textContent = crash < 1 ? '<1.00×' : multiplierText(crash);
    currentPayout.textContent = '0.00 credits returned';
    setStatus(
      `${crash < 1 ? 'Instant bust below 1.00×' : `Crashed at ${multiplierText(crash)}`}. ${credits(round.bet)} virtual credits lost.`,
      'danger'
    );
  }

  renderStats();
  renderHistory();
  updateControls();
}

function tick(now) {
  if (state !== 'flying' || !activeRound) return;
  const elapsed = Math.max(0, now - activeRound.startedAt);
  const current = multiplierAt(elapsed);
  updateFlightVisual(elapsed, current);

  // The model's auto-target event is determined by the crash point, not by
  // animation-frame timing, so a background tab cannot accidentally miss it.
  if (activeRound.auto && activeRound.crash >= activeRound.target && current >= activeRound.target) {
    recordRound({ won: true, collectedAt: activeRound.target, automatic: true });
    return;
  }
  if (current >= activeRound.crash) {
    recordRound({ won: false, crash: activeRound.crash });
    return;
  }
  animationId = requestAnimationFrame(tick);
}

function startRound() {
  const bet = readBet();
  const target = readTarget();
  if (bet === null || target === null) {
    setStatus('Enter a valid virtual bet and cashout target to start.', 'danger');
    return;
  }
  if (bet > balance) {
    setStatus('The virtual bet is larger than the remaining demo balance.', 'danger');
    betInput.focus();
    return;
  }

  balance = roundCredits(balance - bet);
  totalWagered = roundCredits(totalWagered + bet);
  roundsStarted += 1;
  activeRound = {
    id: roundsStarted,
    bet,
    target,
    auto: autoInput.checked,
    crash: crashPointFromUniform(randomUniform()),
    startedAt: performance.now()
  };
  state = 'flying';
  playfield.classList.remove('is-collected', 'is-crashed');
  multiplierOutput.textContent = '1.00×';
  currentPayout.textContent = `${credits(bet)} credits at 1.00×`;
  $('round-number').textContent = `ROUND ${roundsStarted}`;
  setStatus(
    activeRound.auto
      ? `Round in progress. Auto cashout is set to ${target.toFixed(2)}×; you can also collect manually.`
      : 'Round in progress. Collect before the hidden crash point to keep the virtual payout.',
    'playing'
  );
  renderStats();
  updateControls();
  animationId = requestAnimationFrame(tick);
}

function cashOut() {
  if (state !== 'flying' || !activeRound) return;
  const now = performance.now();
  const elapsed = Math.max(0, now - activeRound.startedAt);
  const current = multiplierAt(elapsed);
  updateFlightVisual(elapsed, current);
  if (current >= activeRound.crash) {
    recordRound({ won: false, crash: activeRound.crash });
    return;
  }
  const collectedAt = Math.max(1, Math.floor((current + 1e-10) * 100) / 100);
  recordRound({ won: true, collectedAt, automatic: false });
}

function resetDemo() {
  if (state === 'flying') return;
  cancelAnimationFrame(animationId);
  balance = START_BALANCE;
  state = 'ready';
  activeRound = null;
  roundsStarted = 0;
  wins = 0;
  losses = 0;
  totalWagered = 0;
  totalReturned = 0;
  recentRounds = [];
  $('round-number').textContent = 'READY';
  multiplierOutput.textContent = '1.00×';
  currentPayout.textContent = 'Waiting for a round';
  curve.setAttribute('d', 'M 30 312');
  curveGlow.setAttribute('d', 'M 30 312');
  planeMarker.setAttribute('transform', 'translate(10 296) rotate(-12)');
  playfield.classList.remove('is-collected', 'is-crashed');
  setStatus('Demo reset. Start a virtual round whenever you are ready.');
  renderStats();
  renderHistory();
  updateControls();
}

betInput.addEventListener('input', updateMath);
targetInput.addEventListener('input', updateMath);
autoInput.addEventListener('change', () => {
  $('auto-description').textContent = autoInput.checked
    ? 'The demo will collect at the chosen target if the round reaches it.'
    : 'Manual collection stays available; the target above is also used for the probability panel.';
});
roundButton.addEventListener('click', () => state === 'flying' ? cashOut() : startRound());
resetButton.addEventListener('click', resetDemo);

// The captured Spribe page is kept as a separate, network-restricted client study.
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
    lang: 'en',
    token: 'offline-research-placeholder'
  });
  frame.title = 'Captured Aviator client interface, isolated without live round data';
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

renderStats();
renderHistory();
updateMath();
