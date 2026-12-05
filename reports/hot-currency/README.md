# Hot Hot Fruit — dollar symbol

User requested replacing a strange currency marker with $. Reviewed local protocol
startup already contains gamesymbol='$'. Native Chromium confirms `_A.p === '$'`
and the screenshot shows dollars for bet/coin/balance. Added an explicit
`reply.header.player.gamesymbol='$'` guard for every bridge init/paid/free response,
so an unexpected template marker cannot override it. Regression starts with T in
both templates and verifies $ after the actual bridge. No amount conversion,
font hack, math, probabilities or wallet changes. It remains a virtual-token demo;
USD/$ is a display label, not a cash wallet. See browser.json/dollar.png.
