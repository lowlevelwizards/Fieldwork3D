import {refreshCarriedBurden} from './equipment-carried-burden.ts';
/** L1.4 unscored practice kit. Does not mutate Campaign roster,
 * purchase attachments, change firearms, or alter historical K1 trial IDs.
 * Training setup is the only caller; retry reissues the same deterministic kit.
 */
import {initialEquipmentLoadout,setEquipmentChoice,setNightVision} from './equipment-loadouts.ts';
import {initialWardrobe} from './operator-wardrobe-data.ts';
import {isFieldHelmet,readHelmetField} from './operator-helmet-field-policy.ts';
import {freshQuickPower} from './equipment-operation-environment.ts';
import {TRIALS} from './training/training-trials.ts';
import type {TrainingConfig} from './training/training-courses.ts';
import type {Session} from './breach-game.ts';
import {setWeaponAttachment,weaponAttachmentAllowed}
 from './equipment-weapon-assemblies.ts';
import {fittedWeaponLight} from './equipment-weapon-light-operations.ts';
import {physicalAttachmentFitOptions}
 from './weapons/geometry/weapon-physical-mount-fit.ts';
export function issuePracticeFlashlightKit(session:Session):number{
 if(!session.site?.training||session.site.trainingTrial)return 0;
 let issued=0;
 for(const actor of session.operators){
  if(actor.side!=='blue'||actor.health<=0||!actor.weaponConfiguration)continue;
  const config=actor.weaponConfiguration;
  if(!fittedWeaponLight(actor)&&
    (!weaponAttachmentAllowed(config,'light','light-compact')||
     (config.build&&
      !physicalAttachmentFitOptions(config,'light-compact').feasible)))continue;
  if(!fittedWeaponLight(actor))
   actor.weaponConfiguration=setWeaponAttachment(config,'light','light-compact');
  if(!fittedWeaponLight(actor))continue;
  actor.weaponLightOn=false; // explicit light discipline on entering practice
  issued++;
 }
 return issued;
}

/** Local practice issue; scored courses may use only their authored kit.
 * Never writes the saved roster. Old course IDs retain their exact behavior. */
export function issuePracticeNightKit(session:Session,requested:TrainingConfig['lightKit']):number{
 if(!session.site?.training)return 0;
 const trial=session.site.trainingTrial;
 const kit=trial?TRIALS[trial.id]?.lightKit:requested;
 if(!kit||kit==='current')return 0;
 session.sitePower=freshQuickPower(session.site,session.lightingMode);
 let issued=0;
 for(const a of session.operators){
  if(a.side!=='blue'||a.health<=0)continue;
  let equipment=a.equipment??initialEquipmentLoadout(a.weapon);
  if(kit==='nvg'||kit==='dual-nvg'){
   equipment=setNightVision(setEquipmentChoice(equipment,'head','head-helmet'),kit==='nvg'?'monocular':'dual-tube');
   const wardrobe=a.wardrobe??initialWardrobe();
   const shell=wardrobe.styles.headwear??'ach';
   a.wardrobe={...wardrobe,styles:{...wardrobe.styles,headwear:isFieldHelmet(shell)?shell:'ach'},
    helmetField:{...readHelmetField(wardrobe.helmetField),shroud:true}};
   a.nvgDeployed=false;
  }else {
   if(kit==='flashlight'&&a.weaponConfiguration&&!fittedWeaponLight(a)){
    const cfg=a.weaponConfiguration;
    if(weaponAttachmentAllowed(cfg,'light','light-compact')&&(!cfg.build||physicalAttachmentFitOptions(cfg,'light-compact').feasible))
     a.weaponConfiguration=setWeaponAttachment(cfg,'light','light-compact');
   }
   if(kit==='portable'||!fittedWeaponLight(a)){
    if(kit==='portable'&&a.weaponConfiguration)
     a.weaponConfiguration=setWeaponAttachment(a.weaponConfiguration,'light','light-none');
    equipment=setEquipmentChoice(equipment,'utility','utility-light');
   }
  }
  a.equipment=equipment;
  a.weaponLightOn=false;
  refreshCarriedBurden(a);
  issued++;
 }
 session.illuminationRevision=(session.illuminationRevision??0)+1;
 return issued;
}
