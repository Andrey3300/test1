import { db } from './db.js';

const DEFAULTS = {
  registrationOpen: true,
  welcomeBonus: 1000,
  minDeposit: 10, maxDeposit: 100000,
  minWithdraw: 10, maxWithdraw: 100000,
  withdrawAuto: false,
  maintenance: false,
  rtp: { defaultTarget: 96 },
};

function merge(base, over) {
  const out = { ...base };
  for (const k of Object.keys(over || {})) {
    if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) && over[k] && typeof over[k] === 'object') out[k] = merge(base[k], over[k]);
    else if (over[k] !== undefined) out[k] = over[k];
  }
  return out;
}

export function getSettings() {
  try {
    const r = db.prepare("SELECT value FROM meta WHERE key = 'platform_settings'").get();
    if (r && r.value) return merge(DEFAULTS, JSON.parse(r.value));
  } catch {}
  return merge(DEFAULTS, {});
}

export function saveSettings(patch) {
  const s = merge(getSettings(), patch);
  db.prepare("INSERT INTO meta (key, value) VALUES ('platform_settings', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(JSON.stringify(s));
  return s;
}