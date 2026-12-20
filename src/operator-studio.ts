import {HEADSET_COLORS,headsetColors,headsetRailAvailable} from './operator-headset-catalog.ts';
import {equipmentKitHint} from './equipment-gameplay-role.ts';
import {pairedUniformFor} from './operator-uniform-pairing.ts';
import {beltSolidChoices} from './operator-belt-profile.ts';
import {setWardrobeBeltSolid} from './operator-wardrobe-data.ts';
import {canonicalFootwear,footwearColor,footwearColorChoices,resolveFootwearHem} from './operator-footwear-catalog.ts';
import {equipmentSlotForAppearance} from './operator-wardrobe-unified.ts';
import {WARDROBE_ITEMS} from './operator-wardrobe-data.ts';
import {equipmentAssembly} from './operator-equipment-assembly.ts';
/** Operator Studio: contextual appearance editing, not the animation workbench.
 * The hosting game owns authoritative roster/campaign writes. Standalone mode
 * uses the same validated roster persistence for previews and direct access.
 */
import * as THREE from 'three';
import {writeDomText,writeDomAttribute} from './ui/tactical-dom-reconciliation.ts';
import {configureGraphicRendererOutput} from './rendering/graphic-lighting-profile.ts';
import {BREACH_STORAGE_KEYS} from './breach-storage-keys.ts';
import {activeCampaignStorageKey} from './campaign-save-slots.ts';
import {currentDispatchReference,effectiveDispatchSetup} from './dispatch-campaign-setup.ts';
import {applyOperatorHeightLighting} from './operator-height-lighting.ts';
import {studioLightLabFromQuery,effectiveStudioLightLab,
 studioLightLabLabel,approvedGraphicLighting,
 type StudioLightLabSettings}
 from './operator-studio-light-lab.ts';
import {inspectOperatorLighting,formatOperatorLightingReport,
 previewOperatorLightingLayers,restoreOperatorLightingPreview,
 DEFAULT_LIGHTING_LAYERS,type LightingDiagnosticLayers}
 from './operator-lighting-inspector.ts';
import {applyStudioSelfShadowAtlases}
 from './operator-gear-lightmap-atlas.ts';
import {applyOperatorStudioToon,disposeOperatorStudioToon}
 from './operator-studio-toon-lighting.ts';
import {applyStudioGraphicLighting,restoreStudioGraphicLighting,
 disposeStudioGraphicLighting} from './operator-studio-graphic-lighting.ts';
import {OperatorStudioLighting,STUDIO_INSPECTION_BACKGROUND}
 from './operator-studio-lighting.ts';
import {requestedStudioRenderQuality,studioQualityLink}
 from './operator-studio-render-quality.ts';
import {M56_DETAILS,M56_NETS} from './operator-ddr-m56-policy.ts';
import {readHelmetField,HELMET_FIELD_COLORS,
 HELMET_FIELD_CONCEALMENT,HELMET_FIELD_TILTS,HELMET_FIELD_GOGGLES,
 HELMET_FIELD_SIDES,
 type HelmetFieldOptions} from './operator-helmet-field-policy.ts';
import {readPasgtDetails,PASGT_BANDS,PASGT_CONCEALMENTS,
 pasgtConcealmentRequiresSlits} from './operator-pasgt-cover-policy.ts';
import {isH1ModernHelmet,readHelmetSetup,resolveHelmetSetup}
 from './operator-helmet-setup-policy.ts';
import {resolveEffectiveHelmetAppearance} from './operator-helmet-effective-appearance.ts';
import {editHelmetFieldPreferences,editPasgtFieldDress} from './operator-helmet-appearance-edit.ts';
import {helmetFieldControlState} from './operator-helmet-control-state.ts';
import {helmetPrerequisiteAction} from './operator-helmet-prerequisite-actions.ts';
import {ballisticHelmetCut,BALLISTIC_CUT_SHELL,
 type BallisticHelmetCut} from './operator-ballistic-helmet-cut.ts';
import {createHelmetAnatomyGuide,HELMET_ANATOMY_GUIDE_NAME}
 from './operator-helmet-anatomy-guide.ts';
import {M1956_VARIANTS,type M1956Variant} from './operator-m1956-policy.ts';
import {ALICE_LC2_LOADS,type AliceLc2Load} from './operator-alice-lc2-policy.ts';
import {HELMET_COVER_STYLES,HELMET_BANDS,HELMET_NET_STYLES,
 HELMET_SCRIM_STYLES,helmetCoverChoices} from './operator-helmet-cover-policy.ts';
import {identityMarkingChoices,setIdentityMarking,
 type MarkingSlot} from './operator-identity-markings.ts';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {studioUsesClothesOnly,studioUsesVisibleFace} from './operator-studio-preview-policy.ts';
import {studioCameraFocusForWardrobe,studioFocusEasing,clampStudioCameraZoom,
 STUDIO_FULL_FIT,STUDIO_MIN_ZOOM,STUDIO_MAX_ZOOM}
 from './operator-studio-camera-focus.ts';
import {createOperatorRig,poseOperator,type OperatorRig} from './breach-operator-rig.ts';
import {releaseOperatorPreviewRig} from './operator-preview-rig-lifecycle.ts';
import type {OperatorPose} from './breach-operator-animation-contract.ts';
import {studioArmedIdleAt} from './operator-studio-armed-idle.ts';
import {issueWeaponPreset,starterWeaponPreset} from './breach-weapon-issue.ts';
import type {WeaponId} from './breach-combat.ts';
import type {WeaponConfiguration} from './equipment-weapon-assemblies.ts';
import {OperatorAppearanceGrid,APPEARANCE_GROUP_LABELS} from './operator-appearance-grid.ts';
import {FactionReferenceBrowser} from './faction-reference-browser.ts';
import {createHistoricalLoadoutDraft,applyHistoricalCampaignProposal}
 from './faction-reference-loadout-apply.ts';
import {existingVisualProxyForContext} from './faction-reference-visual-proxy.ts';
import type {HistoricalLoadoutProposal}
 from './faction-reference-loadout-generator.ts';
import {resolveFactionReference,referenceLookForKit} from './faction-reference-resolver.ts';
import {resolveReferencePreview} from './faction-reference-preview-options.ts';
import {quoteUnifiedLoadout} from './equipment-unified-loadout.ts';
import {readRoster,initialRoster,
 freshQuickPlayRoster,serializeQuickPlayCosmetics} from './breach-roster.ts';
import {readCampaign} from './campaign-state.ts';
import {applyStudioRosterEdits,applyStudioCampaignEdits,
 type StudioAppearanceEdit} from './operator-studio-batch-save.ts';
import {authoredPackStyle} from './operator-backpack-art.ts';
import {canonicalPackEquipment} from './operator-backpack-catalog.ts';
import {supportsDirectPack} from './operator-backpack-fit.ts';
import {setEquipmentChoice,type EquipmentLoadout} from './equipment-loadouts.ts';
import {dispatchPilotAppearanceAllowed,dispatchAppearanceSolids,
 DISPATCH_GLOVE_STYLES} from './dispatch-pilot-appearance.ts';
import {DISPATCH_STARTER_CHOICES} from './dispatch-starter-choices.ts';
import {readWardrobe,initialWardrobe,resolvedWardrobe,setWardrobeStyle,
 setWardrobeFabricSolid,setWardrobeFabricCamo,rerollWardrobeFabricCamo,setWardrobeTopColorway,
 sleeveStateOptions,trouserHemOptions,
 type WardrobeOptions,type WardrobeSlot} from './operator-wardrobe-data.ts';
import {fabricCamoChoices,type FabricCamoChannel} from './operator-fabric-camo-policy.ts';
import {SHEMAGH_PALETTE,resolvedShemaghColor,shemaghPickerColors} from './operator-shemagh-palette.ts';
import {createShemaghSwatch} from './studio/shemagh-swatch.ts';
import {resolveAutomaticGearColors} from './operator-gear-color-policy.ts';
import {D2_FACE_SOLIDS,D2_FACE_SOLID_COLORS,isD2Facewear,
 D2_FRAME_SOLIDS,D2_FRAME_COLORS,D2_LENS_TINTS,D2_LENS_MATERIALS,
 D2_MASK_SOLIDS,D2_MASK_COLORS,isD2Eyewear} from './operator-head-accessory-catalog.ts';
import {RIG_VISUAL_TEXTILES,ARMOR_VISUAL_TEXTILES,rigSignature,armorSignature,rigColorAssembly}
 from './operator-rig-authenticity-policy.ts';
import {GARMENT_SOLID_COLORS,GLOVE_SOLIDS,solidChoicesFor,resolvedCuffSolid,
 resolvedCombatKnitSolid,resolveClothingMaterial,sleeveCuffChoices,type GarmentSolidId} from './operator-garment-color-policy.ts';
import {headwearColorChoices,HEADWEAR_SOLID_COLORS} from './operator-headwear-colors.ts';
import {SKIN_TONES,SKIN_TONE_IDS,HAIR_STYLES,HAIR_STYLE_IDS,
 HAIR_TONES,HAIR_TONE_IDS,seededSkinTone,seededHairStyle,seededHairTone,
 type HairStyleId} from './operator-identity-palette.ts';
import {headwearCamoChoices,HEADWEAR_CAMO_RECIPES,
 nextHeadwearCamoRoll,type HeadwearCamoId} from './operator-headwear-camo.ts';
import {topColorwayChoices,buttonUpFlannelTexture} from './operator-upper-colorways.ts';
import {coordinateOutfit,suggestOutfitEquipmentSolids}
 from './operator-material-coordination.ts';
import {browseCamos,camoBrowseSection,sortGarmentSolids,sortHeadwearSolids,
 readCamoBrowserPrefs,recordCamoRecent} from './operator-material-browser.ts';
import {createCamoBrowseControls,createCamoFavoriteButton,
 appendCamoSectionHeading,createCamoResultSummary,syncCamoFavoriteButton}
 from './operator-material-browser-ui.ts';
import {paintCamoPreview} from './operator-camo-preview-cache.ts';
import {STUDIO_PRESET_STORAGE_KEY,STUDIO_PRESET_LIMIT,
 readStudioPresets,saveStudioPreset,deleteStudioPreset,
 outfitPresetForKit,commitStudioPresetChange,normalizeStudioPresetName,
 type StudioPreset} from './operator-studio-presets.ts';
import './operator-appearance-grid.css';

type StudioMode='quick'|'campaign';
type StudioPerson={id:string;callsign:string;appearanceSeed:number;
 loadout:EquipmentLoadout;wardrobe:WardrobeOptions;
 weapon?:WeaponId;weaponConfiguration?:WeaponConfiguration};
type StudioInit={type:'fw-studio-init';mode:StudioMode;
 selected:string;members:StudioPerson[];readonly:boolean;gearEditable?:boolean;
 dispatchPilot?:boolean;dispatchReferenceId?:string};
const $=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
const params=new URLSearchParams(location.search);
// Studio lighting experiments are unsaved, presentation-only state.
let lightLabSettings=studioLightLabFromQuery(location.search);
let lightLabCompareOriginal=false;
const liveLightLabSettings=()=>effectiveStudioLightLab(
 lightLabSettings,lightLabCompareOriginal);
const embedded=params.get('embedded')==='1'&&window.parent!==window;
let mode:StudioMode=params.get('mode')==='campaign'?'campaign':'quick';
// Standalone Studio is pinned to its original campaign slot. Cross-tab slot
// switching must never redirect an in-progress draft to a different save.
const standaloneCampaignKey=!embedded&&mode==='campaign'?activeCampaignStorageKey():null;
let selected=params.get('operator')??'rook';
let readOnly=false;
let equipmentApplyAllowed=false;
let dispatchPilotMode=false;
let dispatchStudioReferenceId='us-swat-2015';
let people:StudioPerson[]=[];
let activeCategory:WardrobeSlot='top';
type StudioStep='items'|'materials'|'details';
let activeStep:StudioStep='items';
let identityMode=false;
let advancedFabricColorsOpen=false;
const openCamoLibraries=new Set<string>();
const expandedHelmetHelp=new Set<string>();
let advancedPouchOpen=false;
let clothesOnly=true;
let showWeapon=false;
let referenceOpen=false;
let historicalProposalPreview:HistoricalLoadoutProposal|null=null;
let previousClothesOnly=true;
let previousShowWeapon=false;
let comparingSaved=false;
let saveInFlight=false;
let studioPresets:StudioPreset[]=[];
try{studioPresets=readStudioPresets(localStorage.getItem(STUDIO_PRESET_STORAGE_KEY));}
catch{/* Appearance presets are optional when storage is blocked. */}
let rig:OperatorRig|null=null;
const history=new Map<string,WardrobeOptions[]>();
const edits=new Map<string,WardrobeOptions>();
const dirty=new Set<string>();
const status=$<HTMLOutputElement>('studioStatus');
const canvas=$<HTMLCanvasElement>('studioCanvas');
const stage=canvas.parentElement!;
const materialRoot=$<HTMLElement>('studioMaterials');
const itemRoot=$<HTMLElement>('studioItemBrowser');
const workflowHint=$<HTMLElement>('studioWorkflowHelp');
const workflowButtons=Array.from(document.querySelectorAll<HTMLButtonElement>(
 '[data-studio-step]'));
const applyButton=$<HTMLButtonElement>('studioApply');
const modelSelector=$<HTMLSelectElement>('studioOperator');
const gearToggle=$<HTMLButtonElement>('studioGearToggle');
const weaponToggle=$<HTMLButtonElement>('studioWeaponToggle');
const undoButton=$<HTMLButtonElement>('studioUndo');
const categories=$<HTMLElement>('studioCategories');
const subcategories=$<HTMLElement>('studioSubcategories');
const compareButton=$<HTMLButtonElement>('studioCompare');
const resetButton=$<HTMLButtonElement>('studioReset');
const matchSetButton=$<HTMLButtonElement>('studioMatchSet');
const presetSelect=$<HTMLSelectElement>('studioPresetSelect');
const presetSave=$<HTMLButtonElement>('studioPresetSave');
const presetApply=$<HTMLButtonElement>('studioPresetApply');
const presetDelete=$<HTMLButtonElement>('studioPresetDelete');
const moreDetails=$<HTMLDetailsElement>('studioMore');
const modeLabel=$<HTMLElement>('studioModeLabel');
const studioRoot=$<HTMLElement>('studioRoot');
const studioRenderQuality=requestedStudioRenderQuality(
 location.search,window.devicePixelRatio||1);
const renderer=new THREE.WebGLRenderer({
 canvas,antialias:studioRenderQuality.canvasAA,
 powerPreference:'low-power'
});
configureGraphicRendererOutput(renderer);
renderer.setPixelRatio(studioRenderQuality.pixelRatio);
renderer.setClearColor(STUDIO_INSPECTION_BACKGROUND);
const scene=new THREE.Scene();
scene.background=new THREE.Color(STUDIO_INSPECTION_BACKGROUND);
// R5 Studio shadows are isolated from the shared thumbnail scene.
const studioLighting=new OperatorStudioLighting(scene,renderer,location.search);
const diagnosticLayers:LightingDiagnosticLayers={...DEFAULT_LIGHTING_LAYERS};
const lightingInspectorOutput=(()=>{
 if(params.get('operatorLightingDebug')!=='1')return null;
 stage.style.position='relative';
 const panel=document.createElement('section');
 panel.style.cssText='position:absolute;left:8px;top:8px;z-index:8;'+
  'max-width:280px;max-height:56%;overflow:auto;padding:8px;'+
  'color:#edf0e5;background:rgba(14,31,27,.94);border:1px solid #76887b;'+
  'border-radius:7px;font:11px/1.35 monospace;';
 const toggle=document.createElement('input');
 toggle.type='checkbox';toggle.checked=studioLighting.diagnostics.shadowEnabled;
 toggle.disabled=studioLighting.mode==='legacy';
 const label=document.createElement('label');
 label.style.cssText='display:flex;align-items:center;gap:5px;';
 label.append(toggle,'Live directional shadows');
 toggle.addEventListener('change',()=>{
  studioLighting.setLiveShadows(toggle.checked);renderScene();
 });
 const filterKeys=[
  ['self','Self AO'],['external','Other equipment AO'],
  ['contact','Proximity contact'],['directional','Baked cast'],
  ['height','Height gradient']
 ] as const;
 const layerControls:HTMLInputElement[]=[];
 const filters=document.createElement('div');
 filters.style.cssText='display:grid;grid-template-columns:1fr 1fr;'+
  'gap:3px 7px;margin:6px 0;';
 for(const [key,name] of filterKeys){
  const box=document.createElement('input');
  box.type='checkbox';box.checked=true;
  box.setAttribute('aria-label',name);
  box.addEventListener('change',()=>{
   diagnosticLayers[key]=box.checked;
   if(rig)previewOperatorLightingLayers(rig.root,diagnosticLayers);
   renderScene();
  });
  const item=document.createElement('label');
  item.style.cssText='display:flex;gap:4px;align-items:center;';
  item.append(box,name);filters.append(item);layerControls.push(box);
 }
 const reset=document.createElement('button');
 reset.textContent='Restore all layers';
 reset.style.cssText='margin:2px 0;padding:4px 7px;'+
  'background:#385449;color:white;border:1px solid #98aaa0;';
 reset.addEventListener('click',()=>{
  Object.assign(diagnosticLayers,DEFAULT_LIGHTING_LAYERS);
  for(const box of layerControls)box.checked=true;
  if(rig)restoreOperatorLightingPreview(rig.root);
  renderScene();
 });
 const refresh=document.createElement('button');
 refresh.textContent='Rebuild shadow';
 refresh.style.cssText='margin:6px 0;padding:4px 8px;'+
  'background:#385449;color:white;border:1px solid #98aaa0;';
 refresh.addEventListener('click',()=>{
  studioLighting.invalidateGeometry();renderScene();
 });
 const output=document.createElement('pre');
 output.style.cssText='margin:6px 0 0;white-space:pre-wrap;';
 panel.append(label,filters,reset,refresh,output);stage.append(panel);
 return output;
})();
const floor=new THREE.GridHelper(160,16,0x9fa69d,0xb1b6ae);
floor.position.y=-.2;scene.add(floor);
const camera=new THREE.OrthographicCamera(-22,22,30,-30,.1,600);
camera.position.set(65,53,-68);
const controls=new OrbitControls(camera,canvas);
controls.enablePan=false;controls.enableDamping=false;
controls.minZoom=STUDIO_MIN_ZOOM;controls.maxZoom=STUDIO_MAX_ZOOM;
controls.target.set(0,23,0);controls.update();
const thumbBrowser=new OperatorAppearanceGrid(
 $('studioItemBrowser'),renderer,(slot,id)=>chooseStyle(slot,id),
 (slot,id)=>canEquip(slot,id),true);
