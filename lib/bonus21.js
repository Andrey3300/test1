// The legacy sync protocol sends the full purchase cost in `bet`.
// Keep the wallet debit separate from the stake used by the game math.
// Multipliers come from the bundled clients' purInit / line counts.
const PURCHASES = {
  '04-gates-olympus': [100], // 2000 coins / 20 lines
  '03-gates-olympus-1000': [100], // 2000 coins / 20 lines
  '06-big-bass-splash': [100], // 1000 coins / 10 lines
  '08-gates-super-scatter': [100, 500], // 2000 or 10000 coins / 20 lines
};

export function bonus21Options(id, cost, bought, purchaseType = 0, ante = false) {
  if (typeof ante!=='boolean'||(ante&&(!['03-gates-olympus-1000','04-gates-olympus','08-gates-super-scatter'].includes(id)||bought))) throw new RangeError('Unsupported ante bet');
  // Native ante: 25/20 coins in ordinary/1000, 30/20 in Super Scatter.
  // The surcharge changes draw frequencies, never the paytable stake.
  if (ante) return {stake:cost/(id==='08-gates-super-scatter'?1.5:1.25),options:{ante:true}};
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
