import {READY_INSPECTION_TRACKS,LAB_HANDLING_BY_TRACK,inspectionPose as lookupInspectionPose} from './operator-inspection-poses.ts';
import {readStudioLabFixture,studioLabFixtureKit} from './studio-lab-fixture.ts';
import {auditLiveUnifiedClearance} from './operator-unified-carry-live.ts';
import type {UnifiedDeployedCarry} from './equipment-unified-deployed.ts';
import {unifiedPreparationSummary} from './equipment-unified-preparation.ts';
import {quoteUnifiedLoadout} from './equipment-unified-loadout.ts';
import {footwearRoots} from './operator-footwear-art.ts';
import {footwearHemOptions,resolveFootwearHem} from './operator-footwear-catalog.ts';
import {secondaryMagazineArtwork} from './secondary-holster-visual.ts';
import {attachmentFixture,clearAttachmentPreview,updateAttachmentPreview,populateAttachmentPreviewOptions} from './operator-attachment-lab.ts';
import {ATTACHMENTS,validAttachmentId,type AttachmentVariant} from './operator-attachment-catalog.ts';
import {BELT_PROFILES} from './operator-belt-profile.ts';
/** Build 122: deterministic physical animation workbench.
 * Identical Build 119/120 rig and footstep scheduler as gameplay/replay.
 */
import * as THREE from 'three';
import {DEFAULT_SHADOW_MAP_SIZE} from './rendering/shadow-map-budget.ts';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createOperatorRig,poseOperator,type OperatorRig}
  from './breach-operator-rig.ts';
import {NPC_LAB_POSES,NPC_LAB_DURATION,NpcLabPreview}
 from './operator-lab-npc-poses.ts';
import {isLabContactTrack,labContactPose,labContactLead,
 labContactDescription} from './operator-lab-contact-tracks.ts';
import {releaseOperatorPreviewRig} from './operator-preview-rig-lifecycle.ts';
import {weaponGrips,type Handling,type WeaponFit} from './breach-weapon-pose.ts';
import {PoseTemporalMonitor} from './breach-pose-temporal-diagnostics.ts';
import {stockPocket,elbowCorridor} from './breach-anatomy.ts';
import {HANDLING_PROFILES} from './breach-handling-profiles.ts';
import {weaponTruth,footTruth,legReachTruth} from './breach-animation-diagnostics.ts';
import {timedHandling,smoothHandling,type HandlingTransition}
  from './breach-handling-transition.ts';
import {lateralAxis,sideOffset,uncrossed} from './breach-locomotion.ts';
import {bodyFromContacts} from './breach-body-motion.ts';
import {LEG_UPPER_LENGTH,LEG_LOWER_LENGTH,LEG_HIP_SIDE} from './breach-leg-geometry.ts';
import {LabMotionCache,LabHistoricalMotionCache,LabDistanceMotionCache,
  sampleLabMovementImpulse,sampleLabMomentumChoreography,sampleLabPostureWeight,sampleLabPostureAction,sampleLabTrack,TRACK_DURATION,type LabTrack}
  from './breach-lab-tracks.ts';
import type {WeaponId} from './breach-combat.ts';
import {initialEquipmentLoadout,setEquipmentChoice,syncPrimaryWeapon,
 type EquipmentLoadout,type LoadoutSlot} from './equipment-loadouts.ts';
import type {MagazineItem} from './breach-magazines.ts';
import {carryPlacementLedger} from './equipment-carry-placement.ts';
import {fieldCarryReport,type FieldCarryLocation} from './equipment-field-inventory.ts';
import {inspectEquipmentMesh,measureEquipmentMesh,
 type EquipmentInspectionTarget} from './equipment-visual-inspection.ts';
import {itemsForSlot} from './equipment-catalog.ts';
import {bareLabEquipment,unequipLabAppearance} from './operator-lab-baseline.ts';
import {LEGACY_FRAME_YAW} from './operator-axis-convention.ts';
import {safeLabWindow,safeLabZoom,safeLabProjectionShift,
 type LabCameraFraming} from './operator-lab-camera-framing.ts';
import {operatorAttachmentPoint,type OperatorAttachmentZone}
 from './operator-attachment-zones.ts';
import {garmentFitWorldPoint,sampleGarmentFit,garmentFitDiagnosticLines,
 type GarmentFitAnchorId} from './operator-garment-fit.ts';
import {selectWardrobeItem} from './operator-wardrobe-unified.ts';
import {OperatorAppearanceGrid} from './operator-appearance-grid.ts';
import './operator-appearance-grid.css';
import {createWardrobeFabricCamoPicker} from './operator-fabric-camo-picker.ts';
import {topColorwayChoices,resolvedTopColorway} from './operator-upper-colorways.ts';
import {sleeveStateOptions} from './operator-wardrobe-data.ts';
import {GLOVE_SOLIDS,GARMENT_SOLID_COLORS,isGloveSolid}
 from './operator-garment-color-policy.ts';
import {FAMILY_PRESETS} from './equipment-weapon-families.ts';
import {initialSecondaryEquipment} from './secondary-equipment.ts';
import {isM9AppearanceId} from './weapons/geometry/beretta-m9-silhouettes.ts';
import {sampleLabPistolFrame,isLabPistolTrack,LAB_PISTOL_PREVIEW_SCALE}
 from './operator-lab-pistol-tracks.ts';
import {labPistolContacts} from './operator-lab-pistol-contacts.ts';
import {presentLabBerettaPreview,clearLabBerettaPreview}
 from './operator-lab-beretta-preview.ts';
import {labRetentionSample} from './operator-lab-retention.ts';
import {initialWeaponConfiguration,selectWeaponFamilyPreset,setWeaponAttachment}
 from './equipment-weapon-assemblies.ts';
import {loadArsenalBuildLibrary} from './arsenal/saved-builds.ts';
import {arsenalRecipeToLegacy,readArsenalRecipe,type ArsenalRecipeV2}
 from './arsenal/recipes.ts';
import {supportsDirectPack} from './operator-backpack-fit.ts';
import {POSE_ARMOR_OPTIONS,POSE_RIG_OPTIONS,POSE_UNIFORM_OPTIONS,POSE_PACK_OPTIONS,
 POSE_ANIMATIONS,POSE_WEAPON_GROUPS,POSE_SIDEARM_GROUPS,
 posePreset,poseWeaponType,poseSidearm,poseSidearmArtOnly,
 defaultPoseWeapon,poseArmorEquipment,poseRigEquipment,posePackEquipment}
 from './operator-lab-pose-browser.ts';
import {uniformCutCamoChoices,type UniformCompareCut}
 from './operator-uniform-cut-eligibility.ts';
import {uniformCompareKit,uniformCompareWardrobe,UNIFORM_COMPARE_LABELS,
 UNIFORM_COMPARE_DEFAULT_PRINTS} from './operator-uniform-comparison.ts';
import './operator-fabric-camo-picker.css';
import {MAX_WARDROBE_LOOKS,makeWardrobeLook,readWardrobeLooks,
 exportWardrobeLook,importWardrobeLook,type WardrobeLook}
 from './operator-wardrobe-storage.ts';
import {WARDROBE_ACCESSORY_SLOTS,WARDROBE_ACCESSORY_OPTIONS}
 from './operator-wardrobe-accessories.ts';
import {authoredCargoSocketForStyle} from './operator-backpack-sockets.ts';
import {WARDROBE_MOUNTS,wardrobeMount} from './operator-wardrobe-mounts.ts';
import {WARDROBE_RECIPES,wardrobeRecipe,applyWardrobeRecipe}
 from './operator-wardrobe-recipes.ts';
import {HEADWEAR_SOLID_COLORS,headwearColorChoices,resolvedHeadwearSolid}
 from './operator-headwear-colors.ts';
import {HEADWEAR_CAMO_IDS,headwearCamoChoices,resolvedHeadwearCamo,headwearCamoSize,
 HEADWEAR_CAMO_RECIPES,HEADWEAR_CAMO_DENSITY,nextHeadwearCamoRoll,
 type HeadwearCamoId} from './operator-headwear-camo.ts';
import {CAMO_ORIGINS,filterCamoCatalog,type CamoFilter,type CamoOrigin}
 from './operator-headwear-camo-catalog.ts';
import {browseCamos,camoBrowseSection,camoSearchMatches,readCamoBrowserPrefs,
 recordCamoRecent,toggleCamoFavorite} from './operator-material-browser.ts';
import {appendCamoSectionHeading} from './operator-material-browser-ui.ts';
import {getCamoPreviewSource} from './operator-camo-preview-cache.ts';
import {initialWardrobe,readWardrobe,resolvedWardrobe,wardrobeConflicts,
 type WardrobeOptions} from './operator-wardrobe-data.ts';


let labKit:EquipmentLoadout=bareLabEquipment();
let labPalette=1;
let wardrobeOptions:WardrobeOptions=initialWardrobe();
// Pose Fit is a normal Operator Lab category. The legacy ?poseFit=1
// link routes to that category; it no longer freezes or overlays the model.
import {visualEquipmentLoad} from './breach-authored-equipment-weight.ts';
const poseFlags=new URLSearchParams(location.search);
// Lab-only selection; production defaults are owned by the live/replay adapters.
let authoredLocomotionPreview=poseFlags.get('ha2')!=='0';
let authoredLowerBodyPreview=poseFlags.get('ha3')!=='0';
let authoredTransitionPreview=poseFlags.get('ha4')!=='0';
let authoredPosturePreview=poseFlags.get('ha5')!=='0';
let authoredHandlingPreview=poseFlags.get('ha6')!=='0';
let authoredManipulationPreview=poseFlags.get('ha7')!=='0';
let authoredIdlePreview=poseFlags.get('ha8')!=='0';
let authoredInteractionPreview=poseFlags.get('ha9')!=='0';
let authoredTraumaPreview=poseFlags.get('ha10')!=='0';
let authoredNpcPreview=poseFlags.get('ha11')!=='0';
let authoredEquipmentWeightPreview=poseFlags.get('ha13')!=='0';
const ha14LayerPreview=document.getElementById('ha14LayerPreview') as HTMLSelectElement|null;
ha14LayerPreview?.addEventListener('change',()=>{
 const selection=ha14LayerPreview.value;
 const enabled=(key:string)=>selection==='default'?poseFlags.get(key)!=='0':selection==='all'||selection===key;
 authoredLocomotionPreview=enabled('ha2');
 authoredLowerBodyPreview=enabled('ha3');
 authoredTransitionPreview=enabled('ha4');
 authoredPosturePreview=enabled('ha5');
 authoredHandlingPreview=enabled('ha6');
 authoredManipulationPreview=enabled('ha7');
 authoredIdlePreview=enabled('ha8');
 authoredInteractionPreview=enabled('ha9');
 authoredTraumaPreview=enabled('ha10');
 const nextNpc=enabled('ha11');
 if(nextNpc!==authoredNpcPreview&&npcPreview){npcPreview.dispose();npcPreview=null;}
 authoredNpcPreview=nextNpc;
 authoredEquipmentWeightPreview=enabled('ha13');
});
const authoredLocomotionLoad=Math.max(0,Math.min(1,Number(poseFlags.get('ha2Load'))||0));
/** Explicit debugging only: no world-matrix sampling in normal Lab frames. */
const poseTemporalEnabled=poseFlags.get('poseTemporal')==='1';
const poseTemporalMonitor=new PoseTemporalMonitor();
const poseV4ReloadPreview=poseFlags.get('poseV4')!=='0';
const poseV3Preview=poseV4ReloadPreview||poseFlags.get('poseV3')==='1';
const diagnosticOnly=poseFlags.get('diagnostics')==='1';
const startingPoseTab=diagnosticOnly||poseFlags.get('tab')==='poses'||poseFlags.get('poseFit')==='1';
const importedFixture=(()=>{if(!diagnosticOnly||!location.hash.startsWith('#fixture='))return null;
 try{return readStudioLabFixture(decodeURIComponent(location.hash.slice(9)));}catch{return null;}
 finally{history.replaceState(null,'',location.pathname+location.search);}
})();
let poseWeaponPreset='none';
/** Lab-only exact Arsenal preview; no Campaign or Quick Play authority. */
let poseArsenalRecipe:ArsenalRecipeV2|null=null;
let poseArsenalSavedId:string|null=null;
let appearanceGrid:OperatorAppearanceGrid|null=null;
/** One-step Lab-only undo: snapshot display choices, never owned inventory. */
type AppearanceSnapshot={kit:EquipmentLoadout;wardrobe:WardrobeOptions;
 weapon:string;magazines:string;face:string;seed:number;
 poseWeaponPreset:string;poseArsenalRecipe:ArsenalRecipeV2|null;
 poseArsenalSavedId:string|null};
let previousAppearance:AppearanceSnapshot|null=null;
const wardrobeUndoButton=document.getElementById('wardrobeUndo') as HTMLButtonElement;
function checkpointAppearance(){
 previousAppearance={
  kit:{...labKit,slots:{...labKit.slots}},
  wardrobe:readWardrobe(wardrobeOptions),
  weapon:(document.getElementById('weapon') as HTMLSelectElement).value,
  magazines:(document.getElementById('kitMagazines') as HTMLSelectElement).value,
  face:(document.getElementById('faceTreatment') as HTMLSelectElement).value,
  seed:labPalette,
  poseWeaponPreset,poseArsenalRecipe:poseArsenalRecipe?
   structuredClone(poseArsenalRecipe):null,poseArsenalSavedId
 };
 wardrobeUndoButton.disabled=false;
}
function undoAppearance(){
 const restore=previousAppearance;if(!restore)return;
 previousAppearance=null;wardrobeUndoButton.disabled=true;
 labKit=restore.kit;wardrobeOptions=restore.wardrobe;labPalette=restore.seed;
 poseWeaponPreset=restore.poseWeaponPreset;
 poseArsenalRecipe=restore.poseArsenalRecipe;poseArsenalSavedId=restore.poseArsenalSavedId;
 (document.getElementById('weapon') as HTMLSelectElement).value=restore.weapon;
 (document.getElementById('kitMagazines') as HTMLSelectElement).value=restore.magazines;
 (document.getElementById('faceTreatment') as HTMLSelectElement).value=restore.face;
 syncKit();updateMagazineState();

}
wardrobeUndoButton.addEventListener('click',undoAppearance);

const kitSelects=Array.from(document.querySelectorAll<HTMLSelectElement>('[data-kit-slot]'));
for(const select of kitSelects){
 const slot=select.dataset.kitSlot as LoadoutSlot;
 for(const item of itemsForSlot(slot)){
  const option=document.createElement('option');
  option.value=item.id;
  option.textContent=item.id==='tactical-smoke'?
    item.name+' (visual preview only)':item.name;
  select.append(option);
 }
 select.addEventListener('change',()=>{
  checkpointAppearance();labKit=setEquipmentChoice(labKit,slot,select.value);syncKit();
 });
}
const kitPresets:Record<string,Partial<Record<LoadoutSlot,string>>>={
 light:{head:'head-none',armor:'armor-none',rig:'rig-none',belt:'belt-light',
 backpack:'backpack-none',top:'top-light',legs:'legs-light',feet:'feet-light',
 medical:'medical-none',tactical:'tactical-none',utility:'utility-none'},
 standard:{head:'head-helmet',armor:'armor-soft',rig:'rig-light',
 belt:'belt-standard',backpack:'backpack-day',top:'top-uniform',
 legs:'legs-field',feet:'feet-boots'},
 heavy:{head:'head-helmet',armor:'armor-carrier',rig:'rig-full',
 belt:'belt-standard',backpack:'backpack-field',top:'top-uniform',
 legs:'legs-field',feet:'feet-boots',medical:'medical-trauma',
 tactical:'tactical-flash',utility:'utility-breach'}
};
function kitPreset(name:string){
 let next=initialEquipmentLoadout();
 for(const [slot,id] of Object.entries(kitPresets[name]??{}))
  next=setEquipmentChoice(next,slot as LoadoutSlot,id);
 return next;
}
/** The Lab can display synthetic magazines, but their storage locations
 * must be the real game's authoritative placement projection. Shotguns use
 * individually loaded shells and have no detachable magazines. */
function previewCarry(kit:EquipmentLoadout,weapon:WeaponId){
 const requested=(document.getElementById('weapon') as HTMLSelectElement).value==='none'||
  weapon==='shotgun'?0:
   Number((document.getElementById('kitMagazines') as HTMLSelectElement).value);
 const sample:MagazineItem[]=Array.from({length:requested},(_,i)=>({
  id:'lab-preview/'+i,weapon,rounds:1
 }));
 return carryPlacementLedger(kit,sample);
}
function syncKit(){
 for(const select of kitSelects)
  select.value=labKit.slots[select.dataset.kitSlot as LoadoutSlot];
 syncWardrobe();syncPosePickers();
}
/** Same wardrobe/kit as Appearance; never a duplicate "fit costume". */
function syncPanelOption(armor:string){
 const panel=document.querySelector<HTMLOptionElement>('#posePack option[value="admin-pack"]');
 if(!panel)return;
 const ok=supportsDirectPack(armor);
 if(panel.disabled===ok)panel.disabled=!ok;
 const label=ok?'Assault panel · art preview':'Assault panel · compatible plate carrier required';
 if(panel.textContent!==label)panel.textContent=label;
}
function syncPosePickers(){
 const current=(document.getElementById('weapon') as HTMLSelectElement).value;
 if(!poseSidearm(poseWeaponPreset)&&poseWeaponType(poseWeaponPreset)!==current)
  poseWeaponPreset=defaultPoseWeapon(current);
 const model=document.getElementById('poseWeapon') as HTMLSelectElement;
 if(model?.options.length)model.value=poseWeaponPreset;
 const sidearm=poseSidearm(poseWeaponPreset);
 const unarmedOption=(document.getElementById('weapon') as HTMLSelectElement)
  .querySelector('option[value="none"]');
 // A selected pistol MUST NOT read "NO WEAPON" in the primary controls.
 if(unarmedOption)unarmedOption.textContent=sidearm?
  'PISTOL PREVIEW':'NO WEAPON';
 const retentionButton=document.querySelector<HTMLButtonElement>(
  '[data-pose="short-stock"]');
 if(retentionButton)retentionButton.textContent=sidearm?
  'CLOSE RETENTION':'SHORT STOCK';
 const sidearmHint=document.getElementById('poseSidearmHint');
 if(sidearmHint){
  sidearmHint.hidden=!sidearm;
  sidearmHint.textContent=!sidearm?'':
   poseSidearmArtOnly(sidearm)?
    'BERETTA · ART-ONLY OPERATOR STUDY · Not an issued or playable sidearm':
    'GLOCK · Real pistol rig, holster, draw and magazine pose · Lab-only preview';
 }
 const savedModel=document.getElementById('poseSavedWeapon') as HTMLSelectElement|null;
 if(savedModel)savedModel.value=poseArsenalSavedId??'';
 const look=resolvedWardrobe(wardrobeOptions,labKit);
 for(const [id,value] of [
  ['poseArmor',look.armorStyle],['poseRig',look.rigStyle],
  ['poseUniform',look.top],['posePack',look.packStyle]
 ] as const){
  const element=document.getElementById(id) as HTMLSelectElement;
  if(element?.options.length)element.value=value;
   if(id==='posePack')syncPanelOption(look.armorStyle);
 }
}
const recipeSelect=document.getElementById('wardrobeRecipe') as HTMLSelectElement;
for(const recipe of WARDROBE_RECIPES){
 const option=document.createElement('option');option.value=recipe.id;
 option.textContent=recipe.name+' · '+recipe.category.toUpperCase();
 recipeSelect.append(option);
}
document.getElementById('wardrobeApply')?.addEventListener('click',()=>{
 const recipe=wardrobeRecipe(recipeSelect.value);if(!recipe)return;
 const result=applyWardrobeRecipe(recipe);
 checkpointAppearance();labKit=result.kit;wardrobeOptions=result.wardrobe;
 (document.getElementById('weapon') as HTMLSelectElement).value=
  result.kit.slots.primary.replace(/^primary-/,'');
 poseArsenalRecipe=null;poseArsenalSavedId=null;
 poseWeaponPreset=defaultPoseWeapon(
  (document.getElementById('weapon') as HTMLSelectElement).value);
 // Archived color wheels are retired; headwear receives its own swatch.
 labPalette=1;
 syncKit();updateMagazineState();

});
const cosmeticMountSelects=Array.from(
 document.querySelectorAll<HTMLSelectElement>('[data-wardrobe-accessory]'));
