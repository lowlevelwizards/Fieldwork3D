import test from 'node:test';
import assert from 'node:assert/strict';
import {CADENCE_GROUP_WINDOW,firingRhythm,serviceRifleCadence} from '../src/breach-firing-cadence.ts';

import {weaponControlCondition} from '../src/breach-combat-handling.ts';
const condition=(overrides={})=>weaponControlCondition({velocity:0,turning:0,suppression:0,injuryStage:0,...overrides});
const base={base:.33,range:28,optimalRange:165,mode:'point',platform:'carbine',
 handling:.88,recoilControl:.88,recoil:.08,stability:.76,burstCount:1,condition:condition(),enemy:false};
const space=overrides=>firingRhythm({...base,...overrides}).seconds;

test('close-range skill buys a shorter opening gap, recoil ends the group',()=>{
 assert.ok(space({})<space({handling:.4,recoilControl:.4}));
 assert.ok(space({})<space({recoil:.24}));
 assert.ok(space({})<space({condition:condition({velocity:33})}));
 assert.ok(space({recoil:.55})>CADENCE_GROUP_WINDOW);
 assert.ok(space({burstCount:5})<CADENCE_GROUP_WINDOW);
 assert.equal(firingRhythm({...base,burstCount:5}).resetGroup,true);
 assert.ok(space({enemy:true})>space({}));
});
test('medium controlled pairs, distant singles and shotgun tempo stay distinct',()=>{
 const middle={range:105,mode:'ads',stability:.82};
 const far={...middle,range:235};
 assert.ok(space(middle)<space(far));
 assert.ok(space({...middle,burstCount:2})>CADENCE_GROUP_WINDOW);
 assert.ok(space({platform:'shotgun',base:.70})>=.70);
 assert.ok(space({platform:'pistol',burstCount:3})<CADENCE_GROUP_WINDOW);
});

test('movement, pressure and recoil can end a sustained string without another timer',()=>{
 const close={...base,range:24,burstCount:3};
 assert.equal(firingRhythm(close).rhythm,'sustained');
 assert.ok(firingRhythm(close).seconds<CADENCE_GROUP_WINDOW);
 for(const overrides of [{condition:condition({velocity:33})},{condition:condition({suppression:.8})},{recoil:.6}]){
  const result=firingRhythm({...close,...overrides});
  assert.notEqual(result.rhythm,'sustained');
  assert.ok(result.seconds>CADENCE_GROUP_WINDOW);
 }
 assert.equal(firingRhythm({...close,platform:'pistol'}).rhythm,'pair');
 assert.equal(firingRhythm({...close,platform:'smg'}).rhythm,'sustained');
});

test('short resets reward a settled close contact and do not replace the service or heavy rifle roles',()=>{
 const settled={...base,range:28,burstCount:5};
 const end=firingRhythm(settled);
 assert.ok(end.seconds>=.30&&end.seconds<=.40);
 assert.equal(end.resetGroup,true);
 assert.ok(firingRhythm({...settled,condition:condition({velocity:38,suppression:.75})}).seconds>end.seconds);
 assert.ok(firingRhythm({...settled,range:105,mode:'ads'}).seconds>.48);
 assert.equal(serviceRifleCadence('stanag'),true);
 assert.equal(serviceRifleCadence('stanag',true),false);
 assert.equal(serviceRifleCadence('fal762'),false);
 const rifle={...base,platform:'rifle',base:.47,optimalRange:260};
 assert.equal(firingRhythm({...rifle,serviceRifle:true}).rhythm,'burst');
 assert.equal(firingRhythm(rifle).rhythm,'pair');
 assert.equal(firingRhythm({...rifle,serviceRifle:true,range:150,mode:'ads'}).rhythm,firingRhythm({...rifle,range:150,mode:'ads'}).rhythm);
});
