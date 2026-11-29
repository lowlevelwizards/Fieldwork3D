import test from 'node:test';import assert from 'node:assert/strict';
import {initialRoster} from '../src/breach-roster.ts';
import {equippedStudioBuild} from '../src/studio/equipped-build.ts';
import {initialSecondaryEquipment} from '../src/secondary-equipment.ts';
import {arsenalRecipeFromLegacy} from '../src/arsenal/recipes.ts';
test('equipped source is a fresh recipe, not a saved library entry',()=>{
 const m=initialRoster().members[0],before=structuredClone(m);
 const p=equippedStudioBuild(m,'primary');
 assert.equal(p.kind,'primary');assert.deepEqual(p.source.recipe,arsenalRecipeFromLegacy(m.weaponConfiguration));
 assert.doesNotMatch(p.source.id,/^arsenal-[1-9][0-9]*$/);
 assert.equal(equippedStudioBuild(m,null),null);assert.deepEqual(m,before);
});
test('issued secondary is reflected without exporting owned magazines',()=>{
 const m=initialRoster().members[0],issued=initialSecondaryEquipment(m.id,'glock-g19-gen3','belt-left');
 const p=equippedStudioBuild({...m,loadout:{...m.loadout,secondary:issued}},'secondary');
 assert.equal(p.recipe.model,issued.weapon);assert.equal(p.recipe.holster,'belt-left');
 assert.equal(p.recipe.spares.length,issued.spareMagazines.length);assert.equal(p.recipe.loadedMagazineId,undefined);
 assert.equal(equippedStudioBuild(null,'secondary'),null);
});
