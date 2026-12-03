import test from 'node:test';import assert from 'node:assert/strict';
import {chooseCombatAction,rememberedAreaResponse} from '../src/breach-ai-combat.ts';
const base={visible:true,remembered:true,laneClear:true,ammunition:10,suppression:0,morale:1};
test('confirmed-target combat decisions never acquire a merely remembered contact',()=>{
 assert.equal(chooseCombatAction({...base,visible:false}),'investigate');
 assert.equal(chooseCombatAction({...base,laneClear:false}),'reposition');
 assert.equal(chooseCombatAction({...base,ammunition:0}),'reload');
 assert.equal(chooseCombatAction({...base,suppression:.9,morale:.3}),'withdraw');
 assert.equal(chooseCombatAction(base),'engage');
});

import {newAwareness,addObservation,visibleObservation,clearObservedPosition} from '../src/breach-awareness.ts';
test('IR6–7 area response uses a copied estimate, not the hidden moving subject',()=>{
 const awareness=newAwareness(),point={x:100,y:60};
 addObservation(awareness,visibleObservation('red','blue',point,5));
 point.x=900;
 const facts={awareness,now:5.5,exhaustedAt:-1,personality:'aggressor',
   morale:.9,suppression:.1,ammunition:8,visible:false};
 const estimate=rememberedAreaResponse(facts);
 assert.deepEqual(estimate,{x:100,y:60});
 estimate.x=0;assert.equal(awareness.contacts.blue.estimate.x,100);
 for(const change of [{visible:true},{ammunition:0},{morale:.2},{suppression:.8},
   {now:8},{now:5},{exhaustedAt:5},{personality:'cautious'}])
   assert.equal(rememberedAreaResponse({...facts,...change}),null);
 clearObservedPosition(awareness,'blue');
 assert.equal(rememberedAreaResponse(facts),null,'inspected evidence cannot keep a burst active');
});
test('IR6 anonymous sounds and old reports do not create a visual target',()=>{
 const awareness=newAwareness();
 addObservation(awareness,{id:'heard',observerId:'red',source:'auditory',at:5,
  estimate:{x:1,y:2},uncertainty:30,kind:'gunshot'});
 addObservation(awareness,{id:'reported',observerId:'red',source:'reported',at:5,
  estimate:{x:1,y:2},uncertainty:10,kind:'warning',subjectId:'blue'});
 assert.equal(rememberedAreaResponse({awareness,now:5.6,exhaustedAt:0,
   personality:'aggressor',morale:1,suppression:0,ammunition:9,visible:false}),null);
});

import {npcAreaResponseProfile} from '../src/breach-ai-pressure-policy.ts';
import {npcIdentity} from '../src/breach-ai-identity.ts';
test('IR8–10 response profiles are seed-stable and do not override a committed group task',()=>{
 const identity=npcIdentity(77,'red-7',undefined,undefined,undefined,undefined,'trained');
 const first=npcAreaResponseProfile('aggressor',identity);
 assert.deepEqual(first,npcAreaResponseProfile('aggressor',npcIdentity(77,'red-7',
   undefined,undefined,undefined,undefined,'trained')));
 const composed=npcAreaResponseProfile('guard',{...identity,composure:1});
 const shaken=npcAreaResponseProfile('guard',{...identity,composure:0});
 assert.ok(composed.braceDuration>shaken.braceDuration);
 assert.ok(composed.delay<shaken.delay);
 assert.equal(shaken.willingToBrace,false);
 assert.equal(npcAreaResponseProfile('guard',identity,'support').available,false);
 assert.equal(npcAreaResponseProfile('guard',identity,'investigate').available,false);
 assert.equal(npcAreaResponseProfile('guard',identity,'watch').available,true);
 const awareness=newAwareness();
 addObservation(awareness,visibleObservation('red','blue',{x:100,y:40},5));
 const facts={awareness,now:5.6,exhaustedAt:0,personality:'aggressor',
   morale:.9,suppression:0,ammunition:9,visible:false};
 assert.equal(rememberedAreaResponse({...facts,activeRole:'support'}),null);
 assert.deepEqual(rememberedAreaResponse({...facts,activeRole:'watch'}),{x:100,y:40});
});