const labCel=$<HTMLSelectElement>('studioLightCel');
const labRim=$<HTMLSelectElement>('studioLightRim');
const labGradient=$<HTMLSelectElement>('studioLightGradient');
const labShadow=$<HTMLSelectElement>('studioLightShadow');
const labCelLow=$<HTMLInputElement>('studioCelLow');
const labRimAmount=$<HTMLInputElement>('studioRimAmount');
const labRimWidth=$<HTMLInputElement>('studioRimWidth');
const labRimCoverage=$<HTMLInputElement>('studioRimCoverage');
const labRimAngle=$<HTMLInputElement>('studioRimAngle');
const labRimFabricWidth=$<HTMLInputElement>('studioRimFabricWidth');
const labRimFabricLightThreshold=$<HTMLInputElement>('studioRimFabricLightThreshold');
const labRimSkinWidth=$<HTMLInputElement>('studioRimSkinWidth');
const labRimSkinLightThreshold=$<HTMLInputElement>('studioRimSkinLightThreshold');
const labRimSkinWarmth=$<HTMLInputElement>('studioRimSkinWarmth');
const labRimFabric=$<HTMLInputElement>('studioRimFabric');
const labRimSkin=$<HTMLInputElement>('studioRimSkin');
const labLightAzimuth=$<HTMLInputElement>('studioLightAzimuth');
const labRimMask=$<HTMLSelectElement>('studioRimMask');
const labCelLowWrap=$<HTMLElement>('studioCelLowWrap');
const labRimAmountWrap=$<HTMLElement>('studioRimAmountWrap');
const labRimWidthWrap=$<HTMLElement>('studioRimWidthWrap');
const labRimCoverageWrap=$<HTMLElement>('studioRimCoverageWrap');
const labRimAngleWrap=$<HTMLElement>('studioRimAngleWrap');
const labRimFabricWidthWrap=$<HTMLElement>('studioRimFabricWidthWrap');
const labRimFabricLightThresholdWrap=$<HTMLElement>('studioRimFabricLightThresholdWrap');
const labRimSkinWidthWrap=$<HTMLElement>('studioRimSkinWidthWrap');
const labRimSkinLightThresholdWrap=$<HTMLElement>('studioRimSkinLightThresholdWrap');
const labRimSkinWarmthWrap=$<HTMLElement>('studioRimSkinWarmthWrap');
const labRimFabricWrap=$<HTMLElement>('studioRimFabricWrap');
const labRimSkinWrap=$<HTMLElement>('studioRimSkinWrap');
const labLightAzimuthWrap=$<HTMLElement>('studioLightAzimuthWrap');
const labRimMaskWrap=$<HTMLElement>('studioRimMaskWrap');
const labCelLowValue=$<HTMLOutputElement>('studioCelLowValue');
const labRimAmountValue=$<HTMLOutputElement>('studioRimAmountValue');
const labRimWidthValue=$<HTMLOutputElement>('studioRimWidthValue');
const labRimCoverageValue=$<HTMLOutputElement>('studioRimCoverageValue');
const labRimAngleValue=$<HTMLOutputElement>('studioRimAngleValue');
const labRimFabricWidthValue=$<HTMLOutputElement>('studioRimFabricWidthValue');
const labRimFabricLightThresholdValue=$<HTMLOutputElement>('studioRimFabricLightThresholdValue');
const labRimSkinWidthValue=$<HTMLOutputElement>('studioRimSkinWidthValue');
const labRimSkinLightThresholdValue=$<HTMLOutputElement>('studioRimSkinLightThresholdValue');
const labRimSkinWarmthValue=$<HTMLOutputElement>('studioRimSkinWarmthValue');
const labRimFabricValue=$<HTMLOutputElement>('studioRimFabricValue');
const labRimSkinValue=$<HTMLOutputElement>('studioRimSkinValue');
const labLightAzimuthValue=$<HTMLOutputElement>('studioLightAzimuthValue');
const labWeapon=$<HTMLButtonElement>('studioLightShowWeapon');
const labCompare=$<HTMLButtonElement>('studioLightCompare');
const labReset=$<HTMLButtonElement>('studioLightReset');
const labSummary=$<HTMLElement>('studioLightLabSummary');
const labStatus=$<HTMLOutputElement>('studioLightLabStatus');
const atlasPrecedence=params.get('operatorLightingAtlas')==='1';
function syncLightingLabControls(){
 labCel.value=String(lightLabSettings.toon);
 labRim.value=lightLabSettings.rim;
 labGradient.value=lightLabSettings.gradient;
 labShadow.value=lightLabSettings.shadow;
 labCelLow.value=String(lightLabSettings.celLow);
 labRimAmount.value=String(lightLabSettings.rimAmount);
 labRimWidth.value=String(lightLabSettings.rimWidth);
 labRimCoverage.value=String(lightLabSettings.rimCoverage);
 labRimAngle.value=String(lightLabSettings.rimAngleLooseness);
 labRimFabricWidth.value=String(lightLabSettings.rimFabricWidth);
 labRimFabricLightThreshold.value=String(lightLabSettings.rimFabricLightThreshold);
 labRimSkinWidth.value=String(lightLabSettings.rimSkinWidth);
 labRimSkinLightThreshold.value=String(lightLabSettings.rimSkinLightThreshold);
 labRimSkinWarmth.value=String(lightLabSettings.rimSkinWarmth);
 labRimFabric.value=String(lightLabSettings.rimFabricOpacity);
 labRimSkin.value=String(lightLabSettings.rimSkinOpacity);
 labLightAzimuth.value=String(lightLabSettings.lightAzimuth);
 labRimMask.value=lightLabSettings.rimDebugMask?'on':'off';
 labCelLowValue.textContent=Math.round(lightLabSettings.celLow*100)+'%';
 labRimAmountValue.textContent=Math.round(lightLabSettings.rimAmount*100)+'%';
 labRimWidthValue.textContent=Math.round(lightLabSettings.rimWidth*100)+'%';
 labRimCoverageValue.textContent=Math.round(lightLabSettings.rimCoverage*100)+'%';
 labRimAngleValue.textContent=Math.round(lightLabSettings.rimAngleLooseness*100)+'%';
 labRimFabricWidthValue.textContent=Math.round(lightLabSettings.rimFabricWidth*100)+'%';
 labRimFabricLightThresholdValue.textContent=Math.round(lightLabSettings.rimFabricLightThreshold*100)+'%';
 labRimSkinWidthValue.textContent=Math.round(lightLabSettings.rimSkinWidth*100)+'%';
 labRimSkinLightThresholdValue.textContent=Math.round(lightLabSettings.rimSkinLightThreshold*100)+'%';
 labRimSkinWarmthValue.textContent=Math.round(lightLabSettings.rimSkinWarmth*100)+'%';
 labRimFabricValue.textContent=Math.round(lightLabSettings.rimFabricOpacity*100)+'%';
 labRimSkinValue.textContent=Math.round(lightLabSettings.rimSkinOpacity*100)+'%';
 labLightAzimuthValue.textContent=lightLabSettings.lightAzimuth+'°';
 labCel.disabled=atlasPrecedence;
 labRim.disabled=atlasPrecedence;
 const celOn=lightLabSettings.toon!==0&&!atlasPrecedence;
 const rimOn=lightLabSettings.rim==='dual'&&!atlasPrecedence;
 labCelLow.disabled=!celOn;
 labRimAmount.disabled=!rimOn;
 for(const input of [labRimWidth,labRimCoverage,labRimAngle,
   labRimFabricWidth,labRimFabric,labRimFabricLightThreshold,
   labRimSkinWidth,labRimSkin,labRimSkinLightThreshold,labRimSkinWarmth,
   labLightAzimuth,labRimMask])
  input.disabled=!rimOn;
 labCelLowWrap.hidden=!celOn;
 labRimAmountWrap.hidden=!rimOn;
 for(const row of [labRimWidthWrap,labRimCoverageWrap,labRimAngleWrap,
   labLightAzimuthWrap,labRimMaskWrap])row.hidden=!rimOn;
 // Rejected fabric and skin glints never appear in the approved Lab.
 for(const row of [labRimFabricWidthWrap,labRimFabricWrap,
   labRimFabricLightThresholdWrap,labRimSkinWidthWrap,labRimSkinWrap,
   labRimSkinLightThresholdWrap,labRimSkinWarmthWrap])row.hidden=true;
 labWeapon.setAttribute('aria-pressed',String(!clothesOnly&&showWeapon));
 labCompare.setAttribute('aria-pressed',String(lightLabCompareOriginal));
 labCompare.textContent=lightLabCompareOriginal?'RETURN TO EXPERIMENT':
  'COMPARE ORIGINAL';
 labSummary.textContent=lightLabCompareOriginal?'ORIGINAL · COMPARISON':
  studioLightLabLabel(liveLightLabSettings());
 labStatus.textContent=atlasPrecedence?
  'The UV1 atlas URL experiment takes precedence over cel and rim.':
  lightLabCompareOriginal?
  'Original lighting shown. Experiment values are preserved.':
  'LIVE · '+studioLightLabLabel(liveLightLabSettings());
}
function applyLightingLab(){
 const live=liveLightLabSettings();
 syncLightingLabControls();
 studioLighting.setShadowColor(live.shadow);
 studioLighting.setKeyAngle(live.lightAzimuth);
 thumbBrowser.setLightingSettings(live);
 posePreview();
}
function readLightingLabControls(){
 lightLabSettings={
  ...lightLabSettings,
  toon:Number(labCel.value) as StudioLightLabSettings['toon'],
  rim:labRim.value as StudioLightLabSettings['rim'],
  gradient:labGradient.value as StudioLightLabSettings['gradient'],
  shadow:labShadow.value as StudioLightLabSettings['shadow'],
  celLow:Number(labCelLow.value),
  rimAmount:Number(labRimAmount.value),
  rimWidth:Number(labRimWidth.value),
  rimCoverage:Number(labRimCoverage.value),
  rimAngleLooseness:Number(labRimAngle.value),
  rimFabricWidth:Number(labRimFabricWidth.value),
  rimFabricLightThreshold:Number(labRimFabricLightThreshold.value),
  rimSkinWidth:Number(labRimSkinWidth.value),
  rimSkinLightThreshold:Number(labRimSkinLightThreshold.value),
  rimSkinWarmth:Number(labRimSkinWarmth.value),
  rimFabricOpacity:Number(labRimFabric.value),
  rimSkinOpacity:Number(labRimSkin.value),
  lightAzimuth:Number(labLightAzimuth.value),
  rimDebugMask:labRimMask.value==='on',
  celProfile:'graphic',allSurfaces:true
 };
 lightLabCompareOriginal=false;
 applyLightingLab();
}
for(const input of [labCel,labRim,labGradient,labShadow,labRimMask])
 input.addEventListener('change',readLightingLabControls);
// A single visible, native mobile range control per active feature.
let lightSliderFrame=0;
const readSlider=()=>{
 const celLow=Number(labCelLow.value);
 const rimAmount=Number(labRimAmount.value);
 const rimWidth=Number(labRimWidth.value);
 const rimCoverage=Number(labRimCoverage.value);
 const rimAngleLooseness=Number(labRimAngle.value);
 const rimFabricWidth=Number(labRimFabricWidth.value);
 const rimFabricLightThreshold=Number(labRimFabricLightThreshold.value);
 const rimSkinWidth=Number(labRimSkinWidth.value);
 const rimSkinLightThreshold=Number(labRimSkinLightThreshold.value);
 const rimSkinWarmth=Number(labRimSkinWarmth.value);
 const rimFabricOpacity=Number(labRimFabric.value);
 const rimSkinOpacity=Number(labRimSkin.value);
 const lightAzimuth=Number(labLightAzimuth.value);
 labRimWidthValue.textContent=Math.round(rimWidth*100)+'%';
 labRimCoverageValue.textContent=Math.round(rimCoverage*100)+'%';
 labRimAngleValue.textContent=Math.round(rimAngleLooseness*100)+'%';
 labRimFabricWidthValue.textContent=Math.round(rimFabricWidth*100)+'%';
 labRimFabricLightThresholdValue.textContent=Math.round(rimFabricLightThreshold*100)+'%';
 labRimSkinWidthValue.textContent=Math.round(rimSkinWidth*100)+'%';
 labRimSkinLightThresholdValue.textContent=Math.round(rimSkinLightThreshold*100)+'%';
 labRimSkinWarmthValue.textContent=Math.round(rimSkinWarmth*100)+'%';
 labRimFabricValue.textContent=Math.round(rimFabricOpacity*100)+'%';
 labRimSkinValue.textContent=Math.round(rimSkinOpacity*100)+'%';
 labLightAzimuthValue.textContent=lightAzimuth+'°';
 labCelLowValue.textContent=Math.round(celLow*100)+'%';
 labRimAmountValue.textContent=Math.round(rimAmount*100)+'%';
 lightLabSettings={...lightLabSettings,celLow,rimAmount,rimWidth,rimCoverage,
  rimAngleLooseness,rimFabricWidth,rimFabricOpacity,rimFabricLightThreshold,
  rimSkinWidth,rimSkinOpacity,rimSkinLightThreshold,rimSkinWarmth,lightAzimuth};
 lightLabCompareOriginal=false;
 if(!lightSliderFrame){
  lightSliderFrame=requestAnimationFrame(()=>{
   lightSliderFrame=0;
   applyLightingLab();
  });
 }
};
for(const slider of [labCelLow,labRimAmount,labRimWidth,labRimCoverage,
 labRimAngle,labRimFabricWidth,labRimFabric,labRimFabricLightThreshold,
 labRimSkinWidth,labRimSkin,labRimSkinLightThreshold,labRimSkinWarmth,
 labLightAzimuth]){
 slider.addEventListener('input',readSlider);
 slider.addEventListener('change',readSlider);
}
labWeapon.addEventListener('click',()=>{
 clothesOnly=false;showWeapon=true;
 syncGearToggle();
 posePreview();
 syncLightingLabControls();
});
labCompare.addEventListener('click',()=>{
 lightLabCompareOriginal=!lightLabCompareOriginal;
 applyLightingLab();
});
labReset.addEventListener('click',()=>{
 lightLabSettings=approvedGraphicLighting();
 lightLabCompareOriginal=false;
 applyLightingLab();
});
syncLightingLabControls();
// Render-quality comparisons intentionally reload: WebGL context MSAA is
// immutable after creation. Preserve the existing URL/lighting audition flags,
// but never save rendering diagnostics into operator/campaign appearance.
const renderDiagnostics=$<HTMLDetailsElement>('studioRenderDiagnostics');
const qualityControls=[
 ['studioQualityAA','studioAA',studioRenderQuality.canvasAA?'on':'off'],
 ['studioQualityPixels','studioPixelRatio',
  studioRenderQuality.pixelRatio>1.75?'2':'1.5'],
 ['studioQualityShadowFilter','studioShadowFilter',
  studioRenderQuality.shadowFilter],
 ['studioQualityShadowSize','studioShadowSize',
  String(studioRenderQuality.shadowSize)],
 ['studioQualityShadowBias','studioShadowBias',
  studioRenderQuality.shadowBias],
 ['studioQualityLiveShadows','studioLiveShadows',
  studioRenderQuality.liveShadows?'on':'off'],
 ['studioQualityBaked','studioBakedLighting',
  studioRenderQuality.bakedLighting?'on':'off'],
 ['studioQualityCelAA','studioCelAA',
  studioRenderQuality.celAA?'on':'off']
] as const;
for(const [id,param,value] of qualityControls){
 const control=$<HTMLSelectElement>(id);
 control.value=value;
 control.addEventListener('change',()=>{
  const next=studioQualityLink(location.href,{
   [param]:control.value,
   studioDiagnostics:'1'
  });
  location.assign(next);
 });
}
renderDiagnostics.open=params.get('studioDiagnostics')==='1';
$<HTMLButtonElement>('studioLightingInspectorLink').addEventListener(
 'click',()=>location.assign(studioQualityLink(location.href,{
  operatorLightingDebug:'1',studioDiagnostics:'1'
 }))
);
const qualityStatus=$<HTMLOutputElement>('studioQualityStatus');
qualityStatus.textContent='Live canvas MSAA: '+
 (renderer.getContext().getContextAttributes()?.antialias?'available':'disabled')+
 ' · '+renderer.getPixelRatio()+'× · '+
 studioRenderQuality.shadowFilter+' '+studioRenderQuality.shadowSize+
 ' shadows. Diagnostic switches reload this preview.';
const member=()=>people.find(p=>p.id===selected);
const current=()=>edits.get(selected)??member()?.wardrobe??initialWardrobe();
const previewWardrobe=()=>comparingSaved?member()?.wardrobe??initialWardrobe():current();
// Art review is intentionally ephemeral. Never enters the edits map or an issue transaction.
let packReview:WardrobeOptions|null=null;
const reviewingPacks=()=>activeCategory==='packStyle'&&!dispatchPilotMode&&!referenceOpen&&!identityMode;
function packReviewLook(){
 const w=packReview??previewWardrobe();
 const p=member();if(!p)return w;
 const armor=packReview?.styles.armorStyle??resolvedWardrobe(w,p.loadout).armorStyle;
 return w.styles.packStyle==='admin-pack'&&!supportsDirectPack(armor)?
  setWardrobeStyle(w,'armorStyle','plate-jpc'):w;
}
function packReviewKit(kit:EquipmentLoadout){
 if(!reviewingPacks())return kit;
 const w=packReviewLook(),id=canonicalPackEquipment(w.styles.packStyle??'no-pack')??'backpack-none';
 const slots={...kit.slots,backpack:id};
 for(const slot of ['armorStyle','rigStyle','beltStyle'] as const){
  const chosen=w.styles[slot];if(!chosen)continue;
  const mapped=equipmentSlotForAppearance(slot,chosen);
  if(mapped?.slot&&mapped.id)Object.assign(slots,{[mapped.slot]:mapped.id});
 }
 return {...kit,slots};
}
const displayedLook=()=>reviewingPacks()?packReviewLook():previewWardrobe();
const say=(message:string)=>{status.textContent=message;};
const referenceBrowser=new FactionReferenceBrowser(
 $<HTMLElement>('studioReferencesPanel'),{
  onPreview:()=>{if(referenceOpen)posePreview();},
  proposalBaseline:()=>member()?.loadout,
  canApplyProposedEquipment:()=>equipmentApplyAllowed&&!readOnly&&
   !saveInFlight&&!dirty.size,
  onApplyProposedEquipment:proposal=>{
   const p=member();
   if(!p||readOnly||saveInFlight||!equipmentApplyAllowed)return;
   if(dirty.size){
    say('SAVE OR DISCARD UNSAVED APPEARANCE CHANGES BEFORE ISSUING EQUIPMENT');
    return;
   }
   const config=p.weaponConfiguration??
    issueWeaponPreset(starterWeaponPreset(p.id)).weaponConfiguration;
   const draft=createHistoricalLoadoutDraft(proposal,p.loadout,current(),config);
   if(draft.blocked.length||!draft.appliedHistoricalIds.length){
    say('EQUIPMENT ISSUE BLOCKED · '+draft.blocked.join(' / '));
    return;
   }
   if(!window.confirm('Apply '+draft.appliedHistoricalIds.length+
    ' research-informed equipment choice(s) to '+p.callsign+
    '? This kit is not source-certified as a complete issued set.'))return;
   if(embedded){
    saveInFlight=true;
    window.parent.postMessage({type:'fw-studio-apply-historical',id:p.id,proposal},
     location.origin);
    say('REQUESTING AUTHORIZED EQUIPMENT ISSUE…');
    return;
   }
   if(mode!=='campaign'||!standaloneCampaignKey||
      standaloneCampaignKey!==activeCampaignStorageKey()){
    say('EQUIPMENT ISSUE REQUIRES THE IN-GAME PREPARATION HOST');
    return;
   }
   try{
    const currentCampaign=readCampaign(localStorage.getItem(standaloneCampaignKey));
    if(!currentCampaign)throw Error('No campaign');
    const updated=applyHistoricalCampaignProposal(currentCampaign,p.id,proposal);
    if(!updated)throw Error('Equipment or stock validation failed');
    localStorage.setItem(standaloneCampaignKey,JSON.stringify(updated));
    window.location.reload();
   }catch{say('EQUIPMENT ISSUE REJECTED · NO CAMPAIGN CHANGES SAVED');}
  },
  onProposalPreview:proposal=>{
   historicalProposalPreview=proposal;
   if(referenceOpen)posePreview();
  },
  onApplyProposedLook:proposal=>{
   const p=member();
   if(!p||readOnly||saveInFlight)return;
   const config=p.weaponConfiguration??
    issueWeaponPreset(starterWeaponPreset(p.id)).weaponConfiguration;
   const draft=createHistoricalLoadoutDraft(proposal,p.loadout,current(),config);
   // Studio's save contract is cosmetic-only; compare against the genuine kit.
   // Never send weapon or inventory mutations through the appearance bridge.
   const compatible=outfitPresetForKit(draft.wardrobe,p.loadout);
   changeWardrobe(compatible);
   closeReferenceBrowser();
   say('HISTORICAL APPEARANCE APPLIED TO UNSAVED LOOK · '+
    draft.appliedHistoricalIds.length+' MAPPED CHOICE(S) · '+
    draft.blocked.length+' UNPLAYABLE · SAVE LOOK TO KEEP IT');
  },
  onApply:id=>{
   const p=member();
   if(!p||readOnly||saveInFlight)return;
   const applied=referenceLookForKit(id,p.loadout,current());
   changeWardrobe(applied.wardrobe);
   closeReferenceBrowser();
   say('REFERENCE APPLIED TO UNSAVED LOOK · '+
    (applied.substituted.length+applied.lostPrints.length?
     (applied.substituted.length+' STYLES / '+applied.lostPrints.length+
      ' PRINTS ADAPTED TO ACTUAL KIT'):'NO KIT SUBSTITUTIONS')+
    ' · SAVE LOOK TO KEEP IT');
  },
  onClose:()=>closeReferenceBrowser(),
  compatibility:id=>{
   const p=member();
   if(!p)return {substituted:[],lostPrints:[]};
   const result=referenceLookForKit(id,p.loadout,current());
   return {substituted:result.substituted,lostPrints:result.lostPrints};
  }
 });
