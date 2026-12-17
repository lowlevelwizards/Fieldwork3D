import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession,enemies,team} from '../src/breach-game.ts';
import {generateSite} from '../src/breach-site.ts';
import {FAMILY_PRESETS} from '../src/equipment-weapon-families.ts';
import {initialWeaponConfiguration,selectWeaponFamilyPreset,setWeaponAttachment}
 from '../src/equipment-weapon-assemblies.ts';
import {sightAcquisitionScale,sightSpreadScale,weaponHandlingModifiers}
 from '../src/equipment-weapon-handling.ts';
import {DEFAULT_SKILLS,oppositionShootingSkills} from '../src/breach-skills.ts';

const config=(weapon,id)=>selectWeaponFamilyPreset(initialWeaponConfiguration(weapon),id);
const mods=(weapon,id)=>weaponHandlingModifiers(config(weapon,id));

test('all authored primary configurations provide bounded game roles; legacy defaults remain neutral',()=>{
 const families=new Set();
 for(const p of FAMILY_PRESETS){
  const m=mods(p.weapon,p.id);
  families.add(p.family);
  assert.ok(m.sightedReach>=.88&&m.sightedReach<=1.13,p.id);
  for(const range of [25,155,215,275,900]){
   const value=sightSpreadScale(m,'ads',range);
   assert.ok(value>=.82&&value<=1.2,p.id);
  }
 }
 assert.equal(families.size,7);
 assert.equal(sightSpreadScale(weaponHandlingModifiers(),'ads',290),1);
 const long=mods('rifle','ar-m16a2'),short=mods('carbine','ar-m4a1');
 assert.ok(long.sightedReach<short.sightedReach);
 assert.ok(mods('rifle','fal-5000').sightedReach<mods('rifle','ak-akm').sightedReach);
 assert.ok(mods('smg','hk-mp5k').sightedReach>mods('smg','hk-mp5a3').sightedReach);
});

test('mounted optics layer over rather than replace family handling or support',()=>{
 const m4=config('carbine','ar-m4a1');
 const base=weaponHandlingModifiers(m4);
 const reflex=weaponHandlingModifiers(setWeaponAttachment(m4,'optic','optic-reflex'));
 const magnified=weaponHandlingModifiers(setWeaponAttachment(m4,'optic','optic-magnified'));
 assert.equal(reflex.sightedReach,base.sightedReach);
 assert.equal(magnified.sightedReach,base.sightedReach);
 assert.ok(sightAcquisitionScale(reflex,60)<sightAcquisitionScale(magnified,60));
 assert.ok(sightSpreadScale(magnified,'ads',255)<sightSpreadScale(reflex,'ads',255));
 assert.ok(sightSpreadScale({...magnified,stable:1.09},'point',50)>
   sightSpreadScale(magnified,'point',50));
});

test('live opposition inherits existing competence without changing equipment, team skills or seeded state',()=>{
 const site=generateSite(7,'standard');
 assert.ok(site.encounter.groups.length);
 const at=competenceOverride=>newSession(0,undefined,'floor-plan','standard',undefined,
  {...site,encounter:{...site.encounter,groups:site.encounter.groups.map(group=>({
   ...group,competenceOverride}))}});
 const low=at('untrained'),high=at('specialist');
 assert.equal(high.rng,low.rng);
 assert.ok(enemies(high).length>0);
 for(const [i,a] of enemies(high).entries()){
  const b=enemies(low)[i];
  assert.equal(a.npcIdentity.competence,'specialist');
  assert.equal(b.npcIdentity.competence,'untrained');
  assert.deepEqual(a.skills,oppositionShootingSkills(a.npcIdentity));
  for(const key of Object.keys(DEFAULT_SKILLS))assert.ok(a.skills[key]>b.skills[key],key);
  for(const key of ['weapon','weaponConfiguration','health','magazine','reserve','p'])
   assert.deepEqual(a[key],b[key],key);
 }
 for(const a of team(high))assert.deepEqual(a.skills,DEFAULT_SKILLS);
 for(const a of enemies(newSession()))assert.deepEqual(a.skills,DEFAULT_SKILLS);
});
