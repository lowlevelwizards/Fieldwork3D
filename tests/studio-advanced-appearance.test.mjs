import test from 'node:test';
import assert from 'node:assert/strict';
import {initialEquipmentLoadout,setEquipmentChoice} from '../src/equipment-loadouts.ts';
import {initialWardrobe,readWardrobe} from '../src/operator-wardrobe-data.ts';
import {studioAppearanceGroups,editStudioAppearance} from '../src/studio/appearance-model.ts';
const group=(kit,w,slot,id)=>studioAppearanceGroups(kit,w,slot).find(g=>g.id===id);
test('flannel switches only top material; other fabric channels and kit remain unchanged',()=>{
 const kit=setEquipmentChoice(initialEquipmentLoadout(),'top','top-light'),before=structuredClone(kit);
 const w={...initialWardrobe(),styles:{top:'button-up-shirt'},fabricSolids:{top:'khaki',trousers:'olive-drab'}};
 const next=readWardrobe(editStudioAppearance(kit,w,'top','top-colorway','flannel-green'));
 assert.equal(next.topColorway,'flannel-green');assert.equal(next.fabricSolids?.top,undefined);
 assert.equal(next.fabricSolids.trousers,'olive-drab');assert.deepEqual(kit,before);
});
test('period rig load controls are contextual, cosmetic and validated',()=>{
 const kit=setEquipmentChoice(initialEquipmentLoadout(),'rig','rig-full'),before=structuredClone(kit);
 const w={...initialWardrobe(),styles:{rigStyle:'m1956-lce'}};
 assert.ok(group(kit,w,'rig','m1956-load'));assert.equal(group(kit,w,'rig','alice-load'),undefined);
 const next=editStudioAppearance(kit,w,'rig','m1956-load','early');
 assert.equal(readWardrobe(next).m1956Variant,'early');assert.deepEqual(kit,before);
 assert.equal(editStudioAppearance(kit,w,'rig','m1956-load','invented'),w);
});
test('identity marking choices enforce catalog slot eligibility',()=>{
 const kit=initialEquipmentLoadout(),w=initialWardrobe();
 assert.ok(!group(kit,w,'top','marking:leftShoulder').choices.some(c=>c.id==='flag-us-reversed'));
 const next=editStudioAppearance(kit,w,'top','marking:rightShoulder','flag-us-reversed');
 assert.equal(next.markings.rightShoulder,'flag-us-reversed');
 assert.deepEqual(editStudioAppearance(kit,next,'top','marking:rightShoulder','none').markings,{});
});

import {rigColorAssembly} from '../src/operator-rig-authenticity-policy.ts';
test('rig material override groups follow the selected physical assembly, including stale preferences',()=>{for(const [id,physical] of [['no-rig','rig-none'],['micro-rig','rig-light'],['chest-placard','rig-light'],['chicom-rig','rig-light'],['light-rig','rig-light'],['bandolier','rig-light'],['field-webbing','rig-full'],['full-chest','rig-full'],['split-front','rig-full'],['alice-lc2','rig-full'],['m1956-lce','rig-full'],['lbv','rig-full'],['sadf-webbing','rig-full']]){const kit=setEquipmentChoice(initialEquipmentLoadout(),'rig',physical),w={...initialWardrobe(),styles:{rigStyle:id},pouchSolid:'khaki',strapSolid:'khaki'};const assembly=rigColorAssembly(id);assert.equal(!!group(kit,w,'rig','pouchSolid'),assembly.detachablePouches,id);assert.equal(!!group(kit,w,'rig','strapSolid'),assembly.replaceableHarness,id);if(!assembly.detachablePouches)assert.equal(editStudioAppearance(kit,w,'rig','pouchSolid','black'),w);}});
