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

import {groundWeaponWeight} from '../src/breach-ground-action-pose.ts';
import {acquireTransport,releaseTransport} from '../src/breach-transport-custody.ts';
import {contextActionChoices} from '../src/ui/context-actions.ts';
test('B: retrieval keeps weapon at floor until contact, then raises it continuously',()=>{
 const a={order:1,point:{x:1,y:2},kind:'retrieve',elapsed:0};
 assert.equal(groundWeaponWeight(a),1);
 assert.equal(groundWeaponWeight({...a,kind:'retrieved',elapsed:0}),1);
 assert.equal(groundWeaponWeight({...a,kind:'retrieved',elapsed:GROUND_RISE_SECONDS}),0);
});
test('B: armed transport state cannot leak across custody releases',()=>{
 const a={id:'a',health:4,carryingId:null,transportArmed:true},b={id:'b',health:0,carriedById:null};
 assert.ok(acquireTransport(a,b,'drag'));assert.equal(a.transportArmed,false);
 a.transportArmed=true;assert.ok(releaseTransport(a,b));assert.equal(a.transportArmed,false);
});
test('B: armed drag appears only for an issued secondary',()=>{
 const opts={door:false,node:false,flashRemaining:0,posture:'stand',pace:'walk',firePolicy:'return',reserve:0,magazine:0,nearDownedCaptureTarget:true};
 assert.ok(!contextActionChoices(opts).some(x=>x.id==='ctxDragCapture:armed'));
 assert.ok(contextActionChoices({...opts,secondaryIssued:true}).some(x=>x.id==='ctxDragCapture:armed'));
});
