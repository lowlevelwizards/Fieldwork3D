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
 assert.equal(prepareHandsFree(a,.1,s),true);assert.equal(a.retentionHolstering,true);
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

test('patrol weapon control owns one quick slot and reload stays in MORE once drawn',()=>{
 const base={door:false,node:false,flashRemaining:0,posture:'stand',pace:'walk',firePolicy:'return',reserve:0,magazine:0,primaryIssued:false,secondaryIssued:true};
 const holstered=contextActionChoices({...base,secondaryHand:'holstered'});
 assert.equal(holstered.filter(x=>x.group==='state').length,4);
 assert.equal(holstered.find(x=>x.id==='ctxSwitchWeapon')?.group,'state');
 assert.equal(holstered.some(x=>x.id==='ctxReload'),false);
 const drawn=contextActionChoices({...base,secondaryHand:'secondary',secondaryReloadAvailable:true});
 assert.equal(drawn.filter(x=>x.group==='state').length,4);
 assert.equal(drawn.find(x=>x.id==='ctxSwitchWeapon')?.label,'HOLSTER');
 assert.equal(drawn.find(x=>x.id==='ctxReload')?.group,'advanced');
 assert.equal(drawn.find(x=>x.id==='ctxReload')?.disabled,false);
 const rifle=contextActionChoices({...base,primaryIssued:true,secondaryHand:'primary'});
 assert.equal(rifle.find(x=>x.id==='ctxReload')?.group,'state');
 assert.equal(rifle.find(x=>x.id==='ctxSwitchWeapon')?.group,'advanced');
});
