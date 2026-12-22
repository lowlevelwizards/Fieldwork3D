import {encounterRng} from './encounter-rng.ts';
/** Independent deterministic scenario lane. No change to population or layout
 * RNG and no new modifier in a historical or opening encounter. */
export type LatePhasePlan='unstable-lighting-v1'|'priority-window-v1';
export function chooseLatePhase(seed:number,enabled:boolean,opening:boolean):LatePhasePlan|undefined{
 if(!enabled||opening)return;
 const roll=encounterRng(seed,1077)();
 return roll<.14?'unstable-lighting-v1':roll<.28?'priority-window-v1':undefined;
}
