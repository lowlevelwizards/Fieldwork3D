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

import {createOperatorRig} from '../src/breach-operator-rig.ts';
import {updateOperatorEquipmentDetails} from '../src/operator-equipment-details.ts';
test('webbing model allocates only when equipped and then reuses geometry',()=>{
 const r=createOperatorRig('webbing-lazy','blue',true);
 try{
  const d=r.equipmentDetails,base=initialEquipmentLoadout();
  assert.equal(d.webLight.children.length,0);
  const slots=setEquipmentChoice(base,'utility','utility-web-light').slots;
  updateOperatorEquipmentDetails(d,slots);
  assert.ok(d.webLight.visible&&d.webLight.children.length>0);
  const children=[...d.webLight.children];
  updateOperatorEquipmentDetails(d,base.slots);
  assert.equal(d.webLight.visible,false);
  updateOperatorEquipmentDetails(d,slots);
  assert.equal(d.webLight.visible,true);
  assert.deepEqual(d.webLight.children,children);
 }finally{r.dispose();}
});
