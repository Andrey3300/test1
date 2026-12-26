import crypto from 'node:crypto';
import { MATH_ALL, math21ById, mathGrade } from './games21.js';
import { MINES22_ID, MINES_BET_RANGE, MINES_MODEL_DISCLOSURE, minesFieldConfig } from './mines22.js';
import { fairRng, hashSeed } from './engines.js';
import { engine21Spin, seedFrom, mulberry32 } from './engine21.js';
import { bonus21Options } from './bonus21.js';
import { nativeEffectiveCoins } from './native-stakes21.js';
import { TIGER, TIGER_COINS, tigerDraw } from './tiger21.js';
import { OX, OX_COINS, oxDraw } from './ox21.js';
import { WBS, wbsDraw } from './wbs21.js';
import { WBS_COINS, WBS_RULES, wbsCash } from './wbs-rules21.js';
import { BANDIT, banditDraw } from './bandit21.js';
import { BANDIT_BET_LEVELS, BANDIT_RULES } from './bandit-rules21.js';
import { RABBIT, rabbitDraw, rabbitBetAllowed } from './rabbit21.js';
import { RABBIT_CELLS } from './rabbit-rules21.js';
import { STREAK, STREAK_BETS, STREAK_DENOMS, streakBetAllowed, streakDraw } from './streak21.js';
import { COINS_BETS, COINS_DENOMS, coinsBetAllowed, coinsDraw } from './coins21.js';
import { ERUPTION_BETS, eruptionCash, eruptionSpin } from './eruption21.js';
import { CROWN_DENOMINATIONS, CROWN_LEVELS, crownCash, crownSpin } from './crown21.js';
import { HOT_COINS, HOT_LEVELS, hotCash, hotSpin } from './hot21.js';
import { WALKING_BETS, walkingSpin } from './walking21.js';
import { BOOK_DENOMS, bookCash, bookSpin } from './book21.js';
import { fallenSpin } from './fallen21.js';
import {
  AVIATOR23_ID,
  AVIATOR23_LAB_MODES,
  AVIATOR23_MAX_BET,
  AVIATOR23_MODEL_ASSUMPTIONS,
  AVIATOR23_MIN_BET,
  AVIATOR23_SEED_TAG,
  aviatorLabSpin,
  aviatorReplaySpin,
} from './aviator-model23.js';
import {
  JETX_ID,
  JETX_LAB_MODES,
  JETX_MAX_BET,
  JETX_MODEL_ASSUMPTIONS,
  JETX_MIN_BET,
  JETX_SEED_TAG,
  jetxLabSpin,
  jetxReplaySpin,
} from './jetx-model24.js';

const COINS = '19-crown-coins';
const ERUPTION = '21-cash-eruption';
const CROWN = '16-shining-crown';
const HOT = '02-hot-hot-fruit';
const WALKING = '13-walking-dead-2';
const BOOK = '11-book-of-dead';
const FALLEN = '20-book-of-the-fallen';
const CRASH_MODEL_IDS = new Set([AVIATOR23_ID, JETX_ID]);

export const GAME_SEED_TAGS = Object.freeze({
  [TIGER]: 'tiger-v1',
  [HOT]: 'hot-v1',
  [RABBIT]: 'rabbit-v1',
  [BOOK]: 'book-v1',
  [WALKING]: 'walking-v1',
  [OX]: 'ox-v1',
  [WBS]: 'wbs-v1',
  [CROWN]: 'crown-v1',
  [BANDIT]: 'bandit-v1',
  [STREAK]: 'streak-v1',
  [COINS]: 'coins-v1',
  [FALLEN]: 'fallen-v1',
  [ERUPTION]: 'eruption-v1',
  [AVIATOR23_ID]: AVIATOR23_SEED_TAG,
  [JETX_ID]: JETX_SEED_TAG,
});

const round2 = x => Math.round((Number(x) + Number.EPSILON) * 100) / 100;
const uniqBets = arr => [...new Set(arr.map(round2))].filter(x => x > 0).sort((a, b) => a - b);

const NATIVE_BETS = Object.freeze({
  [TIGER]: uniqBets(TIGER_COINS.flatMap(c => Array.from({ length: 10 }, (_, i) => c * (i + 1) * 5))),
  [HOT]: uniqBets(HOT_COINS.flatMap(c => HOT_LEVELS.map(l => hotCash(c * l * 15)))),
  '03-gates-olympus-1000': uniqBets(nativeEffectiveCoins('twenty').map(c => c * 20)),
  '04-gates-olympus': uniqBets(nativeEffectiveCoins('twenty').map(c => c * 20)),
  '05-sugar-rush-1000': uniqBets(nativeEffectiveCoins('twenty').map(c => c * 20)),
  '06-big-bass-splash': uniqBets(nativeEffectiveCoins('ten').map(c => c * 10)),
  [RABBIT]: [0.3, 0.5, 0.6, 1, 1.5, 2, 3, 5, 10, 20, 50, 100],
  '08-gates-super-scatter': uniqBets(nativeEffectiveCoins('twenty').map(c => c * 20)),
  '09-sweet-bonanza-1000': uniqBets(nativeEffectiveCoins('twenty').map(c => c * 20)),
  '10-big-bass-bonanza': uniqBets(nativeEffectiveCoins('ten').map(c => c * 10)),
  [BOOK]: uniqBets(BOOK_DENOMS.flatMap(d => [1, 2, 3, 4, 5].map(c => bookCash(c * 10 * d / 100)))),
  '12-zeus-vs-hades': uniqBets([0.1, 0.2, 0.3, 0.4, 0.5, 1, 2, 3, 4, 5, 7.5, 10, 20, 30, 40, 50, 100]),
  [WALKING]: uniqBets(WALKING_BETS),
  [OX]: uniqBets(OX_COINS.flatMap(c => Array.from({ length: 10 }, (_, i) => c * (i + 1) * 10))),
  [WBS]: uniqBets(WBS_COINS.flatMap(c => Array.from({ length: 10 }, (_, i) => wbsCash(Math.round(c * 100) * (i + 1) * WBS_RULES.betBase)))),
  [CROWN]: uniqBets(CROWN_DENOMINATIONS.flatMap(d => CROWN_LEVELS.map(l => crownCash(d * l / 10)))),
  [BANDIT]: uniqBets(BANDIT_BET_LEVELS.map(c => c / 100)),
  [STREAK]: uniqBets(STREAK_BETS.flatMap(b => STREAK_DENOMS.map(d => round2(b * d * 5)))).filter(streakBetAllowed),
  [COINS]: uniqBets(COINS_BETS.flatMap(b => COINS_DENOMS.map(d => round2(b * d * 5)))).filter(coinsBetAllowed),
  [FALLEN]: uniqBets(nativeEffectiveCoins('ten').map(c => c * 10)),
  [ERUPTION]: uniqBets(ERUPTION_BETS.map(b => eruptionCash(b / 5))),
  [MINES22_ID]: uniqBets(MINES_BET_RANGE),
  [AVIATOR23_ID]: [AVIATOR23_MIN_BET, 2, 5, 10, 25, 50, 100, 250, 500, AVIATOR23_MAX_BET],
  [JETX_ID]: [JETX_MIN_BET, 2, 5, 10, 25, 50, 100, 250, 500, JETX_MAX_BET],
});

