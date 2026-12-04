# The Walking Dead2: private capture preparation only

No math, wallet, game bridge or accepted game is changed. PR23 was merged before this new task. This deliverable is a standalone local HAR cleaner plus an optional local in-page WebSocket observer; no user/provider credentials or recordings are included.

## Deliverables

-`tools/walking-dead-2-har-sanitizer/index.html`: standalone offline UI, embedded exact core and downloadable recorder; also served as the session Live Preview.
-`core.js`: strict allowlisted Playtech/Ryota messages; Socket.IO1.x `3:::` packets, U+FFFD polling batches, JSON/form wrappers, HTTP/bare typed replies and HAR `_webSocketMessages`/`webSocketMessages` when present.
-`recorder.js`: generated, readable alternative for HAR exporters which omit WS frames. User starts it in the game iframe before test spins. It attaches to an existing socket at its next native send, sanitizes each message in memory, forwards the original send once and restores it on stop. It does not authenticate, reload, choose stakes, spin, force purchases or issue its own network requests. Download/stop produces only the sanitized format.
-`downloads/walking-dead-2-har-cleaner.zip`: deterministic archive containing only index.html, recorder.js, README.txt. Download via GitHub's Download raw file.

## Recording protocol for the user

**First2–3 test spins, never a large series before verification.** Ordinary Chrome/Edge HAR frequently lacks WS messages even with content; handshake101 alone cannot recover grids. If no grid replies, the UI warns and offers diagnostic-only export rather than pretending the HAR is useful. Zero startup/grids does not prove late recording.

Use the original provider demo, not the repository's fixed visual examples. For HAR: DevTools/Preserve log before loading, HAR with content. For the fallback recorder: select the actual game iframe, inspect/run the supplied script using a DevTools Snippet without disabling paste protections, then test `__walkingRecorder.status()`; require positive spinRequests/repliesWithGrids and no unansweredGameRequests/limit failure. Export a short sample with download(). Only after that check proceed to≈1000 ordinary spins in batches≤100 at a constant stake, preserving all natural bonus steps/duplicates/losses. Finish the last feature and next base spin. Visible purchases, if any, go into a separate labeled recording; no artificial purchase added. This is observation/rule material, not an RTP estimate.

The live observer cannot recover startup messages before installation and does not survive reload/navigation. Cached native send references, a different iframe/worker, binary frames or another transport can evade it; zero counters mean stop/check, not continue blindly. Exported checkpoints overlap; do not add them as independent recordings. Full HAR+recorder streams are not automatically merged/deduplicated across files.

## Privacy and limitations

Whitelisted recursive typed values only: symbol updates/transforms/actions, payout context, stake/wins, play stacks/counters, known modes and safe startup/config. Removes auth/session/window/correlation/user identifiers, balances, URL/header/cookie/IP/time/source filenames and arbitrary unknown fields/strings; unknown *names* are not exported either, only counters. UUID game-mode/cost references become local ref-N tokens, correlation becomes local sequence/replyTo. Internal matching maps hold raw correlation/UUID strings only in volatile memory, never in the JSON. No general-purpose string copying. Static enums reject unknown mechanics pending review. Privacy is not an absolute guarantee: user must inspect output.

Order/duplicates preserved. Internal timestamps merge events when all are present; otherwise retain HAR entry/frame order, with no guarantee of cross-transport chronology. Request40021 may include a special paid mode, so spinRequests is not claimed to be exact ordinary-paid count. Missing/unmatched responses are surfaced. Output preview capped240k; file download is complete and requires confirmation. Reset clears UI, not a promise of secure memory erasure.

UI CSP connect-src none, no external assets/network/storage/eval or HTML interpolation from HAR. Recorder observes existing application traffic; it makes no new connection and never logs raw payloads. No raw HAR requested or published. The game label does not prove game identity: Playtech types are shared, record one game per session.

## Checks completed

-**220/220 tests**, including13 new Walking cleaner/recorder tests. All68 local native reply fixtures preserve every grid update, transform and payout across all5 recorded bonus scenarios; init/config retained with private data removed.
-Synthetic adversarial headers/cookies/IDs/balances/unknown keys/strings, reused correlation IDs and sockets, base64/form/polling/bare HTTP, missing WS data, malformed/oversized input and long full export covered.
-Recorder unit tests: already-open socket, exact this/arguments/return/one native send, second install protection, reconnect, pre-install messages not recovered, safe download, listener removal/restoration.
-Offline Chromium: **0 HTTP/network requests,0 JS errors**;150 grid replies /300 messages, full2,762,150-character download beyond preview limit, consent gate, fixed filename, reset, no-WS diagnostic, no source fragments in JSON parse error,390px layout.
-In a separate blank browser context, the downloaded recorder runs against a synthetic already-open browser EventTarget socket, forwards once, downloads sanitized JSON and stops. **This is not a fresh live-provider capture verification**; the user's short test is still required.
-ZIP rebuilt twice byte-identically; integrity test passes and exactly3 expected files are included.

See `browser.json`, screenshots and the tool README. Reproduction: `npm test`; `python3 tools/walking-dead-2-har-sanitizer/package-cleaner.py`; browser harness with external `BROWSER_MODULES`/Chromium dependencies. No mathematical implementation or new-game acceptance is implied.
