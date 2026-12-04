# Walking Dead2 — user-requested frequency calibration to95%

## Why a follow-up

After PR24, user rejected56.5% as too low and explicitly requested at least94%, referencing the native provider range95.78–95.84%. This follow-up sets the **local approximate model expectation to95%**, with a margin above94. It does not claim recovered Playtech probabilities or provider RTP. PR24's uniform replay and56.5027% are historical, not the current distribution. No changes to accepted games.

## Exactly what changed

Same183 full cycles/197 native replies, identical grids, transforms, pay amounts, symbol multipliers and bonus sequences. Only the frequency of selecting an entire cycle changed. Neither client payouts nor a post-spin settlement multiplier are used to hit a target. Request retries/pending cycles retain their saved results from whichever model version originally generated them; the wallet and server routes were not changed.

The source has51 positive cycles and132 zero-win cycles, all at200c stake; total recorded win20680c. All positive cycles share weight2508, all zero cycles share weight1099. Conditional frequencies **within** the positive and zero groups remain uniform. This deliberately changes positive-cycle frequency from27.86885% to46.85687%; the two observed bonus cycles together change from1.09290% to1.83752%. Those new frequencies are calibrated choices, **not measured/recovered provider rates or volatility**.

Integer-weight total:

```
51 ×2508 +132 ×1099 =272976
E[return] = (20680 ×2508) / (200 ×272976) =0.95
```

This is an exact rational expectation of the calibrated replay model. Source cash values are multiples40c at200c stake, so all26 supported native stakes retain exact integer-cent payouts and the same95% expectation; unit tests prove that for every stake. Finite runs can fall below94%; there is no per-session guarantee or loss-recovery/compensator mechanism.

- `lib/walking-frequencies21.json`: fixed explicit weights, model version, source SHA-256 and target documentation. Not a client or per-player setting.
- `tools/build-walking-frequencies.mjs`: reproducible offline derivation of the common positive/zero weights. Not run by wallet requests. Does not touch source data or payouts.
- `lib/walking21.js`: validates weights/source binding, uses integer cumulative weights and a binary-search ticket selector; results identify `walking-calibrated-cycles-v2` / `calibrated-empirical-replay` / configured95%.
- Source capture-derived `lib/walking-observed21.json` is **byte-identical**. In-game banner and catalog summary identify calibrated95%, not original Playtech math. Original native assets are unchanged.

## Return verification

`tools/sim-walking-return.mjs`, fixed public audit seeds1/2/3, bet2, same nested HMAC and nonce path as native wallet, current exported weighted selector. Cached payouts are calculated by actual `walkingCycle`; first1000 selections/run also invoke actual `walkingSpin` (3000 checked draws). This avoids millions of irrelevant renderer objects/database writes, **not** a different outcome generator. No bankroll limit/refill in this return-only calculation. A paid cycle includes its entire bonus payout; bonus continuations carry no new stake.

| Fixed audit seed |3m paid cycles |5m paid cycles |
|---|---:|---:|
|1 |94.785680% |94.767664% |
|2 |95.030567% |94.894916% |
|3 |95.199080% |95.134468% |

Combined **15m paid cycles:94.9323493333%**. The3m checkpoint is a prefix of each5m run, not an additional independent3m sample. These observations exceed94% but are not the proof of an exact lower bound on finite runs; the rational expectation above is95%. See `return-5m.json` for integer stake/win sums and counts.

Reproduce from repository root:

```sh
node tools/build-walking-frequencies.mjs
OUTPUT=/tmp/walking-return.json node tools/sim-walking-return.mjs
npm test
```

## Regression verification

- **235/235 tests pass**,8 Walking game-model/wallet tests plus20 cleaner tests. Added all-stake exact weighted expectation and both boundaries/midpoints of each integer interval. All183 cycles remain reachable and byte-equivalent in replies at source stake. Client targetRtp options cannot change fixed weights. Other games' historical protection hashes pass.
- Isolated real HTTP/SQLite:0.05/2/500 stakes, exact seeded results, retry/pending/ordered step/duplicate acknowledgements/finish/forged settlement/insufficient balance;12 invalid requests rejected. See `http.json`.
- Current weighted model in **native Chromium + actual isolated HTTP/SQLite**: complete Multiplier (10 steps) → next paid spin → reload without duplicate credit,0 JS errors/no settle or topup. See `HighMultiplier-browser.json`/screenshots. Both native bonus types passed the previous mechanics build; this follow-up reran Multiplier natively and exercised both bonus lengths through the updated API, rather than claiming a second new native Coin run.
- A parallel test harness initially hit SQLite busy while the HTTP harness wrote its prescan nonce. Added a10s busy timeout on the browser's test-only DB connection and reran serially successfully. No production wallet/schema changes for this harness issue.
- Weight builder rebuilds byte-identically; source hash prevents silently applying these calibrated weights to a newly imported dataset.

## Still not implemented

Fresh reel/paytable generation and exact original odds/volatility/tails, the other3 naturally occurring bonus types, and visual continuation across reload remain unreconstructed. Full cycle credit-at-spin/reload-skips-animation semantics are unchanged. This is not user acceptance or production-provider math. Launch updated full project via catalog; restart server to load the new fixed frequencies.
