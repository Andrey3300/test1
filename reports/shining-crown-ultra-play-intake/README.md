# Amusnet Shining Crown — received Ultra Play recording audit

User asks whether a list-only Ultra Play recording is useful. Inspected the supplied
`shining-crown-sanitized.json` in place; no original HAR or capture contents copied
into the repository. Screenshot shows90 spins,27.00 FUN staked,20.40 FUN won.

## Observed data

- crown-cleaner-4,658 HAR entries,216 retained messages in2 WebSocket connections.
- Connection1: one commandless starter scene. Connection2: another starter scene,
  90 bet requests,90 actual bet replies,17 collect requests and17 collect replies.
- Every actual bet reply has complex.gameCommand=bet and25 integer reel symbols
  in0..10, lines/scatters/expand/specialExpand and winAmount.
- Prefer nested complex.gameCommand for response classification: collect replies
  also have outer command=bet. Counting outer commands alone double-counts wins.
-90 stakes of30 wire units =2700;90 bet replies sum to2040 win units.
  Screenshot totals27.00/20.40 correspond at a factor100 for this recording.
  Do not universalize this unit conversion to other settings without validation.
-73 zero outcomes,17 positive outcomes. All17 positive outcomes followed by a
  collect request/reply with the same win and state=idle before another bet.
-Sequential same-connection audit finds90 closed cycles, no pending requests/wins,
  no overlapping requests or unmatched retained bet/collect replies. These are
  order-based audit findings, not provider round-ID reconstruction.
-All90 winAmount values equal sums of their recorded line payouts.
-8 bet scenes contain expand;0 scatters,0 specialExpand,0 FS and0 gamble requests.
-2 extra commandless starter scenes explain92 gridReplies in cleaner stats:
 92 grids are NOT92 paid spins.17 collect replies repeat2040 total win units and
 must NOT be added again. No losses/wins deduplicated.

## Conclusion and limits

This recording retains symbol-level SCJSlot outcomes despite list-only Ultra Play
presentation. It is useful intake for Crown, not just a list of monetary outcomes.
The existing90 spins do not need to be recorded again. Same mode can be used for
further capture; original HAR should stay local. UI animation equivalence, RNG
probabilities/theoretical RTP, rare features and complete config have not been
established by this audit. No settings/init response was retained, unsupported
frames and diagnostic limits remain; do not call the entire transport fully decoded.
Future parsing must distinguish inner bet vs collect commands and starter grids.
No game runtime, wallet, probabilities or cleaner code changed in this step.
