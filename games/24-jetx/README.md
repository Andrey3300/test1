# JetX — local server-settled FUN MODE

This directory contains a standalone local JetX-style crash game integrated with the site's virtual-credit wallet. It is not a live SmartSoft launch and does not connect to SmartSoft endpoints.

## Archive findings and limitation

`JetX-full.zip` contains captured client-side HTML/JavaScript/CSS, Pixi/Spine resources, images and launcher pages. The original game server is not in the archive: the launcher depends on ASP.NET/SignalR routes, including `Board.aspx`. Therefore the archived client cannot run as a playable original game from this repository. The local shell uses the captured JetX logo, airport background and plane crop. Its three parachutist sprites are reconstructed from the local Spine mesh and packed atlas entries: the canopy bounds marked `rotate:90` are sampled in packed orientation, then composed with the matching suspension-line/astronaut mesh. No ready-made complete parachute image is assumed. The missing server is replaced only by this site's independent round model.

The captured visual/client materials are research inputs only. No official outcome distribution, provider RTP, live round, or SmartSoft settlement is reproduced or claimed.

## Local model

- Server-authoritative crash point and settlement; client-side multiplier/curve are display only.
- Two independent bet slots; manual cashout or fixed auto-cashout. A second slot can join during the countdown.
- Default limits: $1–$1,000 virtual stake, auto target 1.01×–100×, 1.8-second betting countdown.
- Local crash draw: `C = floor-to-cent(min(1000, 0.965 / (1 − U)))`, using the round's deterministic fair-RNG draw `U`.
- Ideal fixed-target gross return is 96.5% before payout rounding for supported targets. This is a chosen design target for this independent local model—not original, verified, audited or certified JetX/SmartSoft math or RTP. Cent rounding and finite samples can change observed returns.
- The display curve uses an exponential time constant of 5,000 ms. Timing controls the visual multiplier; server time controls settlement.

## Wallet, history and replay

The site server debits and credits `sim_accounts.tokens` in an immediate SQLite transaction. It stores each settled round in `jetx_rounds`/`jetx_bets`, writes one `sim_spins` record per round, and records the seed and action details in `spin_seeds`. The Admin Games/RTP Lab can simulate the local model; Admin Spins can verify a recorded round using the saved seed and actions. Game enable/disable is controlled through the existing Admin Games page.

The local API is authenticated with the normal site bearer token:

- `GET /api/jetx/config`
- `GET /api/jetx/round/resume`
- `GET /api/jetx/history?limit=18`
- `POST /api/jetx/round/start` — `{ requestId, slot, bet, mode: "manual" | "auto", target? }`
- `POST /api/jetx/round/join` — same bet payload plus `roundId`, during the countdown
- `POST /api/jetx/round/cancel` — `{ roundId, slot }`, countdown only; credits are refunded
- `POST /api/jetx/round/cashout` — `{ roundId, slot }`, for a live bet

All credit amounts are virtual site USD. Deposits, withdrawals, real-money wagering, and the original provider service are outside this game.
