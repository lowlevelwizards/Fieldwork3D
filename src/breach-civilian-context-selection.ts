/** EQA3.7: shared read-only eligibility for the tactical civilian palette
 * and the command dispatcher. Authoritative GO-time orders still recheck
 * physical reach; this does not mutate civilian state or reveal hidden actors.
 */
import {assessTacticalAction} from './breach-action-assessment.ts';
import type {Pt} from './breach-core.ts';
import type {CivilianActor} from './breach-civilian-types.ts';

import {PHYSICAL_CONTACT_PROFILES} from './breach-physical-contact-episode.ts';
export const CIVILIAN_VOICE_RANGE=150;
export type CivilianCommand='secure'|'follow'|'restrain'|'stop-following'|'evacuate'|'approach'|'down'|'reassure'|'unrestrain';
export const civilianVoiceCommand=(action:CivilianCommand)=>action!=='secure'&&action!=='restrain'&&action!=='unrestrain';
export function civilianInteraction(action:CivilianCommand):import('./breach-action-assessment.ts').TacticalInteraction{
 return ({secure:'secure-civilian',follow:'follow-civilian',restrain:'restrain-civilian','stop-following':'stop-following-civilian',evacuate:'evacuate-civilian',approach:'approach-civilian',down:'down-civilian',reassure:'reassure-civilian',unrestrain:'unrestrain-civilian'} as const)[action];
}
type CommandPerson=Pick<CivilianActor,'p'|'health'|'state'|'rescueTarget'|'restrained'>&
 Partial<Pick<CivilianActor,'following'|'carriedById'|'injuryStage'|'directedMovement'|'orderedDown'|'fear'>>;
/** Shared domain eligibility at selection, authoring and GO. No geometry,
 * disclosure, or completion authority lives here. */
export function civilianCommandEligible(person:CommandPerson,action:CivilianCommand,
 missionStage:string,actorId?:string):boolean{
 if(!(person.health>0)||person.state==='incapacitated'||(person.injuryStage??0)>=3||person.carriedById)return false;
 const following=!!person.following&&person.state==='escorted';
 switch(action){
 case 'stop-following':return following||!!person.directedMovement;
 case 'evacuate':return !person.restrained&&!person.directedMovement&&(person.state==='compliant'||person.state==='escorted')&&(!person.rescueTarget||missionStage==='extract');
 case 'approach':return !person.directedMovement&&(person.state==='compliant'||person.state==='escorted');
 case 'reassure':return (person.fear??0)>.25||(!person.restrained&&person.state!=='compliant'&&person.state!=='escorted');
 case 'unrestrain':return person.restrained===true;
 case 'down':return !person.orderedDown&&!person.restrained&&!following&&!person.directedMovement;
 case 'follow':return (!actorId||!following||person.following!==actorId)&&
  (person.state==='compliant'||person.state==='escorted'||person.rescueTarget&&missionStage==='extract');
 case 'restrain':return person.state==='compliant'&&!person.restrained&&!person.rescueTarget;
 case 'secure':return person.state!=='compliant'&&person.state!=='escorted';
 }
}
export function civilianCommandRange(action:CivilianCommand):number{
 return civilianVoiceCommand(action)?CIVILIAN_VOICE_RANGE:
 PHYSICAL_CONTACT_PROFILES[action==='restrain'||action==='unrestrain'?'restrain-civilian':'secure-civilian'].approachLimit;
}
/** A stable, eligible candidate. Immediate voice commands may select from
 * the live position before considering the authored route endpoint. */
export function nearestContextCivilian<T extends CommandPerson>(
  civilians:readonly T[],from:Pt,action:CivilianCommand,missionStage:string,
  disclosed:(p:Pt)=>boolean,
  physicalContact:(from:Pt,to:Pt,person:T)=>boolean,actorId?:string,liveFrom?:Pt
):T|null{
  if(liveFrom&&civilianVoiceCommand(action)){
    const immediate=nearestContextCivilian(civilians,liveFrom,action,missionStage,disclosed,physicalContact,actorId);
    if(immediate)return immediate;
  }
  const maximumRange=civilianCommandRange(action);
  let nearest:T|null=null,best=Infinity;
  for(const person of civilians){
    if(!civilianCommandEligible(person,action,missionStage,actorId))continue;
    const distance=Math.hypot(from.x-person.p.x,from.y-person.p.y);
    const knownEscort=!!person.following&&person.state==='escorted';
    if(distance>=best||distance>maximumRange)continue;
    const requireObserved=distance>28&&action!=='stop-following'&&
      !(action==='follow'&&knownEscort);
    const interaction=civilianInteraction(action);
    if(!assessTacticalAction({
      action:interaction,phase:'selection',
      actorAvailable:true,targetAvailable:true,domainEligible:true,
      requireObserved,observed:!requireObserved||disclosed(person.p),
      distance,maximumRange,
      unobstructed:physicalContact(from,person.p,person)
    }).allowed)continue;
    nearest=person;best=distance;
  }
  return nearest;
}
