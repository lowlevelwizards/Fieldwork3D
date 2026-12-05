/** Deliberately coarse fictional game balance. This does not model real
 * armor ratings, physical penetration, or promise real-world protection.
 * Only a previously resolved actor hit may consume the actor's shield. */
import {applyShieldWear,shieldIsReady,type ShieldState} from './breach-shield-state.ts';
import type {WoundRegion} from './breach-wounds.ts';
export function resolveShieldGameImpact(state:ShieldState|undefined,facts:{
 hit:boolean;facingContact:boolean;region:WoundRegion;busy:boolean;
}):{state:ShieldState|undefined;stopped:boolean}{
 if(!state||!shieldIsReady(state)||!facts.hit||!facts.facingContact||facts.busy)return {state,stopped:false};
 // The existing coarse wound categories are game tokens, not ray/mesh contacts.
 if(state.issue.model==='compact'&&facts.region!=='torso')return {state,stopped:false};
 return {state:applyShieldWear(state,1),stopped:true};
}
