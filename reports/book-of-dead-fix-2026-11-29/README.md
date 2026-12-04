> Historical v1 report. The pooled-symbol generator described below was corrected in [identity-preserving v2](../book-of-dead-symbol-fix/README.md). Its131.287% result is not the current model result.

# Book of Dead: native rules + approximate server math

## Status

Implemented and tested locally; not deployed or manually accepted by the user. Other accepted games' evaluators/data remain unchanged. This is a test-token laboratory model, not provider RNG. No bonus purchase, no payout scaling or RTP targeting. Native Gamble is disabled rather than retaining the old fixed-diamond outcome.

## Verified rules

Extracted from shipped `bookofdead_desktop.bundle.js` (GamePaytableModel and GameReelManager):

| Native ID | Symbol | 2 | 3 | 4 | 5 |
|---|---|---:|---:|---:|---:|
|0–2|10/J/Q|—|5|25|100|
|3–4|K/A|—|5|40|150|
|5–6|Horus/Anubis|5|30|100|750|
|7|Pharaoh|5|40|400|2000|
|8|Rich Wilde|10|100|1000|5000|

Values multiply the line stake. Book9 substitutes on lines; a leading book run pays Rich-equivalent values when better than substituting into the following regular symbol. Scatter3/4/5 pays2/20/200 total stakes. Lines are native zero-based row paths in `lib/book-data21.json`.

Natural3+ books award10 FS; retrigger adds10, same chosen symbol. Expansion counts **reels containing the selected symbol**, including nonadjacent reels; books do not substitute into that count. The paytable multiplier applies on each active line, i.e. total stake × multiplier. Normal line/scatter wins and expansion are additive, subject to the explicit local cycle safety ceiling5000×. Exact provider max-win termination behavior is unverified;250000 coins in the native help alone does not establish a cycle cap.

Capture audit: latest400 contains the300 prefix, counted once; separate107 and original50 added.557 paid +40 FS =597 grids. All597 line evaluations/281 winning lines,9 expansion awards,597 cumulative subtotals match. This is not a full provider-wallet audit. Raw/sanitized user recordings and opaque identifiers are not committed; the extraction/audit runs locally. `tools/book-audit.mjs` prints aggregate counts only.

## Probability assumptions — not provider math

- Paid book-position masks: empirical557-screen structural distribution. Regular symbols: independent per-reel marginals, +1 pseudocount for each of9 symbols. This loses true reel/within-reel correlations.
- Free selected-symbol masks:40 FS observations pooled across the4 observed selected symbols; remaining regular symbols use the base marginal with the selected removed. Book masks use the paid distribution as an explicit, unverified prior for FS retriggers. Books overwrite selected positions when masks overlap.
- Bonus symbol uniformly0–8. Four observed selections do not justify symbol-selection weights; the informal80% assertion is not encoded.
- Display-animation reel strips extracted from the client are retained as provenance only, **not used as mathematical reel strips**: they do not reproduce most captured3-high windows.
- Unobserved paid book masks have zero weight: no4/5-book screen was observed, so the current sampler cannot produce them. Their payouts are implemented/tested by synthetic evaluator cases, not recovered probabilities. This sparse approximation is intentionally not full provider-tail coverage.
- No target setting, payout coefficient, forced purchase, probability inferred from nearby bonuses, or claim of exact96.21% RTP.

### Million-cycle result

`node tools/book-simulate.mjs 1000000 20261129`:

- Return **131.287%**, base59.40805% + free71.87895%.
- Monte Carlo standard error2.06195 percentage points; rough normal95% interval127.2456–135.3284%. This interval describes simulation noise **within this assumed model**, not uncertainty about the provider.
-7033 bonus cycles;75250 FS;442 cycles with retrigger; maximum observed2327.5×, no cap hits.

**This is an overpaying experimental approximation. Do not label it96.21%, balanced, recovered, production-ready gambling math, or user-accepted.** Uniform symbol selection and pooled low/high symbol masks are major sources of uncertainty/bias. The model was not adjusted after the measured return to chase a target.

## Native integration and wallet

`lib/book21.js` evaluates and runs full cycles. `book-wallet21.js` stores a stable requestId, native stake and result in SQLite. Stake debit, full-cycle credit and spin row are committed atomically. Progress/collect never trust client payouts and never credit again; duplicates and cross-user IDs are tested. Book dispatch precedes generic legacy bonus handling. Unsupported purchase, ante, forced FS and forged win fields are rejected. No automatic refill on low balance.

`offline/book-protocol.js` encodes the actual server grid and wins. Native index18 is **number of feature blocks**, not a free-spin flag; adjacent symbols are interleaved upper/lower per reel. Protocol3's first argument is `canGamble`, not a final-subtotal flag. Gamble is disabled in configuration, and unsupported risk commands are rejected.

On reload a previously credited cycle is acknowledged/closed, and its final wallet balance is kept. **Visual continuation/replay of unfinished FS is not implemented.** The old standalone `START_*` file servers no longer support spinning; launch through the repository's Node catalog with a test-token session. A visible error panel stops on failed sync rather than inventing a fallback scene.

## Checks

- `npm test`:205/205 (including9 Book tests) on the final full rerun.
- `tools/test-book-http.mjs`: real isolated HTTP/SQLite,4 native stake combinations including0.01 and100, natural bonus,12 rejected inputs, retry/collect idempotency, resume record, monotonic progress, forged settle and insufficient balance.
- `tools/test-book-browser.mjs`: native Chromium at1200×800 + real isolated HTTP/SQLite; natural trigger→10FS→selected-symbol expansion→collect→next paid base spin; zero JS/console errors; reload preserves tokens/nonce with no double credit. Test advances the isolated account nonce to exercise a natural trigger, not a frequency measurement. `browser.json` and screenshots contain only synthetic test-account state.
- Other evaluator/data hashes: `protected-before.json`; historical validation hash test normalizes only the authorized Book import/dispatch/protocol field and Book metadata block, retaining checks for everything else.

Browser test deps remain outside Git. Reproduction: copy server/lib into a temporary tree, link game/site assets, start with `HOST=0.0.0.0 PORT=<port> NO_OPEN=1 node server.js`, then set `SITE=http://127.0.0.1:<port> TEST_DB=/tmp/<tree>/data/casino.db BROWSER_MODULES=<external deps>` for the tools. Never point these tools at the working or production wallet.

Directory naming follows the existing2026-11-29 report series.