for(const select of cosmeticMountSelects){
 const slot=select.dataset.wardrobeAccessory as
  typeof WARDROBE_ACCESSORY_SLOTS[number];
 for(const id of WARDROBE_ACCESSORY_OPTIONS[slot]){
  const option=document.createElement('option');option.value=id;
  option.textContent=id.replaceAll('-',' ').toUpperCase();
  select.append(option);
 }
 select.addEventListener('change',()=>{
  checkpointAppearance();wardrobeOptions={...wardrobeOptions,accessories:{
   ...wardrobeOptions.accessories,[slot]:select.value
  }};
  syncWardrobe();
 });
}
const mountSelectors=Array.from(document.querySelectorAll<HTMLSelectElement>(
 '[data-wardrobe-mount]'));
for(const select of mountSelectors){
 const kind=select.dataset.wardrobeMount as 'medical'|'utility';
 const automatic=document.createElement('option');
 automatic.value='auto';automatic.textContent='AUTO ARRANGE';
 select.append(automatic);
 for(const mount of WARDROBE_MOUNTS.filter(m=>m.kind===kind)){
  const option=document.createElement('option');
  option.value=mount.id;option.textContent=mount.name+' · '+mount.location;
  select.append(option);
 }
 select.addEventListener('change',()=>{
  checkpointAppearance();wardrobeOptions={...wardrobeOptions,mounts:{
   ...wardrobeOptions.mounts,
   [kind]:select.value==='auto'?undefined:select.value
  }};
  syncWardrobe();
 });
}
document.getElementById('wardrobeMagazineOrder')?.addEventListener('change',e=>{
 checkpointAppearance();wardrobeOptions={...wardrobeOptions,mounts:{
  ...wardrobeOptions.mounts,
  magazineOrder:(e.target as HTMLSelectElement).value==='right-left'?
   'right-left':'left-right'
 }};
});
// This library stores style recipes, never personnel health or actual stock.
const LOOKS_KEY='fieldwork.operator-wardrobe.looks.v1';
const outfitSelect=document.getElementById('outfitSelect') as HTMLSelectElement;
const outfitStatus=document.getElementById('outfitStatus') as HTMLOutputElement;
const outfitTransfer=document.getElementById('outfitTransfer') as HTMLTextAreaElement;
const outfitName=document.getElementById('outfitName') as HTMLInputElement;
let savedLooks:WardrobeLook[]=[];
try{savedLooks=readWardrobeLooks(JSON.parse(localStorage.getItem(LOOKS_KEY)??'[]'));}
catch{savedLooks=[];}
function updateSavedLooks(){
 const selected=outfitSelect.value;
 outfitSelect.replaceChildren();
 for(const look of savedLooks){
  const opt=document.createElement('option');opt.value=look.id;
  opt.textContent=look.name;outfitSelect.append(opt);
 }
 if(savedLooks.some(x=>x.id===selected))outfitSelect.value=selected;
}
function persistLooks(){
 try{localStorage.setItem(LOOKS_KEY,JSON.stringify(savedLooks));return true;}
 catch{outfitStatus.textContent='Local storage unavailable';return false;}
}
function applyLook(look:WardrobeLook){
 labKit=look.kit;wardrobeOptions=look.wardrobe;
 (document.getElementById('weapon') as HTMLSelectElement).value=
  look.weaponVisible===false?'none':look.kit.slots.primary.replace(/^primary-/,'');
 labPalette=1;
 syncKit();updateMagazineState();

}
document.getElementById('outfitSave')?.addEventListener('click',()=>{
 const look=makeWardrobeLook(outfitName.value,labKit,wardrobeOptions,
  undefined,(document.getElementById('weapon') as HTMLSelectElement).value!=='none');
 const existing=savedLooks.findIndex(x=>x.id===look.id);
 if(existing>=0)savedLooks[existing]=look;
 else if(savedLooks.length<MAX_WARDROBE_LOOKS)savedLooks.push(look);
 else{outfitStatus.textContent='Maximum 24 outfits';return;}
 persistLooks();updateSavedLooks();outfitSelect.value=look.id;
 outfitStatus.textContent='Outfit recipe saved locally';
});
document.getElementById('outfitLoad')?.addEventListener('click',()=>{
 const look=savedLooks.find(x=>x.id===outfitSelect.value);
 if(!look)return;checkpointAppearance();applyLook(look);outfitStatus.textContent='Outfit loaded';
});
document.getElementById('outfitExport')?.addEventListener('click',()=>{
 const look=savedLooks.find(x=>x.id===outfitSelect.value)??
  makeWardrobeLook(outfitName.value,labKit,wardrobeOptions,
   undefined,(document.getElementById('weapon') as HTMLSelectElement).value!=='none');
 outfitTransfer.value=exportWardrobeLook(look);
 outfitTransfer.focus();outfitTransfer.select();
 outfitStatus.textContent='Copy this outfit JSON to share it';
});
document.getElementById('outfitImport')?.addEventListener('click',()=>{
 const look=importWardrobeLook(outfitTransfer.value);
 if(!look){outfitStatus.textContent='Invalid outfit format';return;}
 const idx=savedLooks.findIndex(x=>x.id===look.id);
 if(idx>=0)savedLooks[idx]=look;
 else if(savedLooks.length<MAX_WARDROBE_LOOKS)savedLooks.push(look);
 else{outfitStatus.textContent='Maximum 24 outfits';return;}
 persistLooks();updateSavedLooks();outfitSelect.value=look.id;
 checkpointAppearance();applyLook(look);outfitStatus.textContent='Outfit imported';
});
updateSavedLooks();
// Legacy item dropdowns are gone; the 3D grid is authoritative.
/** Visual color picker: no universal palette, no color dropdown and no
 * visually repetitive named options. Names are accessible labels and the
 * selected-color confirmation only; the controls themselves are swatches.
 */
const solidChooser=document.getElementById('headwearSolidChooser') as HTMLElement;
const solidGrid=document.getElementById('headwearColorGrid') as HTMLElement;
const solidStatus=document.getElementById('headwearColorChoice') as HTMLOutputElement;
function renderHeadwearSolidSwatches(id:string){
 const colors=headwearColorChoices(id);
 solidChooser.hidden=colors.length===0;
 solidGrid.replaceChildren();
 if(!colors.length){solidStatus.textContent='';return;}
 const selected=resolvedHeadwearSolid(id,wardrobeOptions.headwearColor);
 for(const color of colors){
  const definition=HEADWEAR_SOLID_COLORS[color];
  const button=document.createElement('button');
  button.type='button';
  button.className='headwear-color-swatch';
  button.style.backgroundColor='#'+definition.hex.toString(16).padStart(6,'0');
  button.setAttribute('aria-label',definition.label);
  button.title=definition.label;
  button.setAttribute('aria-pressed',String(selected===color&&!wardrobeOptions.headwearCamo));
  button.dataset.headwearColor=color;
  button.addEventListener('click',()=>{
   checkpointAppearance();wardrobeOptions={...wardrobeOptions,headwearColor:color,headwearCamo:undefined};
   renderHeadwearSolidSwatches(id);
   renderHeadwearCamoSwatches(id);
  });
  solidGrid.append(button);
 }
 solidStatus.textContent=wardrobeOptions.headwearCamo?
  'CAMO ACTIVE · TAP A SOLID TO RESTORE':
  selected?HEADWEAR_SOLID_COLORS[selected].label+' · SOLID':'';
}


const camoChooser=document.getElementById('headwearCamoChooser') as HTMLElement;
const camoGrid=document.getElementById('headwearCamoGrid') as HTMLElement;
const camoCompareGrid=document.getElementById('headwearCamoCompareGrid') as HTMLElement;
const camoCompareDetails=document.getElementById('headwearCamoCompareDetails') as HTMLDetailsElement;
const camoTerrainFilter=document.getElementById('camoTerrainFilter') as HTMLSelectElement;
const camoStyleFilter=document.getElementById('camoStyleFilter') as HTMLSelectElement;
const camoOriginFilter=document.getElementById('camoOriginFilter') as HTMLSelectElement;
const camoSearchFilter=document.getElementById('camoSearchFilter') as HTMLInputElement;
const camoCompatibleFilter=document.getElementById('camoCompatibleFilter') as HTMLInputElement;
const camoFavoriteFilter=document.getElementById('camoFavoriteFilter') as HTMLInputElement;
const camoBrowseSummary=document.getElementById('camoBrowseSummary') as HTMLOutputElement;
const camoBrowseEmpty=document.getElementById('camoBrowseEmpty') as HTMLElement;
const camoRecentRow=document.getElementById('camoRecentRow') as HTMLElement;
let camoFavorites=new Set<HeadwearCamoId>();
let camoRecents:HeadwearCamoId[]=[];
function syncCamoBrowserPreferences(){
 const prefs=readCamoBrowserPrefs();
 camoFavorites=new Set(prefs.favorites);camoRecents=prefs.recents;
}
syncCamoBrowserPreferences();
for(const origin of CAMO_ORIGINS){
 const o=document.createElement('option');o.value=origin;o.textContent=origin.toUpperCase();
 camoOriginFilter.append(o);
}
function currentCamoFilter():CamoFilter{
 return {
  terrain:camoTerrainFilter.value as CamoFilter['terrain'],
  style:camoStyleFilter.value as CamoFilter['style'],
  origin:camoOriginFilter.value as CamoOrigin|'all',
  text:camoSearchFilter.value,
  onlyCompatible:camoCompatibleFilter.checked,
  onlyFavorites:camoFavoriteFilter.checked
 };
}
for(const control of [camoTerrainFilter,camoStyleFilter,camoOriginFilter,
 camoCompatibleFilter,camoFavoriteFilter]){
 control.addEventListener('change',()=>renderHeadwearCamoSwatches(
  resolvedWardrobe(wardrobeOptions,labKit).headwear));
}
camoSearchFilter.addEventListener('input',()=>renderHeadwearCamoSwatches(
 resolvedWardrobe(wardrobeOptions,labKit).headwear));
camoCompareDetails.addEventListener('toggle',()=>{
 if(camoCompareDetails.open)renderHeadwearCamoSwatches(
  resolvedWardrobe(wardrobeOptions,labKit).headwear);
 else camoCompareGrid.replaceChildren();
});

const camoInspector=document.getElementById('headwearCamoInspector') as HTMLElement;
const camoStatus=document.getElementById('headwearCamoChoice') as HTMLOutputElement;
const camoReroll=document.getElementById('headwearCamoReroll') as HTMLButtonElement;
camoReroll.addEventListener('click',()=>{
 if(!wardrobeOptions.headwearCamo)return;
 checkpointAppearance();wardrobeOptions={...wardrobeOptions,
  headwearCamoRoll:nextHeadwearCamoRoll(wardrobeOptions.headwearCamoRoll)};
 renderHeadwearCamoSwatches(resolvedWardrobe(wardrobeOptions,labKit).headwear);
});
/** Nearest-neighbor previews use the exact native 32px/64px RGBA artwork
 * as live material atlas. The right panel is a literal 3x3 repetition.
 * No canvas noise, gradients, bilinear resampling or preview-only art.
 */
function paintHeadwearCamo(canvas:HTMLCanvasElement,id:HeadwearCamoId,repeats:number){
 const source=getCamoPreviewSource(id),tileSize=source.width,size=tileSize*repeats;
 if(canvas.width!==size||canvas.height!==size)canvas.width=canvas.height=size;
 const ctx=canvas.getContext('2d');if(!ctx)return;
 ctx.imageSmoothingEnabled=false;ctx.clearRect(0,0,size,size);
 for(let row=0;row<repeats;row++)for(let col=0;col<repeats;col++)
  ctx.drawImage(source,col*tileSize,row*tileSize);
}
function applyHeadwearCamoChoice(id:HeadwearCamoId,selected:HeadwearCamoId|null,model:string){
 checkpointAppearance();recordCamoRecent(id);syncCamoBrowserPreferences();
 wardrobeOptions={...wardrobeOptions,headwearCamo:id,
  headwearCamoRoll:selected===id?
   nextHeadwearCamoRoll(wardrobeOptions.headwearCamoRoll):0};
 renderHeadwearSolidSwatches(model);renderHeadwearCamoSwatches(model);
}
/** Compare identical raw/tiled images at fixed CSS dimensions. Only the
 * selected item is rendered in actual 3D using the Lab's shared camera,
 * lighting and pose. This study does not substitute a mock helmet render.
 */
function renderHeadwearCamoComparison(model:string,selected:HeadwearCamoId|null){
 const allowed:readonly HeadwearCamoId[]=headwearCamoChoices(model).filter(id=>id!=='splittertarn-31');
 camoCompareGrid.replaceChildren();
 if(!camoCompareDetails.open)return; // Avoid 60 large canvases on every mobile swatch.
 for(const id of HEADWEAR_CAMO_IDS.filter(id=>id!=='splittertarn-31')){
  const recipe=HEADWEAR_CAMO_RECIPES[id],canApply=allowed.includes(id);
  const button=document.createElement('button');
  button.type='button';button.className='camo-study';
  button.dataset.camoStudy=id;button.disabled=!canApply;
  button.setAttribute('aria-pressed',String(selected===id&&canApply));
  button.setAttribute('aria-label',recipe.label+
   (canApply?' · apply to selected headgear':' · unavailable on selected headgear'));
  const heading=document.createElement('span');heading.className='camo-study-title';
  heading.textContent=recipe.label;
  const views=document.createElement('div');views.className='camo-study-views';
  for(const [repeat,label] of [[1,'RAW'],[3,'TILED']] as const){
   const figure=document.createElement('figure');
   const canvas=document.createElement('canvas');
   canvas.setAttribute('aria-hidden','true');paintHeadwearCamo(canvas,id,repeat);
   const caption=document.createElement('figcaption');caption.textContent=label;
   figure.append(canvas,caption);views.append(figure);
  }
  const density=document.createElement('span');density.className='camo-study-density';
  density.textContent=headwearCamoSize(id)+'px MASTER · '+HEADWEAR_CAMO_DENSITY[id]+
   '× PRINT'+(canApply?'':' · INCOMPATIBLE');
  button.append(heading,views,density);
  if(canApply)button.addEventListener('click',()=>applyHeadwearCamoChoice(id,selected,model));
  camoCompareGrid.append(button);
 }
}
function renderHeadwearCamoSwatches(model:string){
 syncCamoBrowserPreferences();
 const choices:readonly HeadwearCamoId[]=headwearCamoChoices(model).filter(id=>id!=='splittertarn-31');
 const compatible=new Set(choices);
 camoChooser.hidden=choices.length===0;camoGrid.replaceChildren();
 camoInspector.hidden=choices.length===0;
 if(!choices.length){
  camoStatus.textContent='';camoReroll.hidden=true;
  camoRecentRow.replaceChildren();camoRecentRow.hidden=true;
  camoCompareGrid.replaceChildren();return;
 }
 const selected=resolvedHeadwearCamo(model,wardrobeOptions.headwearCamo);
 renderHeadwearCamoComparison(model,selected);
 const filter=currentCamoFilter();
 const filtered=filterCamoCatalog({...filter,text:''},choices,camoFavorites)
  .filter(id=>camoSearchMatches(id,filter.text));
 const visible=browseCamos(filtered,{active:selected,
  reference:wardrobeOptions.fabricCamo?.top??null,
  prefs:{favorites:[...camoFavorites],recents:camoRecents}});
 camoBrowseSummary.textContent=visible.length+' OF '+HEADWEAR_CAMO_IDS.length+
  ' PATTERNS · '+choices.length+' COMPATIBLE'+
  (selected?' · EQUIPPED: '+HEADWEAR_CAMO_RECIPES[selected].label:'');
 camoBrowseEmpty.hidden=visible.length!==0;
 camoRecentRow.replaceChildren();
 for(const id of camoRecents.filter(c=>compatible.has(c)).slice(0,4)){
  const button=document.createElement('button');button.type='button';
  button.textContent=HEADWEAR_CAMO_RECIPES[id].label;
  button.setAttribute('aria-label','Apply recently used '+HEADWEAR_CAMO_RECIPES[id].label);
  button.addEventListener('click',()=>applyHeadwearCamoChoice(id,selected,model));
  camoRecentRow.append(button);
 }
 camoRecentRow.hidden=camoRecentRow.children.length===0;
 let section='';
 for(const id of visible){
  section=appendCamoSectionHeading(camoGrid,camoBrowseSection(id,{
   state:{sort:'smart'},active:selected,reference:wardrobeOptions.fabricCamo?.top??null,
   prefs:{favorites:[...camoFavorites],recents:camoRecents}}),section);
  const recipe=HEADWEAR_CAMO_RECIPES[id],canApply=compatible.has(id);
  const wrapper=document.createElement('div');wrapper.className='camo-card';
  const button=document.createElement('button');button.type='button';
  button.className='camo-entry';button.dataset.headwearCamo=id;
  button.disabled=!canApply;
  button.title=recipe.label+' · '+recipe.description;
  button.setAttribute('aria-label',(canApply?'Apply ':'Unavailable for current headwear: ')+recipe.label);
  button.setAttribute('aria-pressed',String(selected===id));
  const image=document.createElement('canvas');image.width=32;image.height=32;
  image.setAttribute('aria-hidden','true');paintHeadwearCamo(image,id,1);
  const caption=document.createElement('span');caption.textContent=recipe.label;
  button.append(image,caption);
  if(canApply)button.addEventListener('click',()=>applyHeadwearCamoChoice(id,selected,model));
  const favorite=document.createElement('button');
  favorite.type='button';favorite.className='camo-favorite';
  favorite.textContent=camoFavorites.has(id)?'★':'☆';
  favorite.setAttribute('aria-label',(camoFavorites.has(id)?'Unfavorite ':'Favorite ')+recipe.label);
  favorite.setAttribute('aria-pressed',String(camoFavorites.has(id)));
  favorite.addEventListener('click',()=>{
   toggleCamoFavorite(id);renderHeadwearCamoSwatches(model);
  });
  wrapper.append(button,favorite);camoGrid.append(wrapper);
 }
 camoReroll.hidden=!selected;
 const preview=selected??choices[0];
 const origCaption=document.getElementById('headwearCamoOriginalCaption');
 if(origCaption)origCaption.textContent='ORIGINAL · '+headwearCamoSize(preview)+'×'+
  headwearCamoSize(preview)+' PIXELS';
 paintHeadwearCamo(document.getElementById('headwearCamoArt') as HTMLCanvasElement,preview,1);
 paintHeadwearCamo(document.getElementById('headwearCamoTiled') as HTMLCanvasElement,preview,3);
 camoStatus.textContent=HEADWEAR_CAMO_RECIPES[preview].label+
  (selected?' · APPLIED TO LIVE MODEL':' · PREVIEW ONLY — TAP TO APPLY')+
  (selected?' · VARIATION '+((wardrobeOptions.headwearCamoRoll??0)+1):'')+
  ' · '+headwearCamoSize(preview)+'px MASTER · '+
  HEADWEAR_CAMO_DENSITY[preview]+'× PRINT PIXELS / UNIT · '+
  HEADWEAR_CAMO_RECIPES[preview].description;
}

