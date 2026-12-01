// Native CoinManager builds effective `c` = computed denomination * level(1..10).
// `sc` is not the final stake ladder. Keep legacy advertised sc values accepted
// as well; this changes validation only, never paytables, frequencies or payouts.
const freeze=x=>Object.freeze(x);
const legacy20=freeze([.01,.02,.03,.04,.05,.1,.2,.3,.4,.5,.75,1,2,3,4,5,6,7,8,9,10,11,12]);
const legacy10=freeze([.01,.02,.03,.04,.05,.1,.2,.3,.4,.5,.75,1,2,3,4,5,6,7,8,9,10,12,14,15,17,20,22,25]);
export const NATIVE_STAKES=freeze({
 twenty:freeze({denominations:freeze([.01,.05,.1,.2,.5,1.2]),levels:10,legacy:legacy20,max:12}),
 ten:freeze({denominations:freeze([.01,.02,.1,.2,.5,1,2.5]),levels:10,legacy:legacy10,max:25}),
});
export function nativeEffectiveCoins(profile){const p=NATIVE_STAKES[profile];return [...new Set([...p.legacy,...p.denominations.flatMap(c=>Array.from({length:p.levels},(_,i)=>Math.round(c*(i+1)*100)/100))])].sort((a,b)=>a-b);}
export function nativeCoinAllowed(coin,profile){
 const p=NATIVE_STAKES[profile];if(!p||!Number.isFinite(coin)||coin<.01-1e-9||coin>p.max+1e-9)return false;
 return p.legacy.some(c=>Math.abs(c-coin)<1e-9)||p.denominations.some(c=>Array.from({length:p.levels},(_,i)=>c*(i+1)).some(c=>Math.abs(c-coin)<1e-9));
}
export const nativeStakeAllowed=(stake,lines,profile)=>Number.isFinite(stake)&&nativeCoinAllowed(stake/lines,profile);
