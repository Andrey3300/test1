/* Извлекает ТОЧНУЮ математику из локальных клиентских фикстур (17/18/19)
   в lib/strips21.js: reel-strips, таблицы линий, paytable. Запуск: node tools/extract-strips21.mjs */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const jsonObj = src => JSON.parse(src.slice(src.indexOf('{'), src.lastIndexOf('}') + 1));

function walk(o, fn) {
  if (!o || typeof o !== 'object') return;
  if (Array.isArray(o)) { o.forEach(x => walk(x, fn)); return; }
  fn(o);
  Object.values(o).forEach(x => walk(x, fn));
}

function endorphina(file) {
  const F = jsonObj(read(file));
  let strips = null, rtp = null;
  const lines = new Map();
  walk(F, o => {
    if (!strips && Array.isArray(o.strips_current) && Array.isArray(o.strips_current[0])) strips = o.strips_current;
    if (o.line_number != null && Array.isArray(o.positions)) lines.set(Number(o.line_number), o.positions.map(p => [p.xPos, p.yPos]));
    if (rtp == null && typeof o.rtpComment === 'string') { const m = o.rtpComment.match(/[\d.]+/); if (m) rtp = Number(m[0]); }
  });
  const pays = {};
  for (const it of F.help?.items || []) pays[it.icon_number] = it.wins[0]?.win ?? 0;
  return { strips, lines: [...lines.entries()].sort((a, b) => a[0] - b[0]).map(([n, p]) => ({ n, p })), pays, rtp, grid: [F.reels, F.sectors] };
}

function bandit() {
  const F = jsonObj(read('games/17-le-bandit/1309/1.26.2/offline/bandit-fixtures.js'));
  let reelSets = null, symsArr = null, rtp = null, hitFreq = null, maxWin = null;
  walk(F, o => {
    if (!reelSets && Array.isArray(o.reelSets) && o.reelSets[0]?.reels?.[0]?.symbols) reelSets = o.reelSets;
    if (!symsArr && Array.isArray(o.symbols) && o.symbols[0]?.payouts) symsArr = o.symbols;
    if (rtp == null && typeof o.rtp === 'number' && o.maximumWinMultiplier) { rtp = o.rtp; hitFreq = o.hitFrequency; maxWin = o.maximumWinMultiplier; }
  });
  const strips = reelSets[0].reels.map(r => r.symbols.map(Number));
  const fsStrips = reelSets[1] ? reelSets[1].reels.map(r => r.symbols.map(Number)) : null;
  const syms = {};
  for (const s of symsArr) syms[Number(s.id)] = { name: s.name, wild: s.isWild === '1', scatter: s.isScatter === '1', pays: Object.fromEntries(Object.entries(s.payouts || {}).map(([k, v]) => [k, Number(v)])) };
  return { strips, fsStrips, syms, rtp, hitFreq, maxWin };
}

const out = {
  '18-lucky-streak-3': endorphina('games/18-lucky-streak-3/games-wgl/endorphina2/LuckyStreak3/offline/streak-fixtures.js'),
  '19-crown-coins': endorphina('games/19-crown-coins/games-wgl/endorphina2/CrownCoins/offline/coins-fixtures.js'),
  '17-le-bandit': bandit(),
};
for (const [id, d] of Object.entries(out)) {
  console.log(id, '| strips:', d.strips.map(s => s.length).join('/'), '| lines:', d.lines ? d.lines.length : '-', '| pays:', Object.keys(d.pays || d.syms || {}).length, '| rtp:', d.rtp);
}
const header = '/* СГЕНЕРИРОВАНО tools/extract-strips21.mjs из локальных клиентских фикстур.\n   Точные reel-strips, таблицы линий и paytable игр 17/18/19. Не править руками. */\n';
fs.writeFileSync(path.join(ROOT, 'lib/strips21.js'), header + 'export const STRIPS21 = ' + JSON.stringify(out, null, 1) + ';\n');
console.log('lib/strips21.js written,', fs.statSync(path.join(ROOT, 'lib/strips21.js')).size, 'bytes');
