Static source: https://static.fancysllotz.com/amusnet_interactive/ (third-party free demo).
Comparison source: https://prod.cdn.amusnet.io/ (public Amusnet CDN).
The files in amusnet-matching-assets.sha256 were byte-identical at the time of comparison.
Some other demo files, including SingleBaseSlot/game.min.js and SCJSlot/Config.js, differ from the current corresponding public CDN files and are not independently verified as an official release.
client/Mobile/game.html was changed only by adding a local-only CSP; SingleBaseSlot/game.min.js was changed only to replace the external help POST with a local static help fragment. Local version.json files and the parent wrapper/bridge are new.
No demo session or third-party API is included.
