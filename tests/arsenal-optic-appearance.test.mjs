import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {initialWeaponConfiguration,selectWeaponFamilyPreset,setWeaponAttachment,
 resolveWeaponAssembly,sameWeaponConfiguration} from '../src/equipment-weapon-assemblies.ts';
import {buildWeaponAccessories} from '../src/breach-weapon-accessories.ts';
import {arsenalRecipeFromLegacy,arsenalRecipeToLegacy,readArsenalRecipe,
 arsenalRecipeVisualKey} from '../src/arsenal/recipes.ts';
import {createArsenalDraft,editArsenalOpticAppearance,undoArsenalDraft} from '../src/arsenal/editor-state.ts';
import {WEAPON_ACCESSORY_STEEL as steel,WEAPON_ACCESSORY_POLYMER as dark}
 from '../src/weapons/geometry/weapon-visual-palette.ts';
import {opticVisualSeat} from '../src/weapons/geometry/optic-visual-seating.ts';
import {opticAppearanceChoices} from '../src/weapons/geometry/optic-appearance.ts';

const build=(preset,weapon,mount,opt)=>{
 let x=selectWeaponFamilyPreset(initialWeaponConfiguration(weapon),preset);
 if(mount)x=setWeaponAttachment(x,'opticMount',mount);
 x=setWeaponAttachment(x,'optic',opt);
 assert.equal(x.slots.optic,opt);
 return x;
};
const keys=['lengthScale','massKg','balanceX','rotationalInertia','muzzleX','muzzleY',
 'stockX','primaryX','primaryY','supportX','supportY','sightHeight','mounted'];
test('six sight appearances share existing equipment and survive save, preview keys and Undo',()=>{
 for(const id of ['optic-reflex','optic-magnified']){
  const basic=build('ar-m4a1','carbine',null,id);
  const recipe=arsenalRecipeFromLegacy(basic),draft=createArsenalDraft(recipe);
  const prev=resolveWeaponAssembly(basic);
  for(const [i,{id:look}] of opticAppearanceChoices(id).entries()){
   const edit=editArsenalOpticAppearance(draft,look);
   const saved=readArsenalRecipe(JSON.parse(JSON.stringify(edit.working)));
   const config=arsenalRecipeToLegacy(saved);
   assert.equal(config.opticAppearance,i===0?undefined:look);
   assert.equal(sameWeaponConfiguration(basic,config),i===0);
   assert.equal(arsenalRecipeVisualKey(recipe)===arsenalRecipeVisualKey(saved),i===0);
   const current=resolveWeaponAssembly(config);
   for(const key of keys)assert.deepEqual(current[key],prev[key],key);
   assert.equal(undoArsenalDraft(edit).working.opticAppearance,undefined);
   assert.equal(setWeaponAttachment(config,'optic','optic-irons').opticAppearance,undefined);
  }
 }
});
test('all standard sight housings are seated with distinct silhouettes on supported families',()=>{
 const list=[['ar-m4a1','carbine',null],['ak-ak74m','rifle','optic-ak-side-picatinny'],
  ['hk-mp5a3','smg','optic-hk-claw']];
 for(const [preset,type,mount] of list){
  for(const id of type==='smg'?['optic-reflex']:['optic-reflex','optic-magnified']){
   const basic=build(preset,type,mount,id);
   const seat=opticVisualSeat(basic,resolveWeaponAssembly(basic).mounted.optic.mountX);
   const shapes=new Set();
   for(const [i,look] of opticAppearanceChoices(id).entries()){
    const g=buildWeaponAccessories(i===0?basic:{...basic,opticAppearance:look.id},steel,dark);
    const merged=new T.Box3();
    g.traverse(o=>{
     if(!(o instanceof T.Mesh)||!o.name.startsWith('weapon-accessory-optic-'))return;
     merged.union(new T.Box3().setFromObject(o));
    });
    assert.ok(Math.abs(merged.min.y-seat.supportY)<.001,look.id+' base must touch seat');
    assert.ok(Math.abs(merged.max.x-seat.x)<4&&Math.abs(merged.min.x-seat.x)<4);
    const s=merged.getSize(new T.Vector3());
    shapes.add(s.toArray().map(n=>n.toFixed(2)).join(','));
    g.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()});
   }
   assert.equal(shapes.size,opticAppearanceChoices(id).length,preset);
  }
 }
});
