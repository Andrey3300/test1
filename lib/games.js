export const PROVIDERS = ['Praxis Play', 'Boreal Gaming'];

export const SYMBOLS = {
  cherry: { name: 'Вишни', img: '/assets/sym/cherry.png' },
  lemon: { name: 'Лимон', img: '/assets/sym/lemon.png' },
  orange: { name: 'Апельсин', img: '/assets/sym/orange.png' },
  grapes: { name: 'Виноград', img: '/assets/sym/grapes.png' },
  watermelon: { name: 'Арбуз', img: '/assets/sym/watermelon.png' },
  bell: { name: 'Колокол', img: '/assets/sym/bell.png' },
  seven: { name: 'Семёрка', img: '/assets/sym/seven.png' },
  star: { name: 'Звезда', img: '/assets/sym/star.png' },
  crown: { name: 'Корона', img: '/assets/sym/crown.png' },
  ring: { name: 'Перстень', img: '/assets/sym/ring.png' },
  hourglass: { name: 'Часы', img: '/assets/sym/hourglass.png' },
  chalice: { name: 'Кубок', img: '/assets/sym/chalice.png' },
  gemred: { name: 'Рубин', img: '/assets/sym/gemred.png' },
  gemblue: { name: 'Сапфир', img: '/assets/sym/gemblue.png' },
  gemgreen: { name: 'Изумруд', img: '/assets/sym/gemgreen.png' },
  gempurple: { name: 'Аметист', img: '/assets/sym/gempurple.png' },
  heart: { name: 'Сердце', img: '/assets/sym/heart.png' },
  lollipop: { name: 'Леденец', img: '/assets/sym/lollipop.png' },
  bear: { name: 'Мишка', img: '/assets/sym/bear.png' },
  cane: { name: 'Трость', img: '/assets/sym/cane.png' },
  candystar: { name: 'Звезда', img: '/assets/sym/candystar.png' },
  beans: { name: 'Драже', img: '/assets/sym/beans.png' },
  mallow: { name: 'Зефир', img: '/assets/sym/mallow.png' },
  bomb: { name: 'Бомба', img: '/assets/sym/bomb.png' },
  wild: { name: 'WILD', img: null },
  orb: { name: 'Множитель', img: null },
  ob_wild: { name: 'WILD · Зевс', img: '/assets/ref/olympus/zeus.png' },
  ob_goddess: { name: 'Гера', img: '/assets/ref/olympus/goddess.png' },
  ob_pegasus: { name: 'Пегас', img: '/assets/ref/olympus/pegasus.png' },
  ob_harp: { name: 'Лира', img: '/assets/ref/olympus/harp.png' },
  ob_chalice: { name: 'Кубок', img: '/assets/ref/olympus/chalice.png' },
  ob_ship: { name: 'Корабль', img: '/assets/ref/olympus/ship.png' },
  ob_bolt: { name: 'Молния', img: '/assets/ref/olympus/bolt.png' },
  ob_a: { name: 'Туз', img: '/assets/ref/olympus/a.png' },
  ob_k: { name: 'Король', img: '/assets/ref/olympus/k.png' },
  ob_q: { name: 'Дама', img: '/assets/ref/olympus/q.png' },
  ob_j: { name: 'Валет', img: '/assets/ref/olympus/j.png' },
  ob_10: { name: 'Десятка', img: '/assets/ref/olympus/ten.png' },
  ob_9: { name: 'Девятка', img: '/assets/ref/olympus/nine.png' },
  ob_scatter: { name: 'Храм (скаттер)', img: '/assets/ref/olympus/scatter.png' },
};

