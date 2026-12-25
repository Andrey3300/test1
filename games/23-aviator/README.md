# Aviator client study mount

This folder contains the supplied Spribe client build (v4.2.116-hotfix-3) and a small local research shell. The root `index.html` is the site entry; the original captured page is preserved as `client.html`.

## Verified contents

- `aviator-demo-client.zip` and `aviator_dump.rar` both extracted to the same 194 file paths with identical SHA-256 hashes.
- The bundle includes Angular/PixiJS UI code, translations, fonts, sounds, graphics, and a demo app-config snapshot.
- The dumps do not include crash-outcome generation, round history, balance/account state, other players' bets, or an operator launch session.
- The config names a separate Spribe demo WebSocket service. This repository does not implement that service or verify its outputs.

## Site behavior

The catalog mounts this as a **client-only research entry**, not a modeled game. The outer page initially makes no game-session request. When its UI button is used, it loads the original client with a non-valid placeholder identity inside a sandboxed frame. The served client bundle is adapted at response time to load the captured config from this site; a restrictive Content Security Policy blocks external connections. The site token is not placed in the Aviator URL, and the inner frame cannot read the site's storage.

There are no locally simulated rounds, official odds, RTP, or payouts. The bundled `provably-fair` interface code by itself is not evidence about the operator's server-side crash model.

`source-README.md` preserves the notes from the supplied client archive.
