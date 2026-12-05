# Crown v4.1 — diagnostic status correction, NOT recovery of2120 spins

## Received capture evidence (aggregates only)

Earlier90-spin capture:658 entries,274 stored WS frames;90 actual bet replies,
17 collect replies. See ../shining-crown-ultra-play-intake/README.md.

New diagnostic1:474 entries,0 WS handshakes/frames,129 JSON HTTP responses on
one local route. All474 entries inspected, no inspection truncation. Nested arrays
contain numeric winamount and unknown strings; no recovered symbol scenes.

Latest sanitized (1) JSON is NOT identical to the earlier files:604 entries,
3 WS handshakes,318 stored frames. Wire diagnostics:8 JSON-object frames,
310 otherText frames. Only3 commandless scenes retained: identical25-symbol
current-state grids, stake30,10lines,denomination1,idle,win0. No bet requests or
recognized bet/collect results. Other text frames' contents are NOT retained in
this JSON: do not assert all310 are ping/pong or that none can contain other data.
User observed ping/pong and initialization in Messages, but transport contents
were not independently inspected here.

Same local HTTP route now has236 JSON replies with nested winamount fields.
They may be history/statistics data, but schema/meaning/completeness are unknown.
Unknown strings cannot be reconstructed from type hints. No claim2120 spins lost,
recovered or equivalent to90-spin transport. Original HAR remains with the user.
Do not ask for raw HAR, bypass attachment restrictions, enable secrets export,
or repeat spins. Browser-sanitized HAR is distinct from this cleaner's JSON;
its existence alone does not establish why frames/results are missing.

## Fixed defect

Old v4 selected sanitized filename whenever gridReplies>0, including commandless
startup scenes, even though unclassifiedSceneReplies warnings were present.
Added betGridReplies counting only actual recognized bet-command replies with
full scene (nested complex.gameCommand overrides outer command). Diagnostic
status/filename now require at least1 betGridReply. gridReplies remains backward
compatible, not a paid-cycle count. UI explicitly separates all grids, bet grids
and unclassified scenes; startup-only export visibly diagnostic.

No transport-discovery expansion, provider-math changes, frame decoding guesses
or2120-spin recovery. Old ZIPs retained; new v4-1 archive only status/UI correction.
No user capture or raw values stored in repo.

## Verification

34/34 Crown tests;305/305 full suite. Synthetic3-startup-connection regression
and nested collect-vs-bet regression. Chromium file://:0network/errors, previous
302messages/150nativefixturegrids intact,327519character full export. Startup-only
UI/download is diagnostic with3 total grids/0bet grids, consent/mobile/reset/race
checks pass. See browser.json and screenshots. These are fixture/synthetic checks,
not original-HAR reprocessing. Embedded core and deterministic2-file ZIP checked.
