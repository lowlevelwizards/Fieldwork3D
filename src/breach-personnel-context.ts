/** Read-only selection for the game UI. Both palette and dispatcher use
 * these candidates; the authored and GO order owners still revalidate.
 */
import type {Pt} from './breach-core.ts';
import type {TeamActor} from './breach-game.ts';
import {PHYSICAL_CONTACT_PROFILES} from './breach-physical-contact-episode.ts';
import {SUSPECT_CHALLENGE_RANGE,SUSPECT_ESCORT_VOICE_RANGE} from './breach-suspect-compliance.ts';
export type SuspectCommand='challenge'|'restrain'|'search'|'escort'|'stop';
type Suspect=Pick<TeamActor,'id'|'health'|'p'|'surrendered'|'restrained'|'suspectSearched'|'escortLeaderId'>;
type Lane=(from:Pt,to:Pt,radius:number)=>boolean;
export function nearestSuspectContext<T extends Suspect>(
 people:readonly T[],actor:{id:string;p:Pt},end:Pt,action:SuspectCommand,
 observed:(p:T)=>boolean,lane:Lane
):T|null{
 const voice=action==='challenge'||action==='escort'||action==='stop';
 const max=action==='challenge'?SUSPECT_CHALLENGE_RANGE:voice?SUSPECT_ESCORT_VOICE_RANGE:
  PHYSICAL_CONTACT_PROFILES[action==='restrain'?'restrain-suspect':'search-suspect'].approachLimit;
 const select=(from:Pt)=>{
  let candidate:T|null=null,best=Infinity;
  for(const person of people){
   if(!(person.health>0))continue;
   const eligible=action==='challenge'?!person.surrendered:
    !!person.surrendered&&(action==='restrain'?!person.restrained:
    action==='search'?person.restrained===true&&!person.suspectSearched:
    action==='escort'?person.escortLeaderId!==actor.id:!!person.escortLeaderId);
   if(!eligible||action!=='stop'&&!observed(person))continue;
   const distance=Math.hypot(from.x-person.p.x,from.y-person.p.y);
   if(!Number.isFinite(distance)||distance>max||distance>=best||
     !lane(from,person.p,action==='search'?5.5:1.5))continue;
   best=distance;candidate=person;
  }
  return candidate;
 };
 return voice?select(actor.p)??select(end):select(end);
}
