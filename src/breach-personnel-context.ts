import {SUSPECT_PUSH_RANGE} from './breach-close-contact.ts';
/** Read-only selection for the game UI. Both palette and dispatcher use
 * these candidates; the authored and GO order owners still revalidate.
 */
import type {Pt} from './breach-core.ts';
import type {TeamActor} from './breach-game.ts';
import {assessTacticalAction} from './breach-action-assessment.ts';
import {PHYSICAL_CONTACT_PROFILES} from './breach-physical-contact-episode.ts';
import {SUSPECT_CHALLENGE_RANGE,SUSPECT_ESCORT_VOICE_RANGE} from './breach-suspect-compliance.ts';
export type SuspectCommand='challenge'|'push'|'restrain'|'search'|'escort'|'stop'|'approach';
type Suspect=Pick<TeamActor,'id'|'health'|'p'|'surrendered'|'restrained'|'suspectSearched'|'escortLeaderId'>;
type Lane=(from:Pt,to:Pt,radius:number)=>boolean;
export function nearestSuspectContext<T extends Suspect>(
 people:readonly T[],actor:{id:string;p:Pt},end:Pt,action:SuspectCommand,
 observed:(p:T)=>boolean,lane:Lane,voiceLane?:(from:Pt,to:Pt)=>boolean
):T|null{
 const voice=action==='challenge'||action==='escort'||action==='stop'||action==='approach';
 const max=action==='push'?SUSPECT_PUSH_RANGE:action==='challenge'?SUSPECT_CHALLENGE_RANGE:voice?SUSPECT_ESCORT_VOICE_RANGE:
  PHYSICAL_CONTACT_PROFILES[action==='restrain'?'restrain-suspect':'search-suspect'].approachLimit;
 const interaction=action==='push'?'push-suspect':action==='challenge'?'challenge-suspect':action==='restrain'?'restrain-suspect':
  action==='search'?'search-suspect':action==='escort'?'escort-suspect':action==='approach'?'approach-suspect':'stop-escorting-suspect';
 const select=(from:Pt)=>{
  let candidate:T|null=null,best=Infinity;
  for(const person of people){
   if(!(person.health>0))continue;
   const eligible=action==='challenge'||action==='push'?!person.surrendered:
    !!person.surrendered&&(action==='restrain'?!person.restrained:
    action==='search'?person.restrained===true&&!person.suspectSearched:
    action==='escort'?person.escortLeaderId!==actor.id:action==='approach'?Math.hypot(from.x-person.p.x,from.y-person.p.y)>30:!!person.escortLeaderId);
   if(!eligible)continue;
   const distance=Math.hypot(from.x-person.p.x,from.y-person.p.y);
   if(distance>max||distance>=best||!assessTacticalAction({
    action:interaction,phase:'selection',actorAvailable:true,targetAvailable:true,domainEligible:eligible,
    requireObserved:action!=='stop',observed:action==='stop'||observed(person),distance,maximumRange:max,
    unobstructed:action==='challenge'&&voiceLane?voiceLane(from,person.p):lane(from,person.p,action==='search'?5.5:1.5)
   }).allowed)continue;
   best=distance;candidate=person;
  }
  return candidate;
 };
 return voice||action==='push'?select(actor.p)??select(end):select(end);
}
