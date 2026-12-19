import { db } from './db.js';

export const MAX_WELCOME_BONUS = 1000000000;

const DEFAULTS = {
  registrationOpen: true,
  welcomeBonus: 1000,
  minDeposit: 10, maxDeposit: 100000,
  minWithdraw: 10, maxWithdraw: 100000,
  withdrawAuto: false,
  maintenance: false,
  supportTelegram: '',
  rtp: { defaultTarget: 96 },
};

export function parseSupportTelegram(value) {
  if (value === null || value === undefined) return '';
  if (typeof value !== 'string') return null;
  let v = value.trim();
  if (!v) return '';
  if (v.startsWith('@')) v = v.slice(1);
  v = v.replace(/^https?:\/\//i, '').replace(/^(?:www\.)?(?:t\.me|telegram\.me)\//i, '').replace(/\/+$/, '');
  if (/^[A-Za-z][A-Za-z0-9_]{2,31}$/.test(v)) return 'https://t.me/' + v;
  if (/^\+[A-Za-z0-9_-]{5,32}$/.test(v)) return 'https://t.me/' + v;
  if (/^joinchat\/[A-Za-z0-9_-]{5,64}$/.test(v)) return 'https://t.me/' + v;
  return null;
}

export function sanitizeWelcomeBonus(value, fallback = DEFAULTS.welcomeBonus) {
  if (typeof value === 'boolean' || value === null || value === undefined || value === '') return fallback;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return Math.min(MAX_WELCOME_BONUS, Math.round(num * 100) / 100);
}

function merge(base, over) {
  const out = { ...base };
  for (const k of Object.keys(over || {})) {
    if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) && over[k] && typeof over[k] === 'object') out[k] = merge(base[k], over[k]);
    else if (over[k] !== undefined) out[k] = over[k];
  }
  return out;
}

function normalize(settings) {
  return {
    ...settings,
    welcomeBonus: sanitizeWelcomeBonus(settings.welcomeBonus, DEFAULTS.welcomeBonus),
    supportTelegram: parseSupportTelegram(settings.supportTelegram) ?? '',
  };
}

export function getSettings() {
  try {
    const r = db.prepare("SELECT value FROM meta WHERE key = 'platform_settings'").get();
    if (r && r.value) return normalize(merge(DEFAULTS, JSON.parse(r.value)));
  } catch {}
  return normalize(merge(DEFAULTS, {}));
}

export function saveSettings(patch) {
  const s = normalize(merge(getSettings(), patch));
  db.prepare("INSERT INTO meta (key, value) VALUES ('platform_settings', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(JSON.stringify(s));
  return s;
}