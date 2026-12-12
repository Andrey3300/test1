import { tigerBetAllowed } from './tiger21.js';
import { oxBetAllowed } from './ox21.js';
import { wbsBetAllowed } from './wbs21.js';
import { banditBetAllowed } from './bandit21.js';
import { streakBetAllowed } from './streak21.js';
import { coinsBetAllowed } from './coins21.js';
import { eruptionBetAllowed } from './eruption21.js';
import { crownBetAllowed } from './crown21.js';
import { hotBetAllowed } from './hot21.js';
import { walkingStake } from './walking21.js';
import { bookBetAllowed } from './book21.js';
import { nativeStakeAllowed } from './native-stakes21.js';
// The legacy sync protocol sends the full purchase cost in `bet`.
// Keep the wallet debit separate from the stake used by the game math.
// Multipliers come from the bundled clients' purInit / line counts.
const PURCHASES = {
  '04-gates-olympus': [100], // 2000 coins / 20 lines
  '03-gates-olympus-1000': [100], // 2000 coins / 20 lines
  '05-sugar-rush-1000': [100, 500], // native purInit / 20 bet units
  '09-sweet-bonanza-1000': [100, 500], // native purInit / 20 bet units
  '06-big-bass-splash': [100], // 1000 coins / 10 lines
  '08-gates-super-scatter': [100, 500], // 2000 or 10000 coins / 20 lines
  '12-zeus-vs-hades': [150, 300, 75, 300], // native purInit / 10 bet units
};

