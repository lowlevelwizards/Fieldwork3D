/** WH3: identity projection over existing actor slots and world items.
 * No additional inventory, simulation tick or global mutable registry.
 * Campaign serials are supplied by deployment; generated actors use local
 * deterministic slot IDs. World object IDs are interaction handles, not
 * physical item identity (the same item can be placed more than once).
 */
import type {TeamActor,Session} from './breach-game.ts';
import {hasIssuedPrimary} from './equipment-loadouts.ts';
export type FirearmSlot='primary'|'secondary';
export function firearmIdentity(actor:Pick<TeamActor,'id'|'primaryFirearmId'|'secondaryFirearmId'>,slot:FirearmSlot):string{
 return (slot==='primary'?actor.primaryFirearmId:actor.secondaryFirearmId)??'mission:'+actor.id+':'+slot;
}
export function issuedFirearmIdentity(actor:TeamActor,slot:FirearmSlot):string|null{
 if(slot==='primary')return hasIssuedPrimary(actor.equipment)?firearmIdentity(actor,slot):null;
 return actor.equipment?.secondary?.weapon?firearmIdentity(actor,slot):null;
}
/** Read-only diagnostics over canonical existing custody. Retired interaction
 * handles are history, never a second physical item. */
export function firearmCustodyIssues(s:Pick<Session,'operators'|'droppedFirearms'>):string[]{
 const seen=new Set<string>(),issues:string[]=[];
 const claim=(id:string)=>{if(seen.has(id))issues.push('duplicate:'+id);else seen.add(id);};
 for(const item of s.droppedFirearms){
  if(item.status==='retrieved'||!item.physicalId)continue;
  claim(item.physicalId);
 }
 for(const actor of s.operators){
  const primary=issuedFirearmIdentity(actor,'primary');
  const released=actor.side==='red'&&s.droppedFirearms.some(w=>w.ownerId===actor.id&&!w.secondaryWeapon&&(w.status!=='retrieved'||w.id===actor.releasedWeaponId)&&(!w.physicalId||w.physicalId===primary));
  if(primary&&actor.groundedPrimaryId==null&&!released)claim(primary);
  const secondary=issuedFirearmIdentity(actor,'secondary');
  if(secondary)claim(secondary);
 }
 return issues;
}
