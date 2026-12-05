# Shining Crown cleaner v3 — keep late request diagnostics after static assets

**Next follow-up: v4** `../shining-crown-intake-v4/README.md`, ZIP `downloads/shining-crown-har-cleaner-v4.zip`. v3 coverage was confirmed by the next user diagnostic, but it still yielded no native outcomes; bounded JSON-in-JSON batch discovery follows in v4.

2026-11-29. Follow-up to merged PR28. **Capture-tooling fix only**, no game/client math/wallet/server/database changes. Hot and Walking still under user testing. User's “now complete” refers to the larger JSON; it is still a diagnostic, not a recovered outcome pool.

## Actual supplied evidence

Reviewed `/tmp/arena-coding-uploads/shining-crown-diagnostic-2.json` only (45960 bytes), not its source HAR. v2 reports107 HAR entries,0 recognized messages/grids/init/storedWS,5 request-body containers,107 response-content containers,8 queries, no WS-handshake evidence.64 detailed route groups describe65 entries;42 entries exceeded that group's cap.58 of the65 detailed entries are marked response:assetSkipped. Only one detailed route (31/firstHARentry32) has POST request+response JSON bodies, each under100characters; only root object types/unknown/private-key counters survived. These facts do not identify those requests as authentication/gameplay.

This exposes **our diagnostic cap flaw**: scripts/images/fonts/CSS consumed route slots before late traffic. The4 other request-body containers have no detailed format description in this JSON. This is not a user recording mistake and does not establish their raw content or protocol. No outcome grids can be recovered from these aggregates alone. No new spins or raw HAR requested; same original must be reprocessed locally, not the diagnosticJSON.

## v3 changes

- Static GET/HEAD resources share an `assets` bucket and no longer consume64 detailed route slots. Assets are heuristically identified by MIME/resource type, not arbitrary URL/path output.
- POST bodies, WS/handshakes, xhr/fetch/document, command-query requests and ambiguous octet-stream remain diagnostic candidates. Do not silently skip a JSON response just because its MIME says script/binary on such a candidate.
- Even beyond64 candidate routes, inspect bounded body formats/shapes and aggregate into `overflow`; no early return skipping their bodies. `groupsTruncatedEntries` now denotes entries lacking separate detailed route groups, not skipped inspection.
- Explicit `entriesDiagnosed`, `requestBodiesDiagnosed`, `responseContentsDiagnosed` coverage counters alongside original container totals. Body-size/shape limits remain explicit; diagnosed does not mean decoded or complete gameplay.
- Unknown non-private JSON field names collapse to the fixed `other` placeholder and their bounded types/nested JSON shape can be inspected. Unknown names/string values never copied. Sensitive-key subtrees (player/user/session/auth/token/IDs/etc.) are excluded entirely. No speculative expansion of the actual outcome parser.
- Visiblev3 UI and separate `shining-crown-har-cleaner-v3.zip`. Priorv1/v2 ZIPs unchanged. Refresh the existing cleaner Live Preview or openv3 offline. No workaround for blocked.har attachments; send only cleaned/diagnosticJSON.

Schema: `crown-cleaner-3`, `wire-shapes-2`, compatible root format `shining-crown-intake/v1`. Shapes are coarse hints, not provider math/identity claims or universal anonymization. Review JSON before sharing. Source URL keys stay only in local memory; only local group counters leave the inspector.

## Verification

**283/283 automated tests**,24 sanitizer tests (4 new regressions):

1. Synthetic107-entry source with102 static assets then5 POST bodies: all107 entries and5 bodies diagnosed, assets separate,5 detailed routes, zero invented grids, no credential/unknown-name canaries. This models the cap failure pattern; it is **not** a reconstruction/reprocessing of the user's unavailable HAR.
2.70 non-static POST routes:64 detailed and6 overflow; all70 bodies inspected, late command-code/body-kind evidence retained without URLs.
3. Unknown JSON object/string wrapper names replaced with other, known fields beneath visible by type only, private subtrees excluded, no strings/identity-like numbers leaked.
4. Fetch octet-stream, POST script-MIME and GET command-query retain candidate priority.

All20 previous tests pass, including exact local native examples, privacy, transport/wrapper limits and diagnostics. Native Chromium file:// harness:0 HTTP requests,0 page errors,302 messages/150 known outcome grids+expansions/init/paytable unchanged, full327525-character download beyond preview. New browser107-entry crowding case verifies visible107/107 and5/5 counters, no fake grids and no canary leaks. Consent/reset/race/invalid-oldJSON/mobile390px checks retained. See browser.json and screenshots.

ZIP: deterministic rebuild, exactly reviewed HTML with embedded exact core + README, integrity/byte checks. No original HAR, uploaded diagnostic or user-derived fixtures committed. `git diff --check` clean.

## User next action

Refresh **Shining Crown HAR cleaner** (headingv3) or extract/open the v3 ZIP, select the **same saved original HAR**, download and send the new `shining-crown-diagnostic.json` (or sanitizedJSON if recognized). No new recording/series required. Compatibility with the live demo remains unverified until that reprocessing; do not call current diagnostic a full gameplay capture.
