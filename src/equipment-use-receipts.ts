import type {BattleEvent} from './breach-combat.ts';

/** Descriptive mission evidence, not inventory authority or scoring.
 * Older journals need no migration and unrecorded actions are never inferred. */
export function equipmentUseReceipts(events:readonly BattleEvent[],actorIds:ReadonlySet<string>){
 const seen=new Set<number>();
 const counts=new Map<string,{id:string;kind:'spent'|'recovered'|'transferred';quantity:number}>();
 for(const event of events){
  const receipt=event.meta?.equipmentReceipt;
  if(!receipt||!event.actor||!actorIds.has(event.actor)||seen.has(event.id))continue;
  seen.add(event.id);
  const key=receipt.id+':'+receipt.kind;
  const old=counts.get(key);
  if(old)old.quantity++;
  else counts.set(key,{...receipt,quantity:1});
 }
 return [...counts.values()].sort((a,b)=>a.id.localeCompare(b.id)||a.kind.localeCompare(b.kind));
}
