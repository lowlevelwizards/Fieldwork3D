/** WH4: explicit item transfer for the fictional tactical simulation.
 * Existing contact order owns timing, movement, visibility and reach.
 * No synthesized reserve, model substitution, or second mutable stock ledger.
 */
import type {Session,TeamActor} from './breach-game.ts';
import type {DroppedFirearm} from './breach-suspect-weapons.ts';
import {hasIssuedPrimary,syncPrimaryWeapon,initialEquipmentLoadout} from './equipment-loadouts.ts';
import {validFamilyBuild} from './equipment-weapon-families.ts';
import {liveMagazineCapacity} from './arsenal/live-magazine-capacity.ts';
import {carriedMagazineFits,droppedPrimaryCapacity,restorePrimaryAmmo} from './breach-primary-ammo.ts';
import {shieldIsHeld} from './breach-shield-state.ts';
import {refreshCarriedBurden} from './equipment-carried-burden.ts';
import {initialSecondarySwitch} from './secondary-switching.ts';
import {sweptBodyClear} from './breach-navigation.ts';
import {sessionWorldGeometry} from './breach-world-context.ts';
import {firearmIdentity} from './breach-firearm-identity.ts';
export function canEquipDroppedPrimary(a:TeamActor,item:DroppedFirearm):boolean{
 if(a.side!=='blue'||a.health<=0||a.surrendered||a.carryingId||shieldIsHeld(a.shieldState)||
    item.status!=='loose'||item.secondaryWeapon||!item.weaponConfiguration?.build||
    !validFamilyBuild(item.weaponConfiguration.build,item.weapon)||item.weaponConfiguration.weapon!==item.weapon)return false;
 // Own primary uses the existing RETRIEVE path, including legacy placement.
 if(a.groundedPrimaryId===item.id&&item.ownerId===a.id)return false;
 // Set down an occupied primary explicitly. Never silently overwrite it.
 if(hasIssuedPrimary(a.equipment)&&a.groundedPrimaryId==null)return false;
 // Until a mixed-carrier model exists, foreign pickup is restricted to an
 // empty slot or a grounded slot with compatible spares.
 if(!Number.isInteger(item.loadedRounds)||item.loadedRounds<0||
    item.loadedRounds>droppedPrimaryCapacity(item)||
    typeof item.magazineId!=='string'||!item.magazineId||
    a.spareMagazines.some(m=>m.id===item.magazineId))return false;
 // One carried feed at a time. Different bodies and magazine lengths can
 // share an authored feed; different feeds must not consume the carried kit.
 if((a.reserve>0||a.spareMagazines.length)&&!carriedMagazineFits(a,item))return false;
 // A legacy round counter has no physical spare to transfer to a new size.
 if(a.weapon!=='shotgun'&&a.reserve>0&&!a.spareMagazines.length&&
    (a.unifiedCarry||liveMagazineCapacity(a.weapon,a.weaponConfiguration)!==
      liveMagazineCapacity(item.weapon,item.weaponConfiguration)))return false;
 return true;
}
export function equipDroppedPrimary(s:Session,a:TeamActor,item:DroppedFirearm):boolean{
 if(!s.droppedFirearms.includes(item)||!canEquipDroppedPrimary(a,item)||
    a.reload>0||a.secondaryReload||Math.hypot(a.p.x-item.p.x,a.p.y-item.p.y)>34||
    !sweptBodyClear(a.p,item.p,s.doors,1.5,sessionWorldGeometry(s)))return false;
 const physicalId=item.physicalId??firearmIdentity({id:item.ownerId},'primary');
 const config=structuredClone(item.weaponConfiguration!);
 const kit=syncPrimaryWeapon(a.equipment??initialEquipmentLoadout(null),item.weapon);
 // Commit once after all validation. The retired handle is replay history.
 restorePrimaryAmmo(a,item,false);
 a.equipment=kit;a.weapon=item.weapon;a.weaponConfiguration=config;
 a.primaryFirearmId=physicalId;
 a.primaryFirearmOriginId=item.originOwnerId??item.ownerId;
 a.groundedPrimaryId=null;a.primaryPlacement=undefined;
 a.retentionTransition=undefined;a.retentionHolstering=false;
 a.secondarySwitch=initialSecondarySwitch();a.secondaryReload=null;
 a.weaponLightOn=false;a.laserOn=false;a.aim=0;a.velocity=0;
 item.physicalId=physicalId;item.status='retrieved';item.securedById=undefined;
 refreshCarriedBurden(a);
 return true;
}
