// Ordinary Gates of Olympus, vs20olympgate: bundled game004, paytable,
// init.prm/purInit/wl_i. Frequencies remain explicit estimates, not provider RNG.
import { gatesRound, gatesCycle, gatesOrbValue, GATES_ORB_VALUES } from './gates-super21.js';

export const GATES_OLYMPUS_MAX_WIN_X = 5000;
export const GATES_OLYMPUS_ORB_VALUES = [...GATES_ORB_VALUES];
export function gatesOlympusOrbValue(rng) { return gatesOrbValue(rng); }
const RULES={superScatter:false,maxWinX:GATES_OLYMPUS_MAX_WIN_X,orbValue:gatesOlympusOrbValue};
export function gatesOlympusRound(model,rng,bet,ctx={},hooks={}) {
  return gatesRound(model,rng,bet,ctx,hooks,RULES);
}
export function gatesOlympusCycle(playRound,bet,opts={}) {
  return gatesCycle(playRound,bet,opts,GATES_OLYMPUS_MAX_WIN_X);
}
