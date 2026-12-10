# Fortune Rabbit (KA Gaming) — native strips, exact evaluator (2026-12-10)

## What ships

| file | role |
|---|---|
| `lib/rabbit-data21.json` | `drs[0..9]` and `pt` lifted verbatim from the game's `startGame` payload (`sgr`), plus the grid geometry |
| `lib/rabbit-rules21.js` | deterministic evaluator (ways, wild nudge, scatter, coin handling) |
| `lib/rabbit21.js` | generator: one independent stop per reel on `drs[0..4]`, free spins on `drs[5..9]` |
| `lib/rabbit-model21.js` | closed-form RTP of those strips (no sampling) |

There is no tuning knob. Nothing scales a win, nothing is replayed from the recording
and no outcome can be forced: the return is a property of the strips and the rules.

## Grid and pay rule (verified on the recording)

`st` is an 18-cell buffer over five columns whose reel heights are **3-4-4-4-3**:

    reel0 = [0,5,10]         (3 high)      reel3 = [3,8,13,17]   (4 high)
    reel1 = [1,6,11,15]      (4 high)      reel4 = [4,9,14]      (3 high)
    reel2 = [2,7,12,16]      (4 high)

For each symbol s in 1..11:

* walk reels left to right; a reel matches if it shows s or a wild; stop at the first
  reel that does not;
* `L` = matching reels, no win unless `L >= 3`;
* `ways` = product of per-reel counts, where a reel holding any wild counts as its full
  height ("WILD always nudge to cover their reel" — the nudge replaces the whole reel
  before the win scan);
* `win = pt[s][L-1] * ways * totalBet / 30`.

Scatter (id 12) is quoted in **whole bets**: `pt[12] = [0,0,3,12,50]` → 3x / 12x / 50x.
All other rows are in thirtieths of the total bet.

**Evaluator: 254/254.** `reports/fortune-rabbit-model/recorded-base-spins.json` holds the
254 recorded base spins; `test/rabbit21.test.mjs` reproduces every `tw` to the cent.
Rabbit Coin blocks a way — treating it as transparent breaks 52 of the 254.

## The strips (`sgr.drs`)

* `drs[0..4]`, lengths 58/64/64/64/58: alphabet 0–12 plus `33` (Rabbit Coin). Each reel
  carries 5 coins inside the strip and a trailing run of `33` (3 on reels 0/4, 4 on
  reels 1–3); as authored that is 8/9/9/9/8 coin cells, 13.96% of all cells. Wilds sit
  on reels 1–3 only (4 each), one scatter per reel.
* `drs[5..9]`, lengths 55/60/60/60/55: the same strips without the trailing `33` run and
  with the five coin cells replaced by ordinary symbols (265 of 290 cells identical, the
  25 that differ are exactly the coin cells) — the free-spin reels carry no coins.
* `drs[10]` (17 cells) is not used by this model.

The strips are used exactly as the payload carries them; the trailing `33` run is part of
the reel. Trimming it is a different model (118% RTP) and was rejected.

## RTP — closed form, then confirmed by simulation

`lib/rabbit-model21.js` enumerates every window of every strip, so the return is exact:

| component | closed form | share of bet |
|---|---:|---:|
| base ways | 87.5849% | |
| scatter pays | 0.5887% | |
| free spins | 4.5279% | 3/4/5 scatters → 10/20/30 spins on `drs[5..9]`, x1/x2/x3 on a winning spin |
| Rabbit Coin | 0 | a coin blocks a way and pays nothing |
| **total** | **92.7015%** | |

Monte Carlo on the shipped generator: **92.93% ± 0.15** over 20,000,000 spins
(per-spin sd 6.9x bet); the test suite runs 2,000,000 spins and requires agreement
within 3.5 standard errors. Free spins trigger once in **558** spins.

The earlier figure of 95.445% was a Monte-Carlo estimate of the same strips with coins
dead, not a second model. A 400,000-spin run of this generator carries a standard error
of ±1.1 points (base ±1.0, free spins ±0.4), which is the size of the gap; the
closed-form number above supersedes it.

## Rabbit Coin: a normal reel symbol in this model

The real game triggers a hold-and-win feature on 6+ coins (client help text: three
respins, new coins stick and reset the counter, board pays the sum of the coin
multipliers x total bet). The recording contains it once: 13 coins, faces
1+3+1+3+5+2+1+1+1+1+1+1+2 = 23, 240c bet → 5520c. `rabbitCoinFaceOf` /
`rabbitCoinBoardWinBets` price exactly that, and a test checks it.

It is **not** run by the generator. On the published strips 6+ coins land about once in
**17** spins (2.515 coins per spin on average), and a board like the recorded one is
worth ~47x the bet, so the feature alone would return about **+276%** (measured:
trigger 1 in 17.15, mean board 47.35x bet, 276.05% over 200,000 spins). No coin board
can pay for that, so coin `33` is a plain blocking symbol here. This was the user's
decision on 2026-12-10; the consequence is that 92.70% is the return of these strips
with the coin feature switched off, not the provider's published RTP.

## Assumptions that the recording cannot confirm

* The free-spin multiplier is uniform over x1 / x2 / x3. The help text says "there is a
  chance to obtain multiplier of 1x, 2x, 3x for any winning in each spin"; the recording
  has no free-spin round. Without the multiplier the total would be 90.44%.
* Free spins do not retrigger. The help text does not say either way; the effect is
  under 0.1 point.
* `maxWinX 5000` is the catalogue figure, not measured. The model applies no win cap;
  the largest win seen in 27M simulated spins was 1357x.

## Client sync (`games/07-fortune-rabbit-ka/rabbit-bridge.js`)

The bridge sends a stable `requestId` with every paid spin (the wallet rejects a spin
without one). When the server commits a round with free spins, the bridge plays the
free-spin scene and walks the server cycle step by step
(`/api/sync/rabbit/step` … `/api/sync/rabbit/finish`); the scene's wins are scaled so
that trigger plus steps equal the committed round to the cent. A cycle left pending
after a reload is closed on the next start, and a 409 on a spin resumes and retries
once. The coin scene is no longer started from a server outcome — the server never
runs that feature — and stays available through the visual-lab hook.

Checked end to end against the real server: 169 paid spins through the client's XHR,
trigger, 10 steps, cycle closed, next spin accepted, client and server balances equal.
`tools/test-bridges-100.mjs` now loads `rabbit-mock-data.js` before the Rabbit bridge,
as `game.html` does; that game's row went from "fixtures are missing" to OK in both
the mock and the real phase.

## Rejected, so they are not retried

* Reconstructing strips from the recording: five plausible readings gave 28.9 / 13.6 /
  37.6 / 56.0 / 104.1%, and only 3 of the 254 recorded grids are a window of the
  reconstructed strips.
* Trimming the trailing `33` padding: 118.2%.
* Laying coins over empty cells with a separate draw: 0.85 density gave 96.5% in a
  standalone sweep, 4.4% per cell (the recording's own rate) gave 113.9% with a trigger
  once in 8571 spins. Neither is "the strips".
* The previous calibrated 120-cell strips (96.13%, grade `approx`): replaced by the
  game's own reels.
