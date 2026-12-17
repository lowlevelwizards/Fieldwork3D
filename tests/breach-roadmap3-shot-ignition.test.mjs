import test from 'node:test';
import assert from 'node:assert/strict';
import {shotDispersionCone,rangeSpreadScale} from '../src/breach-shot-ignition.ts';
import {BALLISTICS,shotYaw} from '../src/breach-ballistics.ts';
import {weaponControlCondition,weaponControlCone} from '../src/breach-combat-handling.ts';
import {GLOCK_9MM_BALLISTICS} from '../src/secondary-ballistics.ts';
import {sightSpreadScale,weaponHandlingModifiers} from '../src/equipment-weapon-handling.ts';

test('each ballistic profile applies shared handling once before optic and range scaling',()=>{
 const mods=weaponHandlingModifiers();
 const profiles=[...Object.entries(BALLISTICS),['smg',GLOCK_9MM_BALLISTICS]];
 for(const [weapon,profile] of profiles)for(const mode of ['ads','point'])
  for(const range of [30,120,520]){
   const a={weapon,stability:.6,suppression:.22,injuryStage:1,
    recoil:.18,turning:.3,velocity:16,skills:{pointShooting:.5,longRange:.7,precision:.45}};
   const optimalRange=100,condition=weaponControlCondition(a);
   const expected=weaponControlCone(a,mode,profile,condition,range,optimalRange)*
     sightSpreadScale(mods,mode,range)*rangeSpreadScale(range,optimalRange);
   assert.equal(shotDispersionCone(a,mode,range,true,mods,optimalRange,profile,condition),expected);
   assert.equal(shotYaw(.38,expected,.21,.77),
    shotYaw(.38,shotDispersionCone(a,mode,range,true,mods,optimalRange,profile),.21,.77));
  }
});
