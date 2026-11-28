import test from 'node:test';import assert from 'node:assert/strict';
import {initialRoster} from '../src/breach-roster.ts';
import {factoryGlockRecipe} from '../src/arsenal/glock-saved-builds.ts';
import {proposeStudioSecondary,quoteStudioSecondary,applyStudioSecondary,captureStudioSecondary} from '../src/studio/secondary-draft.ts';
test('same model customization preserves owned magazine identities and rounds',()=>{
 const m=initialRoster().members[0],recipe=factoryGlockRecipe('glock-g19-gen3'),issued=proposeStudioSecondary(m,recipe);
 assert.equal(issued.weapon,recipe.model);
 const worn={...m,loadout:{...m.loadout,secondary:{...issued,loadedRounds:3,spareMagazines:issued.spareMagazines.map(x=>({...x,rounds:2}))}}};
 const next=proposeStudioSecondary(worn,{...recipe,holster:'belt-left'});
 assert.equal(next.loadedMagazineId,issued.loadedMagazineId);assert.equal(next.loadedRounds,3);
 assert.deepEqual(next.spareMagazines,worn.loadout.secondary.spareMagazines);assert.equal(next.holster,'belt-left');
 assert.equal(captureStudioSecondary({...worn,loadout:{...worn.loadout,secondary:next}}).holster,'belt-left');
});
test('no belt and invalid model reject entire secondary proposal',()=>{
 const r=initialRoster(),id=r.members[0].id,recipe=factoryGlockRecipe('glock-g19-gen3');
 const without={...r,members:r.members.map(m=>m.id===id?{...m,loadout:{...m.loadout,slots:{...m.loadout.slots,belt:'belt-none'}}}:m)};
 assert.equal(quoteStudioSecondary(without,id,recipe).ok,false);
 assert.equal(applyStudioSecondary(without,id,recipe),without);
 assert.equal(applyStudioSecondary(r,id,{...recipe,model:'m9'}),r);
});
