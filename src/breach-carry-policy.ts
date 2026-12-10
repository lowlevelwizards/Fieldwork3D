/** A2.4 single deterministic, priority-ordered intent → visible carry policy.
 * Read-only: presentation AND muzzle/clearance use this decision. No clocks,
 * motor changes, target acquisition or shot authorization.
 */
import type {Handling,HandlingIntent} from './breach-weapon-pose.ts';
import type {WeaponId} from './breach-combat.ts';
export type CarryReason='hard-clearance'|'squeeze'|'hands-busy'|
 'close-contact'|'aim'|'watch'|'threshold-stack'|'door-entry'|
 'friendly-courtesy'|'moving'|'hold';
export type CarryFacts={aim:number;moving:number;obstruction:boolean;
 friendlyNear:boolean;friendlyAhead?:boolean;intent?:HandlingIntent;
 threatRange?:number|null;weapon?:WeaponId};
export type CarryChoice={handling:Handling;reason:CarryReason;urgent:boolean};
export function chooseCarry(f:CarryFacts):CarryChoice{
 const pick=(handling:Handling,reason:CarryReason,
  urgent=false):CarryChoice=>({handling,reason,urgent});
 if(f.obstruction)return pick('short','hard-clearance',true);
 if(f.intent==='squeeze')return pick('short','squeeze',true);
 if(f.intent==='run'||f.intent==='traverse'||
    f.intent==='reload'||f.intent==='treat')
  return pick('low','hands-busy',true);
 // A real acquired target (or a legacy explicit shot-geometry caller)
 // owns active aim; passive anticipation is not active aim.
 const active=f.intent===undefined||f.intent==='engage';
 const near=f.weapon==='shotgun'?86:f.weapon==='smg'?100:74;
 if(active&&f.threatRange!=null&&f.threatRange<=near&&f.aim>=.34)
  return pick('point','close-contact',true);
 if(active&&f.aim>=.82)return pick('ads','aim',true);
 if(active&&f.aim>=.20)return pick('point','aim',true);
 if(f.intent==='stack'&&f.friendlyAhead)
  return pick('high','threshold-stack',true);
 if(f.friendlyAhead)return pick('low','friendly-courtesy',true);
 if(f.intent==='stack'||f.intent==='door')
  return pick('ready','door-entry');
 if(f.intent==='look')return pick('ready','watch');
 if(f.intent==='pie'||f.intent==='entry')
  return pick('high','watch');
 if(f.friendlyNear)return pick('low','friendly-courtesy');
 if(f.moving>.32)return pick('low','moving');
 // No-context geometry callers retain their legacy neutral source.
 return pick(f.intent===undefined?'ready':'low','hold');
}
