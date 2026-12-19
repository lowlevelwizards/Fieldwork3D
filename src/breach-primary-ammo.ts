/** Shared game inventory rules for the magazine currently fitted and the
 * actual spares in the carrier. The catalog describes fit, not round counts.
 */
import {liveMagazineCapacity} from './arsenal/live-magazine-capacity.ts';
import {FAMILY_PARTS} from './equipment-weapon-families.ts';
import {reserveRounds,validMagazineCapacity,type MagazineItem} from './breach-magazines.ts';
import type {TeamActor} from './breach-game.ts';
import type {DroppedFirearm} from './breach-suspect-weapons.ts';
type Primary=Pick<TeamActor,'weapon'|'weaponConfiguration'>;
export function insertedPrimaryCapacity(a:Primary&Pick<TeamActor,'insertedMagazineCapacity'>):number{
 return a.weapon!=='shotgun'&&validMagazineCapacity(a.insertedMagazineCapacity)?
  a.insertedMagazineCapacity:liveMagazineCapacity(a.weapon,a.weaponConfiguration);
}
export function carriedMagazineFits(from:Primary,to:Primary):boolean{
 if(from.weapon==='shotgun'||to.weapon==='shotgun')return from.weapon===to.weapon;
 const current=FAMILY_PARTS[from.weaponConfiguration?.build?.parts.magazine??'']?.feed;
 const next=FAMILY_PARTS[to.weaponConfiguration?.build?.parts.magazine??'']?.feed;
 // Unknown legacy catalog builds cannot be certified against another receiver.
 return !!current&&current===next;
}
export function droppedPrimaryCapacity(item:DroppedFirearm):number{
 return item.weapon!=='shotgun'&&validMagazineCapacity(item.magazineCapacity)?
  item.magazineCapacity:liveMagazineCapacity(item.weapon,item.weaponConfiguration);
}
/** Ground transfers never move carrier stock. For old own-primary drops
 * lacking a carrier flag, the physical carried records win over the old
 * bundled counter. Legacy saves with no records may still use that counter.
 */
export function restorePrimaryAmmo(a:TeamActor,item:DroppedFirearm,own:boolean):void{
 const oldCapacity=liveMagazineCapacity(a.weapon,a.weaponConfiguration);
 const newCapacity=liveMagazineCapacity(item.weapon,item.weaponConfiguration);
 const installed=droppedPrimaryCapacity(item);
 a.magazine=item.loadedRounds;
 a.insertedMagazineId=item.magazineId;
 a.insertedMagazineCapacity=installed===newCapacity?undefined:installed;
 if(item.weapon!=='shotgun'&&a.spareMagazines.length){
  a.spareMagazines=a.spareMagazines.map((m):MagazineItem=>{
   const capacity=validMagazineCapacity(m.capacity)?m.capacity:oldCapacity;
   if(m.weapon===item.weapon&&(m.capacity??newCapacity)===capacity)return m;
   return {...m,weapon:item.weapon,
    capacity:capacity===newCapacity?undefined:capacity};
  });
  a.reserve=reserveRounds(a.spareMagazines);
 }else if(own&&!item.reserveWithCarrier&&!a.unifiedCarry&&a.reserve===0){
  a.reserve=item.reserveRounds;
 }
}
