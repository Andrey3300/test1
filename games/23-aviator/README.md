# Aviator research mount

This folder contains the supplied Spribe client build (v4.2.116-hotfix-3), a local educational crash-game demo, and a small research shell. The root `index.html` is the site entry; the original captured page is preserved as `client.html`.

## Supplied archives

- `aviator-demo-client.zip` and `aviator_dump.rar` both extracted to the same 194 file paths with identical SHA-256 hashes.
- The bundle includes Angular/PixiJS UI code, translations, fonts, sounds, graphics, and a demo app-config snapshot.
- The dumps do not include crash-outcome generation, round history, balance/account state, other players' bets, or an operator launch session.
- The config names a separate Spribe demo WebSocket service. This repository does not implement that service or verify its outputs.

## Local playable demo and math

`index.html` opens directly into a full-screen, game-style demo instead of a research landing page. Two virtual bet slots can join the same local round, with a short betting window, manual or automatic collection, local multiplier history, a personal bet ledger, session statistics, and balance reset. The math and source disclosures are tucked into the info controls so the game view is immediate; it does not fabricate other-player/live bets. It uses virtual credits only, resets on reload, makes no API or WebSocket requests, and is not wired to the site's account, wallet, or modeled game engine.

The educational model in `demo-model.mjs` samples `U` uniformly from `[0, 1)` and calculates `C = min(1000, (1 - h) / (1 - U))` with a chosen `h = 0.01`. For targets `1 <= x <= 50`, `P(C >= x) = 0.99 / x`; a fixed-target strategy therefore has a 99% theoretical gross return under this assumption. The margin and formula are explicit teaching choices—not recovered, verified, or official Spribe/Aviator math. This demo makes no claim about official odds, RTP, or payouts.

## Captured client isolation

The outer page initially makes no game-session request. When the captured-interface button is used, it loads the original client with a non-valid placeholder identity inside a sandboxed frame. The served client bundle is adapted at response time to load the captured config from this site; its restrictive Content Security Policy blocks connections beyond this local host. The research shell itself has `connect-src 'none'`. The site token is not placed in the Aviator URL, and the inner frame cannot read the site's storage.

The bundled `provably-fair` interface code by itself is not evidence about the operator's server-side crash model.

`source-README.md` preserves the notes from the supplied client archive.
