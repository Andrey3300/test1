# 15 · Wild Bounty Showdown (`135`) — Native Engine, Wallet, Assets & Verification

## Summary
Implemented a complete server-authoritative engine, empirical 4+1 reel-set math model, isolated SQLite cycle wallet, binary protobuf XHR bridge adapter, and missing Cocos `bonusAssetConfig` bundle packs for **15 · Wild Bounty Showdown** (`135`), eliminating client-side RNG/mock playback and matching PG Soft's official rules and `96.75%` target RTP with zero payout scaling.

## Verified Protocol & Game Rules
Verified directly against the `v1..v4` sanitized HAR traces (`1,597` base cycles / `2,551` native replies / `10` free-spin feature cycles) and the 5 fixtures in `games/15-wild-bounty-showdown/offline/mock-data.json`:
- **Grid (`rl` / `orl`, 24 slots)**: 6 asymmetric columns `[3, 4, 5, 5, 4, 3]` (`3,600` ways), top-to-bottom column-major indexing (`C0: 0..2`, `C1: 3..6`, `C2: 7..11`, `C3: 12..16`, `C4: 17..20`, `C5: 21..23`).
- **Symbols & Paytable (`× coin × level`, `betBase = 20`, 40 stakes `0.60..180.00`)**:
  - `0`: Wild (substitutes for all regular symbols `2..9`, never `1` Scatter).
  - `1`: Scatter (`>= 3` on terminal frame triggers `10 + 2 * (sc - 3)` Free Spins; retriggerable inside Free Spins).
  - `2..9`: Bandit (`5, 10, 20, 50`), Gun (`3, 6, 12, 30`), Hat (`2, 4, 8, 20`), Whiskey (`2, 4, 8, 20`), `A` (`1, 2, 4, 10`), `K` (`1, 2, 4, 10`), `Q` (`1, 2, 3, 5`), `J` (`1, 2, 3, 5`) for 3/4/5/6 reels from reel 1.
- **Gold Frames & Cascade Multipliers**:
  - Only columns `R3` (`7..11`) and `R4` (`12..16`) receive Gold Frames (`gsb`/`gs`), excluding Scatter (`1`). Winning Gold-Framed cells transform into Wild (`wgs`) on the next cascade frame instead of popping; remaining Gold-Framed cells stay framed as gravity refills drop top-down (`rns`/`ngs`, `prbr`).
  - Multiplier starts at `gm = 1` (`st = 1`) in Base Game and `gm = 8` (`st = 21`) on every Free Spin, doubling after each winning cascade (`2, 4, 8, ...` up to `1024`), subject to the `5000x` cycle max-win cap (`imw = true`, resetting next state to `nst = 1, ngm = 1`).
- **Transport & Protobuf Details**:
  - Same-origin XHR transport shuffle uses `sum = 9` (`135`, key byte at `9 % (len - 1)`).
  - Byte-for-byte `hashr` string verified against all 5 `mock-data.json` win/cascade frames (`buildWbsHashr` in `lib/wbs-rules21.js`).
  - `f71` signed `int64` `gwt` (`-1` on zero win, `1..4` win tiers), `f115` `ssaw` cumulative cascade win, `f56` `fstc` map omitted on `st=1`, `f120` `fs` sub-message (`s, ts, as, aw`).

## 4+1 Reel-Set Math Model (`lib/wbs-data21.json`, `lib/wbs-model21.js`)
- Empirically decomposed the `1,597` sanitized HAR initial grids into **4 alternating base column-window modes (`A1: 532`, `B1: 541`, `A2: 250`, `B2: 274`)** plus **1 Free Spins mode (`FS`)**, together with per-column initial (`initFreq`) and cascade-refill (`rnsFreq`) symbol distributions.
- Calibrated natural refill/gold-frame parameters (zero payout multipliers):
  - `pGsBase = 0.234`, `pGsFs = 0.238`, `pNgs = 0.250`, `rnsBlend = 0.056`, `scRnsMult = 2.27`, `maxCascadeSteps = 64`.
- **24,000,000 Base Spins + 3,500,000 Dedicated FS Cycles Verification** (multi-worker Monte Carlo on finalized `lib/wbs-data21.json`):
  - **Base Game RTP**: `78.5776%` (`32.0104%` overall hit rate; `0.6028%` FS trigger rate ≈ `1 in 165.9` spins; `10.4838` avg FS spins played when triggered including retriggers)
  - **Free Spins (`3.5M` FS cycles)**: `mean = 30.0139× bet` (`± 0.0346×`), **Stratified FS RTP** = `18.0910%`
  - **Stratified Total RTP**: **`96.6686% ± 0.1907%`** (Direct 24M total RTP: `96.5079% ± 0.2146%`; official target: `96.75%`)
  - **`5000x` Cap Rate**: `0.542` hits per million base cycles (`0.00134%` in FS).

