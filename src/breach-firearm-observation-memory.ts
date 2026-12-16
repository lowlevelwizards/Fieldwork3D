/** Live squad observation memory. A remembered firearm is a copied observation,
 * not a pointer into a moving/retrieved world object. No render-time writes,
 * no full-view grants and no historical replay fallback to live memory.
 */
import type {Pt} from './breach-core.ts';
import type {DroppedFirearm} from './breach-suspect-weapons.ts';
export type FirearmMemory=Map<number,DroppedFirearm>;
type Sight=(p:Pt)=>boolean;
const samePlace=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y)<.25;
export function observeFirearmMemory(memory:FirearmMemory,
 items:readonly DroppedFirearm[],observed:Sight):void{
 const active=new Map(items.filter(item=>item.status!=='retrieved').map(item=>[item.id,item]));
 for(const [id,prior] of memory){
  const current=active.get(id);
  // Negative observation is evidence only at the OLD location.
  if((!current||!samePlace(current.p,prior.p))&&observed(prior.p))memory.delete(id);
 }
 for(const item of active.values()){
  if(!observed(item.p))continue;
  const prior=memory.get(item.id);
  if(prior&&samePlace(prior.p,item.p)&&prior.status===item.status&&
    prior.heading===item.heading&&prior.temporaryPlacement===item.temporaryPlacement&&
    prior.secondaryWeapon===item.secondaryWeapon)continue;
  memory.set(item.id,structuredClone(item));
 }
}
/** Rendering can show current direct evidence before the next journal tick.
 * Otherwise only previously observed position/status can be drawn. */
export function projectLiveFirearms(items:readonly DroppedFirearm[],
 memory:ReadonlyMap<number,DroppedFirearm>|undefined,
 directlyVisible:(item:DroppedFirearm)=>boolean):DroppedFirearm[]{
 const result=new Map<number,DroppedFirearm>(memory);
 for(const item of items){
  if(item.status!=='retrieved'&&directlyVisible(item))result.set(item.id,item);
 }
 return [...result.values()];
}