const GAME_MODES = Object.freeze({
  [MINES22_ID]: [{ id: 'normal', label: 'Fixed cashout strategy', mult: 1 }],
  [AVIATOR23_ID]: AVIATOR23_LAB_MODES,
  [JETX_ID]: JETX_LAB_MODES,
  '03-gates-olympus-1000': [
    { id: 'normal', label: 'Regular Spin', mult: 1 },
    { id: 'ante', label: 'Ante Bet (×1.25)', mult: 1.25, ante: true },
    { id: 'buy0', label: 'Buy Free Spins (×100)', mult: 100, buy: true, purchaseType: 0 },
  ],
  '04-gates-olympus': [
    { id: 'normal', label: 'Regular Spin', mult: 1 },
    { id: 'ante', label: 'Ante Bet (×1.25)', mult: 1.25, ante: true },
    { id: 'buy0', label: 'Buy Free Spins (×100)', mult: 100, buy: true, purchaseType: 0 },
  ],
  '05-sugar-rush-1000': [
    { id: 'normal', label: 'Regular Spin', mult: 1 },
    { id: 'buy0', label: 'Buy Free Spins (×100)', mult: 100, buy: true, purchaseType: 0 },
    { id: 'buy1', label: 'Buy Super FS (×500)', mult: 500, buy: true, purchaseType: 1 },
  ],
  '06-big-bass-splash': [
    { id: 'normal', label: 'Regular Spin', mult: 1 },
    { id: 'buy0', label: 'Buy Free Spins (×100)', mult: 100, buy: true, purchaseType: 0 },
  ],
  '08-gates-super-scatter': [
    { id: 'normal', label: 'Regular Spin', mult: 1 },
    { id: 'ante', label: 'Ante Bet (×1.5)', mult: 1.5, ante: true },
    { id: 'buy0', label: 'Buy Free Spins (×100)', mult: 100, buy: true, purchaseType: 0 },
    { id: 'buy1', label: 'Buy Super FS (×500)', mult: 500, buy: true, purchaseType: 1 },
  ],
  '09-sweet-bonanza-1000': [
    { id: 'normal', label: 'Regular Spin', mult: 1 },
    { id: 'ante', label: 'Ante Bet (×1.25)', mult: 1.25, ante: true },
    { id: 'buy0', label: 'Buy Free Spins (×100)', mult: 100, buy: true, purchaseType: 0 },
    { id: 'buy1', label: 'Buy Super FS (×500)', mult: 500, buy: true, purchaseType: 1 },
  ],
  '12-zeus-vs-hades': [
    { id: 'hades', label: 'Hades (Regular)', mult: 1, ind: 0 },
    { id: 'olympus', label: 'Olympus (Regular)', mult: 1, ind: 1 },
    { id: 'buy0', label: 'Buy Hades FS (×150)', mult: 150, buy: true, purchaseType: 0, ind: 0 },
    { id: 'buy1', label: 'Buy Hades Super FS (×300)', mult: 300, buy: true, purchaseType: 1, ind: 0 },
    { id: 'buy2', label: 'Buy Olympus FS (×75)', mult: 75, buy: true, purchaseType: 2, ind: 1 },
    { id: 'buy3', label: 'Buy Olympus Super FS (×300)', mult: 300, buy: true, purchaseType: 3, ind: 1 },
  ],
  '17-le-bandit': [
    { id: 'normal', label: 'Regular Spin', mult: 1 },
    { id: 'mod_bonus', label: 'Bonushunt FeatureSpins (×3)', mult: 3, buy: true, purchaseType: 0, buyBonus: 'mod_bonus' },
    { id: 'mod_activator', label: 'Rainbow FeatureSpins (×50)', mult: 50, buy: true, purchaseType: 1, buyBonus: 'mod_activator' },
    { id: 'fs_consume', label: 'Luck of the Bandit FS (×100)', mult: 100, buy: true, purchaseType: 2, buyBonus: 'fs_consume' },
    { id: 'fs_progressive', label: 'All That Glitters FS (×250)', mult: 250, buy: true, purchaseType: 3, buyBonus: 'fs_progressive' },
  ],
  '20-book-of-the-fallen': [
    { id: 'normal', label: 'Regular Spin', mult: 1 },
    { id: 'enhanced', label: 'Super Spin Ante (×10, Symbol #1)', mult: 10, ind: 0 },
    { id: 'buy1', label: 'Buy Free Spins (×100)', mult: 100, buy: true, purchaseType: 1 },
  ],
});