function openReferenceBrowser(){
 if(referenceOpen)return;
 previousClothesOnly=clothesOnly;previousShowWeapon=showWeapon;
 identityMode=false;
 referenceOpen=true;clothesOnly=false;showWeapon=true;syncGearToggle();
 referenceBrowser.show(readOnly);
 refresh();
}
function closeReferenceBrowser(){
 if(!referenceOpen)return;
 referenceOpen=false;referenceBrowser.hide();
 clothesOnly=previousClothesOnly;showWeapon=previousShowWeapon;syncGearToggle();
 refresh();
}
function resize(){
 const rect=stage.getBoundingClientRect();
 const w=Math.max(1,Math.round(rect.width)),h=Math.max(1,Math.round(rect.height));
 renderer.setSize(w,h,false);
 const half=30,aspect=w/h;
 camera.left=-half*aspect;camera.right=half*aspect;
 camera.top=half;camera.bottom=-half;
 camera.updateProjectionMatrix();
 renderScene();
}
let studioSuspended=false;
function renderScene(){
 if(studioSuspended)return;
 studioLighting.beforeRender(rig?.root??null);
 renderer.setRenderTarget(null);renderer.render(scene,camera);
 // Never report readiness for a bare/empty canvas.
 canvas.dataset.ready=rig?.root.visible?'true':'false';
 canvas.dataset.drawCalls=String(renderer.info.render.calls);
 // Built-in renderer accounting only: counts, NOT GPU timing estimates.
 canvas.dataset.rendererGeometries=String(renderer.info.memory.geometries);
 canvas.dataset.rendererTextures=String(renderer.info.memory.textures);
 // Program count is a diagnostic, not GPU frame-time measurement.
 canvas.dataset.shaderPrograms=String(renderer.info.programs?.length??0);
 canvas.dataset.operatorLighting=studioLighting.mode;
 canvas.dataset.shadowMapSize=String(studioLighting.shadowSize);
 canvas.dataset.studioAA=String(
  renderer.getContext().getContextAttributes()?.antialias===true);
 canvas.dataset.studioPixelRatio=String(renderer.getPixelRatio());
 canvas.dataset.studioShadowFilter=studioRenderQuality.shadowFilter;
 canvas.dataset.studioShadowBias=studioRenderQuality.shadowBias;
 canvas.dataset.studioBakedLighting=String(studioRenderQuality.bakedLighting);
 canvas.dataset.studioCelAA=String(studioRenderQuality.celAA);
 if(lightingInspectorOutput){
  const report=inspectOperatorLighting(rig?.root??null);
  lightingInspectorOutput.textContent=formatOperatorLightingReport(report)+
   '\nDraw calls: '+renderer.info.render.calls+
   '\nLive shadow: '+(studioLighting.diagnostics.shadowEnabled?'on':'off');
 }
}
controls.addEventListener('change',renderScene);
new ResizeObserver(resize).observe(stage);

/** Damped target+zoom changes, canceled immediately by touch orbit/pinch,
 * wheel or a manual view button. Never changes the rig pose or wardrobe. */
let focusAnimation=0;
const cancelCameraFocus=()=>{
 if(focusAnimation)cancelAnimationFrame(focusAnimation);
 focusAnimation=0;
};
controls.addEventListener('start',cancelCameraFocus);
function activeStudioFocus(slot:WardrobeSlot){
 const p=member(),look=previewWardrobe();
 const facewear=p?resolvedWardrobe(look,p.loadout).facewear:look.styles.facewear;
 return studioCameraFocusForWardrobe(slot,facewear,look.d2FaceMode);
}
function focusCameraOnCategory(slot:WardrobeSlot,immediate=false){
 cancelCameraFocus();
 const focus=activeStudioFocus(slot);
 const startTarget=controls.target.clone();
 const nextTarget=new THREE.Vector3(0,focus.targetY,0);
 const startCamera=camera.position.clone();
 const offset=camera.position.clone().sub(controls.target);
 // Rear 3/4 frames the backpack when browsing PACK. Other categories
 // preserve the player's manually chosen azimuth and elevation.
 const nextOffset=focus.side==='back'?
  new THREE.Vector3(-69,29,44):offset;
 const nextCamera=nextTarget.clone().add(nextOffset);
 const startZoom=camera.zoom,nextZoom=clampStudioCameraZoom(focus.zoom);
 const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const renderAt=(t:number)=>{
  const ease=studioFocusEasing(t);
  controls.target.lerpVectors(startTarget,nextTarget,ease);
  camera.position.lerpVectors(startCamera,nextCamera,ease);
  camera.zoom=startZoom+(nextZoom-startZoom)*ease;
  camera.updateProjectionMatrix();
  controls.update();
  renderScene();
 };
 if(immediate||reducedMotion){renderAt(1);return;}
 const start=performance.now(),duration=300;
 const step=(now:number)=>{
  const t=Math.max(0,Math.min(1,(now-start)/duration));
  renderAt(t);
  if(t<1)focusAnimation=requestAnimationFrame(step);
  else focusAnimation=0;
 };
 focusAnimation=requestAnimationFrame(step);
}
/** The neutral rig's historical +X-forward adapters cancel; these are
 * actual rendered views, not a rotated placeholder. FRONT/SIDE/BACK retain
 * the focused part's framing, while FIT restores the complete character. */
function frameView(view:'front'|'side'|'back'|'fit'){
 cancelCameraFocus();
 const center=view==='fit'?
  new THREE.Vector3(0,STUDIO_FULL_FIT.targetY,0):
  new THREE.Vector3(0,activeStudioFocus(activeCategory).targetY,0);
 const distance=82;
 const directions={
  front:new THREE.Vector3(distance,18,0),
  side:new THREE.Vector3(0,18,distance),
  back:new THREE.Vector3(-distance,18,0),
  fit:new THREE.Vector3(distance*.75,35,distance*.68)
 } as const;
 controls.target.copy(center);
 camera.position.copy(center).add(directions[view]);
 camera.zoom=clampStudioCameraZoom(
  view==='fit'?STUDIO_FULL_FIT.zoom:camera.zoom);
 camera.updateProjectionMatrix();
 controls.update();renderScene();
}
document.querySelectorAll<HTMLButtonElement>('[data-studio-view]').forEach(button=>
 button.addEventListener('click',()=>frameView(
  button.dataset.studioView as 'front'|'side'|'back'|'fit')));
/** Clothes-only inspection is display-only, never a saved gear change.
  * Strip the visible vest/rig/pack/helmet without changing the real kit,
  * inventory, or the player's saved appearance. */
function inspectKit(kit:EquipmentLoadout):EquipmentLoadout{
 if(!clothesOnly)return kit;
 let preview=kit;
 for(const [slot,id] of [
  ['head','head-none'],['armor','armor-none'],['rig','rig-none'],
  ['belt','belt-none'],['backpack','backpack-none'],
  ['medical','medical-none'],['tactical','tactical-none'],
  ['utility','utility-none']
 ] as const)preview=setEquipmentChoice(preview,slot,id);
 return preview;
}
function inspectWardrobe(wardrobe:WardrobeOptions):WardrobeOptions{
 if(!clothesOnly)return wardrobe;
 return {...wardrobe,styles:{...wardrobe.styles,headwear:'bare',
  armorStyle:'armor-bare',rigStyle:'no-rig',beltStyle:'no-belt',
  packStyle:'no-pack'}};
}
function syncGearToggle(){
 gearToggle.setAttribute('aria-pressed',String(clothesOnly));
 gearToggle.textContent=clothesOnly?'CLOTHES ONLY':'SHOWING GEAR';
 weaponToggle.disabled=clothesOnly;
 weaponToggle.setAttribute('aria-pressed',String(!clothesOnly&&showWeapon));
 weaponToggle.textContent=!clothesOnly&&showWeapon?'WEAPON VISIBLE':'SHOW WEAPON';
}
gearToggle.addEventListener('click',()=>{
 clothesOnly=!clothesOnly;syncGearToggle();posePreview();
});
weaponToggle.addEventListener('click',()=>{
 if(clothesOnly)return;
 showWeapon=!showWeapon;syncGearToggle();posePreview();
});
syncGearToggle();
/** Animate only an armed, visible preview; cap expensive pose/shadow rendering
 * at 24 fps and suspend in background tabs or hidden embedded Studio. */
