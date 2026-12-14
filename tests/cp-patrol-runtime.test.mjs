import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession,beginReload} from '../src/breach-game.ts';
import {team} from '../src/breach-session-selectors.ts';
import {prepareDispatchPatrolKit} from '../src/dispatch-patrol-kit.ts';
import {applyPatrolDeploymentInventory} from '../src/equipment-deployment-snapshot.ts';
import {prepareHandsFree} from '../src/breach-weapon-retention-live.ts';
import {prepareGroundedPrimary} from '../src/breach-grounded-primary.ts';
import {planSwitchWeaponAt} from '../src/breach-plan-utility-commands.ts';
import {carriedEquipmentSummary} from '../src/equipment-carried-burden.ts';
test('CP1 tactical issue has only a pistol and cannot create a grounded long gun',()=>{
 const s=newSession(),a=team(s)[0],kit=prepareDispatchPatrolKit(a.id);
 applyPatrolDeploymentInventory(a,{id:a.id,...kit});
 assert.equal(a.equipment.slots.primary,'primary-none');
 assert.equal(a.weaponConfiguration,undefined);assert.equal(a.magazine,0);assert.equal(a.reserve,0);
 assert.equal(a.insertedMagazineId,'');assert.deepEqual(a.spareMagazines,[]);
 assert.deepEqual(a.secondarySwitch,{active:'secondary',desired:'secondary',fraction:1});
 assert.equal(beginReload(s,a),false);assert.equal(planSwitchWeaponAt(s,a.id,'primary'),false);
 const count=s.droppedFirearms.length;
 assert.equal(prepareGroundedPrimary(s,a,1),true);assert.equal(s.droppedFirearms.length,count);
 assert.equal(prepareHandsFree(a,.1,s),false);assert.equal(a.retentionHolstering,true);
 for(let i=0;i<60&&a.secondarySwitch.fraction>0;i++)prepareHandsFree(a,1/60,s);
 assert.equal(a.secondarySwitch.active,'holstered');
 assert.equal(prepareHandsFree(a,.1,s),true);
 assert.equal(s.droppedFirearms.length,count);
 assert.equal(carriedEquipmentSummary(a.equipment,undefined,{magazine:12,reserve:36,spareMagazines:[]}).primaryRounds,0);
});

import {initialSecondarySwitch,requestSecondarySwitch,advanceSecondarySwitch,secondarySwitchSettled} from '../src/secondary-switching.ts';
import {contextActionChoices} from '../src/ui/context-actions.ts';
import {tacticalActiveAmmo} from '../src/tactical-active-ammo.ts';
test('ERR patrol pistol can be holstered and drawn with existing switch motor and no primary',()=>{
 const s=newSession(),a=team(s)[0],kit=prepareDispatchPatrolKit(a.id);
 applyPatrolDeploymentInventory(a,{id:a.id,...kit});
 const pistol=a.equipment.secondary;
 assert.equal(planSwitchWeaponAt(s,a.id,'holstered'),true);
 let sw=requestSecondarySwitch(a.secondarySwitch,'holstered',pistol,true,false).state;
 for(let i=0;i<45;i++)sw=advanceSecondarySwitch(sw,1/60,pistol,true,false);
 assert.deepEqual(sw,initialSecondarySwitch(false,true));assert.equal(secondarySwitchSettled(sw),true);
 a.secondarySwitch=sw;
 assert.equal(tacticalActiveAmmo(a).label,'HOLSTERED');
 assert.equal(planSwitchWeaponAt(s,a.id,'secondary'),true);
 sw=requestSecondarySwitch(sw,'secondary',pistol,true,false).state;
 for(let i=0;i<45;i++)sw=advanceSecondarySwitch(sw,1/60,pistol,true,false);
 assert.deepEqual(sw,initialSecondarySwitch(false));
 assert.equal(a.magazine,0);assert.equal(a.equipment.secondary,pistol);
 const base={door:false,node:false,flashRemaining:0,posture:'stand',pace:'walk',firePolicy:'return',reserve:0,magazine:0,primaryIssued:false,secondaryIssued:true};
 assert.equal(contextActionChoices({...base,secondaryHand:'secondary'}).find(x=>x.id==='ctxSwitchWeapon')?.label,'HOLSTER');
 assert.equal(contextActionChoices({...base,secondaryHand:'holstered'}).find(x=>x.id==='ctxSwitchWeapon')?.label,'DRAW WEAPON');
});

