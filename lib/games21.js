/* Математика игровых моделей каталога.
   Профили слотов собраны из локальных блоков правил/paytable, публичных
   paytable и оценочных моделей. Mines подключён отдельно с собственной
   server-side math-моделью; его оригинальные RTP/подарочные выплаты неизвестны. */

import { MINES22_ID, MINES22_META } from './mines22.js';
import { AVIATOR23_ID, AVIATOR23_MODEL_ASSUMPTIONS } from './aviator-model23.js';
import { JETX_META, JETX_ID } from './jetx-model24.js';

const L = (n, pay) => ({ n, pay });

export const MATH21 = [
  {
    id: '01-fortune-tiger', name: 'Fortune Tiger', provider: 'Pocket Games Soft',
    engine: 'lines', grid: '3x3', lines: 5, payBasis: 'line',
    syms: [L('WILD / Тигр', [250]), L('Слитки', [100]), L('Жезл жуи', [25]), L('Мешок монет', [10]), L('Красный конверт', [8]), L('Петарда', [5]), L('Апельсин', [3])],
    fs: 'Респины: удержание выбранного символа и WILD; промежуточные выигрыши отложены до финала. Возможен неполный финал. Покупки и повышенной ставки нет.',
    specials: '5 линий; WILD заменяет платящие символы. ×10 к сумме линий, если выиграли все три горизонтали. Частоты нашей модели оценочные, не RNG поставщика.',
    rtpPub: 96.81, vol: 'Не восстановлена', maxWinX: 2500, source: 'native paytable/rules; local analytically calibrated estimated frequencies',
  },
  {
    id: '02-hot-hot-fruit', name: 'Hot Hot Fruit', provider: 'Habanero',
    engine: 'lines', grid: '5x3', lines: 15, payBasis: 'line', syms: [],
    fs: 'В записанных циклах —6 FS, сохранение выигравших символов до конца бонуса. Покупки нет.',
    specials: 'HOT HOT meta.is2 и virtualreels; калиброванная выборка полных циклов, не новые барабаны.',
    rtpPub: 96.74, vol: 'Не восстановлена', maxWinX: 35, source: 'native-observed/calibrated-empirical-replay',
  },
  {
    id: '03-gates-olympus-1000', name: 'Gates of Olympus 1000', provider: 'Pragmatic Play',
    engine: 'tumble', grid: '6x5', payBasis: 'bet', bandLabels: ['8-9', '10-11', '12+'],
    // Bundled init.paytable: native symbols 3..11, coin awards / 20 lines.
    syms: [L('Корона', [10, 25, 50]), L('Кубок', [2.5, 10, 25]), L('Кольцо', [2, 5, 15]), L('Песочные часы', [1.5, 2, 12]), L('Зелёный самоцвет', [1, 1.5, 10]), L('Синий самоцвет', [0.8, 1.2, 8]), L('Жёлтый самоцвет', [0.5, 1, 5]), L('Фиолетовый самоцвет', [0.4, 0.9, 4]), L('Красный самоцвет', [0.25, 0.75, 2])],
    scatter: { n: 'Зевс', pay: [3, 5, 100], basis: 'bet' },
    fs: '4+ скаттера = 15 FS; в FS 3+ скаттера добавляют 5 спинов. Настоящие сферы ×2…×1000; в FS накопление при выигрыше, применение при новой сфере. Покупка = 100× ставки. Частоты оценочные.',
    specials: 'Платит где угодно (8+ символов), каскады: выигравшие символы исчезают, сверху падают новые.',
    rtpPub: 96.06, vol: 'Высокая', maxWinX: 15000, source: 'client paytable + rules; frequencies estimated',
  },
  {
    id: '04-gates-olympus', name: 'Gates of Olympus', provider: 'Pragmatic Play',
    engine: 'tumble', grid: '6x5', payBasis: 'bet', bandLabels: ['8-9', '10-11', '12+'],
    // Bundled init.paytable: native symbols 3..11, coin awards / 20 lines.
    syms: [L('Корона', [10, 25, 50]), L('Кубок', [2.5, 10, 25]), L('Кольцо', [2, 5, 15]), L('Песочные часы', [1.5, 2, 12]), L('Зелёный самоцвет', [1, 1.5, 10]), L('Синий самоцвет', [0.8, 1.2, 8]), L('Жёлтый самоцвет', [0.5, 1, 5]), L('Фиолетовый самоцвет', [0.4, 0.9, 4]), L('Красный самоцвет', [0.25, 0.75, 2])],
    scatter: { n: 'Зевс', pay: [3, 5, 100], basis: 'bet' },
    fs: '4+ скаттера = 15 FS; в FS 3+ скаттера дают +5. Сферы ×2…×500; накопление при выигрыше в FS, применение при новой сфере. Покупка = 100× ставки. Частоты оценочные.',
    specials: 'Платит где угодно (8+ символов), каскады.',
    rtpPub: 96.5, vol: 'Высокая', maxWinX: 5000, source: 'client paytable + rules; frequencies estimated',
  },
  {
    id: '05-sugar-rush-1000', name: 'Sugar Rush 1000', provider: 'Pragmatic Play',
    engine: 'cluster', grid: '7x7', clusterMin: 5, payBasis: 'bet', bandLabels: ['5','6','7','8','9','10','11','12','13','14','15+'],
    syms: [L('Красный мишка', [1.0, 1.5, 1.75, 2.0, 2.5, 5.0, 7.5, 15.0, 35.0, 70.0, 150.0]), L('Фиолетовый мишка', [0.75, 1.0, 1.25, 1.5, 2.0, 4.0, 6.0, 12.5, 30.0, 60.0, 100.0]), L('Оранжевый мишка', [0.5, 0.75, 1.0, 1.25, 1.5, 3.0, 4.5, 10.0, 20.0, 40.0, 60.0]), L('Зелёная конфета', [0.4, 0.5, 0.75, 1.0, 1.25, 2.0, 3.0, 5.0, 10.0, 20.0, 40.0]), L('Розовая конфета', [0.3, 0.4, 0.5, 0.75, 1.0, 1.5, 2.5, 3.5, 8.0, 15.0, 30.0]), L('Фиолетовая конфета', [0.25, 0.3, 0.4, 0.5, 0.75, 1.25, 2.0, 3.0, 6.0, 12.0, 25.0]), L('Жёлтая конфета', [0.2, 0.25, 0.3, 0.4, 0.5, 1.0, 1.5, 2.5, 5.0, 10.0, 20.0])],
    scatter: { n: 'Кекс-скаттер', pay: [0, 0, 0, 0, 0], basis: 'bet' },
    fs: '3/4/5/6/7+ скаттеров = 10/12/15/20/30 FS; такие же ретриггеры. В FS ячейки постоянны; суперпокупка начинает со всех ячеек ×2.',
    specials: 'Кластеры 5+ по стороне. Первый взрыв отмечает ячейку, второй создаёт ×2, следующие удваивают до ×1024. Множители кластера суммируются; в базе сброс в конце каскадов, в FS сохраняются.',
    rtpPub: 96.5, vol: 'Высокая', maxWinX: 25000, source: 'native cluster paytable and rules; estimated frequencies',
  },
  {
    id: '06-big-bass-splash', name: 'Big Bass Splash', provider: 'Pragmatic Play',
    engine: 'lines', grid: '5x3', lines: 10, payBasis: 'line',
    syms: [L('Удочка', [5,50,200,2000]), L('Ящик', [0,30,150,1000]), L('Стрекоза / поплавок', [0,20,100,500]), L('Денежная рыба', [0,10,50,200]), L('A / K', [0,2,25,100]), L('Q / J / 10', [0,2,10,50])], bandLabels:['2','3','4','5'],
    scatter: { n: 'Scatter', pay: [0, 0, 0], basis: 'bet' },
    fs: '3/4/5 скаттеров → 10/15/20 FS. Прогресс за рыбаков копится в блоке; на его границе каждые 4 открывают следующий блок +10 FS и уровень ×1/×2/×3/×10. Модификатор +2 действует на старт и ретриггеры.',
    specials: 'Случайные модификаторы; спуск двух скаттеров и крючок в базе; крючок/динамит/базука в FS. Рыбак сохраняется при базуке; денежный сбор отдельно от выплат по линиям.',
    rtpPub: 96.5, vol: 'Высокая', maxWinX: 5000, source: 'native Splash symbols/paytable/rules; sample-smoothed grids/events/money; legacy RTP reference unverified',
  },
  {
    id: '07-fortune-rabbit-ka', name: 'Fortune Rabbit', provider: 'KA Gaming',
    engine: 'ways', grid: '3-4-4-4-3', ways: 576, lines: 0, payBasis: 'ways',
    // Reels are windows on the game's own strips (drs[0..4]; free spins drs[5..9]),
    // so the grid is 3-4-4-4-3, not 5x3. Paytable is the client's own pt: values
    // in units of bet/30 per way, scatter in whole bets. Nothing is tuned.
    syms: [L('Дерево', [30, 60, 90]), L('Мешок', [20, 40, 60]), L('Слиток', [15, 30, 45]), L('Свиток', [12, 24, 36]), L('Редис', [10, 20, 30]), L('Барабан', [8, 16, 24]), L('A', [6, 12, 18]), L('K', [5, 10, 15]), L('Q', [4, 8, 12]), L('J', [3, 6, 9]), L('10', [2, 4, 6])],
    scatter: { n: 'Петарда', pay: [3, 12, 50], basis: 'bet' },
    fs: 'Free spins: 3/4/5 петард = 10/20/30 спинов на отдельных лентах (drs[5..9]) с множителем x1/x2/x3 на выигрыш.',
    specials: 'Wild (0) на ленте нуджится в весь барабан, заменяя все его символы; ways считаются по пост-нудж полю. Rabbit Coin (33) — обычный символ ленты: блокирует way и не платит, респин-фича не запускается.',
    rtpPub: 92.7, vol: 'Высокая', maxWinX: 5000, source: 'native strips drs/pt from the game payload, unmodified; closed-form RTP 92.70%; evaluator exact on 254 recorded spins; see reports/fortune-rabbit-model/FINDINGS.md',
  },
  {
    id: '08-gates-super-scatter', name: 'Gates of Olympus Super Scatter', provider: 'Pragmatic Play',
    engine: 'tumble', grid: '6x5', payBasis: 'bet', bandLabels: ['8-9', '10-11', '12+'],
    // Bundled init.paytable, symbols 3..11: coin awards / 20 lines.
    // Nine distinct symbols: combining gem colours changes hit frequencies.
    syms: [L('Корона', [10, 25, 50]), L('Кубок', [2.5, 10, 25]), L('Кольцо', [2, 5, 15]), L('Песочные часы', [1.5, 2, 12]), L('Зелёный самоцвет', [1, 1.5, 10]), L('Синий самоцвет', [0.8, 1.2, 8]), L('Жёлтый самоцвет', [0.5, 1, 5]), L('Фиолетовый самоцвет', [0.4, 0.9, 4]), L('Красный самоцвет', [0.25, 0.75, 2])],
    scatter: { n: 'Scatter / Super Scatter', pay: [3, 5, 100], basis: 'bet' },
    fs: '4+ скаттера запускают 15 FS; в FS 3+ скаттера добавляют 5 спинов. Сферы ×2…×500 накапливаются при выигрыше; покупка Super — сферы от ×10. Частоты и веса оценочные.',
    specials: 'Платит где угодно (8+), каскады. В базе при 4+ скаттерах 1/2/3/4 Super Scatter дают ×100/×500/×5000/×50000 вместо обычной скаттер-выплаты. В FS и на покупке Super Scatter не генерируется; частота оценочная. Лимит цикла ×50000 ставки.',
    rtpPub: 96.5, vol: 'Высокая', maxWinX: 50000, source: 'web-approx',
  },
  {
    id: '09-sweet-bonanza-1000', name: 'Sweet Bonanza 1000', provider: 'Pragmatic Play',
    engine: 'tumble', grid: '6x5', payBasis: 'bet', bandLabels: ['8-9', '10-11', '12+'],
    syms: [L('Сердце', [10,25,50]), L('Синяя конфета', [2.5,10,25]), L('Зелёная конфета', [2,5,15]), L('Фиолетовая конфета', [1.5,2,12]), L('Яблоко', [1,1.5,10]), L('Арбуз', [.8,1.2,8]), L('Слива', [.5,1,5]), L('Виноград', [.4,.9,4]), L('Банан', [.25,.75,2])],
    scatter: { n: 'Леденец-скаттер', pay: [3, 5, 100], basis: 'bet' },
    fs: '4+ скаттера = 10 фриспинов; бомбы-множители ×2…×1000 суммируются в каскаде.',
    specials: 'Платит где угодно (8+), каскады.',
    rtpPub: 96.53, vol: 'Высокая', maxWinX: 25000, source: 'local client paytable; estimated frequencies',
  },
  {
    id: '10-big-bass-bonanza', name: 'Big Bass Bonanza', provider: 'Pragmatic Play',
    engine: 'lines', grid: '5x3', lines: 10, payBasis: 'line',
    syms: [L('Удочка', [5,50,200,2000]), L('Ящик', [0,30,150,1000]), L('Стрекоза / поплавок', [0,20,100,500]), L('Денежная рыба', [0,10,50,200]), L('A / K / Q / J / 10', [0,5,25,100])], bandLabels:['2','3','4','5'],
    scatter: { n: 'Scatter', pay: [0,0,0], basis: 'bet' },
    fs: '3/4/5 скаттеров → 10/15/20 FS. Рыбаки копятся в блоке; на его границе пороги 4/8/12 дают +10 FS и следующий множитель ×1/×2/×3/×10. Множитель относится только к сбору рыб.',
    specials: 'Без покупки, ante и модификаторов Splash. Серверные сетки/денежные значения/FS, лимит ×2100. Частоты оценочные; калибровка модели не закрыта.',
    rtpPub: 96.71, vol: 'Высокая', maxWinX: 2100, source: 'native Bonanza doInit/paytable; estimated symbolic grids and batch/conditional fish sampler; local return not calibrated to declared 96.71%',
  },
  {
    id: '11-book-of-dead', name: 'Book of Dead', provider: "Play'n GO",
    engine: 'lines', grid: '5x3', lines: 10, payBasis: 'line',
    syms: [L('Rich Wilde', [100, 1000, 5000]), L('Pharaoh', [40, 400, 2000]), L('Anubis/Horus', [30, 100, 750]), L('A/K', [5, 40, 150]), L('Q/J/10', [5, 25, 100])],
    scatter: { n: 'Book (wild+scatter)', pay: [2, 20, 200], basis: 'bet' },
    fs: '3+ книги = 10 фриспинов; повтор = ещё10. Выбранный символ платит за несмежные барабаны по всем активным линиям.',
    specials: '2 символа: Rich10, Pharaoh/Anubis/Horus5 ×линия. Книги не заменяют выбранный символ для расширений. Gamble отключён; покупки нет.',
    rtpPub: 96.21, vol: 'Высокая', maxWinX: 5000, source: 'native-paytable/observational-approx',
    modelNote: '96.21% — справочное значение, не RTP этой модели. Вероятности приближённые, без подгонки; ограничение цикла5000x локальное.',
  },
  {
    id: '12-zeus-vs-hades', name: 'Zeus vs Hades Gods of War', provider: 'Pragmatic Play',
    engine: 'lines', grid: '5x5', lines:15, betUnits:10, payBasis: 'line',
    syms: [L('Зевс/Аид', [20,100,200]),L('Пегас/Цербер',[10,50,100]),L('Орёл/Феникс',[10,50,100]),
      L('Шлем',[5,25,50]),L('Кубок',[5,25,50]),L('A',[1,5,10]),L('K',[1,5,10]),L('Q',[1,5,10]),L('J',[1,5,10]),L('10',[1,5,10])],
    scatter: { n: 'Храм (только барабаны 1/3/5)', pay: [0,0,0], basis: 'bet' },
    fs: '3 скаттера = 10 FS без ретриггера. Расширяющиеся wild-барабаны с множителями остаются до конца бонуса.',
    specials: '15 native-линий, ставка = 10 монет. Wild ×2…×100, множители одной комбинации складываются. Hades/Zeus и четыре покупки — отдельные профили.',
    rtpPub: 96.07, vol: 'Выбираемая', maxWinX: 15000, source: 'native-rules-estimated-frequency',
  },
  {
    id: '13-walking-dead-2', name: 'The Walking Dead 2', provider: 'Playtech',
    engine: 'lines', grid: '5x3', lines: 25, payBasis: 'line', syms: [],
    fs: 'Тест записанных циклов: Multiplier и Coin Bonus; вероятности провайдера не восстановлены.',
    specials: 'Родные Split Reel / symbolUpdates / transforms; выборка целых циклов без подгонки выплат.',
    rtpPub: 95.84, vol: 'Не восстановлена', maxWinX: 2192.6, source: 'native-observed/calibrated-empirical-replay',
  },
  {
    id: '14-fortune-ox', name: 'Fortune Ox', provider: 'Pocket Games Soft',
    engine: 'lines', grid: '3-4-3', lines: 10, payBasis: 'line',
    syms: [L('WILD / Бык', [200]), L('Золотые слитки', [100]), L('Шкатулка золота', [50]), L('Мешок монет', [20]), L('Красные конверты', [10]), L('Мандарины', [5]), L('Хлопушка', [3])],
    fs: 'Fortune Ox Feature: случайный запуск синхронизирует барабаны 1 и 3 и запускает респины до выигрыша. Покупки и анте-ставки нет.',
    specials: '10 фиксированных линий на сетке 3-4-3; WILD (Бык) заменяет все символы. Совпадение одного символа (или WILD) во всех 10 ячейках даёт множитель ×10 (до ×2000). Базовые окна и paytable взяты из санитизированных записей; частоты триггера/респина калиброваны под ~96.75%.',
    rtpPub: 96.75, vol: 'Средняя', maxWinX: 2000, source: 'native paytable/rules + sanitized base windows; analytically calibrated feature (~96.75%)',
  },
  {
    id: '15-wild-bounty-showdown', name: 'Wild Bounty Showdown', provider: 'Pocket Games Soft',
    engine: 'ways', grid: '3-4-5-5-4-3', ways: 3600, payBasis: 'bet',
    syms: [L('Бандит', [10, 20, 30, 50]), L('Револьвер', [8, 15, 20, 30]), L('Шляпа', [5, 10, 15, 20]), L('Виски', [5, 10, 15, 20]), L('A / K', [2, 4, 6, 10]), L('Q / J', [1, 2, 3, 5])],
    scatter: { n: 'Золотой слиток (Scatter)', pay: [], basis: 'bet' },
    fs: '3+ скаттера запускают 10 + 2×(n−3) фриспинов (с ретриггером): стартовый множитель ×8 удваивается на каждом каскаде до ×1024. Покупки бонуса в локальной модели нет.',
    specials: '3600 способов на сетке 3-4-5-5-4-3 (ставка 20 ед.); золотые рамки на барабанах 3 и 4 при участии в выигрыше превращаются в WILD (0); множитель каскадов в базе ×1→×1024; лимит цикла ×5000. Окна барабанов и пополнения извлечены из санитизированных записей и откалиброваны под ~96.75%.',
    rtpPub: 96.75, vol: 'Высокая', maxWinX: 5000, source: 'native paytable/rules + sanitized 4+1 base/FS reel windows & cascade refills; analytically calibrated (~96.75%)',
  },
  {
    id: '16-shining-crown', name: 'Shining Crown', provider: 'Amusnet',
    engine: 'lines', grid: '5x3', lines: 10, payBasis: 'line',
    syms: [L('Записанные символы/выплаты', [])],
    scatter: { n: 'Записанные scatter-выплаты', pay: [], basis: 'bet' },
    fs: 'Наблюдавшиеся базовые исходы с расширениями и scatter. FS, риск-игра и джекпот не моделируются.',
    specials: '809 записанных сцен, частоты откалиброваны к96,37%; не оригинальные вероятности Amusnet. Максимум пула×38.',
    rtpPub: 96.37, vol: 'Не восстановлена', maxWinX: 38, source: 'calibrated-empirical-replay',
  },
  {
    id: '17-le-bandit', name: 'Le Bandit', provider: 'Hacksaw Gaming',
    engine: 'cluster', grid: '6x5', clusterMin: 5, payBasis: 'bet',
    bandLabels: ['5', '6', '7', '8', '9-10', '11-12', '13+'],
    syms: [
      L('HIGH_5 (топ)', [10, 15, 20, 30, 100, 300, 1000]),
      L('HIGH_3/4', [5, 7, 10, 15, 50, 150, 500]),
      L('HIGH_1/2', [3, 4, 5, 7, 25, 75, 250]),
      L('LOW (5 видов)', [1, 2, 3, 5, 15, 50, 150]),
    ],
    scatter: { n: 'FS / ACTIVATOR (бонус-скаттеры)', pay: [], basis: 'bet' },
    fs: '3/4/5 FS = 8 (Luck of the Bandit), 12 (All That Glitters Is Gold, постоянные золотые квадраты) или 12 (Treasure at the End of the Rainbow, гарантированный Activator и серебряные+ монеты) фриспинов с ретриггером +2/+4 и апгрейдом при 4 скаттерах. Покупки: BonusHunt (3×), Rainbow (50×), Luck (100×), All That Glitters (250×).',
    specials: 'Кластеры 5+ с Super Cascade и золотыми квадратами; Activator (радуга) открывает монеты 0.2×…500×, клеверы ×2…×10 (мультипликаторы по 8 соседям) и горшочки сбора (до 3 волн с перебросом); лимит ×10000. Ленты default/fs и paytable извлечены из клиента 1309; вероятности активаторов, монет и скаттеров откалиброваны под ~96.34%.',
    rtpPub: 96.34, hitFreq: 32.47, vol: 'Высокая', maxWinX: 10000, source: 'native paytable/rules + extracted default/fs strips; calibrated 6-mode cluster/rainbow/FS model (~96.34%)',
  },
  {
    id: '18-lucky-streak-3', name: 'Lucky Streak 3', provider: 'Endorphina',
    engine: 'lines', grid: '3x3', lines: 5, payBasis: 'line',
    syms: [L('Семёрка', [750]), L('BAR', [200]), L('Колокол', [60]), L('Виноград', [40]), L('Слива', [40]), L('Лимон', [40]), L('Звезда', [40]), L('Вишня', [5])],
    fs: 'Фриспинов нет. Демонстрационная риск-игра отключена; обычный сбор выигрыша.',
    specials: 'Существующие извлечённые ленты50×26×32 и выплаты без изменений. Полный перебор41600 остановок: RTP96,009615%, максимум×150 общей ставки. Клиентский rtpComment98,01% — не результат этого расчёта. Native отображает реальные сетки/линии сервера, не подобранные сцены. Карточный риск не восстановлен и отключён.',
    rtpPub: 96.00961538461539, reportedProviderRtp: 98.01, vol: 'Не сертифицирована', maxWinX: 150, source: 'unchanged extracted reels/paytable + native wire; exact local enumeration, not provider RNG certification',
  },
  {
    id: '19-crown-coins', name: 'Crown Coins', provider: 'Endorphina',
    engine: 'lines', grid: '3x3', lines: 5, payBasis: 'line',
    syms: [L('Корона', [250]), L('Монета-герб', [150]), L('Скипетр', [100]), L('Держава', [80]), L('Кубок', [80]), L('Слиток', [20]), L('Кольцо', [20]), L('Часы', [20]), L('Вишня', [5])],
    fs: 'Royal Treasury: генерация монет/накопления, ULTRA×1000; два записанных пути. Без покупки и риск-игры.',
    specials: 'Собственная модель96.06%: записанная база + генерация Royal Treasury по номиналам/сбору монет, достижимый максимум×2500. Ограниченные профили событий, не восстановленный RNG/алгоритм лимита Endorphina. Копилка сохраняется, но не меняет частоты/награды. Paytable98.06% — другой вариант.',
    rtpPub: 96.06, vol: 'Не восстановлена', maxWinX: 2500, reportedProviderMaxX: 2500, source: 'native base replay + rule-generated Treasury; own96.06%frequencies, not Endorphina RNG',
  },
  {
    id: '20-book-of-the-fallen', name: 'Book of the Fallen', provider: 'Pragmatic Play',
    engine: 'lines', grid: '5x3', lines: 10, payBasis: 'line',
    syms: [L('Символ 3', [100, 1000, 5000]), L('Символ 4', [40, 400, 2000]), L('Символы 5/6', [30, 100, 750]), L('Символы 7/8', [5, 40, 150]), L('Символы 9/10/11', [5, 25, 100])],
    scatter: { n: 'Книга (wild+scatter)', pay: [2, 20, 200], basis: 'bet' },
    fs: '3+ книги = 10 FS; выбор символа 3…11 до серверного расчёта FS. Ретриггер +10. Отдельно: выбранный символ в платном спине ×10 и покупка 10 FS ×100.',
    specials: 'Нативная таблица: символы 3…6 также платят за 2 совпадения (10/5/5/5 ×линия). Расширение по 2+ барабанам для 3…6, по 3+ для 7…11; оплата всех 10 линий независимо от соседства. Частоты оценочные по 3 записям, перенос на другие выбранные символы ненадёжен. 96.5% и Medium — заявлены сайтом, не результат локальной модели; аудит выявил большой разброс по выбору. Не калибрована.',
    rtpPub: 96.5, vol: 'Средняя (заявлена)', maxWinX: 5000, source: 'native paytable/rules + fixed estimated structural masks; not provider RNG',
  },
  {
    id: '21-cash-eruption', name: 'Cash Eruption', provider: 'IGT',
    engine: 'lines', grid: '5x3', lines: 20, payBasis: 'line',
    syms: [L('Красная 7',[10,50,250]),L('Синяя 7',[10,30,200]),L('Колокол',[10,25,100]),L('Арбуз',[10,25,100]),L('Виноград',[5,20,75]),L('Слива',[5,15,50]),L('Апельсин',[5,15,50]),L('Лимон',[5,10,40]),L('Вишня',[5,10,40])],
    scatter: { n: 'Volcano', pay: [2,15,100], basis: 'bet' },
    fs: '3+ Volcano =6 FS с jumbo на барабанах2–4. В модели один полный записанный FS-цикл; без покупки.',
    specials: 'Калиброванная выборка целых сцен:37 base,3 Cash Eruption,1 FS и отдельный построенный по paytable Pattern×1000. Собственные частоты, RTP модели96%. Без генерации GRAND/ненаблюдавшихся ретриггеров/вложенных FS-бонусов; не полная математика IGT.',
    rtpPub: 96, vol: 'Высокая (ориентир)', maxWinX: 1000, source: 'native rules + finite whole-cycle model; own frequencies, not IGT RNG',
  },
];

