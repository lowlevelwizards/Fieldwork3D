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
test('missing belt is quoted atomically and invalid model still rejects',()=>{
 const r=initialRoster(),id=r.members[0].id,recipe=factoryGlockRecipe('glock-g19-gen3');
 const without={...r,members:r.members.map(m=>m.id===id?{...m,loadout:{...m.loadout,slots:{...m.loadout.slots,belt:'belt-none'}}}:m)};
 const q=quoteStudioSecondary(without,id,recipe);
 assert.equal(q.ok,true,q.reason);assert.equal(q.autoBelt,'belt-standard');
 assert.equal(without.members[0].loadout.slots.belt,'belt-none');
 const next=applyStudioSecondary(without,id,recipe);
 assert.equal(next.members[0].loadout.slots.belt,'belt-standard');
 assert.equal(next.members[0].loadout.secondary.weapon,recipe.model);
 assert.deepEqual(next.members.slice(1),without.members.slice(1));
 assert.deepEqual(next.members[0].magazines.map(m=>[m.id,m.rounds]).sort(),without.members[0].magazines.map(m=>[m.id,m.rounds]).sort());
 const removed=applyStudioSecondary(next,id,null);assert.equal(removed.members[0].loadout.slots.belt,'belt-standard');
 assert.equal(applyStudioSecondary(r,id,{...recipe,model:'m9'}),r);
});
