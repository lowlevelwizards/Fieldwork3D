/** Replay R2: never derive forensic ballistics from expired visual tracers.
 * Captures every authoritative shot once at the 60 Hz recorder call-site,
 * independent of the 20 Hz visual film and the renderer's cosmetic cap.
 */
import type {Session,ShotEvent} from './breach-game.ts';
import type {WeaponId} from './breach-combat.ts';
import type {GlockAppearanceId} from './weapons/geometry/glock-family-silhouettes.ts';
import {FAMILY_PARTS} from './equipment-weapon-families.ts';
export type RecordedShot=ShotEvent & {
  recordedAt:number;weaponAtFire?:WeaponId;suppressedAtFire?:boolean;
  /** Explicit pistol at ignition, independently from the holstered primary. */
  secondaryWeaponAtFire?:GlockAppearanceId;
  receiverAtFire?:string;familyAtFire?:string;
  /** Visual preset caliber; firing mechanics remain class-based. */
  nominalCaliberAtFire?:string
};
const position=(p:{x:number;y:number})=>({x:p.x,y:p.y});
const nominalCaliber:Record<string,string>={
  stanag:'5.56×45 mm',ak762:'7.62×39 mm',ak545:'5.45×39 mm',
  hk762:'7.62×51 mm',hk556:'5.56×45 mm',hk9:'9×19 mm'
};

export class ReplayBallisticsRecorder{
  readonly shots:RecordedShot[]=[];
  private lastShotId=0;

  capture(s:Session):void{
    // Simulation IDs are monotonic. The transient live effects array can
    // expire a shot without removing the permanent history recorded here.
    const live=s.shots;
    if(!live.length||live[live.length-1].id<=this.lastShotId)return;
    // The live buffer is appended in monotonically increasing ID order.
    // Skip its already archived prefix without walking every old effect.
    let lo=0,hi=live.length;
    while(lo<hi){
      const mid=(lo+hi)>>>1;
      if(live[mid].id<=this.lastShotId)lo=mid+1;else hi=mid;
    }
    for(let i=lo;i<live.length;i++){
      const shot=live[i];
      const recordedAt=shot.firedAt??s.seconds-shot.age;
      const evidence=shot.ignitionEvidence;
      const shooter=evidence?undefined:s.operators.find(a=>a.id===shot.shooterId);
      // Old films can carry an explicit committed platform without a full
      // snapshot. Prefer that field to a later actor equipment selection.
      const recordedPlatform=shot.weapon==='carbine'||shot.weapon==='smg'||shot.weapon==='rifle'||shot.weapon==='shotgun'?shot.weapon:undefined;
      const changedPlatform=!!recordedPlatform&&!!shooter&&recordedPlatform!==shooter.weapon;
      const historicalConfig=changedPlatform?undefined:shooter?.weaponConfiguration;
      this.shots.push({
        ...shot,start:position(shot.start),end:position(shot.end),
        ...(shot.traceEnd?{traceEnd:Object.freeze({...shot.traceEnd})}:{}),
        ...(evidence?{ignitionEvidence:Object.freeze({...evidence})}:{}),
        weaponAtFire:evidence?.primaryPlatform??recordedPlatform??shooter?.weapon,
        secondaryWeaponAtFire:shot.secondaryWeapon,
        receiverAtFire:evidence?.receiver??historicalConfig?.build?.parts.receiver,
        familyAtFire:evidence?.family??historicalConfig?.build?.family,
        nominalCaliberAtFire:shot.secondaryWeapon?'9×19 mm':nominalCaliber[
          FAMILY_PARTS[evidence?.receiver??historicalConfig?.build?.parts.receiver??'']?.feed??''],
        suppressedAtFire:evidence?.suppressed??(!shot.secondaryWeapon&&
          historicalConfig?.slots.muzzle==='muzzle-suppressor'),
        recordedAt:Number.isFinite(recordedAt)?recordedAt:s.seconds
      });
      this.lastShotId=shot.id;
    }
  }

  /** Binary search into a time-bounded history without copying all shots. */
  between(start:number,end:number,actorId?:string):RecordedShot[]{
    const entries=this.shots;
    if(!entries.length||end<start)return [];
    let lo=0,hi=entries.length;
    while(lo<hi){
      const mid=(lo+hi)>>>1;
      if(entries[mid].recordedAt<start)lo=mid+1;else hi=mid;
    }
    const found:RecordedShot[]=[];
    for(let i=lo;i<entries.length&&entries[i].recordedAt<=end;i++){
      const shot=entries[i];
      if(!actorId||shot.shooterId===actorId)found.push(shot);
    }
    return found;
  }
}
