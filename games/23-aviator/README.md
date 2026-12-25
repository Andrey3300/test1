# Aviator · local FUN MODE

This folder contains a local, server-settled FUN MODE game shell and the supplied Spribe client build (`v4.2.116-hotfix-3`). The root `index.html` is the playable local game; `client.html` preserves the captured interface for isolated inspection.

## Supplied archive

- `aviator-demo-client.zip` and `aviator_dump.rar` extracted to the same 194 file paths with identical SHA-256 hashes.
- The bundle contains Angular/PixiJS UI code, translations, fonts, sounds, graphics, and a demo app-config snapshot.
- The dumps do not include crash-outcome generation, account state, round history, other players' bets, or an operator launch session. They name a separate Spribe demo WebSocket service; this repository does not implement it or verify its outputs.

## Local game, balance, and history

The playable shell calls this site's authenticated `/api/aviator/*` endpoints. The server opens and advances rounds, accepts up to two virtual bets during the betting window, lets an unused slot reserve a bet for the next round while the current one is flying, checks manual and automatic cashouts, settles payouts, resumes an interrupted round, and serves the account's history. Virtual credits are debited and credited in `sim_accounts.tokens`; this feature does not read or modify `users.balance` or perform cash operations. Completed rounds are also written to the site's simulation-spin and seed/replay records.

The game works inside the catalog and when opened directly on the same site. The catalog passes its auth context through the same-origin parent window rather than putting the token in the game URL; a direct same-origin launch can use the site's existing local-storage session. The nested captured-client frame is separate, sandboxed, and never receives that token or access to the local wallet.

## Independent teaching model

`demo-model.mjs` samples `U` uniformly from `[0, 1)` and calculates `C = min(1000, 0.97 / (1 - U))`. For a fixed target `1 ≤ x ≤ 50`, its idealized `P(C ≥ x) = 0.97 / x`, corresponding to a 97% theoretical return before cent-level payout rounding. The 3% margin and exponential on-screen multiplier curve are independent teaching choices. They are not official, certified, recovered, or verified Spribe/Aviator odds, RTP, payout rules, or server math.

The admin Math Lab uses fixed auto-cashout targets with this same local model. Its simulations and replay viewer are approximate demonstrations, not a reconstruction of Spribe mathematics.

## Captured-client isolation

When requested, the archived interface is loaded in a sandboxed frame with a non-valid placeholder identity. Its URL carries no auth token or site-account data, and the sandbox cannot read the parent page or same-origin local storage. The server adapts its captured config URL to a local snapshot and limits that frame's network policy to this site host. It remains an offline research view; it does not play, settle, or reveal results from the local FUN MODE game.

`source-README.md` preserves notes from the supplied client archive.
