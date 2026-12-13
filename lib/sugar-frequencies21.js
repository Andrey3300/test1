// Fixed local-demo estimates, NOT provider frequencies or certified volatility.
// Draws only: never scale a paytable award or inspect account/admin state.
export const SUGAR_FREQUENCIES=Object.freeze({
 base:Object.freeze({weights:Object.freeze([1,1,1,1,1,1,2.68]),scatter:.00538}),
 free:Object.freeze({weights:Object.freeze([1,1,1,1,1,1,2.587]),scatter:.009}),
 super:Object.freeze({weights:Object.freeze([1,1,1,1,1,1,2.614]),scatter:.009}),
 purchaseScatters:Object.freeze([.95,.04,.008,.0018,.0002]), // 3..7 on purchased trigger
});
