# Book symbol-generation correction

## Decision recorded before simulation

Remove the selected-symbol overlay sampled from pooled FS role masks. Both base and FS will draw the same symbol-ID-preserving estimated screen distribution: existing smoothed regular marginals followed by the existing paid book mask. Bonus selection remains uniform0..8 and independent of screen generation. Selecting a symbol changes only expansion evaluation; it must not transform common low-symbol positions into rare high-symbol positions.

This is the minimal no-special-FS-reels assumption, not evidence that the provider uses identical base/FS reels. Existing paytable,10 lines, payouts, book masks, regular counts, trigger/retrigger rules, cap, wallet and native bridge are not adjusted. No parameter search, RTP target or payout scaling. The previous131.287% run remains historical evidence, not the current result. A new million-cycle run will measure this rule change; it will not determine its parameters.

## Result

| Fixed seed | Cycles | Return |
|---|---:|---:|
|20261129|1,000,000|92.37920%|
|20261130|1,000,000|92.66705%|
|20261131|1,000,000|92.36145%|

All runs are published; none selected to approach a target. Combined3,000,000-cycle return92.46923%, Monte Carlo SE≈0.45938 percentage points, rough95% interval91.56885–93.36961%. This describes simulation noise under the assumptions, **not provider RTP uncertainty**. Seeds are separate PRNG streams, not proof of statistical independence. The first run splits into59.8529% base and32.5263% free-spin contribution. The old run's free contribution was71.87895%.

The excessive131% return is removed without changing the payout table or searching frequency parameters. **This still does not reproduce96.21%.** Same base/FS screen distribution and uniform symbol choice are explicitly unverified; independent regular marginals lose within-reel correlations, and unseen4/5-book masks still have zero generation probability. These limitations remain, rather than inventing odds to reach a desired return. This is an experimental test-token approximation only.

Base generation is unchanged for the same per-spin RNG input. Simulation base-only totals differ from the historical long run because a free spin no longer consumes the extra pooled-mask RNG draw, shifting the subsequent stream; that is not a change to base probabilities. `lib/book-data21.json`, paytable/line evaluator, native bridge, wallet and SQLite schema are byte-unchanged in this correction. Historical pooled FS masks remain in the data file for provenance but have no active generation path.

## Verification

-207/207 tests pass, including11 Book tests. New paired-RNG regression checks200 seeds ×9 selected symbols: base and FS grids, normal line wins and scatters must be identical, while only expansion evaluation depends on the choice. Direct comparison against the previous implementation:1800/1800 paired grids differed before,0/1800 after. A second test checks100 base screens against the former sampler and locks the complete frequency/paytable data hash.
-Capture audit unchanged:597 grids,281 line wins,9 expansion awards,597 subtotals, zero mismatches. This validates payouts, not the newly assumed probabilities. No user recordings/opaque IDs committed.
-Real isolated HTTP/SQLite:4 native stake configurations,12 invalid inputs, repeat-request/collect safety, resume, monotonic progress, forged settle and insufficient balance.
-Native Chromium + real isolated HTTP: natural trigger→10 FS→expanding selected symbol→collect→next base spin, then reload without extra credit/nonce; zero errors. Test advances only its isolated nonce to find a natural trigger, not a probability sample. `browser-expansion.png` is a synthetic test-account screenshot.
-Existing stored cycles are not regenerated: idempotent requests/resume still read their persisted results. Only new cycles use the v2 generator.

Reproduction: `npm test`; `node tools/book-simulate.mjs 1000000 <seed>`. Browser/HTTP harness uses the same isolated setup as the previous report, with `REPORT_DIR=reports/book-of-dead-symbol-fix` for the browser. No deployment, merge or user visual acceptance is claimed here. PR22 is already merged; this is a separate minimal follow-up.
