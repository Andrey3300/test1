# Lucky Streak 3 — existing math → native client

User authorized using the available mathematics **as is**. No new recordings or
approximate calibrated distribution were needed. This task does not change
`lib/strips21.js` or `lib/sim21.js`; their pre/post SHA256 match base `ba4fe01`
(`math-unchanged.json`). Crown Coins, Cash, and other games' math are unchanged.

## Change

`lib/streak21.js` wraps the preexisting `sim21ServerSpin` with native encoding:
three uniform stops on the same 50/26/32 reels, five winning-line positions/items,
and the existing full-identical-screen extra award. The actual computed grid and
native line items are sent to the original client. The sum of native credits is
checked against the old evaluator before saving/paying.

The old nearest-scene `pickServer` selector, `_k` payout fitting, AURUM factor100,
local random/forced examples, reset/topup fallback and deterministic card results
are removed from the live bridge. Original fixed fixtures remain only as an
unchanged native help/protocol-template source, never as spin outcomes.

- Dedicated transaction/idempotent wallet: identical sync/sim dispatch, stable
  requestId, save/debit/credit once at paid start, ordered progress/collect, owner
  and stake checks; no client win, redraw, double credit or forced outcome endpoint.
- Pending reload restores the saved stake and waits for Spin to replay that saved
  result without another debit. A zero spin finishes immediately. Native green
  collect ends a winning cycle; final display balance equals the wallet.
- Engine/simulator use the same math; no forced-FS fallback for this game. All104
  native betPerLine/denomination pairs from0.05…200 accepted without factor100.
- The fixed-card gamble is **disabled**, not replaced with invented probabilities.
  No FS, purchases, forced examples or implicit topups. Original native animations,
  art/audio retained. English launch with self-only CSP. Catalog names corrected
  to the displayed Grapes/Plum/Lemon/Star symbols (payouts unchanged).

## Mathematical audit — not a calibration

Exact enumeration (`exhaustive.json`):

| Metric | Result |
|---|---:|
| Stop combinations | 41,600 |
| Total wagers, at5credits each | 208,000 |
| Sum of wins, credits | 199,700 |
| **Exact local expected return** | **96.00961538461539%** |
| Winning combinations | 2,811 |
| Identical full screens | 60 |
| Maximum credits (1credit per line) | 750 |
| Maximum as multiplier of total five-line stake | **×150** |

The original native paytable comment **98.01% remains unchanged**, but is NOT the
expectation of the available reels with uniform stops. We explicitly surface the
difference; do not claim the provider's complete RNG/variant was recovered.
The user requested preserving available math, so nothing was fitted to98.01%.
The 750 top-symbol prize is per line stake, not750 total bets. No need to rely on
Monte Carlo when every stop combination can be enumerated exactly.

## Verification

- Full `npm test`: **372/372 PASS** (48.22s); specific `test/streak21.test.mjs`:9/9.
- Every one of41,600 grids: independent line/full-screen enumeration, old evaluator
  and encoded native grid/positions/items/credits agree. Sum199700, second
  moment30473000; all five lines and full screens for symbols4/5/6/7 covered.
- All104 stakes: exact monetary/native credit agreement, unchanged grid and full
  screen multiplier, attainable maximum150x. Engine/light/full same outcome;
  targetRtp options do not alter anything, unsupported modes/forced grids rejected.
- In-memory wallet/real WS bridge in VM: lost paid reply retries with same ID,
  repeated native message cached; reload no redraw/debit; ordered steps/ownership,
  rollback, rejected forged win/invalid stake, insufficient funds fail closed.
- **HTTP104stakes /22rejections PASS** (`http.json`): sync/sim shared wallet,
  concurrent identical paid request, persisted full-screen/resume, repeated step/
  finish, forged generic settle does not credit. Initial test ordering hit the
  existing shared120/min sim-rate limit after the104stakes+invalid cases; the
  harness now tests sim before exhausting that quota, without changing the server
  limit or treating429 as a valid400 rejection.
- **Real native Chromium PASS**, final run160.55s (`browser.json`): ru-RU browser,
  English native client; zero→two-line **0.80**→full-screen **4.00**→top-symbol
  **7.50** with pending reload→collect→zero→finished reload. All bets0.05.
  Final balance **10012.05=10000−5×0.05+0.80+4+7.50**, no pending, no extra debit.
  Delivered native spin grids/items match saved server replies. Screenshots are
  taken after native counting/transfer animations finish; Last Win and Balance
  show the calculated amounts, not an intermediate counter. Errors in JS/HTTP/
  requests/external origins: **0**. `top-symbol-reload.png` shows Last Win$7.50
  (150x) and balance$10,012.10 before the final zero; `full-screen.png` shows$4.

Runtime/database used only `/tmp/streak-runtime`, never working user data. Test
seeds selected by offline search and writing the isolated test account's seed;
no production forced-play API. Raw HAR, session credentials and seed caches not
committed. Native checksum audit has **6 historical mismatches**, all byte-for-byte
unchanged from `ba4fe01`; see `native-checksums.json`. The provider manifest was
not rewritten to manufacture a PASS.

## Reproduce

```
node tools/build-streak-data.mjs
node --test test/streak21.test.mjs
npm test
TEST_DB=/tmp/streak-runtime/data/casino.db node tools/streak-http.mjs
BROWSER_MODULES=/tmp/splash-browser/node_modules LD_LIBRARY_PATH=/tmp/splash-libs/lib \
 TEST_DB=/tmp/streak-runtime/data/casino.db node tools/streak-browser.mjs
```

HTTP/browser commands require a separately copied isolated runtime listening on
18922 (or TEST_SITE) and explicitly require a `/tmp/` database path. No extra
recordings/manual series are requested. Still awaiting user acceptance. Physical
OS/GPU/audio and a long real-user session were not verified.
