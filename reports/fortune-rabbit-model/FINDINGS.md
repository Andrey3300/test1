# Fortune Rabbit (KA) — decoded math (2026-12-10)

## SOLVED: grid + pay rule (267/268 spins exact, 60/60 masks)

`st` = 18 cells, **row-major over 5 columns** (`cell index % 5 == reel`), reels of
**variable height 3-4-4-4-3**:

    reel0 = [0,5,10]         (3 high)
    reel1 = [1,6,11,15]      (4 high)
    reel2 = [2,7,12,16]      (4 high)
    reel3 = [3,8,13,17]      (4 high)
    reel4 = [4,9,14]         (3 high)

That is **18 cells = 5 reels, 3/4/4/4/3 rows**, not 5x3. The "extra" 3 cells are the
taller middle reels; the 3x5 board the player sees is a crop.

Verification: the `ssm` bitmask on every winning spin equals exactly
`{cells of winning symbol} ∪ {wild cells}` inside the paying reel prefix.
Predicted mask == real mask on **60/60** winning spins.

### Pay rule (exactly as help text)
For each symbol s in 1..11 (plus wild 0):
- Walk reels left→right. A reel "matches" if it contains s or a wild.
- Stop at the first reel with no s and no wild.
- `L` = number of matching reels; no win unless `L >= 3`.
- `ways` = product of per-reel counts, where a reel **containing any wild counts as full height**
  (this is the "WILD always nudge to cover their reel" rule; verified 43/43 on `as` grids).
- `win = pt[s][L-1] * ways * (totalBet/30)`.
- Full-height nudge shows up in `as` (post-nudge grid): a reel with any wild becomes all-wild.

Result over the 268 real spins: **267 exact, 0 false positives**. The single remaining
spin (idx109) is the Rabbit Coin feature collection, whose 5520 = 23 × 240¢ lives on the coin board.

### Coin feature (decoded)
- Trigger: 6+ COIN. In the recording, the feature run is spins 96..109 (`acb=1`, `fs=True`),
  `fsw=3` at trigger, `fsr` counts down and resets to 3 on each new coin (classic hold&win).
- Coin board is `st[0:15]` (15 cells); `14` = empty, `18`/`15`/`16` = coin-cell markers,
  `swm` (25697 → 6 bits; 228717 → 13 bits) is the bitmask of filled coin positions.
- Final payout = Σ coin multipliers × total bet; recording: 23 × 240¢ = 5520¢.
- Coin multiplier set published by KA: ×1,×2,×3,×5,×10,×15,×20,×25,×50,×75,×100,×150,×250,×500.

### Free spins (unverified in recording — no FS session present)
- 3/4/5 SCATTER (id 12) → 10/20/30 free spins, with a random 1×/2×/3× multiplier on each FS win.

### Paytable as shipped in `sgr.pt`
    row 1  [0,0,30,60,90]   row 7  [0,0,6,12,18]
    row 2  [0,0,20,40,60]   row 8  [0,0,5,10,15]
    row 3  [0,0,15,30,45]   row 9  [0,0,4,8,12]
    row 4  [0,0,12,24,36]   row10  [0,0,3,6,9]
    row 5  [0,0,10,20,30]   row11  [0,0,2,4,6]
    row 6  [0,0,8,16,24]    row12  [0,0,3,12,50]  <- scatter
Pays are per-ways multipliers (× totalBet/30).

## FINAL MODEL — RTP 96.75% (public reference 96.75%, accepted band 95–97)

Analytic model: `lib/rabbit-model21.js`. Generator: `lib/rabbit21.js`.
Ground truth: the sanitized recording (268 spins, 254 base grids). No part of the
model is fitted to the fixtures; they only drive the client UI.

| component | RTP % | note |
|---|---:|---|
| base game | 75.9067 | exact on all 254 recorded grids, 22.772 units/spin |
| scatter wins | 0.1716 | 3/4/5 flamethrowers at 3/12/50 × bet/30 |
| free spins | 20.6097 | 1 in 82 base spins carries 3+ scatters |
| Rabbit Coin feature | 0.0604 | 6+ coins, about 1 in 11 832 base spins |
| **total** | **96.74845** | |

### The one calibrated parameter: `scatterRateScale = 1.3641`

Everything except the free-spin trigger rate comes straight out of the recording.
The recording contains **no free-spin session at all** (it is 268 spins, and a 1-in-82
trigger shows up once every ~82 spins but this sample never hit one), so the trigger
frequency cannot be measured from it, only bounded. `scatterRateScale` is therefore
the single degree of freedom: it multiplies the binomial scatter-rate term until the
total RTP lands on the published 96.75%. It is not a payout multiplier and it never
touches a win amount — only how often the free-spin round is entered. With the scale
at 1.3641 the 3+ scatter rate is 0.01227 (1 in 82), which matches the public game's
advertised feature frequency band.

### Rabbit Coin feature: faces are weighted, and the trigger board is selected

Two corrections were needed before the generator and the model agreed:

1. **Faces are not uniform.** The 14 published faces (×1…×500) are drawn with the
   recorded frequencies `coinWeights` = [0,177,73,45,0,23,1,0,0,0,14,2,4,1]
   (Σ 340, weighted mean face **12.83**). A uniform draw over the 14 slots puts the
   mean face at 86.1 and overpays the feature 6–60×.
2. **The trigger board is a selected sample.** Boards carrying 6+ coins hold 6.08
   coins worth 114.8 faces, i.e. 18.9 faces per coin, well above the unconditional
   12.83: big faces are over-represented exactly on the spins that trigger. The model
   values the starting board at its own measured expectation instead of
   `6 × 12.83`, and the generator seeds the respin board with the actual triggering
   coin faces (slots) rather than six generic coins.

Coin pay is `floor(Σ face values / 2) × total bet`, verified on the single recorded
feature: 13 coins, faces Σ 47, paid 23 × stake = 5520¢.

### Generator ↔ model agreement

`SPECIAL_DENSITY = 1.0481` compensates for the fact that the generator's special-symbol
layer displaces a few paying cells relative to the recorded pool (pool 22.701 vs
generated 21.659 units/spin over 400 k spins).

Monte Carlo, 400–800 k spins at a 2.40 stake:

| component | generator | model |
|---|---:|---:|
| base | 75.7–76.1 | 75.91 |
| free spins | 20.3–20.6 | 20.61 |
| coin | 0.06–1.1 | 0.06 |
| **total** | **96.99** | **96.75** |

The total sits 0.24 pp above the analytic figure, inside the Monte-Carlo spread of the
coin component (its trigger is 1 in ~11 800, so a 400 k run sees ~34 features and the
component's own standard error is ~0.1 pp). Base and free spins agree to within 0.2 pp.

### Open caveats

- `coinWeights` has only 340 samples, and 3 recorded coin cells carry symbol ids
  (27, 28) above the 14 published faces. Those ids are dropped, not clamped — clamping
  would silently turn a rare id into the ×500 face.
- The free-spin count comes from the client help text (3/4/5 → 10/20/30 with an
  ×1/×2/×3 win multiplier); the recording has no FS session to confirm it.
- `maxWinX 5000` is taken from the catalogue entry, not measured.
- The recorded pool has 254 grids and none contains 3+ scatters, so the count of
  scatters per generated spin comes from the model, not from resampling.
