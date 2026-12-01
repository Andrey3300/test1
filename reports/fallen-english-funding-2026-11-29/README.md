# Fallen English UI / free virtual-token funding

## Changes

- Fallen now uses its native English base localization (`lang=en`, HTML language `en`) instead of loading Russian label overrides. This covers the client, bonus screens and all seven native rules pages. Native English header text fits to the right of the selected-symbol tile; no scene JSON/atlas resizing or game-math edits were needed.
- Fallen's local request-failure overlay is English too. Russian server diagnostics are replaced with an English account/balance explanation; diagnostic text is never inserted as HTML.
- Catalog account → **Пополнить жетоны**: editable amount, presets +10,000 / +100,000 / +1,000,000, current balance and last 20 top-ups. Click the header token meter or account button to open it. The old reset-to-10,000 remains under a disclosure instead of being the only wallet action.
- Funding is free **virtual test tokens only**. No payments, withdrawals, exchange or cash ledger changes. Amounts add to the existing balance, not replace it. Range 1–100,000,000 with two decimal places; resulting balance capped at 1,000,000,000.
- Authenticated `POST /api/sim/topup` uses `{amount,requestId}`; `GET` returns the user's history/limits. Account eligibility guard and 30 requests/minute rate limit apply. Credit plus audit row is one SQLite transaction. Retrying a matching request ID returns the current balance without crediting again; a conflicting amount returns409. UI retains the request ID for retry while that cabinet remains open.
- Startup automatically creates `sim_token_topups` and its index, without replacing existing account/spin data. Nonce, pending Fallen choice, private cycle seed and result remain unchanged by top-ups. Existing real-money routes remain410.
- An already-open native client may retain its old meter. Finish the current round and reopen the game after funding, as explained in the UI. No automatic reload interrupts a bonus.

## Verification

All server/browser work used a copied server and **isolated `/tmp/fallen-ui-http/data/casino.db`**, never the repository wallet database. No deployed server was changed.

- `npm test`: **178/178 passed** (170 existing + 8 new tests). The existing 34-file math hash protection passed. New tests cover cents/addition, nonce, caps, invalid inputs, conflicting/duplicate IDs, history isolation/bounds, audit-failure rollback, replay after spending, and funding during a pending Fallen symbol choice followed by actual settlement.
- `SITE=http://127.0.0.1:18886 node tools/test-token-funding-http.mjs`: passed. Real HTTP authentication, invalid inputs, six concurrent identical credits (exactly one applied), conflict409, persisted balances/history, cap enforcement, disabled cash410. A funded account completed a real server Sugar super purchase costing25,000; settlement and nonce matched the account.
- `SITE=… BROWSER_MODULES=… LD_LIBRARY_PATH=… node tools/test-fallen-english-funding-browser.mjs`: passed on final source. Real Chromium account UI: preset selection, custom100,000.25, reload persistence,390px funding dialog, lost committed response followed by same-key retry without double credit.
- Real native Fallen client: English runtime, all seven rules pages checked by actual `PageIndexLabel`1/7…7/7 and no Cyrillic labels, English free-spin header at1280×720 and640×422. Real purchased bonus resumed, selected a symbol, played free spins and collected; final native meter matched the persisted HTTP token account. No mocked game outcomes.
- Screenshots: `funding-{desktop,mobile}.png`, `rules-page-{1,4,7}.png`, `free-spin-{desktop,small}.png`; machine-readable results: `http.json`, `browser.json`. Header non-overlap is visually inspected in the screenshots; this is not a pixel-collision assertion for every symbol/viewport.

### Test-harness corrections

The first browser attempt stopped at a document-wide mobile overflow assertion. The funding dialog fit visually; the check was narrowed to the actual dialog bounds/internal overflow, rather than claiming a whole-catalog responsive audit. A second attempt incorrectly expected the literal title `GAME RULES` on every rules page (some native pages have another English heading); the test now asserts it on page1 and verifies every real page index and language. Both corrected full runs passed; the last run includes the final wallet request/refresh locking changes. The subsequent HTML `lang` attribute is semantic only.

## Unchanged limitations / deployment

This is a UI and free-test-wallet patch, **not** a math calibration or additional game acceptance. RNG, paytables, strips, evaluators, purchases, existing bet caps and accepted games were not changed. Fallen's unknown local-model RTP display remains0.00%; no96.5% target was invented. Previous Fallen/Bonanza calibration caveats still apply.

After merging, update the deployed checkout and restart `node server.js` for the new endpoint/schema; reload the catalog for the versioned app/CSS. The work itself does not merge or deploy anything.
