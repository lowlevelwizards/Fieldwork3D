import test from 'node:test';
import assert from 'node:assert/strict';
import {FAMILY_PRESETS} from '../src/equipment-weapon-families.ts';
import {initialWeaponConfiguration,selectWeaponFamilyPreset,setWeaponAttachment} from '../src/equipment-weapon-assemblies.ts';
import {weaponRatingsForConfiguration,sidearmWeaponRatings,WEAPON_RATING_LABELS} from '../src/arsenal/weapon-ratings.ts';
import {liveMagazineCapacity} from '../src/arsenal/live-magazine-capacity.ts';
import {equipmentProcurementProfile} from '../src/equipment-procurement-profile.ts';
import {GLOCK_APPEARANCE_REFERENCES} from '../src/weapons/geometry/glock-family-silhouettes.ts';
import {SECONDARY_CAPACITY} from '../src/secondary-equipment.ts';
const assertRows=rows=>{
 assert.deepEqual(rows.map(x=>x.label),Object.values(WEAPON_RATING_LABELS));
 assert.ok(rows.every(x=>Number.isInteger(x.pips)&&x.pips>=1&&x.pips<=5));
};
const config=(w,p)=>selectWeaponFamilyPreset(initialWeaponConfiguration(w),p);
test('every playable preset and sidearm has the same seven pips and real capacity in Supply',()=>{
 for(const {id,weapon} of FAMILY_PRESETS){
  const c=config(weapon,id),v=weaponRatingsForConfiguration(c);
  assertRows(v.rows);
  assert.notEqual(v.ammo,'Standard issue',id);
  assert.equal(parseInt(v.capacity),liveMagazineCapacity(weapon,c),id);
  const profile=equipmentProcurementProfile('weapon:'+id);
  assert.deepEqual(profile.metrics.filter(m=>m.pips!==undefined).map(m=>m.pips),v.rows.map(r=>r.pips));
  if(weapon==='shotgun')assert.match(v.rows.at(-1).hint,/Per shell/);
 }
 const pistolRows=[];
 for(const {id} of GLOCK_APPEARANCE_REFERENCES){
  const v=sidearmWeaponRatings(id);
  assertRows(v.rows);pistolRows.push(v.rows);
  assert.equal(parseInt(v.capacity),SECONDARY_CAPACITY[id]);
  assert.deepEqual(equipmentProcurementProfile('sidearm:'+id).metrics.filter(m=>m.pips!==undefined).map(m=>m.pips),v.rows.map(r=>r.pips));
 }
 for(const rows of pistolRows)assert.deepEqual(rows,pistolRows[0]);
 for(const w of ['smg','carbine','rifle','shotgun'])assertRows(weaponRatingsForConfiguration(initialWeaponConfiguration(w)).rows);
});
test('fixed-scale ratings distinguish reach, tempo and noise without changing the issued weapon',()=>{
 const mp5=weaponRatingsForConfiguration(config('smg','hk-mp5a3'));
 const rifle=weaponRatingsForConfiguration(config('rifle','hk-g3a3'));
 const shotgun=weaponRatingsForConfiguration(config('shotgun','r870-police-wood'));
 const pip=(v,id)=>v.rows.find(r=>r.id===id).pips;
 assert.ok(pip(mp5,'handling')>pip(rifle,'handling'));
 assert.ok(pip(mp5,'tempo')>pip(shotgun,'tempo'));
 assert.ok(pip(mp5,'mobility')>pip(rifle,'mobility'));
 assert.ok(pip(rifle,'range')>pip(mp5,'range'));
 assert.ok(pip(shotgun,'damage')>pip(rifle,'damage'));
 const c=config('carbine','ar-m4a1');
 const quiet=weaponRatingsForConfiguration(setWeaponAttachment(c,'muzzle','muzzle-suppressor'));
 const base=weaponRatingsForConfiguration(c);
 assert.notEqual(quiet.shotNoise,base.shotNoise);
 assert.equal(quiet.capacity,base.capacity);
 assert.equal(pip(quiet,'damage'),pip(base,'damage'));
});
