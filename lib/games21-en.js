// English presentation metadata for the server math models in the Admin console.
//
const L = (n, pay) => ({ n, pay });

const OVERRIDES = {
  '23-aviator': {
    summary: 'Server-authoritative local crash rounds · virtual site balance · independent FUN MODE model · no official Spribe RTP',
    syms: [],
    fs: 'Two local bet slots; manual or fixed auto-cashout. Round generation, cashout validation, balance changes, and settlement are server-side.',
    specials: 'Independent local teaching model using a chosen 3% margin (97% idealized RTP) and exponential display curve. Not official, certified, or reconstructed Spribe/Aviator odds, payouts, or RTP.',
    vol: 'Model-dependent',
  },
  '24-jetx': {
    summary: 'Server-authoritative local JetX-style crash rounds · 96.5% local target · original backend absent · no official SmartSoft RTP',
    syms: [],
    fs: 'Two local virtual-bet slots; manual or fixed auto-cashout. Server generates the round, validates cashout, and settles site credits.',
    specials: 'Independent local crash formula with a 96.5% fixed-target gross-return design target before cent rounding. The archived client has no Board.aspx backend; this is not official, certified, or reconstructed SmartSoft/JetX math or RTP.',
    vol: 'Model-dependent',
  },
  '22-mines': {
    summary: '3×3–6×6 · server-side rounds · exact safe-pick probability · gift odds/payouts provisional · no official RTP',
    syms: [],
    fs: 'Manual, Random, and Auto picks; Take Win after at least one pick; an unfinished round cashes out on disconnect. Gift points are credited when the round ends.',
    specials: 'Exact board survival probabilities and the supplied initial gift-spot table are used. The 96% board-return factor and gift rates/payouts are explicit sandbox assumptions; the supplied rules do not establish official RTP, odds, or gift values.',
    vol: 'Strategy-dependent',
  },
  '01-fortune-tiger': {
    syms: [L('WILD / Tiger', [250]), L('Gold Ingot', [100]), L('Ruyi Scepter', [25]), L('Coin Bag', [10]), L('Red Envelope', [8]), L('Firecracker', [5]), L('Mandarin', [3])],
    fs: 'Respins: locks the chosen symbol and WILD; intermediate wins pay on completion. Incomplete fill possible. No bonus buy or ante bet.',
    specials: '5 lines; WILD substitutes for all paying symbols. ×10 multiplier applied to line wins when all 3 rows win. Frequencies are estimated, not provider RNG.',
    vol: 'Not recovered',
  },
  '02-hot-hot-fruit': {
    fs: 'Recorded cycles — 6 FS locking winning symbols until the bonus ends. No bonus buy.',
    specials: 'HOT HOT meta.is2 and virtual reels; calibrated sample of complete cycles.',
    vol: 'Not recovered',
    summary: '5x3 · 15 lines · 95% calibrated · recorded cycles · model cap ×35',
  },
  '03-gates-olympus-1000': {
    syms: [L('Crown', [10, 25, 50]), L('Chalice', [2.5, 10, 25]), L('Ring', [2, 5, 15]), L('Hourglass', [1.5, 2, 12]), L('Green Gem', [1, 1.5, 10]), L('Blue Gem', [0.8, 1.2, 8]), L('Yellow Gem', [0.5, 1, 5]), L('Purple Gem', [0.4, 0.9, 4]), L('Red Gem', [0.25, 0.75, 2])],
    scatter: { n: 'Zeus', pay: [3, 5, 100], basis: 'bet' },
    fs: '4+ scatters = 15 FS; 3+ scatters in FS retrigger +5. Multiplier orbs ×2…×1000 accumulate in FS when winning and apply whenever a new orb lands. Buy = 100× bet. Estimated frequencies.',
    specials: 'Pays anywhere (8+ matching symbols) with cascades: winning symbols vanish and new ones tumble down.',
    vol: 'High',
  },
  '04-gates-olympus': {
    syms: [L('Crown', [10, 25, 50]), L('Chalice', [2.5, 10, 25]), L('Ring', [2, 5, 15]), L('Hourglass', [1.5, 2, 12]), L('Green Gem', [1, 1.5, 10]), L('Blue Gem', [0.8, 1.2, 8]), L('Yellow Gem', [0.5, 1, 5]), L('Purple Gem', [0.4, 0.9, 4]), L('Red Gem', [0.25, 0.75, 2])],
    scatter: { n: 'Zeus', pay: [3, 5, 100], basis: 'bet' },
    fs: '4+ scatters = 15 FS; 3+ scatters in FS add +5. Orbs ×2…×500 accumulate on FS wins and apply on new orbs. Buy = 100× bet. Estimated frequencies.',
    specials: 'Pays anywhere (8+ symbols) with tumble cascades.',
    vol: 'High',
  },
  '05-sugar-rush-1000': {
    syms: [L('Red Bear', [1.0, 1.5, 1.75, 2.0, 2.5, 5.0, 7.5, 15.0, 35.0, 70.0, 150.0]), L('Purple Bear', [0.75, 1.0, 1.25, 1.5, 2.0, 4.0, 6.0, 12.5, 30.0, 60.0, 100.0]), L('Orange Bear', [0.5, 0.75, 1.0, 1.25, 1.5, 3.0, 4.5, 10.0, 20.0, 40.0, 60.0]), L('Green Candy', [0.4, 0.5, 0.75, 1.0, 1.25, 2.0, 3.0, 5.0, 10.0, 20.0, 40.0]), L('Pink Candy', [0.3, 0.4, 0.5, 0.75, 1.0, 1.5, 2.5, 3.5, 8.0, 15.0, 30.0]), L('Purple Candy', [0.25, 0.3, 0.4, 0.5, 0.75, 1.25, 2.0, 3.0, 6.0, 12.0, 25.0]), L('Yellow Candy', [0.2, 0.25, 0.3, 0.4, 0.5, 1.0, 1.5, 2.5, 5.0, 10.0, 20.0])],
    scatter: { n: 'Cupcake Scatter', pay: [0, 0, 0, 0, 0], basis: 'bet' },
    fs: '3/4/5/6/7+ scatters = 10/12/15/20/30 FS; same counts retrigger. Spots persist during FS; Super Buy starts with all grid spots at ×2.',
    specials: 'Orthogonal clusters of 5+. First win marks the spot, second creates ×2, subsequent wins double up to ×1024. Cluster multipliers sum; base resets after cascades, FS persists.',
    vol: 'High',
  },
  '06-big-bass-splash': {
    syms: [L('Fishing Rod', [5, 50, 200, 2000]), L('Tackle Box', [0, 30, 150, 1000]), L('Dragonfly / Float', [0, 20, 100, 500]), L('Money Fish', [0, 10, 50, 200]), L('A / K', [0, 2, 25, 100]), L('Q / J / 10', [0, 2, 10, 50])],
    fs: '3/4/5 scatters → 10/15/20 FS. Fisherman wilds fill blocks; every 4 unlock the next tier with +10 FS and ×1/×2/×3/×10 money multiplier. +2 Spins modifier applies at start and retriggers.',
    specials: 'Random modifiers; nudge-down and hook in base game; hook/dynamite/bazooka in FS. Bazooka preserves Fisherman; money collection pays separately from line wins.',
    vol: 'High',
  },
  '07-fortune-rabbit-ka': {
    syms: [L('Money Tree', [30, 60, 90]), L('Coin Pouch', [20, 40, 60]), L('Gold Ingot', [15, 30, 45]), L('Scroll', [12, 24, 36]), L('Radish', [10, 20, 30]), L('Drum', [8, 16, 24]), L('A', [6, 12, 18]), L('K', [5, 10, 15]), L('Q', [4, 8, 12]), L('J', [3, 6, 9]), L('10', [2, 4, 6])],
    scatter: { n: 'Firecracker', pay: [3, 12, 50], basis: 'bet' },
    fs: 'Free spins: 3/4/5 Firecrackers = 10/20/30 spins on separate strips (drs[5..9]) with x1/x2/x3 win multiplier.',
    specials: 'Wild (0) nudges to fill the reel before ways evaluation. Rabbit Coin (33) is a blocking symbol on the strip; no respin feature.',
    vol: 'High',
  },
  '08-gates-super-scatter': {
    syms: [L('Crown', [10, 25, 50]), L('Chalice', [2.5, 10, 25]), L('Ring', [2, 5, 15]), L('Hourglass', [1.5, 2, 12]), L('Green Gem', [1, 1.5, 10]), L('Blue Gem', [0.8, 1.2, 8]), L('Yellow Gem', [0.5, 1, 5]), L('Purple Gem', [0.4, 0.9, 4]), L('Red Gem', [0.25, 0.75, 2])],
    fs: '4+ scatters award 15 FS; 3+ scatters in FS add 5 spins. Orbs ×2…×500 accumulate on wins; Super Buy starts orbs at ×10+. Frequencies and weights are estimated.',
    specials: 'Pays anywhere (8+) with tumbles. In base game with 4+ scatters, 1/2/3/4 Super Scatters pay ×100/×500/×5000/×50000 instead of the normal scatter award. Capped at ×50000.',
    vol: 'High',
  },
  '09-sweet-bonanza-1000': {
    syms: [L('Heart', [10, 25, 50]), L('Blue Candy', [2.5, 10, 25]), L('Green Candy', [2, 5, 15]), L('Purple Candy', [1.5, 2, 12]), L('Apple', [1, 1.5, 10]), L('Watermelon', [0.8, 1.2, 8]), L('Plum', [0.5, 1, 5]), L('Grapes', [0.4, 0.9, 4]), L('Banana', [0.25, 0.75, 2])],
    scatter: { n: 'Lollipop Scatter', pay: [3, 5, 100], basis: 'bet' },
    fs: '4+ scatters = 10 Free Spins; multiplier bombs ×2…×1000 sum at the end of each tumble.',
    specials: 'Pays anywhere (8+ matching symbols) with tumble cascades.',
    vol: 'High',
  },
  '10-big-bass-bonanza': {
    syms: [L('Fishing Rod', [5, 50, 200, 2000]), L('Tackle Box', [0, 30, 150, 1000]), L('Dragonfly / Float', [0, 20, 100, 500]), L('Money Fish', [0, 10, 50, 200]), L('A / K / Q / J / 10', [0, 5, 25, 100])],
    fs: '3/4/5 scatters → 10/15/20 FS. Fishermen accumulate in the meter; 4/8/12 thresholds award +10 FS and ×1/×2/×3/×10 multiplier on fish values.',
    specials: 'No feature buy, ante, or Splash modifiers. Server-computed grids, fish values, and FS capped at ×2100. Frequencies are estimated.',
    vol: 'High',
  },
  '11-book-of-dead': {
    fs: '3+ Books = 10 Free Spins; retrigger = +10. Expanding special symbol pays across non-adjacent reels on all active lines.',
    specials: '2-of-a-kind pays for Rich (10×) and Pharaoh/Anubis/Horus (5× line). Books do not substitute for the expanding symbol. Gamble and buy disabled.',
    vol: 'High',
  },
  '12-zeus-vs-hades': {
    syms: [L('Zeus/Hades', [20, 100, 200]), L('Pegasus/Cerberus', [10, 50, 100]), L('Eagle/Phoenix', [10, 50, 100]), L('Helmet', [5, 25, 50]), L('Chalice', [5, 25, 50]), L('A', [1, 5, 10]), L('K', [1, 5, 10]), L('Q', [1, 5, 10]), L('J', [1, 5, 10]), L('10', [1, 5, 10])],
    scatter: { n: 'Temple (reels 1/3/5 only)', pay: [0, 0, 0], basis: 'bet' },
    fs: '3 scatters = 10 FS without retriggers. Expanding multiplier wild reels remain sticky throughout the bonus.',
    specials: '15 native lines, bet = 10 coins. Wilds ×2…×100 add together when combining. Hades/Zeus modes and 4 feature buys use separate profiles.',
    vol: 'Selectable',
  },
  '13-walking-dead-2': {
    fs: 'Recorded cycle replay: Multiplier and Coin Bonus; provider frequencies not reconstructed.',
    specials: 'Native Split Reel / symbolUpdates / transforms; whole-cycle selection without payout tuning.',
    vol: 'Not recovered',
    summary: '5x3 · 25 lines · calibrated sample · 95% model RTP, not Playtech',
  },
  '14-fortune-ox': {
    syms: [L('WILD / Ox', [200]), L('Gold Ingot', [100]), L('Gold Chest', [50]), L('Coin Bag', [20]), L('Red Envelopes', [10]), L('Oranges', [5]), L('Firecracker', [3])],
    fs: 'Fortune Ox Feature: random trigger syncs reels 1 & 3 and respins until a win occurs. No bonus buy or ante bet.',
    specials: '10 fixed lines on 3-4-3 grid; WILD (Ox) substitutes for all symbols. Full screen of one symbol (or WILD) awards ×10 (up to ×2000). Calibrated to ~96.75%.',
    vol: 'Medium',
  },
  '15-wild-bounty-showdown': {
    syms: [L('Bandit', [10, 20, 30, 50]), L('Revolver', [8, 15, 20, 30]), L('Hat', [5, 10, 15, 20]), L('Whiskey', [5, 10, 15, 20]), L('A / K', [2, 4, 6, 10]), L('Q / J', [1, 2, 3, 5])],
    scatter: { n: 'Gold Bar (Scatter)', pay: [], basis: 'bet' },
    fs: '3+ scatters trigger 10 + 2×(n−3) Free Spins (retriggerable): starting ×8 multiplier doubles on each cascade up to ×1024. No bonus buy in local model.',
    specials: '3,600 ways on 3-4-5-5-4-3 grid (20-unit bet); gold frames on reels 3 & 4 turn into WILD on wins; base cascade multiplier ×1→×1024; cap ×5000. Calibrated to ~96.75%.',
    vol: 'High',
  },
  '16-shining-crown': {
    syms: [L('Recorded symbols/payouts', [])],
    scatter: { n: 'Recorded scatter payouts', pay: [], basis: 'bet' },
    fs: 'Observed base outcomes with expanding wilds and scatters. FS, gamble, and jackpot not modeled.',
    specials: '809 recorded scenes calibrated to 96.37%; not original Amusnet probabilities. Pool cap ×38.',
    vol: 'Not recovered',
    summary: '5x3 · 10 lines · 96.37% calibrated · 809 recorded scenes · model cap ×38',
  },
  '17-le-bandit': {
    syms: [L('HIGH_5 (top)', [10, 15, 20, 30, 100, 300, 1000]), L('HIGH_3/4', [5, 7, 10, 15, 50, 150, 500]), L('HIGH_1/2', [3, 4, 5, 7, 25, 75, 250]), L('LOW (5 kinds)', [1, 2, 3, 5, 15, 50, 150])],
    scatter: { n: 'FS / ACTIVATOR (bonus scatters)', pay: [], basis: 'bet' },
    fs: '3/4/5 FS = 8 (Luck of the Bandit), 12 (All That Glitters Is Gold, persistent golden squares), or 12 (Treasure at the End of the Rainbow, guaranteed Activator & silver+ coins), with +2/+4 retriggers. Buys: BonusHunt (3×), Rainbow (50×), Luck (100×), All That Glitters (250×).',
    specials: '5+ clusters with Super Cascade and golden squares; Rainbow Activator reveals 0.2×…500× coins, ×2…×10 clovers (8-neighbor multipliers), and collector pots (up to 3 re-trigger waves); cap ×10000. Extracted 1309 strips calibrated to ~96.34%.',
    vol: 'High',
  },
  '18-lucky-streak-3': {
    syms: [L('Seven', [750]), L('BAR', [200]), L('Bell', [60]), L('Grapes', [40]), L('Plum', [40]), L('Lemon', [40]), L('Star', [40]), L('Cherry', [5])],
    fs: 'No Free Spins. Demo gamble game disabled; standard payout collection.',
    specials: 'Original extracted 50×26×32 reel strips and paytable unmodified. Full 41,600-stop enumeration: 96.009615% RTP, max ×150 total bet. Card gamble disabled.',
    vol: 'Not certified',
    summary: '3x3 · 5 lines · extracted reels · 96.0096% RTP · native grids/lines · max ×150',
  },
  '19-crown-coins': {
    syms: [L('Crown', [250]), L('Coin Emblem', [150]), L('Scepter', [100]), L('Orb', [80]), L('Chalice', [80]), L('Gold Bar', [20]), L('Ring', [20]), L('Watch', [20]), L('Cherry', [5])],
    fs: 'Royal Treasury: coin generation/collection, ULTRA ×1000; two recorded paths. No bonus buy or card gamble.',
    specials: 'Custom 96.06% model: recorded base + procedural Royal Treasury coin generator, max ×2500. Piggy bank visual persists without changing odds.',
    vol: 'Not recovered',
    summary: '3x3 · 5 lines · 96.06% model · Treasury/ULTRA generator · max ×2500 · English',
  },
  '20-book-of-the-fallen': {
    syms: [L('Symbol 3', [100, 1000, 5000]), L('Symbol 4', [40, 400, 2000]), L('Symbols 5/6', [30, 100, 750]), L('Symbols 7/8', [5, 40, 150]), L('Symbols 9/10/11', [5, 25, 100])],
    scatter: { n: 'Book (wild+scatter)', pay: [2, 20, 200], basis: 'bet' },
    fs: '3+ Books = 10 FS; expanding symbol 3…11 chosen before server FS draw. Retrigger +10. Also supports Super Spin Ante ×10 and Buy 10 FS ×100.',
    specials: 'Native paytable: symbols 3…6 also pay for 2-of-a-kind (10/5/5/5 × line). Expands on 2+ reels for 3…6, 3+ for 7…11; pays all 10 lines non-adjacent. Estimated frequencies, not calibrated.',
    vol: 'Medium (declared)',
  },
  '21-cash-eruption': {
    syms: [L('Red 7', [10, 50, 250]), L('Blue 7', [10, 30, 200]), L('Bell', [10, 25, 100]), L('Watermelon', [10, 25, 100]), L('Grapes', [5, 20, 75]), L('Plum', [5, 15, 50]), L('Orange', [5, 15, 50]), L('Lemon', [5, 10, 40]), L('Cherry', [5, 10, 40])],
    fs: '3+ Volcanoes = 6 FS with jumbo symbols on reels 2–4. Single complete recorded FS cycle in the model; no bonus buy.',
    specials: 'Calibrated whole-scene sample: 37 base, 3 Cash Eruption, 1 FS, plus Pattern ×1000 from paytable. Own frequencies, 96% model RTP.',
    vol: 'High (reference)',
    summary: '5x3 · 20 lines · 96% model · recorded cycles + Pattern ×1000 · non-original math',
  },
};

const GRADE_EN = { exact: 'exact (client)', web: 'web (public)', approx: 'approximate' };

export function mathMetaEn(g, grade) {
  const ov = OVERRIDES[g.id] || {};
  let summary = ov.summary;
  if (!summary) {
    const way = g.engine === 'lines' ? `${g.lines} lines` : g.engine === 'ways' ? `${g.ways} ways` : g.engine === 'cluster' ? `clusters ${g.clusterMin}+` : 'scatter-pay';
    const basis = g.payBasis === 'line' ? 'payout ×line' : 'payout ×bet';
    const hit = g.hitFreq ? ` · hit ${g.hitFreq}%` : '';
    summary = `${g.grid} · ${way} · ${basis} · RTP ${g.rtpPub}%${hit} · max ×${g.maxWinX} · ${GRADE_EN[grade] || GRADE_EN.approx}`;
  }
  return {
    summary,
    syms: ov.syms || g.syms,
    scatter: ov.scatter || g.scatter || null,
    fs: ov.fs || g.fs,
    specials: ov.specials || g.specials,
    vol: ov.vol || g.vol,
  };
}
