import test from 'node:test';
import assert from 'node:assert/strict';
import {createOperatorRig} from '../src/breach-operator-rig.ts';
import {updateOperatorAppearance} from '../src/breach-operator-appearance.ts';
import {readWardrobe,resolvedWardrobe,wardrobeItemsForSlot} from '../src/operator-wardrobe-data.ts';
import {bareLabEquipment} from '../src/operator-lab-baseline.ts';
import {HEADSET_IDS,HEADSET_COLORS,headsetColors,headsetRailAvailable} from '../src/operator-headset-catalog.ts';
import {arcFrontAccessoryFrame,arcHeadsetAccessoryFrame} from '../src/operator-helmet-field-rails.ts';
import {createHeadsetArt,fitHeadsetArt} from '../src/operator-headset-visuals.ts';
import {studioHeadAccessoryGroups} from '../src/studio/head-accessory-model.ts';
test('catalog has only three art families, and unrecognized saved styles clear only that slot',()=>{
 assert.deepEqual(wardrobeItemsForSlot('headset').map(item=>item.id),['comms-none',...HEADSET_IDS]);
 const w=readWardrobe({version:1,styles:{headset:'unknown-retired-model',facewear:'shemagh'}});
 assert.equal(resolvedWardrobe(w).headset,'comms-none');
 assert.equal(w.styles.facewear,'shemagh');
});
test('colors are shared with the previews; mounted active cups are the same item and geometry',()=>{
 const r=createOperatorRig('headset-fit','blue',true),equipment=bareLabEquipment();
 const apply=(headwear,headset,options={})=>updateOperatorAppearance(r,{equipment,wardrobe:readWardrobe({
  version:1,styles:{headwear,headset},...options
 })});
 for(const id of HEADSET_IDS)apply('bare',id);
 const art=r.visualKit.wardrobeHead.headsetArt,active=art['active-comms'];
 assert.ok(art['radio-hook'].art.getObjectByName('ear-receiver')||art['radio-hook'].art.children.length);
 assert.equal(art['passive-defenders'].art.getObjectByName('boom-capsule'),undefined);
 assert.ok(active.headband.visible);
 const rails={headsetColor:'coyote',headsetMount:'rail',helmetField:{rails:true}};
 apply('mich-2001','active-comms',rails);
 assert.equal(active.headband.visible,false);
 assert.equal(active.mounts.visible,false);
 assert.equal(active.shell.color.getHex(),HEADSET_COLORS.coyote.hex);
 const adapter=[...active.rail.values()].find(x=>x.visible);
 assert.ok(adapter&&adapter.children.length===4);
 apply('mich-2001','active-comms',{...rails,helmetField:{rails:false}});
 assert.equal(adapter.visible,false);
 assert.equal(active.mounts.visible,true);
 assert.equal(headsetRailAvailable('pasgt',{rails:true}),false);
 const wardrobe=readWardrobe({version:1,styles:{headwear:'bare',headset:'active-comms'},...rails});
 const entries=studioHeadAccessoryGroups(equipment,wardrobe,0);
 assert.equal(entries.find(g=>g.id==='headset-mount').choices.find(c=>c.id==='rail').disabled,true);
 assert.equal(entries.find(g=>g.id==='headset-color').choices.find(c=>c.selected).id,'coyote');
 r.dispose();
});

test('rear-set headset silhouettes, rear rail shoes and item-specific swatches agree',()=>{
 const palettes=[['black'],['black','orange'],['black','olive','coyote']];
 for(const [index,id] of HEADSET_IDS.entries()){
  const model=createHeadsetArt(id);
  assert.deepEqual(headsetColors(id),palettes[index]);
  const seat=model.art.getObjectByName('headset-ear-seat');
  assert.ok(seat.position.z>0&&seat.position.z<1);
  for(const color of palettes[index]){
   fitHeadsetArt(model,id,color,'bare',false,false);
   assert.equal(model.shell.color.getHex(),HEADSET_COLORS[color].hex);
  }
  fitHeadsetArt(model,id,'black','bare',false,false);
  if(id!=='radio-hook')assert.ok(model.headband.getObjectByName('crown-strap').geometry.parameters.options.depth>=1.9);
  if(id==='active-comms'){
   for(const shell of ['mich-2001','mich-2002']){
    fitHeadsetArt(model,id,'olive',shell,true,true);
    const shoes=model.rail.get(shell+':true').children.filter(o=>o.name==='rail-shoe');
    for(const [index,side] of ['left','right'].entries()){
     const rear=arcHeadsetAccessoryFrame(shell,side);
     assert.ok(rear.position.z>arcFrontAccessoryFrame(shell,side).position.z+1);
     assert.ok(shoes[index].position.distanceTo(rear.position)<.001);
    }
   }
  }
 }
});
