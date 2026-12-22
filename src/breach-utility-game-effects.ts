/** Fieldwork-only abstract game effect profiles. Existing game-space radii
 * remain unchanged. These are not real blast, fragmentation or medical models. */
import type {ThrowableItem} from './breach-utility-kind.ts';
import {SMOKE_GAME_RADIUS} from './breach-utility-smoke.ts';
const GAME_RADIUS:Readonly<Record<ThrowableItem,number>>=Object.freeze({
 flashbang:105,smoke:SMOKE_GAME_RADIUS,frag:30
});
export function utilityGameRadius(item:ThrowableItem):number{return GAME_RADIUS[item];}
/** Existing stun clock, with a proportional residual game suppression value. */
export function flashGameEffect(distance:number):{duration:number;suppression:number}|null{
 const radius=utilityGameRadius('flashbang');
 if(!Number.isFinite(distance)||distance<0||distance>radius)return null;
 const proximity=1-distance/radius;
 return {duration:2.8*(1-distance/140),suppression:.22+.46*proximity};
}
/** Discrete injury stages from the game's generic health system, not ballistic
 * or real-world blast calculations. Preserve the existing minimum edge hit. */
export function fragGameInjury(distance:number):0|1|2|3{
 const radius=utilityGameRadius('frag');
 if(!Number.isFinite(distance)||distance<0||distance>radius)return 0;
 const fraction=distance/radius;
 return fraction<=.22?3:fraction<=.60?2:1;
}