function syncWardrobe(){
 const compatible=resolvedWardrobe(wardrobeOptions,labKit);
 if(!diagnosticOnly){renderFabricPicker();renderHeadwearSolidSwatches(compatible.headwear);renderHeadwearCamoSwatches(compatible.headwear);}
 for(const select of cosmeticMountSelects){
  const slot=select.dataset.wardrobeAccessory as
    typeof WARDROBE_ACCESSORY_SLOTS[number];
  select.value=wardrobeOptions.accessories[slot];
 }
 const weaponId=(document.getElementById('weapon') as HTMLSelectElement).value as WeaponId;
 const realKit=syncPrimaryWeapon(labKit,weaponId);
 const carrying=previewCarry(realKit,weaponId);
 for(const select of mountSelectors){
  const kind=select.dataset.wardrobeMount as 'medical'|'utility';
  const item=carrying.find(c=>c.kind===kind);
  for(const option of Array.from(select.options)){
   const candidate=wardrobeMount(option.value);
   const long=kind==='utility'&&
    ['utility-breach','utility-pry','utility-cutter'].includes(realKit.slots.utility);
   option.disabled=!!candidate&&(!item||candidate.location!==item.location||
    candidate.socket.bone==='pack'&&(!authoredCargoSocketForStyle(compatible.packStyle,kind,
     candidate.id,realKit.slots[kind]))||
    long&&!candidate.longAllowed);
  }
  const requested=wardrobeOptions.mounts[kind]??'auto';
  select.value=Array.from(select.options).some(o=>o.value===requested&&!o.disabled)?
   requested:'auto';
 }
 (document.getElementById('wardrobeMagazineOrder') as HTMLSelectElement).value=
  wardrobeOptions.mounts.magazineOrder;
 appearanceGrid?.refresh(labKit,wardrobeOptions);
 const gloveState=document.getElementById('wardrobeGloveState') as HTMLSelectElement;
 const gloveColor=document.getElementById('wardrobeGloveColor') as HTMLSelectElement;
 gloveState.value=compatible.gloves;
 gloveColor.value=wardrobeOptions.gloveSolid??'ranger-green';
 gloveColor.disabled=compatible.gloves==='gloves-none';
 const sleeveSelect=document.getElementById('wardrobeSleeveState') as HTMLSelectElement;
 sleeveSelect.value=wardrobeOptions.sleeveState;
 sleeveSelect.disabled=sleeveStateOptions(compatible.top).length===1;
 const colors=topColorwayChoices(compatible.top);
 const colorRow=document.getElementById('wardrobeColorwayRow') as HTMLLabelElement;
 const colorSelect=document.getElementById('wardrobeTopColorway') as HTMLSelectElement;
 colorRow.hidden=colors.length===0;
 colorSelect.replaceChildren();
 for(const [id,label] of colors){
  const option=document.createElement('option');option.value=id;
  option.textContent=label;colorSelect.append(option);
 }
 colorSelect.value=resolvedTopColorway(compatible.top,wardrobeOptions.topColorway);
 const hemSelect=document.getElementById('wardrobeTrouserHem') as HTMLSelectElement;
 const hems=footwearHemOptions(compatible.trousers,compatible.footwear);
 for(const option of Array.from(hemSelect.options))option.disabled=!hems.some(hem=>hem===option.value);
 hemSelect.value=resolveFootwearHem(compatible.trousers,compatible.footwear,wardrobeOptions.trouserHem);
 hemSelect.disabled=hems.length===1;
 const incompatible=wardrobeConflicts(wardrobeOptions,labKit);
 document.getElementById('wardrobeCompatibility')!.textContent=incompatible.length?
  'Style unavailable for current kit: '+incompatible.join(', '):
  'Compatible visual styles. Gameplay equipment is unchanged.';
}
// Gloves have their own saved cosmetic on/off switch and textile tint.
const gloveColorPicker=document.getElementById('wardrobeGloveColor') as HTMLSelectElement;
for(const id of GLOVE_SOLIDS){
 const option=document.createElement('option');
 option.value=id;option.textContent=GARMENT_SOLID_COLORS[id].label;
 gloveColorPicker.append(option);
}
document.getElementById('wardrobeGloveState')?.addEventListener('change',e=>{
 checkpointAppearance();
 const gloves=(e.target as HTMLSelectElement).value;
 if(gloves!=='gloves-none'&&gloves!=='gloves-field')return;
 wardrobeOptions={...wardrobeOptions,styles:{...wardrobeOptions.styles,gloves}};
 syncWardrobe();
});
gloveColorPicker.addEventListener('change',()=>{
 if(!isGloveSolid(gloveColorPicker.value))return;
 checkpointAppearance();
 wardrobeOptions={...wardrobeOptions,gloveSolid:gloveColorPicker.value};
 syncWardrobe();
});
document.getElementById('wardrobeTopColorway')?.addEventListener('change',e=>{
 checkpointAppearance();
 const top=resolvedWardrobe(wardrobeOptions,labKit).top;
 const selected=resolvedTopColorway(top,(e.target as HTMLSelectElement).value);
 wardrobeOptions={...wardrobeOptions,topColorway:selected,
  ...(top==='button-up-shirt'&&selected.startsWith('flannel-')?{
   fabricCamo:{...wardrobeOptions.fabricCamo,top:undefined},
   fabricSolids:{...wardrobeOptions.fabricSolids,top:undefined}
  }:{})};
 syncWardrobe();
});
for(const [id,field] of [
 ['wardrobeSleeveState','sleeveState'],
 ['wardrobeTrouserHem','trouserHem']
] as const){
 document.getElementById(id)?.addEventListener('change',e=>{
  checkpointAppearance();
  const value=(e.target as HTMLSelectElement).value;
  wardrobeOptions={...wardrobeOptions,[field]:value};
  syncWardrobe();
 });
}
const fabricPickerState:{expanded:boolean;openChannel:null|import('./operator-fabric-camo-policy.ts').FabricCamoChannel;filter:string}={
 expanded:false,openChannel:null,filter:''
};
function renderFabricPicker(){
 const target=document.getElementById('wardrobeFabricCamo');
 if(!target)return;
 target.replaceChildren(createWardrobeFabricCamoPicker(labKit,wardrobeOptions,next=>{
  checkpointAppearance();
  wardrobeOptions=next;syncWardrobe();
 },fabricPickerState));
}
document.getElementById('wardrobeReset')?.addEventListener('click',()=>{
 checkpointAppearance();wardrobeOptions=initialWardrobe();syncWardrobe();
});
for(const button of document.querySelectorAll<HTMLButtonElement>('[data-kit-preset]'))
 button.addEventListener('click',()=>{
  checkpointAppearance();labKit=kitPreset(button.dataset.kitPreset??'standard');
  wardrobeOptions=initialWardrobe();
  (document.getElementById('weapon') as HTMLSelectElement).value='carbine';
  updateMagazineState();syncKit();
 });

syncKit();
const choose=<T extends HTMLElement>(id:string)=>
  document.getElementById(id)! as T;
const canvas=choose<HTMLCanvasElement>('preview');
const showLabFailure=(error:unknown)=>{
  const title=choose<HTMLElement>('labStatusTitle');
  const message=choose<HTMLElement>('labStatusMessage');
  title.textContent='OPERATOR LAB COULD NOT START';
  message.textContent=error instanceof Error?error.message:String(error);
  choose<HTMLElement>('labStatus').hidden=false;
  canvas.dataset.ready='error';
};
// Mobile Safari is especially sensitive to large antialiased WebGL
// backbuffers when navigating here from the 3D battle. Keep the operator
// shaded, but avoid allocating an oversized first frame.
const compact=window.matchMedia('(pointer:coarse)').matches||
  window.innerWidth<600;
const renderer=new THREE.WebGLRenderer({
  canvas,antialias:!compact,powerPreference:'low-power',
  alpha:false
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio,compact?1.5:2));
renderer.shadowMap.enabled=true;renderer.setClearColor(0xc4c5bd);
if(!diagnosticOnly)appearanceGrid=new OperatorAppearanceGrid(
 document.getElementById('appearanceItemBrowser')!,renderer,(slot,id)=>{
  if(slot==='packStyle'&&id==='admin-pack'&&!supportsDirectPack(resolvedWardrobe(wardrobeOptions,labKit).armorStyle))return;
  const choice=selectWardrobeItem(labKit,wardrobeOptions,slot,id);
  if(resolvedWardrobe(choice.wardrobe,choice.kit)[slot]!==id)return;
  checkpointAppearance();
  labKit=choice.kit;wardrobeOptions=choice.wardrobe;
  syncKit();
  // Actual 3D thumbnails already expose silhouettes for every item. The
  // chosen model itself continues to use the unmodified Lab camera/IK.
  const status=document.getElementById('headwearReviewStatus');
  if(slot==='headwear'&&status)
   status.textContent=id==='bare'?'UNCOVERED HEAD':
    'SELECTED '+id.replaceAll('-',' ').toUpperCase()+
    ' · original approved headwear model';
 },(slot,id)=>slot!=='packStyle'||id!=='admin-pack'||supportsDirectPack(resolvedWardrobe(wardrobeOptions,labKit).armorStyle));
appearanceGrid?.refresh(labKit,wardrobeOptions);
const scene=new THREE.Scene();
const camera=new THREE.OrthographicCamera(-28,28,34,-34,.1,600);
camera.position.set(65,48,68);
const control=new OrbitControls(camera,canvas);
control.enableDamping=true;control.dampingFactor=.11;
control.target.set(0,16,0);control.minZoom=.18;control.maxZoom=7;
scene.add(new THREE.HemisphereLight(0xffffff,0x8f9188,2.2));
const lamp=new THREE.DirectionalLight(0xffffff,2.3);
lamp.position.set(-40,90,45);lamp.castShadow=true;
lamp.shadow.mapSize.set(DEFAULT_SHADOW_MAP_SIZE,DEFAULT_SHADOW_MAP_SIZE);lamp.shadow.camera.left=-90;
lamp.shadow.camera.right=90;lamp.shadow.camera.top=90;
lamp.shadow.camera.bottom=-90;scene.add(lamp);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(500,500),
  new THREE.MeshStandardMaterial({color:0xaeb1aa,roughness:1}));
ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
scene.add(new THREE.GridHelper(280,28,0x8b9791,0xb4bbb5));
const doorProp=new THREE.Group();
const panel=new THREE.Mesh(new THREE.BoxGeometry(3,37,23),
  new THREE.MeshStandardMaterial({color:0x998262,roughness:.85}));
panel.position.set(28,18.5,0);doorProp.add(panel);
const knob=new THREE.Mesh(new THREE.BoxGeometry(3.4,2.4,2.4),
  new THREE.MeshStandardMaterial({color:0xd6c28e}));
knob.position.set(25.5,20,8);doorProp.add(knob);
scene.add(doorProp);
const operator=choose<HTMLSelectElement>('operator'),
  weapon=choose<HTMLSelectElement>('weapon'),
  injury=choose<HTMLSelectElement>('injury'),
  diagnostic=choose<HTMLSelectElement>('diagnosticLayer'),
  timeline=choose<HTMLInputElement>('timeline'),
  timeOutput=choose<HTMLOutputElement>('timestamp'),
  diagnosticText=choose<HTMLOutputElement>('diagnosticText'),
  playPause=choose<HTMLButtonElement>('playPause'),
  loopButton=choose<HTMLButtonElement>('loopTrack');
const magazineSelector=choose<HTMLSelectElement>('kitMagazines');
const magazineHint=choose<HTMLElement>('magazineHint');
function updateMagazineState(){
 const shotgun=weapon.value==='shotgun',unarmed=weapon.value==='none';
 const sidearm=!!poseSidearm(poseWeaponPreset);
 magazineSelector.disabled=shotgun||unarmed||sidearm;
 if(unarmed||sidearm)magazineSelector.value='0';
 magazineHint.textContent=sidearm?
  'PISTOL: own detachable magazines and holster; inspect in Poses.':
  unarmed?'Unarmed inspection: zero carried magazines.':shotgun?
  'SHOTGUN: loose shells; detachable spare magazines are not applicable.':
  'Preview locations use the real equipment carrying ledger.';
}
weapon.addEventListener('change',()=>{
 poseArsenalRecipe=null;poseArsenalSavedId=null;
 poseWeaponPreset=defaultPoseWeapon(weapon.value);
 if(weapon.value!=='none')
  labKit=syncPrimaryWeapon(labKit,weapon.value as WeaponId);
 updateMagazineState();syncPosePickers();
});
updateMagazineState();
/** One responsive Poses category—weapon, armor, rig, uniform and track.
 * Full weapon catalog, not generic CARBINE/SMG/RIFLE placeholders.
 */
const poseWeaponSelect=choose<HTMLSelectElement>('poseWeapon');
const poseArmorSelect=choose<HTMLSelectElement>('poseArmor');
const poseRigSelect=choose<HTMLSelectElement>('poseRig');
const poseUniformSelect=choose<HTMLSelectElement>('poseUniform');
const posePackSelect=choose<HTMLSelectElement>('posePack');
const poseAnimationSelect=choose<HTMLSelectElement>('poseAnimation');
const poseStrictContact=choose<HTMLInputElement>('poseStrictContact');
const retentionSling=choose<HTMLSelectElement>('retentionSling');
const retentionMode=choose<HTMLSelectElement>('retentionMode');
const retentionWeight=choose<HTMLInputElement>('retentionWeight');
const retentionCycle=choose<HTMLInputElement>('retentionCycle');
const retentionStatus=choose<HTMLOutputElement>('retentionStatus');
const retentionRate=choose<HTMLSelectElement>('retentionRate');
const retentionMotion=choose<HTMLSelectElement>('retentionMotion');
let manualRetentionWeight=Number(retentionWeight.value);
retentionWeight.addEventListener('input',()=>{manualRetentionWeight=Number(retentionWeight.value);});
retentionCycle.addEventListener('input',()=>{if(!retentionCycle.checked)retentionWeight.value=String(manualRetentionWeight);});
for(const [id,value] of [['retentionHeld',0],['retentionSettled',1]] as const){
 choose<HTMLButtonElement>(id).addEventListener('click',()=>{
  retentionCycle.checked=false;manualRetentionWeight=value;retentionWeight.value=String(value);draw();
 });
}
diagnostic.add(new Option('SLING WEBBING PATH','retention-route'));
choose<HTMLButtonElement>('retentionRoute').addEventListener('click',()=>{
 diagnostic.value=diagnostic.value==='retention-route'?'off':'retention-route';draw();
});
diagnostic.add(new Option('SLING SOCKETS / RETENTION','retention'));
choose<HTMLButtonElement>('retentionSockets').addEventListener('click',()=>{
 diagnostic.value=diagnostic.value==='retention'?'off':'retention';draw();
});
for(const control of [retentionSling,retentionMode,retentionWeight,retentionCycle,retentionRate,retentionMotion])
 control.addEventListener('input',()=>draw());
poseStrictContact.addEventListener('change',()=>draw());
poseWeaponSelect.add(new Option('No Weapon','none'));
// Show every real Arsenal factory reference, including FAL, FNC and G36.
 // Group by physical platform (G3 / HK33 / MP5 are distinct), not by an
 // old hard-coded trio. A new factory model appears here automatically.
for(const platform of POSE_WEAPON_GROUPS){
 if(!platform.presets.length)continue;
 const group=document.createElement('optgroup');
 group.label=platform.name+' · '+platform.presets.length;
 for(const preset of platform.presets)
  group.append(new Option(preset.name,preset.id));
 poseWeaponSelect.append(group);
}
// All modeled pistols live beside primary models, including art-only M9s.
// Sidearm labels are explicit about the live-equipment boundary.
for(const family of POSE_SIDEARM_GROUPS){
 const group=document.createElement('optgroup');
 group.label=family.name+' · '+family.models.length;
 for(const model of family.models)
  group.append(new Option(model.name,model.id));
 poseWeaponSelect.append(group);
}
const addOptions=(target:HTMLSelectElement,
 options:readonly (readonly [string,string])[])=>{
 for(const [id,title] of options)target.add(new Option(title,id));
};
addOptions(poseArmorSelect,POSE_ARMOR_OPTIONS);
addOptions(poseRigSelect,POSE_RIG_OPTIONS);
addOptions(poseUniformSelect,POSE_UNIFORM_OPTIONS);
 addOptions(posePackSelect,POSE_PACK_OPTIONS);
const animationGroups=new Map<string,HTMLOptGroupElement>();
for(const animation of POSE_ANIMATIONS){
 let group=animationGroups.get(animation.group);
 if(!group){group=document.createElement('optgroup');
  group.label=animation.group;animationGroups.set(animation.group,group);
  poseAnimationSelect.append(group);
 }
 group.append(new Option(animation.label,animation.id));
}
/** Saved Arsenal recipes enter the exact rig/presentation path.
 * Reopening Poses or focusing the picker refreshes the local library.
 */
const poseSavedWeaponSelect=choose<HTMLSelectElement>('poseSavedWeapon');
const poseSavedWeaponHint=choose<HTMLElement>('poseSavedWeaponHint');
function refreshSavedPoseWeapons(){
 const available=loadArsenalBuildLibrary().builds;
 const kept=poseArsenalSavedId;
 poseSavedWeaponSelect.replaceChildren(new Option('FACTORY MODEL / NO SAVED BUILD',''));
 for(const build of available)
  poseSavedWeaponSelect.add(new Option(build.name+' · '+build.recipe.weapon.toUpperCase(),build.id));
 if(kept&&!available.some(build=>build.id===kept)){
  poseArsenalRecipe=null;poseArsenalSavedId=null;
 }
 poseSavedWeaponSelect.value=poseArsenalSavedId??'';
 poseSavedWeaponHint.textContent=poseArsenalSavedId?
  'SAVED BUILD ACTIVE · Exact parts and accessories in every animation · Preview only':
  available.length+' SAVED BUILDS · Select to inspect exact parts and contacts';
}
poseSavedWeaponSelect.addEventListener('focus',refreshSavedPoseWeapons);
poseSavedWeaponSelect.addEventListener('change',()=>{
 checkpointAppearance();
 const selected=loadArsenalBuildLibrary().builds.find(
  saved=>saved.id===poseSavedWeaponSelect.value);
 if(!selected){
  poseArsenalRecipe=null;poseArsenalSavedId=null;
  refreshSavedPoseWeapons();syncPosePickers();draw();return;
 }
 const recipe=readArsenalRecipe(selected.recipe);
 if(!recipe||!arsenalRecipeToLegacy(recipe)){
  poseSavedWeaponHint.textContent='SAVED BUILD INCOMPATIBLE · No changes applied';
  return;
 }
 poseArsenalRecipe=recipe;poseArsenalSavedId=selected.id;
 weapon.value=recipe.weapon;
 // Pose grammar takes a known family; exact meshes and sockets use
 // the saved V1 assembly below, not this factory reference.
 const origin=FAMILY_PRESETS.find(p=>p.id===recipe.sourcePresetId&&
  p.weapon===recipe.weapon);
 poseWeaponPreset=origin?.id??defaultPoseWeapon(recipe.weapon);
 labKit=syncPrimaryWeapon(labKit,recipe.weapon);
 updateMagazineState();syncKit();refreshSavedPoseWeapons();draw();
});
refreshSavedPoseWeapons();

