# Hot Hot Fruit — coherent observed cycles, calibrated 95%

2026-11-29. Implemented for user testing, **not accepted by user yet**. Walking remains under user testing, not silently marked accepted. This follow-up extends the open cleaner PR26 in a separate repair commit; no merge/deploy performed.

## Evidence and limitations

User authorized proceeding with the existing usable export after closing the console. No new capture requested. Imported the first sanitized capture, not the later requests-only diagnostic: **500 complete paid cycles /512 replies, 2 bonuses /12 free replies**, fixed source stake0.5×1×15=7.5. The import drops transport/identity fields and checks paired requests, closed cycles,5×3+5×7 matrices and line/frame/cumulative amounts. Raw HARs, uploads, request envelopes, user IDs/tokens/balances are not included. `hot-observed21.json` SHA256: `44c9741f737baab617e55ed9603e381bb55ffd76e8069ebc30aebee7c34d0af6`.

Observed source return:1772.5/3750=47.2666667%; **not theoretical RTP**. Source contains72 positive and428 zero-win cycles. Unknown fields removed1023 and one oversize body are retained as import limitations; these diagnostics are not a blanket guarantee of source HAR completeness.

**This is calibrated empirical replay, NOT recovered Habanero reels/RNG/probabilities/volatility.** Whole cycles are selected on the server, never an independently generated payout fitted to a client scene. Unseen extremes/retriggers and fresh reel outcomes are not invented. Only two distinct bonus sequences are available; replays and limited variety are expected.

**Maximum supported model cycle:35×** (262.5/7.5). User supplied an external ×5,000,000 claim and RTP variants92.23/93.96/96.74/98.05%; these are not verified specifications. Native JS has `maxWin=25e3` and `maxWinProbability=109529.6667`; units are unresolved and do not corroborate ×5m. We do not implement or claim a ×5m tail. The UI explicitly labels95% calibrated recorded cycles and35× model maximum. Legacy `rtpPub=96.74` is reference metadata, not the configured model RTP; dedicated model/summary fields state95%.

## Mechanics and calibration

- Full native `reels`, `virtualreels`, symbol `meta.is2`, line winning windows and `HotHotFruit_symbolLockMatrix` are sent unchanged in sequence. Monetary fields are scaled **only by the actual stake ratio**, with no RTP/payout factor. Native engine supplies its HOT visual transformations, including1→2,3→8,4→9,5→10,6→11,7→12.
- Both recorded triggers award6FS. Cycle20:0 base+25 free; cycle153:192.5 base+70 free=262.5. No observed retriggers; no synthetic retrigger model.
- Source/native coins .01/.02/.05/.1/.2/.5/1/2/5/10/20; levels1/2/5/7/10;15 lines. All55 combinations0.15…3000 are validated along with coin×level×lines equality. Invalid/forged purchase/ante/free/result/profile controls rejected before debit.
- Positive cycle integer weight6099, zero cycle2519; conditional frequencies within each group unchanged. Exact expectation95% for every native stake. Solve `a*177250 / (750*(72*a+428*b)) = .95`; all500 cycles remain selectable. These are deliberately calibrated frequencies, not estimates of provider probabilities. Runtime settings cannot refit the weights.

## Wallet and browser changes

Dedicated persisted `hot_cycles` with stable paid requestId, ownership, one pending visual bonus and sequential/idempotent progress. Paid start debits once and credits the **whole cycle including bonus** once, matching existing Walking semantics. Free steps/finish/retries do not credit; generic settle cannot overwrite the authoritative win. No implicit top-ups and no paid-stake fallback from free requests.

Transport failure retries the same requestId/step once; persistent failures show an explicit error instead of a fake local scene. Reload closes an already-settled visual cycle without money/nonce changes: **it skips remaining already-credited animation, not mid-animation restoration**. API returns the full cycle upfront; this is an offline test model, not a concealed-outcome/gambling protocol. Direct standalone without authenticated catalog is intentionally unsupported rather than silently falling back.

Native catalog smoke uncovered another startup failure: catalog bootstrap scopes/absolutizes script.src, while Habanero's loader registers successful execution against its relative attribute. The Hot-local bridge preserves the original script attribute key for its genuine `jsComplete` call; actual asset URLs remain scoped. No loader success bypass, bundled renderer edit or shared-game bootstrap change.

## Verification

- **259/259** automated tests,10 new model/wallet/actual-bridge tests; historical protected-file hashes restored only for authorized Hot additions, not broadly disabled.
- All500 cycles×55 stakes: exact frame/line/cumulative monetary consistency, unchanged reels/locks/virtualreels, exact95% expectation; weighted boundaries, deterministic engine integration and no forced results.
- Real bridge in VM: paid response lost after commit retries same id; free response retries same step with no stake; six subsequent native frames match authoritative ones; reload closes pending lock without debit; failed409 generates no result; relative script execution registration preserved.
- Real isolated HTTP/SQLite: stakes0.15/7.5/3000, three bonuses/18 continuations; paid/progress/finish duplicates, pending lock, out-of-order progress, forged settlement,15 invalid bodies and zero balance without refill. See `http.json`. No repository/user DB used.
- Actual native Chromium renderer+real isolated HTTP/SQLite: both bonus sequences,6FS → summary → next paid spin → reload without credit;0 JS/console errors; no settle/topup API. See `bonus35-browser.json` and `bonusSmall-browser.json` and screenshots. Nonce prescan is **test-only coverage selection**, not an odds test or production forced-bonus feature. Summary screenshot `bonus35-return.png` shows262.50, matching persisted payout/balance.

### Frozen return audit

`return-3x5m.json`, three fixed seeds,5,000,000 paid complete cycles per seed, source/weights frozen before run. First1,000 draws/run checked against actual `hotSpin`; rest uses exact cached cycle payouts with the wallet's nested HMAC/nonce path and exported selector. No bankroll limit, SQLite or browser in this return-only audit. Checkpoint3m is a prefix, not extra spins.

| Run | 3m return | 5m return |
|---|---:|---:|
|1|95.373644%|95.180427%|
|2|94.823556%|94.878913%|
|3|94.800867%|94.873140%|

**Combined15m:94.9774933333%**, exact model expectation95%. This validates our calibrated distribution, not the provider math. No parameter adjustment after these results.

## Reproduction

```sh
# Reimport only a reviewed local sanitized capture; never commit the upload.
node tools/import-hot-observed.mjs /path/to/hot-hot-fruit-sanitized.json
node tools/build-hot-frequencies.mjs
npm test
OUTPUT=reports/hot-hot-fruit-fix/return-3x5m.json node tools/sim-hot-return.mjs
# Use a copied server/lib/package + /tmp/data, symlink games/site, isolated port.
SITE=http://127.0.0.1:18896 TEST_DB=/tmp/hot-http/data/casino.db node tools/test-hot-http.mjs
SITE=http://127.0.0.1:18896 TEST_DB=/tmp/hot-http/data/casino.db BROWSER_MODULES=/path/to/modules SCENARIO=bonus35 node tools/test-hot-browser.mjs
# Repeat with SCENARIO=bonusSmall; Chromium runtime libs may require LD_LIBRARY_PATH.
```

Both HTTP/browser tools reject a non-loopback SITE or non-/tmp database. Cleaner and its ZIP remain unchanged by this repair. Other game math and working databases unchanged. Remaining work: user's functional acceptance, broader outcome/bonus variety if later provided, and original rare-tail/unit evidence—not another mandatory capture now.
