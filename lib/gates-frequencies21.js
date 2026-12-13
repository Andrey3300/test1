// Fixed synthetic probabilities for the local demo, NOT provider reel/RNG data.
// These profiles affect symbol draws only. They never scale a cash award, read
// account history/balance/admin RTP, or promise a profitable/unprofitable cycle.
export const GATES_FREQUENCIES = Object.freeze({
  naturalFreeOrb: 0.002,
  baseOrb: 0.004,
  naturalAlpha: Object.freeze({
    '04-gates-olympus': 0.080,
    '03-gates-olympus-1000': 0.085,
    '08-gates-super-scatter': 0.092,
  }),
  anteAlpha: Object.freeze({
    '04-gates-olympus': 0.132,
    '03-gates-olympus-1000': 0.134,
    '08-gates-super-scatter': 0.058,
  }),
  purchaseFreeOrb: Object.freeze({
    '04-gates-olympus': 0.00194,
    '03-gates-olympus-1000': 0.00189,
    '08-gates-super-scatter': 0.001935,
  }),
  superPurchaseFreeOrb: 0.00396,
  superAnteAlpha: 0.058,
});

export function gatesOrbChance(game, ctx) {
  if (!ctx.free) return GATES_FREQUENCIES.baseOrb;
  if (game === '08-gates-super-scatter' && ctx.purchaseType === 1) return GATES_FREQUENCIES.superPurchaseFreeOrb;
  if (ctx.purchaseType === 0) return GATES_FREQUENCIES.purchaseFreeOrb[game] ?? GATES_FREQUENCIES.naturalFreeOrb;
  return GATES_FREQUENCIES.naturalFreeOrb;
}
