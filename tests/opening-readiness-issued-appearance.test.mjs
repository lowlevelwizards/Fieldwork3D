import test from 'node:test';
import assert from 'node:assert/strict';
import {initialWardrobe,setWardrobeStyle,resolvedWardrobe,wardrobeAfterIssuedGearChange} from '../src/operator-wardrobe-data.ts';
import {initialEquipmentLoadout,setEquipmentChoice} from '../src/equipment-loadouts.ts';
import {recommendedOpeningReadiness,compatibleOpeningReadiness,operatorOpeningReadiness,validOpeningReadinessSelection} from '../src/deployment-weapon-readiness.ts';
import {prepareDispatchPatrolKit} from '../src/dispatch-patrol-kit.ts';
import {applyPatrolDeploymentInventory} from '../src/equipment-deployment-snapshot.ts';
import {newSession} from '../src/breach-game.ts';
import {team} from '../src/breach-session-selectors.ts';
import {captureMissionStart,restoreMissionStartingTeam} from '../src/breach-mission-restart.ts';

test('physical headwear swaps replace stale explicit look without rewriting unrelated choices',()=>{
 const kit=setEquipmentChoice(initialEquipmentLoadout('carbine'),'head','head-cap');
 const wardrobe=setWardrobeStyle(initialWardrobe(),'headwear','patrol-cap');
 const helmet=setEquipmentChoice(kit,'head','head-helmet');
 assert.equal(resolvedWardrobe(wardrobe,helmet).headwear,'patrol-cap');
 const changed=wardrobeAfterIssuedGearChange(wardrobe,kit,helmet);
 assert.equal(resolvedWardrobe(changed,helmet).headwear,'ach');
 assert.equal(resolvedWardrobe(wardrobe,kit).headwear,'patrol-cap');
 const none=setEquipmentChoice(helmet,'head','head-none');
 assert.equal(resolvedWardrobe(wardrobeAfterIssuedGearChange(changed,helmet,none),none).headwear,'bare');
 assert.equal(wardrobeAfterIssuedGearChange(changed,helmet,helmet),changed);
});
test('opening defaults are deterministic and use only the disclosed case',()=>{
 const routine={risk:1,dispatchCase:{incidentId:'welfare-response'}};
 assert.equal(recommendedOpeningReadiness(routine,true,true),'holstered');
 assert.equal(recommendedOpeningReadiness({...routine,responseTiming:'immediate'},true,true),'low');
 assert.equal(recommendedOpeningReadiness({...routine,dispatchCase:{incidentId:'warrant-service'}},true,true),'low');
 assert.equal(recommendedOpeningReadiness({...routine,risk:3},true,true),'ready');
 assert.equal(recommendedOpeningReadiness(routine,false,false),'low');
 assert.equal(recommendedOpeningReadiness(routine,true,false),'low');
});
test('individual override wins, incompatible holstering cannot remove a primary',()=>{
 const {loadout}=prepareDispatchPatrolKit('rook');
 const contract={risk:2,openingReadiness:{team:'ready',operators:{rook:'holstered'}}};
 assert.equal(operatorOpeningReadiness(contract,true,true,'rook',loadout),'holstered');
 assert.equal(operatorOpeningReadiness(contract,true,true,'other',loadout),'ready');
 assert.equal(compatibleOpeningReadiness('holstered',initialEquipmentLoadout('carbine')),'low');
 assert.equal(validOpeningReadinessSelection(contract.openingReadiness),true);
 assert.equal(validOpeningReadinessSelection({team:'ads'}),false);
});
test('restart snapshots preserve selected opening stance and settled pistol draw state',()=>{
 const s=newSession(),a=team(s)[0],kit=prepareDispatchPatrolKit(a.id);
 a.openingReadiness='ready';applyPatrolDeploymentInventory(a,{id:a.id,...kit,startHolstered:false});
 const start=captureMissionStart(s,'standard');
 const restored=newSession();restoreMissionStartingTeam(restored,start);
 const b=team(restored)[0];
 assert.equal(b.openingReadiness,'ready');
 assert.deepEqual(b.secondarySwitch,{active:'secondary',desired:'secondary',fraction:1});
});