import {patrolStartsHolstered} from '../src/breach-campaign-deployment.ts';
test('ERR routine patrol starting state is explicit, not applied to legacy/high-risk/training saves',()=>{
 const campaign={rules:{template:'dispatch'},dispatchCareerProfile:{},activeContractId:'call',contracts:[{id:'call',risk:1}]};
 const session={started:false,site:null};
 assert.equal(patrolStartsHolstered(campaign,session),true);
 assert.equal(patrolStartsHolstered({...campaign,dispatchCareerProfile:undefined},session),false);
 assert.equal(patrolStartsHolstered({...campaign,contracts:[{id:'call',risk:2}]},session),false);
 assert.equal(patrolStartsHolstered(campaign,{...session,started:true}),false);
 assert.equal(patrolStartsHolstered(campaign,{...session,site:{training:true}}),false);
 const s=newSession(),a=team(s)[0],kit=prepareDispatchPatrolKit(a.id);
 applyPatrolDeploymentInventory(a,{id:a.id,...kit,startHolstered:true});
 assert.deepEqual(a.secondarySwitch,initialSecondarySwitch(false,true));
 assert.equal(a.magazine,0);assert.ok(a.equipment.secondary.weapon);
});

test('patrol weapon control prioritizes reload once drawn',()=>{
 const base={door:false,node:false,flashRemaining:0,posture:'stand',pace:'walk',firePolicy:'return',reserve:0,magazine:0,primaryIssued:false,secondaryIssued:true};
 const holstered=contextActionChoices({...base,secondaryHand:'holstered'});
 assert.equal(holstered.filter(x=>x.group==='state').length,4);
 assert.equal(holstered.find(x=>x.id==='ctxSwitchWeapon')?.group,'state');
 assert.equal(holstered.some(x=>x.id==='ctxReload'),false);
 const drawn=contextActionChoices({...base,secondaryHand:'secondary',secondaryReloadAvailable:true});
 assert.equal(drawn.filter(x=>x.group==='state').length,4);
 assert.equal(drawn.find(x=>x.id==='ctxSwitchWeapon')?.label,'HOLSTER');
 assert.equal(drawn.find(x=>x.id==='ctxReload')?.group,'state');
 assert.equal(drawn.find(x=>x.id==='ctxSwitchWeapon')?.group,'advanced');
 const unarmed=contextActionChoices({...base,secondaryIssued:false,secondaryHand:'holstered'});
 assert.equal(unarmed.find(x=>x.id==='ctxReload')?.disabled,true);
 assert.equal(unarmed.some(x=>x.id==='ctxSwitchWeapon'),false);
 assert.equal(drawn.find(x=>x.id==='ctxReload')?.disabled,false);
 const rifle=contextActionChoices({...base,primaryIssued:true,secondaryHand:'primary'});
 assert.equal(rifle.find(x=>x.id==='ctxReload')?.group,'state');
 assert.equal(rifle.find(x=>x.id==='ctxSwitchWeapon')?.group,'advanced');
});

import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {labContactPose} from '../src/operator-lab-contact-tracks.ts';
import {neutralMannequinWrist} from '../src/operator-mannequin-pose.ts';
const armPose=arm=>[arm.upper.position,arm.lower.position,arm.hand.position].map(v=>v.clone());
function sameArm(actual,expected,label){
 armPose(actual).forEach((v,i)=>assert.ok(v.distanceTo(expected[i])<1e-5,label+' segment '+i));
}
test('unarmed and holstered operators keep relaxed anatomical arms under wall compression',()=>{
 const {loadout,wardrobe}=prepareDispatchPatrolKit('wall-rest');
 const rig=createOperatorRig('wall-rest','blue',true);
 const base={x:0,z:0,heading:0,velocity:0,seconds:1,stride:0,posture:'stand',
  injury:0,weapon:'carbine',reload:0,reloadDuration:1,
  lastThrowAt:-100,lastDoorAt:-100,down:false,surrender:false,aiming:false,
  firing:false,turning:0,deterministic:true,primaryGrounded:true,
  poseV3Preview:true,wardrobe};
 const wall={obstruction:true,clearanceBlocked:true,clearanceCarry:'short',
  shortCompression:1,clearanceRetraction:8,handlingOverride:'short'};
 try{
  for(const equipment of [loadout,{...loadout,secondary:undefined}]){
   const p={...base,equipment,secondarySwitch:initialSecondarySwitch(false,true)};
   poseOperator(rig,{...p,handlingOverride:'ready'},0);
   const rest=rig.arms.map(armPose);
   for(const [i,side] of [-1,1].entries()){
    assert.ok(rig.arms[i].hand.position.distanceTo(neutralMannequinWrist(side))<1e-5);
   }
   poseOperator(rig,{...p,...wall},0);
   rig.arms.forEach((a,i)=>sameArm(a,rest[i],'wall'));
   poseOperator(rig,{...p,...wall,physicalContact:labContactPose('pre-open-handle',1)},0);
   sameArm(rig.arms[1],rest[1],'contact free firing hand');
   assert.ok(rig.arms[0].hand.position.distanceTo(rest[0][2])>1,'support wrist follows real contact');
   poseOperator(rig,{...p,...wall,seconds:3,physicalContact:labContactPose('pre-open-cancel',3)},0);
   rig.arms.forEach((a,i)=>sameArm(a,rest[i],'contact released'));
  }
 }finally{rig.dispose();}
});