const DEFAULT_NORMAL_MODE = Object.freeze([{ id: 'normal', label: 'Regular Spin', mult: 1 }]);

const initializedDbs = new WeakSet();
export function ensureSpinSeedSchema(db) {
  if (!db || initializedDbs.has(db)) return;
  db.exec(`
    CREATE TABLE IF NOT EXISTS spin_seeds (
      spin_id INTEGER PRIMARY KEY,
      user_id INTEGER NOT NULL,
      game_id TEXT NOT NULL,
      seed TEXT NOT NULL,
      replay_json TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_spin_seeds_seed ON spin_seeds(seed);
    CREATE INDEX IF NOT EXISTS idx_spin_seeds_game ON spin_seeds(game_id, created_at);
    CREATE TABLE IF NOT EXISTS lab_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_id INTEGER NOT NULL,
      game_id TEXT NOT NULL,
      seed TEXT NOT NULL,
      spins INTEGER NOT NULL,
      bet REAL NOT NULL,
      cost_per_spin REAL NOT NULL,
      mode TEXT NOT NULL DEFAULT 'normal',
      rtp_pct REAL NOT NULL,
      hit_pct REAL NOT NULL,
      fs_pct REAL NOT NULL,
      max_win_x REAL NOT NULL,
      ci95_lo REAL NOT NULL,
      ci95_hi REAL NOT NULL,
      ms INTEGER NOT NULL,
      buckets_json TEXT NOT NULL,
      notable_spins_json TEXT NOT NULL,
      options_json TEXT NOT NULL DEFAULT '{}',
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_lab_runs_created ON lab_runs(created_at);
  `);
  const labColumns = db.prepare('PRAGMA table_info(lab_runs)').all();
  if (!labColumns.some(column => column.name === 'options_json')) {
    db.exec("ALTER TABLE lab_runs ADD COLUMN options_json TEXT NOT NULL DEFAULT '{}'");
  }
  initializedDbs.add(db);
}

function userSeeds(db, uid) {
  try {
    const hasUsers = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='users'").get();
    if (!hasUsers) return null;
    return db.prepare('SELECT server_seed, client_seed FROM users WHERE id = ?').get(uid) || null;
  } catch {
    return null;
  }
}