let armedPose:OperatorPose|null=null;
let armedFrame=0,armedStarted=0,armedLastDraw=0;
let previewInViewport=true;
function armedPreviewEnabled(){
 return !studioSuspended&&!clothesOnly&&showWeapon&&!!armedPose&&!!rig&&
  !!member()&&!document.hidden&&previewInViewport;
}
function tickArmedPreview(now:number){
 armedFrame=0;
 if(!armedPreviewEnabled())return;
 if(now-armedLastDraw>=1000/24){
  const elapsed=Math.max(0,(now-armedStarted)/1000);
  const idle=studioArmedIdleAt(elapsed,member()?.appearanceSeed??0);
  // Same presentation layer as gameplay. No second Studio-only bob or
  // additive transform: avoid double breathing and animation drift.
  poseOperator(rig!,{...armedPose!,seconds:elapsed,
    idleLifeSeconds:elapsed,...idle},
   Math.min(.1,(now-armedLastDraw)/1000));
  armedLastDraw=now;
  renderScene();
 }
 armedFrame=requestAnimationFrame(tickArmedPreview);
}
function syncArmedPreview(){
 if(armedPreviewEnabled()){
  if(!armedFrame){
   if(!armedStarted)armedStarted=performance.now();
   armedLastDraw=performance.now();
   armedFrame=requestAnimationFrame(tickArmedPreview);
  }
 }else{
  if(armedFrame)cancelAnimationFrame(armedFrame);
  armedFrame=0;armedStarted=0;
 }
}
document.addEventListener('visibilitychange',syncArmedPreview);
new IntersectionObserver(entries=>{
 previewInViewport=!!entries[0]?.isIntersecting;
 syncArmedPreview();
}).observe(stage);
function posePreview(){
 const p=member();if(!p)return;
 const previewStart=performance.now();
 // Restore exact unmodified colors before the wardrobe refresh; otherwise
 // a previously disabled debug layer would contaminate the next bake.
 if(lightingInspectorOutput&&rig)restoreOperatorLightingPreview(rig.root);
 const reference=referenceOpen&&!historicalProposalPreview?resolveReferencePreview(
  referenceBrowser.selectedId,referenceBrowser.selectedWeaponPresetId,
  referenceBrowser.selectedPackStudyId,referenceBrowser.selectedSidearmStudy):null;
 // The match comes from an existing authored appearance, not new equipment.
 // A nearest-year reference is advisory only: never borrow its rig silently.
 const proxy=referenceOpen&&historicalProposalPreview?
  existingVisualProxyForContext(historicalProposalPreview.context):null;
 const visualReference=proxy?.compatibleForPreview&&proxy.referenceId?
  resolveFactionReference(proxy.referenceId):null;
 const historicalDraft=referenceOpen&&historicalProposalPreview?
  createHistoricalLoadoutDraft(historicalProposalPreview,
   visualReference?.kit??p.loadout,
   visualReference?.wardrobe??previewWardrobe(),
   visualReference?.weapon.weaponConfiguration??
    p.weaponConfiguration??
    issueWeaponPreset(starterWeaponPreset(p.id)).weaponConfiguration):null;
 if(!rig||rig.camoIdentity!==p.id){
  if(rig){
   releaseOperatorPreviewRig(scene,rig,()=>{
    disposeStudioGraphicLighting(rig!.root);
    disposeOperatorStudioToon(rig!.root);
   });
  }
  rig=createOperatorRig(p.id,'blue');
  scene.add(rig.root);
 }
 // Always restore Standard materials before updating authored garments
 // so pose-cavity and camo sync never writes into a stale toon replacement.
 restoreStudioGraphicLighting(rig.root);
 applyOperatorStudioToon(rig.root,0);
 const light=liveLightLabSettings();
 rig.root.userData.fieldworkHeightProfile=light.gradient;
 const issue=issueWeaponPreset(starterWeaponPreset(p.id));
 const configuration=historicalDraft?.weaponConfiguration??
  reference?.weapon.weaponConfiguration??
  p.weaponConfiguration??issue.weaponConfiguration;
 const weapon=visualReference?.weapon.weapon??
  reference?.weapon.weapon??p.weapon??configuration.weapon;
 const armed=!clothesOnly&&showWeapon;
 const virtualKit=historicalDraft?.kit??reference?.kit??packReviewKit(p.loadout);
 const previewEquipment=inspectKit(clothesOnly&&reference?{...virtualKit,secondary:undefined}:virtualKit);
 // Studio carries a representative visible spare bank, never phantom ammo
 // in the live game; preview rig count is capped to actual rig capacity later.
 const sampleMagazines=armed&&previewEquipment.slots.rig!=='rig-none'?
  (['rig','rig','rig'] as const):[];
 const previewLook=inspectWardrobe(historicalDraft?.wardrobe??reference?.wardrobe??displayedLook());
 // Reference outfits use the same physical artwork ownership as the Lab.
 // Sample magazine bodies are unloaded art props, never saved inventory.
 const referenceCarry=reference&&!clothesOnly?quoteUnifiedLoadout({
  kit:previewEquipment,wardrobe:previewLook,
  magazines:weapon==='shotgun'?[]:sampleMagazines.map((_,i)=>({id:'reference-art:'+i,weapon,rounds:0})),
  primaryPart:configuration.build?.parts.magazine
 }):undefined;
 canvas.dataset.referenceCarryFit=referenceCarry?String(referenceCarry.manifest.valid):'not-applicable';
 armedPose={
  x:0,z:0,heading:0,velocity:0,seconds:0,stride:0,
  posture:'stand',injury:0,weapon,reload:0,reloadDuration:0,
  lastDoorAt:-100,lastThrowAt:-100,down:false,surrender:false,
  aiming:false,firing:false,turning:0,deterministic:true,
  handlingOverride:armed?'low':undefined,
  faceStyle:studioUsesVisibleFace(activeCategory)?'quiet':'blank',
  unarmedPreview:!armed,weaponConfiguration:configuration,
  equipment:previewEquipment,
  magazineCarryLocations:referenceCarry?[]:sampleMagazines,
  unifiedCarry:referenceCarry,
  wardrobe:previewLook,
  appearanceSeed:p.appearanceSeed
 };
 poseOperator(rig,armedPose,0);
 canvas.dataset.authoredPack=rig.visualKit.packPreview.active?.style??'none';
 canvas.dataset.packMount=rig.visualKit.packPreview.fit?.mode??'none';
 canvas.dataset.packReviewColor=(rig.colors.get(rig.packMaterial)??rig.packMaterial.color).getHexString();
 canvas.dataset.packReview=String(reviewingPacks());
 // H8 rendering diagnostics: prove the live rig, not just the selector,
 // received the chosen band dye and visible attachment geometry.
 const selectedHelmet=armedPose.wardrobe?.styles.headwear;
 const helmetField=selectedHelmet?
  rig.visualKit.wardrobeHead.helmetField[selectedHelmet]:undefined;
 if(helmetField){
  canvas.dataset.helmetBandHex=helmetField.bandMaterial.color.getHexString();
  canvas.dataset.helmetBandVisible=String(helmetField.modules.band.visible);
  canvas.dataset.helmetBandMeshCount=String(helmetField.modules.band.children.length);
  canvas.dataset.helmetWebbingHex=helmetField.webbingMaterial.color.getHexString();
 }

 // Changing only a lighting option does not invalidate the appearance
 // fingerprint. Explicitly rebake from the neutral baseline in that case.
 if(!String(rig.root.userData.fieldworkHeightRootKey??'')
    .startsWith(light.gradient+':'))
  applyOperatorHeightLighting(rig.root,
   String(rig.root.userData.fieldworkLightingAppearanceKey??'studio'),
   light.gradient);
 if(params.get('operatorLightingAtlas')==='1'){
  // Do not combine unapproved material experiments: atlas has priority.
  const atlasResult=applyStudioSelfShadowAtlases(rig.root);
  canvas.dataset.operatorAtlasBytes=String(atlasResult.bytes);
  canvas.dataset.operatorAtlasCount=String(atlasResult.atlases);
 }else{
  const result=applyStudioGraphicLighting(rig.root,light);
  canvas.dataset.operatorToonBands=String(light.toon);
  canvas.dataset.operatorRimMode=light.rim;
  canvas.dataset.operatorToonMeshes=String(result.meshes);
  canvas.dataset.operatorWeaponMeshes=String(result.weapons);
  canvas.dataset.operatorCelProfile=light.celProfile;
  canvas.dataset.operatorCelLow=String(light.celLow);
  canvas.dataset.operatorCelHigh=String(light.celHigh);
 }
 canvas.dataset.operatorGradient=light.gradient;
 canvas.dataset.operatorShadowColor=light.shadow;
 if(lightingInspectorOutput)
  previewOperatorLightingLayers(rig.root,diagnosticLayers);
 // Diagnostic URL only; built once per rig/head frame. Never a runtime
 // tactical check or persistent cosmetic part.
 if(params.get('helmetAnatomy')==='1'&&
    !rig.headCanonicalFrame.getObjectByName(HELMET_ANATOMY_GUIDE_NAME))
  rig.headCanonicalFrame.add(createHelmetAnatomyGuide());
 studioLighting.invalidateGeometry();
 renderScene();
 canvas.dataset.operatorPreviewMs=
  String(Math.round((performance.now()-previewStart)*10)/10);
 syncArmedPreview();
}
function canEquip(slot:WardrobeSlot,id:string){
 if(slot==='packStyle'&&reviewingPacks())return id==='no-pack'||!!authoredPackStyle(id);
 const p=member();
 if(slot==='armorStyle'&&p?.loadout.slots.backpack==='backpack-panel'&&!supportsDirectPack(id))return false;
 return !!p&&resolvedWardrobe(setWardrobeStyle(current(),slot,id),p.loadout)[slot]===id;
}
function restoreDraft(look:WardrobeOptions,normalized=false){
 const parsed=normalized?look:readWardrobe(look);
 const saved=member()?.wardrobe??initialWardrobe();
 if(JSON.stringify(parsed)===JSON.stringify(saved)){
  edits.delete(selected);dirty.delete(selected);
 }else{edits.set(selected,parsed);dirty.add(selected);}
}
function changeWardrobe(next:WardrobeOptions,options:{helmetDetailsOnly?:boolean}={}){
 if(saveInFlight)return;
 const sheet=materialRoot.closest<HTMLElement>('.studio-sheet');
 const savedScroll=sheet?.scrollTop??0;
 const savedStep=activeStep;
 // Material sections are rebuilt when changing a helmet setting. Remember
 // the exact control to keep keyboard and touch workflows from losing place.
 const focused=document.activeElement instanceof HTMLElement?
  document.activeElement:null;
 const focusInEditor=!!focused&&materialRoot.contains(focused);
 const focusedOption=focusInEditor?focused?.dataset.helmetOption:undefined;
 const focusedGroup=focusInEditor?focused?.closest<HTMLElement>('.material-group'):null;
 const focusedTitle=focusedGroup?.querySelector('.material-heading label')?.textContent;
 const focusedTag=focused?.tagName;
 const oldLook=current();
 const parsed=readWardrobe(next);
 const changedFacewear=parsed.styles.facewear!==oldLook.styles.facewear||
  parsed.d2FaceMode!==oldLook.d2FaceMode;
 if(comparingSaved)comparingSaved=false;
 if(readOnly){say('Appearance is locked during an active campaign operation');return;}
 if(JSON.stringify(parsed)===JSON.stringify(oldLook))return;
 if(dispatchPilotMode&&member()&&
  !dispatchPilotAppearanceAllowed(member()!.wardrobe,parsed,member()!.loadout,
   dispatchStudioReferenceId)){
  say('DISPATCH PILOT · THIS APPEARANCE CHANGE IS NOT OFFERED');return;
 }
 history.set(selected,[...(history.get(selected)??[]).slice(-24),readWardrobe(oldLook)]);
 restoreDraft(parsed,true);
 say(dirty.size+' UNSAVED OPERATOR LOOK'+(dirty.size===1?'':'S'));
 refresh(options);
 activeStep=savedStep;
 applyStudioStep();
 if(focusInEditor){
  let replacement:HTMLElement|undefined;
  if(focusedOption)
   replacement=Array.from(materialRoot.querySelectorAll<HTMLElement>('[data-helmet-option]'))
    .find(node=>node.dataset.helmetOption===focusedOption&&
     node.classList.contains('helmet-option-card'));
  if(!replacement&&focusedTitle&&focusedTag==='SELECT'){
   const section=Array.from(materialRoot.querySelectorAll<HTMLElement>('.material-group'))
    .find(node=>node.querySelector('.material-heading label')?.textContent===focusedTitle);
   replacement=section?.querySelector<HTMLElement>('select')??undefined;
  }
  replacement?.focus({preventScroll:true});
 }
 if(sheet)sheet.scrollTop=savedScroll;
 if(changedFacewear&&activeCategory==='facewear')focusCameraOnCategory('facewear');
}
function chooseStyle(slot:WardrobeSlot,id:string){
 if(slot==='packStyle'&&reviewingPacks()){
  if(!canEquip(slot,id))return;
  packReview=setWardrobeStyle(packReview??previewWardrobe(),slot,id);
  clothesOnly=false;syncGearToggle();refresh();focusCameraOnCategory(slot);
  say('BACKPACK ART PREVIEW · NO INVENTORY OR SAVE CHANGES');return;
 }
 if(comparingSaved){comparingSaved=false;refresh();}
 if(!canEquip(slot,id)){
  say(slot==='armorStyle'?'THIS ARMOR LOOK NEEDS A MATCHING EQUIPPED PROTECTION CLASS':
   slot==='rigStyle'?'THIS RIG LOOK NEEDS A MATCHING EQUIPPED LOAD-BEARING CLASS':
   'This item requires a different equipped kit');return;
 }
 // Re-selecting Ballistic Helmet must not reset an existing mid/high cut.
 if(slot==='headwear'&&id==='ach'&&ballisticHelmetCut(current().styles.headwear))
  return;
 // Preserve ITEM while auditioning different styles; MATERIAL stays optional.
 changeWardrobe(setWardrobeStyle(current(),slot,id));
 applyStudioStep();
}
function undo(){
 comparingSaved=false;
 const stack=history.get(selected)??[],last=stack.pop();
 if(!last)return;
 history.set(selected,stack);
 restoreDraft(last);
 say(dirty.has(selected)?'RESTORED PREVIOUS APPEARANCE · UNSAVED':
  'RESTORED LAST SAVED APPEARANCE');
 refresh();
}
undoButton.addEventListener('click',undo);
const MATERIAL_LABELS=/^(FOOTWEAR COLOR|GLOVES · INDEPENDENT|GLOVE COLOR|SKIN TONE|HAIR COLOR|FACEWEAR FABRIC|MASK BODY|FRAME COLOR|LENS TINT|FABRIC MATERIAL|HEADGEAR FINISH|PASGT SHELL COLOR|PASGT CLOTH COVER|PASGT COVER PATTERN|ACH \/ MICH COVER|ACH \/ MICH SHELL COLOR|FOLIAGE SLITS|COMPATIBLE HEADGEAR PRINTS|GORKA TWO-TONE)/;
function studioSectionKind(node:HTMLElement):'materials'|'details'{
 return node.dataset.studioStep==='materials'?'materials':'details';
}
function applyStudioStep(){
 itemRoot.hidden=identityMode||activeStep!=='items';
 materialRoot.hidden=!identityMode&&activeStep==='items';
 let count=0;
 const children=Array.from(materialRoot.children) as HTMLElement[];
 for(const child of children){
  if(child.id==='studioEmptyStep')continue;
  const show=activeStep!=='items'&&studioSectionKind(child)===activeStep;
  child.hidden=!show;if(show)count++;
 }
 let empty=materialRoot.querySelector<HTMLElement>('#studioEmptyStep');
 if(activeStep!=='items'&&!count){
  if(!empty){
   empty=document.createElement('p');
   empty.id='studioEmptyStep';empty.className='studio-empty-step';
   materialRoot.append(empty);
  }
  empty.textContent=activeStep==='materials'?
   'No additional material choices for this item. Open DETAILS to adjust fit or position.':
   'This item has no additional detail adjustments.';
  empty.hidden=false;
 }else if(empty)empty.hidden=true;
 for(const button of workflowButtons){
  const pressed=button.dataset.studioStep===activeStep;
  button.setAttribute('aria-pressed',String(pressed));
 }
 workflowHint.textContent=activeStep==='items'?
  'Try different items here · open MATERIAL when ready to customize':
  activeStep==='materials'?'Choose a fabric, finish or color · changes preview immediately':
  'Optional fit, wear, and equipment coordination settings';
}
function setStudioStep(step:StudioStep){
 // Hidden thumbnail rendering can be deferred during helmet-detail edits.
 // Catch up only when the player actually returns to the item browser.
 if(step==='items'&&activeStep!=='items'&&
    canvas.dataset.helmetThumbnailsDeferred==='true'&&
    !referenceOpen&&!identityMode){
  const p=member();
  if(p){
   thumbBrowser.setCategory(activeCategory,true);
   thumbBrowser.refresh(packReviewKit(p.loadout),displayedLook(),p.id);
   canvas.dataset.helmetThumbnailsDeferred='false';
  }
 }
 activeStep=step;applyStudioStep();
 if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
  const sheet=materialRoot.closest('.studio-sheet');
  if(sheet instanceof HTMLElement)sheet.scrollTo({top:0,behavior:'smooth'});
 }
}
for(const button of workflowButtons)button.addEventListener('click',()=>{
 setStudioStep(button.dataset.studioStep as StudioStep);
});
function row(label:string,help?:string){
 const g=document.createElement('div');g.className='material-group';
 g.dataset.studioStep=MATERIAL_LABELS.test(label)?'materials':'details';
 const heading=document.createElement('div');heading.className='material-heading';
 const title=document.createElement('label');title.textContent=label;heading.append(title);
 g.append(heading);if(help){const small=document.createElement('small');small.textContent=help;g.append(small);}
 materialRoot.append(g);return g;
}
function makeButton(text:string,active:boolean,action:()=>void){
 const b=document.createElement('button');b.type='button';b.textContent=text;
 b.setAttribute('aria-pressed',String(active));b.disabled=readOnly||comparingSaved||saveInFlight;
 b.addEventListener('click',action);return b;
}
function addSolidSwatches(target:HTMLElement,values:readonly GarmentSolidId[],
 active:GarmentSolidId|null,choose:(id:GarmentSolidId)=>void){
 const grid=document.createElement('div');grid.className='solid-swatches';
 for(const id of sortGarmentSolids(values)){
  const info=GARMENT_SOLID_COLORS[id];
  const b=makeButton(info.label,active===id,()=>choose(id));
  b.className='swatch';b.title=info.label;
  const chip=document.createElement('span');chip.className='swatch-chip';
  chip.style.backgroundColor='#'+info.hex.toString(16).padStart(6,'0');
  b.prepend(chip);grid.append(b);
 }
 target.append(grid);
}
function addCamoSwatches(target:HTMLElement,ids:readonly HeadwearCamoId[],
 active:HeadwearCamoId|null,choose:(id:HeadwearCamoId)=>void,
 context:string,reference?:HeadwearCamoId|null){
 const picker=document.createElement('details');picker.className='studio-camo-picker';
 picker.open=openCamoLibraries.has(context);
 const summary=document.createElement('summary');summary.className='studio-camo-selected';
 const currentSwatch=document.createElement('canvas');
 if(active)paintCamoPreview(currentSwatch,active);
 currentSwatch.setAttribute('aria-hidden','true');
 if(!active)currentSwatch.className='studio-camo-none';
 const name=document.createElement('span');
 name.textContent=active?HEADWEAR_CAMO_RECIPES[active].label:'CHOOSE CAMOUFLAGE';
 const change=document.createElement('strong');change.textContent='CHANGE';
 summary.append(currentSwatch,name,change);picker.append(summary);
 const library=document.createElement('div');library.className='studio-camo-library';
 picker.append(library);target.append(picker);
 const grid=document.createElement('div');grid.className='camo-swatches';
 const cards=new Map<HeadwearCamoId,HTMLDivElement>();
 const state=createCamoBrowseControls(library,'studio:'+context,()=>paint());
 const showResults=createCamoResultSummary(library);
 library.append(grid);
 const paint=()=>{
  if(!picker.open)return;
  grid.replaceChildren();
  const prefs=readCamoBrowserPrefs();
  const ordered=browseCamos(ids,{state,active,reference,prefs});
  showResults(ordered,ids.filter(id=>id!=='splittertarn-31').length,active);
  let section='';
  for(const id of ordered){
   section=appendCamoSectionHeading(grid,
    camoBrowseSection(id,{state,active,reference,prefs}),section);
   let wrap=cards.get(id);
   if(!wrap){
    wrap=document.createElement('div');wrap.className='fw-camo-choice-wrap';
    const b=makeButton(HEADWEAR_CAMO_RECIPES[id].label,active===id,()=>{
     // Refreshing the preview rebuilds the picker. Keep its disclosure open.
     openCamoLibraries.add(context);
     recordCamoRecent(id);choose(id);
    });
    b.className='swatch';
    const canvas=document.createElement('canvas');paintCamoPreview(canvas,id);
    b.prepend(canvas);
    wrap.append(b,createCamoFavoriteButton(id,prefs.favorites.includes(id),
     ()=>paint(),readOnly||comparingSaved||saveInFlight));
    cards.set(id,wrap);
   }
   const star=wrap.querySelector<HTMLButtonElement>('.fw-material-favorite');
   if(star)syncCamoFavoriteButton(star,prefs.favorites.includes(id));
   grid.append(wrap);
  }
  if(!ordered.length){
   const empty=document.createElement('small');
   empty.textContent='No compatible print matches these filters';
   grid.append(empty);
  }
 };
 picker.addEventListener('toggle',()=>{
  if(picker.open){openCamoLibraries.add(context);paint();}
  else openCamoLibraries.delete(context);
 });
 if(picker.open)paint();
}
function renderCuff(host:HTMLElement){
 const w=current(),printed=w.fabricCamo?.top;
 const resolved=resolvedCuffSolid({
  print:printed??null,solid:w.fabricSolids?.top??null,
  override:w.cuffSolid??null,fallback:'olive-drab'});
 const section=row('CUFF / ROLLED FABRIC',
  'AUTO follows the top print or solid. Explicit overrides also affect actual trouser cuffs, not bloused fabric.');
 host.append(section);
 const actions=document.createElement('div');actions.className='material-row';
 actions.append(makeButton('AUTO · '+GARMENT_SOLID_COLORS[resolved].label,
  !w.cuffSolid,()=>changeWardrobe({...current(),cuffSolid:undefined})));
 section.append(actions);
 addSolidSwatches(section,solidChoicesFor('top').filter(x=>x!=='off-white'),
  w.cuffSolid??null,id=>changeWardrobe({...current(),cuffSolid:id}));
}
function addSelect(section:HTMLElement,options:readonly (readonly [string,string])[],
 active:string,onChange:(value:string)=>void){
 const select=document.createElement('select');select.disabled=readOnly;
 for(const [id,title] of options){const option=document.createElement('option');
  option.value=id;option.textContent=title;select.append(option);}
 select.value=active;
 select.addEventListener('change',()=>onChange(select.value));
 section.append(select);
}
function renderIdentityControls(){
 const choices=([['leftShoulder','LEFT SHOULDER'],['rightShoulder','RIGHT SHOULDER'],
  ['chest','CHEST LABEL'],['armband','FIELD ARMBAND']] as const);
 for(const [slot,title] of choices){
  const help=slot==='chest'?
   'Visible on a supported external tactical vest; concealed armor cannot show patches.':
   'Personal customization only; national flags are not automatically authentic for every time and unit.';
  const section=row(title,help);
  const options:readonly (readonly [string,string])[]=[
   ['', 'NONE'],...identityMarkingChoices(slot).map(x=>[x.id,x.label] as const)];
  addSelect(section,options,current().markings?.[slot]??'',
   id=>changeWardrobe({...current(),
    markings:setIdentityMarking(current().markings??{},slot as MarkingSlot,id||null)}));
 }
}
// E2.B: material controls are derived only from these editor inputs.
// Keeping the same DOM on unrelated refreshes preserves the open disclosure,
// focused control, and browser scroll state without a second UI state owner.
let materialRenderKey:string|null=null;

/** The D6 Studio is a real 3D preview, but its Dispatch-specific controls
 * mirror the server-authoritative exact-diff policy. No item/weapon browser.
 */
function renderDispatchPilotControls(){
 const p=member();if(!p)return;
 materialRoot.replaceChildren();
 const help=document.createElement('p');help.className='campaign-note';
 help.textContent='DISPATCH · '+dispatchStudioReferenceId.toUpperCase()+' · Appearance only. Issued helmet, armor, insignia and equipment remain unchanged. Police visors are not modeled.';
 materialRoot.append(help);
 const w=current();
 const field=(label:string,options:readonly (readonly [string,string])[],
  active:string,onChange:(value:string)=>void)=>{
  const host=row(label);host.dataset.studioStep='materials';
  addSelect(host,options,active,onChange);
 };
 field('SKIN TONE',SKIN_TONE_IDS.map(id=>[id,SKIN_TONES[id].label] as const),
  w.skinTone??seededSkinTone(p.appearanceSeed),
  id=>changeWardrobe({...current(),skinTone:id as WardrobeOptions['skinTone']}));
 field('HAIRCUT',HAIR_STYLE_IDS.map(id=>[id,HAIR_STYLES[id].label] as const),
  w.hairStyle??seededHairStyle(p.appearanceSeed),
  id=>changeWardrobe({...current(),hairStyle:id as WardrobeOptions['hairStyle']}));
 field('HAIR COLOR',HAIR_TONE_IDS.map(id=>[id,HAIR_TONES[id].label] as const),
  w.hairTone??seededHairTone(p.appearanceSeed),
  id=>changeWardrobe({...current(),hairTone:id as WardrobeOptions['hairTone']}));
 const colors:readonly (readonly [string,string])[]=dispatchAppearanceSolids(dispatchStudioReferenceId).map(id=>
  [id,GARMENT_SOLID_COLORS[id as keyof typeof GARMENT_SOLID_COLORS].label] as const);
 for(const channel of ['top','trousers'] as const){
  if(w.fabricCamo?.[channel])continue;
  field(channel==='top'?'UNIFORM TOP COLOR':'UNIFORM TROUSER COLOR',
   colors,w.fabricSolids?.[channel]??'black',
   id=>changeWardrobe({...current(),fabricSolids:{
    ...current().fabricSolids,[channel]:id}}));
 }
 field('GLOVE COLOR',colors,w.gloveSolid??'black',
  id=>changeWardrobe({...current(),gloveSolid:
   id as WardrobeOptions['gloveSolid']}));
 const gloves=DISPATCH_GLOVE_STYLES.filter(id=>canEquip('gloves',id)&&
  !!DISPATCH_STARTER_CHOICES[dispatchStudioReferenceId]?.available['wardrobe-style']?.includes(id));
 if(gloves.length>1)field('GLOVE APPEARANCE',
  gloves.map(id=>[id,id==='gloves-field'?'FIELD GLOVES':'NO GLOVES'] as const),
  w.styles.gloves??'gloves-field',
  id=>changeWardrobe(setWardrobeStyle(current(),'gloves',id)));
 field('SLEEVES',(['unrolled','cuffed','rolled'] as const).map(id=>
  [id,id.toUpperCase()] as const),w.sleeveState,
  id=>changeWardrobe({...current(),sleeveState:id as WardrobeOptions['sleeveState']}));
 field('TROUSER HEM',(['unbloused','bloused','cuffed'] as const).map(id=>
  [id,id.toUpperCase()] as const),w.trouserHem,
  id=>changeWardrobe({...current(),trouserHem:id as WardrobeOptions['trouserHem']}));
 applyStudioStep();
}