export function bonus21Options(id, cost, bought, purchaseType = 0, ante = false, profile) {
  if (id==='01-fortune-tiger') {
    if(bought||ante!==false||profile!==undefined||purchaseType!==0)throw new RangeError('Tiger has no purchase/ante/profile');
    if(!tigerBetAllowed(cost))throw new RangeError('Invalid Tiger stake');return {stake:cost,options:{}};
  }
  if (id==='14-fortune-ox') {
    if(bought||ante!==false||profile!==undefined||purchaseType!==0)throw new RangeError('Fortune Ox has no purchase/ante/profile');
    if(!oxBetAllowed(cost))throw new RangeError('Invalid Ox stake');return {stake:cost,options:{}};
  }
  if (id==='15-wild-bounty-showdown') {
    if(bought||ante!==false||profile!==undefined||purchaseType!==0)throw new RangeError('Wild Bounty Showdown has no purchase/ante/profile');
    if(!wbsBetAllowed(cost))throw new RangeError('Invalid Wild Bounty Showdown stake');return {stake:cost,options:{}};
  }
  if (id==='17-le-bandit') {
    if(ante!==false||profile!==undefined)throw new RangeError('Le Bandit has no ante/profile');
    const mults=[3,50,100,250],modes=['mod_bonus','mod_activator','fs_consume','fs_progressive'];
    if(bought){
      if(!Number.isInteger(purchaseType)||mults[purchaseType]==null)throw new RangeError('Unsupported Le Bandit purchase');
      const rawStake=cost/mults[purchaseType],stake=Math.round(rawStake*100)/100;
      if(Math.abs(stake-rawStake)>1e-6||!banditBetAllowed(stake))throw new RangeError('Invalid Le Bandit purchase stake');
      return {stake,options:{buyBonus:modes[purchaseType]}};
    }
    if(purchaseType!==0||!banditBetAllowed(cost))throw new RangeError('Invalid Le Bandit stake');
    return {stake:cost,options:{}};
  }
  if (id==='18-lucky-streak-3') {
    if(!streakBetAllowed(cost)||bought||ante!==false||profile!==undefined||purchaseType!==0)throw new RangeError('Lucky Streak has no purchase/ante/profile');return {stake:cost,options:{}};
  }
  if (id==='19-crown-coins') {
    if(!coinsBetAllowed(cost)||bought||ante!==false||profile!==undefined||purchaseType!==0)throw new RangeError('Crown Coins has no purchase/ante/profile');return {stake:cost,options:{}};
  }
  if (id==='21-cash-eruption') {
    if(!eruptionBetAllowed(cost)||bought||ante!==false||profile!==undefined||purchaseType!==0)throw new RangeError('Cash Eruption has no purchase/ante/profile');return {stake:cost,options:{}};
  }
  if (id==='16-shining-crown') {
    if(!crownBetAllowed(cost)||bought||ante!==false||profile!==undefined||purchaseType!==0)throw new RangeError('Crown has no purchase/ante/profile');return {stake:cost,options:{}};
  }
  if (id==='02-hot-hot-fruit') {
    if(!hotBetAllowed(cost)||bought||ante!==false||profile!==undefined||purchaseType!==0)throw new RangeError('Hot has no purchase/ante/profile');return {stake:cost,options:{}};
  }
  if (id==='13-walking-dead-2') {
    walkingStake({bet:cost,buy:bought,ante,profile,purchaseType});return {stake:cost,options:{}};
  }
  if (id==='11-book-of-dead') {
    if(!bookBetAllowed(cost)||bought||ante!==false||profile!==undefined||purchaseType!==0)throw new RangeError('Book has no purchase/ante/profile');
    return {stake:cost,options:{}};
  }
  if (id==='20-book-of-the-fallen') {
    if (typeof ante!=='boolean'||ante||bought&&purchaseType!==1||!bought&&purchaseType!==0) throw new RangeError('Unsupported Fallen mode');
    const enhanced=!bought&&profile!==undefined;
    if (profile!==undefined&&(!Number.isInteger(profile)||profile<0||profile>8)||bought&&profile!==undefined) throw new RangeError('Invalid Fallen choice');
    const stake=cost/(bought?100:enhanced?10:1);
    if (!Number.isFinite(stake)||!nativeStakeAllowed(stake,10,'ten')) throw new RangeError('Unsupported Fallen stake');
    return {stake,options:bought?{forceFs:true}:enhanced?{enhanced:true,ind:profile}:{}};
  }
  if (id==='10-big-bass-bonanza') {
    if(bought||typeof ante!=='boolean'||ante||profile!==undefined)throw new RangeError('Bonanza has no purchase, ante or profile');
    if(!Number.isFinite(cost)||!nativeStakeAllowed(cost,10,'ten'))throw new RangeError('Unsupported Bonanza stake');
    return {stake:cost,options:{}};
  }
  if (id==='06-big-bass-splash') {
    if(typeof ante!=='boolean'||ante||profile!==undefined)throw new RangeError('Unsupported Splash mode');
    if(bought&&purchaseType!==0)throw new RangeError('Unsupported Splash purchase');
    const stake=cost/(bought?100:1);
    if(!Number.isFinite(stake)||!nativeStakeAllowed(stake,10,'ten'))throw new RangeError('Unsupported Splash stake');
    return {stake,options:bought?{forceFs:true,purchaseType:0}:{}};
  }
  if (id==='05-sugar-rush-1000') {
    if (typeof ante!=='boolean'||ante||profile!==undefined) throw new RangeError('Unsupported Sugar mode');
    if (bought&&(!Number.isInteger(purchaseType)||PURCHASES[id][purchaseType]==null)) throw new RangeError('Unsupported Sugar purchase');
    const stake=cost/(bought?PURCHASES[id][purchaseType]:1);
    if(!Number.isFinite(stake)||!nativeStakeAllowed(stake,20,'twenty'))throw new RangeError('Unsupported Sugar stake');
    return {stake,options:bought?{forceFs:true,purchaseType}:{}};
  }
  if (id==='09-sweet-bonanza-1000') {
    if (typeof ante!=='boolean'||(ante&&bought)||profile!==undefined) throw new RangeError('Unsupported Sweet mode');
    if (bought&&(!Number.isInteger(purchaseType)||PURCHASES[id][purchaseType]==null)) throw new RangeError('Unsupported Sweet purchase');
    const stake=cost/(bought?PURCHASES[id][purchaseType]:ante?1.25:1);
    if (!Number.isFinite(stake)||!nativeStakeAllowed(stake,20,'twenty')) throw new RangeError('Unsupported Sweet stake');
    return {stake,options:bought?{forceFs:true,purchaseType}:ante?{ante:true}:{}};
  }
  if (typeof ante!=='boolean'||(ante&&(!['03-gates-olympus-1000','04-gates-olympus','08-gates-super-scatter'].includes(id)||bought))) throw new RangeError('Unsupported ante bet');
  // Native ante: 25/20 coins in ordinary/1000, 30/20 in Super Scatter.
  // The surcharge changes draw frequencies, never the paytable stake.
  if (ante) return {stake:cost/(id==='08-gates-super-scatter'?1.5:1.25),options:{ante:true}};
  if (id==='12-zeus-vs-hades') {
    if (bought&&(!Number.isInteger(purchaseType)||PURCHASES[id][purchaseType]==null)) throw new RangeError('Unsupported Zeus purchase');
    if (profile!==undefined&&![0,1].includes(profile)) throw new RangeError('Unsupported Zeus profile');
    const selected=profile??(bought&&purchaseType>=2?1:0);
    if (![0,1].includes(selected)||(bought&&(purchaseType<2?0:1)!==selected)) throw new RangeError('Unsupported Zeus profile');
    const stake=bought?cost/PURCHASES[id][purchaseType]:cost;
    const stakes=[.1,.2,.3,.4,.5,1,2,3,4,5,7.5,10,20,30,40,50,60,70,80,90,100,120,140,150,170,200,220,250];
    if (!Number.isFinite(stake)||!nativeStakeAllowed(stake,10,'ten')&&!stakes.some(x=>Math.abs(x-stake)<1e-9)) throw new RangeError('Unsupported Zeus stake');
    return {stake,options:{profile:selected,...(bought?{forceFs:true,purchaseType}:{})}};
  }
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
