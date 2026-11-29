import test from 'node:test';import assert from 'node:assert/strict';
import {initialRoster} from '../src/breach-roster.ts';
import {captureKitPreset,readKitPreset,readKitPresets,commitKitPresets,applyStudioKitPreset,applyStudioAppearancePreset} from '../src/studio/kit-presets.ts';
import {createStudioRosterDraft} from '../src/studio/roster-draft.ts';
test('configuration snapshot contains no career, owner or issued magazine data',()=>{
 const m=initialRoster().members[0],p=captureKitPreset(m,' Test ');assert.ok(p);assert.equal(p.name,'Test');
 assert.equal(p.primary.version,2);assert.equal(p.magazines,undefined);assert.equal(p.id,undefined);assert.equal(p.loadedMagazineId,undefined);
 assert.deepEqual(readKitPreset({...p,slots:{...p.slots,head:'invalid'}}),null);
 assert.equal(readKitPresets({version:1,presets:[p,p]}).length,1);
 const failed=commitKitPresets([p],[],()=>{throw Error('quota');});assert.equal(failed.saved,false);assert.deepEqual(failed.presets,[p]);
});
test('applying configuration cannot change another operator and rejected recipe is inert',()=>{
 const r=initialRoster(),p=captureKitPreset(r.members[0],'source'),m=r.members[1],d=createStudioRosterDraft(r);
 assert.equal(applyStudioKitPreset(r,m.id,{...p,primary:null}),r);
 const next=applyStudioKitPreset(r,m.id,p);
 if(next!==r){assert.deepEqual(next.members[0],r.members[0]);assert.deepEqual(next.members.slice(2),r.members.slice(2));assert.equal(next.members[1].id,m.id);assert.equal(next.members[1].callsign,m.callsign);assert.equal(d.change(m.id,s=>applyStudioKitPreset(s,m.id,p)),'changed');assert.equal(d.undo(),true);assert.deepEqual(d.read(),r);}
});
test('appearance preset keeps physical kit and magazine serials untouched',()=>{
 const r=initialRoster(),m=r.members[0],next=applyStudioAppearancePreset(r,m.id,r.members[1].wardrobe);
 assert.deepEqual(next.members[0].loadout,m.loadout);assert.deepEqual(next.members[0].magazines,m.magazines);
});
