# Shining Crown — v2 safe wire-format diagnostics

**Current follow-up is v3:** `../shining-crown-intake-v3/README.md`, ZIP `downloads/shining-crown-har-cleaner-v3.zip`. The received v2 diagnostic exposed an asset-crowding cap flaw; below is the historical v2 report, not a claim that all routes in that user capture were inspected.

2026-11-29. Follow-up to merged PR27; **not a game repair and not a successful live capture import**. User sent a short diagnostic JSON and reported workspace rejects .har attachments. Do not ask for raw HAR or suggest renaming/zipping it to bypass the restriction. Reprocess the same original HAR locally; no new spins requested. Hot and Walking remain under user testing.

## Actual received evidence

Reviewed only `/tmp/arena-coding-uploads/shining-crown-diagnostic.json` (2258 bytes), not its source HAR. Aggregate findings:

- v1 cleaner,107 HAR entries;
-0 recognized entries/messages/requests/responses/grids/init/settings or stored WebSocket frames;
-4 unavailable bodies,108 ignored/unrecognized bodies;
-0 malformed/oversize bodies or unsupported actions counted;
- empty entries array.

Short output was counters/warnings, **not a truncated valid outcome series**. These counts cannot establish missing response content for all entries, recording too late, wrong domain/game, encrypted traffic or omitted WS frames. The original may use an unsupported format; the original itself is not available here. The four unavailable bodies are not identified as game responses. Do not infer the root cause from them.

v1 discarded safe shape hints for unrecognized bodies, so it could not distinguish the remaining explanations. The fix adds local format diagnostics, not speculative provider protocol parsing or invented grids.

## Change

`crown-cleaner-2` retains the existing output format/outcome allowlist and adds `wireDiagnostics`:

- locally numbered route groups (max64), first HAR entry index/count; raw route keys exist only in local memory and are never returned;
- fixed HTTP method/status/MIME categories, request/content container counts, coarse body/array sizes;
- separate WS-handshake evidence and entries/frames actually stored in HAR, including safe non-text counts; metadata totals are counted even when route-group cap reached;
- fixed body-kind hints: JSON types, forms, HTML/XML, simple Engine.IO/Socket.IO wrappers, pipe/length-prefixed/hex/base64-like/other text, missing/oversize/unsupported encoding/unreadable categories;
- type paths built only from an explicit safe known-key dictionary, e.g.cmd/payload/reels, and bounded nested JSON wrapper inspection;
- only fixed command words and integer command codes0…65535 in known command fields; unknown/private keys and arbitrary values/string samples never exported;
- shape depth4,100000 visits, first3array elements/100object fields,4MiB body/128MiB inspection budget; explicit cap counters and warning. No truncation of supported outcome frames due to a diagnostic-only shape cap.

This is **heuristic structural evidence**, not decoded gameplay, an identity confirmation or absolute privacy guarantee. Known numeric game/command fields are still not universal anonymization; user must review output. No raw URL/path/headers/token/cookies/IDs/unknown names or message samples included. Existing supported scene import/sanitization unchanged. Missing outcomes still produce `shining-crown-diagnostic.json`, not an empty file falsely labeled a good capture.

UI visibly saysv2 and explains why old diagnostic cannot be used as the source: it lacks the original bodies. Choose the same saved original HAR, not the old diagnosticJSON. No new1000-spin capture. Live Preview existing cleaner folder servesv2 after refresh. New separately named ZIP `downloads/shining-crown-har-cleaner-v2.zip`, old v1 ZIP retained unchanged.

## Validation

- **279/279 automated tests**,20 sanitizer tests (14 previous+6 new). New cases: unknown numeric-command/payload schema remains diagnostic; raw route/query/header/key/value canaries never leak; route grouping and numeric identity strings suppressed; WS handshakes vs missing/stored/binary frames distinguished; MIME/form/text/base64/parse-error classes without samples; caps/depth and skipped assets/oversized/missing bodies explicit.
- Native Chromium **file://**,0 HTTP requests,0 page errors. Existing150 native fixture outcomes/expansions+init/paytable still preserve302 messages and full325196-character download beyond preview. Added unknown-protocol diagnostic download verifies safe numeric-code/payload schema/handshake evidence, no canary leakage. Consent gate, reset, malformed/old-cleaned input, oversize/read-race and mobile390px checks pass. See `browser.json` and screenshots.
- ZIP integrity, exactly reviewed index.html+README.txt, exact embedded core, deterministic rebuild checked. No user upload or source HAR included. v1 ZIP unchanged.
- Repository games/lib/server/database unchanged; only sanitizer/test/docs/v2 delivery assets. No live model claims. `git diff --check` clean.

## Handoff

Refresh Live Preview **Shining Crown HAR cleaner**, checkv2 in heading, or extract/open the v2 ZIP offline. Select the **same source HAR saved locally**. Send new sanitized/diagnosticJSON only. Keeping source HAR locally enables another correction without asking the user to spin again. Workspace HAR attachment restriction requires no workaround.
