# Walking Dead2 cleaner v2 — compressed response fix

Scope: capture tooling only. Game math, bridge, wallet and original user HAR are unchanged. Existing PR24 is updated, not merged.

## Cause and fix

The bundled native client (`games/13-walking-dead-2/26.11.3.1/glu/6.104.1/js/env_web.js`) implements `gpas:packed:zlib` with base64 decoding and zlib inflation. V1's strict allowlist removed packed payloads without decoding their game content. V2 decodes reviewed structural containers asynchronously **before** applying the privacy allowlist, using native `DecompressionStream('deflate')`. It never exports the original compressed payload or private inflated fields.

Limits: 4 MiB cumulative inflated bytes per message, 16 packed wrappers, 32 nesting levels, existing node/input limits. Corrupt/unsupported/oversize compression yields explicit warnings and `packedFailures`; missing game content yields `emptyGameDataReplies`. Sync API intentionally reports packed failures; standalone UI and recorder use async APIs. Recorder serializes its local processing queue without delaying native WebSocket traffic; stop detaches immediately and waits for processing before download. Volatile pending text is bounded at 128 MiB.

## Verification

- `npm test`: **227/227 pass**, including **20 Walking sanitizer tests**.
- All 68 native fixture replies compressed synthetically retain grids/actions/transforms/payouts and ordering after decoding and filtering, across five fixture bonus scenarios.
- Tests cover packed arrays/restore, private inflated fields/subtrees, polling/base64 wrappers, corrupt and oversized zlib, unavailable decoder, sync API diagnostics, constrained round names, async recorder stop/drain and unchanged native sends.
- Chromium opened standalone `file://` HTML: **0 network requests, 0 page errors**; 300 messages / 150 grid replies, 11 synthetic compressed replies recovered, zero empty replies; full 2,762,263-character export. Explicit corrupt-packet warning, old sanitized JSON rejection, consent/reset/privacy and 390px layout tested. Recorder tested in separate browser world with a synthetic socket, not provider-live traffic. See `browser.json` and screenshots.
- Versioned ZIP rebuilt byte-identically with exactly HTML, recorder.js and README; no captures. Original v1 ZIP retained as historical artifact.

## Actual user capture: recovery still unverified

Only the previously supplied **sanitized v1 JSON** was reviewed. Aggregate review confirms 200 requests / 200 responses, 183 spin commands, 14 feature-step commands, 186 visible grids and **11 empty gameData replies**. See `intake-review.json`; no original capture or individual messages are committed here.

Those 11 removed payloads cannot be recovered from the sanitized file. Native compression support establishes a supported fix to test, **not proof that the user's missing responses have already been recovered**. User retains original HARs. Reprocess the same original HAR with v2, then review `packedFailures` and `emptyGameDataReplies` (both should be zero) and the recovered mechanics. Even zero does not prove support for every unknown field/mechanic. No new spins or raw HAR upload needed for this fix; no RTP/implementation acceptance claim.

## Download/use

`downloads/walking-dead-2-har-cleaner-v2.zip` → extract → open `index.html` in current Chrome/Edge → select the **original HAR**, not the old sanitized JSON → review warnings → download `walking-dead-2-sanitized-v2.json`. Share only this cleaned JSON, never the raw HAR or credentials.
