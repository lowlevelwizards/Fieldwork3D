/** Seeded fictional encounter props; never changes the player's purchased kit.
 * All sources use the existing light eligibility, geometry and replay fields. */
import type {Session,TeamActor} from './breach-game.ts';
import {outfitRoll} from './breach-enemy-outfit-profiles.ts';
import {headlampFitted,operatorLightFitted,operatorLightEmitting} from './equipment-weapon-light-operations.ts';
import {setEquipmentChoice,hasIssuedPrimary} from './equipment-loadouts.ts';
import {setWeaponAttachment} from './equipment-weapon-assemblies.ts';
import {mountedAccessorySeat} from './weapons/geometry/mounted-accessory-layout.ts';
export function issueNpcAmbientLight(a:TeamActor,seed:number){
 if(a.side!=='red'||!a.npcIdentity||!a.equipment||a.npcAmbientLight)return;
 const roll=outfitRoll(seed,a.id,'ambient-light');
 const casual=a.encounterRole==='occupant'||a.encounterRole==='target';
 const ordinary=a.npcIdentity.groupKind==='opportunists'||a.npcIdentity.groupKind==='fugitives';
 if(roll<(ordinary?.18:.34)){
  // A headlamp is a suspect-only visual prop, not a shop item.
  if(casual){a.npcHeadlamp=true;if(headlampFitted(a)){a.npcAmbientLight=true;return;}a.npcHeadlamp=false;}
  if(!hasIssuedPrimary(a.equipment)){a.equipment=setEquipmentChoice(a.equipment,'utility','utility-light');a.npcAmbientLight=true;return;}
  if(a.weaponConfiguration){
   const candidate=setWeaponAttachment(a.weaponConfiguration,'light','light-compact');
   if(mountedAccessorySeat(candidate,'light')){a.weaponConfiguration=candidate;a.npcAmbientLight=true;return;}
  }
  // Carried torch stays stowed while the primary occupies both hands.
  a.equipment=setEquipmentChoice(a.equipment,'utility','utility-light');a.npcAmbientLight=true;
 }
}
export function updateNpcAmbientLight(s:Session,a:TeamActor){
 if(a.side!=='red'||!a.npcAmbientLight||!s.site?.encounter)return;
 // No new scene sampling or targeting work. Context is the game's lighting mode.
 const wants=a.health>0&&!a.surrendered&&!a.restrained&&!a.droppedFlashlight&&
  (s.lightingMode==='night'||s.lightingMode==='blackout'||s.lightingMode==='emergency');
 if(a.weaponLightOn===wants)return;
 if(wants&&!operatorLightFitted(a))return;
 const before=operatorLightEmitting(a,s.seconds);a.weaponLightOn=wants;
 if(before!==operatorLightEmitting(a,s.seconds))s.illuminationRevision=(s.illuminationRevision??0)+1;
}
