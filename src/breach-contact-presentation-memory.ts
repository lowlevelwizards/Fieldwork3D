/** Live display memory is separate from the historical intelligence ledger.
 * It cannot grant target eligibility or report an unseen change of health.
 */
import type {Pt} from './breach-core.ts';
import type {KnownContact,Session} from './breach-game.ts';
export type ContactMemory=Map<string,KnownContact>;
export function recordContactPosition(memory:ContactMemory,id:string,p:Pt,at:number):void{
 memory.set(id,{p:{...p},at,status:'seen'});
}
export function reconcileContactPositions(memory:ContactMemory,
 subjects:readonly {id:string;p:Pt}[],observed:(p:Pt)=>boolean,at:number):void{
 const subjectsById=new Map(subjects.map(subject=>[subject.id,subject]));
 for(const [id,prior] of memory){
  // Allow a person-sized tolerance. A sighting on this same tick wins.
  if(prior.at===at)continue;
  const current=subjectsById.get(id);
  if((!current||Math.hypot(current.p.x-prior.p.x,current.p.y-prior.p.y)>12)&&
    observed(prior.p))memory.delete(id);
 }
}
export function liveContactPresentation(s:Pick<Session,'known'|'contactMemory'|'seconds'>,id:string):KnownContact|null{
 const seen=s.contactMemory?.get(id);
 const heard=s.known.get(id);
 // A newer approximate noise is not a correction to a precise remembered
 // position. It can still be shown for a contact with no remaining sighting.
 if(seen)return seen;
 if(heard?.status==='heard'&&s.seconds-heard.at<25)return heard;
 return null;
}
