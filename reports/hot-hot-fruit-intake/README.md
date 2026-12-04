# Hot Hot Fruit / Habanero — local HAR cleaner intake

Scope: **capture tooling only**, at user request to move on from Walking testing and investigate broken Hot Hot Fruit next. No game bridge/math/wallet edits; Walking remains under user test, not accepted/ready. PR25 was already merged; this is a separate follow-up from the same session branch.

## Protocol evidence

Inspected existing native resources, not a new live provider capture:

- `games/02-hot-hot-fruit/offline/mock-data.json`: one init, seven loss replies, one winning reply; request/response Habanero HTTP envelopes normally `/pf`, `game.action` and JSON-string request / object response `portmessage`.
- `gc/.../libs/Slots-Common...min.js`: base request `coinValue`, `betLevel`, `numLines`, `gameMode:'base'`; free request `gameMode:'free'`; init betting ladders, FS/retrigger/remaining counters, reels/virtualreels, line/scatter payouts and winning windows.
- `gc/.../SGHotHotFruit-UNIVERSAL/js/script0...min.js`: `reels[*][*].meta.is2`, `HotHotFruit_symbolLockMatrix`, init `HotHotFruit_betStates`, restore `resumegames`, free-game parsing and locked-symbol transforms.

The local game bridge still scales fixture outcomes and has known incomplete mechanics; **this cleaner does not fix that bridge or claim to**. Original provider short sanitized test is needed first. Do not collect a large unusable series solely because a cleaner exists.

## Implementation / privacy

`tools/hot-hot-fruit-har-sanitizer/{core.js,index.html,README.md,package-cleaner.py,test-browser.mjs}`; `downloads/hot-hot-fruit-har-cleaner.zip` contains standalone HTML + README.txt only. ZIP deterministic/integrity checked; no captures.

Recognition is by reviewed Habanero envelope structure, not URL/path/domain. Supports JSON PM and outer JSON-string wrappers, known form keys data/request/message, HAR postData.params, base64 UTF8 response content. Binary image/audio/video/font MIME bodies are skipped, so normal with-content asset downloads do not trigger game-body size errors. JSON bodies over4 MiB are skipped with an explicit oversizedBodies warning/counter, not silently counted as complete.

Strict recursive allowlist retains stake/mode, numeric betting ladders/init, grids/virtual reels/meta.is2, lock matrices, paylines/windows/payouts, FS/retrigger counters, completion and reviewed restore content. Header/player, balances, source URLs/headers/cookies/IP/time/filename and original game/session/brand/grid/pssid/gssid/friendly identities never export. Unknown keys and arbitrary strings are absent even from diagnostics. HTTP pairs get local sequence/replyTo; ordering is HAR-entry request-response, no deduplication or claimed reconstruction of concurrent timestamp order. Invalid numeric-vector positions become null rather than collapsing indices.

Nonempty dynamic HotHotFruit_betStates get a separate warning; unreviewed keys are not copied. Unknown commands/values/fields, missing/orphan/unreadable/no-grid game responses and missing init are visible. Zero grids gives diagnostic-only download/advice to stop large capture. Missing init alone never proves late recording; reprocess saved original first. Cleaned JSON is not accepted as source HAR.

No external assets/libraries, network clients, eval, browser storage/cookies. CSP connect-src none. Generation guard/reset prevent stale file result reappearing; parse errors do not echo fragments. Consent gates download, preview240000 characters versus full file. Limits128 MiB input,4 MiB/body,200000 HAR entries,1.5m nodes,32 levels,20000 array length. Automated privacy is not an absolute guarantee; user reviews export and keeps raw HAR locally.

## Verification

- `npm test`: **249/249 pass**, including **14 new Hot cleaner tests**.
- All8 existing native game examples retain complete portmessage grids, virtual reels/meta/payouts, excluding only gssid. Init ladders/public numeric settings and restore matrix survive without IDs.
- Synthetic trigger → free → retrigger → final sequence preserves HOT HOT/lock/counters, paid/free classification and all replies. These synthetic cases are **not evidence of a newly recorded real bonus**.
- Privacy/adversarial values/keys/prototype keys, duplicate preservation/local pairing, renamed endpoints, forms/base64, errors/unknown actions, large binary assets, malformed reel shapes, body/depth limits and1000 pairs/full exports tested.
- Chromium **file://**:0 network requests /0 JS errors;150 paid requests+150 grid/lock-matrix replies+init (302 messages), complete712705-character download; privacy/consent/reset/zero-grid diagnostic/old sanitized source rejection/invalid JSON/oversize file/reset-during-read and390px layout checked. See `browser.json`, screenshots.
- ZIP rebuilt byte-identically; exact reviewed core embedded in HTML, exactly two reviewed files, no user data or captures.

Commands:

```sh
python3 tools/hot-hot-fruit-har-sanitizer/package-cleaner.py
node --test test/hot-har-sanitizer.test.mjs
npm test
BROWSER_MODULES=/tmp/splash-browser/node_modules LD_LIBRARY_PATH=/tmp/splash-libs/lib node tools/hot-hot-fruit-har-sanitizer/test-browser.mjs
```

## User handoff

Live Preview serves only the cleaner directory. Alternatively download ZIP → extract → double-click index.html in Chrome/Edge, no server/install needed. HAR selected on page stays in browser; no POST/upload API exists.

**First2–3 original-demo spins**, init included if available; DevTools Network before load, Preserve log, HAR with content. Send only **hot-hot-fruit-sanitized.json**, or **hot-hot-fruit-diagnostic.json** if no grids. Keep originals; a clean browser still creates new session credentials. After confirming this short test, approximately1000 paid spins, fixed coinValue/betLevel/15 lines, all losses and natural HOT HOT/free games/locks/retriggers, complete final bonus and next paid spin, batches≤100 when practical. No forced purchases/bonuses or extra recordings requested before checking existing short export.1000 spins are mechanics observations, not theoretical RTP measurement.

Live provider compatibility and all unknown mechanics remain **unverified until user's short sanitized capture**. Hot Hot Fruit has not been implemented/fixed/accepted by this change.
