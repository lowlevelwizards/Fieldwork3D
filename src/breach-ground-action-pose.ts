/** The same fixed-step action clock controls physical ownership and pose.
 * Legacy films without a point keep their original presentation. */
export type GroundPrimaryAction={order:number;kind:'place'|'placed'|'retrieve'|'retrieved';elapsed:number;point?:{x:number;y:number};heading?:number};
export const GROUND_CONTACT_SECONDS=.85;
export const GROUND_RISE_SECONDS=.48;
const ease=(x:number)=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t);};
export function groundActionWeight(a:GroundPrimaryAction|undefined):number{
 if(!a?.point)return 0;
 return a.kind==='place'||a.kind==='retrieve'?
  ease(a.elapsed/GROUND_CONTACT_SECONDS):1-ease(a.elapsed/GROUND_RISE_SECONDS);
}

/** Shared floor seat for the primary model in actor and world presentation. */
export const GROUND_PRIMARY_HEIGHT=2.4;
export function groundWeaponWeight(a:GroundPrimaryAction|undefined):number{
 if(!a?.point)return 0;
 // Lower the body before extending the held firearm. Retrieval starts at
 // the exact floor seat and follows the rising body rather than a free fall.
 if(a.kind==='retrieve'||a.kind==='placed')return 1;
 if(a.kind==='place')return ease((a.elapsed/GROUND_CONTACT_SECONDS-.18)/.82);
 return 1-ease(a.elapsed/GROUND_RISE_SECONDS);
}
