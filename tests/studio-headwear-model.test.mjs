import test from 'node:test';
import assert from 'node:assert/strict';
import {initialEquipmentLoadout,setEquipmentChoice} from '../src/equipment-loadouts.ts';
import {initialWardrobe} from '../src/operator-wardrobe-data.ts';
import {studioAppearanceGroups,editStudioAppearance} from '../src/studio/appearance-model.ts';
import {resolveEffectiveHelmetAppearance} from '../src/operator-helmet-effective-appearance.ts';
const kit=setEquipmentChoice(initialEquipmentLoadout(),'head','head-helmet');
const wardrobe=(shell='ach')=>({...initialWardrobe(),styles:{headwear:shell}});
const pick=(w,group,id)=>editStudioAppearance(kit,w,'head',group,id);
const group=(w,id)=>studioAppearanceGroups(kit,w,'head').find(g=>g.id===id);
test('single ballistic model exposes three cuts and preserves cover, accessories and physical kit',()=>{
 const w={...wardrobe(),helmetSetup:{version:1,cover:'fitted'},helmetField:{rails:true,shroud:true}};
 const before=structuredClone(kit);
 assert.deepEqual(group(w,'helmet-cut').choices.map(c=>c.id),['full','mid','high']);
 const high=pick(w,'helmet-cut','high');assert.equal(high.styles.headwear,'mich-2001');assert.deepEqual(high.helmetSetup,w.helmetSetup);assert.deepEqual(high.helmetField,w.helmetField);assert.deepEqual(kit,before);
 assert.equal(group(w,'head-model').choices.filter(c=>['ach','mich-2001','mich-2002'].includes(c.id)).length,1);
});
test('cover paint is independent and concealed print is retained',()=>{
 const w=wardrobe();assert.equal(group(w,'head-print'),undefined);
 const cover=pick(w,'helmet-cover','fitted'),print=group(cover,'head-print').choices.find(c=>c.camo);
 const printed=pick(cover,'head-print',print.id),solid=group(printed,'head-solid').choices.find(c=>!c.selected);
 const painted=pick(printed,'head-solid',solid.id);assert.equal(painted.headwearCamo,print.camo);
 const bare=pick(painted,'helmet-cover','none');assert.equal(bare.headwearCamo,print.camo);assert.equal(group(bare,'head-print'),undefined);
});
test('prerequisites block incompatible toggles, support explicit repairs and allow clearing active options',()=>{
 const w=wardrobe();const b=group(w,'helmet-structure').choices.find(c=>c.id==='bungees');
 assert.equal(b.disabled,true);assert.equal(pick(w,'helmet-structure','bungees'),w);
 const mounted=pick(w,'helmet-structure','bungees:repair');assert.equal(mounted.helmetField.rails,true);assert.equal(mounted.helmetField.shroud,true);
 const enabled=pick(mounted,'helmet-structure','bungees');assert.equal(enabled.helmetField.bungees,true);
 const disabled=pick(enabled,'helmet-structure','bungees');assert.equal(disabled.helmetField.bungees,false);
 const effective=resolveEffectiveHelmetAppearance({shell:'ach',helmetField:enabled.helmetField});assert.equal(effective.field.bungees,true);
});
test('PASGT retains its separate controls and disallows battery pack',()=>{
 const w=wardrobe('pasgt');assert.equal(group(w,'helmet-cut'),undefined);
 assert.ok(group(w,'pasgt-band'));assert.equal(group(w,'helmet-band'),undefined);
 const battery=group(w,'helmet-addons').choices.find(c=>c.id==='battery');assert.equal(battery.disabled,true);
 const covered=pick(w,'helmet-cover','fitted');const net=pick(covered,'pasgt-concealment','net');assert.equal(group(net,'pasgt-band'),undefined);
});

test('historical helmet details are model-specific, retain independent cover preferences and preserve kit',()=>{
 const w=wardrobe('m1-steel'),before=structuredClone(kit);
 const covered=pick(w,'m1-cover','fitted');const print=group(covered,'m1-cover-print').choices.find(c=>c.camo);
 const printed=pick(covered,'m1-cover-print',print.id);const bare=pick(printed,'m1-cover','none');
 assert.equal(bare.helmetCoverCamo,print.camo);assert.equal(group(bare,'m1-cover-print'),undefined);
 const scrim=group(bare,'m1-scrim').choices.find(c=>c.id==='field');assert.match(scrim.note,/Requires band or net/);
 assert.equal(pick(bare,'m1-scrim','field').helmetScrim,'field');
 assert.equal(pick(wardrobe('soviet-steel'),'ssh40-strap','unfastened').ssh40Chinstrap,'unfastened');
 assert.equal(pick(wardrobe('ddr-m56'),'m56-shell','early-rivets').m56Details,'early-rivets');
 assert.equal(group(wardrobe('ach'),'m1-cover'),undefined);assert.deepEqual(kit,before);
});
