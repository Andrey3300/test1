# Fortune Tiger HAR cleaner v2 — safe re-intake diagnostics

User requested investigating two unreadable responses and827 unknown fields in
an already recorded larger HAR. **No new spins and no raw HAR requested.** The
original stays with the user; reprocess that same HAR with v2, not cleaned v1 JSON.
Unknown fields deleted by v1 cannot be reconstructed from that JSON.

## What changed

- Ignore CORS OPTIONS when decoding game requests/bodies. Count them separately as
  preflightEntries, without falsely adding two unavailable bodies per preflight.
- Add diagnostics.bodyFormats (fixed categories), bounded HTTP-status histogram,
  and HTTP-error count. No message fragments, URLs, headers or errors text exported.
- A request whose response is absent/undecodable gets responseDiagnostic: fixed
  format category, coarse size bucket where relevant, HTTP status (including0),
  and optional boolean transportErrorReported. The original error string is removed.
- An orphan response includes requestDiagnostic explaining why its request was not
  parsed (e.g. GameInfo schema unrecognized or missing HAR content).
- Unknown top-level binary tags: bounded tag number≤2048/other, wire type, counts,
  coarse byte length or small/large-varint/fixed-width class. Dictionary is capped
  at256keys including overflow. **No unknown field values, text, raw bytes or large
  numeric identifiers are exported.** Unknown JSON names are not exported at all;
  only fixed value-type counts. This is schema metadata, not new math parameters.
- Existing allowlist and outcome fields unchanged. No speculative retention of
  unknown binary values. No new transport/decryption guessed. This patch does NOT
  promise to recover missing HAR bodies or prove those two requests were successful.
- UI labels CLEANER2, visible safe-diagnostics panel, distinct v2 download names.
  Offline package `downloads/fortune-tiger-har-cleaner-v2.zip`; v1 ZIP retained as
  historical, not overwritten. Both packages contain only HTML and README.

## Current known intake (v1 file; not a fresh run on unavailable raw HAR)

397 spin response grids,399 recognized Spin requests,1 GameInfo response. First70
responses exactly overlap the earlier pilot: do not sum both files. Three1→4→1
feature chains, each returning150 at base stake3; one direct full-grid240 with
line sum24 (×10). Final known response is1→1. There are two unmatched requests in
the first feature chain and827 discarded unknown fields. Their raw content is not
available to this workspace, and no diagnosis of the actual causes is claimed.
A sum-of-lines mismatch in these feature returns is not automatically a defect:
bonuses/multipliers and absent optional protobuf fields must be respected.

## Tests

- **16/16** focused tests; all original11 remain. New cases: OPTIONS vs two failures,
  status0/502/error text removal, unknown tag/type metadata without values,
  GameInfo orphan reason, JSON unknown-name privacy, retained feature/optional-field
  behavior,256-category overflow cap.
- Full `npm test`: **388/388 PASS**,49.44s.
- Actual Chromium offline UI/download PASS (`browser.json`): v2 output identity,
  visible diagnostic data,1000grids/2000messages full download (not truncated to
  preview), confirmation/reset, zero-grid diagnostic download, safe bad-file error,
  no page errors and no network after loading the local page. Synthetic HAR only.
- Deterministic ZIP and embedded source equality, privacy sentinel tests. No actual
  user's raw HAR or captured credentials committed. Existing games/math untouched.

## Next

User opens v2, selects the saved **original large HAR**, checks output, sends only
`fortune-tiger-sanitized-v2.json` (or diagnostic-v2 if no grids). Inspect the new
metadata before adding any field-value decoder. Further schema revisions, if needed,
will also use that same saved recording; no demand to catch another rare feature.
Automatic cleaning isn't an absolute anonymity guarantee: review before sharing.