## Architecture Changes & Cocos Bundle Assets
- Added `lib/wbs-rules21.{json,js}`, `lib/wbs-data21.json`, `lib/wbs-model21.js`, `lib/wbs21.js`, and `lib/wbs-wallet21.js` (`wbs_cycles` + partial unique index `wbs_one_pending`).
- Wired `15-wild-bounty-showdown` (`135`, `3600` ways, `betBase: 20`) into `lib/{engine21,bonus21,games21}.js` and `server.js` (`/api/sync/start` `wbsResume`/`wbsLast`, `/api/sync/wbs/{step,finish}`, idempotent `wbsPaid` in both `/api/sync/spin` and `/api/sim/spin`).
- Rewrote `games/15-wild-bounty-showdown/offline/bridge.js` as a fail-closed server-backed `sum=9` adapter (`wbs.intent.v1`, `resumedIdx` mid-cycle step recovery, ordered `/api/sync/wbs/{step,finish}`, blocking `#wbs-server-error` overlay, zero client RNG/AURUM forcing).
- Restored the missing Free Spins / Total Win Cocos Creator 2.4 `bonusAssetConfig` bundle assets in `games/15-wild-bounty-showdown/135/assets/resources/`:
  - `import/03/03b2ce380.4ebce.json` + `native/4a/4a14ccf0-b7e5-4f92-b190-b3f138c5132b.1c4ee.png` (`remaining_free_spin` atlas)
  - `import/07/07d51372e.c004f.json` + `native/bd/bdc1f755-d270-4e82-9e54-bb9d8b1d90d6.08ec2.png` (`total_win_text` atlas)
  - `import/0f/0f42da0b9.59d32.json` (`RemainingFreeSpinController` prefab + clip), `import/05/05ffa82c9.4eb2b.json` (18 clips + `FreeSpinWonController`), and `import/09/09e827f1e.4a140.json` (`WBSTotalWinController` prefab + `coinParticle` / `blVfxVAddParticle` / `bulletEffectsNode` + clip).
- Added `test/wbs21.test.mjs`, updated `test/native-stakes-regression.test.mjs` (`reports/wild-bounty-model/metadata-before.txt`), added `wbsMock`/`wbsDriver` to `tools/test-bridges-100.mjs`, and added `tools/wbs-{http,browser}.mjs`.

## End-to-End Verification
- **Unit & Integration (`npm test`)**: `test/wbs21.test.mjs` (`8/8`), `test/native-stakes-regression.test.mjs`, and full repository suite passing.
- **HTTP E2E (`tools/wbs-http.mjs` -> `reports/wild-bounty-model/http.json`)**: Verified all `40` `WBS_COINS × 1..10` stakes (`0.60` to `180.00`), `22` invalid/forced/buy/out-of-order rejection cases, `requestId` idempotency, ordered `wbs/step` & `wbs/finish` on a `19`-frame `12`-FS cycle (`382.80` win), `/api/sync/settle` zero-extra-credit behavior, and `/api/sim/spin` parity (`WBS HTTP PASS 40 22 FS frames: 19`).
- **VM Bridge Harness (`tools/test-bridges-100.mjs`)**: Verified `15-wild-bounty-showdown` (`A:{"spins":100,"steps":62}`, `B:{"spins":10}`) alongside `07-fortune-rabbit-ka` and `14-fortune-ox`.
- **Headless Chromium E2E (`tools/wbs-browser.mjs` -> `reports/wild-bounty-model/browser.json`)**: Verified the native Cocos/PG client at `/__game/15-wild-bounty-showdown/135/index.html` with **`0` console/page errors**, **`0` HTTP >= 400 responses**, and **`0` external network requests** across `loss`, `gold-cascade` (`7.20`), `multi-cascade` (`82.80`, `5` frames), `free-spins` (`117.60`, `15` frames / `10` FS played including `WBSTotalWin` `COLLECT` modal), `pending-reload` (aborted mid-cascade `/api/sync/wbs/step`, reloaded cleanly with `sameCycle: true, noNewDebit: true, sameBalance: true`, and completed `33.00`), and `finished-reload` (`noDebit: true, sameBalance: true`).
