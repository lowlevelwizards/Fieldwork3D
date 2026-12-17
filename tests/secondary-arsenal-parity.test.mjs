import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildGlockAppearance,clearGlockAppearance}
 from '../src/weapons/geometry/glock-family-silhouettes.ts';
import {normalizeGlockCustomization,readGlockCustomization,
 defaultGlockCustomization}
 from '../src/weapons/geometry/glock-customization.ts';
import {initialSecondaryEquipment,readSecondaryEquipment,secondaryRoundTotal,
 secondaryLoadMass,SECONDARY_CAPACITY} from '../src/secondary-equipment.ts';
import {factoryGlockRecipe,readGlockRecipe,emptyGlockLibrary,
 createGlockSavedBuild,renameGlockSavedBuild,duplicateGlockSavedBuild,
 deleteGlockSavedBuild,readGlockLibrary} from '../src/arsenal/glock-saved-builds.ts';

import {sidearmWeaponRatings} from '../src/arsenal/weapon-ratings.ts';

test('Secondary Arsenal: builds are recipes, never loaded ammunition or operator stock',()=>{
 const base=factoryGlockRecipe('glock-g19x');
 assert.deepEqual(base.spares,['belt','belt']);
 assert.equal('loadedRounds' in base,false);
 assert.equal('loadedMagazineId' in base,false);
 const lib=createGlockSavedBuild(emptyGlockLibrary(),base,'  Duty   Glock   ');
 assert.ok(lib);assert.equal(lib.build.name,'Duty Glock');
 const serialized=JSON.stringify(lib.library);
 const loaded=readGlockLibrary(serialized);
 assert.deepEqual(loaded,lib.library);
 assert.equal(readGlockRecipe({version:1,model:'fake',holster:'belt-right',spares:[]}),null);
 assert.equal(readGlockRecipe({...base,spares:['invalid']}),null);
 assert.equal(readGlockRecipe({...base,spares:Array(7).fill('belt')}),null);
 assert.equal(readGlockRecipe({...base,holster:'shoulder'}),null);
});
test('Secondary Arsenal: rename/duplicate/delete and corrupt saved-build rejection',()=>{
 const first=createGlockSavedBuild(emptyGlockLibrary(),
  factoryGlockRecipe('glock-g19-gen3'),'Factory');
 const renamed=renameGlockSavedBuild(first.library,first.build.id,'My G19');
 assert.equal(renamed.builds[0].name,'My G19');
 const copy=duplicateGlockSavedBuild(renamed,first.build.id);
 assert.ok(copy);
 assert.equal(copy.library.builds.length,2);
 assert.notEqual(copy.build.id,first.build.id);
 const without=deleteGlockSavedBuild(copy.library,first.build.id);
 assert.equal(without.builds.length,1);
 assert.equal(readGlockLibrary(JSON.stringify({
  version:1,builds:[...copy.library.builds,
   {...copy.build,id:'glock-build-1',recipe:{...copy.build.recipe,model:'unrecognized'}}]
 })).builds.length,2);
 assert.deepEqual(readGlockLibrary('{'),emptyGlockLibrary());
});
test('Secondary Arsenal: same interactive presentation affordances with honest equipment gate',()=>{
 const gallery=readFileSync(new URL('../src/arsenal/glock-gallery.ts',import.meta.url),'utf8');
 const chrome=readFileSync(new URL('../src/arsenal/gallery-chrome.ts',import.meta.url),'utf8');
 const wb=readFileSync(new URL('../src/arsenal/glock-workbench.ts',import.meta.url),'utf8');
 const viewport=readFileSync(new URL('../src/arsenal/glock-viewport.ts',import.meta.url),'utf8');
 for(const token of ['arsenal-search','arsenal-filters','arsenal-grid','OPEN WORKBENCH'])
  assert.ok(chrome.includes(token),'Missing shared chrome '+token);
 for(const token of ['SAVED','renameGlockSavedBuild','duplicateGlockSavedBuild',
  'deleteGlockSavedBuild'])
  assert.ok(gallery.includes(token),'Missing Glock authority '+token);
 for(const token of ['UNDO','REDO','FIT',
  'CHOOSE MODEL','LOAD BUILD','SAVE BUILD','role','dialog','sidearmWeaponRatings','weaponRatingSummary'])
  assert.ok(wb.includes(token),'Missing '+token);
 for(const [model,capacity] of Object.entries(SECONDARY_CAPACITY))
  assert.equal(sidearmWeaponRatings(model).capacity,capacity+' rounds',model);
 for(const token of ['pointerdown','pointermove','wheel','ResizeObserver',
  'clearSidearmPreview','setPixelRatio'])
  assert.ok(viewport.includes(token),'Missing '+token);
 assert.ok(wb.includes('Assign sidearms, holsters and spare magazines in Quick Play equipment.'));
 assert.doesNotMatch(wb,/EQUIP TO|operatorName|CARRY_PLACES|glock-wb-location/);
 assert.match(wb,/const applyButton=context\.onApply&&context\.quote\?action\(/);
 assert.match(wb,/if\(applyButton\)tabs\.append\(carryTab\)/);
 assert.match(wb,/if\(surface\.disposed\|\|!context\.onApply\|\|!context\.quote\|\|applyButton\.disabled\)return/);
 assert.match(gallery,/else openGlockWorkbench\(recipeForSelection\(\),\{onLibraryChange\}\)/);
 assert.doesNotMatch(wb,/OPPOSITE|CLAY|sideButton/);
});

test('P6: physically mounted optic and light are real compact geometry, not preview overlays',()=>{
 const selected={finish:'coyote',optic:'micro',light:'compact'};
 assert.equal(readGlockCustomization('glock-g19-gen5-mos',selected)?.optic,'micro');
 assert.equal(readGlockCustomization('glock-g26',selected),null);
 const normalized=normalizeGlockCustomization('glock-g26',selected);
 assert.equal(normalized.optic,'none');
 assert.equal(normalized.light,'none');
 const installed=buildGlockAppearance('glock-g19-gen5-mos',{customization:selected});
 assert.ok(installed.getObjectByName('glock-installed-micro-optic'));
 assert.ok(installed.getObjectByName('glock-installed-rail-light'));
 assert.ok(installed.getObjectByName('glock-optic-window'));
 clearGlockAppearance(installed);
 const factory=buildGlockAppearance('glock-g19-gen5-mos',{
  customization:defaultGlockCustomization()});
 assert.equal(factory.getObjectByName('glock-installed-micro-optic'),undefined);
 clearGlockAppearance(factory);
});
test('P6: hot-swapped secondary hardware conserves owned ammo and affects only physical mass',()=>{
 const base=initialSecondaryEquipment('rook','glock-g19-gen5-mos');
 const modified={...base,customization:{finish:'black',optic:'micro',light:'compact'}};
 const total=secondaryRoundTotal(modified);
 const read=readSecondaryEquipment(JSON.stringify(modified),'rook');
 // Loadout reader takes the saved object, not a serialized string.
 const restored=readSecondaryEquipment(modified,'rook');
 assert.equal(read.weapon,null);
 assert.equal(restored.customization.optic,'micro');
 assert.equal(restored.customization.light,'compact');
 assert.equal(secondaryRoundTotal(restored),total);
 assert.ok(secondaryLoadMass(restored)>secondaryLoadMass(base));
 assert.equal(readSecondaryEquipment({
  ...modified,weapon:'glock-g26'},'rook').weapon,null,
  'a forged sidearm model cannot reuse another model serial inventory');
});
test('P6: saved V1 recipes migrate visually without creating ammunition',()=>{
 const legacy={version:1,model:'glock-g19-gen5-mos',
  holster:'belt-right',spares:['belt','belt']};
 const valid=readGlockRecipe(legacy);
 assert.equal(valid.customization.optic,'none');
 const modified={...valid,customization:{finish:'coyote',optic:'micro',light:'compact'}};
 assert.equal(readGlockRecipe(modified).customization.optic,'micro');
 assert.equal(readGlockRecipe({...modified,model:'glock-g26'}),null);
});


test('S5 gallery parity: secondary uses the primary hero/browser hierarchy, with optional utilities',()=>{
 const primary=readFileSync(new URL('../src/arsenal/gallery-main.ts',import.meta.url),'utf8');
 const secondary=readFileSync(new URL('../src/arsenal/glock-gallery.ts',import.meta.url),'utf8');
 const css=readFileSync(new URL('../src/arsenal/arsenal.css',import.meta.url),'utf8');
 const chrome=readFileSync(new URL('../src/arsenal/gallery-chrome.ts',import.meta.url),'utf8');
 assert.match(primary,/createArsenalGalleryChrome\('primary'\)/);
 assert.match(secondary,/createArsenalGalleryChrome\('secondary'\)/);
 for(const className of ['arsenal-layout','arsenal-hero','arsenal-hero-media',
  'arsenal-hero-copy','arsenal-browser','arsenal-grid',
  'arsenal-glock-gallery','arsenal-glock-feature','arsenal-glock-hero-visual',
  'arsenal-glock-feature-copy','arsenal-glock-browser','arsenal-glock-cards'])
  assert.ok(chrome.includes(className),'Missing shared gallery class '+className);
 assert.doesNotMatch(secondary,/<div class="arsenal-hero/);
 assert.doesNotMatch(primary,/document.createElement\('section'\);browser.className='arsenal-browser'/);
 assert.doesNotMatch(secondary,/arsenal-glock-views|arsenal-glock-kit|equipPanel|FAMILY SCALE|MP5K PEER/);
 assert.doesNotMatch(secondary,/readPrepared|operatorPicker|holsterPicker|equipFreshSecondary/);
 assert.ok(css.includes('.arsenal-shell>.arsenal-glock-gallery[hidden]{display:none}'));
 assert.ok(css.includes('.arsenal-glock-gallery>.arsenal-glock-feature'));
});
test('S5 camera parity: primary and Glock pointer drag use the same horizontal sign',()=>{
 const primary=readFileSync(new URL('../src/arsenal/viewport.ts',import.meta.url),'utf8');
 const secondary=readFileSync(new URL('../src/arsenal/glock-viewport.ts',import.meta.url),'utf8');
 assert.match(primary,/this\.yaw=inspectOrbitYaw\(this\.yaw,dx\)/);
 assert.match(secondary,/this\.yaw=inspectOrbitYaw\(this\.yaw,event\.clientX-previous\.x\)/);
 assert.match(primary,/positionInspectCamera\(this\.camera,this\.target,/);
 assert.match(secondary,/positionInspectCamera\(this\.camera,this\.target,/);
 assert.doesNotMatch(secondary,/this\.yaw\+=\(event\.clientX-previous\.x\)/);
 assert.ok(secondary.includes("this.element.style.touchAction='none'"));
});
test('S5 secondary Workbench follows primary category, stats and apply structure',()=>{
 const primary=readFileSync(new URL('../src/arsenal/workbench-screen.ts',import.meta.url),'utf8');
 const secondary=readFileSync(new URL('../src/arsenal/glock-workbench.ts',import.meta.url),'utf8');
 assert.ok(primary.includes("className='arsenal-wb-stats-head'"));
 assert.ok(secondary.includes("className='arsenal-wb-stats-head'"));
 assert.ok(secondary.includes("className='arsenal-wb-stats-grid glock-wb-stats-grid'"));
 assert.ok(secondary.includes("className='arsenal-wb-screen arsenal-glock-workbench'"));
 assert.ok(secondary.includes("action('MODEL','arsenal-wb-category')"));
 assert.ok(secondary.includes("className='arsenal-wb-option-list glock-wb-options'"));
});

test('G2.8 general secondary Workbench remains build-only; contextual issue is explicitly authorized',()=>{
 const wb=readFileSync(new URL('../src/arsenal/glock-workbench.ts',import.meta.url),'utf8');
 const gallery=readFileSync(new URL('../src/arsenal/glock-gallery.ts',import.meta.url),'utf8');
 for(const token of ['MODEL','SIGHTS','ACCESSORIES','FINISH','SAVED BUILDS','SAVE BUILD',
  'onLibraryChange','normalizeGlockCustomization'])assert.ok(wb.includes(token),token);
 assert.ok(gallery.includes('factoryGlockRecipe(selected)'));
 for(const token of ['EQUIP TO','CARRY_PLACES','operatorName'])
  assert.ok(!wb.includes(token),'redundant operator setting '+token);
 const studio=readFileSync(new URL('../src/studio/arsenal.ts',import.meta.url),'utf8');
 assert.match(studio,/route\.slot==='secondary'&&route\.operatorId\?ports\.secondaryContext\?\.\(route\):undefined/);
 assert.match(wb,/const quote=context\.quote\(working\);if\(!quote\.valid\)/);
 assert.match(wb,/context\.onApply\(working\)/);
 assert.ok(!gallery.includes('arsenal-glock-kit'));
 assert.ok(!gallery.includes('INSPECTION VIEWS'));
 assert.ok(!gallery.includes('FAMILY SCALE'));
 assert.ok(!gallery.includes('MP5K PEER'));
});

test('D6: secondary factory/saved cards and hero share side view, equal green card geometry',()=>{
 const gallery=readFileSync(new URL('../src/arsenal/glock-gallery.ts',import.meta.url),'utf8');
 const css=readFileSync(new URL('../src/arsenal/arsenal.css',import.meta.url),'utf8');
 assert.match(gallery,/this\.camera\.position\.set\(center\.x,center\.y,center\.z\+distance\)/);
 assert.doesNotMatch(gallery,/isCard\?0:distance/,
  'main hero now uses the same side profile as factory/saved cards');
 assert.match(gallery,/renderer\.render\(ref\.id,'card',/);
 assert.match(gallery,/choice\.kind==='saved'\?choice\.build\.recipe\.customization:undefined/);
 // P11 shares the card DOM author: verify that it retains G2.9 parity.
 const sharedCards=readFileSync(new URL('../src/arsenal/gallery-browser-controls.ts',import.meta.url),'utf8');
 assert.match(gallery,/createArsenalGalleryCard\(\{/);
 assert.match(gallery,/kind:'secondary',name:displayName/);
 assert.match(sharedCards,/className=secondary\?'arsenal-card arsenal-glock-card':'arsenal-card'/);
 assert.match(sharedCards,/arsenal-card-preview arsenal-glock-card-preview/);
 assert.match(css,/\.arsenal-glock-gallery \.arsenal-glock-cards\{[^}]*grid-auto-rows:1fr/s);
 assert.match(css,/\.arsenal-glock-gallery \.arsenal-glock-card\{[^}]*height:100%/s);
 assert.match(css,/\.arsenal-glock-gallery \.arsenal-glock-card-preview\{aspect-ratio:2\.36\/1\}/);
 assert.match(css,/\.arsenal-glock-gallery \.arsenal-glock-card\[aria-pressed="true"\]\{\s*background:#2a423a/);
});
