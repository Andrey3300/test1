# Shining Crown / Clover / Clower — local HAR intake v1

**Superseded for current use by v3:** `../shining-crown-intake-v3/README.md`, ZIP `downloads/shining-crown-har-cleaner-v3.zip`. Below is the historical v1 delivery report.

2026-11-29. User asked for the next game's cleaner while testing Hot. **Capture tooling only; Shining Crown game math/bridge/wallet not changed.** Hot and Walking remain under user testing, not accepted automatically. PR26 (Hot) is confirmed merged; this is a new follow-up on the current session branch.

## Identity and privacy

User reports the demo says “Shining Clower.” Existing repository client identifies **Shining Crown /SCJSlot/831**,10 lines; its provenance README distinguishes Crown from an earlier mislabeled Clover link. This does **not** establish that the user's new demo is the same game or an official rename. Cleaner recognizes fixed title labels Crown/Clover/Clower and SCJSlot only, retains no arbitrary title strings, and warns identity is unverified. Ask for a short cleaned test first, not1000 spins or another full recording.

A completely clean browser still creates session credentials. A reportedly one-use demo token does not make raw HAR safe; original stays with user. Tool runs entirely in browser without uploading HAR; no raw HAR, credentials, captured provider endpoints or user-derived fixtures added to Git. Fixed allowlists are not an absolute anonymity guarantee—review output before sharing.

## Protocol evidence and implementation

Read local `games/16-shining-crown/README_RU.md`, provenance, game-init message forwarding, native SCJSlot fixture structures and SingleBaseSlot command handling. Existing original shell/provider network integration is not saved, so **live new-demo compatibility is unverified until user's test**; fixture and synthetic tests are not represented as live capture coverage.

Retains reviewed command/event/gameCommand, numeric stake/denomination/line fields,25-symbol reels with surrounding symbols (or5 numeric columns), expand/specialExpand, lines/scatters/cells/winAmount, gamble/color/card/counts, jackpot state, FS counters, settings/mainFakeReels/paytableCoef/bets/denominations/lines. Fake reels are not called recovered RNG strips. Init grids are counted separately; an init-only capture remains diagnostic, not an outcome pool.

HTTP JSON (including string JSON), fixed wrappers, URL-encoded forms/params, UTF8 base64, text `_webSocketMessages` JSON/EventForGame and simple Socket.IO42 wrappers supported structurally at any domain/path. Ordinary HAR may omit WS frames; iframe postMessage is not network traffic. Binary/compressed/unknown formats not decoded and not passed through. Unknown commands/fields/values counted without exporting their names or samples.

Removes headers/cookies/URLs/domains/balance/player/user/session/gameNumber/IDs/dates/currency/language/operator options, arbitrary keys/strings. HTTP pair IDs and WS connection IDs replaced with local counters. Stored order and repeats retained; no deduplication, global HTTP/WS chronology or invented WS pairing.

Limits128MiB input,4MiB per body,200000 HAR entries/per-connection frames, bounded structure32depth/1500000nodes and aggregate decoding. Large image/audio/font assets skipped by MIME without blocking normal with-content exports. Oversize game body warns incompleteness. Invalid vector positions become null, not removed. Safe textContent UI, restrictive offline CSP, no dependencies/network/storage/eval. Consent-gated full Blob download; preview240k only; reset/generation guard clears stale result. Reset is not physical memory erasure.

Files: `tools/shining-crown-har-sanitizer/{core.js,index.html,README.md,package-cleaner.py,test-browser.mjs}` and `downloads/shining-crown-har-cleaner.zip`.

## Verification

- **273/273 automated tests**,14 new sanitizer tests: every existing native win/loss preserves full scenes, safe init/paytable restore settings, numeric scalar lines/stakes, aliases vs unknown identities, hostile keys/strings/prototype pollution/invalid vector positions, synthetic collect/gamble/jackpot/FS/scatter/expansion, JSON/form/base64/wrappers/renamed URL, WS/SocketIO/connection ordering, repeats, missing responses/grid/orphans, unknown commands/encoding/errors, limits/binary asset skip and1000-pair full export.
- Native Chromium standalone **file://**,0 HTTP requests,0 page errors.150 bet requests/150 grids+expansions,1 init/paytable,302 messages;320541-character full download beyond240k preview with filename/credential canaries absent. Gating/reset/malformed input/previous-sanitized input/oversize/raceguard/mobile390px no horizontal overflow. `browser.json`, desktop/mobile screenshots.
- ZIP generated twice byte-identically: SHA256 `a95133b0548d1e5d3c3eba0324aafddf0c0bfe7a17eb2d63909ca5555b2cb560`. Exactly two reviewed files (index.html embeds exact core, README.txt), ZIP integrity and bytes checked by packager. No HAR or test capture inside.
- No runtime game, server, accepted game math or working database changed. `git diff --check` clean.

Commands:

```sh
python3 tools/shining-crown-har-sanitizer/package-cleaner.py
node --test test/crown-har-sanitizer.test.mjs
npm test
BROWSER_MODULES=/tmp/splash-browser/node_modules LD_LIBRARY_PATH=/tmp/splash-libs/lib node tools/shining-crown-har-sanitizer/test-browser.mjs
```

## User handoff

Live Preview serves **only cleaner folder** (port18897), not repo root/uploads. ZIP→extract→double-click index.html is fully offline and needs no server/install. Start with2–3 original-demo spins with Network/Preserve log before load and HAR with content; or process existing HAR without rerecording. Send only sanitized JSON or diagnostic JSON. Keep all originals locally for reprocessing; no need to share demo tokens. If useful, separate screenshot of game title/rules without URL/login. Only after compatibility check, around1000 fixed-stake paid spins, all natural outcomes and completed functions/next paid, batches≤100. That is mechanics evidence, not theoretical RTP measurement.
