import test from 'node:test';
import assert from 'node:assert/strict';
import {AI_GROUP_KINDS} from '../src/breach-ai-group-profiles.ts';
import {OPPOSITION_ORGANIZATIONS} from '../src/opposition-organizations.ts';
import {enemyKitForEncounter} from '../src/breach-enemy-loadouts.ts';
import {issueNpcAmbientLight,updateNpcAmbientLight} from '../src/breach-npc-ambient-light.ts';
import {operatorLightKind,operatorLightEmitting} from '../src/equipment-weapon-light-operations.ts';
import {resolvedWardrobe,wardrobeItem} from '../src/operator-wardrobe-data.ts';
import {headwearColorChoices} from '../src/operator-headwear-colors.ts';
import {npcIdentity} from '../src/breach-ai-identity.ts';
import {newSession,enemies} from '../src/breach-game.ts';
import {generateSite} from '../src/breach-site.ts';
import {setSessionLightingMode} from '../src/equipment-site-power.ts';
import {snapshot,applyReplayFrame} from '../src/breach-replay.ts';

test('all faction families have deterministic career art variants with unchanged weapon and protection classes',()=>{
 for(const kind of AI_GROUP_KINDS){
  const details=new Set();
  for(let i=0;i<40;i++){
   const group={kind,id:'g'},legacy=enemyKitForEncounter({role:'occupant'},i,i,group);
   const kit=enemyKitForEncounter({role:'occupant'},i,i,group,{careerAppearance:true});
   assert.deepEqual(kit,enemyKitForEncounter({role:'occupant'},i,i,group,{careerAppearance:true}));
   assert.equal(kit.preset.id,legacy.preset.id);
   assert.equal(kit.armorIntegrity,legacy.armorIntegrity);
   assert.equal(kit.helmetIntegrity,legacy.helmetIntegrity);
   assert.equal(kit.equipment.slots.rig,legacy.equipment.slots.rig);
   const look=resolvedWardrobe(kit.wardrobe,kit.equipment);
   for(const slot of ['top','trousers','headwear','facewear','eyewear','armorStyle','rigStyle','headset'])
    assert.ok(wardrobeItem(slot,look[slot]),slot+' '+look[slot]);
   if(kit.wardrobe.headwearColor&&look.headwear!=='bare')
    assert.ok(headwearColorChoices(look.headwear).includes(kit.wardrobe.headwearColor));
   details.add(look.facewear+'/'+look.headwear+'/'+look.eyewear);
  }
  assert.ok(details.size>3,kind);
 }
 for(const org of OPPOSITION_ORGANIZATIONS)for(const kind of org.kinds){
  const kit=enemyKitForEncounter({role:'occupant'},14,0,{kind,id:'org',organizationId:org.id},
   {careerAppearance:true,operationsOpposition:org.force});
  assert.ok(resolvedWardrobe(kit.wardrobe,kit.equipment).top);
 }
});
test('issued lamps use existing fitting rules, have seeded visual variety, and no permanently stowed fallback',()=>{
 const counts={};let total=0;
 for(const kind of AI_GROUP_KINDS)for(let i=0;i<100;i++){
  const seed=14,id=kind+i,kit=enemyKitForEncounter({role:'occupant'},seed,i,{kind,id:'g'+i},{careerAppearance:true});
  const actor={id,side:'red',health:4,encounterRole:'occupant',...kit,weaponLightOn:false,
   npcIdentity:npcIdentity(seed,id,undefined,'occupant',undefined,kind)};
  const copy=structuredClone(actor);
  issueNpcAmbientLight(actor,seed);issueNpcAmbientLight(copy,seed);assert.deepEqual(actor,copy);
  const s={site:{encounter:{}},lightingMode:'night',seconds:0,illuminationRevision:0};
  updateNpcAmbientLight(s,actor);
  const kindOfLight=operatorLightKind(actor);
  counts[kindOfLight??'none']=(counts[kindOfLight??'none']??0)+1;
  if(actor.npcAmbientLight){total++;assert.ok(operatorLightEmitting(actor,s.seconds),kind+' '+kindOfLight);}
  s.lightingMode='day';updateNpcAmbientLight(s,actor);assert.equal(actor.weaponLightOn,false);
 }
 assert.ok(total>200&&total<450,JSON.stringify(counts));
 assert.ok(counts.headlamp>0&&counts.webbing>0,JSON.stringify(counts));
 console.log('NPC lamp issue sample',counts);
});
test('actual generated career session and replay retain recorded light and outfit issue',()=>{
 const site=generateSite(14,'small',undefined,{mission:'clear',careerBand:2,livingNpc:true,groupProfile:'armed-irregulars'});
 const state=newSession(0,14,'floor-plan','small','clear',site,{enableCivilians:true});
 setSessionLightingMode(state,'night');
 assert.ok(enemies(state).length);
 const issue=a=>[a.id,a.wardrobe,a.equipment.slots,!!a.npcHeadlamp,a.weaponLightOn,operatorLightKind(a)];
 const before=enemies(state).map(issue);
 const f=snapshot(state);
 applyReplayFrame(state,f);
 const after=enemies(state).map(issue);
 assert.deepEqual(JSON.parse(JSON.stringify(after)),JSON.parse(JSON.stringify(before)));
});