poseWeaponSelect.addEventListener('change',()=>{
 checkpointAppearance();poseArsenalRecipe=null;poseArsenalSavedId=null;
 poseWeaponPreset=poseWeaponSelect.value;
 const next=poseWeaponType(poseWeaponPreset);
 // The physical Lab rig retains its internal primary class; a selected
 // sidearm is represented by its true carried/drawn 3D mesh, not a fake
 // fifth gameplay WeaponId or a changed Campaign weapon.
 weapon.value=next==='pistol'?'none':next;
 if(next!=='none'&&next!=='pistol')
  labKit=syncPrimaryWeapon(labKit,next);
 updateMagazineState();syncKit();draw();
});
for(const [element,slot] of [
 [poseArmorSelect,'armorStyle'],[poseRigSelect,'rigStyle'],
 [poseUniformSelect,'top'],[posePackSelect,'packStyle']
] as const){
 element.addEventListener('change',()=>{
  if(slot==='packStyle'&&element.value==='admin-pack'&&!supportsDirectPack(resolvedWardrobe(wardrobeOptions,labKit).armorStyle)){syncPosePickers();return;}
  checkpointAppearance();
  wardrobeOptions={...wardrobeOptions,styles:{
   ...wardrobeOptions.styles,[slot]:element.value}};
  if(slot==='armorStyle')labKit=setEquipmentChoice(labKit,'armor',
    poseArmorEquipment(element.value));
  if(slot==='rigStyle')labKit=setEquipmentChoice(labKit,'rig',
    poseRigEquipment(element.value));
  if(slot==='packStyle')labKit=setEquipmentChoice(labKit,'backpack',posePackEquipment(element.value));
  syncKit();draw();
 });
}
if(importedFixture){
 labKit=studioLabFixtureKit(importedFixture);wardrobeOptions=importedFixture.wardrobe;labPalette=importedFixture.seed;
 weapon.value=importedFixture.held?importedFixture.weapon:'none';
 poseWeaponPreset=defaultPoseWeapon(weapon.value);poseArsenalRecipe=importedFixture.primary??null;poseArsenalSavedId=null;
 magazineSelector.value=String(importedFixture.spares);syncKit();updateMagazineState();
}else if(startingPoseTab&&weapon.value==='none'){
 // Legacy Pose Fit bookmarks open directly on a useful M4A1 low-ready
 // comparison rather than the unarmed wardrobe mannequin.
 poseWeaponPreset='ar-m4a1';weapon.value='carbine';
 labKit=syncPrimaryWeapon(labKit,'carbine');
 updateMagazineState();
}
syncPosePickers();
choose<HTMLButtonElement>('unequipAll').addEventListener('click',()=>{
 checkpointAppearance();const empty=unequipLabAppearance();
 labKit=empty.kit;wardrobeOptions=empty.wardrobe;
 weapon.value='none';injury.value='0';
 poseArsenalRecipe=null;poseArsenalSavedId=null;
 poseWeaponPreset='none';refreshSavedPoseWeapons();
 magazineSelector.value='0';
 choose<HTMLSelectElement>('faceTreatment').value='blank';
 labPalette=1;
 showAllGroups();updateMagazineState();syncKit();
 if(kitComparing)endKitComparison();
 chooseTrack('idle');frameWardrobeSelection();
});
const labWeapon=():WeaponId=>weapon.value==='none'?'carbine':weapon.value as WeaponId;
const COMPARE_POSES=READY_INSPECTION_TRACKS;
let comparing=false,silhouettes=false,gaitComparing=false;
let gaitCompareRig:OperatorRig|null=null;
let historicalGait:LabHistoricalMotionCache|null=null;
let hybridGait:LabDistanceMotionCache|null=null;
const gaitCompareButton=choose<HTMLButtonElement>('compareGaits');
const gaitCompareStatus=choose<HTMLElement>('gaitCompareStatus');
function clearGaitCompare(){
  if(gaitCompareRig){
    releaseOperatorPreviewRig(scene,gaitCompareRig);
    gaitCompareRig=null;
  }
  historicalGait=null;hybridGait=null;
}
function ensureGaitCompare(){
  if(!historicalGait||historicalGait.kind!==track)
    historicalGait=new LabHistoricalMotionCache(track);
  if(!hybridGait||hybridGait.kind!==track)
    hybridGait=new LabDistanceMotionCache(track);
  if(!gaitCompareRig){
    gaitCompareRig=createOperatorRig(operator.value,
      operator.value==='hostile'?'red':'blue');
    scene.add(gaitCompareRig.root);
  }
}
let comparisonRigs:OperatorRig[]=[];
let comparisonKey='',comparisonPoseUpdates=0;
const silhouetteColor=new THREE.Color(0x172322);
/** Preserve material identity; restoring original colors must be reversible. */
function applySilhouette(body:OperatorRig,enabled:boolean){
  for(const [material,originalColor] of body.colors)
    material.color.copy(enabled?silhouetteColor:originalColor);
}
const labelLayer=choose<HTMLElement>('compareLabels');

const isolation=choose<HTMLSelectElement>('kitIsolation');
const kitCompareButton=choose<HTMLButtonElement>('compareKit');
let kitComparing=false;
const kitBodies:OperatorRig[]=[];
let variantComparing=false;
let pinnedLook:null|{kit:EquipmentLoadout;wardrobe:WardrobeOptions;
 weapon:WeaponId;weaponVisible:boolean}=null;
const variantBodies:OperatorRig[]=[];
let uniformComparing=false;
const uniformPreviewKit=uniformCompareKit();
const uniformPreviewWardrobes:Record<UniformCompareCut,WardrobeOptions>={
 'bdu-shirt':uniformCompareWardrobe('bdu-shirt'),
 'acu-shirt':uniformCompareWardrobe('acu-shirt')
};
const uniformCompareButton=choose<HTMLButtonElement>('compareBlouses');
const uniformCompareStatus=choose<HTMLOutputElement>('blouseCompareStatus');
const uniformLabels=choose<HTMLElement>('uniformCutLabels');
const uniformLabelA=choose<HTMLElement>('blouseLabelA');
const uniformLabelB=choose<HTMLElement>('blouseLabelB');
for(const [cut,id] of [
 ['bdu-shirt','bduComparisonPrint'],['acu-shirt','acuComparisonPrint']
] as const){
 const select=choose<HTMLSelectElement>(id);
 for(const print of uniformCutCamoChoices(cut)){
  const option=document.createElement('option');
  option.value=print;
  option.textContent=HEADWEAR_CAMO_RECIPES[print].label;
  select.append(option);
 }
 select.value=UNIFORM_COMPARE_DEFAULT_PRINTS[cut];
 select.addEventListener('change',()=>{
  uniformPreviewWardrobes[cut]=uniformCompareWardrobe(cut,
   select.value as HeadwearCamoId);
  refreshUniformCompareLabels();
 });
}
function refreshUniformCompareLabels(){
 const label=(cut:UniformCompareCut)=>{
  const camo=uniformPreviewWardrobes[cut].fabricCamo?.top;
  return UNIFORM_COMPARE_LABELS[cut]+' · '+(camo?
   HEADWEAR_CAMO_RECIPES[camo].label:'SOLID');
 };
 uniformLabelA.textContent=label('bdu-shirt');
 uniformLabelB.textContent=label('acu-shirt');
 if(uniformComparing)uniformCompareStatus.textContent=
  'LEFT: CLASSIC FIELD · RIGHT: MODERN UTILITY · matching scale';
}
const comparePinnedButton=choose<HTMLButtonElement>('comparePinned');
const variantCompareStatus=choose<HTMLOutputElement>('variantCompareStatus');
function endVariantComparison(){
 while(variantBodies.length){
  const body=variantBodies.pop()!;releaseOperatorPreviewRig(scene,body);
 }
 variantComparing=false;
 uniformComparing=false;uniformLabels.hidden=true;
 uniformCompareButton.setAttribute('aria-pressed','false');
 uniformCompareButton.textContent='COMPARE CLASSIC + MODERN';
 uniformCompareStatus.textContent='Open two matching-scale previews with distinct uniforms';
 comparePinnedButton.setAttribute('aria-pressed','false');
 comparePinnedButton.textContent='COMPARE A / B';
 variantCompareStatus.textContent=pinnedLook?'Reference pinned':'';
}
document.getElementById('pinLook')?.addEventListener('click',()=>{
 pinnedLook={kit:{version:1,slots:{...labKit.slots}},
  wardrobe:readWardrobe(wardrobeOptions),
  weapon:labWeapon(),weaponVisible:weapon.value!=='none'};
 comparePinnedButton.disabled=false;
 variantCompareStatus.textContent='Reference pinned. Edit the right-hand outfit.';
});
function beginTwoLookComparison(){
 if(kitComparing)endKitComparison();
 if(comparing){
  comparing=false;clearComparison();labelLayer.hidden=true;
  poseCompareButton.setAttribute('aria-pressed','false');
  document.body.classList.remove('compare-open');
 }
 if(gaitComparing){
  gaitComparing=false;clearGaitCompare();
  gaitCompareButton.setAttribute('aria-pressed','false');
  gaitCompareStatus.hidden=true;
 }
 variantComparing=true;
 for(let i=0;i<2;i++){
  const body=createOperatorRig(operator.value,
   operator.value==='hostile'?'red':'blue');
  variantBodies.push(body);scene.add(body.root);
 }
 fit();
}
comparePinnedButton.addEventListener('click',()=>{
 if(variantComparing){endVariantComparison();fit();return;}
 if(!pinnedLook)return;
 beginTwoLookComparison();
 comparePinnedButton.setAttribute('aria-pressed','true');
 comparePinnedButton.textContent='EXIT A / B';
 variantCompareStatus.textContent='LEFT: PINNED REFERENCE · RIGHT: CURRENT';
});
uniformCompareButton.addEventListener('click',()=>{
 if(uniformComparing){endVariantComparison();fit();return;}
 if(variantComparing)endVariantComparison();
 beginTwoLookComparison();
 uniformComparing=true;
 uniformLabels.hidden=false;
 uniformCompareButton.setAttribute('aria-pressed','true');
 uniformCompareButton.textContent='EXIT BLOUSE COMPARISON';
 refreshUniformCompareLabels();
});

function endKitComparison(){
 while(kitBodies.length){const body=kitBodies.pop()!;
  releaseOperatorPreviewRig(scene,body);}
 kitComparing=false;kitCompareButton.setAttribute('aria-pressed','false');
 kitCompareButton.textContent='COMPARE THREE';
 document.body.classList.remove('kit-compare');
}
let hideSelectedGroup=false;
const hideSelectedButton=choose<HTMLButtonElement>('hideSelected');
const focusSelectedButton=choose<HTMLButtonElement>('focusSelected');
const showAllButton=choose<HTMLButtonElement>('showAll');
const setGroupHidden=(group:THREE.Object3D,hide:boolean)=>{
 if(hide)group.visible=false;
};
function isolateKit(body:OperatorRig){
 const focus=isolation.value;
 if(focus==='all')return;
 const v=body.visualKit;
 const keep=(kind:string)=>hideSelectedGroup?focus!==kind:focus===kind;
 const hide=(kind:string,...groups:THREE.Object3D[])=>{
  if(keep(kind))return;
  for(const group of groups)setGroupHidden(group,true);
 };
 const all=(groups:Record<string,THREE.Object3D>)=>Object.values(groups);
 hide('head',v.helmet,v.cap,v.hair,v.graphicMarks,...v.eyeMarks,
  ...all(v.wardrobeHead.headwear),...all(v.wardrobeHead.facewear),
  ...all(v.wardrobeHead.eyewear),...all(v.wardrobeHead.headset));
 hide('armor',v.softArmor,v.plateCarrier,...all(v.wardrobeGear.armor));
 hide('carry',v.chestRig,v.fieldWebbing,v.belt,
  ...all(v.wardrobeGear.rig),...all(v.wardrobeGear.belt),
  ...all(v.accessories.beltLeft),
  ...all(v.accessories.beltRight),...all(v.accessories.chest));
 if(!keep('carry')){
  for(const section of Object.values(v.magazines))
   for(const mesh of section)mesh.visible=false;
  for(const mesh of [...body.rigPouches,body.beltPouch,
   body.medicalPouch,body.radioUnit,body.utilityTool,
   body.flashCanister])mesh.visible=false;
 }
 hide('pack',body.pack,...(v.packPreview.harness?[v.packPreview.harness]:[]),...all(v.accessories.pack));
 hide('clothes',v.jacket,v.lightShirt,
  ...Object.values(v.fieldBlouses).flatMap(b=>[
    b.torso,...b.upper,...b.lower,...b.cuffed,...b.cuffedLower,...b.rolledUpper]),
   ...Object.values(v.newUpper.cuts).flatMap(u=>[
    u.torso,...u.upper,...u.lower,...u.cuffedLower,...u.rolledUpper]),
   ...Object.values(v.casualShirts.cuts).flatMap(u=>[
    u.torso,...u.upper,...u.lower,...u.cuffedLower,...u.rolledUpper]),
   ...Object.values(v.fieldTrousers).flatMap(t=>[
    ...t.thigh,...t.bloused,...t.unbloused,...t.cuffed]),
  ...all(v.wardrobeBody.tops),
  ...Object.values(v.wardrobeBody.trousers).flat(),
  ...v.cargoPockets,...v.sleeveCuffs,...v.rolledForearms,...v.rolledCuffs,
  ...v.patches);
 hide('hands',...body.gloveCovers,...all(v.wardrobeBody.wrist));
 hide('knees',...v.kneePanels,
  ...Object.values(v.wardrobeBody.knees).flat());
 hide('feet',...footwearRoots(v.footwear));
 // The unarmored body and IK bones remain visible as an inspection
 // mannequin; only item groups are isolated.
}
function showAllGroups(){
 isolation.value='all';hideSelectedGroup=false;
 hideSelectedButton.textContent='HIDE GROUP';
 hideSelectedButton.setAttribute('aria-pressed','false');
 hideSelectedButton.disabled=true;
}
isolation.addEventListener('change',()=>{
 hideSelectedGroup=false;
 hideSelectedButton.textContent='HIDE GROUP';
 hideSelectedButton.setAttribute('aria-pressed','false');
 hideSelectedButton.disabled=isolation.value==='all';
});
hideSelectedButton.disabled=true;
hideSelectedButton.addEventListener('click',()=>{
 if(isolation.value==='all')return;
 hideSelectedGroup=!hideSelectedGroup;
 hideSelectedButton.setAttribute('aria-pressed',String(hideSelectedGroup));
 hideSelectedButton.textContent=hideSelectedGroup?'RESTORE GROUP':'HIDE GROUP';
});
showAllButton.addEventListener('click',()=>{showAllGroups();fit();});
kitCompareButton.addEventListener('click',()=>{
 if(variantComparing)endVariantComparison();
 if(kitComparing){endKitComparison();fit();return;}
 kitComparing=true;
 (document.getElementById('kitPanel') as HTMLDetailsElement).open=true;
 document.body.classList.add('kit-compare');
 kitCompareButton.textContent='EXIT KIT COMPARISON';
 if(comparing){
  comparing=false;clearComparison();
  poseCompareButton.setAttribute('aria-pressed','false');
  labelLayer.hidden=true;document.body.classList.remove('compare-open');
 }
 if(gaitComparing){
  gaitComparing=false;clearGaitCompare();
  gaitCompareButton.setAttribute('aria-pressed','false');
  gaitCompareStatus.hidden=true;
 }
 for(let i=0;i<3;i++){
  const body=createOperatorRig(operator.value,
   operator.value==='hostile'?'red':'blue');
  scene.add(body.root);kitBodies.push(body);
 }
 kitCompareButton.setAttribute('aria-pressed','true');fit();
});

const poseCompareButton=choose<HTMLButtonElement>('comparePose');
const silhouetteButton=choose<HTMLButtonElement>('silhouetteMode');
function clearComparison(){
  comparisonKey='';
  for(const operatorRig of comparisonRigs){
    releaseOperatorPreviewRig(scene,operatorRig);
  }
  comparisonRigs=[];labelLayer.replaceChildren();
}
function ensureComparison(){
  if(comparisonRigs.length)return;
  for(const [index,info] of COMPARE_POSES.entries()){
    const body=createOperatorRig(operator.value,
      operator.value==='hostile'?'red':'blue');
    const column=index%2,row=Math.floor(index/2);
    body.root.position.set((column-.5)*77,0,(row-1)*70);
    scene.add(body.root);comparisonRigs.push(body);
    const button=document.createElement('button');
    button.textContent=info.label;
    button.title='Inspect '+info.label+' · stock and grip diagnostics';
    button.addEventListener('click',()=>chooseTrack(info.track));
    labelLayer.append(button);
  }
}
const LAB_HANDLING=LAB_HANDLING_BY_TRACK;
let labSwitch:null|{from:Handling;to:Handling;
  since:number;duration:number;
  fromWeapon:{origin:THREE.Vector3;rotation:THREE.Euler};
  fromProfile:NonNullable<OperatorRig['handlingProfile']>;
  authoredFrom?:WeaponFit;
  authoredChest?:{position:THREE.Vector3;rotation:THREE.Euler};
  authoredHip?:{position:THREE.Vector3;rotation:THREE.Euler};
  authoredArms?:readonly {shoulder:THREE.Vector3;elbow:THREE.Vector3;
    wrist:THREE.Vector3;bend:THREE.Vector3}[]}=null;
let rig:OperatorRig|null=null,track:LabTrack='idle';
let authoredReferenceRig:OperatorRig|null=null;
let authoredReferenceLeader:OperatorRig|null=null;
const authoredCompare=choose<HTMLInputElement>('ha14Compare');
const authoredCompareStatus=choose<HTMLOutputElement>('ha14CompareStatus');
const authoredReferenceOffset=new THREE.Vector3();
const gearDiagnosticOwner={};
function clearAuthoredReference(){
 if(authoredReferenceRig){clearLabBerettaPreview(authoredReferenceRig);releaseOperatorPreviewRig(scene,authoredReferenceRig);authoredReferenceRig=null;}
 if(authoredReferenceLeader){releaseOperatorPreviewRig(scene,authoredReferenceLeader);authoredReferenceLeader=null;}
}
authoredCompare.addEventListener('change',()=>{if(!authoredCompare.checked)clearAuthoredReference();fit();});
const labPistolHandWorld=new THREE.Vector3();
const labPistolGripWorld=new THREE.Vector3();
const labPistolWristWorld=new THREE.Vector3();
/** Lazy visual peer for shoulder contact auditions. Reused while scrubbing. */
let shoulderLeaderRig:OperatorRig|null=null;
function ensureLabShoulderLeader():OperatorRig{
 if(!shoulderLeaderRig){
  shoulderLeaderRig=createOperatorRig('lab-stack-leader','blue',true);
  scene.add(shoulderLeaderRig.root);
 }
 return shoulderLeaderRig;
}
const gaitReference=choose<HTMLSelectElement>('gaitReference');
// Both explicit HA2 comparison modes use identical hybrid contacts.
if(authoredLocomotionPreview||poseFlags.has('ha2'))gaitReference.value='candidate';
let cache:LabMotionCache|LabHistoricalMotionCache|LabDistanceMotionCache=
  authoredLocomotionPreview||poseFlags.has('ha2')?
  new LabDistanceMotionCache(track):new LabMotionCache(track);
const newTrackCache=(kind:LabTrack)=>gaitReference.value==='historical'?
  new LabHistoricalMotionCache(kind):gaitReference.value==='candidate'?
  new LabDistanceMotionCache(kind):new LabMotionCache(kind);
gaitReference.addEventListener('change',()=>{
  cache=newTrackCache(track);draw();
});
let clock=0,last=performance.now(),rate=1,playing=true,loop=true;
let cameraFollow={x:0,z:0};
/** Explicit opt-in, lazily mounted NPC study; the ordinary operator model
 * and its 47 historical tracks remain unchanged and independently owned.
 */
const npcSelect=choose<HTMLSelectElement>('npcLabTrack');
const npcStatus=choose<HTMLOutputElement>('npcLabStatus');
let npcPreview:NpcLabPreview|null=null;
let npcReference:NpcLabPreview|null=null;
const npcCompare=choose<HTMLInputElement>('ha14NpcCompare');
const npcCompareStatus=choose<HTMLOutputElement>('ha14NpcCompareStatus');
npcCompare.addEventListener('change',()=>{if(!npcCompare.checked){npcReference?.dispose();npcReference=null;}fit();});
const npcActive=()=>document.querySelector('main')?.getAttribute(
 'data-lab-active')==='npc';
const npcCategories=new Map<string,HTMLOptGroupElement>();
for(const pose of NPC_LAB_POSES){
 let group=npcCategories.get(pose.group);
 if(!group){
  group=document.createElement('optgroup');group.label=pose.group;
  npcCategories.set(pose.group,group);npcSelect.append(group);
 }
 group.append(new Option(pose.label,pose.id));
}
npcSelect.value=NPC_LAB_POSES[0].id;
npcSelect.addEventListener('change',()=>{
 clock=0;playing=true;playPause.textContent='PAUSE';draw();
});
for(const [id,direction] of [['npcFrameBack',-1],['npcFrameNext',1]] as const)
 choose<HTMLButtonElement>(id).addEventListener('click',()=>{
  playing=false;playPause.textContent='PLAY';
  clock=Math.max(0,Math.min(NPC_LAB_DURATION,clock+direction/60));
  draw();
 });
document.querySelectorAll<HTMLButtonElement>('[data-lab-tab]').forEach(button=>
 button.addEventListener('click',()=>{
  if(button.dataset.labTab==='npc'){
   clock=0;playing=true;playPause.textContent='PAUSE';fit();
  }
  draw();
 }));

let safeView=safeLabWindow(window.innerWidth,window.innerHeight,90,
 window.innerHeight*.55);
const cameraHalfHeight=36;
let projectionZoom=Number.NaN;
function refreshVisibleWindow(){
 const headerBottom=document.querySelector('header')?.getBoundingClientRect().bottom??90;
 const editorTop=document.querySelector('main')?.getBoundingClientRect().top??
  window.innerHeight*.55;
 const overlayBottom=document.getElementById('modelAxisLegend')?.
  getBoundingClientRect().bottom??0;
 safeView=safeLabWindow(window.innerWidth,window.innerHeight,
  headerBottom,editorTop,overlayBottom);
 projectionZoom=Number.NaN;
 updateSafeProjection();
}
function updateSafeProjection(){
 if(projectionZoom===camera.zoom)return;
 const shift=safeLabProjectionShift(safeView,camera.zoom,cameraHalfHeight);
 camera.top=cameraHalfHeight+shift;camera.bottom=-cameraHalfHeight+shift;
 camera.updateProjectionMatrix();projectionZoom=camera.zoom;
}
function cameraFitZoom(mode:LabCameraFraming){
 refreshVisibleWindow();
 camera.zoom=safeLabZoom(mode,safeView,cameraHalfHeight);
 updateSafeProjection();
}

