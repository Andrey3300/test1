# Book of Dead — startup warning review / cleaner v3

## User report

User confirms recording started **before game load both times**. Do not attribute missing init to late recording. Uploaded sanitized snapshots have300 and400 paid commands respectively; latest warning says590 matched packets,2 unavailable bodies,144 unsupported records.

### What the sanitized data establishes

Derived counts only are stored in`intake-summary.json`; user source HAR and full uploaded recordings are not copied into this report.

- Smaller snapshot:300 paid commands,330 spin grids,3 bonus packets of10FS,0 missing bodies,107 unknown records (only code5),4 rejected records.
- Larger snapshot:400 paid commands,430 spin grids, the same3 bonus packets of10FS,2 missing bodies,139 unknown records (only code5),5 rejected records.
- **All456 exported rows of the smaller snapshot are an exact prefix of the larger590 rows. Do not add300+400 as independent700 spins.** All400 paid commands in the larger snapshot have exactly one grid.
- All3 bonus packets have10 grids and remainingFS0; each is followed by progress acknowledgements0..10 and another paid spin. One final SPINEND flag is0 rather than1; do not turn this into a claim of failed play or invent missing payout data. Collect records are incompletely represented by v2, so complete wallet/settlement verification is not claimed.
- `144` is139 unknown code5 records +5 rejected structures, **not144 missing spins**. Values removed by old cleaner cannot be reconstructed from sanitized JSON. Code5 semantics and the5 rejected structures are not yet established.
- The two missing bodies cannot be located precisely among all empty exported rows by v2: it used the same`responseUnavailable` flag for no body, private-only body and unsupported records. No paid-spin grid is absent in the larger snapshot, but this does not prove all other responses are complete.

## Actual cleaner defects and v3 changes

1. v2 only accepted request104 with **zero arguments**, so a parameterized init at a renamed endpoint could fail the discovery gate. v3 retains104 but **removes all its parameters**, including any IDs/tickets. This fixes a demonstrated code limitation, not a confirmed reconstruction of the user's missing request.
2. v2 discarded authentication-only exchanges before preserving init/config records in their responses. v3 can recover validated104 plus54/60 (or the pair54+60 without104) in a response at another endpoint with a valid request envelope; login/session/time values are still omitted. No synthetic init command is invented.
3. Added support for zero-argument collect6. Existing native `GambleServerCommandConverter.onCollect()` does not consume arguments, so the prior exact one-argument restriction was too strict. Whether this accounts for any of the user's rejected rows is **not known** yet.
4. Diagnostics now aggregate **numeric command/record code + argument count + numeric-argument count + occurrences**, including request packets skipped by the game export gate. No parameter values, URLs, arbitrary names, identity, ticket or source filename. Shape aggregation is capped at200 distinct shapes.
5. Actual missing bodies have a dedicated row flag and separate spin/bonus/other counters. A present body with no allowed records gets a different flag. Existing compatibility flag remains.
6. Removed misleading advice to re-record before load based only on`initCommands:0`. Startup response records also count. The page now says absence does not prove late recording, asks for local reprocessing instead of replay, and labels supported renamed endpoints as information rather than a warning.
7. Explicit archive **`downloads/book-of-dead-har-cleaner-v3.zip`**. v1/v2 ZIPs remain historical, not regenerated.

## Tests

- `npm test`: **196/196 passed** (18 cleaner tests). New cases: parameterized104 redacts credentials, init returned during auth survives without a fake request, numeric-only omitted-structure diagnostics, missing spin vs keepalive, zero-argument collect6. Existing sample/24grids,10FS in one body, privacy, long export, endpoint discovery and other-game math guards pass.
- Chromium file:// browser harness passed. Includes startup-in-auth fixture at renamed endpoint with no false missing-init warning or credentials in preview; upload/confirmed full download203packets/2001grids/1913110characters, safe diagnostic download, reset, invalid JSON,390px. **0 HTTP requests /0 JS errors**. `browser.json`.
- ZIP packaging CRC/content/determinism checked; standalone HTML and README only. Core source and embedded script match exactly.

Tests demonstrate the fixed parser paths with synthetic/native existing examples. They do **not** prove that init is recovered in this user's actual original HAR; that requires local reprocessing with v3.

## Next step

No new spins needed. Ask user to unpack v3 and process the **same saved original HAR for the larger400-spin snapshot**, not the already sanitized JSON. Send the resulting sanitized JSON (diagnostics included); if no grids, send only the explicitly labelled diagnostic JSON. Never request raw HAR or credential-bearing request/body screenshots. Do not ask for another large series until startup and rejected structures are understood.

This patch does not implement Book of Dead math, adjust RNG/payouts, modify server/wallet/DB, merge or deploy anything. Follow-up on still-open PR22.