export const PAYTABLES = {
  fruitLines: {
    cherry: { 3: 8, 4: 20, 5: 80 }, lemon: { 3: 8, 4: 20, 5: 80 },
    orange: { 3: 12, 4: 32, 5: 100 }, grapes: { 3: 16, 4: 40, 5: 160 },
    watermelon: { 3: 32, 4: 80, 5: 320 }, bell: { 3: 40, 4: 160, 5: 600 },
    seven: { 3: 80, 4: 320, 5: 2000 }, wild: { 3: 80, 4: 320, 5: 2000 },
    star: { 3: 2, 4: 10, 5: 50 },
  },
  gemLines: {
    gempurple: { 3: 8, 4: 20, 5: 80 }, gemblue: { 3: 8, 4: 24, 5: 100 },
    gemgreen: { 3: 12, 4: 32, 5: 120 }, gemred: { 3: 16, 4: 48, 5: 200 },
    chalice: { 3: 32, 4: 100, 5: 400 }, hourglass: { 3: 40, 4: 160, 5: 600 },
    ring: { 3: 80, 4: 320, 5: 2000 }, wild: { 3: 80, 4: 320, 5: 2000 },
    crown: { 3: 2, 4: 10, 5: 50 },
  },
  gemScatter: {
    gempurple: { 8: 0.25, 10: 0.5, 12: 2 }, gemblue: { 8: 0.4, 10: 0.8, 12: 3 },
    gemgreen: { 8: 0.5, 10: 1, 12: 5 }, gemred: { 8: 0.8, 10: 1.5, 12: 8 },
    chalice: { 8: 1, 10: 2, 12: 10 }, hourglass: { 8: 1.5, 10: 5, 12: 25 },
    ring: { 8: 2.5, 10: 7.5, 12: 50 }, crown: { 4: 3, 5: 5, 6: 100 },
  },
  candyScatter: {
    beans: { 8: 0.25, 10: 0.5, 12: 2 }, mallow: { 8: 0.4, 10: 0.8, 12: 3 },
    cane: { 8: 0.5, 10: 1, 12: 5 }, bear: { 8: 0.8, 10: 1.5, 12: 8 },
    heart: { 8: 1, 10: 2, 12: 10 }, candystar: { 8: 1.5, 10: 5, 12: 25 },
    bomb: { 8: 2.5, 10: 7.5, 12: 50 }, lollipop: { 4: 3, 5: 5, 6: 100 },
  },
  candyCluster: {
    beans: { 5: 0.2, 6: 0.4, 8: 1, 10: 2, 12: 5 },
    mallow: { 5: 0.3, 6: 0.6, 8: 1.5, 10: 3, 12: 8 },
    cane: { 5: 0.4, 6: 0.8, 8: 2, 10: 5, 12: 12 },
    bear: { 5: 0.6, 6: 1.2, 8: 3, 10: 8, 12: 20 },
    heart: { 5: 0.8, 6: 1.6, 8: 4, 10: 10, 12: 30 },
    candystar: { 5: 1, 6: 2, 8: 6, 10: 15, 12: 50 },
    lollipop: { 3: 2, 4: 5, 5: 20 },
  },
  fruitCluster: {
    cherry: { 5: 0.2, 6: 0.4, 8: 1, 10: 2, 12: 5 },
    lemon: { 5: 0.3, 6: 0.6, 8: 1.5, 10: 3, 12: 8 },
    orange: { 5: 0.4, 6: 0.8, 8: 2, 10: 5, 12: 12 },
    grapes: { 5: 0.6, 6: 1.2, 8: 3, 10: 8, 12: 20 },
    watermelon: { 5: 0.8, 6: 1.6, 8: 4, 10: 10, 12: 30 },
    bell: { 5: 1, 6: 2, 8: 6, 10: 15, 12: 50 },
    star: { 3: 2, 4: 5, 5: 20 },
  },
  gemCluster: {
    gempurple: { 5: 0.2, 6: 0.4, 8: 1, 10: 2, 12: 5 },
    gemblue: { 5: 0.3, 6: 0.6, 8: 1.5, 10: 3, 12: 8 },
    gemgreen: { 5: 0.4, 6: 0.8, 8: 2, 10: 5, 12: 12 },
    gemred: { 5: 0.6, 6: 1.2, 8: 3, 10: 8, 12: 20 },
    chalice: { 5: 0.8, 6: 1.6, 8: 4, 10: 10, 12: 30 },
    ring: { 5: 1, 6: 2, 8: 6, 10: 15, 12: 50 },
    crown: { 3: 2, 4: 5, 5: 20 },
  },
  olympusLines: {
    ob_goddess: { 3: 20, 4: 100, 5: 1000 },
    ob_pegasus: { 3: 15, 4: 80, 5: 600 },
    ob_harp: { 3: 12, 4: 60, 5: 400 },
    ob_chalice: { 3: 10, 4: 50, 5: 300 },
    ob_ship: { 3: 8, 4: 40, 5: 200 },
    ob_bolt: { 3: 6, 4: 30, 5: 150 },
    ob_a: { 3: 4, 4: 20, 5: 100 },
    ob_k: { 3: 3, 4: 15, 5: 80 },
    ob_q: { 3: 2, 4: 10, 5: 60 },
    ob_j: { 3: 1.5, 4: 8, 5: 50 },
    ob_10: { 3: 1, 4: 6, 5: 40 },
    ob_9: { 3: 1, 4: 5, 5: 30 },
    ob_scatter: { 3: 2, 4: 5, 5: 20 },
  },
};