export const AVIATOR23_META = Object.freeze({
  id: AVIATOR23_ID,
  name: 'Aviator',
  provider: 'Spribe',
  engine: 'crash',
  grid: 'single crash round',
  lines: 0,
  payBasis: 'bet',
  syms: [],
  fs: 'Two local virtual-bet slots, manual collection or a fixed auto-cashout target. The site server generates the round and settles every bet.',
  specials: AVIATOR23_MODEL_ASSUMPTIONS,
  rtpPub: null,
  hitFreq: null,
  vol: 'Model-dependent',
  maxWinX: 1000,
  source: 'Independent AURUM local model; not official or recovered Spribe/Aviator mathematics.',
});

export const MATH_ALL = Object.freeze([...MATH21, MINES22_META, AVIATOR23_META, JETX_META]);

export const ENGINE_LABEL = { lines: 'линии', ways: 'ways', tumble: 'tumble', cluster: 'кластеры', mines: 'mines', crash: 'crash' };

/* Уровень достоверности математики:
   exact — точная локальная база, где проверена;
   approx— оценочные параметры или математически точная формула с неполными
          исходными данными (включая оригинальные gift-odds для Mines). */
export function mathGrade(g) {
  // Only Lucky Streak has a full local base reel/paytable model. Every other
  // game still has estimated reels, bonus frequencies, or both.
  return g.id === '18-lucky-streak-3' ? 'exact' : 'approx';
}
export const GRADE_LABEL = { exact: 'точный (client)', web: 'web (публичный)', approx: 'приближённый' };

