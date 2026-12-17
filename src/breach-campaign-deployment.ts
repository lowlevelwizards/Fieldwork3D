import {operatorOpeningReadiness,recommendedOpeningReadiness} from './deployment-weapon-readiness.ts';
import {isOperationsCareer} from './operations-campaign-profile.ts';
import {hasIssuedPrimary} from './equipment-loadouts.ts';
import {campaignDutyPolicy,restrictedInjuryStage} from './campaign-personnel-readiness.ts';
/** Pure campaign-to-session bridge. No screen, DOM, persistence or renderer imports. */
import {initialArmorIntegrity} from './equipment-armor.ts';
import {applyPatrolDeploymentInventory,applyDeploymentInventory,limitDeployedFlashIssue,captureDeploymentInventory,applyCapturedDeploymentInventory,type DeploymentInventorySnapshot} from './equipment-deployment-snapshot.ts';
import {allocateFlashSupply} from './equipment-supply.ts';
import {personnelMedicalCompetency} from './campaign-personnel.ts';
import {tacticalSlotOperator,type CampaignState} from './campaign-state.ts';
import {team} from './breach-session-selectors.ts';
import type {Session} from './breach-game.ts';
/** Start routine, low-risk calls in the explicit patrol career holstered;
 * legacy careers, training and higher-risk deployments are unchanged. */
export function patrolStartsHolstered(campaign:CampaignState,session:Pick<Session,'started'|'site'>):boolean{
 return !session.started&&!session.site?.training&&campaign.rules?.template==='dispatch'&&
  !!campaign.dispatchCareerProfile&&recommendedOpeningReadiness(campaign.contracts.find(c=>c.id===campaign.activeContractId),true,true)==='holstered';
}
export function applyCampaignRosterToSession(session:Session,campaign:CampaignState,carryMode?:'unified'):void{
 session.manualCloseout=campaign.rules?.template==='dispatch'&&!session.site?.training;
 const contract=campaign.contracts.find(c=>c.id===campaign.activeContractId);
 session.squadExtractionRequired=isOperationsCareer(campaign)&&!session.site?.training;
 const duty=campaignDutyPolicy(campaign);
 const snapshots=new Map<string,DeploymentInventorySnapshot>();
 if(carryMode==='unified')for(const a of team(session)){
  const m=tacticalSlotOperator(campaign,a.id);
  if(m)snapshots.set(a.id,captureDeploymentInventory({...m,carryMode}));
 }
 for(const a of team(session)){
  // Dispatch begins with the existing defensive policy. Authored controls
  // remain authoritative after GO; military and training defaults are unchanged.
  if(session.manualCloseout&&!session.started&&a.firePolicy==='engage')a.firePolicy='return';
  const m=tacticalSlotOperator(campaign,a.id);
  if(m){
   a.name=m.callsign;a.skills={...m.skills};a.weapon=m.weapon;
   a.careerMedicalProficiency=personnelMedicalCompetency(m).proficiency;
   a.appearanceSeed=m.appearanceSeed;
   a.wardrobe=m.wardrobe;
   const snapshot=snapshots.get(a.id);
   const opening=!session.started&&!session.site?.training?operatorOpeningReadiness(contract,campaign.rules?.template==='dispatch',!!campaign.dispatchCareerProfile,m.id,m.loadout):undefined;
   a.openingReadiness=opening;
   if(snapshot)applyCapturedDeploymentInventory(a,snapshot,!hasIssuedPrimary(m.loadout)&&opening==='holstered');
   else if(!hasIssuedPrimary(m.loadout))applyPatrolDeploymentInventory(a,{...m,carryMode,startHolstered:opening==='holstered'});
   else applyDeploymentInventory(a,m);
   // Use the existing campaign serial, not a new tactical stock record.
   a.primaryFirearmId=hasIssuedPrimary(m.loadout)?m.weaponSerialId??null:null;
   a.primaryFirearmOriginId=hasIssuedPrimary(m.loadout)?a.id:null;
   a.secondaryFirearmId=m.loadout.secondary?.weapon?'mission:'+a.id+':secondary':null;
   const protection=initialArmorIntegrity(m.loadout);
   a.armorIntegrity=Math.min(protection.torso,m.armorCondition.torso);
   a.helmetIntegrity=Math.min(protection.head,m.armorCondition.head);
   if(duty){
    const stage=restrictedInjuryStage(m,duty);
    if(stage){a.injuryStage=Math.max(a.injuryStage,stage);a.health=Math.min(a.health,4-stage);}
    if(duty===true&&m.aftercare?.lasting)a.skills={...a.skills,handling:Math.max(.2,a.skills.handling*.92)};
   }else if(m.recoveryDays>0&&m.injuries>0){
    a.injuryStage=Math.max(a.injuryStage,Math.min(2,m.injuries));
    a.health=Math.min(a.health,4-a.injuryStage);
   }
  }
 }
 if(!session.started){
  const squad=team(session);
  const requested=squad.map(a=>a.flashCharges);
  const issued=allocateFlashSupply(requested,campaign.supplies.flash,
   requested.reduce((n,qty)=>n+qty,0));
  squad.forEach((a,i)=>{limitDeployedFlashIssue(a,issued[i]);});
  session.flashRemaining=issued.reduce((n,qty)=>n+qty,0);
 }
}
