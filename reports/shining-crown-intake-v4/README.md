# Shining Crown cleaner v4 — bounded nested JSON / batch intake

2026-11-29. Follow-up to merged PR29. **Not a game math implementation or successful live capture import.** No source HAR is available here. Hot and Walking remain under user testing.

## Actual evidence from diagnostic-3

Reviewed user's `shining-crown-diagnostic-3.json` (14348 bytes), not the original HAR. v3 reports:

-107/107 entries diagnosed,5/5 request-body containers,107 response-content containers;
-96 entries in assets,11 non-asset entries across9 groups; no overflow or inspection budget overflow;
-0 recognized game messages/grids/init,0 WS-handshake/stored-frame evidence;
-route7/firstHARentry75: one POST exchange, request+response JSON bodies each1k…10k characters, arrays of objects containing JSON strings. Diagnostic paths reach `other[].other:json.data:object`, then hit the old depth4 cap;34 shape-limit hits in that group. Other JSON groups also have depth-limit hits;
-no native values or unknown key names survived the prior diagnostic, so it cannot establish which protocol is inside or recover actual outcomes. It does not prove the user failed to record or that all bodies are absent.

The asset-cap bug is fixed; new evidence points to a remaining parser blind spot for JSON-in-JSON/arrays. v4 adds generic **local discovery** but keeps strict output allowlists. It is still possible the actual packets use another protocol; live success is not claimed from synthetic tests or diagnostic aggregates.

## Changes

- Search non-private objects/arrays/JSON strings for already supported native command/envelope structures, rather than only a few wrapper names. Unknown wrapper names and envelope signatures/opaque strings never pass into output. JSON.parse only, no eval/network or unknown base64/decryption.
- Prefer a native envelope over its own child scene, avoiding duplicate payout frames. Preserve parent amounts for supported envelopes. Unsupported outer control envelopes cannot hide a supported nested packet. No reconstruction of missing cash amounts/commands from wire codes.
- Keep all messages in a batch and genuine repeated results, not just the first. Request/body order retained; no global chronology inferred. HTTP batches carry only local `httpBatch/exchange/batchIndex`; individual replyTo/game-round IDs are **not invented**. Single-packet HTTP retains prior replyTo. A batch is not automatically a set of closed paid cycles.
- A strict SCJSlot-like scene without a recognized command can be retained as unclassified data with an explicit warning, not relabeled a paid bet. Incomplete grids and bare5×20 strips do not turn into outcomes. Unknown numeric cmd+reels alone stays diagnostic.
- Discovery bounded at16 levels/300000 visited nodes/256 candidate packets per body; depth truncation warns and hard limits reject instead of silently exporting a partial successful series. Existing4MiB body/128MiB input and privacy limits remain.
- Wire type diagnostics increase from depth4/100000 visits to depth12/200000 visits, still with fixed `other` placeholders, numeric command bounds and private-subtree exclusion. Asset/overflow coverage fixes remain.
- Version `crown-cleaner-4` /`wire-shapes-3` with existing root format `shining-crown-intake/v1`. Visiblev4 heading, separate `downloads/shining-crown-har-cleaner-v4.zip`; previous ZIPs untouched.

No arbitrary strings or private IDs exported; numeric approved game fields still require human review and are not a universal anonymity guarantee. A screenshot/title or text marker alone cannot prove Crown and Clower are the same provider/version. Raw HAR attachment restriction needs no workaround.

## Verification

**290/290 automated tests**,31 sanitizer tests (24 previous+7 new):

-JSON strings inside unnamed array/object envelopes containing2 requests/2 duplicate native replies: all4 messages retained in body order, exact original reels/lines/amounts, no per-round pairing;
-deep single envelope preserves parent total and original HTTP pair without duplicating child scene;
-private player/auth/session subtrees never searched; signatures/opaque wrapper strings never exported;
-incomplete/unknown wire scenes stay diagnostic; unclassified complete scenes get no invented mode; bare strip config rejected;
-new diagnostic depth sees safe command/shape hints beyond the prior4-level cap;
-explicit16-level/256-candidate limits;
-supported nested packet found under an unsupported outer control command.

Native Chromium standalone file://:0 HTTP requests,0 page errors, previous150 fixture grids/expansions+init/paytable and302 messages retained, full327490-character export beyond preview. Added browser batch upload/download verifies exact2 native scenes/2 requests/repeats/no guessed replyTo/no wrapper credential canaries. Unknown-protocol diagnostic fallback,107-entry asset crowding, consent/reset/race/old-cleanedJSON/malformed input/mobile390px checks remain. `browser.json` and screenshots are **synthetic/local-fixture tests, not actual source HAR reprocessing**.

ZIP integrity/determinism/exact embedded core+README checked. `git diff --check` clean. No raw upload/user-derived fixture, game/lib/server or working DB changed.

## User next step

Refresh **Shining Crown HAR cleaner**, verify headingv4, or extract/open the v4 ZIP offline. Choose **the same saved original HAR**, not diagnostic-3JSON, and send new sanitized/diagnosticJSON. Do not record a new series. This may recover supported nested packets or yield deeper safe schema evidence; it is not a guarantee of decoded native outcomes. Do not infer completeness from file length.
