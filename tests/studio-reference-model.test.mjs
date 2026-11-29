import test from 'node:test';
import assert from 'node:assert/strict';
import {initialRoster} from '../src/breach-roster.ts';
import {createStudioRosterDraft} from '../src/studio/roster-draft.ts';
import {previewStudioReference,applyStudioReference} from '../src/studio/reference-model.ts';
test('reference preview is transient and carries no live magazines',()=>{
 const r=initialRoster(),before=structuredClone(r),m=r.members[0];
 const p=previewStudioReference(m,'us-army-m81-1990');
 assert.equal(p.id,m.id);assert.deepEqual(p.magazines,[]);assert.equal(p.reserve,0);assert.deepEqual(r,before);
});
test('compatible historical look preserves actual kit, weapons, identity and other members; undo includes provenance',()=>{
 const r=initialRoster(),m=r.members[0],d=createStudioRosterDraft(r);
 assert.equal(d.change(m.id,s=>applyStudioReference(s,m.id,{kind:'reference',id:'us-army-m81-1990'})),'changed');
 const next=d.read(),n=next.members[0];assert.deepEqual(n.loadout,m.loadout);assert.deepEqual(n.weaponConfiguration,m.weaponConfiguration);
 assert.equal(n.appearanceSeed,m.appearanceSeed);assert.deepEqual(n.magazines,m.magazines);assert.deepEqual(next.members.slice(1),r.members.slice(1));
 assert.equal(n.studioReference.referenceId,'us-army-m81-1990');assert.equal(n.studioReference.kind,'reference-look');
 assert.equal(d.undo(),true);assert.deepEqual(d.read(),r);
 assert.equal(applyStudioReference(r,m.id,{kind:'reference',id:'unknown'}),r);
});