export const WEIGHTS = {
  fruitLines: { cherry: 6, lemon: 6, orange: 5, grapes: 5, watermelon: 4, bell: 3, seven: 2, star: 1, wild: 1 },
  gemLines: { gempurple: 6, gemblue: 6, gemgreen: 5, gemred: 5, chalice: 4, hourglass: 3, ring: 2, crown: 1, wild: 1 },
  gemScatter: { gempurple: 10, gemblue: 10, gemgreen: 9, gemred: 9, chalice: 8, hourglass: 7, ring: 6, crown: 1.2 },
  candyScatter: { beans: 10, mallow: 10, cane: 9, bear: 9, heart: 8, candystar: 7, bomb: 6, lollipop: 1.2 },
  candyCluster: { beans: 10, mallow: 10, cane: 9, bear: 9, heart: 8, candystar: 7, lollipop: 0.4 },
  fruitCluster: { cherry: 10, lemon: 10, orange: 9, grapes: 9, watermelon: 8, bell: 7, star: 0.4 },
  gemCluster: { gempurple: 10, gemblue: 10, gemgreen: 9, gemred: 9, chalice: 8, ring: 7, crown: 0.4 },
  olympusLines: { ob_9: 10, ob_10: 10, ob_j: 9, ob_q: 9, ob_k: 8, ob_a: 8, ob_bolt: 6, ob_ship: 5, ob_chalice: 4, ob_harp: 3.5, ob_pegasus: 3, ob_goddess: 2.5, ob_wild: 1.6, ob_scatter: 1.4 },
};

export const PAYLINES = [
  [1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2],
  [0, 0, 1, 0, 0], [2, 2, 1, 2, 2], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [0, 1, 0, 1, 0],
  [2, 1, 2, 1, 2], [1, 0, 1, 0, 1], [1, 2, 1, 2, 1], [0, 1, 1, 1, 0], [2, 1, 1, 1, 2],
  [0, 2, 0, 2, 0], [2, 0, 2, 0, 2], [1, 0, 2, 0, 1], [1, 2, 0, 2, 1], [0, 2, 2, 2, 0],
  [2, 0, 0, 0, 2], [0, 0, 2, 0, 0], [2, 2, 0, 2, 2], [0, 2, 1, 2, 0], [2, 0, 1, 0, 2],
  [1, 1, 0, 1, 1], [1, 1, 2, 1, 1],
];

export const REF_LINES = [
  [1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2],
  [1, 2, 2, 2, 1], [1, 0, 0, 0, 1], [2, 2, 1, 0, 0], [0, 0, 1, 2, 2], [2, 1, 1, 1, 0],
];

const P = {
  maroon: { bg1: '#4a0e1c', bg2: '#2a060f', accent: '#ffb300', reel: '#5a1224' },
  royal: { bg1: '#1a1040', bg2: '#0d0724', accent: '#c9a227', reel: '#241452' },
  desert: { bg1: '#3d2410', bg2: '#1f1106', accent: '#ffcf5c', reel: '#4a2c12' },
  ocean: { bg1: '#062a3d', bg2: '#031520', accent: '#37d6e0', reel: '#08364e' },
  neon: { bg1: '#12330a', bg2: '#081a04', accent: '#a6ff3d', reel: '#1a4510' },
  jungle: { bg1: '#1c3010', bg2: '#0c1806', accent: '#ffd24a', reel: '#264214' },
  sky: { bg1: '#123a5c', bg2: '#081d31', accent: '#ffd76a', reel: '#1a4a73' },
  rose: { bg1: '#47103a', bg2: '#26081e', accent: '#ff7ad9', reel: '#5c1650' },
  candy: { bg1: '#3d1050', bg2: '#1e0729', accent: '#ff9de2', reel: '#4d1664' },
  ember: { bg1: '#4a1508', bg2: '#260a03', accent: '#ffab3d', reel: '#5c1c0a' },
  emerald: { bg1: '#0a3324', bg2: '#041a11', accent: '#ffe08a', reel: '#0e4530' },
  ice: { bg1: '#102a4a', bg2: '#081527', accent: '#9fd8ff', reel: '#163659' },
  olympusRef: { bg1: '#4a2a68', bg2: '#201038', accent: '#ffd76a', reel: '#3a2358' },
};

