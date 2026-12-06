# Fortune Tiger — offline HAR cleaner v1

Scope: cleaner/intake only. No game math, bridge, wallet or provider asset changes.
User's original HAR was not requested or obtained; public/local game126 fixtures
were used to review the binary format and synthetic tests. This is a pilot-ready
cleaner, not a claim that the user's as-yet-unseen HAR is already supported.

## Deliverables

- `tools/fortune-tiger-har-sanitizer/index.html`: single self-contained page,
  opens locally by double click, no installation/server/internet needed.
- `downloads/fortune-tiger-har-cleaner-v1.zip`: deterministic two-file ZIP
  (`index.html`, `README.txt`), no HARs, captures, credentials or dependencies.
- `core.js`: readable source, embedded exactly by `package-cleaner.py`.
- Live preview serves only this cleaner directory; chosen files stay in browser
  memory, never uploaded. CSP connect/frame/form/resources default deny. No fetch,
  XHR, analytics, external scripts, storage or unsafe HTML interpolation.

## Supported intake / privacy boundary

Only known `/fortune-tiger/vN/Spin` and `GameInfo/Get` routes, host-independent;
other games, sessions/wallets and large static assets are ignored before decoding.
JSON `dt.si` / GameInfo `dt.ls.si`, numerical request forms/params, HAR base64 JSON,
and the reviewed game126 shuffled protobuf are handled. The embedded binary key is
used; no session key/token is required or exported. Binary tags not reviewed from
fixtures are dropped and counted, not copied speculatively. No opaque raw byte
fallback. Not a general decryptor or automatic support for every PG protocol.

Preserves allowed numerical stakes/states/reels3x3/aw/tw, original reels, win-line
positions/prizes and reviewed GameInfo coin/level/line/payout numeric parameters.
Protobuf values retain reviewed tag numbers rather than invented semantic names.
JSON round IDs and binary fields1/2 use local references with no original ID.
Headers, URLs, tokens, balances, account/session data, hash/report strings and
unreviewed values never reach export. Unknown original field names are not echoed
in diagnostics. Fixed-schema numeric fields can still contain unexpected data;
automatic sanitization is not an absolute privacy guarantee: review the output.

Preserves request/response order, local reply pairing, duplicate outcomes. Spin
calls are not advertised as paid-spin/closed-cycle counts. Missing content,
unsupported bodies/fields, orphans, absent grids and absent GameInfo warn explicitly.
Zero grids produces a diagnostic file, not a success claim. Preview is capped at
240000 characters, download is complete. UI has128MiB file limit,4MiB body limit,
8KiB binary packet limit and structure budgets. No attempt to repair missing bytes.

## Verification

- `node --test test/tiger-har-sanitizer.test.mjs`: **11/11 PASS**.
- All preexisting binary examples (GameInfo +8 losses +2 wins) correctly decoded
  after transport shuffling, alongside synthetic requests. Keys0/1/30/113/255,
  JSON/form/base64, nested init, numeric line maps/positions, pseudonymized links,
  privacy sentinels, missing/malformed/unknown data, other-game filtering tested.
-1000 pairs retained in full export; no loss deduplication/preview truncation.
- Offline Chromium actual UI/download **PASS** (`browser.json`): after loading local
  file, network disabled;1000 grids/2000 messages downloaded, privacy sentinels gone;
  confirmation required, clear resets, zero-grid diagnostic filename/download,
  broken file doesn't expose error text. No page errors or network after load.
- `npm test`: **383/383 PASS**,49.83s. No existing game behavior modified.
- ZIP validates and contains exactly two files with fixed timestamp; only embedded
  HTML/docs, no captures. Browser screenshot: `page.png`.

## Next step for user

Try2–3spins with DevTools Network open before original demo load, Preserve log,
HAR with content (browser sanitized HAR is fine; secrets export not needed).
Upload only sanitized JSON, or diagnostic JSON when no grids. Do not repeat a
large series on an unverified format; use existing HAR first. Originals stay local,
no renaming/archiving workaround for raw HAR attachments. No need to finish1000
manual spins during power outages. Overlapping intermediate exports aren't
independent samples and must not be automatically combined.
