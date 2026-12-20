import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession,toggleLaser} from '../src/breach-game.ts';
import {initialWeaponConfiguration,selectWeaponFamilyPreset,setWeaponAttachment,readWeaponConfiguration} from '../src/equipment-weapon-assemblies.ts';
import {arsenalRecipeFromLegacy,readArsenalRecipe,sameArsenalRecipe} from '../src/arsenal/recipes.ts';
import {mountedAccessorySeat,accessorySeatsConflict} from '../src/weapons/geometry/mounted-accessory-layout.ts';
import {fittedLaser,effectiveLaser,visibleLaserMode,gameLaserAcquisitionScale,laserControlState} from '../src/equipment-laser-device.ts';
import {discloseLaserTrace,laserGameTrace,laserSceneSurfaces} from '../src/rendering/breach-laser-game-trace.ts';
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
test('D1 decorative laser reaches the first surface regardless of distance',()=>{
 const muzzle={x:10,z:10,y:12,yaw:0};
 const bounds={minX:0,minY:0,maxX:500,maxY:500};
 const wall=x=>({a:{x,y:0},b:{x,y:25}});
 const clear=laserGameTrace(muzzle,[],bounds);
 const blocked=laserGameTrace(muzzle,[wall(350),wall(240)],bounds);
 assert.deepEqual(clear.end,{x:500,y:10});
 assert.equal(clear.hit,false);
 assert.equal(blocked.end.x,240);
 assert.equal(blocked.hit,true);
 assert.equal(blocked.height,12);
 assert.ok(blocked.visibilityPoint.x<240);
});
test('D1 decorative laser distinguishes a low prop from floor and wall',()=>{
 const bounds={minX:0,minY:0,maxX:500,maxY:500};
 const wall={a:{x:224,y:0},b:{x:224,y:25}};
 const cover=(a,b,visit)=>visit({x:50,y:10,w:10,h:10,topHeight:10,low:true});
 const muzzle={x:10,z:10,y:12,yaw:0};
 const level=laserGameTrace(muzzle,[wall],bounds,cover);
 const down=laserGameTrace({...muzzle,pitch:-.06},[wall],bounds);
 const contact=laserGameTrace({...muzzle,pitch:-.06},[wall],bounds,cover);
 assert.equal(level.end.x,224);
 assert.ok(Math.abs(down.endHeight-.4)<1e-8);
 assert.ok(down.end.x<224);
 assert.ok(Math.abs(contact.end.x-45)<1e-8);
 assert.ok(contact.endHeight>.4);
});

test('D1 fog hides the contact dot but preserves the visible part of the beam',()=>{
 const trace=laserGameTrace({x:10,z:10,y:12,yaw:0},[
  {a:{x:350,y:0},b:{x:350,y:25}},
 ],{minX:0,minY:0,maxX:500,maxY:500});
 assert.equal(discloseLaserTrace(trace,()=>false),null);
 assert.strictEqual(discloseLaserTrace(trace,()=>true),trace);
 const clipped=discloseLaserTrace(trace,p=>p.x<100);
 assert.ok(clipped.end.x>=94&&clipped.end.x<100);
 assert.equal(clipped.hit,false);
});

test('D1 decorative laser follows the current door leaf, not the doorway',()=>{
 const muzzle={x:10,z:20,y:12,yaw:0};
 const bounds={minX:0,minY:0,maxX:500,maxY:500};
 const wall={a:{x:240,y:0},b:{x:240,y:40}};
 const door={id:'d',a:{x:90,y:0},b:{x:90,y:40},open:false,openedAt:0};
 const closed=laserGameTrace(muzzle,laserSceneSurfaces([wall],[door],[]),bounds);
 const open=laserGameTrace(muzzle,laserSceneSurfaces([wall],[{...door,open:true,openFraction:1}],[]),bounds);
 assert.equal(closed.end.x,90);
 assert.equal(open.end.x,240);
});
