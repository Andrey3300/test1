// Gates of Olympus 1000: bundled vs20olympx game004 rules, init.prm,
// purInit and wl_i. Shared tumble mechanics, separate special-symbol rules.
import { gatesRound, gatesCycle, sampleGatesOrb } from './gates-super21.js';

export const GATES1000_MAX_WIN_X = 15000; // init.wl_i: tbm~15000
export const GATES1000_ORB_VALUES = [2,3,4,5,6,8,10,12,15,20,25,50,100,250,500,1000];
// Explicit synthetic frequency estimates, NOT provider weights/RTP.
const WEIGHTS = [30,25,20,18,15,12,10,8,6,5,4,2,1,0.3,0.1,0.03];
export function gates1000OrbValue(rng) {
  return sampleGatesOrb(rng,GATES1000_ORB_VALUES,WEIGHTS);
}
const RULES={superScatter:false,maxWinX:GATES1000_MAX_WIN_X,orbValue:gates1000OrbValue};
export function gates1000Round(model,rng,bet,ctx={},hooks={}) {
  return gatesRound(model,rng,bet,ctx,hooks,RULES);
}
export function gates1000Cycle(playRound,bet,opts={}) {
  return gatesCycle(playRound,bet,opts,GATES1000_MAX_WIN_X);
}
