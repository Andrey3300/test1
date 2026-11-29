// Fixed synthetic probabilities for the local demo, NOT provider reel/RNG data.
// These profiles affect symbol draws only. They never scale a cash award, read
// account history/balance/admin RTP, or promise a profitable/unprofitable cycle.
export const GATES_FREQUENCIES = Object.freeze({
  naturalFreeOrb: 0.002,
  baseOrb: 0.004,
  purchaseFreeOrb: Object.freeze({
    '04-gates-olympus': 0.00193,
    '03-gates-olympus-1000': 0.00190,
    '08-gates-super-scatter': 0.00193,
  }),
  superPurchaseFreeOrb: 0.0039,
  superAnteAlpha: 0.05,
});

export function gatesOrbChance(game, ctx) {
  if (!ctx.free) return GATES_FREQUENCIES.baseOrb;
  if (game === '08-gates-super-scatter' && ctx.purchaseType === 1) return GATES_FREQUENCIES.superPurchaseFreeOrb;
  if (ctx.purchaseType === 0) return GATES_FREQUENCIES.purchaseFreeOrb[game] ?? GATES_FREQUENCIES.naturalFreeOrb;
  return GATES_FREQUENCIES.naturalFreeOrb;
}
