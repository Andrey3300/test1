# Black Lagoon Shining Clover — separate schema intake

## Corrected target

The user explicitly selected Black Lagoon Shining Clover, not archived game16
Amusnet/SCJSlot Shining Crown. Screenshot says Clover, user-supplied SlotsLaunch
page calls it Crown. They are not presumed equivalent. Crown v4 is unchanged.

The new uploaded diagnostic describes1075 HAR entries,587 request bodies.
Route11 has579 HTTP exchanges,1000 aggregate method=spin occurrences and154
collect occurrences. It reports500 totalwinamount/denomination structures and500
sampled symbols arrays. These aggregate counts are not recovered outcomes or
proof of500 complete paid cycles. No per-direction breakdown was supplied.
The original HAR is retained by the user; we did not receive or reprocess it.

## Deliverable

`tools/shining-clover-har-intake/` and `downloads/shining-clover-har-intake-v1.zip`.
Top-level spin/collect JSON, both HTTP directions; schema tree with anonymous
field aliases. Only observed numeric amount keys and bounded symbol arrays keep
values. All other primitive values become type markers, private subtrees omitted.
No unknown field names/alias dictionary, URL, filename, headers, ids or raw strings.
No provider calls, SCJSlot guessing, RTP calculations, round pairing, scene-layout
inference or replacement of game16. This is explicitly a schema-intake report,
not a complete cleaner/outcome parser. Unknown numeric arrays and bet values are
not yet retained. A same-HTTP-entry link is not a complete-cycle assertion.

Live protocol compatibility is **not established**: tests below use synthetic
bodies shaped from observed aggregate hints, not actual provider outcomes.
User can process the same original HAR locally without new spins or uploading raw HAR.

## Verification

- `node --test test/clover-har-intake.test.mjs`:12/12.
- `npm test`:302/302.
- Native Chromium file:// browser test:500 synthetic request/response exchanges,
  500 symbols arrays,659739-character full export;0 network requests/0 page errors.
- Canary private names/values/unknown stake numbers absent, consent gate, abbreviated
  preview/full download, reset, invalid HAR, stale report rejection, size limit,
  reset-during-read guard and390px mobile verified. See browser.json/screenshots.
- ZIP contains only standalone index.html + README.txt; embedded core exact.

Existing games, mathematical models, wallets, databases and original captures unchanged.
Hot/Walking remain in user testing.