function renderMaterials(){
 if(dispatchPilotMode){renderDispatchPilotControls();return;}
 const p=member();
 const nextKey=p?JSON.stringify([
  selected,activeCategory,identityMode,readOnly,comparingSaved,saveInFlight,
  current(),p.loadout,p.weapon,p.weaponConfiguration,p.appearanceSeed,reviewingPacks()?packReview:null
 ]):null;
 if(nextKey!==null&&nextKey===materialRenderKey){
  applyStudioStep();return;
 }
 materialRenderKey=nextKey;
 materialRoot.replaceChildren();
 if(identityMode){renderIdentityControls();applyStudioStep();return;}
 if(!p)return;
 if(reviewingPacks()){
  const w=packReviewLook(),outfit=resolvedWardrobe(w,packReviewKit(p.loadout));
  const group=row('FABRIC MATERIAL','Artwork review only. All nine backpacks can be auditioned without changing the equipped kit. The assault panel uses a compatible preview carrier.');
  const update=(next:WardrobeOptions)=>{packReview=next;refresh();};
  group.append(makeButton('USE AUTO MATCH',!w.fabricCamo?.pack&&!w.fabricSolids?.pack,()=>update({...w,fabricCamo:{...w.fabricCamo,pack:undefined},fabricSolids:{...w.fabricSolids,pack:undefined}})));
  addSolidSwatches(group,solidChoicesFor('pack',outfit),w.fabricSolids?.pack??null,id=>update(setWardrobeFabricSolid(w,'pack',id,outfit)));
  const patterns=fabricCamoChoices('pack',outfit);
  if(patterns.length)addCamoSwatches(group,patterns,w.fabricCamo?.pack??null,id=>update(setWardrobeFabricCamo(w,'pack',id,outfit)),'pack-art');
  const assemblyGroup=row('PREVIEW EQUIPMENT','Temporary armor, chest rig and belt choices; nothing is issued or saved.');
  for(const [slot,label] of [['armorStyle','Armor'],['rigStyle','Chest rig'],['beltStyle','Belt']] as const){
   const labelNode=document.createElement('label');labelNode.textContent=label;assemblyGroup.append(labelNode);
   const select=document.createElement('select');select.dataset.packReviewSlot=slot;
   for(const item of WARDROBE_ITEMS.filter(i=>i.slot===slot)){
    const option=document.createElement('option');option.value=item.id;option.textContent=item.name;select.append(option);
   }
   select.value=outfit[slot];select.disabled=readOnly;
   select.addEventListener('change',()=>update(setWardrobeStyle(w,slot,select.value)));assemblyGroup.append(select);
  }
  const mounting=row('PACK MOUNTING','Automatically fitted to the selected equipment.');
  const resolved=equipmentAssembly(outfit.packStyle,outfit.armorStyle,outfit.rigStyle);
  const note=document.createElement('small');note.dataset.packMountStatus=resolved.mode;
  note.textContent=resolved.direct?'DIRECT TO ARMOR':resolved.sharedRig?'SHARED RIG HARNESS':'INDEPENDENT HARNESS';mounting.append(note);
  applyStudioStep();return;
 }
 const w=current(),outfit=resolvedWardrobe(w,p.loadout);
 const item=outfit[activeCategory];
 if(activeCategory==='footwear'&&item!=='bare-feet'){
  const section=row('FOOTWEAR COLOR','Independent curated colorways.');
  addSelect(section,footwearColorChoices(item).map(id=>[id,id.toUpperCase()] as const),footwearColor(canonicalFootwear(item)!,w.footwearColor),id=>changeWardrobe({...current(),footwearColor:id}));
 }
 if(activeCategory==='headset'&&(item==='active-comms'||item==='passive-defenders')){
  const colors=headsetColors(item);
  const color=w.headsetColor&&colors.includes(w.headsetColor)?w.headsetColor:'black';
  addSelect(row('HEADSET SHELL'),colors.map(id=>[id,HEADSET_COLORS[id].label] as const),color,
   id=>changeWardrobe({...current(),headsetColor:id as typeof color}));
  if(item==='active-comms'){
   const rail=headsetRailAvailable(outfit.headwear,w.helmetField);
   addSelect(row('MOUNT',rail?'Choose the band or helmet rails.':'Rail mount requires side rails on a compatible helmet.'),
    rail?[['headband','Headband'],['rail','Helmet rail']]:[['headband','Headband']],rail?w.headsetMount??'headband':'headband',
    id=>changeWardrobe({...current(),headsetMount:id==='rail'?'rail':'headband'}));
  }
 }
 if(activeCategory==='facewear'){
  const identitySwatches=(heading:string,
   values:readonly string[],colorFor:(id:string)=>{label:string;hex:number},
   active:string,select:(id:string)=>void)=>{
   const section=row(heading,'Appearance only; does not change protection, ancestry or gameplay.');
   const grid=document.createElement('div');grid.className='solid-swatches';
   for(const id of values){
    const info=colorFor(id),button=makeButton(info.label,id===active,
     ()=>select(id));
    button.className='swatch';button.title=info.label;
    const chip=document.createElement('span');chip.className='swatch-chip';
    chip.style.backgroundColor='#'+info.hex.toString(16).padStart(6,'0');
    button.prepend(chip);grid.append(button);
   }
   section.append(grid);
  };
  identitySwatches('SKIN TONE',SKIN_TONE_IDS,
   id=>SKIN_TONES[id as keyof typeof SKIN_TONES],
   w.skinTone??seededSkinTone(p.appearanceSeed),
   id=>changeWardrobe({...current(),skinTone:id as keyof typeof SKIN_TONES}));
  const hair=row('HAIRCUT','Hair fits the unchanged head and is hidden beneath incompatible helmets or full balaclavas.');
  addSelect(hair,HAIR_STYLE_IDS.map(id=>[id,HAIR_STYLES[id].label] as const),
   w.hairStyle??seededHairStyle(p.appearanceSeed),
   value=>changeWardrobe({...current(),hairStyle:value as HairStyleId}));
  identitySwatches('HAIR COLOR',HAIR_TONE_IDS,
   id=>HAIR_TONES[id as keyof typeof HAIR_TONES],
   w.hairTone??seededHairTone(p.appearanceSeed),
   id=>changeWardrobe({...current(),hairTone:id as keyof typeof HAIR_TONES}));
  const modes:readonly (readonly [string,string])[]=item==='balaclava-three'?
   [['three-hole','Three openings'],['two-hole','Eyes only']]:
   item==='gaiter'?[['lowered','Neck'],['mouth','Mouth'],['nose','Nose + mouth']]:
   item==='shemagh'?[['draped','Draped'],['face-wrap','Face wrapped'],
     ['head-wrap','Head wrapped']]:
   item==='bandana'?[['raised','Face covered'],['lowered','Neck']]:[];
  if(item==='shemagh'&&outfit.headwear!=='bare'&&w.d2FaceMode==='head-wrap'){
   row('HEAD-WRAP FIT',
    'Head-wrapped fabric needs an uncovered head. A helmet or hat uses face-wrapped fabric instead.');
  }
  if(modes.length){
   const section=row('HOW WORN','One model, multiple fitted wearing positions.');
   addSelect(section,modes,w.d2FaceMode&&modes.some(([id])=>id===w.d2FaceMode)?
    w.d2FaceMode:modes[0][0],
    value=>changeWardrobe({...current(),d2FaceMode:value as NonNullable<WardrobeOptions['d2FaceMode']>}));
  }
  if(isD2Facewear(item)&&['balaclava-one','balaclava-three','balaclava-open',
      'gaiter','shemagh','bandana'].includes(item)){
   const section=row('FACEWEAR FABRIC','Independent textile colors; headwear and uniform colors stay unchanged.');
   const swatches=document.createElement('div');swatches.className='solid-swatches';
   if(item==='shemagh'){
    const selection=resolvedShemaghColor(w.shemaghColor,w.d2FaceSolid);
    for(const id of shemaghPickerColors(selection)){
     const {label}=SHEMAGH_PALETTE[id];
     const b=makeButton(label,selection===id,()=>changeWardrobe({...current(),shemaghColor:id}));
     b.className='swatch';b.title=label;
     b.prepend(createShemaghSwatch(document,id,'swatch-chip shemagh-swatch'));
     swatches.append(b);
    }
   }else for(const id of D2_FACE_SOLIDS){
    const info=D2_FACE_SOLID_COLORS[id];
    const b=makeButton(info.label,w.d2FaceSolid===id,()=>
     changeWardrobe({...current(),d2FaceSolid:id}));
    b.className='swatch';b.title=info.label;
    const chip=document.createElement('span');chip.className='swatch-chip';
    chip.style.backgroundColor='#'+info.hex.toString(16).padStart(6,'0');
    b.prepend(chip);swatches.append(b);
   }
   section.append(swatches);
  }
  if(item==='gas-gp5'&&outfit.headwear!=='bare')
   row('HOOD CLEARANCE','The hood hides the hat/helmet model without changing saved headwear or actual protection.');
  if(item==='half-mask'||item==='respirator-half'){
   const variants:readonly (readonly [string,string])[]=item==='half-mask'?
    [['solid','Hard shell'],['mesh','Mesh-faced']]:
    [['twin-filter','Twin cartridges'],['compact-filter','Compact filter']];
   const wear=row('MASK CONSTRUCTION','Variants belong to the same physical mask family.');
   addSelect(wear,variants,w.d2Accessories?.faceMode??variants[0][0],
    faceMode=>changeWardrobe({...current(),d2Accessories:{
     ...current().d2Accessories,faceMode}}));
  }
  if(['half-mask','respirator-half','gas-gp5','gas-m17',
      'gas-m40','gas-m50'].includes(item)){
   const section=row('MASK BODY','Cosmetic rubber or polymer finish. No in-game filtration bonus.');
   const swatches=document.createElement('div');swatches.className='solid-swatches';
   for(const id of D2_MASK_SOLIDS){
    const info=D2_MASK_COLORS[id];
    const b=makeButton(info.label,(w.d2MaskColor??'black')===id,
     ()=>changeWardrobe({...current(),d2MaskColor:id}));
    b.className='swatch';b.title=info.label;
    const chip=document.createElement('span');chip.className='swatch-chip';
    chip.style.backgroundColor='#'+info.hex.toString(16).padStart(6,'0');
    b.prepend(chip);swatches.append(b);
   }
   section.append(swatches);
  }
 }
 if(activeCategory==='eyewear'&&isD2Eyewear(item)){
  const selected=w.d2Accessories??{};
  const save=(patch:Partial<NonNullable<WardrobeOptions['d2Accessories']>>)=>
   changeWardrobe({...current(),d2Accessories:{...current().d2Accessories,...patch}});
  if(item.startsWith('goggles-')){
   if((w.d2Accessories?.eyePosition??'eyes')==='raised'&&
      ['patrol-cap','boonie'].includes(outfit.headwear))
    row('HEADWEAR CLEARANCE',
     'This brim prevents raised placement. Goggles remain over the eyes until compatible headwear is selected.');
   const worn=row('GOGGLE POSITION',
    'Raised goggles rest on the helmet or forehead when the selected headwear permits it.');
   addSelect(worn,[['eyes','Over eyes'],['raised','Raised'],['neck','Around neck']] as const,
    selected.eyePosition??'eyes',
    eyePosition=>save({eyePosition:eyePosition as NonNullable<NonNullable<WardrobeOptions['d2Accessories']>['eyePosition']>}));
  }
  if(item==='glasses-standard'){
   const shape=row('FRAME SHAPE','One core model with recognizable frame subtypes.');
   addSelect(shape,[['rectangular','Rectangular'],['round','Round'],
     ['heavy-square','Heavy square']] as const,
    selected.eyeMode??'rectangular',eyeMode=>save({eyeMode}));
  }
  const frame=row('FRAME COLOR','Independent plastic or metal finish.');
  const swatches=document.createElement('div');swatches.className='solid-swatches';
  for(const id of D2_FRAME_SOLIDS){
   const info=D2_FRAME_COLORS[id];
   const b=makeButton(info.label,(selected.eyeFrame??'black')===id,
    ()=>save({eyeFrame:id}));
   b.className='swatch';b.title=info.label;
   const chip=document.createElement('span');chip.className='swatch-chip';
   chip.style.backgroundColor='#'+info.hex.toString(16).padStart(6,'0');
   b.prepend(chip);swatches.append(b);
  }
  frame.append(swatches);
  const lens=row('LENS TINT','Tint is a material option, not another glasses model.');
  addSelect(lens,D2_LENS_TINTS.map(id=>[id,D2_LENS_MATERIALS[id].label] as const),
   selected.eyeTint??'clear',eyeTint=>save({eyeTint:eyeTint as NonNullable<NonNullable<WardrobeOptions['d2Accessories']>['eyeTint']>}));
 }
 if(activeCategory==='gloves'){
  const glovesOn=item!=='gloves-none';
  const mode=row('GLOVES · INDEPENDENT',
   'On/off and textile color are cosmetic. Gloves do not inherit shirts, camouflage, or rig colors.');
  const buttons=document.createElement('div');buttons.className='material-tabs';
  buttons.append(makeButton('OFF · BARE HANDS',!glovesOn,
   ()=>changeWardrobe(setWardrobeStyle(current(),'gloves','gloves-none'))));
  buttons.append(makeButton('ON · FIELD GLOVES',glovesOn,
   ()=>changeWardrobe(setWardrobeStyle(current(),'gloves','gloves-field'))));
  mode.append(buttons);
  if(glovesOn){
   const dyes=row('GLOVE COLOR','Separate glove fabric. Changes will not recolor tops, sleeves or trousers.');
   addSolidSwatches(dyes,GLOVE_SOLIDS,w.gloveSolid??'ranger-green',
    id=>changeWardrobe({...current(),gloveSolid:id as WardrobeOptions['gloveSolid']}));
  }
 }
 if(activeCategory==='armorStyle'||activeCategory==='rigStyle'){
  const category=activeCategory==='armorStyle'?'ARMOR SHELL':'LOAD-BEARING RIG';
  row(category+' · APPEARANCE',
   activeCategory==='armorStyle'?
    'Visible armor shapes do not alter protection. '+equipmentKitHint(p.weapon??p.weaponConfiguration?.weapon??'carbine',p.loadout,p.weaponConfiguration)+'. Equip soft or plated armor in the loadout to change protection.':
    'Rig variants only change silhouette and where carried magazines appear. Actual capacity stays in the equipment loadout.');
  const labLink=document.createElement('a');
  labLink.href='./operator-armor-rig-lab.html';
  labLink.textContent='OPEN ARMOR & RIG SILHOUETTE LAB';
  labLink.target='_blank';labLink.rel='noopener noreferrer';
  labLink.className='material-heading';
  materialRoot.append(labLink);
 }

 if(activeCategory==='beltStyle'&&outfit.beltStyle!=='no-belt'){
  const group=row('BELT FINISH','Independent belt and belt-pouch color. Does not change the rig or equipment capacity.');
  const allowed=beltSolidChoices(outfit.beltStyle);
  const active=w.beltSolid&&allowed.includes(w.beltSolid)?w.beltSolid:null;
  group.append(makeButton('MATCH GEAR',!active,()=>changeWardrobe(setWardrobeBeltSolid(current(),outfit.beltStyle,null))));
  addSolidSwatches(group,allowed,active,id=>changeWardrobe(setWardrobeBeltSolid(current(),outfit.beltStyle,id)));
 }
 const channel:FabricCamoChannel|null=
  activeCategory==='top'?'top':activeCategory==='trousers'?'trousers':
  activeCategory==='armorStyle'?'armor':
  activeCategory==='rigStyle'?'gear':
  activeCategory==='packStyle'?'pack':null;
 if(channel){
  const textile=channel==='top'||channel==='trousers'?resolveClothingMaterial(channel,outfit,w):null;
  const choices=fabricCamoChoices(channel,outfit);
  // A saved swatch may belong to a DIFFERENT armor or rig. Preserve it,
  // but display the active cut's iconic color instead of a stale choice.
  const rawPattern=w.fabricCamo?.[channel]??null;
  const pattern=textile?textile.print:rawPattern&&
   choices.includes(rawPattern)?
    rawPattern:null;
  const eligibleSolids=channel==='gear'?
   (outfit.rigStyle==='no-rig'?solidChoicesFor('gear'):
    RIG_VISUAL_TEXTILES[outfit.rigStyle]?.solids??[]):
   channel==='armor'?
   (ARMOR_VISUAL_TEXTILES[outfit.armorStyle]?.solids??[]):
   solidChoicesFor(channel,outfit);
  const rawSolid=w.fabricSolids?.[channel];
  const manualSolid=rawSolid&&
   eligibleSolids.includes(rawSolid)?
    rawSolid:null;
  const iconicSignature=channel==='gear'&&outfit.rigStyle!=='no-rig'?
   rigSignature(outfit.rigStyle):
   channel==='armor'&&outfit.armorStyle!=='armor-bare'?
    armorSignature(outfit.armorStyle):null;
  const flannelActive=channel==='top'&&outfit.top==='button-up-shirt'&&
   !!textile?.specialty;
  const group=row('FABRIC MATERIAL',
   outfit.top==='button-up-shirt'&&channel==='top'?
    'Choose solid, camouflage or woven plaid flannel. Plaid is available only on button-up shirts.':
    'Select a solid or an approved print. Printed material never changes its original artwork.');
  if(channel==='armor'||channel==='gear'||channel==='pack'){
   const automatic=resolveAutomaticGearColors(resolveClothingMaterial('top',outfit,w))[channel];
   const hint=document.createElement('small');
   hint.textContent=iconicSignature?
    'ICONIC DEFAULT: '+(iconicSignature.print?
     HEADWEAR_CAMO_RECIPES[iconicSignature.print].label:
     GARMENT_SOLID_COLORS[iconicSignature.solid].label)+
    ' · Select an available solid or print to override this reference appearance.':
    'AUTO MATCH: '+GARMENT_SOLID_COLORS[automatic].label+
    ' · Based on uniform family. Manual armor, rig and pack choices remain independent.';
   group.append(hint);
   const auto=document.createElement('div');auto.className='material-row';
   auto.append(makeButton(iconicSignature?'RESTORE ICONIC DEFAULT':'USE AUTO MATCH',
    !pattern&&!manualSolid,()=>{
    const now=current();
    changeWardrobe({...now,
     fabricCamo:{...now.fabricCamo,[channel]:undefined},
     fabricSolids:{...now.fabricSolids,[channel]:undefined}});
   }));
   group.append(auto);
  }
  const tabs=document.createElement('div');tabs.className='material-tabs';
  const iconic=!!iconicSignature&&!pattern&&!manualSolid;
  const solidSelected=!pattern&&!iconic&&!textile?.specialty;
  if(iconicSignature)
   tabs.append(makeButton('ICONIC DEFAULT',iconic,()=>{
    const now=current();
    changeWardrobe({...now,
     fabricCamo:{...now.fabricCamo,[channel]:undefined},
     fabricSolids:{...now.fabricSolids,[channel]:undefined}});
   }));
  if(channel==='trousers'&&outfit.trousers==='gorka-trousers')
   tabs.append(makeButton('ORIGINAL · KHAKI / BROWN',!!textile?.specialty,()=>{
    const now=current();
    changeWardrobe({...now,fabricCamo:{...now.fabricCamo,trousers:undefined},
     fabricSolids:{...now.fabricSolids,trousers:undefined}});
   }));
  tabs.append(makeButton('SOLID',solidSelected,()=>{
   const id=textile?.solid??manualSolid??iconicSignature?.solid??
    eligibleSolids[0]??'olive-drab';
   changeWardrobe(setWardrobeFabricSolid(current(),channel,id,outfit));
  }));
  if(choices.length)tabs.append(makeButton('CAMOUFLAGE',!!pattern,()=>{
   if(!pattern){
    const previous=w.lastFabricCamo?.[channel];
    const restored=previous&&choices.includes(previous)?previous:choices[0];
    changeWardrobe(setWardrobeFabricCamo(current(),channel,restored,outfit));
   }
  }));
  if(channel==='top'&&outfit.top==='button-up-shirt'){
   tabs.append(makeButton('FLANNEL',flannelActive,()=>{
    const now=current();
    changeWardrobe({...now,topColorway:flannelActive?now.topColorway:'flannel-rust-red',
     fabricCamo:{...now.fabricCamo,top:undefined},
     fabricSolids:{...now.fabricSolids,top:undefined}});
   }));
  }
  group.append(tabs);
  if(flannelActive){
   const grid=document.createElement('div');grid.className='solid-swatches';
   for(const [id,label] of topColorwayChoices('button-up-shirt')){
    if(!id.startsWith('flannel-'))continue;
    const button=makeButton(label,w.topColorway===id,()=>{
     const now=current();
     changeWardrobe({...now,topColorway:id,
      fabricCamo:{...now.fabricCamo,top:undefined},
      fabricSolids:{...now.fabricSolids,top:undefined}});
    });
    button.className='swatch';button.title=label;
    const chip=document.createElement('span');chip.className='swatch-chip';
    const tex=buttonUpFlannelTexture(id);
    if(tex){
     const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;
     const context=canvas.getContext('2d');
     if(context){
      context.putImageData(new ImageData(new Uint8ClampedArray(tex.image.data),64,64),0,0);
      chip.style.backgroundImage='url('+canvas.toDataURL()+')';
      chip.style.backgroundSize='32px 32px';chip.style.imageRendering='pixelated';
     }
    }
    button.prepend(chip);grid.append(button);
   }
   group.append(grid);
  }else if(pattern&&choices.length){
   addCamoSwatches(group,choices,pattern,id=>
    changeWardrobe(setWardrobeFabricCamo(current(),channel,id,outfit)),
    channel,w.fabricCamo?.top??null);
   const actions=document.createElement('div');actions.className='material-row';
   actions.append(makeButton('↻ REROLL PATTERN',false,()=>
    changeWardrobe(rerollWardrobeFabricCamo(current(),channel,outfit))));
   group.append(actions);
  }else{
   addSolidSwatches(group,eligibleSolids,
    (textile?textile.solid:manualSolid)??null,id=>
     changeWardrobe(setWardrobeFabricSolid(current(),channel,id,outfit)));
  }
  // A matching set is explicitly opt-in: one tap copies only a compatible
  // print or solid, never an item or equipment slot.
  if(channel==='top'||channel==='trousers'){
   const source=channel==='top'?'trousers':'top';
   const sourceTextile=resolveClothingMaterial(source,outfit,w);
   const sourcePrint=sourceTextile.print,sourceSolid=sourceTextile.solid;
   const canCopyPrint=!!sourcePrint&&choices.includes(sourcePrint)&&
    pattern!==sourcePrint;
   const canCopySolid=!sourcePrint&&!!sourceSolid&&
    solidChoicesFor(channel,outfit).includes(sourceSolid)&&
    (pattern!==null||textile?.solid!==sourceSolid);
   if(canCopyPrint||canCopySolid){
    const match=document.createElement('div');match.className='material-row';
    match.append(makeButton('MATCH '+(source==='top'?'TOP':'TROUSER')+
      ' '+(canCopyPrint?'CAMOUFLAGE':'SOLID'),false,()=>{
     if(canCopyPrint&&sourcePrint)
      changeWardrobe(setWardrobeFabricCamo(current(),channel,sourcePrint,outfit));
     else if(canCopySolid&&sourceSolid)
      changeWardrobe(setWardrobeFabricSolid(current(),channel,sourceSolid,outfit));
    }));
    group.append(match);
   }
  }
 }
 if(activeCategory==='headwear'){
  const activeCut=ballisticHelmetCut(item);
  if(activeCut){
   // First HEAD > DETAILS section. Reuse approved ACH/MICH shells and fitted
   // cover/mount profiles; switching does not discard attached options.
   const cutGroup=row('BALLISTIC HELMET CUT',
    'Choose coverage. Covers, colors, and accessories remain selected.');
   cutGroup.classList.add('helmet-cut-section');
   const cards=document.createElement('div');cards.className='helmet-cut-cards';
   const shapes:Record<BallisticHelmetCut,string>={
    full:'M5 10 L12 4 H52 L60 10 V28 H51 V39 H14 V29 H5 Z',
    mid:'M5 10 L12 4 H52 L60 10 V28 H48 V35 H40 V22 H24 V35 H14 V28 H5 Z',
    high:'M5 10 L12 4 H52 L60 10 V28 H48 V22 H17 V28 H5 Z'
   };
   for(const choice of [
    {id:'full',title:'FULL-CUT',hint:'MORE COVERAGE'},
    {id:'mid',title:'MID-CUT',hint:'EAR NOTCH'},
    {id:'high',title:'HIGH-CUT',hint:'OPEN EAR'}
   ] as const){
    const b=makeButton(choice.title,activeCut===choice.id,()=>{
     const before=current();
     changeWardrobe({...before,styles:{...before.styles,
      headwear:BALLISTIC_CUT_SHELL[choice.id]}});
    });
    b.className='helmet-cut-card';b.dataset.helmetCut=choice.id;
    b.setAttribute('aria-label',choice.title+' · '+choice.hint);
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 64 44');
    svg.setAttribute('aria-hidden','true');
    svg.classList.add('helmet-cut-illustration');
    const shell=document.createElementNS('http://www.w3.org/2000/svg','path');
    shell.setAttribute('d',shapes[choice.id]);
    shell.setAttribute('fill','currentColor');svg.append(shell);
    const name=document.createElement('span');
    name.className='helmet-cut-title';name.textContent=choice.title;
    const hint=document.createElement('small');
    hint.className='helmet-cut-caption';hint.textContent=choice.hint;
    b.replaceChildren(svg,name,hint);cards.append(b);
   }
   cutGroup.append(cards);
  }
  row('HEADWEAR APPEARANCE',
   'Choose headwear in ITEMS. Shell cut and accessories are cosmetic; equipped protection is unchanged.');
  const helmetShell=item;
  const resolvedHelmet=resolveEffectiveHelmetAppearance({
   shell:helmetShell,helmetSetup:w.helmetSetup,helmetField:w.helmetField,
   pasgtDetails:w.pasgtDetails,headwearCamo:w.headwearCamo,
   headset:w.styles.headset,eyewear:w.styles.eyewear,facewear:w.styles.facewear
  });
  const simpleAchMich=['ach','mich-2001','mich-2002'].includes(helmetShell);
  if(simpleAchMich){
   const shellCover=resolvedHelmet.cover;
   const coverRow=row('ACH / MICH COVER',
    'One fitted fabric cover or an exposed painted shell. No legacy setup variants.');
   addSelect(coverRow,[['none','BARE SHELL'],['fitted','COVER']] as const,
    shellCover?'fitted':'none',v=>changeWardrobe({
     ...current(),helmetSetup:readHelmetSetup({
      ...current().helmetSetup,cover:v
     })
    }));
  }
  const solids=headwearColorChoices(item);
  const prints=headwearCamoChoices(item);
  const group=row(item==='pasgt'?'PASGT SHELL COLOR':
   simpleAchMich?'ACH / MICH SHELL COLOR':'HEADGEAR FINISH',
   item==='pasgt'||simpleAchMich?
    'Painted composite shell finish — remains selected underneath the fabric cover.':
    'Select an appropriate solid shell/fabric or approved cover print.');
  if(solids.length){
   const grid=document.createElement('div');grid.className='solid-swatches';
   for(const id of sortHeadwearSolids(solids)){
    const info=HEADWEAR_SOLID_COLORS[id];
    const b=makeButton(info.label,(item==='pasgt'||simpleAchMich||!w.headwearCamo)&&
     (w.headwearColor??solids[0])===id,()=>changeWardrobe({
      ...current(),headwearColor:id,
      // PASGT shell paint and textile cover print are independent channels.
      headwearCamo:item==='pasgt'||simpleAchMich?current().headwearCamo:undefined}));
    b.className='swatch';const chip=document.createElement('span');
    chip.className='swatch-chip';
    chip.style.backgroundColor='#'+info.hex.toString(16).padStart(6,'0');
    b.prepend(chip);grid.append(b);
   }group.append(grid);
  }
  if(item==='pasgt'){
   const details=resolvedHelmet.pasgt??readPasgtDetails(w.pasgtDetails,w.helmetSetup);
   const updateCover=(covered:boolean)=>changeWardrobe({
    ...current(),helmetSetup:readHelmetSetup({
     ...current().helmetSetup,cover:covered?'fitted':'none'
    })
   });
   const coverRow=row('PASGT CLOTH COVER',
    'One fitted cover. NO COVER exposes painted composite, never camouflaged shell.');
   addSelect(coverRow,[['none','NO COVER'],['fitted','COVER']] as const,
    resolvedHelmet.cover?'fitted':'none',id=>updateCover(id==='fitted'));
   if(resolvedHelmet.cover){
    const slitRow=row('FOLIAGE SLITS',
     'Simple fabric cuts for leaves or scrim, not protruding sewn loops.');
    if(pasgtConcealmentRequiresSlits(details.concealment)){
     const explanation=document.createElement('small');
     explanation.textContent='ON · REQUIRED BY '+details.concealment.toUpperCase();
     slitRow.append(explanation);
    }else{
     addSelect(slitRow,[['off','NO SLITS'],['on','FOLIAGE SLITS']] as const,
      details.slits?'on':'off',v=>changeWardrobe(
       editPasgtFieldDress(current(),{slits:v==='on'}),{helmetDetailsOnly:true}));
    }
    if(prints.length){
     const printRow=row('PASGT COVER PATTERN',
      'Printed textile only. The helmet shell keeps its own solid color.');
     addCamoSwatches(printRow,prints,w.headwearCamo??null,id=>
      changeWardrobe({...current(),headwearCamo:id,
       headwearCamoRoll:w.headwearCamo===id?
        nextHeadwearCamoRoll(w.headwearCamoRoll):0}),
      'pasgt-cover',w.fabricCamo?.top??null);
    }
   }
   const bandRow=row('PASGT HELMET BAND',
    'A broad, surface-fitted elastic strip above the brow and around the rear skirt.');
   const netForcesBand=resolvedHelmet.cover&&details.concealment==='net';
   if(netForcesBand){
    const explanation=document.createElement('small');
    explanation.textContent='ON · REQUIRED TO SECURE NET';
    bandRow.append(explanation);
   }else addSelect(bandRow,PASGT_BANDS.map(id=>[
    id,id==='none'?'NONE':'ELASTIC BAND'] as const),
    details.band,id=>changeWardrobe(editPasgtFieldDress(current(),
      {band:id as typeof details.band}),{helmetDetailsOnly:true}));
   if(resolvedHelmet.cover){
    const concealRow=row('PASGT CONCEALMENT',
     'Foliage and scrim require slits; net automatically secures under the elastic band.');
    addSelect(concealRow,PASGT_CONCEALMENTS.filter(id=>
     ['none','scrim','net','foliage'].includes(id)).map(id=>
     [id,id.toUpperCase()] as const),
     details.concealment.startsWith('foliage')?'foliage':details.concealment,
     id=>changeWardrobe(editPasgtFieldDress(current(),
      {concealment:id as typeof details.concealment}),{helmetDetailsOnly:true}));
   }
  }
  if(['ach','mich-2001','mich-2002','pasgt'].includes(helmetShell)){
   const historical=helmetShell==='pasgt';
   const currentField=readHelmetField(w.helmetField);
   const fieldCovered=resolvedHelmet.cover;
   const effective=resolvedHelmet.field;
   const changeField=(changes:Partial<HelmetFieldOptions>)=>
    changeWardrobe(editHelmetFieldPreferences(current(),helmetShell,changes),
      {helmetDetailsOnly:true});
   const picker=(title:string,key:'bandColor'|'webbingColor',
    help:string)=>{
    const section=row(title,help);
    addSelect(section,HELMET_FIELD_COLORS.map(c=>[c,
     c==='auto'?'AUTO · PERIOD / SHELL':c==='match'?'MATCH SHELL':
     c==='olive'?'OLIVE / RANGER GREEN':c==='tan'?'TAN / COYOTE':'BLACK'] as const),
     currentField[key],value=>changeField({[key]:value}));
   };
   const toggle=(section:HTMLElement,key:keyof HelmetFieldOptions,
    title:string,glyph:string,availability=true)=>{
    const control=helmetFieldControlState(key,currentField,effective,
     resolvedHelmet.availability[key],availability);
    const b=makeButton(title,control.pressed,()=>
     changeField({[key]:currentField[key]!==true}));
    b.classList.add('helmet-option-card');
    b.dataset.helmetOption=key;
    b.dataset.helmetOptionState=control.status;
    b.disabled=b.disabled||control.disabled;
    const icon=document.createElement('span');icon.className='helmet-option-glyph';
    icon.textContent=glyph;icon.setAttribute('aria-hidden','true');
    b.prepend(icon);
    if(control.note){
     if(control.status==='saved-inactive')
      b.classList.add('helmet-option-saved-inactive');
     if(control.status==='unavailable')
      b.classList.add('helmet-option-unavailable');
     b.setAttribute('aria-label',title+' — '+control.note);
     const note=document.createElement('small');
     note.className='helmet-option-requirement';note.textContent=control.note;
     b.append(note);
    }
    section.append(b);
    // Recovery actions change only explicitly requested cosmetic mounting.
    // Never clear a saved device or steal a slot from another accessory.
    if((control.status==='saved-inactive'||control.status==='unavailable')&&
       !readOnly&&!comparingSaved&&!saveInFlight){
     const repair=helmetPrerequisiteAction(key,currentField,effective);
     if(repair){
      const action=document.createElement('button');
      action.type='button';action.className='helmet-prerequisite-action';
      action.dataset.helmetOption=key;
      action.textContent=repair.label;
      action.setAttribute('aria-label',repair.label+' for '+title);
      action.addEventListener('click',()=>changeField(repair.changes));
      section.append(action);
     }
    }
   };
   const rowOf=(title:string,help:string)=>{
     const group=row(title,help);
     group.classList.add('helmet-field-section');
     // Phone-sized editor: show one-line titles; reveal the long guidance
     // only when requested. Preserve the help text for accessible controls.
     const heading=group.querySelector<HTMLElement>('.material-heading');
     const guidance=group.querySelector<HTMLElement>('small');
     if(heading&&guidance){
      const info=document.createElement('button');
      info.type='button';info.className='helmet-field-help';
      info.textContent='?';info.setAttribute('aria-label','About '+title);
      const expanded=expandedHelmetHelp.has(title);
      info.setAttribute('aria-expanded',String(expanded));
      info.addEventListener('click',()=>{
       const open=info.getAttribute('aria-expanded')!=='true';
       info.setAttribute('aria-expanded',String(open));
       if(open)expandedHelmetHelp.add(title);
       else expandedHelmetHelp.delete(title);
       guidance.hidden=!open;
      });
      guidance.hidden=!expanded;heading.append(info);
     }
     return group;
    };
   // PASGT's historical band and concealment are edited above once,
   // not duplicated as a competing generic field-control row.
   if(!historical){
    const band=rowOf('FIELD RETAINING BAND',
     'One low-profile elastic band over the helmet cover or painted shell.');
    toggle(band,'band','ELASTIC BAND','▰');
    if(currentField.band||currentField.concealment==='net')
     picker('BAND COLOR','bandColor',
      'Auto uses period-appropriate webbing; Match follows shell paint; override stays saved.');
    const foliage=rowOf('FIELD CONCEALMENT',
     'Choices without a fitted cover remain saved and reactivate when the cover returns.');
    addSelect(foliage,HELMET_FIELD_CONCEALMENT.map(c=>
     [c,c.toUpperCase()] as const),
     currentField.concealment,v=>changeField({
      concealment:v as HelmetFieldOptions['concealment']}));
    if(currentField.concealment!==effective.concealment){
     const note=document.createElement('small');
     note.className='helmet-option-requirement';
     note.textContent='SAVED · INACTIVE · Requires fitted fabric cover';
     foliage.append(note);
    }
   }
   const retention=rowOf('CHINSTRAP & RIDE',
    'Unfastened exposes long loose webbing and buckles; the shell can be level or slightly tilted.');
   toggle(retention,'fastened','FASTENED','⌁');
   addSelect(retention,HELMET_FIELD_TILTS.map(c=>[c,c.toUpperCase()] as const),
    currentField.tilt,v=>changeField({tilt:v as HelmetFieldOptions['tilt']}));
   picker('RETENTION WEBBING COLOR','webbingColor',
    'Auto matches period/shell family. Choose olive, tan or black to override.');
   const structure=rowOf('HELMET STRUCTURE',
    historical?'Original PASGT retains its deep shell and strap-on NVG bracket. Rails, bungees, Velcro and electronics are optional later RETROFITS, not standard issue.':
    'Independent modular mounting pieces; none change real equipment or protection.');
   toggle(structure,'shroud','NVG SHROUD','▣');
   toggle(structure,'rails',historical?'RETROFIT SIDE RAILS':'SIDE RAILS','▤');
   toggle(structure,'bungees','BUNGEES','⌢',
    currentField.rails&&currentField.shroud);
   toggle(structure,'velcro','VELCRO PANELS','▦');
   const eyewear=rowOf('GOGGLE STOWAGE',
    'On eyes, strapped over the helmet brow, or rear-stowed. The sleeve is visible only when stowed.');
   addSelect(eyewear,HELMET_FIELD_GOGGLES.map(c=>[c,
    c==='none'?'NONE':c==='eyes'?'ON EYES':c==='front'?'FRONT STOWED':'REAR STOWED'] as const),
    currentField.goggles,v=>changeField({goggles:v as HelmetFieldOptions['goggles']}));
   if(currentField.goggles==='front'||currentField.goggles==='rear')
    toggle(eyewear,'goggleSleeve','FABRIC SLEEVE','▥');
   const addons=rowOf('HELMET ADD-ONS',
    historical?'Optional modernized PASGT field accessories: rail-mounted devices require retrofit rails; rear pouches and adhesive tabs are late additions.':
    'Equipment uses actual mount slots: rear carriers and rail hardware can conflict.');
   toggle(addons,'strobe','IR STROBE','✦');
   toggle(addons,'counterweight','COUNTERWEIGHT','▣',
    currentField.goggles!=='rear');
   toggle(addons,'battery','BATTERY PACK','▥',
    !historical&&currentField.goggles!=='rear');
   toggle(addons,'light','HELMET LIGHT','◉',currentField.rails);
   toggle(addons,'camera','CAMERA','◈',currentField.rails);
   toggle(addons,'chemlight','CHEMLIGHT · TOP REAR','│',
    historical||!effective.strobe);
   toggle(addons,'patches','PATCH / IDENTIFIER','▤',
    historical||fieldCovered||currentField.velcro);
   const sidePicker=(title:string,key:'cameraSide'|'lightSide'|'chemlightSide',
    help:string)=>{
    const section=rowOf(title,help);
    addSelect(section,HELMET_FIELD_SIDES.map(c=>
     [c,c==='left'?'LEFT SIDE':'RIGHT SIDE'] as const),
     currentField[key],v=>changeField({[key]:v}));
   };
   if(currentField.camera)
    sidePicker('CAMERA MOUNT','cameraSide',
     'Forward-facing camera on the left or right helmet side.');
   if(currentField.light)
    sidePicker('HELMET LIGHT MOUNT','lightSide',
     'Clip the forward-facing task light to the left or right rail.');
   // Controls already show actionable prerequisites inline. Keep only
   // non-toggle issues here rather than repeating the entire warning list.
   const compatibility=resolvedHelmet.feedback.filter(x=>
    x.key==='concealment'||x.key==='cover');
   if(compatibility.length){
    const fit=rowOf('MOUNT COMPATIBILITY',
     'Stored options are preserved, but incompatible hardware is hidden until its mount is free.');
    const note=document.createElement('small');
    note.className='helmet-compatibility-notice';
    note.textContent=compatibility.map(x=>
     x.status==='required'?x.reason:x.key.toUpperCase()+': '+x.reason).join(' · ');
    fit.append(note);
   }
   // No side picker: the modern chemlight is retained at the crown-rear.
  }
  if(item==='ddr-m56'){
   const details=row('M56 STEEL SHELL','Historical exterior details on the same flared shell.');
   addSelect(details,M56_DETAILS.map(id=>[id,id.toUpperCase()] as const),
    w.m56Details??'late-smooth',id=>changeWardrobe({...current(),
     m56Details:id as WardrobeOptions['m56Details']}));
   const net=row('M56 HELMET NET','Coarse period textile overlay; does not recolor the painted steel.');
   addSelect(net,M56_NETS.map(id=>[id,id.toUpperCase()] as const),
    w.m56Net??'none',id=>changeWardrobe({...current(),
     m56Net:id as WardrobeOptions['m56Net']}));
  }
  if(item==='soviet-steel'){
   const strap=row('SSh-40 CHINSTRAP',
    'Period two-piece Soviet canvas webbing and slip buckle, attached at the shell sides. Concealed for bulky facewear; your choice is saved.');
   addSelect(strap,[['fastened','FASTENED'],['unfastened','UNFASTENED']] as const,
    w.ssh40Chinstrap??'fastened',value=>changeWardrobe({...current(),
     ssh40Chinstrap:value as WardrobeOptions['ssh40Chinstrap']}));
  }
  if(item==='m1-steel'){
   const strap=row('M1 CHINSTRAP',
    'Historical two-piece webbing. The fastening is concealed for bulky masks; the selection is retained.');
   addSelect(strap,[['fastened','FASTENED'],['unfastened','UNFASTENED']] as const,
    w.m1Chinstrap??'fastened',value=>changeWardrobe({...current(),
     m1Chinstrap:value as WardrobeOptions['m1Chinstrap']}));
   const panel=row('M1 HELMET COVER',
    'A separate cloth layer over the steel shell. The rolled metal rim stays visible.');
   addSelect(panel,HELMET_COVER_STYLES.map(id=>[id,
    id==='none'?'BARE PAINTED STEEL':id==='fitted'?'FITTED COVER':'LOOSE COVER'] as const),
    w.helmetCover??'none',value=>changeWardrobe({...current(),
     helmetCover:value as WardrobeOptions['helmetCover']}));
   const hasCover=w.helmetCover&&w.helmetCover!=='none';
   if(hasCover){
    const available=helmetCoverChoices(item);
    const fabric=row('M1 COVER CAMOUFLAGE',
     'Fabric print only; the painted steel remains independent.');
    addCamoSwatches(fabric,available,w.helmetCoverCamo??null,id=>
     changeWardrobe({...current(),helmetCoverCamo:id}),
     'm1-cover',w.fabricCamo?.top??null);
   }
   const band=row('M1 RETAINING BAND',
    'Fits the bare steel bowl or selected cover. Never changes armor.');
   addSelect(band,HELMET_BANDS.map(x=>[x,x.toUpperCase()] as const),
    w.helmetBand??'none',value=>changeWardrobe({...current(),
     helmetBand:value as WardrobeOptions['helmetBand']}));
   const net=row('M1 COARSE NETTING',
    'Follows the crown on bare or covered steel.');
   addSelect(net,HELMET_NET_STYLES.map(x=>[x,x.toUpperCase()] as const),
    w.helmetNet??'none',value=>changeWardrobe({...current(),
     helmetNet:value as WardrobeOptions['helmetNet']}));
   const scrim=row('M1 SCRIM',
    'Needs a retaining band or net. Your saved selection remains when both are removed.');
   addSelect(scrim,HELMET_SCRIM_STYLES.map(x=>[x,x.toUpperCase()] as const),
    w.helmetScrim??'none',value=>changeWardrobe({...current(),
     helmetScrim:value as WardrobeOptions['helmetScrim']}));
   if(w.helmetScrim&&w.helmetScrim!=='none'&&
      (!w.helmetBand||w.helmetBand==='none')&&
      (!w.helmetNet||w.helmetNet==='none')){
    const note=document.createElement('small');
    note.textContent='SAVED · INACTIVE · Add a band or net to secure scrim';
    note.className='helmet-option-requirement';scrim.append(note);
   }

  }
  if(item==='beret'){
   const drape=row('BERET DRAPE','One asymmetric wool silhouette, mirrored without adding a separate hat.');
   addSelect(drape,[['right','RIGHT DRAPE'],['left','LEFT DRAPE']] as const,
    w.beretDrape??'right',value=>changeWardrobe({...current(),
     beretDrape:value as 'left'|'right'}));
  }
  if(prints.length&&item!=='pasgt'&&(!simpleAchMich||
    resolveHelmetSetup(helmetShell,w.helmetSetup,{hasLegacyPrint:!!w.headwearCamo}).setup.cover!=='none')){
   const printRow=row(simpleAchMich?'ACH / MICH COVER CAMOUFLAGE':
    'COMPATIBLE HEADGEAR PRINTS',simpleAchMich?
    'Only the fabric receives camouflage; the painted shell remains solid.':undefined);
   if(simpleAchMich){
    const base=document.createElement('div');base.className='material-row';
    base.append(makeButton('PLAIN FABRIC',!w.headwearCamo,()=>changeWardrobe({
     ...current(),headwearCamo:undefined
    })));
    printRow.append(base);
   }
   addCamoSwatches(printRow,prints,w.headwearCamo??null,id=>
    changeWardrobe({...current(),headwearCamo:id,
     // An H1 helmet print always belongs to a physical cover, not bare resin.
     helmetSetup:isH1ModernHelmet(helmetShell)?readHelmetSetup({
      ...current().helmetSetup,cover:'fitted'}):
      current().helmetSetup,
     headwearCamoRoll:
      w.headwearCamo===id?nextHeadwearCamoRoll(w.headwearCamoRoll):0}),
    'headwear',w.fabricCamo?.top??null);
  }
 }
 if(activeCategory==='rigStyle'&&item==='m1956-lce'){
  const load=row('M1956 CANVAS FIELD LOAD',
   'H-suspenders and period canvas equipment. Appearance only; supplies and magazine counts remain authoritative.');
  addSelect(load,M1956_VARIANTS.map(id=>[id,id.toUpperCase()] as const),
   w.m1956Variant??'late',id=>
    changeWardrobe({...current(),m1956Variant:id as M1956Variant}));
 }
 if(activeCategory==='rigStyle'&&item==='alice-lc2'){
  const load=row('ALICE FIELD LOAD',
   'Visual pouch arrangement only. No extra ammunition, water or carrying capacity.');
  addSelect(load,ALICE_LC2_LOADS.map(id=>[id,id.toUpperCase()] as const),
   w.aliceLoad??'standard',id=>changeWardrobe({...current(),aliceLoad:id as AliceLc2Load}));
 }
 if(activeCategory==='rigStyle'&&item!=='no-rig'&&
  rigColorAssembly(item).detachablePouches){
  row('POUCH FABRIC',w.pouchSolid?
   'Advanced pouch-only fabric override: '+GARMENT_SOLID_COLORS[w.pouchSolid].label:
   'AUTO · Match rig material, including original camouflage and cut position.');
  const advanced=document.createElement('details');
  advanced.className='material-group';advanced.open=advancedPouchOpen;
  const summary=document.createElement('summary');
  summary.textContent='ADVANCED POUCH COLOR';advanced.append(summary);
  advanced.addEventListener('toggle',()=>{advancedPouchOpen=advanced.open;});
  const actions=document.createElement('div');actions.className='material-row';
  actions.append(makeButton('AUTO · MATCH RIG',!w.pouchSolid,()=>
   changeWardrobe({...current(),pouchSolid:undefined})));
  advanced.append(actions);
  addSolidSwatches(advanced,
   RIG_VISUAL_TEXTILES[item]?.solids??solidChoicesFor('gear'),
   w.pouchSolid??null,
   id=>changeWardrobe({...current(),pouchSolid:id}));
  materialRoot.append(advanced);
 }
 if(activeCategory==='rigStyle'&&item!=='no-rig'&&
  rigColorAssembly(item).replaceableHarness){
  row('HARNESS / WEBBING',w.strapSolid?
   'REPLACEABLE HARNESS: '+GARMENT_SOLID_COLORS[w.strapSolid].label:
   'AUTO · Match rig, with plain webbing when historically appropriate.');
  const advanced=document.createElement('details');
  advanced.className='material-group';
  const summary=document.createElement('summary');
  summary.textContent='ADVANCED HARNESS COLOR';advanced.append(summary);
  const actions=document.createElement('div');actions.className='material-row';
  actions.append(makeButton('AUTO · MATCH RIG',!w.strapSolid,()=>
   changeWardrobe({...current(),strapSolid:undefined})));
  advanced.append(actions);
  addSolidSwatches(advanced,
   RIG_VISUAL_TEXTILES[item]?.solids??solidChoicesFor('gear'),
   w.strapSolid??null,id=>changeWardrobe({...current(),strapSolid:id}));
  materialRoot.append(advanced);
 }
 if(activeCategory==='top'){
  const suggested=suggestOutfitEquipmentSolids(w,outfit,'coordinated');
  const section=row('OUTFIT COLOR COORDINATION',
   'Optional equipment palettes · only manufactured, compatible colors. Manual choices remain untouched unless you explicitly replace them.');
  if(suggested.length){
   const detail=document.createElement('small');
   detail.textContent=suggested.map(x=>x.channel.toUpperCase()+': '+
    GARMENT_SOLID_COLORS[x.color].label).join(' · ');
   section.append(detail);
   const actions=document.createElement('div');actions.className='material-row';
   actions.append(makeButton('FILL UNSET EQUIPMENT COLORS',false,()=>
    changeWardrobe(coordinateOutfit(current(),outfit,{
     profile:'coordinated',scope:'unset'}))));
   actions.append(makeButton('APPLY COORDINATED PALETTE',false,()=>
    changeWardrobe(coordinateOutfit(current(),outfit,{
     profile:'coordinated',scope:'replace'}))));
   actions.append(makeButton('AUTHENTIC EQUIPMENT FINISHES',false,()=>
    changeWardrobe(coordinateOutfit(current(),outfit,{
     profile:'authentic',scope:'replace'}))));
   if(w.fabricCamo?.top&&headwearCamoChoices(outfit.headwear).includes(w.fabricCamo.top))
    actions.append(makeButton('MATCH HELMET COVER',false,()=>
     changeWardrobe(coordinateOutfit(current(),outfit,{
      profile:'coordinated',scope:'replace',headwear:outfit.headwear,
      matchHeadwearPrint:true}))));
   section.append(actions);
  }
  // Combat knit and smock solids are controlled by their actual material
  // swatches above, never a second competing color dropdown. Keep the
  // Gorka's purpose-built TWO-TONE family options as its one exception.
  // Flannel is a first-class material tab above, not a second dropdown
  // buried under advanced color and sleeve controls.
  const special=item==='gorka-jacket'?topColorwayChoices(item):[];
  if(special.length){
   const section=row(item==='button-up-shirt'?'BUTTON-UP FLANNEL / PLAID':
    'GORKA TWO-TONE / REINFORCEMENTS');
   const textile=resolveClothingMaterial('top',outfit,w);
   const choices=textile.specialty?special:[['custom','Custom fabric'] as const,...special];
   addSelect(section,choices,textile.specialty?textile.colorway:'custom',
    value=>{if(value!=='custom')changeWardrobe(setWardrobeTopColorway(current(),item,value));});
  }
  const editableUpper=['bdu-shirt','acu-shirt','combat-shirt','smock-jacket','gorka-jacket','button-up-shirt'].includes(item);
  if(editableUpper){
   const autoFold=resolvedCuffSolid({...resolveClothingMaterial('top',outfit,w),
    override:w.cuffSolid&&sleeveCuffChoices(outfit).includes(w.cuffSolid)?w.cuffSolid:undefined,fallback:'olive-drab'});
   row('ROLLED / CUFF FABRIC',
    (w.cuffSolid?'Advanced override: ':'Automatically matched: ')+
     GARMENT_SOLID_COLORS[autoFold].label);
  }
  if(item==='combat-shirt'){
   const autoKnit=resolvedCombatKnitSolid({...resolveClothingMaterial('top',outfit,w),
    override:w.knitSolid&&solidChoicesFor('top',outfit).includes(w.knitSolid)?w.knitSolid:undefined,fallback:'khaki'});
   row('COMBAT-SHIRT KNIT · TORSO + COLLAR',
    (w.knitSolid?'Advanced override: ':'Automatically matched: ')+
     GARMENT_SOLID_COLORS[autoKnit].label);
  }
  // Auto pairing is the normal experience. Keep manual swatches available
  // to specialists without putting a second color picker in the main flow.
  if(editableUpper){
   const advanced=document.createElement('details');
   advanced.className='material-group';
   advanced.open=advancedFabricColorsOpen;
   const summary=document.createElement('summary');
   summary.textContent='ADVANCED COLOR OVERRIDES';
   advanced.append(summary);
   advanced.addEventListener('toggle',()=>{
    advancedFabricColorsOpen=advanced.open;
   });
   materialRoot.append(advanced);
   if(item==='combat-shirt'){
    const section=row('COMBAT-SHIRT KNIT OVERRIDE');
    advanced.append(section);
    const actions=document.createElement('div');
    actions.className='material-row';
    actions.append(makeButton('AUTO',!w.knitSolid,()=>
     changeWardrobe({...current(),knitSolid:undefined})));
    section.append(actions);
    addSolidSwatches(section,solidChoicesFor('top'),w.knitSolid??null,
     id=>changeWardrobe({...current(),knitSolid:id}));
   }
   renderCuff(advanced);
  }
  const sleeves=sleeveStateOptions(item);
  if(sleeves.length>1){
   const section=row('SLEEVE FINISH');
   addSelect(section,sleeves.map(id=>[id,id==='unrolled'?'FULL LENGTH':
    id==='cuffed'?'WRIST CUFF':id==='short'?'SHORT SLEEVES':'ROLLED ABOVE ELBOW']),
    w.sleeveState,value=>changeWardrobe({...current(),sleeveState:
     value as WardrobeOptions['sleeveState']}));
  }
 }
 if(activeCategory==='trousers'){
  const section=row('TROUSER HEM');
  const options=trouserHemOptions(item,outfit.footwear);
  addSelect(section,options.map(x=>[x,x.toUpperCase()]),resolveFootwearHem(item,outfit.footwear,w.trouserHem),
   value=>changeWardrobe({...current(),trouserHem:
    value as WardrobeOptions['trouserHem']}));
 }
 if(!materialRoot.children.length){
  const hint=document.createElement('small');hint.textContent=
   'This item has no additional appearance material controls.';materialRoot.append(hint);
 }
 applyStudioStep();
}
/** Six primary categories replace the old fourteen-tab strip.
 * Subslots are an intentional second step only where needed. */
