# Shining Crown / Amusnet — recorded-scene model96.37%

## Scope / source

User authorized implementation with declared reference RTP96.37%. This is an
explicit empirical-scene frequency model, **not restored original Amusnet RNG,
reels, volatility or rare-event probabilities**. UI and catalog disclose this.
Existing archived visual client is third-party SCJSlot/831; provenance is unchanged.
Black Lagoon Clover is not this game and is not used.

Imported only reviewed gameplay fields from the latest sanitized cumulative capture:
809 bet/reply pairs,673 zero outcomes,136 positive outcomes,73 expansion scenes,
6 scatter scenes. Earlier59 spins are an exact prefix, NOT appended again. Earlier
90-spin separate capture was not added (no unsupported overlap assumptions).
55 commandless startup states omitted. Original HAR and uploaded envelopes not
committed. Dataset is204KiB of allowlisted scenes only; source has no auth, user,
transport, balance, connection IDs or timing fields. Import/build are deterministic.

All809 cycles were audited within their own WS stream.135 positive outcomes close
through collect; one38x positive outcome is already idle and closes without collect.
809 source scenes' line and scatter amounts match both their totals and the bundled
native paytable. This is not proof of recovered outcome probabilities.

## Model / calibration

Uniform positive-scene weight6485701 and zero-scene weight5849368; total4818680000.
Conditional frequencies within each group retained. Exact integer identity for
reference stake30 native units and total source winnings21480:

`6485701 * 21480 * 10000 = 9637 * 30 * (136*6485701 + 673*5849368)`.

Expectation is96.37% at every supported native stake; hit probability18.3049162011%.
No payout-to-RTP multiplier, unrelated payout/scene fitting or invented strips.
Native amounts scale only in proportion to chosen stake.42 denomination/level
combinations: denominations1/10/20/50/100/500/1000 native cents × levels1/2/3/5/10/20,
10 fixed lines, full stakes0.10…2000. Level3 includes observed0.30 and is exposed in
native UI. The selected scene includes symbols, line amounts/cells, scatter amounts
and expansions. Normalized visible windows use native SpinAnalyzer getCard mapping
`reels[col*5+row+1]`, not a guessed transpose.

**Max model38x**, not the full provider tail. No FS, jackpot or gamble probabilities
invented. Jackpot/risk UI disabled; wins settle directly using the observed idle-win
path (scene.gambles=0). No client-side deterministic card game. Gamble messages fail
closed. Backend still cannot recover real theoretical RTP from809 scenes.

Compatibility fix found by real native browser test: local archived renderer reads
`scatters[].scatterName`, absent from current sanitized source. The adapter derives
that numeric symbol from the scatter's recorded cells and retained reel window,
verifies every scatter cell agrees, and fills only that label. No symbol placement,
cells or monetary outcome changed. Initial browser test caught the missing label;
final rerun has no JS errors on all tested scenarios.

## Wallet / bridge

Separate crown_cycles table and native stake validation. Server picks scene and
atomically debits stake/credits final win once with stable requestId. Retries reuse
committed result; changed stake rejects. Collect is idempotent, rejects supplied win
and checks ownership. No implicit top-up, random client fallback, per-line payout
fitting or generic Crown outcome path. A failed API call blocks visible play rather
than inventing a result. Repeated in-flight paid requests share id; unrelated queued
clicks are ignored while busy.

All win credited at paid calculation. Client may continue its normal money animation
and send collect; no second credit. Reload restores wallet balance and startup
visual, not interrupted spin animation. Launch via authenticated main catalog; old
standalone visual-lab launch without token no longer fabricates demo outcomes.
Existing static startup fixture/paytable is still used; actual live settings/init
was not recovered. Existing local client files/assets and provenance are unchanged.

## Verification

-315/315 full tests, including10 Crown tests and Hot currency guard regression.
-42 native stakes ×809 source scenes preserve symbols/amount totals and exact96.37%
 expectation; selector boundaries, engine routing, flags, rollback, insufficient
 funds, no auto-refill, forged-win/ownership, stable lost-response retries.
-Actual isolated HTTP:42 stakes, idempotent retries/collect,12 invalid/foreign cases.
-3×5m draws, same nested HMAC/nonce and selector as wallet, cached exact payouts;
 first1000 draws/run cross-checked against actual crownSpin. Aggregate15m96.3602%.
 See return-3x5m.json. This is model validation, not evidence of provider math.
-Native Chromium real clock/rendering (no RAF/clock bypass): loss → expansion →
 scatter → two expansions → max38x. Screenshots, exact server/native wire balances,
 following spins and reload (no extra debit/credit),0page errors/failed/external
 requests. Test seeds chosen only in copied /tmp SQLite, no forced-result API.
-Native denomination UI:0.01→full stake0.30 and10.00→full stake300 verified via real
 menu/keyboard and server ledger, not injected native stake events.
-Other protected math hashes are unchanged after excluding only explicitly
 authorized Crown metadata/engine/serializer additions.

Working data/casino.db untouched: integration server uses copied code and /tmp DB.
No new recording needed. Crown awaits user testing, not marked accepted. Hot/Walking
also remain in user testing. Hot currency is a separate one-line bridge guard.
