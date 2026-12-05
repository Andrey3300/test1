Public Endorphina demo client: https://demo.endorphina.network/games-wgl/endorphina2/CrownCoins/
Listed files are byte-identical to public demo/static resources, including desktop texture atlas 0, Russian/English fonts, and sound resources.
One MP3 sound was transcoded locally from its public Ogg Vorbis counterpart because its original MP3 returns 404; it is not in the unchanged-file manifest.
The original HTML is adapted for local launch, self-only CSP, local fixtures and adapter, and removes an optional CSS background that returns 404 in the public demo. The profile is adapted for available Russian/English and offline controls.
Fixed de-identified demo examples are adapted locally; they are not the provider RNG, server, RTP or complete game mathematics. No live session, signature or wallet is included.

Current server-backed version:
Independent finite-cycle frequency model with user-selected target 96.06%; not provider RNG.
English default. No forced bonus buttons, fitted payouts, gamble or implicit topup.
Local fixtures plus one accepted sanitized pilot; HAR/envelope/session IDs are not published.
Reported original max x2500 is also visible on native intro, but model max is x55.
Original paytable's 98.06% is kept as source evidence, not this model's target.
See ../../../reports/crown-coins-fix/README.md and ../offline/model-notes.html.
Audit caveat: the historical provider-assets manifest currently has six pre-existing
mismatches (core-engine.js, jquery.min.js, mobile-detect.min.js, platform.2.js,
utils.js, main.css). All six are unchanged by this implementation; see the report.
Do not interpret the historical byte-identical statement as a current all-files PASS.

Correction v2 (own Treasury generation; user-authorized, no rare captures required):
lib/coins-treasury-rules21.js and lib/coins-treasury21.js generate new event sequences.
Native English help supplies Gold1/2/5/10/15/25/50/150/1000, Royal collection and
three-attempt-reset rules. Event probabilities/profiles are our own, not recovered
Endorphina math. Two Royals each collecting1000+150+50+25+15+10 reach2500x.
The bound is structural, not a claim about the original cap algorithm, and no paid
amount is clipped/rescaled. Two recorded feature paths remain. Details/tests/native
screenshots: reports/crown-coins-rules/README.md. Earlier max55 report is historical.
No bundled native provider asset was modified by this correction; the existing six
checksum discrepancies remain as documented in the previous report.