const categoryGroups:readonly {label:string;slots:readonly WardrobeSlot[]}[]=[
 {label:'HEAD',slots:['headwear','facewear','eyewear','headset']},
 {label:'TOPS',slots:['top']},
 {label:'LEGS',slots:['trousers','footwear']},
 {label:'ARMOR',slots:['armorStyle']},
 {label:'GEAR',slots:['rigStyle','beltStyle','packStyle']},
 {label:'DETAILS',slots:['gloves','knees','wrist']}
];
const categoryGroup=()=>categoryGroups.find(group=>
 group.slots.includes(activeCategory))??categoryGroups[1];
function selectCategory(slot:WardrobeSlot){
 identityMode=false;
 if(slot!==activeCategory)packReview=null;
 activeCategory=slot;activeStep='items';
 if(referenceOpen){referenceOpen=false;referenceBrowser.hide();}
 // Look at the cloth unobscured for garments, but show all available
 // headgear/armor/gear when browsing those categories.
 clothesOnly=studioUsesClothesOnly(slot);
 comparingSaved=false;syncGearToggle();refresh();
 focusCameraOnCategory(slot);
}
// E2.B2: persistent category controls across material and preview edits.
const categoryButtons=new Map<string,HTMLButtonElement>();
const subcategoryButtons=new Map<string,HTMLButtonElement>();
let mountedCategoryGroup:string|null=null;
const referenceCategoryButton=document.createElement('button');
referenceCategoryButton.type='button';referenceCategoryButton.textContent='REFERENCES';
referenceCategoryButton.addEventListener('click',()=>openReferenceBrowser());
function renderCategories(){
 if(dispatchPilotMode){
  categories.replaceChildren();subcategories.replaceChildren();
  categoryButtons.clear();subcategoryButtons.clear();mountedCategoryGroup=null;
  return;
 }
 if(!categoryButtons.size){
  categories.append(referenceCategoryButton);
  for(const group of categoryGroups){
   const button=makeButton(group.label,group.slots.includes(activeCategory),()=>
    selectCategory(group.slots[0]));
   button.setAttribute('aria-label','Customize '+group.label.toLowerCase());
   categoryButtons.set(group.label,button);categories.append(button);
  }
 }
 const referencePressed=String(referenceOpen);
 if(referenceCategoryButton.getAttribute('aria-pressed')!==referencePressed)
  referenceCategoryButton.setAttribute('aria-pressed',referencePressed);
 referenceCategoryButton.disabled=saveInFlight;
 const editorDisabled=readOnly||comparingSaved||saveInFlight;
 for(const group of categoryGroups){
  const button=categoryButtons.get(group.label);
  if(!button)continue;
  const pressed=String(group.slots.includes(activeCategory));
  if(button.getAttribute('aria-pressed')!==pressed)
   button.setAttribute('aria-pressed',pressed);
  if(button.disabled!==editorDisabled)button.disabled=editorDisabled;
 }
 const group=categoryGroup();
 if(mountedCategoryGroup!==group.label){
  mountedCategoryGroup=group.label;
  subcategoryButtons.clear();subcategories.replaceChildren();
  if(group.label==='DETAILS'){
   const mark=makeButton('MARKINGS',identityMode,()=>{
    if(referenceOpen){referenceOpen=false;referenceBrowser.hide();}
    identityMode=true;activeStep='details';clothesOnly=false;
    comparingSaved=false;syncGearToggle();refresh();
   });
   subcategoryButtons.set('MARKINGS',mark);subcategories.append(mark);
  }
  if(group.slots.length>1)for(const slot of group.slots){
   const button=makeButton(APPEARANCE_GROUP_LABELS[slot],slot===activeCategory,
    ()=>selectCategory(slot));
   subcategoryButtons.set(slot,button);subcategories.append(button);
  }
 }
 for(const [id,button] of subcategoryButtons){
  const pressed=String(id==='MARKINGS'?identityMode:id===activeCategory);
  if(button.getAttribute('aria-pressed')!==pressed)
   button.setAttribute('aria-pressed',pressed);
  if(button.disabled!==editorDisabled)button.disabled=editorDisabled;
 }
}
function renderPresetMenu(){
 const selectedPreset=presetSelect.value;
 presetSelect.replaceChildren();
 const none=document.createElement('option');
 none.value='';none.textContent=studioPresets.length?
  'SELECT SAVED APPEARANCE':'NO SAVED APPEARANCES';
 presetSelect.append(none);
 for(const preset of studioPresets){
  const option=document.createElement('option');option.value=preset.name;
  option.textContent=preset.name; presetSelect.append(option);
 }
 if(studioPresets.some(x=>x.name===selectedPreset))presetSelect.value=selectedPreset;
 const selectedName=presetSelect.value;
 presetApply.disabled=readOnly||comparingSaved||saveInFlight||!selectedName;
 presetDelete.disabled=readOnly||comparingSaved||saveInFlight||!selectedName;
 presetSave.disabled=readOnly||comparingSaved||saveInFlight;
 presetSave.textContent=studioPresets.length>=STUDIO_PRESET_LIMIT?
  'SAVE / REPLACE PRESET':'SAVE PRESET';
 const p=member();
 const pair=p?pairedUniformFor(activeCategory,current(),p.loadout):null;
 matchSetButton.hidden=!pair;
 matchSetButton.disabled=readOnly||comparingSaved||saveInFlight||!pair||
  !canEquip(pair.slot,pair.id)||
  resolvedWardrobe(current(),member()!.loadout)[pair.slot]===pair.id;
 if(pair)matchSetButton.textContent='MATCH '+(pair.slot==='top'?'TOP':'TROUSERS')+
  ' · '+(pair.id==='gorka-trousers'?'GORKA':pair.id.includes('acu')?'ACU':'BDU');
}
function persistStudioPresets(next:readonly StudioPreset[]){
 const result=commitStudioPresetChange(studioPresets,next,value=>
  localStorage.setItem(STUDIO_PRESET_STORAGE_KEY,value));
 if(!result.saved){
  say('PRESET SAVE BLOCKED BY BROWSER STORAGE · OLD PRESETS KEPT');
  return false;
 }
 studioPresets=result.presets;
 return true;
}
compareButton.addEventListener('click',()=>{
 if(!dirty.has(selected))return;
 comparingSaved=!comparingSaved;refresh();
 say(comparingSaved?'PREVIEWING LAST SAVED LOOK · NO CHANGES APPLIED':
  'PREVIEWING YOUR UNSAVED CHANGES');
});
resetButton.addEventListener('click',()=>{
 if(readOnly||!dirty.has(selected))return;
 if(!window.confirm('Discard unsaved changes for this operator and restore the last saved look?'))return;
 edits.delete(selected);dirty.delete(selected);history.delete(selected);
 comparingSaved=false;refresh();say('RESTORED LAST SAVED LOOK');
 moreDetails.open=false;
});
presetSelect.addEventListener('change',renderPresetMenu);
presetSave.addEventListener('click',()=>{
 if(readOnly||comparingSaved||saveInFlight)return;
 const name=window.prompt('Name this appearance-only preset (up to 32 characters):',
  presetSelect.value||'');
 if(name===null)return;
 const normalized=normalizeStudioPresetName(name);
 if(!normalized)return;
 const existing=studioPresets.some(x=>x.name.toLowerCase()===normalized.toLowerCase());
 if(!existing&&studioPresets.length>=STUDIO_PRESET_LIMIT){
  say('MAXIMUM OF '+STUDIO_PRESET_LIMIT+' APPEARANCE PRESETS · SELECT ONE TO REPLACE');
  return;
 }
 const next=saveStudioPreset(studioPresets,normalized,current());
 if(!persistStudioPresets(next))return;
 renderPresetMenu();
 presetSelect.value=studioPresets.find(x=>
  x.name.toLowerCase()===normalized.toLowerCase())?.name??'';
 renderPresetMenu();
 say(existing?'APPEARANCE PRESET REPLACED · NO EQUIPMENT':
  'APPEARANCE PRESET SAVED · NO EQUIPMENT');
});
presetApply.addEventListener('click',()=>{
 if(readOnly||comparingSaved)return;
 const item=studioPresets.find(x=>x.name===presetSelect.value);
 if(!item)return;
 changeWardrobe(outfitPresetForKit(item.wardrobe,member()!.loadout));
 say('PRESET APPLIED TO DRAFT · SAVE LOOK TO KEEP IT');
 moreDetails.open=false;
});
presetDelete.addEventListener('click',()=>{
 if(readOnly||comparingSaved||!presetSelect.value)return;
 const name=presetSelect.value;
 if(!window.confirm('Delete appearance preset "'+name+'"?'))return;
 const next=deleteStudioPreset(studioPresets,name);
 if(!persistStudioPresets(next))return;
 renderPresetMenu();say('PRESET DELETED');
});
matchSetButton.addEventListener('click',()=>{
 const p=member();if(!p||readOnly||comparingSaved)return;
 const pair=pairedUniformFor(activeCategory,current(),p.loadout);
 if(!pair||!canEquip(pair.slot,pair.id))return;
 changeWardrobe(setWardrobeStyle(current(),pair.slot,pair.id));
 say('MATCHED '+(pair.slot==='top'?'TOP':'TROUSERS')+
  ' · FABRIC UNCHANGED · SAVE LOOK TO KEEP IT');
 moreDetails.open=false;
});
function refresh(options:{helmetDetailsOnly?:boolean}={}){
 const p=member();if(!p)return;
 const lightweight=options.helmetDetailsOnly===true&&!referenceOpen&&!identityMode;
 const referenceState=String(referenceOpen);
 if(studioRoot.dataset.referenceOpen!==referenceState)studioRoot.dataset.referenceOpen=referenceState;
 const identityState=String(identityMode);
 if(studioRoot.dataset.identityMode!==identityState)studioRoot.dataset.identityMode=identityState;
 writeDomText($('studioTitle'),dispatchPilotMode?'DISPATCH / SWAT APPEARANCE / '+p.callsign:referenceOpen?'REFERENCE KITS / '+p.callsign:identityMode?'IDENTITY MARKINGS / '+p.callsign:APPEARANCE_GROUP_LABELS[activeCategory]+' / '+p.callsign);
 writeDomText($('studioSubheading'),readOnly?'LOCKED DURING ACTIVE OPERATION':
  dispatchPilotMode?'Only validated personal details, fabric and glove choices can be saved':
  reviewingPacks()?'BACKPACK ART REVIEW · PREVIEW ONLY · choose any pack and material':'Select a 3D item, then edit materials and details');
 applyButton.disabled=reviewingPacks()||readOnly||!dirty.size||saveInFlight;
 writeDomText(applyButton,saveInFlight?'SAVING…':dirty.size>1?
  'SAVE '+dirty.size+' LOOKS':dirty.size===1?'SAVE LOOK':'SAVED');
 modelSelector.disabled=saveInFlight;
 for(const option of Array.from(modelSelector.options)){
  const person=people.find(p=>p.id===option.value);
  if(person)writeDomText(option,person.callsign.toUpperCase()+
   (dirty.has(person.id)?' · UNSAVED':''));
 }
 compareButton.disabled=saveInFlight||!dirty.has(selected);
 writeDomAttribute(compareButton,'aria-pressed',String(comparingSaved));
 writeDomText(compareButton,comparingSaved?'EDITING ↔':'COMPARE');
 const comparingState=String(comparingSaved);
 if(studioRoot.dataset.comparing!==comparingState)studioRoot.dataset.comparing=comparingState;
 writeDomText(modeLabel,(mode==='campaign'?'CAMPAIGN · PERSISTENT':
  'QUICK PLAY · APPEARANCE')+
  (dirty.size?' · '+dirty.size+' UNSAVED':''));
 undoButton.disabled=readOnly||saveInFlight||!(history.get(selected)?.length);
 if(!lightweight)renderCategories();
 // Reference catalog uses the shared 3D viewport, not the item thumbnail grid.
 if(!referenceOpen){
  if(!identityMode&&!dispatchPilotMode){
   thumbBrowser.setCategory(activeCategory,true);
   if(!lightweight||activeStep==='items'){
    thumbBrowser.refresh(packReviewKit(p.loadout),displayedLook(),p.id);
    canvas.dataset.helmetThumbnailsDeferred='false';
   }else canvas.dataset.helmetThumbnailsDeferred='true';
  }
  renderMaterials();
 }
 if(!dispatchPilotMode){
  if(!lightweight){
   renderPresetMenu();
   referenceBrowser.refresh(readOnly);
  }
 }
 posePreview();
}
function populate(){
 modelSelector.replaceChildren();
 for(const p of people){
  const option=document.createElement('option');option.value=p.id;
  option.textContent=p.callsign.toUpperCase();modelSelector.append(option);
 }
 if(!people.some(p=>p.id===selected))selected=people[0]?.id??'';
 modelSelector.value=selected;refresh();
}
function start(data:{mode:StudioMode;selected:string;members:StudioPerson[];
 readonly:boolean;gearEditable?:boolean;dispatchPilot?:boolean;
 dispatchReferenceId?:string}){
 studioSuspended=false;packReview=null;
 thumbBrowser.setSuspended(false);
 identityMode=false;referenceOpen=false;referenceBrowser.hide();
 mode=data.mode;selected=data.selected;readOnly=data.readonly;
 dispatchPilotMode=!!data.dispatchPilot&&mode==='campaign';
 dispatchStudioReferenceId=data.dispatchReferenceId??'us-swat-2015';
 studioRoot.dataset.dispatchPilot=String(dispatchPilotMode);
 categories.hidden=dispatchPilotMode;subcategories.hidden=dispatchPilotMode;
 itemRoot.hidden=dispatchPilotMode;
 for(const button of workflowButtons)button.hidden=dispatchPilotMode;
 presetSelect.hidden=dispatchPilotMode;presetSave.hidden=dispatchPilotMode;
 presetApply.hidden=dispatchPilotMode;presetDelete.hidden=dispatchPilotMode;
 matchSetButton.hidden=dispatchPilotMode;
 if(dispatchPilotMode){activeStep='materials';activeCategory='top';}
 equipmentApplyAllowed=!dispatchPilotMode&&(!!data.gearEditable||
  (!embedded&&data.mode==='campaign'&&!data.readonly));
 comparingSaved=false;saveInFlight=false;
 people=data.members.map(p=>({...p,wardrobe:readWardrobe(p.wardrobe)}));
 history.clear();edits.clear();dirty.clear();
 populate();
 say(readOnly?'Active operation: appearance editing locked':
  mode==='campaign'?'CAMPAIGN · SAVE PERSISTENT APPEARANCE':
   'QUICK PLAY · COSMETICS PERSIST / COMBAT GEAR DOES NOT');
 resize();
 focusCameraOnCategory(activeCategory,true);
}
modelSelector.addEventListener('change',()=>{
 packReview=null;selected=modelSelector.value;activeStep='items';
 refresh();focusCameraOnCategory(activeCategory);
});
/** Save every operator draft as one transaction, not merely the selected
 * character. Switching operators never loses unsaved work. */
