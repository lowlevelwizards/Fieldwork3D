import test from 'node:test';
import assert from 'node:assert/strict';
import {groundActionWeight,GROUND_CONTACT_SECONDS,GROUND_RISE_SECONDS} from '../src/breach-ground-action-pose.ts';
import {handheldLightPhase,requestHandheldLightTransition,HANDHELD_LIGHT_SECONDS} from '../src/breach-handheld-light-gesture.ts';
test('ground handling meets the same pose at both sides of contact',()=>{
 const point={x:1,y:2};
 for(const [before,after] of [['place','placed'],['retrieve','retrieved']]){
  const action={order:1,point,kind:before,elapsed:0};
  assert.equal(groundActionWeight(action),0);
  assert.equal(groundActionWeight({...action,elapsed:GROUND_CONTACT_SECONDS/2}),.5);
  assert.equal(groundActionWeight({...action,elapsed:GROUND_CONTACT_SECONDS}),1);
  assert.equal(groundActionWeight({...action,kind:after}),1);
  assert.equal(groundActionWeight({...action,kind:after,elapsed:GROUND_RISE_SECONDS}),0);
 }
});
test('flashlight draw and stow preserve the current pose on reversal',()=>{
 const draw=requestHandheldLightTransition(undefined,true,0);
 const mid=HANDHELD_LIGHT_SECONDS/2;
 assert.equal(handheldLightPhase(draw,true,mid),.5);
 const stow=requestHandheldLightTransition(draw,false,mid);
 assert.equal(handheldLightPhase(stow,false,mid),.5);
 assert.equal(handheldLightPhase(stow,false,HANDHELD_LIGHT_SECONDS+1),0);
 assert.equal(handheldLightPhase(undefined,true,3),1);
});

import {operatorLightEmitting,synchronizeHandheldLightGesture} from '../src/equipment-weapon-light-operations.ts';
test('portable flashlight illuminates only after draw completes',()=>{
 const actor={health:100,weaponLightOn:true,equipment:{slots:{primary:'primary-none',utility:'utility-light'}},handheldLightTransition:requestHandheldLightTransition(undefined,true,0)};
 assert.equal(operatorLightEmitting(actor,0),false);
 assert.equal(operatorLightEmitting(actor,HANDHELD_LIGHT_SECONDS/2),false);
 assert.equal(operatorLightEmitting(actor,HANDHELD_LIGHT_SECONDS+.01),true);
 actor.weaponLightOn=false;
 assert.equal(operatorLightEmitting(actor,HANDHELD_LIGHT_SECONDS+.02),false);
});

test('automatic flashlight return after occupied hands repeats the draw gate',()=>{
 const actor={health:100,weaponLightOn:true,equipment:{slots:{primary:'primary-none',utility:'utility-light'}},handheldLightTransition:requestHandheldLightTransition(undefined,true,0)};
 assert.equal(operatorLightEmitting(actor,1),true);
 actor.reload=1;
 assert.equal(synchronizeHandheldLightGesture(actor,1),true);
 assert.equal(operatorLightEmitting(actor,1),false);
 actor.reload=0;
 assert.equal(synchronizeHandheldLightGesture(actor,2),true);
 assert.equal(operatorLightEmitting(actor,2),false);
 assert.equal(operatorLightEmitting(actor,3),true);
});