export const GAMES = [
  { id: 'eternal-hot-27', name: 'Eternal Hot 27', provider: 'Praxis Play', engine: 'lines', set: 'fruit', paytable: 'fruitLines', rows: 3, cols: 5, lineCount: 27, features: { fs: true }, palette: P.maroon, mascot: 'fire', guardian: 'Дух пламени', volatility: 'Средняя', maxWin: 5000, tags: ['popular'], featured: true, desc: 'Классика в золотой раме: 27 линий, горячие фрукты и колокола.' },
  { id: 'jester-jewels', name: 'Jester Jewels', provider: 'Praxis Play', engine: 'lines', set: 'fruit', paytable: 'fruitLines', rows: 3, cols: 3, lineCount: 5, features: { fs: false, noScatter: true }, palette: P.royal, mascot: 'jester', guardian: 'Шут королей', volatility: 'Высокая', maxWin: 3000, tags: [], desc: 'Три барабана, пять линий, ничего лишнего — олдскул.' },
  { id: 'golden-wolf', name: 'Golden Wolf', provider: 'Praxis Play', engine: 'lines', set: 'fruit', paytable: 'fruitLines', rows: 3, cols: 5, lineCount: 25, features: { fs: true, wildMult: true }, palette: P.desert, mascot: 'wolf', guardian: 'Золотой волк', volatility: 'Средняя', maxWin: 2500, tags: ['popular'], desc: 'Закат над прерией и дикие множители в фриспинах.' },
  { id: 'wild-kennel', name: 'Wild Kennel', provider: 'Praxis Play', engine: 'lines', set: 'gem', paytable: 'gemLines', rows: 3, cols: 5, lineCount: 20, features: { fs: true, wildMult: true }, palette: P.ocean, mascot: 'wolf', guardian: 'Вожак стаи', volatility: 'Высокая', maxWin: 6750, tags: [], desc: 'Самоцветы и дикие множители ×2/×3 в каждом фриспине.' },
  { id: 'royal-catch', name: 'Royal Catch', provider: 'Praxis Play', engine: 'lines', set: 'fruit', paytable: 'fruitLines', rows: 3, cols: 5, lineCount: 10, features: { fs: true, extraWilds: true }, palette: P.ocean, mascot: 'sea', guardian: 'Морской царь', volatility: 'Средняя', maxWin: 2100, tags: [], desc: 'Королевский улов: дополнительные вайлды во фриспинах.' },
  { id: 'olympus-underworld', name: 'Olympus & Underworld', provider: 'Praxis Play', engine: 'lines', set: 'gem', paytable: 'gemLines', rows: 3, cols: 5, lineCount: 20, features: { fs: true, fsChoice: true }, palette: P.royal, mascot: 'olympus', guardian: 'Владыка грома', volatility: 'Высокая', maxWin: 15000, tags: ['new'], desc: 'Выбери сторону: 10 спинов ×2 или 5 спинов ×5.' },
  { id: 'vegas-frog', name: 'Vegas Frog', provider: 'Boreal Gaming', engine: 'lines', set: 'fruit', paytable: 'fruitLines', rows: 3, cols: 5, lineCount: 20, features: { fs: true }, palette: P.neon, mascot: 'frog', guardian: 'Крупье Джекс', volatility: 'Средняя', maxWin: 4000, tags: ['new'], desc: 'Неоновый Вегас, лягушка-крупье и горячие фрукты.' },
  { id: 'aztec-gold', name: 'Aztec Gold', provider: 'Boreal Gaming', engine: 'lines', set: 'gem', paytable: 'gemLines', rows: 3, cols: 5, lineCount: 25, features: { fs: true, expanding: true }, palette: P.jungle, mascot: 'pharaoh', guardian: 'Страж пирамид', volatility: 'Средняя', maxWin: 5000, tags: [], desc: 'Золото ацтеков: расширяющийся символ во фриспинах.' },
  { id: 'book-of-gems', name: 'Book of Gems', provider: 'Boreal Gaming', engine: 'lines', set: 'gem', paytable: 'gemLines', rows: 3, cols: 5, lineCount: 10, features: { fs: true, book: true }, palette: P.emerald, mascot: 'pharaoh', guardian: 'Хранитель книги', volatility: 'Высокая', maxWin: 5000, tags: ['popular'], desc: 'Книга выбирает символ — он расширяется на весь барабан.' },
  { id: 'olympus-gates', name: 'Olympus Gates', provider: 'Praxis Play', engine: 'scatter', set: 'gem', paytable: 'gemScatter', rows: 5, cols: 6, features: { fs: true, orbs: true }, palette: P.sky, mascot: 'olympus', guardian: 'Владыка грома', volatility: 'Высокая', maxWin: 5000, tags: ['popular'], desc: 'Плати где угодно: 8+ символов, каскады и сферы до ×500.' },
  { id: 'starlight-crown', name: 'Starlight Crown', provider: 'Praxis Play', engine: 'scatter', set: 'gem', paytable: 'gemScatter', rows: 5, cols: 6, features: { fs: true, orbs: true }, palette: P.rose, mascot: 'star', guardian: 'Звёздная королева', volatility: 'Высокая', maxWin: 5000, tags: ['new'], desc: 'Корона среди звёзд: множители копятся весь фриспин-раунд.' },
  { id: 'candy-bonanza', name: 'Candy Bonanza', provider: 'Praxis Play', engine: 'scatter', set: 'candy', paytable: 'candyScatter', rows: 5, cols: 6, features: { fs: true, orbs: true }, palette: P.candy, mascot: 'candy', guardian: 'Карамельный король', volatility: 'Высокая', maxWin: 21175, tags: ['popular'], desc: 'Сладкие каскады и бомбы-множители до ×100.' },
  { id: 'sugar-storm', name: 'Sugar Storm', provider: 'Praxis Play', engine: 'cluster', set: 'candy', paytable: 'candyCluster', rows: 7, cols: 7, features: { fs: true, persistMult: true }, palette: P.candy, mascot: 'candy', guardian: 'Карамельный король', volatility: 'Высокая', maxWin: 5000, tags: ['popular', 'new'], desc: 'Кластеры 5+, растущий множитель не сбрасывается во фриспинах.' },
  { id: 'fruit-burst', name: 'Fruit Burst', provider: 'Praxis Play', engine: 'cluster', set: 'fruit', paytable: 'fruitCluster', rows: 7, cols: 7, features: { fs: true }, palette: P.ember, mascot: 'fire', guardian: 'Дух пламени', volatility: 'Средняя', maxWin: 5000, tags: [], desc: 'Фруктовый взрыв: кластеры и каскады с прогрессивным множителем.' },
  { id: 'billion-bonanza', name: 'Billion Bonanza', provider: 'Boreal Gaming', engine: 'cluster', set: 'gem', paytable: 'gemCluster', rows: 7, cols: 7, features: { fs: true }, palette: P.emerald, mascot: 'valhalla', guardian: 'Ярл ледяных чертогов', volatility: 'Высокая', maxWin: 10000, tags: ['new'], desc: 'Миллиард самоцветов: кластеры 5+ и каскадная лавина.' },
  { id: 'gem-valhalla', name: 'Gem Valhalla', provider: 'Boreal Gaming', engine: 'cluster', set: 'gem', paytable: 'gemCluster', rows: 7, cols: 7, features: { fs: true, persistMult: true }, palette: P.ice, mascot: 'valhalla', guardian: 'Ярл ледяных чертогов', volatility: 'Высокая', maxWin: 8000, tags: ['new'], desc: 'Ледяные чертоги: множитель растёт с каждым каскадом.' },
  { id: 'olympus-blessing-ref', name: 'Olympus Blessing', provider: 'Amigo Gaming', engine: 'lines', set: 'olympus', paytable: 'olympusLines', rows: 3, cols: 5, lineCount: 10, paylines: REF_LINES, wildId: 'ob_wild', features: { fs: true, expandWild: true, wildMult: true, extraWilds: true }, palette: P.olympusRef, mascot: 'olympus', guardian: 'Зевс', volatility: 'Высокая', maxWin: 5000, tags: ['ref'], ref: true,
    cover: '/assets/ref/olympus/cover.webp', bg: '/assets/ref/olympus/bg.jpg', bgFs: '/assets/ref/olympus/bg-fs.jpg',
    desc: 'Референс-эксперимент (local-only): оригинальные ассеты Amigo Gaming. WILD-Зевс расширяется на весь барабан, 3+ храма дают фриспины. Не для публичного портфолио.' },
];

export const LIVE_GAMES = [
  { id: 'live-roulette', name: 'Roulette', provider: 'Praxis Live', desc: 'Европейская рулетка с живым дилером.', icon: 'roulette' },
  { id: 'live-blackjack', name: 'Blackjack', provider: 'Praxis Live', desc: 'Классический 21 против дилера.', icon: 'blackjack' },
  { id: 'live-baccarat', name: 'Baccarat', provider: 'Praxis Live', desc: 'Банк против игрока, три исхода.', icon: 'baccarat' },
];

export const BET_STEPS = [0.2, 0.5, 1, 2, 5, 10, 20, 50, 100];

export function gameById(id) { return GAMES.find(g => g.id === id); }

export function applyOverrides(g, row) {
  if (!row) return { ...g, enabled: true };
  return { ...g, enabled: row.enabled !== 0 };
}

export function publicConfig(g) {
  const pt = PAYTABLES[g.paytable];
  const symbols = Object.keys(pt).map(id => ({ id, ...SYMBOLS[id], pays: pt[id] }));
  return { ...g, symbols, betSteps: BET_STEPS, live: false };
}
