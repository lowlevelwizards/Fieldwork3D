import test from 'node:test';
import assert from 'node:assert/strict';
import {studioComponentGroups,studioComponentTabs,studioHelmetDetailSections} from '../src/studio/appearance-component.ts';
const make=(id,tab)=>({id,tab,label:id,choices:[{id:'x'}]});
const groups=[make('facewear','items'),make('eyewear','items'),make('headset','items'),make('helmet-cut','details'),make('helmet-goggles','details'),make('head-print','materials'),make('face-fabric','materials'),make('mask-body','materials'),make('face-wear','details'),make('eye-frame','materials'),make('goggle-position','details'),make('identity-skin','details')];
test('head components isolate materials and details and retain helmet goggles separately',()=>{
 assert.deepEqual(studioComponentGroups(groups,'head','facewear').map(g=>g.id),['facewear','face-fabric','mask-body','face-wear']);
 assert.deepEqual(studioComponentGroups(groups,'head','eyewear').map(g=>g.id),['eyewear','eye-frame','goggle-position']);
 assert.deepEqual(studioComponentGroups(groups,'head','equipment').map(g=>g.id),['helmet-cut','helmet-goggles','head-print']);
 assert.deepEqual(studioComponentTabs(studioComponentGroups(groups,'head','headset')),['items']);
});
test('empty material or detail groups do not produce tabs',()=>{
 assert.deepEqual(studioComponentTabs([{...make('x','materials'),choices:[]}]),['items']);
 assert.deepEqual(studioComponentGroups([make('knees','items'),make('hem','details')],'legs','knees').map(g=>g.id),['knees']);
});

test('helmet index includes only supported groups and keeps authored IDs',()=>{const index=studioHelmetDetailSections([make('helmet-cut','details'),make('helmet-cover','details'),make('pasgt-slits','details'),make('helmet-addons','details')]);assert.deepEqual([...index.keys()],['Shell & fit','Cover & concealment','Mounts & accessories']);assert.deepEqual(index.get('Cover & concealment').map(g=>g.id),['helmet-cover','pasgt-slits']);});

test('identity no longer leaks into helmet details',()=>assert.deepEqual(studioComponentGroups(groups,'head','identity').map(g=>g.id),['identity-skin']));
