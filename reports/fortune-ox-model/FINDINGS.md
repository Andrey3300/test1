# 14 · Fortune Ox (`98`) — Native Engine & Wallet Model

## Summary
Implemented a full server-authoritative engine, analytical math model, transactional SQLite wallet, catalog/protocol wiring, and fail-closed binary client adapter for **14 · Fortune Ox** (`98`), matching the architecture of `01-fortune-tiger` and `07-fortune-rabbit-ka`.

## Verified Protocol & Game Rules
Verified with **0 mismatches across all 1,708 deduplicated sanitized HAR spins** (`1,677` base spins + `31` respin frames, `16` trigger cycles):
- **Grid (`rl` / `f53`)**: 12-slot serialized column-major array with `99` separators at indices `3` and `11` (`R1=[0..2]`, `R2=[4..7]`, `R3=[8..10]`).
- **Stakes (`OX_COINS`)**: `[0.03, 0.1, 0.3, 0.9] × level 1..10 × 10` (`40` stakes from `0.30` to `90.00`); no purchase bonus, ante, or client forcing.
- **Paytable (`× coin × level`)**: `0` (WILD) = `200`, `2` (Ingots) = `100`, `3` (Coin Box) = `50`, `4` (Coin Sack) = `20`, `5` (Red Envelopes) = `10`, `6` (Mandarins) = `5`, `7` (Firecracker) = `3` across the 10 fixed paylines (`lw` `f102` unmultiplied, `aw/tw/ctw` `f6/f17/f54` multiplied).
- **×10 Multiplier (`im` `f107`)**: Awarded iff all 10 active cells match modulo `0` (WILD), reaching max win **×2000** (`200 × 10 lines × 10`).
- **Feature & Protobuf Tags**: Binary XHR transport shuffle uses `sum = 17` (`98`, key byte at `17 % (len - 1)`), `f71` signed `int64` `gwt` (`-1, 1, 2, 3, 4`), `f21` (`[2,11]`/`[3,11]`/`[1,11]`), `f103` (`rf`), `f104` (`rtf`), `f105` (`fs` — `R1∪R2` on `st=1 && nst=1`; `R1` only whenever `st=4 || nst=4`), `f106` (`rc`), `f109` (`wc` cumulative wilds, reset to `0` on `×10`).

## Analytical Math Model (`lib/ox-model21.js`)
- Base windows (`lib/ox-data21.json`): `103` `R1`, `200` `R2`, `129` `R3` 3/4/3 reel windows derived from the `1,661` sanitized non-trigger HAR frames plus minimal uniform symbol stacks so every symbol (including `0`) can appear cleanly across columns without payout scaling.
- Closed-form expectation over all `2,657,400` base combinations and the respin window transition (`R1=R3` integer weights × `R2` integer weights):
  - **Base RTP**: `71.1605%` (`21.1826%` hit rate)
  - **Feature (`respin`)**: `mean = 38.5846× bet`, `mean steps = 2.8802` (`50.45%` of feature EV from `×10` wins)
  - **Calibrated `OX_TRIGGER_NON_WIN_PROB`**: `0.00841447370361466` (`0.6632%` overall trigger rate ≈ `1 in 150.8` spins)
  - **Exact Expected RTP**: **`96.75%`** (confirmed by `2,000,000`-spin Monte Carlo: `96.8057%`, `95% CI [95.613%, 97.998%]`).

## Architecture Changes
- Added `lib/ox-rules21.{json,js}`, `lib/ox-data21.json`, `lib/ox-model21.js`, `lib/ox21.js`, and `lib/ox-wallet21.js` (`ox_cycles` + `ox_one_pending`).
- Wired `/api/sync/start`, `/api/sync/ox/{step,finish}`, `/api/sync/spin`, and `/api/sim/spin` in `server.js`, plus `lib/{engine21,protocol21,games21,bonus21}.js`.
- Rewrote `games/14-fortune-ox/offline/bridge.js` as a fail-closed server-backed `sum=17` adapter (`ox.intent.v1`, no browser RNG, no `AURUM_MULT`, no `/topup` or `/settle`).
- Updated `test/native-stakes-regression.test.mjs`, added `oxMock`/`oxDriver` to `tools/test-bridges-100.mjs`, and added `test/ox21.test.mjs`.

## End-to-End Verification
- **Unit & Integration (`npm test`)**: Re-verified all Ox model/wallet/stake-rejection tests (`test/ox21.test.mjs`, `test/native-stakes-regression.test.mjs`) and the full repository test suite (`459/459` passing before browser suite, re-run below).
- **HTTP E2E (`tools/ox-http.mjs` -> `reports/fortune-ox-model/http.json`)**: Verified all `40` `OX_COINS × 1..10` stakes (`0.30` to `90.00`), `/api/sync/spin` + `/api/sim/spin` ledger/balance invariants, `requestId` idempotency, multi-step respin progress & completion (`ox/step`, `ox/finish`), `/api/sync/settle` zero-extra-credit behavior, and `20` invalid/forced/out-of-order rejection cases (`OX HTTP PASS 40 20`).
- **VM Bridge Harness (`tools/test-bridges-100.mjs 14-fortune-ox`)**: Verified `100` mock XHR/protobuf spins (`3` respin steps) + `10` persisted `/api/sync/spin` cycles (`10000 -> 9958`).
- **Headless Chromium E2E (`tools/ox-browser.mjs` -> `reports/fortune-ox-model/browser.json`)**: Verified the native Cocos/PG client at `/__game/14-fortune-ox/98/index.html` with `0` console/page errors, `0` HTTP >= 400 responses, and `0` external requests across `loss`, `wild-line` (`1.80`), `full-x10` (`600.00`), `partial-respin` (`3` frames, `150.00`), `full-respin` (`3` frames, `180.00`, `x10`), and `pending-reload` (aborted `/api/sync/ox/step` mid-respin, reloaded cleanly with zero duplicate debit and finished `3.60`), plus post-finish reload consistency.

