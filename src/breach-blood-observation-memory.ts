import type {ImpactMark} from './breach-game.ts';
import type {Pt} from './breach-core.ts';
import {BLOOD_MARK_LIMIT} from './breach-effects.ts';
export type BloodObservationMemory=Map<number,ImpactMark>;
export const isGroundBlood=(mark:ImpactMark)=>mark.surface==='blood'&&!mark.actorMarkId;
/** Observe the actual stain, not the fact that its ground cell was visited
 * earlier. Unseen additions, merges and removals never change the record. */
export function observeBloodMemory(memory:BloodObservationMemory,
 marks:readonly ImpactMark[],visible:(p:Pt)=>boolean):void{
 const active=new Map(marks.filter(isGroundBlood).map(mark=>[mark.id,mark]));
 for(const [id,mark] of memory)
  if(!active.has(id)&&visible(mark.p))memory.delete(id);
 for(const mark of active.values()){
  if(!visible(mark.p))continue;
  const prior=memory.get(mark.id);
  if(prior&&prior.bloodKind===mark.bloodKind&&prior.bloodAmount===mark.bloodAmount&&
    prior.p.x===mark.p.x&&prior.p.y===mark.p.y)continue;
  memory.set(mark.id,structuredClone(mark));
 }
 while(memory.size>BLOOD_MARK_LIMIT)memory.delete(memory.keys().next().value!);
}
/** Direct live evidence can be drawn immediately; all other blood must
 * come from the observed snapshots. Non-blood disclosure is unchanged. */
export function projectGroundBlood(marks:readonly ImpactMark[],
 memory:ReadonlyMap<number,ImpactMark>|undefined,
 visible?:(mark:ImpactMark)=>boolean):ImpactMark[]{
 const blood=new Map<number,ImpactMark>(memory);
 if(visible)for(const mark of marks)
  if(isGroundBlood(mark)&&visible(mark))blood.set(mark.id,mark);
 const retained=[...blood.values()].slice(-BLOOD_MARK_LIMIT);
 return [...marks.filter(mark=>!isGroundBlood(mark)),...retained];
}
