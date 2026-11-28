/* Калибровка восстановленных моделей (MATH21) к публичному RTP.
   Подбирает scatterW (частота FS) и wHigh (вес премиум-символов) на игру,
   результат — lib/cal21.json, который читает lib/engine21.js.
   Запуск: node tools/calibrate21.mjs [spins] */
import { MATH21 } from '../lib/games21.js';
import { engine21Sim } from '../lib/engine21.js';
import { sim21Supports } from '../lib/sim21.js';
import { writeFileSync, readFileSync } from 'node:fs';

const SPINS = Number(process.argv[2] || 12000);
const SEED = 20261127;
const cal = {};
try { Object.assign(cal, JSON.parse(readFileSync(new URL('../lib/cal21.json', import.meta.url), 'utf8'))); } catch {}

const target = g => (typeof g.rtpPub === 'number' ? g.rtpPub : parseFloat(g.rtpPub) || 96);

function rtpWith(id, patch, spins = SPINS) {
  globalThis.__CAL21 = { ...(globalThis.__CAL21 || {}), [id]: patch };
  return engine21Sim(id, spins, 1, SEED);
}

function bisect(id, base, key, lo, hi, goal) {
  for (let it = 0; it < 9; it++) {
    const mid = (lo + hi) / 2;
    const r = rtpWith(id, { ...base, [key]: mid });
    if (r.rtp < goal) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

// rtpAdj — в лог-шкале (диапазон ×1/16 … ×1024)
function bisectAdj(id, base, goal) {
  let lo = -4, hi = 10;
  for (let it = 0; it < 14; it++) {
    const mid = (lo + hi) / 2;
    const r = rtpWith(id, { ...base, rtpAdj: Math.pow(2, mid) });
    if (r.rtp < goal) lo = mid; else hi = mid;
  }
  return Math.round(Math.pow(2, (lo + hi) / 2) * 1000) / 1000;
}

let done = 0;
for (const g of MATH21) {
  if (sim21Supports(g.id)) { console.log(g.id, '— реальные ленты sim21, калибровка не нужна'); continue; }
  const goal = target(g) / 100;
  let cur = { ...(cal[g.id] || {}) };
  // 1) scatterW: частота FS
  const r0 = rtpWith(g.id, cur);
  if (Math.abs(r0.rtp - goal) > 0.015) {
    // scatterW ограничен сверху: FS не должны быть чаще ~1% спинов (как в реальности)
    cur.scatterW = bisect(g.id, cur, 'scatterW', 0.05, 0.8, goal);
    const r1 = rtpWith(g.id, cur);
    if (Math.abs(r1.rtp - goal) > 0.02) {
      if (r1.rtp < goal) {
        cur.orbP = bisect(g.id, cur, 'orbP', 0, 0.6, goal);
        const r2 = rtpWith(g.id, cur);
        if (Math.abs(r2.rtp - goal) > 0.02 && r2.rtp > goal) cur.wHigh = bisect(g.id, cur, 'wHigh', 0.3, 3.0, goal);
      } else {
        cur.wHigh = bisect(g.id, cur, 'wHigh', 0.3, 3.0, goal);
        const r2 = rtpWith(g.id, cur);
        if (r2.rtp > goal + 0.02) cur.wLow = bisect(g.id, cur, 'wLow', 0.05, 3.0, goal);
      }
    }
    // финальная точная посадка на публичный RTP
    const r3 = rtpWith(g.id, cur);
    if (Math.abs(r3.rtp - goal) > 0.01) cur.rtpAdj = bisectAdj(g.id, cur, goal);
  }
  const fin = rtpWith(g.id, cur);
  cal[g.id] = cur;
  done++;
  console.log(`${g.id}: rtp ${(fin.rtp * 100).toFixed(2)}% (цель ${target(g)}), fs ${(fin.fsFreq * 100).toFixed(2)}%, hit ${(fin.hit * 100).toFixed(1)}%, cal ${JSON.stringify(cur)}`);
}
writeFileSync(new URL('../lib/cal21.json', import.meta.url), JSON.stringify(cal, null, 1));
console.log('Готово, игр:', done, '→ lib/cal21.json');
