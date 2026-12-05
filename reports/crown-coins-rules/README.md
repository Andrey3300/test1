# Crown Coins / Endorphina — generated Royal Treasury correction

Corrects the incomplete finite ×55 implementation in commit192c4e6. No additional
user recordings were requested. Only game19 is changed; game16/Cash are untouched.

## Implementation

- `lib/coins-treasury21.js`: generate coin arrival events, locked Royal collectors,
  accumulated values, reset-to-three attempts and terminal three misses. Generate
  native opening grid/initDrum, previous/current fields, drums/items/flights,
  FeatureStateWrapper histories, current_win and END_FEATURE/END_GAME from one plan.
- Gold prizes and collection rules come from bundled English help: Gold on reels1/3,
  Royal on reel2; Gold1/2/5/10/15/MIN25/MID50/MAX150/ULTRA1000 total bets; each Royal
  collects ALL landed Gold, including trigger. New Royals start at zero before
  collecting that wave. These are not payout multipliers fitted after generation.
- Three bounded *own* event profiles: regular98.8%, ULTRA1%, two-collector-ULTRA0.2%.
  See `games/19-crown-coins/README_RU.md` and `TREASURY_RULES` for every event weight.
  The bound is structural: regular ≤2250x; ULTRA ≤2450x; two-collector ≤2500x.
  Two Royals × (1000+150+50+25+15+10) = **2500x**, with no payout clipping, outcome
  rejection, or RTP-dependent monetary scaling. We do NOT claim this is Endorphina's
  original max-win enforcement algorithm or full probability model.
- Recorded base scenes and two recorded Treasury cycles remain. The old7x Treasury
  slot now draws new plans. Each Treasury branch has probability1/540, total1/180.
  Generated-plan mean27.559306886875x; analytic first/second moments are rational.
  Normal-scene frequencies solve the remaining expectation to **96.06%** exactly;
  the generator is included in that equation, not treated as a fixed recorded7x.
  ×2500 probability is1/(540×500×16)=**1/4,320,000 per paid spin** (not a guarantee).
- Wallet and engine call the same `coinsDraw`. Save/debit/credit once at paid start;
  retries, steps, collect and resume use saved replies, never redraw. Old saved
  native cycles remain replayable. No new schema/forced-play endpoint or bonus buy.
- English/native animations unchanged. UI/catalog now correctly state reachable2500x.

## Verification

- `npm test`: **363/363 PASS**, final full suite **47.26s**. Coins-specific **12/12**, including actual WS-bridge VM.
- 30,000 generated plans: all nine Gold values, late Royals, collection arithmetic,
  reel restrictions, attempt reset/exhaustion, bounded totals; native histories,
  fields and flights consistent. Actual2500x checked at all94native stake pairs;
  BigInt expected96.06% checked at all94pairs including analytic generated mean.
- `node tools/sim-coins-return.mjs`: **15,000,000** paid spins, return
  **95.9612266667%**, theoretical aggregate SE **0.191970759 percentage points**.
  Seeds:95.86610% /95.49236% /96.52522%;5993 native/monetary crosschecks,336 outcomes
  containing a1000xGold coin and **two2500x outcomes**. Each run within5 theoretical
  SE; simulation never adjusts payouts. Raw output: `return-3x5m.json`.
- HTTP isolated runtime: **94stakes /20rejections PASS**, retry/order/pending/forged
  settle checks plus generated-plan persistence/retry/resume/finish. `http.json`.
- Real Chromium native client, ru-RU browser→English: new Treasury **16x→1008x→2500x**,
  pending reload/replayed opening with same cycle/no debit; then a zero base spin.
  Bets0.05; wins0.80+50.40+125.00; balance10000−4×0.05+176.20=**10176.00**, native
  display equals wallet after collection/next spin. Final reload does not charge.
  Client JS/HTTP/request/external errors: **zero**. See `browser.json` and screenshots.
- Test-harness caveat: the added final zero-base case initially waited for all wire
  frames although native status was already FINISHED (END_GAME waits for collection).
  Fixed FINISHED detection, continued the same saved zero-base account, verified
  display/wallet/reload without another paid spin. This was a harness assertion,
  not an added game fix or a silent skipped failure; recovery is noted in JSON.
  Pending final zero base may still await native END_GAME/next Spin, as before.

Screenshots: `generated-max2500-collectors.png` shows two retained collectors;
`generated-max2500-presentation.png` shows **$125.00 at $0.05**;
`generated-ultra-presentation.png` shows $50.40;
`post-bonus-base-presentation.png` shows collected balance$10,176.00.

All HTTP/browser writes were in `/tmp/coins-runtime/data/casino.db`, never working
user data. Seed searches/cache were local to that isolated DB, no production force
API. Browser tools require explicit `/tmp/` TEST_DB; optional TEST_SEED_CACHE also
restricted to `/tmp/`. No raw HAR, credentials or test seed cache committed.

## Remaining approximations

Independent, non-certified mathematics, NOT Endorphina RNG. Bounded event profiles
are not all original feature paths/full-board variants. Persisted heap0…8 remains
cosmetic, no original level-dependent/Lucky Time probability claim. Captured98.06%
paytable is a different variant, not this model's target. The six historical native
asset-checksum discrepancies are unchanged (see prior `crown-coins-fix` report).
Still awaiting user acceptance; not marked ready/accepted.