export function recordSpinSeed(db, { spinId, userId, gameId, nonce, tag = null, derivedSeed = null, serverSeed = null, clientSeed = null, stake = null, bet = null, options = {} }) {
  if (!db || !Number.isInteger(Number(spinId))) return;
  ensureSpinSeedSchema(db);
  const u = (serverSeed && clientSeed) ? { server_seed: serverSeed, client_seed: clientSeed } : userSeeds(db, userId);
  let seed = '';
  let replay;
  if (tag) {
    const derived = derivedSeed != null ? String(derivedSeed) : '';
    const expected = (u && u.server_seed && u.client_seed)
      ? crypto.createHmac('sha256', u.server_seed).update(`${tag}:${u.client_seed}:${nonce}`).digest('hex')
      : null;
    if (expected && expected === derived) {
      seed = `${u.server_seed}:${u.client_seed}:${nonce}`;
      replay = { kind: 'derived', tag, stake, bet, options };
    } else {
      seed = derived || (u ? `${u.server_seed}:${u.client_seed}:${nonce}` : `direct:${spinId}`);
      replay = { kind: 'direct', tag, directSeed: derived, stake, bet, options };
    }
  } else {
    const sv = u?.server_seed || 'unknown';
    const cl = u?.client_seed || 'unknown';
    seed = `${sv}:${cl}:${nonce}`;
    replay = { kind: 'fairRng', stake, bet, options };
  }
  db.prepare('INSERT OR REPLACE INTO spin_seeds (spin_id, user_id, game_id, seed, replay_json, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(Number(spinId), Number(userId) || 0, String(gameId), seed, JSON.stringify(replay), Date.now());
}

export function updateSpinSeedReplay(db, spinId, updater) {
  if (!db || !Number.isInteger(Number(spinId))) return;
  ensureSpinSeedSchema(db);
  const row = db.prepare('SELECT replay_json FROM spin_seeds WHERE spin_id = ?').get(Number(spinId));
  if (!row) return;
  const prev = JSON.parse(row.replay_json || '{}');
  const next = updater(prev);
  if (next) {
    db.prepare('UPDATE spin_seeds SET replay_json = ? WHERE spin_id = ?').run(JSON.stringify(next), Number(spinId));
  }
}

export function labConfigFor(gameId) {
  const bets = NATIVE_BETS[gameId] || [1];
  const defaultBet = bets.includes(1) ? 1 : (bets.find(b => b >= 0.5) || bets[0]);
  const modes = GAME_MODES[gameId] || DEFAULT_NORMAL_MODE;
  if (gameId === MINES22_ID) {
    return { bets, defaultBet, modes, boardSizes: [3, 4, 5, 6], bombLimits: [8, 15, 24, 35] };
  }
  return { bets, defaultBet, modes };
}

export function labAllConfigs() {
  return Object.fromEntries(MATH_ALL.map(g => [g.id, labConfigFor(g.id)]));
}

export function resolveLabMode(gameId, rawBet, rawMode) {
  const cfg = labConfigFor(gameId);
  let bet = Number(rawBet);
  if (!Number.isFinite(bet) || bet <= 0) bet = cfg.defaultBet;
  const closest = cfg.bets.find(b => Math.abs(b - bet) < 1e-8);
  if (closest == null) {
    throw Object.assign(Error(`Bet ${bet} is not supported by ${gameId}. Allowed: ${cfg.bets.slice(0, 8).join(', ')}...`), { status: 400 });
  }
  bet = closest;
  const modeId = String(rawMode || cfg.modes[0].id);
  const modeObj = cfg.modes.find(m => m.id === modeId) || cfg.modes.find(m => m.id === 'normal') || cfg.modes[0];
  const cost = round2(bet * (modeObj.mult || 1));

  if (gameId === AVIATOR23_ID || gameId === JETX_ID) {
    return { modeObj, bet, cost, stake: bet, options: { autoTarget: modeObj.target, strategy: modeObj.id } };
  }
  if (gameId === RABBIT && !rabbitBetAllowed(bet)) {
    throw Object.assign(Error(`Bet ${bet} is not supported by Fortune Rabbit`), { status: 400 });
  }
  if (modeObj.id === 'normal' || modeObj.id === 'hades' || modeObj.id === 'olympus') {
    const p = bonus21Options(gameId, cost, false, 0, false, modeObj.ind);
    return { modeObj, bet, cost, stake: p.stake, options: p.options };
  }
  const p = bonus21Options(gameId, cost, !!modeObj.buy, modeObj.purchaseType ?? 0, !!modeObj.ante, modeObj.ind);
  return { modeObj, bet, cost, stake: p.stake, options: p.options };
}

function buildFallbackSymbols(game) {
  if (!game || !Array.isArray(game.syms)) return {};
  const map = {};
  if (game.id === '12-zeus-vs-hades') {
    map['1'] = 'Scatter'; map['2'] = 'Wild'; map['13'] = 'Expanding Wild';
    for (let i = 0; i < game.syms.length; i++) map[String(3 + i)] = game.syms[i].n;
    return map;
  }
  if (game.id === BOOK || game.id === FALLEN) {
    map['1'] = 'Book / Scatter'; map['scatter'] = 'Book';
    for (let i = 0; i < 9; i++) map[String(3 + i)] = game.syms[Math.min(i, game.syms.length - 1)]?.n || `Symbol ${3 + i}`;
    return map;
  }
  if (game.id === STREAK || game.id === COINS) {
    for (let i = 0; i < game.syms.length; i++) map[String(i + 1)] = game.syms[i].n;
    return map;
  }
  if (game.id === ERUPTION) {
    const keys = ['s01', 's02', 's03', 's04', 's05', 's06', 's07', 's08', 's09', 's10', 'w01', 'w02', 'w03', 'b01'];
    keys.forEach((k, idx) => {
      if (k.startsWith('w')) map[k] = 'WILD';
      else if (k === 'b01') map[k] = 'BONUS / FIREBALL';
      else map[k] = game.syms[idx]?.n || k.toUpperCase();
    });
    return map;
  }
  if (game.id === CROWN) {
    return {
      '0': '777', '1': 'Grapes', '2': 'Watermelon', '3': 'Bell', '4': 'Cherry',
      '5': 'Lemon', '6': 'Orange', '7': 'Plum', '8': 'Wild (Crown)',
      '9': 'Scatter ($)', '10': 'Scatter (Star)',
    };
  }
  if (game.id === HOT) {
    return { '2': 'Wild', '8': '777 / BAR', '9': 'Watermelon', '10': 'Plum', '11': 'Orange', '12': 'Cherry' };
  }
  if (game.id === WALKING) {
    return { '0': 'Wild', '1': 'Scatter', '2': 'Rick / Michonne', '3': 'Daryl', '4': 'Carol', '5': 'Maggie', '6': 'Negan', '7': 'A', '8': 'K', '9': 'Q', '10': 'J', '11': '10', '12': '9' };
  }
  return map;
}

function normalizeGridForDisplay(gameId, grid) {
  if (!Array.isArray(grid)) return [];
  // Fortune Rabbit 18-cell flat grid -> 5 diamond columns (3-4-4-4-3)
  if (gameId === RABBIT && grid.length === 18 && !Array.isArray(grid[0])) {
    return RABBIT_CELLS.map(col => col.map(idx => String(grid[idx])));
  }
  if (Array.isArray(grid[0])) return grid.map(col => col.map(v => String(v)));
  return [];
}

function normalizeHits(wins) {
  if (!Array.isArray(wins)) return [];
  return wins.map(w => ({
    line: w.line ?? null,
    symbol: w.symbol != null ? String(w.symbol) : null,
    label: w.label || null,
    count: w.count ?? w.reels ?? null,
    pay: round2(w.pay ?? w.win ?? 0),
    cells: Array.isArray(w.cells) ? w.cells : [],
  }));
}

function normalizeDisplayResult(game, raw) {
  const fallbackNames = buildFallbackSymbols(game);
  const rawMap = {};
  if (raw.symbolNames && typeof raw.symbolNames === 'object') {
    for (const [k, v] of Object.entries(raw.symbolNames)) {
      if (v != null && String(v) !== String(k)) rawMap[k] = String(v);
    }
  }
  const symbolNames = { ...fallbackNames, ...rawMap };
  const rawRounds = Array.isArray(raw.rounds) ? raw.rounds : [];
  const rounds = rawRounds.slice(0, 60).map((r, idx) => {
    const firstStep = Array.isArray(r.steps) && r.steps.length ? r.steps[0] : null;
    const lastStep = Array.isArray(r.steps) && r.steps.length ? r.steps[r.steps.length - 1] : null;
    const baseGrid = r.grid || firstStep?.grid || raw.grid || [];
    const grid = normalizeGridForDisplay(game.id, baseGrid);
    const stepWins = Array.isArray(r.steps) ? r.steps.flatMap(st => st.wins || []) : [];
    const wins = normalizeHits((r.wins && r.wins.length ? r.wins : stepWins));
    const roundWin = round2(r.win ?? 0);
    if (!wins.length && roundWin > 0) {
      const label = r.coins?.kind || r.walking?.nextRound || r.eruption?.stage || (r.mode === 'fs' ? 'Bonus round' : 'Round payout');
      wins.push({ line: null, symbol: null, label, count: null, pay: roundWin, cells: [] });
    }
    return {
      index: idx + 1,
      mode: r.mode || (idx === 0 ? 'base' : 'fs'),
      fsIndex: r.fsIndex ?? null,
      fsTotal: r.fsTotal ?? null,
      win: roundWin,
      grid,
      wins,
      stepsCount: Array.isArray(r.steps) ? r.steps.length : 1,
      orbs: lastStep?.orbs || [],
    };
  });
  const firstRound = rounds[0] || { grid: [], wins: [] };
  const firstWinningRound = rounds.find(r => r.wins.length) || firstRound;
  return {
    totalWin: round2(raw.totalWin ?? 0),
    baseWin: round2(raw.baseWin ?? firstRound.win ?? raw.totalWin ?? 0),
    featureWin: round2(raw.featureWin ?? raw.fs?.win ?? 0),
    fs: raw.fs || (raw.feature && raw.feature !== 'base' ? { feature: raw.feature, played: raw.rounds?.length || 1, win: round2(raw.featureWin ?? 0) } : null),
    roundsCount: rawRounds.length || 1,
    truncatedRounds: rawRounds.length > 60,
    grid: firstRound.grid,
    hits: firstWinningRound.wins,
    rounds,
    symbolNames,
    maxWinReached: !!raw.maxWinReached,
  };
}

function labSpinFor(game, rng, resolved, labOptions = {}) {
  if (game.id === AVIATOR23_ID) return aviatorLabSpin(rng, resolved.bet, resolved.modeObj.target);
  if (game.id === JETX_ID) return jetxLabSpin(rng, resolved.bet, resolved.modeObj.target);
  return engine21Spin(game.id, rng, resolved.stake, { ...resolved.options, ...labOptions, light: true });
}

export function runLabSimulation(db, adminId, { gameId, spins, bet, mode, seed, fieldIndex, bombCount, cashoutAfter }) {
  ensureSpinSeedSchema(db);
  const g = math21ById(String(gameId || ''));
  if (!g) throw Object.assign(Error('Game not found'), { status: 404 });

  const resolved = resolveLabMode(g.id, bet, mode);
  const maxSpins = resolved.modeObj.buy ? 25000 : 100000;
  const n = Math.max(100, Math.min(maxSpins, Math.floor(Number(spins) || 10000)));
  const seedInput = String(seed || '').trim() || crypto.randomBytes(6).toString('hex');
  let labOptions = {};
  if (g.id === MINES22_ID) {
    const requestedFieldIndex = Number(fieldIndex ?? 0);
    const requestedBombCount = Number(bombCount ?? 1);
    const field = minesFieldConfig(requestedFieldIndex, requestedBombCount);
    const targetCashout = Number(cashoutAfter ?? 1);
    if (!Number.isInteger(targetCashout) || targetCashout < 1 || targetCashout > field.maxSafe) {
      throw Object.assign(Error(`Cashout target must be between 1 and ${field.maxSafe} safe picks.`), { status: 400 });
    }
    labOptions = { fieldIndex: field.fieldIndex, bombCount: field.bombCount, cashoutAfter: targetCashout };
  }
  const labSeedFor = index => g.id === MINES22_ID
    ? `lab:${seedInput}:${index}:${resolved.modeObj.id}:m${labOptions.fieldIndex}:${labOptions.bombCount}:${labOptions.cashoutAfter}`
    : `lab:${seedInput}:${index}:${resolved.modeObj.id}`;

  const t0 = Date.now();
  let total = 0, totalSq = 0, hits = 0, maxWin = 0, fsCount = 0;
  const buckets = { '0': 0, '0-1x': 0, '1-5x': 0, '5-20x': 0, '20-100x': 0, '100x+': 0 };
  const cost = resolved.cost;

  let bestSpin = null;
  let firstBonus = null;
  let firstLoss = null;
  const topWinners = [];

  for (let i = 1; i <= n; i++) {
    const spinRng = mulberry32(seedFrom(seedInput, `lab:${g.id}:${resolved.modeObj.id}`, i));
    const res = labSpinFor(g, spinRng, resolved, labOptions);
    const win = round2(Math.max(0, Number(res.totalWin) || 0));
    const x = win / cost;
    const isFs = CRASH_MODEL_IDS.has(g.id)
      ? win > 0
      : !!(res.fs || (res.feature && res.feature !== 'base'));
    total += win;
    totalSq += x * x;
    if (win > 0) hits++;
    if (isFs) fsCount++;
    if (win > maxWin) {
      maxWin = win;
      bestSpin = { index: i, seed: labSeedFor(i), win, x: round2(x), fs: isFs, tag: 'Max Win' };
    }
    if (isFs && !firstBonus) {
      firstBonus = {
        index: i, seed: labSeedFor(i), win, x: round2(x), fs: true,
        tag: g.id === JETX_ID ? 'First JetX Auto Cashout' : g.id === AVIATOR23_ID ? 'First Auto Cashout' : g.id === MINES22_ID ? 'First Gift' : 'First Bonus / FS',
      };
    }
    if (win === 0 && !firstLoss) {
      firstLoss = { index: i, seed: labSeedFor(i), win: 0, x: 0, fs: false, tag: 'Sample (0×)' };
    }
    if (win > 0 && (topWinners.length < 5 || win > topWinners[topWinners.length - 1].win)) {
      if (!bestSpin || bestSpin.index !== i) {
        topWinners.push({
          index: i, seed: labSeedFor(i), win, x: round2(x), fs: isFs,
          tag: isFs ? (CRASH_MODEL_IDS.has(g.id) ? 'Auto Win' : g.id === MINES22_ID ? 'Gift' : 'Big FS') : 'Big Win',
        });
        topWinners.sort((a, b) => b.win - a.win);
        if (topWinners.length > 5) topWinners.length = 5;
      }
    }
    if (!x) buckets['0']++;
    else if (x < 1) buckets['0-1x']++;
    else if (x < 5) buckets['1-5x']++;
    else if (x < 20) buckets['5-20x']++;
    else if (x < 100) buckets['20-100x']++;
    else buckets['100x+']++;
  }

  const rtp = total / (n * cost);
  const variance = Math.max(0, totalSq / n - rtp * rtp);
  const se = Math.sqrt(variance / n);
  const ci95 = [Math.max(0, round2((rtp - 1.96 * se) * 100)), round2((rtp + 1.96 * se) * 100)];
  const ms = Date.now() - t0;

  const lastSpin = (() => {
    const spinRng = mulberry32(seedFrom(seedInput, `lab:${g.id}:${resolved.modeObj.id}`, n));
    const res = labSpinFor(g, spinRng, resolved, labOptions);
    const w = round2(res.totalWin || 0);
    const isFs = CRASH_MODEL_IDS.has(g.id)
      ? w > 0
      : !!(res.fs || (res.feature && res.feature !== 'base'));
    return { index: n, seed: labSeedFor(n), win: w, x: round2(w / cost), fs: isFs, tag: `Final (#${n})` };
  })();

  const seenIdx = new Set();
  const notableSpins = [];
  for (const item of [bestSpin, firstBonus, ...topWinners, firstLoss, lastSpin]) {
    if (!item || seenIdx.has(item.index)) continue;
    seenIdx.add(item.index);
    notableSpins.push(item);
    if (notableSpins.length >= 10) break;
  }

  const m = db.prepare('SELECT COUNT(*) c, COALESCE(SUM(bet),0) b, COALESCE(SUM(win),0) w FROM sim_spins WHERE game_id = ?').get(g.id);
  const measured = { spins: m.c, rtp: m.b > 0 ? round2(m.w / m.b * 100) : null };

  const totalRtp = round2(rtp * 100);
  const hitPct = round2(hits / n * 100);
  const fsPct = round2(fsCount / n * 100);
  const maxWinX = round2(maxWin / cost);
  const maxWinStakeX = round2(maxWin / resolved.bet);

  const runRow = db.prepare(`
    INSERT INTO lab_runs (admin_id, game_id, seed, spins, bet, cost_per_spin, mode, rtp_pct, hit_pct, fs_pct, max_win_x, ci95_lo, ci95_hi, ms, buckets_json, notable_spins_json, options_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(adminId || 0, g.id, seedInput, n, resolved.bet, cost, resolved.modeObj.id, totalRtp, hitPct, fsPct, maxWinX, ci95[0], ci95[1], ms, JSON.stringify(buckets), JSON.stringify(notableSpins), JSON.stringify(labOptions), Date.now());
  const minesField = g.id === MINES22_ID ? minesFieldConfig(labOptions.fieldIndex, labOptions.bombCount) : null;
  const modeLabel = minesField
    ? `${minesField.n}×${minesField.n}, ${minesField.bombCount} mines, cash out after ${labOptions.cashoutAfter} safe pick${labOptions.cashoutAfter === 1 ? '' : 's'}`
    : resolved.modeObj.label;

  return {
    runId: Number(runRow.lastInsertRowid),
    engine21: true,
    gameId: g.id,
    gameName: g.name,
    engine: g.engine,
    grade: mathGrade(g),
    rtpPub: g.rtpPub,
    seed: seedInput,
    spins: n,
    maxSpinsAllowed: maxSpins,
    bet: resolved.bet,
    costPerSpin: cost,
    mode: resolved.modeObj.id,
    modeLabel,
    options: labOptions,
    modelAssumptions: g.id === AVIATOR23_ID ? AVIATOR23_MODEL_ASSUMPTIONS : g.id === JETX_ID ? JETX_MODEL_ASSUMPTIONS : g.id === MINES22_ID ? MINES_MODEL_DISCLOSURE : null,
    featureRateLabel: CRASH_MODEL_IDS.has(g.id) ? 'auto-target hit rate' : g.id === MINES22_ID ? 'Gift hit rate' : 'bonus rate',
    totalRtp,
    hitPct,
    fsPct,
    maxWinX,
    maxWinStakeX,
    ci95,
    ms,
    buckets,
    notableSpins,
    measured,
    featureRateEstimated: g.id === BANDIT || g.id === COINS || g.id === MINES22_ID || CRASH_MODEL_IDS.has(g.id),
  };
}

export function listLabRuns(db, limit = 25) {
  ensureSpinSeedSchema(db);
  const rows = db.prepare('SELECT * FROM lab_runs ORDER BY created_at DESC LIMIT ?').all(Math.max(1, Math.min(100, Number(limit) || 25)));
  return rows.map(r => ({
    id: r.id,
    gameId: r.game_id,
    seed: r.seed,
    spins: r.spins,
    bet: r.bet,
    costPerSpin: r.cost_per_spin,
    mode: r.mode,
    totalRtp: r.rtp_pct,
    hitPct: r.hit_pct,
    fsPct: r.fs_pct,
    maxWinX: r.max_win_x,
    ci95: [r.ci95_lo, r.ci95_hi],
    ms: r.ms,
    buckets: JSON.parse(r.buckets_json || '{}'),
    notableSpins: JSON.parse(r.notable_spins_json || '[]'),
    options: JSON.parse(r.options_json || '{}'),
    createdAt: r.created_at,
  }));
}

function replayDedicated(gameId, rng, replay) {
  const opts = replay.options || {};
  if (gameId === AVIATOR23_ID) return aviatorReplaySpin(rng, replay.bet, opts);
  if (gameId === JETX_ID) return jetxReplaySpin(rng, replay.bet, opts);
  if (gameId === TIGER) return tigerDraw(rng, replay.stake, { wildCounter: opts.wildCounter || 0, roundId: opts.roundId });
  if (gameId === OX) return oxDraw(rng, replay.stake, { wildCounter: opts.wildCounter || 0, roundId: opts.roundId });
  if (gameId === WBS) return wbsDraw(rng, replay.stake, { roundId: opts.roundId });
  if (gameId === BANDIT) return banditDraw(rng, replay.stake);
  if (gameId === RABBIT) return rabbitDraw(rng, replay.stake, { roundId: opts.roundId });
  if (gameId === STREAK) return streakDraw(rng, replay.stake);
  if (gameId === COINS) return coinsDraw(rng, replay.stake, opts.level || 0);
  if (gameId === ERUPTION) return eruptionSpin(rng, replay.bet);
  if (gameId === CROWN) return crownSpin(rng, replay.bet);
  if (gameId === HOT) return hotSpin(rng, replay.bet);
  if (gameId === WALKING) return walkingSpin(rng, replay.bet);
  if (gameId === BOOK) return bookSpin(rng, replay.bet, { lines: opts.lines ?? 10 });
  if (gameId === FALLEN) return fallenSpin(rng, replay.stake, opts);
  return engine21Spin(gameId, rng, replay.stake ?? replay.bet, opts);
}

function crashLabSpin(gameId, rng, bet, target) {
  return gameId === JETX_ID
    ? jetxLabSpin(rng, bet, target)
    : aviatorLabSpin(rng, bet, target);
}

function normalizeCrashDisplayResult(raw, gameId) {
  const totalWin = round2(raw?.totalWin ?? 0);
  const bets = Array.isArray(raw?.bets) ? raw.bets : [];
  const assumptions = raw?.modelAssumptions || (gameId === JETX_ID ? JETX_MODEL_ASSUMPTIONS : AVIATOR23_MODEL_ASSUMPTIONS);
  const round = {
    index: 1,
    mode: 'crash',
    win: totalWin,
    grid: [],
    wins: [],
    stepsCount: 1,
    crashPoint: raw?.crashPoint ?? null,
    bets,
  };
  return {
    totalWin,
    baseWin: totalWin,
    featureWin: 0,
    fs: null,
    roundsCount: 1,
    truncatedRounds: false,
    grid: [],
    hits: [],
    rounds: [round],
    symbolNames: {},
    maxWinReached: false,
    crashPoint: raw?.crashPoint ?? null,
    crashBets: bets,
    ...(gameId === JETX_ID ? { jetxBets: bets } : { aviatorBets: bets }),
    replayMatched: raw?.replayMatched ?? null,
    modelAssumptions: assumptions,
  };
}

export function verifySpinBySeed(db, body = {}) {
  ensureSpinSeedSchema(db);
  const spinId = body.spinId != null ? Number(body.spinId) : null;
  let seedStr = String(body.seed || '').trim();
  let gameId = String(body.gameId || '').trim();

  let dbRow = null;
  let seedRow = null;
  if (Number.isInteger(spinId) && spinId > 0) {
    dbRow = db.prepare(`
      SELECT s.*, u.username, u.server_seed, u.client_seed
      FROM sim_spins s LEFT JOIN users u ON u.id = s.user_id
      WHERE s.id = ?
    `).get(spinId);
    if (!dbRow) throw Object.assign(Error('Spin not found in log'), { status: 404 });
    gameId = dbRow.game_id;
    seedRow = db.prepare('SELECT * FROM spin_seeds WHERE spin_id = ?').get(spinId);
    if (!seedStr) seedStr = seedRow?.seed || (dbRow.server_seed ? `${dbRow.server_seed}:${dbRow.client_seed}:${dbRow.nonce}` : '');
  } else if (seedStr && gameId) {
    seedRow = db.prepare('SELECT * FROM spin_seeds WHERE seed = ? AND game_id = ? ORDER BY spin_id DESC LIMIT 1').get(seedStr, gameId);
    if (seedRow) {
      dbRow = db.prepare(`
        SELECT s.*, u.username, u.server_seed, u.client_seed
        FROM sim_spins s LEFT JOIN users u ON u.id = s.user_id
        WHERE s.id = ?
      `).get(seedRow.spin_id);
    }
  }

  const g = math21ById(gameId);
  if (!g) throw Object.assign(Error('Game not found'), { status: 404 });
  if (!seedStr) throw Object.assign(Error('Enter a seed to replay'), { status: 400 });

  let rawResult;
  let seedHashOut = '';
  let replayKind = 'manual';
  let resolvedBet = Number(body.bet) || labConfigFor(g.id).defaultBet;
  let resolvedCost = resolvedBet;
  let resolvedMode = String(body.mode || 'normal');

  if (seedRow && seedRow.replay_json) {
    const replay = JSON.parse(seedRow.replay_json);
    replayKind = replay.kind || 'recorded';
    resolvedBet = Number(replay.bet ?? dbRow?.bet ?? resolvedBet);
    resolvedCost = resolvedBet;
    let rng;
    if (replay.kind === 'derived') {
      const [sv, cl, nn] = seedStr.split(':');
      const derived = crypto.createHmac('sha256', sv).update(`${replay.tag}:${cl}:${nn}`).digest('hex');
      rng = fairRng(derived, replay.tag, 0);
      seedHashOut = hashSeed(sv);
    } else if (replay.kind === 'direct') {
      rng = fairRng(replay.directSeed || seedStr, replay.tag || 'lab-v1', 0);
      seedHashOut = hashSeed(replay.directSeed || seedStr);
    } else {
      const [sv, cl, nn] = seedStr.split(':');
      rng = fairRng(sv, cl, Number(nn));
      seedHashOut = hashSeed(sv);
    }
    rawResult = replayDedicated(g.id, rng, replay);
  } else if (seedStr.startsWith('lab:')) {
    const parts = seedStr.split(':');
    const labSeed = parts[1];
    const index = Number(parts[2]);
    const embeddedMode = parts[3] || '';
    if (!labSeed || !Number.isInteger(index) || index < 1) {
      throw Object.assign(Error('Invalid lab seed format (expected lab:<seed>:<index>[:<mode>])'), { status: 400 });
    }
    const modeToUse = body.mode || embeddedMode || 'normal';
    const resolved = resolveLabMode(g.id, body.bet || labConfigFor(g.id).defaultBet, modeToUse);
    resolvedBet = resolved.bet;
    resolvedCost = resolved.cost;
    resolvedMode = resolved.modeObj.id;
    replayKind = 'lab';
    const rng = mulberry32(seedFrom(labSeed, `lab:${g.id}:${resolved.modeObj.id}`, index));
    let replayOptions = { ...resolved.options };
    if (g.id === MINES22_ID) {
      const encoded = parts.slice(4);
      let fieldIndex = Number(body.fieldIndex ?? 0);
      let bombCount = Number(body.bombCount ?? 1);
      let cashoutAfter = Number(body.cashoutAfter ?? 1);
      if (encoded.length >= 3) {
        const fieldPart = /^m(\d+)$/.exec(encoded[0]);
        if (!fieldPart) throw Object.assign(Error('Invalid Mines lab seed settings.'), { status: 400 });
        fieldIndex = Number(fieldPart[1]);
        bombCount = Number(encoded[1]);
        cashoutAfter = Number(encoded[2]);
      }
      const mineField = minesFieldConfig(fieldIndex, bombCount);
      if (!Number.isInteger(cashoutAfter) || cashoutAfter < 1 || cashoutAfter > mineField.maxSafe) {
        throw Object.assign(Error(`Cashout target must be between 1 and ${mineField.maxSafe} safe picks.`), { status: 400 });
      }
      replayOptions = { ...replayOptions, fieldIndex: mineField.fieldIndex, bombCount: mineField.bombCount, cashoutAfter };
    }
    rawResult = CRASH_MODEL_IDS.has(g.id)
      ? crashLabSpin(g.id, rng, resolved.bet, resolved.modeObj.target)
      : engine21Spin(g.id, rng, resolved.stake, replayOptions);
    seedHashOut = hashSeed(labSeed);
  } else {
    const parts = seedStr.split(':');
    if (parts.length === 3 && parts[0] && parts[1] && Number.isFinite(Number(parts[2]))) {
      const [serverSeed, clientSeed, nonceStr] = parts;
      const nonce = Number(nonceStr);
      const tag = GAME_SEED_TAGS[g.id];
      const resolved = resolveLabMode(g.id, body.bet || dbRow?.bet || labConfigFor(g.id).defaultBet, body.mode || 'normal');
      resolvedBet = resolved.bet;
      resolvedCost = resolved.cost;
      resolvedMode = resolved.modeObj.id;
      if (tag) {
        replayKind = 'derived';
        const derived = crypto.createHmac('sha256', serverSeed).update(`${tag}:${clientSeed}:${nonce}`).digest('hex');
        const rng = fairRng(derived, tag, 0);
        rawResult = CRASH_MODEL_IDS.has(g.id)
          ? crashLabSpin(g.id, rng, resolved.bet, resolved.modeObj.target)
          : engine21Spin(g.id, rng, resolved.stake, resolved.options);
      } else {
        replayKind = 'fairRng';
        const rng = fairRng(serverSeed, clientSeed, nonce);
        rawResult = CRASH_MODEL_IDS.has(g.id)
          ? crashLabSpin(g.id, rng, resolved.bet, resolved.modeObj.target)
          : engine21Spin(g.id, rng, resolved.stake, resolved.options);
      }
      seedHashOut = hashSeed(serverSeed);
    } else {
      const tag = GAME_SEED_TAGS[g.id] || 'lab-v1';
      const resolved = resolveLabMode(g.id, body.bet || labConfigFor(g.id).defaultBet, body.mode || 'normal');
      resolvedBet = resolved.bet;
      resolvedCost = resolved.cost;
      resolvedMode = resolved.modeObj.id;
      replayKind = 'direct';
      const rng = fairRng(seedStr, tag, 0);
      rawResult = CRASH_MODEL_IDS.has(g.id)
        ? crashLabSpin(g.id, rng, resolved.bet, resolved.modeObj.target)
        : engine21Spin(g.id, rng, resolved.stake, resolved.options);
      seedHashOut = hashSeed(seedStr);
    }
  }

  const display = CRASH_MODEL_IDS.has(g.id)
    ? normalizeCrashDisplayResult(rawResult, g.id)
    : normalizeDisplayResult(g, rawResult);
  const dbWin = dbRow ? round2(dbRow.win) : null;
  const replayActionsMatch = CRASH_MODEL_IDS.has(g.id) && rawResult?.replayMatched === false ? false : null;
  const matched = dbRow != null
    ? Math.abs(display.totalWin - dbWin) < 0.011 && replayActionsMatch !== false
    : null;

  return {
    ...display,
    gameId: g.id,
    gameName: g.name,
    bet: resolvedCost,
    baseBet: resolvedBet,
    mode: resolvedMode,
    seed: seedStr,
    seedHash: seedHashOut,
    replayKind,
    matched,
    dbSpin: dbRow ? {
      id: dbRow.id,
      userId: dbRow.user_id,
      username: dbRow.username || `#${dbRow.user_id}`,
      bet: dbRow.bet,
      win: dbWin,
      nonce: dbRow.nonce,
      fs: !!dbRow.feature,
      createdAt: dbRow.created_at,
    } : null,
    note: `${g.engine} · ${g.source}`,
  };
}