function pendingStudioEdits():StudioAppearanceEdit[]{
 return people.filter(p=>dirty.has(p.id)).map(p=>({
  id:p.id,wardrobe:readWardrobe(edits.get(p.id)??p.wardrobe)
 }));
}
function acknowledgeSave(ids:readonly string[]){
 for(const id of ids){
  const person=people.find(p=>p.id===id);
  if(person)person.wardrobe=readWardrobe(edits.get(id)??person.wardrobe);
  dirty.delete(id);edits.delete(id);history.delete(id);
 }
 comparingSaved=false;saveInFlight=false;
 refresh();
 say('SAVED '+ids.length+' LOOK'+(ids.length===1?'':'S')+
  ' · '+(mode==='campaign'?'CAMPAIGN':'QUICK PLAY')+' APPEARANCE ONLY');
}
function apply(){
 if(reviewingPacks()||readOnly||saveInFlight||!dirty.size)return;
 const entries=pendingStudioEdits();
 if(dispatchPilotMode&&entries.some(e=>{
  const p=people.find(p=>p.id===e.id);
  return !p||!dispatchPilotAppearanceAllowed(p.wardrobe,e.wardrobe,p.loadout,
    dispatchStudioReferenceId);
 })){
  say('DISPATCH PILOT · UNSUPPORTED LOOK NOT SAVED');return;
 }
 if(!entries.length)return;
 saveInFlight=true;refresh();
 if(embedded){
  window.parent.postMessage({type:'fw-studio-commit-batch',entries},
   location.origin);
  say('SAVING '+entries.length+' OPERATOR LOOK'+
   (entries.length===1?'':'S')+'…');
  return;
 }
 try{
  if(mode==='quick'){
   const saved=freshQuickPlayRoster(readRoster(
    localStorage.getItem(BREACH_STORAGE_KEYS.quickCosmetics)));
   const next=applyStudioRosterEdits(saved,entries);
   if(!next)throw Error('Missing Quick Play operator');
   localStorage.setItem(BREACH_STORAGE_KEYS.quickCosmetics,
    serializeQuickPlayCosmetics(next));
  }else{
   if(!standaloneCampaignKey||standaloneCampaignKey!==activeCampaignStorageKey())
    throw Error('Active campaign changed while editing');
   const campaign=readCampaign(localStorage.getItem(standaloneCampaignKey));
   if(!campaign)throw Error('No saved campaign');
   const updated=applyStudioCampaignEdits(campaign,entries);
   if(!updated)throw Error('Campaign operator or active mission is locked');
   localStorage.setItem(standaloneCampaignKey,JSON.stringify(updated));
  }
  acknowledgeSave(entries.map(e=>e.id));
 }catch{
  saveInFlight=false;refresh();
  say('SAVE REJECTED · RETAINED '+entries.length+' UNSAVED LOOKS');
 }
}
applyButton.addEventListener('click',apply);
function close(){
 if(dirty.size&&!window.confirm('Discard unsaved changes for '+
  dirty.size+' operator'+(dirty.size===1?'':'s')+'?'))return;
 if(embedded)window.parent.postMessage({type:'fw-studio-close'},location.origin);
 else if(window.history.length>1)window.history.back();
 else location.href='./index.html';
}
$('studioBack').addEventListener('click',close);
if(embedded){
 window.addEventListener('message',event=>{
  if(event.origin!==location.origin||event.source!==window.parent)return;
  const data=event.data as StudioInit|{type:string;id?:string;ok?:boolean};
  if(data?.type==='fw-studio-suspend'){
   studioSuspended=true;
   thumbBrowser.setSuspended(true);
   syncArmedPreview();
  }else if(data?.type==='fw-studio-init'){
   const init=data as StudioInit;
   start({mode:init.mode,selected:init.selected,
    members:init.members,readonly:init.readonly,gearEditable:init.gearEditable,
     dispatchPilot:init.dispatchPilot,dispatchReferenceId:init.dispatchReferenceId});
  }else if(data?.type==='fw-studio-historical-applied'){
   saveInFlight=false;
   say(data.ok?'HISTORICAL EQUIPMENT ISSUED · REFRESHING AUTHORITATIVE KIT':
    'EQUIPMENT ISSUE REJECTED · STOCK, MISSION OR DOCUMENTATION NOT ELIGIBLE');
   refresh();
  }else if(data?.type==='fw-studio-batch-saved'){
   const response=data as {type:string;ids?:unknown;ok?:boolean};
   saveInFlight=false;
   if(response.ok&&Array.isArray(response.ids)&&
      response.ids.every(id=>typeof id==='string')){
    acknowledgeSave(response.ids as string[]);
   }else{
    refresh();
    say('SAVE REJECTED · ALL UNSAVED DRAFTS PRESERVED');
   }
  }else if(data?.type==='fw-studio-saved'&&data.id){
   if(data.ok){
    const p=people.find(x=>x.id===data.id);
    if(p)p.wardrobe=readWardrobe(edits.get(p.id)??p.wardrobe);
    dirty.delete(data.id);history.delete(data.id);
    say('APPLIED · SAVED TO '+(mode==='campaign'?'CAMPAIGN':'QUICK PLAY'));refresh();
   }else say('SAVE REJECTED · OPERATOR OR MISSION IS LOCKED');
  }
 });
 window.parent.postMessage({type:'fw-studio-ready'},location.origin);
}else{
 try{
  const campaign=mode==='campaign'?
   readCampaign(localStorage.getItem(standaloneCampaignKey??activeCampaignStorageKey())):null;
  if(mode==='campaign'&&campaign){
   start({mode,selected,readonly:!!campaign.activeContractId,
     dispatchPilot:campaign.rules?.template==='dispatch'&&
      effectiveDispatchSetup(campaign).equipmentScope!=='global',
     dispatchReferenceId:campaign.rules?.template==='dispatch'?
      currentDispatchReference(campaign):undefined,
    members:campaign.operators.filter(x=>x.status!=='retired'&&x.status!=='lost')
     .map(x=>({id:x.id,callsign:x.callsign,appearanceSeed:x.appearanceSeed,
       wardrobe:readWardrobe(x.wardrobe),loadout:x.loadout,
       weapon:x.weapon,weaponConfiguration:x.weaponConfiguration}))});
  }else{
   const roster=freshQuickPlayRoster(readRoster(
    localStorage.getItem(BREACH_STORAGE_KEYS.quickCosmetics)));
   start({mode:'quick',selected,readonly:false,
    members:roster.members.map(x=>({id:x.id,callsign:x.callsign,
     appearanceSeed:x.appearanceSeed,wardrobe:x.wardrobe,loadout:x.loadout,
     weapon:x.weapon,weaponConfiguration:x.weaponConfiguration}))});
  }
 }catch{
  const roster=initialRoster();
  start({mode:'quick',selected:'rook',readonly:false,
   members:roster.members.map(x=>({id:x.id,callsign:x.callsign,
    appearanceSeed:x.appearanceSeed,wardrobe:x.wardrobe,loadout:x.loadout,
     weapon:x.weapon,weaponConfiguration:x.weaponConfiguration}))});
 }
}
