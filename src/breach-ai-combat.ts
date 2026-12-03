/** Small, explicit combat response from observable tactical facts only. */
import {npcPressurePolicy,npcAreaResponseProfile,type Temperament} from './breach-ai-pressure-policy.ts';
export type CombatAction='engage'|'reposition'|'reload'|'hold'|'withdraw'|'investigate';
export type CombatContext={visible:boolean;remembered:boolean;laneClear:boolean;
 ammunition:number;suppression:number;morale:number;
 temperament?:Temperament};
/** Personality changes thresholds, never awareness or fire-lane legality. */
export function chooseCombatAction(s:CombatContext):CombatAction{
 if(!s.visible)return s.remembered?'investigate':'hold';
 const {contactWithdraw:retreatPressure,contactMorale:retreatMorale,contactHold:holdPressure}=npcPressurePolicy(s.temperament);
 if(s.suppression>retreatPressure&&s.morale<retreatMorale)
  return 'withdraw';
 if(s.ammunition<=0)return 'reload';
 // Real danger outranks searching for a better muzzle lane. Otherwise a
 // heavily suppressed actor repeatedly steps out of cover just to fire.
 if(s.suppression>holdPressure)return 'hold';
 if(!s.laneClear)return 'reposition';
 return 'engage';
}

/** IR6/7: an area action consumes only recorded perception, not the
 * live location of an occluded character. No new target ID or aim order. */
import type {ActorAwareness} from './breach-awareness.ts';
import type {NpcIdentity} from './breach-ai-identity.ts';
import type {Pt} from './breach-core.ts';
import type {GroupRole} from './breach-ai-coordination.ts';
export type AreaResponseFacts={
 awareness:ActorAwareness;now:number;exhaustedAt:number;
 personality:Temperament;identity?:NpcIdentity;activeRole?:GroupRole|null;
 morale:number;suppression:number;ammunition:number;visible:boolean;
};
export function rememberedAreaResponse(f:AreaResponseFacts):Pt|null{
 if(f.visible||f.ammunition<=0||f.morale<.35||f.suppression>.72||
    !Number.isFinite(f.now)||!f.awareness)return null;
 const profile=npcAreaResponseProfile(f.personality,f.identity,f.activeRole);
 if(!profile.available||profile.persistence<=0)return null;
 let newest:ActorAwareness['contacts'][string]|null=null;
 for(const belief of Object.values(f.awareness.contacts)){
  const age=f.now-belief.lastAt;
  if(belief.source!=='visual'||belief.lastSeenAt===null||
     belief.lastAt<=f.exhaustedAt||age<profile.delay||age>profile.persistence||
     belief.confidence<.7||belief.uncertainty>40||
     !Number.isFinite(belief.estimate.x)||!Number.isFinite(belief.estimate.y))continue;
  if(!newest||belief.lastAt>newest.lastAt)newest=belief;
 }
 return newest?{...newest.estimate}:null;
}
