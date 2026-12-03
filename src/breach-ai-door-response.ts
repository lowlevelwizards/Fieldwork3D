/** E4-B — small environmental response: a defender at the end of
 * a real retreat may close a reachable open hinged door. This module
 * decides whether to TRY; interaction and hinge physics still own success.
 */
import type {Pt,Door} from './breach-core.ts';
import {doorReachable} from './breach-door.ts';

export function retreatDoorClosureEligible(
 actor:Pt,door:Door,now:number,lastCloseAt:number,
 directContact:boolean,threat:Pt|null
):boolean{
 if(directContact||!Number.isFinite(now)||now-lastCloseAt<10||
    !door.open||door.kind==='sliding'||door.kind==='shutter'||
    door.latchBroken||door.wedged||door.heldBy||
    (door.openFraction??1)<.72||!doorReachable(actor,door))
  return false;
 if(threat){
  const center={x:(door.a.x+door.b.x)/2,y:(door.a.y+door.b.y)/2};
  const threatDistance=Math.hypot(threat.x-center.x,threat.y-center.y);
  // Do not reach into an opponent's immediate, known contact space.
  if(threatDistance<62)return false;
 }
 return true;
}

/** Routine occupants may close a recently used door while settling after a
 * real local journey. No blind door-spamming, no reopening locked geometry,
 * and no attempt while another actor is clearing the passage. */
export function routineDoorClosureEligible(actor:Pt,door:Door,
 now:number,lastCloseAt:number,nearbyActiveActors:readonly Pt[]):boolean{
 if(!retreatDoorClosureEligible(actor,door,now,lastCloseAt,
   false,null)||now-lastCloseAt<12)return false;
 const m={x:(door.a.x+door.b.x)/2,y:(door.a.y+door.b.y)/2};
 if(Math.hypot(actor.x-m.x,actor.y-m.y)>55)return false;
 if(door.locked||door.jammed)return false;
 if(nearbyActiveActors.some(p=>Math.hypot(p.x-m.x,p.y-m.y)<40))
   return false;
 return true;
}


/** IR5: a local door reaction is a fictional NPC commitment, never a query
 * of the hidden people beyond the leaf. The caller owns contact execution. */
import type {HeardEvidence} from './breach-sound-evidence.ts';
import type {NpcIdentity} from './breach-ai-identity.ts';
import {npcAreaResponseProfile,type Temperament} from './breach-ai-pressure-policy.ts';
import type {GroupRole} from './breach-ai-coordination.ts';
export type ContestedDoorChoice='brace'|'withdraw'|'open-withdraw'|'area';
export function contestedDoorChoice(actor:Pt,doors:readonly Door[],evidence:HeardEvidence,
 facts:{personality:Temperament;identity?:NpcIdentity;activeRole?:GroupRole|null;morale:number;
   suppression:number;ammunition:number;now:number;lastResponseAt:number}):
 {door:Door;choice:ContestedDoorChoice}|null{
 if(!['door','kick'].includes(evidence.kind)||evidence.intensity<.28||
    evidence.uncertainty>65||facts.now-evidence.at<0||facts.now-evidence.at>.5||
    facts.now-facts.lastResponseAt<7)return null;
 let selected:Door|null=null,best=Infinity,second=Infinity;
 for(const door of doors){
  if(door.kind==='shutter'||door.kind==='sliding'||door.pairedWith||
     door.operatingMode==='automatic'||door.operatingMode==='coupled'||
     !doorReachable(actor,door))continue;
  const center={x:(door.a.x+door.b.x)/2,y:(door.a.y+door.b.y)/2};
  const distance=Math.hypot(evidence.estimate.x-center.x,evidence.estimate.y-center.y);
  if(distance>Math.min(40,evidence.uncertainty+12))continue;
  if(distance<best){second=best;best=distance;selected=door;}
  else second=Math.min(second,distance);
 }
 // Ambiguous reports must not magically identify a particular door.
 if(!selected||second-best<8)return null;
 const profile=npcAreaResponseProfile(facts.personality,facts.identity,facts.activeRole);
 if(!profile.available)return null;
 if(facts.personality==='cautious'||facts.morale<.48||facts.suppression>.55)
  return {door:selected,choice:'withdraw'};
 if(profile.willingToBrace&&!selected.open&&!selected.latchBroken&&
    !selected.heldBy&&!selected.wedged&&!selected.jammed&&
    (selected.openFraction??0)<.04)
  return {door:selected,choice:'brace'};
 if(facts.ammunition>0&&profile.prefersArea)
  return {door:selected,choice:'area'};
 return {door:selected,choice:'open-withdraw'};
}
