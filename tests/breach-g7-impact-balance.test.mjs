import test from 'node:test';
import assert from 'node:assert/strict';
import {WEAPONS,woundSeverity} from '../src/breach-combat.ts';
import {enemies,team} from '../src/breach-game.ts';
import {FAMILY_PRESETS} from '../src/equipment-weapon-families.ts';
import {initialWeaponConfiguration,selectWeaponFamilyPreset} from '../src/equipment-weapon-assemblies.ts';
import {weaponImpactProfile,severeWoundChance} from '../src/equipment-weapon-impact.ts';
import {weaponRatingsForConfiguration,sidearmWeaponRatings} from '../src/arsenal/weapon-ratings.ts';
import {GLOCK_9MM_WEAPON} from '../src/secondary-ballistics.ts';
import {runStage1Scenario,stage1ContactSite} from './fixtures/breach-stage1-contract-runner.mjs';

const config=(w,preset)=>selectWeaponFamilyPreset(initialWeaponConfiguration(w),preset);

test('all primary presets share close impact by ammo and display the live balance tier',()=>{
 const byAmmo=new Map();
 for(const {id,weapon:w} of FAMILY_PRESETS){
  const c=config(w,id),p=weaponImpactProfile(WEAPONS[w],c);
  const {ammo,rows}=weaponRatingsForConfiguration(c);
  const close=severeWoundChance(p,20);
  const display=rows.find(r=>r.id==='damage').pips;
  assert.ok(close>0&&close<=.55,id);
  assert.equal(severeWoundChance(p,320),0,id);
  if(byAmmo.has(ammo))assert.deepEqual(byAmmo.get(ammo),[close,display],id);
  else byAmmo.set(ammo,[close,display]);
 }
 assert.equal(byAmmo.size,6);
 const pistol=sidearmWeaponRatings('glock-g26');
 assert.deepEqual(byAmmo.get(pistol.ammo),[
  severeWoundChance(weaponImpactProfile(GLOCK_9MM_WEAPON,undefined,true),20),
  pistol.rows.find(r=>r.id==='damage').pips
 ]);
 assert.ok(byAmmo.get('7.62×51 mm')[1]>byAmmo.get('5.56×45 mm')[1]);
 assert.ok(byAmmo.get('12 gauge')[1]>byAmmo.get('7.62×51 mm')[1]);
});

test('barrel category only shifts falloff; legacy and protected outcomes stay bounded',()=>{
 const long=weaponImpactProfile(WEAPONS.rifle,config('rifle','ar-m16a2'));
 const short=weaponImpactProfile(WEAPONS.carbine,config('carbine','ar-m4a1'));
 assert.equal(severeWoundChance(short,20),severeWoundChance(long,20));
 assert.ok(severeWoundChance(long,200)>severeWoundChance(short,200));
 assert.ok(long.fadeTo/short.fadeTo<1.14);
 const heavy=weaponImpactProfile(WEAPONS.rifle,config('rifle','fal-5000'));
 assert.equal(woundSeverity(WEAPONS.rifle,20,true,0,heavy),1);
 assert.equal(woundSeverity(WEAPONS.rifle,20,false,0,heavy),2);
 assert.equal(woundSeverity(WEAPONS.rifle,20,false,.9,heavy),1);
 assert.equal(woundSeverity(WEAPONS.rifle,20,false,0),1);
 assert.equal(woundSeverity(WEAPONS.shotgun,50,false,.5),2);
 assert.equal(woundSeverity(WEAPONS.shotgun,51,false,0),1);
});

test('live resolved wound and replay agree; the same generic rifle class retains legacy balance',()=>{
 const run=(preset)=>runStage1Scenario({
  site:{...stage1ContactSite(),seed:30,spawn:[{x:220,y:200}],enemies:[{x:355,y:200}]},
  ticks:132,sampleEvery:132,record:true,
  configure(s){
   const [a]=team(s),[b]=enemies(s);
   s.operators=[a,b];
   a.weapon='rifle';
   a.weaponConfiguration=preset?config(a.weapon,preset):undefined;
   a.heading=0;a.weaponYaw=0;a.firePolicy='engage';a.aim=.95;
   b.heading=0;b.weaponYaw=0;b.equipment=undefined;b.armedReadyAt=99;
  }
 });
 const configured=run('fal-5000'),legacy=run();
 const hit=result=>result.recorder.ballistics.shots.find(s=>s.side==='blue'&&s.hit);
 const first=hit(configured),fallback=hit(legacy);
 assert.deepEqual([first.healthBefore,first.healthAfter,first.nominalCaliberAtFire],[4,2,'7.62×51 mm']);
 assert.deepEqual([fallback.healthBefore,fallback.healthAfter,fallback.nominalCaliberAtFire],[4,3,undefined]);
 assert.equal(configured.last.actors.find(a=>a.id===first.targetId).health,0);
 assert.equal(first.ignitionEvidence.receiver,'fal-50-receiver');
});
