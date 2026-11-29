// The legacy sync protocol sends the full purchase cost in `bet`.
// Keep the wallet debit separate from the stake used by the game math.
// Multipliers come from the bundled clients' purInit / line counts.
const PURCHASES = {
  '06-big-bass-splash': [100], // 1000 coins / 10 lines
  '08-gates-super-scatter': [100, 500], // 2000 or 10000 coins / 20 lines
};

export function bonus21Options(id, cost, bought, purchaseType = 0) {
  if (!bought) return { stake: cost, options: {} };
  const multipliers = PURCHASES[id];
  // Other legacy bridges retain their existing protocol until their purchase
  // variants have been audited; do not guess their multipliers here.
  if (!multipliers) return { stake: cost, options: { forceFs: true } };
  if (!Number.isInteger(purchaseType) || multipliers[purchaseType] == null) {
    throw new RangeError('Unsupported bonus purchase type');
  }
  return { stake: cost / multipliers[purchaseType], options: { forceFs: true, purchaseType } };
}
