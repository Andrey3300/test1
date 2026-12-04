# Walking Dead2: first server-authoritative mechanics test

> Historical v1 mechanics report. Its uniform56.50% distribution was superseded after explicit user request for at least94%. Current fixed cycle weights target95%, without changing recorded payouts/grids. See `../walking-dead-2-frequency-fix/README.md`. Recovery/protocol tests below remain historical evidence, not new provider odds.

## Scope and limitation (not a completed math reconstruction)

User asked to proceed with game fixes for testing after cleaner v2. This removes the previous bridge's closest-win scene matching and arbitrary payout fitting to the generic engine result. A separate server model uniformly resamples **complete observed cycles**, not independent grids or bonus steps. It is explicitly **empirical replay**, not a native paytable evaluator, fresh provider reel generator, recovered odds, production math or game acceptance.

Only the strictly cleaned game content/amounts are imported, not the original HAR, startup, transport envelopes, filenames, credentials or correlations. The import is explicit (`tools/import-walking-observed.mjs PATH_TO_LOCAL_SANITIZED_V2_JSON`). `lib/walking-observed21.json` contains183 cycles/197 replies. Existing original native assets and five legacy fixtures remain unchanged. Legacy Walking Wilds/Sticky/Super Stacked fixtures are **not mixed into** the observed distribution; only the two newly recorded complete bonus types occur naturally in this test model.

**Known expectation, not sampling noise:** source stake366.00, wins206.80; the uniformly sampled pool has56.5027322404% return at any supported stake. This is not the provider's reference95.78–95.84% range in bundled config. No payout or frequency fitting was used. The in-game banner and README explicitly say mechanics test / RTP not reconstructed. Original client help/jackpot panels describe the provider game, not a recovered local distribution.

## Confirmed real v2 capture recovery

Read-only comparison with the prior cleaned v1 upload: the same400 entries/200 requests/200 responses. All11 previously empty gameData replies now have game content; exactly197 game responses. Other changes:32 previously removed intermediate round names are now retained. No financial/previously retained game content changed. All197 cumulative `totalWinAmount` values match the initiating paid response plus subsequent step `winAmount` sums.183 paid commands at2.00 default mode,14 continuations; no unmatched/unanswered game commands.

Recovered sequences34,126,138,212,232,234,254,294,306,332,350. Multiplier trigger paid58,10 continuations,22.80 total, including both recovered steps. Coin trigger paid183,4 continuations,45.20 total, closed; no subsequent paid response in this source capture. Unknown211 keys/rejected425 values were already excluded; their original contents cannot be audited from cleaned JSON. Zero empty responses does not prove every unknown mechanic was retained. No raw capture is committed.

## Implementation

- `lib/walking21.js`: complete cycle selection with seeded server RNG; only monetary units scale with native stake. All recorded amounts are multiples40 at source stake200c, so minimum supported5c stake keeps integer-cent payouts. Symbols, updates, ordering, counters and multipliers never scale. Normalized rounds preserve native playStack; nativeReplies are authoritative for the original renderer.
- `lib/walking-wallet21.js`: new isolated table for native cycle state; paid request debit plus complete cycle credit in one SQLite transaction, stable requestId deduplication, one pending visual cycle/user, owned and ordered step acknowledgements, duplicate-safe finish. Client win cannot determine credits.
- Bridge: no random scene selection, nearest-win matching, k multiplier, settlement or automatic top-up. Server replies feed native renderer; only local protocol constants (window/start/cost identifiers, personalBalance0) are rehydrated, not unknown outcomes.
- Entire cycle is credited at paid spin, not per displayed frame; early balance can include the remaining bonus. Reload idempotently releases the visual lock and skips the already-paid animation; visual continuation across reload is not implemented. On failure a visible panel stops the test rather than fabricating an outcome.
- Unsupported purchase/ante/AllFeaturesUnlocked and forced-result controls remain disabled. Launch via authenticated catalog only; old standalone scripts are historical and now deliberately fail without catalog authorization. No changes to other games' payout models or native bridges.
- Metadata:25 native lines, remove invented symbol payout table; provider config max/reference marked separately from replay model. On-page visible mechanics-test banner.

## Verification

- `npm test`: **234/234 pass**,7 new Walking model/wallet tests, existing cleaner20 tests retained. All183 cycles tested on all26 native stakes, preserving symbols/payout amounts/cumulative totals. Deterministic dispatch and analytical pool expectation tested; privacy key scan on imported data.
- Memory SQLite: stable retries never draw or charge twice; blocked new paid spin during pending bonus; ordered steps and duplicated steps; ownership separation, forged win rejection, finish/reload idempotency, no implicit refill at zero tokens.
- `tools/test-walking-http.mjs` against isolated `/tmp/walking-http` server/database: stakes0.05/2/500, natural model bonus at each,12 invalid stake/mode/outcome requests rejected, exact seeded results, retry/resume/pending locks/steps/forged settle/finish/zero balance. See `http.json`.
- `tools/test-walking-browser.mjs`: actual catalog redirect/bootstrap, original native Chromium renderer and real isolated HTTP/SQLite. Prescanned nonces select actual model Multiplier/Coin cycles for coverage only (not an odds sample, no production forced scenario API). Both native bonuses complete, next paid spin works, reload does not alter balance/nonce; **0 JS errors, no settle/topup calls**. See `HighMultiplier-browser.json`, `CoinsWave0-browser.json`, screenshots. Native Turbo control used; no production animation or asset changes.
- Browser-harness corrections: initial intro button coordinate missed; software-rendered full-size animations exceeded test budgets. A test-only accelerated-clock experiment produced a native error and was removed. Successful tests use640×400 and the native Turbo switch, without clock manipulation. Coin final animation needs time after its last wire response before another paid spin; harness waits for the actual next spin. No failed run is counted as a pass.

Commands (optional browser deps outside Git):

```sh
npm test
SITE=http://127.0.0.1:18894 TEST_DB=/tmp/walking-http/data/casino.db node tools/test-walking-http.mjs
SITE=http://127.0.0.1:18894 TEST_DB=/tmp/walking-http/data/casino.db BROWSER_MODULES=/tmp/splash-browser/node_modules LD_LIBRARY_PATH=/tmp/splash-libs/lib SCENARIO=HighMultiplier node tools/test-walking-browser.mjs
# Repeat with SCENARIO=CoinsWave0.
```

## Manual test

Update/restart full project; launch Walking from the catalog, not standalone launcher. Verify base loss/win, Split Reel transforms, stakes, both naturally occurring bonus types, return to base, wallet single debit/credit, reload semantics, insufficient token failure. Repeated outcomes are expected in this replay model. Other3 bonus types/complete RNG/math remain out of scope; **do not move game to accepted/ready or claim provider RTP**.
