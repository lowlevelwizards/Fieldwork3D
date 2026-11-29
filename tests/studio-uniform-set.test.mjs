import test from 'node:test';
import assert from 'node:assert/strict';
import {initialRoster} from '../src/breach-roster.ts';
import {equipStudioDetailedGear} from '../src/studio/detailed-gear.ts';
import {matchStudioUniform} from '../src/studio/uniform-set.ts';
import {createStudioRosterDraft} from '../src/studio/roster-draft.ts';
import {studioAppearanceGroups,editStudioAppearance} from '../src/studio/appearance-model.ts';
import {resolvedWardrobe} from '../src/operator-wardrobe-data.ts';
test('match cut is validated against live operator and undo restores whole outfit',()=>{
 let r=initialRoster();const id=r.members[0].id;
 r=equipStudioDetailedGear(r,id,'top','look:acu-shirt');
 r=equipStudioDetailedGear(r,id,'legs','look:bdu-trousers');
 const d=createStudioRosterDraft(r);
 assert.equal(matchStudioUniform(r,id,'top','bdu-trousers'),r);
 assert.equal(d.change(id,state=>matchStudioUniform(state,id,'top','acu-trousers')),'changed');
 const m=d.read().members[0];assert.equal(resolvedWardrobe(m.wardrobe,m.loadout).trousers,'acu-trousers');
 assert.deepEqual(m.loadout,r.members[0].loadout);
 assert.deepEqual(m.wardrobe.fabricCamo,r.members[0].wardrobe.fabricCamo);
 assert.equal(d.undo(),true);assert.deepEqual(d.read(),r);
});
test('fill-unset coordination preserves explicit material and physical kit',()=>{
 const m=initialRoster().members[0],kit=m.loadout,before=structuredClone(kit);
 const w={...m.wardrobe,fabricSolids:{...m.wardrobe.fabricSolids,armor:'black'}};
 const g=studioAppearanceGroups(kit,w,'top').find(g=>g.id==='outfit-coordination');
 assert.ok(g);const next=editStudioAppearance(kit,w,'top',g.id,'fill');
 assert.equal(next.fabricSolids.armor,'black');assert.deepEqual(kit,before);
 assert.equal(editStudioAppearance(kit,w,'top',g.id,'invalid'),w);
});