const debug=new THREE.Group();scene.add(debug);
const markerColors=[0xf1b77d,0x7cbbae,0xf2d88b,0xa0a8df];
const markers=Array.from({length:10},(_,i)=>{
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(1.45,9,7),
    new THREE.MeshBasicMaterial({color:markerColors[i%4],
      depthTest:false}));
  debug.add(mesh);return mesh;
});
const guideGeometry=new THREE.BufferGeometry().setFromPoints([
  new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()]);
const guide=new THREE.Line(guideGeometry,
  new THREE.LineBasicMaterial({color:0xe2a96e,depthTest:false}));
debug.add(guide);
const lanesGeometry=new THREE.BufferGeometry();
lanesGeometry.setAttribute('position',
  new THREE.BufferAttribute(new Float32Array(4*2*3),3));
const lanes=new THREE.LineSegments(lanesGeometry,
  new THREE.LineBasicMaterial({color:0x79a6aa,depthTest:false}));
debug.add(lanes);lanes.visible=false;
const supportBoxes=[0,1].map(()=>{
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(12,1,13),
    new THREE.MeshBasicMaterial({color:0x5eaa9f,wireframe:true,
      depthTest:false}));
  debug.add(mesh);return mesh;
});
const build=()=>{
  if(variantComparing)endVariantComparison();
  labSwitch=null;
  clearComparison();clearGaitCompare();clearAuthoredReference();
  if(rig){clearAttachmentPreview(rig);clearLabBerettaPreview(rig);releaseOperatorPreviewRig(scene,rig);}
  endKitComparison();
  rig=createOperatorRig(operator.value,operator.value==='hostile'?'red':'blue');
  scene.add(rig.root);
};
operator.addEventListener('change',build);
function fit(next='iso'){
  const center=npcActive()||comparing||kitComparing||variantComparing?new THREE.Vector3():rig?.root.position??
    new THREE.Vector3();
  // Camera presets are defined in the public -Z-forward model space,
  // not arbitrary world X/Z directions. Pivot/turns can't swap front & side.
  const relative=next==='front'?new THREE.Vector3(0,0,-75):
    next==='back'?new THREE.Vector3(0,0,75):
    next==='side'?new THREE.Vector3(75,0,0):
    next==='top'?new THREE.Vector3(.01,0,0):
    new THREE.Vector3(68,0,-65);
  // Use only yaw: injury lean and falling must not spin the camera up/down.
  relative.applyAxisAngle(new THREE.Vector3(0,1,0),
    (rig?.legacyYaw??0)-LEGACY_FRAME_YAW);
  camera.position.set(center.x+relative.x,next==='top'?115:
    ['front','back','side'].includes(next)?16:48,
    center.z+relative.z);
  if(comparing||kitComparing||variantComparing||gaitComparing||authoredCompare.checked||(npcActive()&&npcCompare.checked)){
    camera.zoom=comparing?.28:variantComparing?.60:
      kitComparing?.48:.52;
    refreshVisibleWindow();updateSafeProjection();
  }else cameraFitZoom('full');
  control.target.set(center.x,25,center.z);control.update();
  cameraFollow={x:center.x,z:center.z};
}

/** L2.14 Operator Lab: inspect the same visible mesh and bone mounts as GO.
 * All controls are sandbox-only; no Campaign mutation or duplicate mannequins.
 */
const inspectionItem=choose<HTMLSelectElement>('inspectionItem');
const inspectionLocation=choose<HTMLSelectElement>('inspectionLocation');
const inspectionIndex=choose<HTMLSelectElement>('inspectionIndex');
const inspectionPose=choose<HTMLSelectElement>('inspectionPose');
const inspectionStatus=choose<HTMLOutputElement>('inspectionStatus');
const inspectionOutlineBox=new THREE.Box3();
let inspectionOutline:THREE.Box3Helper|null=null;
function inspectionTarget():EquipmentInspectionTarget|null{
 const value=inspectionItem.value;
 if(value==='none')return null;
 const [kind,id]=value.split(':');
 const location=inspectionLocation.value as FieldCarryLocation|'';
 return {kind:kind as EquipmentInspectionTarget['kind'],id,
  location:location||undefined,index:Number(inspectionIndex.value)};
}
function updateEquipmentInspection(kit:EquipmentLoadout):void{
 if(!rig)return;
 const target=inspectionTarget();
 const active=!!target&&!comparing&&!kitComparing&&!variantComparing&&
  !npcActive();
 const mesh=active&&target?inspectEquipmentMesh(rig,kit,target):null;
 const result=measureEquipmentMesh(mesh);
 if(!inspectionOutline){
  inspectionOutline=new THREE.Box3Helper(inspectionOutlineBox,0xc8efaf);
  inspectionOutline.name='lab-real-equipment-mesh-outline';
  inspectionOutline.renderOrder=900;
  scene.add(inspectionOutline);
 }
 inspectionOutline.visible=active&&result.visible;
 if(result.center&&result.size){
  inspectionOutlineBox.setFromCenterAndSize(result.center,result.size);
  inspectionOutline.updateMatrixWorld(true);
 }
 const selection=target?.id??target?.kind??'all';
 const location=target?.location?.toUpperCase()??'ANY POSITION';
 const sample=Array.from({length:Number(magazineSelector.value)},(_,i)=>({
  id:'lab-preview/'+i,weapon:labWeapon(),rounds:1
 }));
 const carry=fieldCarryReport(kit,sample,kit.fieldInventory??{version:1,stacks:[]});
 const description=!target?'ALL GEAR · SELECT AN INDIVIDUAL PIECE':
  result.visible?'ACTUAL MESH · BOUNDING BOX SHOWN':
  'NOT EXTERNALLY VISIBLE · NO SUBSTITUTE MODEL';
 const dimensions=result.size?
  '\nMODEL EXTENTS '+(['x','y','z'] as const).map(axis=>
   result.size![axis].toFixed(1)).join(' × '):'';
 const message=selection.toUpperCase()+' · '+location+
  '\n'+description+dimensions+
  '\nANIMATION '+track.toUpperCase()+
  (carry.valid?' · FIT VALID':' · CARRY CONFLICT: '+carry.conflicts.join('; '))+
  '\nUse orbit and timeline to check floating, clipping and attachment movement.';
 if(inspectionStatus.textContent!==message)inspectionStatus.textContent=message;
 canvas.dataset.inspectionItem=selection;
 canvas.dataset.inspectionLocation=location;
 canvas.dataset.inspectionVisible=String(active&&result.visible);
}
function frameInspection():void{
 if(!rig)return;
 const target=inspectionTarget();
 if(!target){fit();return;}
 const mesh=inspectEquipmentMesh(rig,labKit,target);
 const measured=measureEquipmentMesh(mesh);
 if(!measured.center){fit();return;}
 const previousLook=camera.position.clone().sub(control.target).normalize();
 if(previousLook.lengthSq()<.01)previousLook.set(1,.3,-1).normalize();
 control.target.copy(measured.center);
 camera.position.copy(measured.center).addScaledVector(previousLook,52);
 cameraFitZoom('upper');control.update();
 cameraFollow={x:rig.root.position.x,z:rig.root.position.z};
}
for(const controlId of ['inspectionItem','inspectionLocation','inspectionIndex']){
 choose<HTMLSelectElement>(controlId).addEventListener('change',()=>{
  frameInspection();draw();
 });
}
inspectionPose.addEventListener('change',()=>{
 chooseTrack(inspectionPose.value as LabTrack);draw();
});
document.querySelectorAll<HTMLButtonElement>('[data-inspection-view]').forEach(button=>
 button.addEventListener('click',()=>{
  const view=button.dataset.inspectionView??'iso';
  fit(view==='left'?'side':view);
  if(view==='left')camera.position.x=
   2*control.target.x-camera.position.x;
  frameInspection();draw();
 }));
choose<HTMLButtonElement>('inspectionClear').addEventListener('click',()=>{
 inspectionItem.value='none';inspectionLocation.value='';
 inspectionIndex.value='0';if(inspectionOutline)inspectionOutline.visible=false;
 fit();draw();
});
choose<HTMLButtonElement>('inspectionSampleKit').addEventListener('click',()=>{
 checkpointAppearance();
 let sample=kitPreset('heavy');
 sample=setEquipmentChoice(sample,'utility','utility-wedge');
 sample.fieldInventory={version:1,stacks:[
  {itemId:'flashbang',quantity:1,location:'rig'},
  {itemId:'wedge',quantity:2,location:'belt'},
  {itemId:'zip-tie',quantity:1,location:'backpack'}
 ]};
 labKit=sample;
 weapon.value='carbine';magazineSelector.value='4';
 updateMagazineState();syncKit();
 inspectionItem.value='field:flashbang';
 inspectionLocation.value='rig';inspectionIndex.value='0';
 chooseTrack('idle');draw();frameInspection();draw();
});

function chooseTrack(next:LabTrack){
 if(isLabPistolTrack(next)&&!poseSidearm(poseWeaponPreset)){
  // Selecting a pistol-specific track from any other weapon makes it
  // visible instead of silently running a long-gun approximation.
  poseArsenalRecipe=null;poseArsenalSavedId=null;
  poseWeaponPreset='glock-g19-gen3';weapon.value='none';
  updateMagazineState();syncPosePickers();refreshSavedPoseWeapons();
 }
  // Snapshot the actual current presentation, not merely the last named
  // pose. Rapid tap-to-tap retargeting remains continuous mid-transition.
  const target=LAB_HANDLING[next];
  if(target&&rig&&rig.lastPose&&!comparing&&next!==track){
    const previous=LAB_HANDLING[track]??labSwitch?.to??'ready';
    const delta=(target==='ads'||previous==='ads')?.32:
      (target==='short'||previous==='short')?.30:.24;
    // Only stationary weapon stances use the authored-to-authored path.
    // The source is the exact currently displayed partial pose, not a
    // nominal previous handling mode or an outdated default.
    // Retarget from the EXACT on-screen weapon even when the previous
    // category had an active scripted blend or was interrupted.
    const presented=rig.root.userData.presentedWeaponFit as
      WeaponFit|undefined;
    labSwitch={from:previous,to:target,since:performance.now()/1000,
      duration:delta,fromWeapon:{
        origin:rig.weapon.position.clone(),
        rotation:rig.weapon.rotation.clone()},
      fromProfile:{...(rig.handlingProfile??HANDLING_PROFILES[previous])},
      authoredFrom:presented?{
        ...presented,origin:presented.origin.clone(),
        rotation:presented.rotation.clone(),stock:presented.stock.clone(),
        primary:presented.primary.clone(),support:presented.support.clone()
      }:undefined,
      authoredChest:presented?{
        position:rig.chest.position.clone(),rotation:rig.chest.rotation.clone()
      }:undefined,
      authoredHip:presented?{
        position:rig.hip.position.clone(),rotation:rig.hip.rotation.clone()
      }:undefined,
      authoredArms:presented?rig.arms.map(arm=>{
        // Each segment is centered between its endpoints. Recover the
        // *rendered* shoulder/elbow/wrist, not last frame's named preset.
        const wrist=arm.hand.position.clone();
        const elbow=arm.lower.position.clone().multiplyScalar(2).sub(wrist);
        const shoulder=arm.upper.position.clone().multiplyScalar(2).sub(elbow);
        return {shoulder,elbow,wrist,bend:arm.bend.clone()};
      }):undefined};
  }else labSwitch=null;
  if(comparing){
    comparing=false;
    poseCompareButton.setAttribute('aria-pressed','false');
    document.body.classList.remove('compare-open');
    labelLayer.hidden=true;
    renderer.shadowMap.enabled=true;
    fit();
  }
  track=next;cache=newTrackCache(next);clock=0;playing=true;
  poseAnimationSelect.value=next;
  if(gaitComparing){historicalGait=null;hybridGait=null;ensureGaitCompare();}
  for(const b of document.querySelectorAll<HTMLButtonElement>('[data-pose]'))
    b.setAttribute('aria-pressed',String(b.dataset.pose===next));
  playPause.textContent='PAUSE';
}
document.querySelectorAll<HTMLButtonElement>('[data-pose]').forEach(button=>
  button.addEventListener('click',()=>chooseTrack(button.dataset.pose as LabTrack)));
poseAnimationSelect.addEventListener('change',()=>{
 chooseTrack(poseAnimationSelect.value as LabTrack);draw();
});
for(const [id,direction] of [['poseFrameBack',-1],['poseFrameNext',1]] as const)
 choose<HTMLButtonElement>(id).addEventListener('click',()=>{
  playing=false;playPause.textContent='PLAY';
  clock=Math.max(0,Math.min(TRACK_DURATION,clock+direction/60));
  draw();
 });
document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(button=>
  button.addEventListener('click',()=>fit(button.dataset.view)));
choose<HTMLButtonElement>('resetCamera').addEventListener('click',()=>fit());
function frameWardrobeSelection(){
 if(kitComparing)endKitComparison();
 if(comparing){
  comparing=false;clearComparison();labelLayer.hidden=true;
  document.body.classList.remove('compare-open');
  poseCompareButton.setAttribute('aria-pressed','false');
 }
 const focus=isolation.value;
 const focusZone=({head:'head',armor:'chest',carry:'waist',
  pack:'backpack',clothes:'chest',hands:'hand-left',
  knees:'knee-left',feet:'foot-left'} as Partial<Record<string,
  OperatorAttachmentZone>>)[focus];
 const target=rig&&focusZone?
  operatorAttachmentPoint(rig,focusZone):new THREE.Vector3(
    rig?.root.position.x??0,25,rig?.root.position.z??0);
 const {x,z}=target;
 // Match the same canonical model-space 3/4 view as the standard camera.
 // The view follows the actor's facing, rather than hard-coded world +X.
 const threeQuarter=new THREE.Vector3(57,35,-54).applyAxisAngle(
   new THREE.Vector3(0,1,0),(rig?.legacyYaw??0)-LEGACY_FRAME_YAW);
 camera.position.copy(target).add(threeQuarter);
 control.target.copy(target);
 const mode:LabCameraFraming=focus==='head'?'head':
  focus==='armor'||focus==='carry'||focus==='pack'||focus==='clothes'?
    'upper':focus==='hands'?'hands':focus==='knees'?'knees':
    focus==='feet'?'feet':'full';
 cameraFitZoom(mode);control.update();
 cameraFollow={x,z};
}
focusSelectedButton.addEventListener('click',frameWardrobeSelection);
isolation.addEventListener('change',frameWardrobeSelection);
gaitCompareButton.addEventListener('click',()=>{
  if(variantComparing)endVariantComparison();
  if(kitComparing)endKitComparison();
  gaitComparing=!gaitComparing;
  if(gaitComparing){
    comparing=false;labelLayer.hidden=true;
    poseCompareButton.setAttribute('aria-pressed','false');
    document.body.classList.remove('compare-open');
    ensureGaitCompare();
  }else clearGaitCompare();
  gaitCompareButton.setAttribute('aria-pressed',String(gaitComparing));
  gaitCompareStatus.hidden=!gaitComparing;
  fit();
});
poseCompareButton.addEventListener('click',()=>{
  if(variantComparing)endVariantComparison();
  if(kitComparing)endKitComparison();
  comparing=!comparing;
  if(comparing&&gaitComparing){
    gaitComparing=false;clearGaitCompare();
    gaitCompareButton.setAttribute('aria-pressed','false');
    gaitCompareStatus.hidden=true;
  }
  if(comparing){comparisonKey='';ensureComparison();}
  labelLayer.hidden=!comparing;
  poseCompareButton.setAttribute('aria-pressed',String(comparing));
  document.body.classList.toggle('compare-open',comparing);
  renderer.shadowMap.enabled=!comparing;
  fit();
});
choose<HTMLButtonElement>('savePoseView').addEventListener('click',()=>{
  // Keep an exact visual reference across versions without retaining images
  // or GPU render targets in memory; works for the current matched view.
  const button=choose<HTMLButtonElement>('savePoseView');
  try{
    // Render synchronously during the user gesture: mobile WebGL backbuffers
    // may be discarded after normal presentation.
    renderer.render(scene,camera);
    const image=canvas.toDataURL('image/png');
    if(!image.startsWith('data:image/png'))
      throw Error('PNG capture unavailable');
    const link=document.createElement('a');
    link.download='fieldwork-poses-reference.png';
    link.href=image;
    link.click();
    button.textContent='SAVED PNG';
  }catch(error){
    button.textContent='SAVE FAILED';
    button.title=error instanceof Error?error.message:String(error);
  }
});
silhouetteButton.addEventListener('click',()=>{
  silhouettes=!silhouettes;
  silhouetteButton.setAttribute('aria-pressed',String(silhouettes));
});
choose<HTMLButtonElement>('diagnostics').addEventListener('click',()=>{
  diagnostic.value=diagnostic.value==='off'?'anchors':'off';
  choose<HTMLButtonElement>('diagnostics').setAttribute(
    'aria-pressed',String(diagnostic.value!=='off'));
});
diagnostic.addEventListener('change',()=>choose<HTMLButtonElement>(
  'diagnostics').setAttribute('aria-pressed',
  String(diagnostic.value!=='off')));
