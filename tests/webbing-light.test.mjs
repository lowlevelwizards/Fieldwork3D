import test from 'node:test';
import assert from 'node:assert/strict';
import {newOperationsCampaign} from '../src/campaign-state.ts';
import {operationsAuthorization} from '../src/operations-content-policy.ts';
import {initialEquipmentLoadout,setEquipmentChoice} from '../src/equipment-loadouts.ts';
import {effectiveOperatorLightKind,operatorLightEmitting} from '../src/equipment-weapon-light-operations.ts';
import {operatorLightBeam} from '../src/equipment-weapon-light-beam.ts';

test('webbing light unlocks after starting issue and works hands free',()=>{
 const c=newOperationsCampaign(1,'western');
 assert.equal(operationsAuthorization(c,'equipment','utility-web-light','utility').allowed,false);
 const later={...c,command:{...c.command,tier:2}};
 assert.equal(operationsAuthorization(later,'equipment','utility-web-light','utility').allowed,true);
 const equipment=setEquipmentChoice(initialEquipmentLoadout(),'utility','utility-web-light');
 const actor={equipment,health:100,weaponLightOn:true,p:{x:0,y:0},heading:0,carryingId:'person'};
 assert.equal(effectiveOperatorLightKind(actor),'webbing');
 assert.equal(operatorLightEmitting(actor),true);
 assert.equal(operatorLightBeam(actor,{x:0,z:0,yaw:0}).kind,'webbing');
 assert.equal(operatorLightEmitting({...actor,weaponLightOn:false}),false);
});
