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

## HONEST GENERATOR — real reels, every combination reachable

The first version bootstrapped the 254 recorded spins and scaled the result by a
measured density factor. That was wrong twice over: it replayed a fixed pool ("the same
outcomes on a loop") and it adjusted payouts after the fact. Both are gone. What ships
now is a plain physical-reel slot.

### Why the recording cannot set the RTP by itself

The 254 recorded base spins pay 22.772 units/spin, i.e. a 75.9% base game. But that is
one sample: its 95% bootstrap interval for the mean is **43%–114% RTP**. The sample is
also structurally special — the 44 spins containing a wild carry **74% of all the EV**
(mean 97.8 units against 7.0 for the other 210). So the recording pins the *evaluator*
down exactly (all 254 payouts reproduce to the cent, 65/65 winning masks) but cannot
calibrate a return. Recombining its windows independently gives 37.6%, concatenating
them into strips gives 56%, and independent cells from its marginals give 104% — the
same data supports all four, which is precisely why a pool replay was not a model.

### What the generator does

* Five cyclic strips of 120 cells, one per reel, heights 3-4-4-4-3.
* A spin is **one independent stop per reel**; the window shows `strip[(offset+row) % 120]`.
  Cells on a reel are correlated, exactly as on a physical strip.
* Strip composition is the recording's own cell census (paying symbols, wilds,
  scatters, coins), with two design knobs: `alpha = 3.0` sharpens the paying-symbol mix
  and each reel carries a fixed scatter count `[2,4,4,4,1]`.
* **Nothing scales a win.** `rabbitWays` reads the post-nudge grid and pays the
  paytable; the RTP is a consequence of the strips, not a correction applied to it.
* No forced outcomes, no seeded pools, no result shaping. `rabbitStake` rejects any
  client attempt to force a grid, a stop, a feature, a purchase or an ante.

### Analytic model prices the same reels

`lib/rabbit-model21.js` derives the count distribution of every symbol from the strips
themselves — the exact number of windows containing k copies — then runs the ways walk.
Generator and model are two views of one object, so they must agree:

| component | analytic | Monte Carlo (400k, 2.40 stake) |
|---|---:|---:|
| base game | 76.05% | 75.14% |
| scatter pays | 0.16% | — |
| free spins | 19.93% | 20.57% |
| Rabbit Coin | 0.002% | 0.000% (rare) |
| **total** | **96.13%** | **95.72%** |

Free-spin trigger: **1 in 83** (analytic), 1 in 84 measured. The accepted band is
95–97% and both figures sit inside it.

### Rabbit Coin feature

Trigger 6+ coins anywhere; the triggering coins stay on a 15-cell board and three
respins run, resetting whenever a coin lands. Pay is `floor(Σ face values / 2) × bet`,
verified on the single recorded feature (13 coins, faces Σ 47 → 23 × stake = 5520¢).
Faces are drawn with the recorded frequencies (`coinWeights`, mean 12.83), not
uniformly — a uniform draw would put the mean at 86.1 and overpay the feature 6–60×.
On the shipped strips the feature is very rare (about 1 in 200 000 base spins), so it
contributes ~0.002% of RTP; it is implemented, priced and reachable, just rare.

### Caveats, stated plainly

- Strip composition is a **design choice** informed by the recording, not a recovered
  asset. KA's real strips are not in the bundle; the recording shows 3-4-cell windows
  and cannot reveal a 120-cell order. Any choice that prices the game fairly is a valid
  local reimplementation, and this one is documented rather than hidden.
- `alpha` and the scatter counts are tuned once, at build time, to land the return near
  96.75%. They are not applied to results at run time.
- The free-spin award (3/4/5 → 10/20/30 with a random ×1/×2/×3 per win) comes from the
  client help text; the recording has no free-spin session to confirm it.
- The coin feature's rarity on these strips (1 in ~200 000) is far below a typical
  published rate. It is honest but under-exercised; a future revision should raise the
  coin count per reel if the feature is meant to be a headline.
- `maxWinX 5000` is copied from the catalogue entry, not measured.