export function math21ById(id) { return MATH_ALL.find(g => g.id === id); }

export function mathSummary(g) {
  if (g.id === AVIATOR23_ID) return 'Server-authoritative local crash rounds · site virtual balance · independent FUN MODE math · no official Spribe RTP';
  if (g.id === JETX_ID) return 'Server-authoritative local JetX-style crash rounds · site virtual balance · 96.5% design target, not verified SmartSoft RTP';
  if (g.id === MINES22_ID) return '3×3–6×6 · server-side rounds · exact safe-pick probability · provisional gift odds/payouts · no official RTP';
  if(g.id==='18-lucky-streak-3')return '3x3 ·5 линий ·существующие ленты ·RTP96,0096% ·native-сетки/линии ·до×150';
  if(g.id==='19-crown-coins')return '3x3 ·5 линий ·модель96,06% ·генератор Treasury/ULTRA ·до×2500 ·English';
  if(g.id==='21-cash-eruption')return '5x3 ·20 линий ·модель96% ·записанные циклы +Pattern×1000 ·не оригинальная математика';
  if(g.id==='16-shining-crown')return '5x3 ·10 линий ·калибровка96,37% ·809 записанных сцен ·максимум модели×38';
  if(g.id==='02-hot-hot-fruit')return '5x3 ·15 линий ·калибровка95% ·записанные циклы ·максимум модели×35';
  if(g.id==='13-walking-dead-2')return '5x3 ·25 линий ·калиброванная выборка ·RTP модели95%, не Playtech';
  const way = g.engine === 'lines' ? `${g.lines} линий` : g.engine === 'ways' ? `${g.ways} ways` : g.engine === 'cluster' ? `кластеры ${g.clusterMin}+` : 'scatter-pay';
  const basis = g.payBasis === 'line' ? 'выплаты ×линия' : 'выплаты ×ставка';
  const hit = g.hitFreq ? ` · hit ${g.hitFreq}%` : '';
  return `${g.grid} · ${way} · ${basis} · RTP ${g.rtpPub}%${hit} · макс ×${g.maxWinX} · ${GRADE_LABEL[mathGrade(g)]}`;
}
