# Book of Dead cleaner v2 — endpoint discovery and safe diagnostics

## User report and established cause of empty output

User's sanitized output had71 total HAR entries and **endpointEntries:0**, with all later counters zero. It contains no source URL, body or transport information. The v1 cleaner filtered by the exact final path segment`/flyp` before reading any body. Thus its zeros did **not** establish missing response content or a bad recording. The reported live page is https://slotslaunch.com/play-n-go/book-of-dead (user-supplied; not fetched/verified in this task).

The precise live request path/protocol cannot be identified from that empty sanitized JSON. We have not received or requested the raw HAR, and do not claim that the live demo is now proven compatible.

## Changes

- Numeric Play’n GO protocol can now be detected at a renamed HTTP(S) endpoint by a valid packet envelope and an allowlisted numeric game command, rather than `/flyp` alone. The first two request lines (packet ID and session) are still entirely removed. No domains or paths exported.
- Single fixed JSON wrappers`d`/`data` and reordered URL-encoded form`d` are supported. Ambiguous wrappers/duplicate`d` are rejected. Unknown JSON is **not** exported as game data.
- A new version field marks v2. Static diagnostic counters include HTTP/POST entries, body availability, shape categories (empty/packet-like/JSON-like/form-like/markup-like/other), decoding failures, optional HAR WebSocket message count, and request/response protocol matches. No arbitrary field names, values, endpoint labels, URLs, session IDs or raw messages in diagnostics.
- When there are no grids, the confirmed download is explicitly **`book-of-dead-diagnostic.json`**, rather than being blocked or presented as usable game statistics. When grids exist it remains`book-of-dead-sanitized.json`. Both are local downloads; confirmation/reset/error safety unchanged.
- Separate versioned ZIP **`downloads/book-of-dead-har-cleaner-v2.zip`** to avoid confusing it with the already-downloaded v1 archive. Old ZIP remains historical; use v2. README and page updated.

## Verification

- `npm test`: **191/191 passed**, including13 cleaner tests (4 new discovery/diagnostic regressions). Old endpoint-only assertions were updated deliberately: a valid packet at another path should now be accepted; unrelated JSON still must not be exported.
- Existing24 native sample grids including10FS in one response retained without rejected/unknown game records; long export/order/duplicates/base64/privacy regressions pass.
- New cases: a signed packet at `/casino/PlayServer` with zero `/flyp` matches;71 unmatched JSON entries produce value-free diagnostics; fixed JSON/form wrappers; WebSocket counters omit all messages/paths.
- Real Chromium file:// UI harness passed: known renamed endpoint yields game export;71 unmatched entries can download diagnostic JSON after confirmation; no secret field names/values/URLs copied; missing bodies are explicitly diagnostic; full export203 packets/2001 grids/1912381 characters beyond240k preview; reset/parser error/390px checks. **0 HTTP requests,0 JS errors**. Report:`browser.json`.
- This does not reproduce the user's original HAR or prove compatibility with the current live site; it fixes the demonstrated discovery limitation and provides a safe next diagnostic step.

## Next step

Ask user to process the **same existing short HAR in v2**, without recording another series. If grids remain zero, request only the downloaded diagnostic JSON. Do not request raw HAR, HAR request headers or session-bearing URL/body screenshots. Do not proceed to1000 spins until short-test protocol/grids are confirmed.

No game implementation/math/RNG/server/wallet/database changes. Existing accepted games and prior cleaners unchanged. Changes delivered as follow-up to still-open PR22; no merge/deploy performed.