choose<HTMLButtonElement>('slowMotion').addEventListener('click',e=>{
  rate=rate===.25?1:.25;
  (e.currentTarget as HTMLButtonElement).setAttribute(
    'aria-pressed',String(rate<1));
});
playPause.addEventListener('click',()=>{
  playing=!playing;playPause.textContent=playing?'PAUSE':'PLAY';
});
loopButton.addEventListener('click',()=>{
  loop=!loop;loopButton.setAttribute('aria-pressed',String(loop));
});
choose<HTMLButtonElement>('restartTrack').addEventListener('click',()=>{
  clock=0;playing=true;playPause.textContent='PAUSE';
});
choose<HTMLButtonElement>('stepFrame').addEventListener('click',()=>{
  playing=false;playPause.textContent='PLAY';
  clock=Math.min(TRACK_DURATION,clock+1/60);
});
timeline.addEventListener('input',()=>{
  playing=false;playPause.textContent='PLAY';
  clock=Number(timeline.value)/1000;
  // Render on the input event: seeking must not display an older frame while
  // a busy mobile GPU waits for the next requestAnimationFrame callback.
  draw();
});
function resize(){
  const w=window.innerWidth,h=window.innerHeight;
  renderer.setSize(w,h,false);
  const aspect=w/h;
  camera.left=-cameraHalfHeight*aspect;
  camera.right=cameraHalfHeight*aspect;
  refreshVisibleWindow();
}
window.addEventListener('resize',resize);
if(typeof ResizeObserver!=='undefined'){
 const uiObserver=new ResizeObserver(()=>refreshVisibleWindow());
 for(const selector of ['main','header','#modelAxisLegend']){
  const element=document.querySelector(selector);
  if(element)uiObserver.observe(element);
 }
}
// Orbit/zoom by touch stays user-controlled: a pinch only updates projection
// centering; it never invokes fit() or rewrites the camera's orbit position.
control.addEventListener('change',updateSafeProjection);
const world=new THREE.Vector3(),world2=new THREE.Vector3();
function showDiagnostics(){
  if(!rig)return;
  const layer=diagnostic.value;
  debug.visible=layer!=='off';
  if(!debug.visible){diagnosticText.textContent='';return;}
  const sampled=cache.sample(clock),f=sampled.state.feet;
  const feet=sampled.feet;
  for(const marker of markers)marker.visible=false;
  for(const box of supportBoxes)box.visible=false;
  guide.visible=false;lanes.visible=false;
  if(layer==='garment-fit'){
    // Opt-in reference markers only: do not transform any body part or
    // interfere with headgear, weapon contact or locomotion previews.
    const sewingMarks:readonly GarmentFitAnchorId[]=[
      'collar','shoulder-left','shoulder-right','front-hem',
      'back-hem','waist','knee-left','knee-right'
    ];
    sewingMarks.forEach((id,i)=>{
      markers[i].visible=true;
      garmentFitWorldPoint(rig!.garmentFitAnchors,id,markers[i].position);
    });
    diagnosticText.textContent=garmentFitDiagnosticLines(
      sampleGarmentFit(rig.garmentFitAnchors)).join('\n');
    return;
  }
  const put=(i:number,x:number,y:number,z:number)=>{
    markers[i].visible=true;markers[i].position.set(x,y,z);
  };
  if(layer==='anchors'||layer==='targets'||layer==='support'||
    layer==='lanes'||layer==='balance'||
    layer==='polygon'){
    for(let i=0;i<2;i++){
      const point=layer==='targets'?f[i].swingTo:f[i].plantedAt;
      put(i,point.x,2,point.y);
    }
  }
  if(layer==='lanes'){
    lanes.visible=true;
    const yaw=-sampled.state.pelvisYaw;
    const lateral=lateralAxis(yaw),forward={x:Math.cos(yaw),y:Math.sin(yaw)};
    const coords=lanesGeometry.getAttribute('position') as
      THREE.BufferAttribute;
    const origin=sampled.motion;
    for(let i=0;i<4;i++){
      const distance=[-11,-2.2,2.2,11][i];
      const x=origin.x+lateral.x*distance;
      const z=origin.z+lateral.y*distance;
      coords.setXYZ(i*2,x-forward.x*18,1.2,z-forward.y*18);
      coords.setXYZ(i*2+1,x+forward.x*18,1.2,z+forward.y*18);
    }
    coords.needsUpdate=true;
  }
  if(layer==='balance'){
    rig.root.updateMatrixWorld(true);
    const p=rig.hip.getWorldPosition(new THREE.Vector3());
    put(2,p.x,p.y,p.z);
  }
  if(layer==='support'){
    supportBoxes.forEach((box,i)=>{
      box.visible=true;
      box.position.set(f[i].plantedAt.x,1,f[i].plantedAt.y);
      box.rotation.y=rig!.legacyYaw;
    });
  }
  if(layer==='polygon'){
    const coords=guideGeometry.getAttribute('position') as
      THREE.BufferAttribute;
    const left=f[0].plantedAt,right=f[1].plantedAt;
    coords.setXYZ(0,left.x,2,left.y);
    coords.setXYZ(1,right.x,2,right.y);
    coords.setXYZ(2,rig.root.position.x,2,rig.root.position.z);
    coords.needsUpdate=true;guide.visible=true;
  }
  if(layer==='planes'||layer==='limits'){
    rig.root.updateMatrixWorld(true);
    for(let i=0;i<2;i++){
      rig.feet[i].upper.getWorldPosition(world);
      rig.feet[i].lower.getWorldPosition(world2);
      put(i,world2.x,world2.y,world2.z);
      rig.arms[i].lower.getWorldPosition(world);
      put(i+2,world.x,world.y,world.z);
    }
  }
  if(layer==='retention-route'){
    rig.root.updateMatrixWorld(true);
    const mesh=rig.slingStraps[0];
    if(!mesh?.visible){diagnosticText.textContent='NO VISIBLE WEBBING';return;}
    const position=mesh.geometry.getAttribute('position');
    const knots=Math.floor(mesh.geometry.drawRange.count/6)+1;
    let length=0;
    for(let i=0;i<knots;i++){
      world.fromBufferAttribute(position,i*2);
      world2.fromBufferAttribute(position,i*2+1);
      world.add(world2).multiplyScalar(.5);
      mesh.localToWorld(world);
      if(i>0){
        world2.fromBufferAttribute(position,(i-1)*2);
        const index=(i-1)*2+1;
        world2.set((world2.x+position.getX(index))*.5,
          (world2.y+position.getY(index))*.5,(world2.z+position.getZ(index))*.5);
        mesh.localToWorld(world2);
        length+=world.distanceTo(world2);
      }
      if(i<markers.length)put(i,world.x,world.y,world.z);
    }
    diagnosticText.textContent='WEBBING KNOTS '+knots+' · LENGTH '+length.toFixed(1)+
      '\\nELBOW SPREAD '+rig.elbowSpread.map(x=>x.toFixed(1)).join(' / ')+
      ' · REACH '+rig.arms.map(a=>a.outOfReach?'LIMIT':'OK').join(' / ');
    return;
  }
  if(layer==='retention'){
    rig.root.updateMatrixWorld(true);
    const sockets=rig.weaponBody.userData.retentionSockets;
    if(!sockets||!rig.weapon.visible){
      diagnosticText.textContent='NO VISIBLE PRIMARY SOCKETS';return;
    }
    const points=[sockets.rear,sockets.front,sockets.single];
    points.forEach((point,i)=>{
      if(!point)return;
      world.set(point.x,point.y,point.z+.15);
      rig!.weapon.localToWorld(world);
      put(i,world.x,world.y,world.z);
    });
    diagnosticText.textContent='REAR / FRONT / SINGLE · '+sockets.supported.join(' / ').toUpperCase()+
      '\nWEBBING SEGMENTS '+(rig.slingStraps[0]?.visible?rig.slingStraps[0].geometry.drawRange.count/6:0);
    return;
  }
  if(layer==='weapon'){
    rig.root.updateMatrixWorld(true);
    const g=weaponGrips(labWeapon());
    const coords=[
      [g.stockX,0,0],[g.primaryX,g.primaryY,1.8],
      [g.supportX,g.supportY,-1.6]
    ];
    for(let i=0;i<coords.length;i++){
      const p=rig.weapon.localToWorld(
        new THREE.Vector3(coords[i][0],coords[i][1],coords[i][2]));
      put(i,p.x,p.y,p.z);
    }
    const mode=LAB_HANDLING[track]??labSwitch?.to??'ready';
    const pocket=stockPocket(mode);
    const shoulder=rig.chest.localToWorld(
      new THREE.Vector3(pocket.x,pocket.y,pocket.z));
    put(3,shoulder.x,shoulder.y,shoulder.z);
    const butt=markers[0].position,coords3=
      guideGeometry.getAttribute('position') as THREE.BufferAttribute;
    coords3.setXYZ(0,butt.x,butt.y,butt.z);
    coords3.setXYZ(1,shoulder.x,shoulder.y,shoulder.z);
    coords3.setXYZ(2,shoulder.x,shoulder.y,shoulder.z);
    coords3.needsUpdate=true;guide.visible=true;
    for(let i=0;i<2;i++){
      const sign=i===0?-1:1,hint=elbowCorridor(
        mode,sign as -1|1,rig.handlingProfile??undefined);
      const point=rig.chest.localToWorld(
        new THREE.Vector3(hint.x,hint.y,hint.z));
      put(i+4,point.x,point.y,point.z);
    }
  }
  const trouble=rig.feet.filter(x=>x.outOfReach).length+
    rig.arms.filter(x=>x.outOfReach).length;
  const flex=(a:THREE.Mesh,b:THREE.Mesh)=>{
    const u=new THREE.Vector3(0,1,0).applyQuaternion(
      a.getWorldQuaternion(new THREE.Quaternion()));
    const v=new THREE.Vector3(0,1,0).applyQuaternion(
      b.getWorldQuaternion(new THREE.Quaternion()));
    return Math.acos(Math.min(1,Math.max(-1,u.dot(v))))*180/Math.PI;
  };
  const angles=[...rig.feet.map(x=>flex(x.upper,x.lower)),
    ...rig.arms.map(x=>flex(x.upper,x.lower))];
  const lowerFrame=Math.floor(clock*60+1e-8);
  const alpha=clock*60-lowerFrame;
  const balance=bodyFromContacts({feet,velocity:sampled.motion.speed,
    heading:sampled.motion.heading,travelYaw:sampled.motion.travelYaw,
    turning:sampled.motion.turning,injury:sampled.motion.injury,
    posture:sampled.motion.posture,
    motionImpulse:sampleLabMovementImpulse(track,clock)});
  const separated=sideOffset(feet[0].position,feet[1].position,
    -sampled.state.pelvisYaw);
  const crossing=!uncrossed(feet[0].position,feet[1].position,
    -sampled.state.pelvisYaw,3.5);
  rig.root.updateMatrixWorld(true);
  const barrelAxis=new THREE.Vector3(1,0,0).applyQuaternion(
    rig.weapon.getWorldQuaternion(new THREE.Quaternion()));
  const barrelYaw=Math.atan2(barrelAxis.z,barrelAxis.x);
  const aimTruth=weaponTruth(barrelYaw,sampled.motion.heading);
  const measuredRig=rig;
  const feetTruth=footTruth(...([0,1].map(i=>({
    requested:feet[i].position,
    rendered:{x:measuredRig.feet[i].shoe.getWorldPosition(
      new THREE.Vector3()).x,
      y:measuredRig.feet[i].shoe.getWorldPosition(new THREE.Vector3()).z},
    phase:feet[i].phase,contact:feet[i].contact,
    reachError:measuredRig.legGap[i]
  })) as [Parameters<typeof footTruth>[0],Parameters<typeof footTruth>[1]]));
  const reachTruth=feet.map((foot,i)=>{
    const hip=measuredRig.hip.localToWorld(new THREE.Vector3(
      0,0,i===0?-LEG_HIP_SIDE:LEG_HIP_SIDE));
    const ankle=new THREE.Vector3(foot.position.x,
      1.45+foot.height,foot.position.y);
    return legReachTruth({hip,ankle,upper:LEG_UPPER_LENGTH,lower:LEG_LOWER_LENGTH});
  });
  diagnosticText.textContent=[
    'TIME '+clock.toFixed(3)+' / '+TRACK_DURATION.toFixed(2),
    'BARREL '+barrelYaw.toFixed(3)+' / BODY '+sampled.motion.heading.toFixed(3)+
      ' · OFFSET '+aimTruth.aimErrorDeg.toFixed(1)+'°',
    'FOOT TRUTH '+feetTruth.map(f=>f.offset.toFixed(2)).join('/')+
      ' · REACH '+feetTruth.map(f=>f.reach.toFixed(2)).join('/'),
    'GAIT '+sampled.state.mode.toUpperCase()+
      ' · NEXT '+sampled.state.shuffleNext.toUpperCase()+
      ' '+(sampled.state.shuffleLead===0?'LEFT':'RIGHT'),
    'LEFT '+feet[0].phase.toUpperCase()+'  RIGHT '+
      feet[1].phase.toUpperCase(),
    'SPEED '+sampled.motion.speed.toFixed(1)+
      ' · REACH FLAGS '+trouble,
    'CONTACTS '+feet.filter(x=>x.contact).length+
      ' · SEPARATION '+separated.toFixed(1)+
      (crossing?' · CROSSING!':''),
    'PHYSICAL REACH '+reachTruth.map(v=>v.requested.toFixed(1)+'/'+v.maximum.toFixed(1)).join(' / ')+
      ' · EXCESS '+reachTruth.map(v=>v.reachError.toFixed(2)).join(' / '),
    'ANKLE GAP '+rig.legGap.map(v=>v.toFixed(2)).join(' / ')+
      ' · GRIP ERROR '+rig.gripError.toFixed(3)+
       ' · BUTTPLATE GAP '+rig.stockError.toFixed(2)+
       ' · ELBOW SPREAD '+rig.elbowSpread.map(v=>v.toFixed(1)).join('/')+
      ' · SUPPORT '+balance.support.toFixed(2),
    'PELVIS '+sampled.state.pelvisYaw.toFixed(2)+
      ' · LIFT '+balance.pelvisY.toFixed(2),
    'LEFT '+(feet[0].progress??0).toFixed(2)+
      ' PITCH '+(feet[0].pitch??0).toFixed(2)+
      ' · RIGHT '+(feet[1].progress??0).toFixed(2)+
      ' PITCH '+(feet[1].pitch??0).toFixed(2),
    layer==='limits'||layer==='planes'?
      'KNEES '+angles.slice(0,2).map(x=>x.toFixed(0)+'°').join(' / ')+
      ' · ELBOWS '+angles.slice(2).map(x=>x.toFixed(0)+'°').join(' / '):'',
    layer==='replay'?'60Hz FRAME '+lowerFrame+' → '+(lowerFrame+1)+
      ' · α '+alpha.toFixed(3)+' · SEEK-SAFE':'',
    labSwitch?'BLEND '+labSwitch.from+' → '+labSwitch.to+
      ' α '+smoothHandling((performance.now()/1000-labSwitch.since)/
        labSwitch.duration).toFixed(2):'',
    layer==='weapon'?'BUTTPLATE / GRIPS / POCKET / ELBOW HINTS':''
  ].filter(Boolean).join('\n');
}
const attachmentPreviewSelect=choose<HTMLSelectElement>('attachmentPreview');
const attachmentVariantSelect=choose<HTMLSelectElement>('attachmentPreviewVariant');
const attachmentContentsSelect=choose<HTMLSelectElement>('attachmentPreviewContents');
const attachmentPreviewStatus=choose<HTMLOutputElement>('attachmentPreviewStatus');
const carryAudit=choose<HTMLDetailsElement>('unifiedCarryAudit');
const carryAuditOutput=choose<HTMLOutputElement>('unifiedCarryAuditOutput');
const carryAuditVisual=choose<HTMLInputElement>('unifiedCarryVisual');
const carryAuditShells=choose<HTMLSelectElement>('unifiedCarryShells');
const carryAuditClearance=choose<HTMLInputElement>('unifiedCarryClearance');
const carryAuditClearanceOutput=choose<HTMLOutputElement>('unifiedCarryClearanceOutput');
let carryAuditKey='',carryAuditState:UnifiedDeployedCarry|undefined;
populateAttachmentPreviewOptions(attachmentPreviewSelect);
attachmentPreviewSelect.addEventListener('change',()=>{
 const id=attachmentPreviewSelect.value;
 attachmentVariantSelect.replaceChildren();
 for(const v of validAttachmentId(id)?ATTACHMENTS[id].variants:['standard'])
  attachmentVariantSelect.add(new Option(v.toUpperCase(),v));
 const fixture=attachmentFixture(id);
 if(fixture){
  // Only the Lab kit is changed. Remove competing carriers from this
  // isolated audition; the user can restore the prior kit with Undo.
  checkpointAppearance();
  labKit=setEquipmentChoice(labKit,'belt',BELT_PROFILES[fixture.style].equipment);
  wardrobeOptions={...wardrobeOptions,styles:{...wardrobeOptions.styles,beltStyle:fixture.style}};
  for(const [slot,item] of [['rig','rig-none'],['armor','armor-none'],['backpack','backpack-none'],
   ['medical','medical-none'],['utility','utility-none'],['tactical','tactical-none']] as const)
   labKit=setEquipmentChoice(labKit,slot,item);
  syncKit();
 }
});
function draw(){
  if(!rig)return;
  if(npcActive()){
   if(!npcPreview)npcPreview=new NpcLabPreview(scene,authoredNpcPreview);
   // The normal operator track and all compare rigs must not appear behind
   // a civilian. Hide rather than rebuild; leaving restores the original.
   rig.root.visible=false;
   for(const body of comparisonRigs)body.root.visible=false;
   for(const body of kitBodies)body.root.visible=false;
   for(const body of variantBodies)body.root.visible=false;
   if(gaitCompareRig)gaitCompareRig.root.visible=false;
   if(authoredReferenceRig)authoredReferenceRig.root.visible=false;
   if(authoredReferenceLeader)authoredReferenceLeader.root.visible=false;
   authoredCompareStatus.textContent='';
   doorProp.visible=false;
   if(shoulderLeaderRig)shoulderLeaderRig.root.visible=false;
   debug.visible=false;labelLayer.hidden=true;
   const chosen=NPC_LAB_POSES.find(p=>p.id===npcSelect.value)!;
   const result=npcPreview.render(chosen.id,clock);
   if(npcCompare.checked){
    npcReference??=new NpcLabPreview(scene,false);
    const reference=npcReference.render(chosen.id,clock);
    camera.updateMatrixWorld();
    authoredReferenceOffset.setFromMatrixColumn(camera.matrixWorld,0);authoredReferenceOffset.y=0;authoredReferenceOffset.normalize().multiplyScalar(17);
    npcReference.offsetDisplay(authoredReferenceOffset);
    npcPreview.offsetDisplay(authoredReferenceOffset.negate());
    npcCompareStatus.textContent='LEFT: CURRENT · RIGHT: PROCEDURAL · '+clock.toFixed(2)+'s · head yaw '+result.headYaw.toFixed(3)+' / '+reference.headYaw.toFixed(3);
   }else npcCompareStatus.textContent='';
   canvas.dataset.ha14NpcCompare=String(npcCompare.checked);
   npcStatus.textContent=result.label+' · '+chosen.description+
    '\nACTUAL POSE '+result.pose.toUpperCase()+
    ' · '+result.model.toUpperCase()+' RIG'+
    '\nLab evidence/interaction timing only; no AI orders or weapon changes';
   timeline.value=String(Math.round(clock*1000));
   timeOutput.textContent=clock.toFixed(2)+'s';
   diagnosticText.textContent='';
   canvas.dataset.track=chosen.id;
   canvas.dataset.npcTrack=chosen.id;
   canvas.dataset.authoredNpc=authoredNpcPreview?'ha11':'baseline';
   canvas.dataset.npcPose=result.pose;
   canvas.dataset.npcModel=result.model;
   canvas.dataset.npcHeadYaw=result.headYaw.toFixed(4);
   canvas.dataset.npcHeadPitch=result.headPitch.toFixed(4);
   control.update();updateSafeProjection();
   renderer.render(scene,camera);
   const statistics=renderer.info.render;
   canvas.dataset.drawCalls=String(statistics.calls);
   canvas.dataset.triangles=String(statistics.triangles);
   choose<HTMLOutputElement>('visualStats').textContent=
    'DRAWS '+statistics.calls+' · TRIS '+statistics.triangles+' · NPC RIG';
   canvas.dataset.time=clock.toFixed(3);
   if(canvas.dataset.ready!=='true'){
    canvas.dataset.ready='true';
    choose<HTMLElement>('labStatus').hidden=true;
   }
   return;
  }
  if(npcPreview){npcPreview.dispose();npcPreview=null;}
  if(npcReference){npcReference.dispose();npcReference=null;}
  canvas.dataset.ha14NpcCompare='false';
  canvas.dataset.npcTrack='';
  const {motion,feet,state}=cache.sample(clock);
  const previewHandling=LAB_HANDLING;
  const scripted:HandlingTransition|undefined=
    track==='ready-to-ads'?timedHandling('ready','ads',clock,.55,1.15):
    track==='ads-to-low'?timedHandling('ads','low',clock,.55,1.15):
    undefined;
  // Carry one *linear* phase. The presentation solver applies smoothing
  // exactly once to weapon, profile and body; double easing caused drift.
  const pistolSelected=!!poseSidearm(poseWeaponPreset);
  // Only the shoulder-fired primary owns these legacy handling blends.
  // A pistol has its own hand/aim targets; blending a hidden rifle pose
  // underneath can flatten or interrupt the actual sidearm animation.
  if(pistolSelected)labSwitch=null;
  const alpha=labSwitch?Math.max(0,Math.min(1,
    (performance.now()/1000-labSwitch.since)/labSwitch.duration)):1;
  const direct:HandlingTransition|undefined=labSwitch?
    {from:labSwitch.from,to:labSwitch.to,alpha,
      fromProfile:labSwitch.fromProfile,
      fromWeapon:labSwitch.fromWeapon,
      authoredFrom:labSwitch.authoredFrom,
      authoredChest:labSwitch.authoredChest,
      authoredHip:labSwitch.authoredHip,
      authoredArms:labSwitch.authoredArms}:undefined;
  const transition=pistolSelected?undefined:direct??scripted;
  if(labSwitch&&alpha>=1)labSwitch=null;
  const selectedHandling=transition?.to??previewHandling[track];
  const contactTrack=isLabContactTrack(track);
  const preOpenTrack=track.startsWith('pre-open');
  const shoulderTrack=track.startsWith('stack-shoulder');
  const scriptedContact=contactTrack?labContactPose(track,clock):null;
  doorProp.visible=track==='door'||track==='kick'||preOpenTrack;
  doorProp.position.x=preOpenTrack?-10:0;
  if(shoulderLeaderRig)shoulderLeaderRig.root.visible=false;
  rig.root.position.set(motion.x,0,motion.z);
  const contactInfo=document.getElementById('poseContactStatus');
  if(contactInfo){
   contactInfo.textContent=contactTrack?
    labContactDescription(track,clock)+
     ' · Scrub timeline to inspect reach, hold and release':'';
   contactInfo.hidden=!contactTrack;
  }
  // The selected family model remains the same across every track.
  // Shotgun reload is an explicit special case; no synthetic AR magazine.
  const sidearm=poseSidearm(poseWeaponPreset);
  const pistolFrame=sidearm?sampleLabPistolFrame(track,clock):null;
  const pistolContacts=sidearm?labPistolContacts(sidearm):undefined;
  const selectedPosePreset=track==='reload-shotgun'?undefined:
   posePreset(poseWeaponPreset);
  const currentWeapon=(sidearm?'carbine':track==='reload-shotgun'?'shotgun':
   selectedPosePreset?.weapon??(weapon.value==='none'?'carbine':weapon.value)) as WeaponId;
  const poseWeaponConfig=selectedPosePreset&&
   selectedPosePreset.weapon===currentWeapon?
   selectWeaponFamilyPreset(initialWeaponConfiguration(
    currentWeapon),selectedPosePreset.id):undefined;
  // The special shell-loading track intentionally excludes modular overrides.
  const savedWeaponConfig=track!=='reload-shotgun'&&poseArsenalRecipe&&
   poseArsenalRecipe.weapon===currentWeapon?
   arsenalRecipeToLegacy(poseArsenalRecipe):undefined;
  const sourceWeaponConfig=savedWeaponConfig??poseWeaponConfig;
  const exactWeaponConfig=!sidearm&&weapon.value!=='none'&&retentionSling.value!=='build'?
   setWeaponAttachment(sourceWeaponConfig??initialWeaponConfiguration(currentWeapon),'sling',retentionSling.value):
   sourceWeaponConfig;
  const retentionSample=!sidearm&&weapon.value!=='none'&&!motion.down&&
   !motion.reload&&motion.doorAt<0&&motion.throwAt<0&&!contactTrack?
   labRetentionSample(retentionMode.value,exactWeaponConfig?.slots.sling,
     manualRetentionWeight,retentionCycle.checked,clock*Number(retentionRate.value)):undefined;
  if(retentionCycle.checked&&retentionSample)retentionWeight.value=String(retentionSample.weight);
  retentionWeight.disabled=retentionCycle.checked||retentionMode.value==='auto';
  const message=retentionMode.value==='auto'?'FOLLOW ANIMATION':
   retentionSample?retentionSample.mode?.toUpperCase()+' · '+Math.round(retentionSample.weight*100)+'%':
   'UNAVAILABLE · CHECK SLING / ANIMATION';
  if(retentionStatus.textContent!==message)retentionStatus.textContent=message;
  const baseKit=syncPrimaryWeapon(labKit,currentWeapon);
  const sidearmModel=sidearm?isM9AppearanceId(sidearm)?
   'glock-g19-gen3':sidearm:null;
  // Only a temporary Lab equipment snapshot: Glock drives the already
  // shipped secondary arm/holster IK. Beretta art replaces its geometry.
  const availableKit=sidearm&&baseKit.slots.belt==='belt-none'?
   setEquipmentChoice(baseKit,'belt','belt-light'):baseKit;
  const currentKit=sidearmModel?{
   ...availableKit,secondary:initialSecondaryEquipment(operator.value,sidearmModel)
  }:baseKit;
  const currentCarry=previewCarry(currentKit,currentWeapon);
  let stagedCarry:UnifiedDeployedCarry|undefined;
  if(carryAudit.open&&!comparing&&!kitComparing&&!variantComparing&&!gaitComparing){
   const mags=currentCarry.filter(p=>p.kind==='magazine').map(p=>({id:p.id,weapon:currentWeapon,rounds:1}));
   const part=exactWeaponConfig?.build?.parts.magazine;
   const shellReserve=currentWeapon==='shotgun'?Number(carryAuditShells.value):undefined;
   carryAuditShells.disabled=currentWeapon!=='shotgun';
   const key=JSON.stringify([currentKit,wardrobeOptions,mags,part,shellReserve]);
   if(key!==carryAuditKey){
    carryAuditKey=key;
    const {input,manifest}=quoteUnifiedLoadout({kit:currentKit,wardrobe:wardrobeOptions,magazines:mags,primaryPart:part,shellReserve});
    carryAuditState={input,manifest};
    const summary=unifiedPreparationSummary(input,manifest);
    carryAuditOutput.textContent=[
     (manifest.valid?'FIT':'UNPLACED EQUIPMENT')+' · '+manifest.placements.flatMap(p=>p.itemIds).length+'/'+input.items.length+' ITEMS',
     ...summary.map(s=>s.carrier.toUpperCase()+' · '+s.used+'/'+s.total+' POSITIONS · '+s.items+' ITEMS'),
     ...manifest.unplaced.map(p=>'NO FIT · '+p.id+' · '+p.reason),
     ...(manifest.searchTruncated?['BOUNDED SEARCH LIMIT REACHED']:[])
    ].join('\n');
   }
   if(carryAuditVisual.checked&&attachmentPreviewSelect.value==='off'&&!(sidearm&&isM9AppearanceId(sidearm)))stagedCarry=carryAuditState;
  }
  const pistolReload=pistolFrame?.reload&&currentKit.secondary?.weapon?{
   orderId:0,selectedId:currentKit.secondary.spareMagazines[0].id,
   elapsed:pistolFrame.reload.progress*1.45,duration:1.45,
   retain:pistolFrame.reload.retain,
   inserted:pistolFrame.reload.progress>=.72
  }:null;
  // Preserve legacy physical cargo inspection until BP13 authored mounts.
  rig.root.userData.fieldworkInspectPackCargo=inspectionTarget()?.location==='backpack';
  if(!comparing)poseOperator(rig,{
    x:motion.x,z:motion.z,
    heading:motion.heading,
    travelYaw:motion.travelYaw,
    seconds:clock,stride:clock*40,
    velocity:motion.speed,
    acceleration:Math.max(-230,Math.min(230,
      (motion.speed-sampleLabTrack(track,
        Math.max(0,clock-1/60)).speed)*60)),
    motionImpulse:sampleLabMovementImpulse(track,clock),
    momentumChoreography:authoredTransitionPreview?sampleLabMomentumChoreography(track,clock):undefined,
    posture:track==='stack-shoulder-crouch'?'crouch':motion.posture,
    gait:track==='run'?'run':track==='pie'?'pie':
      track==='squeeze'?'squeeze':'walk',
    injury:Math.max(motion.injury,Number(injury.value),
      track==='reload-wounded'?2:0),
    weapon:currentWeapon,weaponConfiguration:exactWeaponConfig,
    retentionTransition:retentionSample,
    labRetentionMotionScale:Number(retentionMotion.value),
    unarmedPreview:weapon.value==='none'&&track!=='reload-shotgun'&&!sidearm,
    reload:sidearm?0:motion.reload,reloadDuration:1.8,
    reloadMode:track==='reload-retention'?'retention':
      track==='reload-shotgun'?'shells':'emergency',
    reloadRemoved:track==='reload-interrupt'&&clock>.53,
    reloadInserted:false,
    lastDoorAt:motion.doorAt,
    lastBashAt:track==='bash'?.75:-100,
    bashRole:track==='bash'?'push':null,
    doorMethod:track==='kick'?'kick':'open',
    doorPoint:track==='door'?{x:25.5,y:8}:undefined,
    physicalContact:scriptedContact,
    handlingIntent:preOpenTrack?'door':shoulderTrack?'stack':'hold',
    lastThrowAt:motion.throwAt,
    down:motion.down||Number(injury.value)===3,
    ...sampleLabPostureAction(track,clock),
    aiming:retentionSample?false:pistolFrame?
     pistolFrame.aim>.2:motion.aim>.2,
    firing:!!pistolFrame&&pistolFrame.recoil>.01,turning:motion.turning,
    aimBlend:pistolFrame?.aim??motion.aim,
    recoil:pistolFrame?.recoil??0,
    secondarySwitch:pistolFrame?{
     active:pistolFrame.fraction>=1?'secondary':'primary',
     desired:track==='pistol-holster'?'primary':'secondary',
     fraction:pistolFrame.fraction
    }:undefined,
    secondaryReload:pistolReload,
    labPistolContacts:pistolContacts,
    labPistolSlideRack:pistolFrame?.slideRack,
    labPistolStance:pistolFrame?.stance,
    labPistolStanceBlend:pistolFrame?.stanceBlend,
    labPistolPitch:pistolFrame?.pitch,
    labPistolScale:sidearm&&!stagedCarry?LAB_PISTOL_PREVIEW_SCALE:undefined,
    handlingOverride:sidearm?'ready':shoulderTrack?'high':selectedHandling,
    poseV3Preview,poseV4ReloadPreview,
    poseV3StrictContact:poseStrictContact.checked,
    handlingTransition:sidearm?undefined:transition,
    replayFeet:feet,
    pelvisYaw:state.pelvisYaw,
    hybridSupport:gaitReference.value==='candidate',
    authoredEquipmentWeightPreview,authoredLocomotionPreview,authoredLocomotionLoad,authoredLowerBodyPreview,authoredTransitionPreview,
    authoredTraumaPreview,authoredInteractionPreview,authoredIdlePreview,precontact:track==='idle-relaxed'?'relaxed':track==='idle-watch'?'watch':track==='idle-observe'?'observe':undefined,
    ...(track==='idle-tense'?{blocked:true}:{}),
    authoredManipulationPreview,authoredHandlingPreview,authoredPosturePreview,authoredPostureWeight:authoredPosturePreview?sampleLabPostureWeight(track,clock):undefined,
    deterministic:true,shotHeading:motion.heading,
     equipment:currentKit,appearanceSeed:labPalette,wardrobe:wardrobeOptions,unifiedCarry:stagedCarry,
     faceStyle:choose<HTMLSelectElement>('faceTreatment').value as
       'blank'|'quiet'|'graphic',
     magazineCarryLocations:currentCarry.filter(p=>p.kind==='magazine')
      .map(p=>p.location),
     magazineCarryItems:currentCarry.filter(p=>p.kind==='magazine'),
     reloadSelectedMagazineId:currentCarry.find(p=>p.kind==='magazine')?.id,
     medicalCarryLocation:currentCarry.find(p=>p.kind==='medical')?.location,
     utilityCarryLocation:currentCarry.find(p=>p.kind==='utility')?.location,
    downPose:track==='down-back'?'back':
      track==='down-left'?'left':
      track==='down-right'?'right':
      track==='down-slump'?'slump':'forward',
    downProgress:motion.down?Math.max(0,Math.min(1,(clock-.45)/.58)):sampleLabPostureAction(track,clock).downProgress,
    hitRegion:track==='wounded-arm'?'arm':track==='wounded-leg'?'leg':track==='wounded-head'?'head':track==='wounded'?'torso':undefined,
    flashActive:track==='flash-stagger'&&clock>=.7&&clock<1.7,
    hitYaw:motion.heading+Math.PI/2,
    hitAge:track.startsWith('wounded')?clock-.7:undefined,
    hitSeverity:2},0);
  if(sidearm&&!comparing){
   // Even during a holster/draw phase the hidden primary must not suddenly
   // appear behind the pistol. Only the actual carried sidearm is visible.
   rig.weapon.visible=false;rig.droppedGun.visible=false;
  }
  presentLabBerettaPreview(rig,sidearm&&isM9AppearanceId(sidearm)?
   sidearm:null);
  if(shoulderTrack&&!comparing&&!kitComparing&&!variantComparing&&
    rig.lastPose){
    const leader=ensureLabShoulderLeader();
    leader.root.visible=true;
    leader.root.position.set(labContactLead.x,0,labContactLead.z);
    poseOperator(leader,{...rig.lastPose,
      x:labContactLead.x,z:labContactLead.z,
      heading:labContactLead.heading,travelYaw:labContactLead.heading,
      velocity:0,turning:0,physicalContact:null,doorGrip:null,
      handlingIntent:'hold',handlingOverride:'high',
      down:false,injury:0,aiming:false,firing:false,
      appearanceSeed:labPalette,unifiedCarry:undefined,deterministic:true},0);
  }
  // The shared wardrobe layer controls hair visibility even in unarmed preview.
  if(variantComparing&&rig.lastPose&&(pinnedLook||uniformComparing)){
   for(let i=0;i<variantBodies.length;i++){
    const body=variantBodies[i],reference=i===0;
    const chosen=uniformComparing?{
      kit:uniformPreviewKit,
      wardrobe:uniformPreviewWardrobes[reference?'bdu-shirt':'acu-shirt'],
      weapon:'carbine' as WeaponId,weaponVisible:false
    }:reference?pinnedLook!:{
      kit:labKit,wardrobe:wardrobeOptions,
      weapon:labWeapon(),weaponVisible:weapon.value!=='none'
    };
    const x=(i===0?-17:17);
    body.root.position.set(x,0,0);body.root.visible=true;
    poseOperator(body,{...rig.lastPose,x,z:0,velocity:0,turning:0,
      weapon:chosen.weapon,equipment:chosen.kit,
      wardrobe:chosen.wardrobe,unarmedPreview:!chosen.weaponVisible,
      magazineCarryLocations:[],down:false,injury:0,
      posture:'stand',deterministic:true},0);
    if(silhouettes)applySilhouette(body,true);
   }
  }
  if(!comparing&&!kitComparing&&!variantComparing)isolateKit(rig);
  if(gaitComparing&&rig.lastPose){
    ensureGaitCompare();
    const historical=historicalGait!.sample(clock);
    const hybrid=hybridGait!.sample(clock);
    // Shift recorded world contacts and body by the SAME offset.
    // Never modify the cached reference timelines.
    const footOffset=(targets:typeof historical.feet,dx:number)=>
      targets.map(f=>({...f,position:{x:f.position.x+dx,
        y:f.position.y}})) as typeof historical.feet;
    const pose={...rig.lastPose};
    rig.root.position.set(motion.x-19,0,motion.z);
    poseOperator(rig,{...pose,x:motion.x-19,z:motion.z,
      replayFeet:footOffset(historical.feet,-19),
      pelvisYaw:historical.state.pelvisYaw,
      authoredEquipmentWeightPreview:false,authoredLocomotionPreview:false,authoredLowerBodyPreview:false,authoredTransitionPreview:false,authoredPosturePreview:false,authoredHandlingPreview:false,authoredManipulationPreview:false,authoredIdlePreview:false,authoredInteractionPreview:false,authoredTraumaPreview:false,hybridSupport:false,deterministic:true},0);
    const other=gaitCompareRig!;
    other.root.visible=true;other.root.position.set(motion.x+19,0,motion.z);
    poseOperator(other,{...pose,x:motion.x+19,z:motion.z,
      replayFeet:footOffset(hybrid.feet,19),
      pelvisYaw:hybrid.state.pelvisYaw,
      authoredEquipmentWeightPreview:false,authoredLocomotionPreview:false,authoredLowerBodyPreview:false,authoredTransitionPreview:false,authoredPosturePreview:false,authoredHandlingPreview:false,authoredManipulationPreview:false,authoredIdlePreview:false,authoredInteractionPreview:false,authoredTraumaPreview:false,hybridSupport:true,deterministic:true},0);
    gaitCompareStatus.textContent='LEFT: PRE-180 · RIGHT: HYBRID · '+
      'SYNC '+clock.toFixed(2)+'s';
  }else if(gaitCompareRig)gaitCompareRig.root.visible=false;
  const compareAuthored=authoredCompare.checked&&!comparing&&!kitComparing&&!variantComparing&&!gaitComparing;
  if(compareAuthored&&rig.lastPose){
    if(!authoredReferenceRig){authoredReferenceRig=createOperatorRig(operator.value,operator.value==='hostile'?'red':'blue');scene.add(authoredReferenceRig.root);}
    const reference=authoredReferenceRig;
    // Identical input and time; solve at the original world contacts, then
    // translate the whole displayed reference rig for inspection only.
    poseOperator(reference,{...rig.lastPose,authoredEquipmentWeightPreview:false,authoredLocomotionPreview:false,
      authoredLowerBodyPreview:false,authoredTransitionPreview:false,authoredPosturePreview:false,authoredHandlingPreview:false,
      authoredManipulationPreview:false,authoredIdlePreview:false,authoredInteractionPreview:false,authoredTraumaPreview:false},0);
    if(sidearm){reference.weapon.visible=false;reference.droppedGun.visible=false;}
    presentLabBerettaPreview(reference,sidearm&&isM9AppearanceId(sidearm)?sidearm:null);
    camera.updateMatrixWorld();
    authoredReferenceOffset.setFromMatrixColumn(camera.matrixWorld,0);authoredReferenceOffset.y=0;authoredReferenceOffset.normalize().multiplyScalar(34);
    reference.root.position.add(authoredReferenceOffset);reference.root.visible=true;
    if(shoulderTrack&&shoulderLeaderRig?.lastPose){
      if(!authoredReferenceLeader){authoredReferenceLeader=createOperatorRig('lab-stack-leader','blue',true);scene.add(authoredReferenceLeader.root);}
      const leader=authoredReferenceLeader;
      poseOperator(leader,{...shoulderLeaderRig.lastPose,authoredEquipmentWeightPreview:false,authoredLocomotionPreview:false,
        authoredLowerBodyPreview:false,authoredTransitionPreview:false,authoredPosturePreview:false,authoredHandlingPreview:false,
        authoredManipulationPreview:false,authoredIdlePreview:false,authoredInteractionPreview:false,authoredTraumaPreview:false},0);
      leader.root.position.add(authoredReferenceOffset);leader.root.visible=true;
    }else if(authoredReferenceLeader)authoredReferenceLeader.root.visible=false;
    authoredCompareStatus.textContent='RIGHT: PROCEDURAL · LEFT: CURRENT · '+clock.toFixed(2)+'s · grip Δ '+rig.gripError.toFixed(2)+' / '+reference.gripError.toFixed(2);
  }else{
    if(authoredReferenceRig)authoredReferenceRig.root.visible=false;
    if(authoredReferenceLeader)authoredReferenceLeader.root.visible=false;
    authoredCompareStatus.textContent=authoredCompare.checked?'Exit other comparisons first':'';
  }
  rig.root.visible=!comparing&&!kitComparing&&!variantComparing;
  if(kitComparing&&rig.lastPose){
   const types=['light','standard','heavy'] as const;
   for(let i=0;i<kitBodies.length;i++){
    const body=kitBodies[i],x=(i-1)*31;
    body.root.position.set(x,0,0);
    poseOperator(body,{...rig.lastPose,x,z:0,velocity:0,turning:0,
     equipment:syncPrimaryWeapon(kitPreset(types[i]),labWeapon()),
     appearanceSeed:labPalette+i,wardrobe:wardrobeOptions,
     faceStyle:choose<HTMLSelectElement>('faceTreatment').value as
       'blank'|'quiet'|'graphic',
     magazineCarryLocations:previewCarry(kitPreset(types[i]),
       labWeapon()).filter(p=>p.kind==='magazine')
       .map(p=>p.location),
     down:false,injury:0,posture:'stand',deterministic:true},0);
    if(silhouettes)applySilhouette(body,true);
   }
  }
  // poseOperator restores all original material colors every tick.
  // Keep the silhouette applied *after* each pose, not only on toggle.
  if(!comparing&&silhouettes)applySilhouette(rig,true);
  if(comparing){
    ensureComparison();
    const signature=operator.value+'|'+weapon.value+'|'+silhouettes;
    if(comparisonKey!==signature){
      comparisonKey=signature;
      canvas.dataset.comparePoseUpdates=String(++comparisonPoseUpdates);
      comparisonRigs.forEach((body,i)=>{
      const info=COMPARE_POSES[i],column=i%2,row=Math.floor(i/2);
      const x=(column-.5)*77,z=(row-1)*70;
      body.root.visible=true;body.root.position.set(x,0,z);
      poseOperator(body,{x,z,heading:0,travelYaw:0,seconds:clock,
        stride:0,velocity:0,posture:'stand',injury:0,
        weapon:labWeapon(),
        reload:0,reloadDuration:1.8,lastDoorAt:-100,lastThrowAt:-100,
        down:false,surrender:false,aiming:info.mode==='ads',
        firing:false,turning:0,handlingOverride:info.mode,
        deterministic:true},0);
      applySilhouette(body,silhouettes);
      const label=labelLayer.children[i] as HTMLButtonElement;
      label.title=info.label+' · stock '+body.stockError.toFixed(2)+
        ' · grip '+body.gripError.toFixed(2);
      });
    }
  }else for(const body of comparisonRigs)body.root.visible=false;
  const dx=comparing||kitComparing||variantComparing?
      0:motion.x-cameraFollow.x,
    dz=comparing||kitComparing||variantComparing?
      0:motion.z-cameraFollow.z;
  camera.position.x+=dx;camera.position.z+=dz;
  control.target.x+=dx;control.target.z+=dz;
  cameraFollow={x:motion.x,z:motion.z};
  updateEquipmentInspection(currentKit);
  const load=visualEquipmentLoad(gearDiagnosticOwner,rig.root.userData.fieldworkLightingAppearanceKey??'',currentKit,exactWeaponConfig,weapon.value==='none');
  const pack=rig.visualKit.packPreview;
  const gearReadout=choose<HTMLOutputElement>('ha14EquipmentMotion');
  gearReadout.textContent='KIT '+load.kg.toFixed(2)+' kg · configured weapon '+(exactWeaponConfig?load.weaponKg.toFixed(2)+' kg':'not resolved')+' · visual load '+Math.round(load.load*100)+'% · pack '+(pack.active?.style??'none')+' · mount motion scale '+(pack.motionScale??0).toFixed(3)+' · HA13 '+(authoredEquipmentWeightPreview?'on':'off');
  canvas.dataset.ha14EquipmentLoad=load.kg.toFixed(3);
  timeline.value=String(Math.round(clock*1000));
  timeOutput.textContent=clock.toFixed(2)+'s';
  if(comparing||kitComparing||variantComparing){
    debug.visible=false;
    diagnosticText.textContent=uniformComparing?
      'LEFT: CLASSIC · RIGHT: MODERN · PROPORTIONS LOCKED':variantComparing?
      'LEFT: PINNED · RIGHT: CURRENT · PROPORTIONS LOCKED':kitComparing?
      'LIGHT / STANDARD / HEAVY · PROPORTIONS LOCKED':
      'SIX STANCES · ORBIT / ZOOM TO COMPARE';
  }else showDiagnostics();
  canvas.dataset.retentionMode=retentionSample?.mode??'';
  canvas.dataset.retentionWeight=String(retentionSample?.weight??0);
  canvas.dataset.retentionWebbing=String(rig.slingStraps[0]?.visible?
    rig.slingStraps[0].geometry.drawRange.count/6:0);
  canvas.dataset.compare=String(comparing);
  canvas.dataset.compareGaits=String(gaitComparing);
  canvas.dataset.silhouette=String(silhouettes);
  canvas.dataset.track=track;
  canvas.dataset.authoredEquipmentWeight=authoredEquipmentWeightPreview?'ha13':'baseline';
  canvas.dataset.authoredLocomotion=authoredLocomotionPreview?'ha2':'baseline';
  canvas.dataset.authoredLowerBody=authoredLowerBodyPreview?'ha3':'baseline';
  canvas.dataset.authoredTransitions=authoredTransitionPreview?'ha4':'baseline';
  canvas.dataset.authoredPosture=authoredPosturePreview?'ha5':'baseline';
  canvas.dataset.authoredHandling=authoredHandlingPreview?'ha6':'baseline';
  canvas.dataset.authoredManipulation=authoredManipulationPreview?'ha7':'baseline';
  canvas.dataset.authoredIdle=authoredIdlePreview?'ha8':'baseline';
  canvas.dataset.authoredInteraction=authoredInteractionPreview?'ha9':'baseline';
  canvas.dataset.authoredTrauma=authoredTraumaPreview?'ha10':'baseline';
  canvas.dataset.authoredNpc=authoredNpcPreview?'ha11':'baseline';
  canvas.dataset.weaponHandling=selectedHandling??'automatic';
  canvas.dataset.handlingFrom=transition?.from??'';
  canvas.dataset.handlingTo=transition?.to??'';
  canvas.dataset.handlingBlend=(transition?.alpha??1).toFixed(3);
  canvas.dataset.time=clock.toFixed(3);
  canvas.dataset.contactCount=String(feet.filter(x=>x.contact).length);
  canvas.dataset.gait=state.mode;
  canvas.dataset.gaitReference=gaitReference.value;
  canvas.dataset.promotion=gaitReference.value==='candidate'?'lab-only':'none';
  // Report inside a collapsed details area, not over the operator's hands.
  // A dynamic action is not required to have a static low-ready solution.
  const staticReport=rig.root.userData.lowReadyPoseReport as
   {status?:string;penetration?:number;softContact?:number;
    candidates?:number;elbowRight?:number[]|null;
    fittingShoulders?:number[][];torsoAssistYaw?:number}|null;
  const actionReport=rig.root.userData.poseV3CoordinatedReport as
   {status?:string;relaxedContact?:boolean;validCandidates?:number}|null;
  const firingShoulder=staticReport?.fittingShoulders?.[1];
  const firingElbow=staticReport?.elbowRight;
  const firingDrop=firingShoulder&&firingElbow?
    firingShoulder[1]-firingElbow[1]:null;
  const firingFlare=firingShoulder&&firingElbow?
    firingElbow[2]-firingShoulder[2]:null;
  canvas.dataset.firingElbowDrop=firingDrop===null?'':firingDrop.toFixed(3);
  canvas.dataset.firingElbowFlare=firingFlare===null?'':firingFlare.toFixed(3);
  canvas.dataset.torsoAssistYaw=String(staticReport?.torsoAssistYaw??0);
  const stockArt=rig.weaponBody.userData.visibleStockContact as {
    rearX:number;visualMinusAuthority:number;source:string}|null;
  const shoulderSamples=rig.chest.userData.shoulderSurfaceCandidates as
   {right?:readonly unknown[];left?:readonly unknown[]}|null;
  // STOCK REF is the old socket deviation, NOT actual equipment contact.
  // Real contact validity will come from the future stock-seat solver.
  canvas.dataset.stockArtResidual=stockArt?
    stockArt.visualMinusAuthority.toFixed(3):'';
  canvas.dataset.shoulderSurfaceCandidates=String(
    shoulderSamples?.right?.length??0);
  const info=document.getElementById('poseInspectorReport');
  if(info){
   const look=resolvedWardrobe(wardrobeOptions,currentKit);
   const label=actionReport?
    actionReport.status==='clear'?'ACTION · '+(
      actionReport.relaxedContact?'GEAR OVERLAP ALLOWED':'CLEAR'):
      'ACTION · FALLBACK':
    staticReport?'LOW READY · '+(
      staticReport.status==='clear'?'CLEAR':'FALLBACK'):
      'TRACK · '+track.replaceAll('-',' ').toUpperCase();
   info.textContent=(poseStrictContact.checked?'STRICT · ':'VISUAL · ')+
    label+' · '+(sidearm??currentWeapon)+
    '\\nARMOR '+look.armorStyle+' · RIG '+look.rigStyle+
    '\\nGRIP '+rig.gripError.toFixed(2)+
    ' · STOCK REF '+rig.stockError.toFixed(2)+
    (stockArt?'\\nBUTTPLATE X '+stockArt.rearX.toFixed(2)+
      ' · ART/DATUM Δ '+stockArt.visualMinusAuthority.toFixed(2):'')+
    '\\nSHOULDER TRIANGLES '+(shoulderSamples?.right?.length??0)+
      ' (CANDIDATES, NOT SEATED)' +
    (firingDrop===null?'':'\\nFIRING ELBOW · DROP '+
     firingDrop.toFixed(2)+' / FLARE '+firingFlare!.toFixed(2))+
    '\\nJoint markers and contacts: DIAGNOSTICS tab.';
  }
  canvas.dataset.poseFitWeapon=poseWeaponPreset;
  canvas.dataset.poseSidearm=sidearm??'';
  canvas.dataset.poseSidearmArtOnly=String(!!sidearm&&poseSidearmArtOnly(sidearm));
  canvas.dataset.poseSidearmFraction=pistolFrame?
   pistolFrame.fraction.toFixed(3):'';
  canvas.dataset.poseSidearmStance=pistolFrame?.stance??'';
  canvas.dataset.poseSidearmAim=pistolFrame?
   pistolFrame.aim.toFixed(3):'';
  canvas.dataset.poseSidearmPitch=pistolFrame?
   pistolFrame.pitch.toFixed(3):'';
  canvas.dataset.poseSidearmScale=sidearm?
   LAB_PISTOL_PREVIEW_SCALE.toFixed(3):'';
  canvas.dataset.poseSidearmHandY=sidearm?
   rig.arms[1].hand.getWorldPosition(labPistolHandWorld).y.toFixed(3):'';
  canvas.dataset.poseSidearmSupportY=sidearm?
   rig.arms[0].hand.getWorldPosition(labPistolHandWorld).y.toFixed(3):'';
  canvas.dataset.poseSidearmRack=pistolFrame?.slideRack?
   pistolFrame.slideRack.weight.toFixed(3):'';
  canvas.dataset.poseSidearmRackPull=pistolFrame?.slideRack?
   pistolFrame.slideRack.pull.toFixed(3):'';
  // The Lab intentionally uses the same unembellished block hands as
  // gameplay. Check for lingering extra digit geometry when rendering.
  canvas.dataset.poseSidearmExtraDigits=String(!!sidearm&&
   !!(rig.arms[1].hand.getObjectByName('operator-lab-trigger-index')||
      rig.arms[0].hand.getObjectByName('operator-lab-support-thumb')));
  canvas.dataset.poseSidearmSupportLocalZ=sidearm?
   rig.arms[0].hand.position.z.toFixed(3):'';
  canvas.dataset.poseSidearmFiringLocalZ=sidearm?
   rig.arms[1].hand.position.z.toFixed(3):'';
  canvas.dataset.poseSidearmSupportLocalX=sidearm?
   rig.arms[0].hand.position.x.toFixed(3):'';
  canvas.dataset.poseSidearmFiringLocalX=sidearm?
   rig.arms[1].hand.position.x.toFixed(3):'';
  // Local +X is barrel-forward; compare actual solved palm positions.
  canvas.dataset.poseSidearmSupportAhead=sidearm?
   (rig.arms[0].hand.position.x-rig.arms[1].hand.position.x).toFixed(3):'';
  canvas.dataset.poseSidearmSupportX=sidearm?
   rig.arms[0].hand.getWorldPosition(labPistolHandWorld).x.toFixed(3):'';
  canvas.dataset.poseSidearmReload=pistolReload?
   (pistolReload.elapsed/pistolReload.duration).toFixed(3):'';
  canvas.dataset.poseSidearmPresentation=sidearm?
   (poseSidearmArtOnly(sidearm)?'art-only':'issued-model-preview'):'none';
  const heldPreview=sidearm&&poseSidearmArtOnly(sidearm)?
   rig.hip.getObjectByName('operator-lab-beretta-model'):
   rig.hip.getObjectByName('secondary-holstered-pistol');
  canvas.dataset.poseSidearmMesh=String(!!sidearm&&!!heldPreview?.visible);
  // Real rendered pistol trigger grip vs solved firing wrist (world units).
  // This catches visually misplaced fists that hand-height tests miss.
  const pistolCradle=sidearm?
   rig.hip.getObjectByName('secondary-holstered-pistol'):null;
  if(pistolCradle&&pistolContacts){
   const socket=pistolContacts.primaryFromPivot;
   // Cradle.localToWorld already applies its own scale. Supplying a
   // pre-scaled socket would double-scale the grip error diagnostic.
   const grip=pistolCradle.localToWorld(labPistolGripWorld.set(
    socket.x,socket.y,socket.z));
   const wrist=rig.arms[1].hand.getWorldPosition(labPistolWristWorld);
   canvas.dataset.poseSidearmGripError=grip.distanceTo(wrist).toFixed(3);
  }else canvas.dataset.poseSidearmGripError='';
  canvas.dataset.posePrimaryHidden=String(!!sidearm&&!rig.weapon.visible);
  canvas.dataset.poseFitSavedWeapon=poseArsenalSavedId??'';
  canvas.dataset.poseFitWeaponReceiver=exactWeaponConfig?.build?.parts.receiver??'';
  canvas.dataset.poseFitWeaponStock=exactWeaponConfig?.build?.parts.stock??'';
  const activeLook=resolvedWardrobe(wardrobeOptions,currentKit);
  canvas.dataset.poseFitArmor=activeLook.armorStyle;
  syncPanelOption(activeLook.armorStyle);
  canvas.dataset.poseFitRig=activeLook.rigStyle;
   canvas.dataset.poseFitPack=activeLook.packStyle;
  canvas.dataset.authoredPack=rig.visualKit.packPreview.active?.style??'none';
  canvas.dataset.poseFitTop=activeLook.top;
  canvas.dataset.lowReadyFit=staticReport?.status??'action';
  canvas.dataset.poseV3DynamicReport=JSON.stringify(
    rig.root.userData.poseV3DynamicReport??[]);
  if(poseTemporalEnabled&&!comparing){
    // Comparison changes are not stationary: tag the exact authored track,
    // weapon/configuration and input motion before inspecting frame deltas.
    const key=JSON.stringify([track,selectedHandling,currentWeapon,
      exactWeaponConfig?.build??null,motion.posture,motion.speed,
      motion.x,motion.z,motion.heading,motion.aim,motion.turning,
      poseStrictContact.checked]);
    canvas.dataset.poseTemporal=JSON.stringify(
      poseTemporalMonitor.sample(rig,key,clock));
  }
  canvas.dataset.poseV3Preview=String(poseV3Preview);
  canvas.dataset.poseV4ReloadPreview=String(poseV4ReloadPreview);
  canvas.dataset.gripError=rig.gripError.toFixed(4);
  canvas.dataset.eyeError=rig.eyeError.toFixed(3);
  canvas.dataset.ankleGap=Math.max(...rig.legGap).toFixed(3);
  canvas.dataset.crossed=String(!uncrossed(feet[0].position,
    feet[1].position,-state.pelvisYaw,3.5));
  control.update();
  updateSafeProjection();
  if(comparing){
    comparisonRigs.forEach((body,i)=>{
      body.root.updateMatrixWorld(true);
      const p=new THREE.Vector3(0,51,0);
      body.root.localToWorld(p);p.project(camera);
      const label=labelLayer.children[i] as HTMLButtonElement;
      label.style.left=((p.x+1)*window.innerWidth/2)+'px';
      label.style.top=((1-p.y)*window.innerHeight/2)+'px';
      label.hidden=p.z>1||p.z< -1;
    });
  }
  // Explicit diagnostic: only calculate on a changed outfit while open.
  carryAuditOutput.dataset.unrendered=String(stagedCarry?(rig.root.userData.bt4Unrendered?.length??0):0);
  carryAuditOutput.dataset.active=String(!!stagedCarry);
  carryAuditOutput.dataset.valid=String(!!stagedCarry?.manifest.valid);
  carryAuditOutput.dataset.placements=String(stagedCarry?.manifest.placements.length??0);
  if(stagedCarry&&carryAuditClearance.checked){
   const hits=auditLiveUnifiedClearance(rig);
   const msg=hits.length?'POTENTIAL HOLDER CONTACT · '+hits.join(' · '):'NO HOLDER / THIGH / PACK BOX CONTACT IN THIS POSE';
   if(carryAuditClearanceOutput.textContent!==msg)carryAuditClearanceOutput.textContent=msg;
  }else carryAuditClearanceOutput.textContent='';
  const attachmentChoice=attachmentPreviewSelect.value;
  const attachmentStatus=updateAttachmentPreview(rig,attachmentChoice,
   attachmentVariantSelect.value as AttachmentVariant,attachmentContentsSelect.value,
   !comparing&&!kitComparing&&!variantComparing,{primaryPart:rig.visualKit.carriedMagazinePart,secondaryMagazine:secondaryMagazineArtwork(rig.hip),grenade:rig.flashCanister});
  if(attachmentStatus){
   // Cosmetic samples only. The actual equipment ledger is never populated.
   rig.beltPouch.visible=false;
   for(const g of [...Object.values(rig.visualKit.accessories.beltLeft),
    ...Object.values(rig.visualKit.accessories.beltRight)])g.visible=false;
  }
  if(attachmentPreviewStatus.textContent!==attachmentStatus)
   attachmentPreviewStatus.textContent=attachmentStatus;
  renderer.render(scene,camera);
  if(renderer.info.render.calls<1)
    throw Error('3D renderer returned without drawing an operator');
  canvas.dataset.drawCalls=String(renderer.info.render.calls);
  canvas.dataset.triangles=String(renderer.info.render.triangles);
  const stats=choose<HTMLOutputElement>('visualStats');
  const current=renderer.info.render;
  const display='DRAWS '+current.calls+' · TRIS '+
    current.triangles+' · '+(variantComparing?'2 LOOKS':
      kitComparing?'3 KITS':'1 KIT');
  if(stats.textContent!==display)stats.textContent=display;
  canvas.dataset.kitComparison=String(kitComparing);
  canvas.dataset.variantComparison=String(variantComparing);
  if(canvas.dataset.ready!=='true'){
    canvas.dataset.ready='true';
    choose<HTMLElement>('labStatus').hidden=true;
  }
}
// Explicit capture harness only; renders the real posed rig at a native
// 1000px resolution instead of upscaling the mobile canvas.
if(poseFlags.get('packArtCapture')==='1')Object.assign(window,{
 fieldworkCapturePack:(view:string)=>{
  if(!rig?.visualKit.packPreview.active)throw Error('Select authored pack');
  rig.root.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(rig.visualKit.packPreview.active.root);
  const target=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());
  const relative=view==='back'?new THREE.Vector3(0,2,70):
   view==='side'?new THREE.Vector3(70,2,0):
   view==='front'?new THREE.Vector3(0,2,-70):new THREE.Vector3(48,14,56);
  relative.applyAxisAngle(new THREE.Vector3(0,1,0),(rig.legacyYaw??0)-LEGACY_FRAME_YAW);
  if(view==='above')relative.set(-12,90,10).applyAxisAngle(new THREE.Vector3(0,1,0),(rig.legacyYaw??0)-LEGACY_FRAME_YAW);
  const silhouette=view==='silhouette';
  if(silhouette)relative.set(0,2,70).applyAxisAngle(new THREE.Vector3(0,1,0),(rig.legacyYaw??0)-LEGACY_FRAME_YAW);
  const span=silhouette?29:Math.max(22,size.y+7,size.x+size.z+6);
  const c=new THREE.OrthographicCamera(-span/2,span/2,span/2,-span/2,.1,600);
  c.position.copy(target).add(relative);c.lookAt(target);
  const prior=renderer.getSize(new THREE.Vector2()),ratio=renderer.getPixelRatio();
  try{
   renderer.setPixelRatio(1);renderer.setSize(1000,1000,false);
   if(silhouette){
    const study=new THREE.Scene();study.background=new THREE.Color(0xc4c5bd);
    const copy=rig.visualKit.packPreview.active.root.clone(true);
    copy.matrixAutoUpdate=false;copy.matrix.copy(rig.visualKit.packPreview.active.root.matrixWorld);
    study.add(copy);
    const matte=new THREE.MeshBasicMaterial({color:0x455044});
    study.overrideMaterial=matte;
    try{renderer.render(study,c);}finally{matte.dispose();}
   }else renderer.render(scene,c);
   return canvas.toDataURL('image/png');
  }finally{
   renderer.setPixelRatio(ratio);renderer.setSize(prior.x,prior.y,false);renderer.render(scene,camera);
  }
 }
});
function tick(now:number){
  const elapsed=Math.min(.05,Math.max(0,(now-last)/1000));
  last=now;
  if(playing){
    clock+=elapsed*rate;
    if(clock>=TRACK_DURATION){
      if(loop)clock%=TRACK_DURATION;
      else{clock=TRACK_DURATION;playing=false;playPause.textContent='PLAY';}
    }
  }
  try{
    draw();requestAnimationFrame(tick);
  }catch(error){showLabFailure(error);}
}
try{
  build();resize();fit();chooseTrack(importedFixture?(lookupInspectionPose(importedFixture.pose)?.track??'low-ready'):startingPoseTab?'low-ready':'idle');
  // Read-only deep link from Weapon Art Lab; accept only actual picker IDs.
  const artReference=startingPoseTab?poseFlags.get('artReference'):null;
  if(artReference&&Array.from(poseWeaponSelect.options).some(o=>o.value===artReference)){
    poseWeaponSelect.value=artReference;
    poseWeaponSelect.dispatchEvent(new Event('change',{bubbles:true}));
    chooseTrack(poseSidearm(artReference)?'pistol-low-ready':'low-ready');
    timeline.value='0';timeline.dispatchEvent(new Event('input',{bubbles:true}));
  }
  // Render immediately rather than depending on a delayed first
  // requestAnimationFrame callback on a newly navigated mobile tab.
  draw();requestAnimationFrame(tick);
}catch(error){showLabFailure(error);}
