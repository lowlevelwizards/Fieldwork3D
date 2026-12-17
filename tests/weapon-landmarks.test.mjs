import test from 'node:test';
import assert from 'node:assert/strict';
import {weaponLandmarks,weaponPresentationSockets,WEAPON_ART_FORWARD}
 from '../src/breach-weapon-presentation.ts';
import {WEAPON_PLATFORMS,initialWeaponConfiguration,resolveWeaponAssembly,
 selectWeaponFamilyPreset,setWeaponAttachment} from '../src/equipment-weapon-assemblies.ts';
import {FAMILY_PRESETS} from '../src/equipment-weapon-families.ts';
import {GLOCK_APPEARANCE_REFERENCES,glockArtSockets}
 from '../src/weapons/geometry/glock-family-silhouettes.ts';

test('every long-gun family and legacy class uses the cached assembly landmarks',()=>{
 for(const weapon of Object.keys(WEAPON_PLATFORMS)){
  const art=weaponLandmarks(weapon);
  assert.strictEqual(art,weaponPresentationSockets(weapon));
  assert.deepEqual(art.muzzle,{x:WEAPON_PLATFORMS[weapon].muzzleX,y:0,z:0});
 }
 for(const {id,weapon} of FAMILY_PRESETS){
  const config=selectWeaponFamilyPreset(initialWeaponConfiguration(weapon),id);
  const art=weaponLandmarks(weapon,config),assembly=resolveWeaponAssembly(config);
  assert.strictEqual(art,weaponLandmarks(weapon,config),id);
  assert.strictEqual(art.forward,WEAPON_ART_FORWARD,id);
  assert.equal(art.lengthScale,assembly.lengthScale,id);
  assert.deepEqual(art.muzzle,{x:assembly.muzzleX,y:assembly.muzzleY,z:0},id);
  assert.equal(art.stock.x,assembly.stockX,id);
  assert.equal(art.primary.x,assembly.primaryX,id);
  assert.equal(art.poseContacts?.family,config.build.family,id);
  assert.ok(art.poseContacts.support.near.x<=art.poseContacts.support.far.x,id);
  if(weapon==='shotgun')assert.equal(art.magazinePart,null,id);
 }
});
test('attachment changes refresh the landmarks; stockless guns have no shoulder contact',()=>{
 const base=initialWeaponConfiguration('carbine');
 const longer=setWeaponAttachment(base,'muzzle','muzzle-suppressor');
 const before=weaponLandmarks('carbine',base),after=weaponLandmarks('carbine',longer);
 assert.notStrictEqual(before,after);
 assert.ok(after.muzzle.x>before.muzzle.x);
 assert.deepEqual(after.primary,before.primary);
 for(const [weapon,id] of [['smg','hk-mp5k'],['shotgun','r870-mcs-breacher']]){
  const c=selectWeaponFamilyPreset(initialWeaponConfiguration(weapon),id);
  assert.equal(weaponLandmarks(weapon,c).shoulderContact,null,id);
 }
});
test('issued pistols share their real artwork grip landmarks and one drawn origin',()=>{
 for(const {id} of GLOCK_APPEARANCE_REFERENCES){
  const art=weaponLandmarks(id),source=glockArtSockets(id);
  assert.strictEqual(art,weaponLandmarks(id));
  assert.strictEqual(art.forward,WEAPON_ART_FORWARD);
  assert.equal(art.shoulderContact,null);
  assert.deepEqual(art.primary,source.primaryGrip);
  assert.deepEqual(art.support,source.supportGrip);
  for(const axis of ['x','y','z'])
   assert.equal(art.muzzleFromPivot[axis],source.muzzle[axis]-source.holsterPivot[axis]);
 }
});
