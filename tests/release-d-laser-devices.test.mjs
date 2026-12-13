import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession,toggleLaser} from '../src/breach-game.ts';
import {initialWeaponConfiguration,selectWeaponFamilyPreset,setWeaponAttachment,readWeaponConfiguration} from '../src/equipment-weapon-assemblies.ts';
import {arsenalRecipeFromLegacy,readArsenalRecipe,sameArsenalRecipe} from '../src/arsenal/recipes.ts';
import {mountedAccessorySeat,accessorySeatsConflict} from '../src/weapons/geometry/mounted-accessory-layout.ts';
import {fittedLaser,effectiveLaser,visibleLaserMode,gameLaserAcquisitionScale,laserControlState} from '../src/equipment-laser-device.ts';
import {laserGameTrace} from '../src/rendering/breach-laser-game-trace.ts';
const factory=()=>selectWeaponFamilyPreset(initialWeaponConfiguration('carbine'),'ar-m4a1');
test('D0 legacy configuration and recipe defaults preserve existing equipment',()=>{
 const c=factory(),old=structuredClone(c);delete old.slots.laser;
 assert.equal(readWeaponConfiguration(old,c.weapon).slots.laser,'laser-none');
 const recipe=arsenalRecipeFromLegacy(c),oldRecipe=structuredClone(recipe);
 delete oldRecipe.accessories.laser;
 const restored=readArsenalRecipe(oldRecipe);
 assert.equal(restored.accessories.laser,'laser-none');
 assert.equal(sameArsenalRecipe(recipe,restored),true);
});
test('D0 device options require authored compatible seats',()=>{
 const base=factory();
 for(const mode of ['red','green','ir']){
  const c=setWeaponAttachment(base,'laser','laser-'+mode);
  assert.notEqual(c,base,mode);
  assert.ok(mountedAccessorySeat(c,'laser'),mode);
  assert.equal(fittedLaser({weaponConfiguration:c}),mode);
 }
 const generic=initialWeaponConfiguration('carbine');
 assert.equal(setWeaponAttachment(generic,'laser','laser-red'),generic);
 const lit=setWeaponAttachment(base,'light','light-compact');
 const both=setWeaponAttachment(lit,'laser','laser-red');
 if(both!==lit)assert.equal(accessorySeatsConflict(mountedAccessorySeat(both,'light'),mountedAccessorySeat(both,'laser')),false);
});
test('D2–D4 independent toggle and conditional visibility without illumination',()=>{
 const s=newSession(),a=s.operators.find(a=>a.id==='rook');
 assert.ok(a);
 a.weaponConfiguration=setWeaponAttachment(factory(),'laser','laser-red');
 a.laserOn=false;a.weaponLightOn=false;
 assert.equal(effectiveLaser(a),null);
 assert.equal(toggleLaser(s,a.id),true);
 assert.equal(a.weaponLightOn,false);
 assert.equal(visibleLaserMode(a,false),'red');
 assert.equal(gameLaserAcquisitionScale(a,false),.95);
 assert.equal(gameLaserAcquisitionScale(a,true),1);
 a.weaponConfiguration=setWeaponAttachment(factory(),'laser','laser-ir');
 assert.equal(visibleLaserMode(a,false),null);
 assert.equal(visibleLaserMode(a,true),'ir');
 assert.equal(gameLaserAcquisitionScale(a,false),1);
 assert.equal(laserControlState(a,'planning',true).disabled,true);
 a.health=0;
 assert.equal(effectiveLaser(a),null);
 assert.equal(toggleLaser(s,a.id),false);
});
test('D1 shared decorative trace stops at existing scene geometry',()=>{
 const muzzle={x:0,z:0,y:12,yaw:0};
 const clear=laserGameTrace(muzzle,'red',[]);
 const blocked=laserGameTrace(muzzle,'red',[{a:{x:20,y:-10},b:{x:20,y:10}}]);
 assert.ok(clear.end.x>20);
 assert.ok(Math.abs(blocked.end.x-20)<.001);
 assert.equal(blocked.height,12);
});
