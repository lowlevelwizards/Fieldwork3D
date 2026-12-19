import {authoredCargoSocket} from './operator-backpack-sockets.ts';
import {packCargoMass,packSuspensionScale} from './operator-backpack-motion.ts';
import {beltStyleForEquipment,beltSolidChoices} from './operator-belt-profile.ts';
import {syncLiveUnifiedCarry,setLiveUnifiedFlashlightAway} from './operator-unified-carry-live.ts';
import {resolveFootwearHem} from './operator-footwear-catalog.ts';
import {prepareBeltFlashPouches,restoreBeltFlashRest} from './operator-belt-flash-pouches.ts';
import {canonicalBeltStyle} from './operator-belt-profile.ts';
import type {BeltRegion} from './operator-belt-mounts.ts';
import type {HeadwearCamoId} from './operator-headwear-camo.ts';
import {packTextile} from './operator-backpack-textiles.ts';
import {syncGearMarkedMaterials} from './operator-gear-pixel-art.ts';
/** Stage 11: visual outfit, gear and wound-color presentation ownership.
 * Caches only appearance fingerprints; never solves motion, fires, moves actors
 * or updates replay/simulation state.
 */
import type {OperatorRig} from './breach-operator-rig.ts';
import type {OperatorPose} from './breach-operator-animation-contract.ts';
import {utilityVisualProfile} from './breach-utility-kind.ts';
import {visibleThrowableCanisters,fittedFlashCanisterSocket,visibleDoorWedges,wedgeSocket,
 visibleFlexCuffs,flexCuffSocket} from './equipment-field-visuals.ts';
import * as THREE from 'three';
import {headlampFitted,helmetLightFitted} from './equipment-weapon-light-operations.ts';
const headlampModels=new WeakMap<OperatorRig,THREE.Group>();
function syncHeadlampModel(r:OperatorRig,enabled:boolean,headwear:string){
 let group=headlampModels.get(r);
 if(!group&&!enabled)return;
 if(!group){
  group=new THREE.Group();group.name='issued-headband-headlamp';r.head.add(group);headlampModels.set(r,group);
  const box=(name:string,x:number,y:number,z:number,w:number,h:number,d:number,material:THREE.Material)=>{
   const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.name=name;m.position.set(x,y,z);group!.add(m);
  };
  for(const x of [-4.6,4.6])box('headlamp-band',x,6.4,0,.45,.85,9.2,r.weaponDark);
  for(const z of [-4.6,4.6])box('headlamp-band',0,6.4,z,9.2,.85,.45,r.weaponDark);
  box('headlamp-housing',5,6.7,0,1.45,2,3.4,r.weaponDark);
  box('headlamp-lens',5.8,6.7,0,.3,1.35,2.5,r.weaponSteel);
 }
 group.visible=enabled;const s=headwear==='bare'?.88:1;group.scale.set(s,1,s);
}
import {operatorPixelTextures} from './rendering/pixel-materials.ts';
import {syncHipSecondaryVisual} from './secondary-holster-visual.ts';
import {equipmentCarrySocket,utilityDisplaySocket} from './equipment-carry-visuals.ts';
import {resolvedWardrobe,initialWardrobe} from './operator-wardrobe-data.ts';
import {equipmentExterior} from './operator-equipment-exterior.ts';
import {SKIN_TONES,seededSkinTone} from './operator-identity-palette.ts';
import {isH1ModernHelmet,resolveHelmetSetup} from './operator-helmet-setup-policy.ts';
import {headwearSolidHex} from './operator-headwear-colors.ts';
import {resolvedHeadwearCamo,headwearCamoPlacement} from './operator-headwear-camo.ts';
import {headwearCamoTexture,headwearDetailTexture} from './operator-headwear-materials.ts';
import type {HeadSilhouetteId} from './operator-headwear-silhouettes.ts';
import {wardrobeFabricCamoTexture} from './operator-fabric-camo-materials.ts';
import {headwearCastShadowAtlas,collarCastShadowAtlas,authoredCollarShadowBoxes} from './operator-baked-shadow-maps.ts';
import {resolveAutomaticGearColors} from './operator-gear-color-policy.ts';
import {rigSignature,armorSignature,rigColorAssembly,validRigSolid,validArmorSolid}
 from './operator-rig-authenticity-policy.ts';
import {garmentColorValues,gorkaSpecialtyTexture,buttonUpFlannelTexture} from './operator-upper-colorways.ts';
import {isCasualShirtCut} from './operator-casual-shirts.ts';
import {garmentSolidHex,isGarmentSolidId,solidChoicesFor,resolvedCuffSolid,resolvedCombatKnitSolid}
 from './operator-garment-color-policy.ts';
import {fabricCamoCompatible,type FabricCamoChannel} from './operator-fabric-camo-policy.ts';
import {resolveWardrobeDisplayMount} from './operator-wardrobe-mounts.ts';
import {applyPackDetailPalette} from './operator-backpack-preview.ts';
import {applyOperatorVisualKit} from './operator-visual-kit.ts';
import {issuedNightVision} from './equipment-loadouts.ts';
import {nvgMounted} from './equipment-night-vision.ts';
import {updateOperatorEquipmentDetails,ensureRigFlashCanisters,ensureRigWedgeMeshes,ensureRigFlexCuffMeshes} from './operator-equipment-details.ts';
const OPERATOR_CLOTH_PALETTE=[0x6f9185,0x80826b,0x8e846e,0x687c8d,
 0x798a79,0x92816a,0x65867c,0x8a8872] as const;
const OPERATOR_VEST_PALETTE=[0x43504b,0x545a47,0x535550,0x46595a,
 0x5a5544,0x415a51,0x636056,0x465354] as const;

type GarmentSegmentCut='full'|'bloused'|'cuffed';
function setSegmentCut(mesh:THREE.Mesh,cut:GarmentSegmentCut){
 const shapes=mesh.userData.garmentSegmentGeometries as
  Record<GarmentSegmentCut,THREE.BoxGeometry>|undefined;
 if(shapes&&mesh.geometry!==shapes[cut])mesh.geometry=shapes[cut];
}


const DOWNED_TINT=new THREE.Color(0x555c57);
/** Outfit, headwear and material maps are static between kit changes.
 * Keep a per-rig snapshot separate from motion/IK, which still runs on
 * every frame. Weak keys release disposed operator preview rigs. */
/** Manifest objects are immutable transaction snapshots. Cache only the
 * structural fingerprint; content changes do not rebuild the wardrobe. */
const carryLayoutKeys=new WeakMap<NonNullable<OperatorPose['unifiedCarry']>['manifest'],string>();
function carryLayoutKey(state:OperatorPose['unifiedCarry']){
 if(!state)return '';
 const prior=carryLayoutKeys.get(state.manifest);if(prior!==undefined)return prior;
 const key=JSON.stringify(state.manifest.placements.map(q=>[q.slotIds,q.kind,q.holder,q.variant,q.waist?.socket,q.mount]));
 carryLayoutKeys.set(state.manifest,key);return key;
}
const appearanceState=new WeakMap<OperatorRig,{
 key:string;downed:boolean;outfit:ReturnType<typeof resolvedWardrobe>;primaryMass?:number
}>();

/** Static appearance inputs can be baked from saved Studio/roster data
 * before the first live animation pose. No motion/IK fields are required. */
export type OperatorAppearanceInputs=Pick<OperatorPose,
 'appearanceSeed'|'equipment'|'wardrobe'|'magazineCarryLocations'|'packPrimaryMagazineMass'|
 'medicalCarryLocation'|'utilityCarryLocation'|'faceStyle'|
 'flashCharges'|'wedgeRemaining'|'restraintRemaining'|'treatmentActive'|
 'weaponConfiguration'|'nvgDeployed'|'npcHeadlamp'|'handheldLightHeld'|'flashlightDropped'|'down'|'surrender'|'unifiedCarry'>;
export function updateOperatorAppearance(r:OperatorRig,p:OperatorAppearanceInputs){
  // Profile serialization separately from the one-time kit rebuild. In-place
  // edits in Studio and replay must still invalidate on the very next pose.
  const traceAppearance=r.root.userData.fieldworkProfilePose===true;
  const fingerprintStart=traceAppearance?performance.now():0;
  // Fingerprint only presentation inputs; movement, time and dynamic posing
  // are purposefully excluded. JSON captures in-place Studio edits and
  // magazine / medical inventory changes without depending on object identity.
  const appearanceKey=JSON.stringify([
    p.appearanceSeed??0,p.equipment??null,p.wardrobe??null,p.npcHeadlamp===true,p.handheldLightHeld===true,p.flashlightDropped===true,
    p.magazineCarryLocations??null,p.medicalCarryLocation??null,
    p.utilityCarryLocation??null,p.faceStyle??null,
    p.flashCharges??null,p.wedgeRemaining??null,
    p.restraintRemaining??null,p.treatmentActive??null,
    p.weaponConfiguration?.build?.parts.magazine??null,
    p.nvgDeployed??false,!!r.root.userData.fieldworkInspectPackCargo,
    ...(p.unifiedCarry?[true,carryLayoutKey(p.unifiedCarry)]:[])
  ]);
  const fingerprintMs=traceAppearance?performance.now()-fingerprintStart:0;
  r.root.userData.fieldworkLightingAppearanceKey=appearanceKey;
  const previousAppearance=appearanceState.get(r);
  const appearanceChanged=previousAppearance?.key!==appearanceKey;
  // First-use costume costs are separate from steady-state IK. Opt-in only:
  // the normal gameplay pose never invokes a timer or allocates a report.
  let visualKitMs=0,receiverAtlasMs=0;
  if(traceAppearance)
   r.root.userData.fieldworkAppearanceCpu={visualKitMs:0,receiverAtlasMs:0,
    fingerprintMs,appearanceChanged:appearanceChanged?1:0};
  // Resolve once per appearance fingerprint, including in-place Studio edits.
  // No repeated wardrobe normalization in coupled, coordinated or IK paths.
  let visualWardrobe=p.wardrobe;
  if(appearanceChanged&&p.unifiedCarry&&p.equipment){
   const base=p.wardrobe??initialWardrobe();
   visualWardrobe={...base,styles:{...base.styles,beltStyle:beltStyleForEquipment(p.equipment.slots.belt)}};
  }
  const clothing=appearanceChanged?
    resolvedWardrobe(visualWardrobe,p.equipment):previousAppearance!.outfit;
  if(appearanceChanged){
  const lightKit={equipment:p.equipment,wardrobe:p.wardrobe};
  syncHeadlampModel(r,headlampFitted({...lightKit,side:'red',npcHeadlamp:p.npcHeadlamp}),clothing.headwear);
  // Passive, actual-pelvis-mounted S4 carry. An unissued or unequipped
  // secondary does not materialize. S5 will take over drawing authority.

  // Stable career-based presentation, never changing physical collision or IK.
  const identity=p.appearanceSeed??0;
  if(identity!==r.appearanceSeed){
    r.appearanceSeed=identity;
    const colorKey=identity>>>0;

    r.colors.set(r.clothMaterial,identity===0?r.baseCloth.clone():
      new THREE.Color(OPERATOR_CLOTH_PALETTE[colorKey%OPERATOR_CLOTH_PALETTE.length]));
    r.colors.set(r.vestMaterial,identity===0?r.baseVest.clone():
      new THREE.Color(OPERATOR_VEST_PALETTE[(colorKey-1+OPERATOR_VEST_PALETTE.length)%
        OPERATOR_VEST_PALETTE.length]));
    r.helmetBadge.visible=false;
    r.pack.scale.set(1,identity===0?1:.90+(identity%5)*.05,
      identity===0?1:.93+((identity>>>5)%4)*.04);
  }
  // Explicit identity overrides are cosmetic; legacy rosters retain their
  // exact seeded complexion. Updating each pose also keeps preview edits,
  // replay/seek and reversible downed desaturation consistent.
  const complexion=p.wardrobe?.skinTone??seededSkinTone(identity);
  for(const skinMaterial of [r.skinMaterial,r.faceSkinMaterial,
    r.neckSkinMaterial]){
   const baseline=r.colors.get(skinMaterial);
   if(baseline)baseline.set(SKIN_TONES[complexion].hex);
   else r.colors.set(skinMaterial,new THREE.Color(SKIN_TONES[complexion].hex));
  }
  // Kit presentation reuses the live rig without altering shot transforms.
  const gear=p.equipment?.slots;
  // Legacy rectangles are retained for compatibility but superseded by
  // assembled helmet and garment surfaces.
  for(const mesh of r.helmetShell)mesh.visible=false;
  r.capBill.visible=false;
  r.helmetBadge.visible=false; // superseded by the integrated helmet shell
  const armorItem=gear?.armor??'armor-soft';
  for(const mesh of r.armorPanels){
    mesh.visible=false;
    mesh.scale.x=armorItem==='armor-carrier'?1.16:1;
  }
  const packItem=gear?.backpack??'backpack-day';
  r.pack.visible=packItem!=='backpack-none';
  // Explicit pack geometries already carry different volume; extra scaling
  // used to produce huge square overlapping cubes.
  r.pack.scale.set(1,1,1);
  // Visible compact modules use exactly the configured kit (not free extras).
  const rigItem=gear?.rig??'rig-none';
  const placements=p.magazineCarryLocations??[];
  const rigOccupied=placements.includes('rig');
  const beltOccupied=placements.includes('belt')||
    p.medicalCarryLocation==='belt'||p.utilityCarryLocation==='belt';
  // Generic pouches are fillers ONLY on otherwise empty rigs or belts:
  // never superimpose them on genuine inventory-backed magazine pouches.
  r.rigPouches.forEach((mesh,i)=>{
    mesh.visible=!rigOccupied&&
      (rigItem==='rig-full'||(rigItem==='rig-light'&&i===0));
  });
  r.beltPouch.visible=gear?.belt==='belt-standard'&&!beltOccupied;
  r.medicalPouch.visible=(gear?.medical==='medical-basic'||
    gear?.medical==='medical-trauma')&&!p.treatmentActive;
  r.medicalPouch.scale.set(gear?.medical==='medical-trauma'?1.35:1,1,1);
  // Use actual carrier locations instead of rendering every pouch on chest.
  const medicalAnchor=resolveWardrobeDisplayMount(
    'medical',p.medicalCarryLocation??'rig',p.wardrobe?.mounts?.medical,
    gear?.medical??'medical-none',packItem!=='backpack-none')??
   equipmentCarrySocket('medical',p.medicalCarryLocation);
  const medicalParent=medicalAnchor.bone==='hip'?r.hip:
    medicalAnchor.bone==='pack'?r.pack:r.chest;
  if(r.medicalPouch.parent!==medicalParent)medicalParent.add(r.medicalPouch);
  r.medicalPouch.position.set(medicalAnchor.x,medicalAnchor.y,medicalAnchor.z);
  r.medicalPouch.rotation.z=medicalAnchor.angle;
  r.radioUnit.visible=gear?.utility==='utility-radio';
  r.utilityTool.visible=['utility-light','utility-breach','utility-pry',
    'utility-cutter','utility-wedge'].includes(gear?.utility??'')&&!helmetLightFitted(lightKit)&&!(gear?.utility==='utility-light'&&(p.handheldLightHeld||p.flashlightDropped));
  const utilityAnchor=resolveWardrobeDisplayMount(
    'utility',p.utilityCarryLocation??'rig',p.wardrobe?.mounts?.utility,
    gear?.utility??'utility-none',packItem!=='backpack-none')??
    utilityDisplaySocket(gear?.utility??'utility-none',
    p.utilityCarryLocation,packItem!=='backpack-none');
  const utilityParent=utilityAnchor.bone==='hip'?r.hip:
    utilityAnchor.bone==='pack'?r.pack:r.chest;
  // Small radios retain their ledger position; large tools use a rear-facing
  // visual socket to clear the moving thigh without changing access mechanics.
  const radioAnchor=equipmentCarrySocket('utility',p.utilityCarryLocation);
  const radioParent=radioAnchor.bone==='hip'?r.hip:
    radioAnchor.bone==='pack'?r.pack:r.chest;
  if(r.radioUnit.parent!==radioParent)radioParent.add(r.radioUnit);
  r.radioUnit.position.set(radioAnchor.x,radioAnchor.y+2,radioAnchor.z);
  r.radioUnit.rotation.z=radioAnchor.angle;
  if(r.utilityTool.parent!==utilityParent)utilityParent.add(r.utilityTool);
  r.utilityTool.position.set(utilityAnchor.x,utilityAnchor.y,utilityAnchor.z);
  r.utilityTool.rotation.z=utilityAnchor.angle;
  r.utilityTool.scale.set(
    gear?.utility==='utility-breach'?1.45:
    gear?.utility==='utility-light'?.72:1,
    gear?.utility==='utility-breach'?1.2:
    gear?.utility==='utility-cutter'?1.25:1,
    1);
  // Flashbangs are physical stacks, not a single tactical-slot prop.
  // Use the simulation's remaining charges during play and the authored
  // inventory in previews. No new render geometry is allocated per pose.
  const visibleFlashes=visibleThrowableCanisters(p.equipment,p.flashCharges);
  ensureRigFlashCanisters(r,visibleFlashes.length);
  const legacySmoke=gear?.tactical==='tactical-smoke'&&
    visibleFlashes.length===0&&p.equipment?.fieldInventory===undefined;
  const hasVisibleRig=rigItem!=='rig-none'&&clothing.rigStyle!=='no-rig';
  const beltStyle=canonicalBeltStyle(clothing.beltStyle)??'no-belt';
  const beltFlashIndices=visibleFlashes.flatMap((item,i)=>item.location==='belt'||(item.location==='rig'&&!hasVisibleRig)?[i]:[]);
  const blocked:BeltRegion[]=[];
  if(p.equipment?.secondary?.weapon)blocked.push(p.equipment.secondary.holster==='belt-right'?'right-hip':'left-hip');
  if(p.medicalCarryLocation==='belt')blocked.push('right-hip');
  if(p.utilityCarryLocation==='belt')blocked.push('left-hip');
  if(p.wardrobe?.accessories?.beltLeft&&p.wardrobe.accessories.beltLeft!=='none')blocked.push('left-hip');
  if(p.wardrobe?.accessories?.beltRight&&p.wardrobe.accessories.beltRight!=='none')blocked.push('right-hip');
  const beltFlashes=prepareBeltFlashPouches(r,beltStyle,beltFlashIndices,[...new Set(blocked)]);
  if(beltFlashes.size)r.beltPouch.visible=false;
  r.flashCanisters.forEach((canister,i)=>{
    const placed=visibleFlashes[i];
    const profile=utilityVisualProfile(placed?.item??(legacySmoke?'smoke':'flashbang'));
    canister.scale.set(profile.x,profile.y,profile.z);
    canister.material=placed?.item==='frag'?r.weaponDark:r.weaponSteel;
    const issued=!!placed||(i===0&&legacySmoke);
    if(beltFlashes.has(i)){canister.visible=restoreBeltFlashRest(r,canister);return;}
    if(beltFlashIndices.includes(i)){canister.visible=false;return;}
    const socket=issued?fittedFlashCanisterSocket(placed?.location??'belt',
      placed?.index??0,equipmentExterior(clothing.armorStyle,clothing.rigStyle,clothing.top),
      rigItem!=='rig-none'&&clothing.rigStyle!=='no-rig',
      gear?.belt!=='belt-none'&&clothing.beltStyle!=='no-belt',
      packItem!=='backpack-none'&&clothing.packStyle!=='no-pack'):null;
    canister.visible=!!socket;
    if(!socket)return;
    const parent=socket.bone==='chest'?r.chest:
      socket.bone==='pack'?r.pack:r.hip;
    if(canister.parent!==parent)parent.add(canister);
    canister.position.set(socket.x,socket.y,socket.z);
  });
  // Physical wedge count and location are the source of truth, never
  // the decorative utility-slot icon. Lazy meshes preserve cold-rig parity.
  const wedges=visibleDoorWedges(p.equipment,p.wedgeRemaining);
  ensureRigWedgeMeshes(r,wedges.length);
  r.wedgeMeshes.forEach((wedge,i)=>{
   const item=wedges[i];wedge.visible=!!item;
   if(!item)return;
   const socket=wedgeSocket(item.location,item.index);
   const parent=socket.bone==='chest'?r.chest:
    socket.bone==='pack'?r.pack:r.hip;
   if(wedge.parent!==parent)parent.add(wedge);
   wedge.position.set(socket.x,socket.y,socket.z);
  });
  // F6.4: pairs of actual flex cuffs. No separate tactical count or
  // inventory copy, and no cold-rig geometry on operators carrying none.
  const cuffs=visibleFlexCuffs(p.equipment,p.restraintRemaining);
  ensureRigFlexCuffMeshes(r,cuffs.length);
  r.cuffMeshes.forEach((mesh,i)=>{
    const piece=cuffs[i];mesh.visible=!!piece;
    if(!piece)return;
    const socket=flexCuffSocket(piece.location,piece.index);
    const parent=socket.bone==='chest'?r.chest:
      socket.bone==='pack'?r.pack:r.hip;
    if(mesh.parent!==parent)parent.add(mesh);
    mesh.position.set(socket.x,socket.y,socket.z);
    mesh.rotation.set(Math.PI*.5,0,0);
  });
  // Explicit wardrobe glove selection is cosmetic. It must neither inherit
  // the shirt material nor toggle because a fabric or loadout tint changed.
  for(const glove of r.gloveCovers)glove.visible=clothing.gloves!=='gloves-none';
  r.colors.set(r.gloveMaterial,new THREE.Color(
   garmentSolidHex(p.wardrobe?.gloveSolid??'ranger-green')));
  const kitStart=traceAppearance?performance.now():0;
  applyOperatorVisualKit(r.visualKit,gear,identity,
    p.magazineCarryLocations,p.faceStyle,visualWardrobe,p.weaponConfiguration,
    nvgMounted(p),p.nvgDeployed===true,issuedNightVision(p.equipment)==='dual-tube');
   const packState=r.visualKit.packPreview;
   const concealPackCargo=!!packState.active&&!r.root.userData.fieldworkInspectPackCargo;
   r.root.userData.fieldworkConcealPackCargo=concealPackCargo;
   syncHipSecondaryVisual(r.hip,p.equipment?.secondary,
    !!p.equipment&&p.equipment.slots.belt!=='belt-none'&&(!p.unifiedCarry||p.unifiedCarry.manifest.placements.some(q=>q.kind==='sidearm'&&q.waist)),r.chest,r.pack,concealPackCargo,
    p.unifiedCarry?.manifest.placements.find(q=>q.kind==='sidearm')?.waist?.socket);
   // Closed pack cargo is concealed unless its ledger location and an
   // explicit requested external socket both match the authored model.
   if(packState.active&&concealPackCargo){
    const art=packState.active;
    const mount=(item:THREE.Mesh,kind:'medical'|'utility',request:string|undefined,id:string)=>{
     if(item.parent!==r.pack||!item.visible)return;
     const socket=authoredCargoSocket(art,kind,request,id);
     if(!socket){item.visible=false;return;}
     item.geometry.computeBoundingBox();
     const bounds=item.geometry.boundingBox;
     const depth=bounds&&!bounds.isEmpty()?bounds.max.z-bounds.min.z:2.3;
     const half=Number.isFinite(depth)?depth*Math.abs(item.scale.z)*.5:1.15;
     item.position.set(art.root.position.x+socket.point[0],
      art.root.position.y+socket.point[1],
      art.root.position.z+socket.point[2]+socket.normal[2]*(half-.06));
     item.rotation.z=0;
    };
    mount(r.medicalPouch,'medical',p.wardrobe?.mounts?.medical,gear?.medical??'medical-none');
    mount(r.utilityTool,'utility',p.wardrobe?.mounts?.utility,gear?.utility??'utility-none');
    mount(r.radioUnit,'utility',p.wardrobe?.mounts?.utility,gear?.utility??'utility-none');
    for(const item of [...r.flashCanisters,...r.wedgeMeshes,...r.cuffMeshes])
     if(item.parent===r.pack)item.visible=false;
   }
  // An occupied functional holster replaces (never overlays) the wardrobe's
  // decorative EMPTY holster at the same belt side.
  if(p.equipment?.secondary?.weapon){
   const slot=p.equipment.secondary.holster==='belt-right'?'beltRight':'beltLeft';
   const cosmetic=r.visualKit.accessories[slot]['empty-holster'];
   if(cosmetic)cosmetic.visible=false;
  }
  for(const material of r.visualKit.footwear.materials)r.colors.set(material,material.color.clone());
  if(traceAppearance)visualKitMs=performance.now()-kitStart;
  r.colors.set(r.visualKit.carriedMagazineMaterial,
    r.visualKit.carriedMagazineMaterial.color.clone());
  // D2-R4A: accessory swatches are applied by the reusable visual kit.
  // Sync its recolorable materials into the authoritative color ledger before
  // final pose restoration/desaturation (which otherwise erases Studio edits).
  const headLayers=r.visualKit.wardrobeHead;
  for(const material of [
    headLayers.faceFabric,headLayers.shemaghFabric,headLayers.maskRubber,
    headLayers.eyewearFrame,headLayers.eyewearLens
  ])r.colors.set(material,material.color.clone());
  // H8: the same reversible appearance ledger must own helmet field dyes.
  // The wardrobe updater correctly changes these materials, but without
  // refreshing their ledger entries the final pose restore paints them
  // back to their construction defaults (black/tan appeared identical).
  for(const field of Object.values(headLayers.helmetField))
   for(const material of [field.bandMaterial,field.webbingMaterial])
    r.colors.set(material,material.color.clone());
  for(const details of Object.values(headLayers.achMich))
   r.colors.set(details.webbingMaterial,details.webbingMaterial.color.clone());
  if(headLayers.pasgtCover){
   const field=headLayers.pasgtCover.field;
   for(const material of [field.bandMaterial,field.webbingMaterial])
    r.colors.set(material,material.color.clone());
  }
  // Clothing coverage changes materials on existing articulated limbs only.
  // The bones, solved knee/elbow positions and planted feet stay identical.
  const sleeveState=p.wardrobe?.sleeveState??'unrolled';
  const casualBareArms=clothing.top==='t-shirt'||clothing.top==='polo-shirt'||
    clothing.top==='tank-top'||
    (clothing.top==='button-up-shirt'&&sleeveState==='short');
  const bareForearm=clothing.top==='base-layer'||casualBareArms||
    (sleeveState==='rolled'||sleeveState==='cuffed'||sleeveState==='short');
  for(const arm of r.arms){
   // Rolled sleeves retain the FULL shoulder-to-elbow cuboid. Only the
   // forearm becomes bare skin and a fabric roll wraps the elbow end.
   // Never shorten the upper-arm mesh: that erased the visible elbow.
   setSegmentCut(arm.upper,'full');
   const sleeveMaterial=clothing.top==='gorka-jacket'?
    r.visualKit.newUpper.mountainCanvas:r.clothMaterial;
   arm.lower.material=bareForearm?r.skinMaterial:sleeveMaterial;
   arm.upper.material=clothing.top==='base-layer'||casualBareArms?
    r.skinMaterial:sleeveMaterial;
  }
  for(const leg of r.feet){
   const hem=resolveFootwearHem(clothing.trousers,clothing.footwear,p.wardrobe?.trouserHem);
   const shorts=clothing.trousers==='base-shorts'||clothing.trousers==='cargo-shorts';
   setSegmentCut(leg.lower,shorts||hem==='unbloused'?'full':hem);
   leg.lower.material=shorts?r.skinMaterial:r.trouserMaterial;
  }
  // Independent fabric channels keep the upper garment, trousers, armor and
  // pack textures separate while retaining the original authored pixel UVs.
  const fabricChannels=[
   ['top',r.clothMaterial],
   ['trousers',r.trouserMaterial],
   ['armor',r.vestMaterial],
   ['pack',r.packMaterial],
   ['gear',r.gearMaterial],
   ['head',r.headClothMaterial],
   ['head',r.headArmorMaterial]
  ] as const;
  // Reset each textile to its own actor-identity neutral color on EVERY pose.
  // Previously trousers inherited the last color stored for the torso, so
  // changing only the jacket could recolor pants on the next Studio refresh.
  const colorKey=identity>>>0;
  const defaultCloth=identity===0?r.baseCloth.clone():
   new THREE.Color(OPERATOR_CLOTH_PALETTE[colorKey%OPERATOR_CLOTH_PALETTE.length]);
  const defaultVest=identity===0?r.baseVest.clone():
   new THREE.Color(OPERATOR_VEST_PALETTE[
    (colorKey-1+OPERATOR_VEST_PALETTE.length)%OPERATOR_VEST_PALETTE.length]);
  r.colors.set(r.clothMaterial,defaultCloth.clone());
  r.colors.set(r.trouserMaterial,defaultCloth.clone());
  r.colors.set(r.vestMaterial,defaultVest.clone());
  r.colors.set(r.packMaterial,defaultVest.clone());
  r.colors.set(r.gearMaterial,defaultVest.clone());
  r.colors.set(r.headArmorMaterial,defaultVest.clone());
  r.colors.set(r.headClothMaterial,defaultCloth.clone());
  const selectedTopPrint=p.wardrobe?.fabricCamo?.top;
  const outfitTopPrint=selectedTopPrint&&
   fabricCamoCompatible(selectedTopPrint,'top',clothing)?selectedTopPrint:null;
  const automaticGear=resolveAutomaticGearColors({
   print:outfitTopPrint,solid:p.wardrobe?.fabricSolids?.top
  });
  const signature=rigSignature(clothing.rigStyle);
  const armorDefault=armorSignature(clothing.armorStyle);
  let resolvedArmorPrint:HeadwearCamoId|null=null,resolvedPackPrint:HeadwearCamoId|null=null;
  for(const [channel,material] of fabricChannels){
   const authored=channel==='head'?null:
    p.wardrobe?.fabricCamo?.[channel as FabricCamoChannel];
   const approvedManual=authored&&channel!=='head'&&
    fabricCamoCompatible(authored,channel as FabricCamoChannel,clothing)?
     authored:null;
   const storedSolid=channel==='head'?null:
    p.wardrobe?.fabricSolids?.[channel as FabricCamoChannel];
   const validManualSolid=isGarmentSolidId(storedSolid)&&(
    channel==='gear'?(clothing.rigStyle==='no-rig'||
     validRigSolid(clothing.rigStyle,storedSolid)):
    channel==='armor'?validArmorSolid(clothing.armorStyle,storedSolid):
    channel==='top'?solidChoicesFor('top',clothing).includes(storedSolid):
    channel==='trousers'?solidChoicesFor('trousers',clothing).includes(storedSolid):
    channel==='pack'?solidChoicesFor('pack',clothing).includes(storedSolid):true
   )?storedSolid:null;
   // A model's iconic textile applies only while the specific channel
   // has no *valid* manual color or print. Stale, incompatible saved
   // choices stay stored for later, but don't obscure another armor default.
   const directPack=channel==='pack'&&r.visualKit.packPreview.fit?.mode==='direct';
    const inherited:HeadwearCamoId|null=directPack?resolvedArmorPrint:null;
    const iconicPrint:HeadwearCamoId|null|undefined=p.wardrobe&&!approvedManual&&!validManualSolid?
    channel==='gear'&&clothing.rigStyle!=='no-rig'?signature.print:
    channel==='armor'&&clothing.armorStyle!=='armor-bare'?
     armorDefault.print:directPack?inherited:null:null;
   const print:HeadwearCamoId|null=approvedManual??(iconicPrint&&
    fabricCamoCompatible(iconicPrint,channel as FabricCamoChannel,clothing)?
     iconicPrint:null);
   if(channel==='armor')resolvedArmorPrint=print;
   if(channel==='pack')resolvedPackPrint=print;
   const map=print?
    wardrobeFabricCamoTexture(print,channel as FabricCamoChannel,
     headwearCamoPlacement(r.camoIdentity,'garment:'+channel,print,
      p.wardrobe?.fabricCamoRoll?.[channel as FabricCamoChannel]??0)):
    operatorPixelTextures.get('fabric');
   if(material.map!==map){material.map=map;material.needsUpdate=true;}
   if(print)r.colors.set(material,new THREE.Color(0xffffff));
   else if(channel!=='head'){
    if(validManualSolid)
     r.colors.set(material,new THREE.Color(garmentSolidHex(validManualSolid)));
    else if(channel==='top'&&isCasualShirtCut(clothing.top)){
     const defaults={
      't-shirt':'charcoal','button-up-shirt':'khaki',
      'polo-shirt':'navy','tank-top':'olive-drab','hoodie':'charcoal','casual-jacket':'slate'
     } as const;
     r.colors.set(material,new THREE.Color(garmentSolidHex(defaults[clothing.top])));
    }
    else if(p.wardrobe&&(
      channel==='armor'||channel==='gear'||channel==='pack')){
     // Each named rig and armor shell gets its own iconic visual fabric;
     // packs and other channels still follow the uniform-family match.
     const id=channel==='gear'&&clothing.rigStyle!=='no-rig'?
      signature.solid:
      channel==='armor'&&clothing.armorStyle!=='armor-bare'?
       armorDefault.solid:channel==='pack'&&r.visualKit.packPreview.active?packTextile(clothing.packStyle).solid:automaticGear[channel];
     r.colors.set(material,directPack&&!validManualSolid&&!print&&!resolvedArmorPrint?(r.colors.get(r.vestMaterial)??new THREE.Color(garmentSolidHex(id))).clone():new THREE.Color(garmentSolidHex(id)));
    }
   }
  }
  const packPrint=resolvedPackPrint;
  const detailHex=packPrint&&fabricCamoCompatible(packPrint,'pack',clothing)?
   garmentSolidHex(resolveAutomaticGearColors({print:packPrint}).pack):
   (r.colors.get(r.packMaterial)??r.packMaterial.color).getHex();
  applyPackDetailPalette(r.visualKit.packPreview,detailHex,r.colors);
  // Plaid is a separate woven shirt fabric, never a military camouflage ID.
  // Shared cloth UVs cover the torso and articulated button-up sleeves.
  const plaid=clothing.top==='button-up-shirt'?
    buttonUpFlannelTexture(p.wardrobe?.topColorway??'standard'):null;
  if(plaid){
   if(r.clothMaterial.map!==plaid){
    r.clothMaterial.map=plaid;r.clothMaterial.needsUpdate=true;
   }
   r.colors.set(r.clothMaterial,new THREE.Color(0xffffff));
  }
  // A rig's empty pouch geometry is its own textile. By default it
  // inherits the rig's entire chosen solid/print and deterministic camo cut.
  // Advanced single-color pouch overrides change nothing about rig backing,
  // armor, functional magazines or carrying capacity.
  const assembly=rigColorAssembly(clothing.rigStyle);
  const printForRig=p.wardrobe?.fabricCamo?.gear&&
   fabricCamoCompatible(p.wardrobe.fabricCamo.gear,'gear',clothing)?
   p.wardrobe.fabricCamo.gear:
   p.wardrobe&&!p.wardrobe.fabricSolids?.gear?signature.print:null;
  const pouchMaterial=r.visualKit.wardrobeGear.pouchMaterial;
  const pouchOverride=p.wardrobe?.pouchSolid;
  const pouchHasOverride=assembly.detachablePouches&&
   isGarmentSolidId(pouchOverride)&&validRigSolid(clothing.rigStyle,pouchOverride);
  const pouchMap=pouchHasOverride?operatorPixelTextures.get('fabric'):
   r.gearMaterial.map;
  if(pouchMaterial.map!==pouchMap){
   pouchMaterial.map=pouchMap;pouchMaterial.needsUpdate=true;
  }
  r.colors.set(pouchMaterial,pouchHasOverride?
   new THREE.Color(garmentSolidHex(pouchOverride)):
   (r.colors.get(r.gearMaterial)??r.gearMaterial.color).clone());
  // Structural straps are textile, not permanent OD or fixed gray trim.
  // Only replaceable harnesses offer an additional manual material.
  const strapMaterial=r.visualKit.wardrobeGear.strapMaterial;
  const strapOverride=p.wardrobe?.strapSolid;
  const strapHasOverride=assembly.replaceableHarness&&
   isGarmentSolidId(strapOverride)&&validRigSolid(clothing.rigStyle,strapOverride);
  const plainWebbing=assembly.webbing==='solid-when-printed'&&!!printForRig;
  const strapMap=strapHasOverride||plainWebbing?
   operatorPixelTextures.get('fabric'):r.gearMaterial.map;
  if(strapMaterial.map!==strapMap){
   strapMaterial.map=strapMap;strapMaterial.needsUpdate=true;
  }
  const strapHex=strapHasOverride?garmentSolidHex(strapOverride):
   plainWebbing?garmentSolidHex(
    resolveAutomaticGearColors({print:printForRig}).gear):null;
  r.colors.set(strapMaterial,strapHex===null?
   (r.colors.get(r.gearMaterial)??r.gearMaterial.color).clone():
   new THREE.Color(strapHex));
  const beltMaterial=r.visualKit.wardrobeGear.beltMaterial;
  const beltSolid=p.wardrobe?.beltSolid;
  const independentBelt=isGarmentSolidId(beltSolid)&&beltSolidChoices(clothing.beltStyle).includes(beltSolid);
  const beltMap=independentBelt?operatorPixelTextures.get('fabric'):r.gearMaterial.map;
  if(beltMaterial.map!==beltMap){beltMaterial.map=beltMap;beltMaterial.needsUpdate=true;}
  r.colors.set(beltMaterial,independentBelt?new THREE.Color(garmentSolidHex(beltSolid)):
   (r.colors.get(r.gearMaterial)??r.gearMaterial.color).clone());
  // One authoritative color ledger owns *every* material before the final
  // pose-time restore and optional injury desaturation. In particular, do not
  // overwrite the selected headgear swatch with the old neutral blend.
  // Its grayscale construction atlas and physical finish stay independent.
  const finish=garmentColorValues(clothing.top,
    p.wardrobe?.topColorway??'standard');
  const additional=r.visualKit.newUpper;
  const topPrint=p.wardrobe?.fabricCamo?.top;
  const validTopPrint=topPrint&&fabricCamoCompatible(topPrint,'top',clothing)?topPrint:null;
  // Combat knit is derived from the actual outer fabric family unless an
  // explicitly retained advanced override was selected.
  const knit=resolvedCombatKnitSolid({
   print:validTopPrint,solid:p.wardrobe?.fabricSolids?.top,
   override:p.wardrobe?.knitSolid,fallback:'khaki'
  });
  r.colors.set(additional.combatKnit,new THREE.Color(garmentSolidHex(knit)));
  const cuff=resolvedCuffSolid({
   print:validTopPrint,
   solid:p.wardrobe?.fabricSolids?.top,
   override:p.wardrobe?.cuffSolid,
   fallback:clothing.top==='gorka-jacket'?'khaki':'olive-drab'
  });
  const cuffHex=garmentSolidHex(cuff);
  r.colors.set(additional.smockCuff,new THREE.Color(cuffHex));
  r.colors.set(additional.gorkaCuff,new THREE.Color(cuffHex));
  r.colors.set(r.visualKit.fieldBlouses['bdu-shirt'].cuffMaterial,
   new THREE.Color(cuffHex));
  // Trouser rolls use the SAME deliberate cuff-solid policy as sleeves,
  // but resolve against trousers, never the jacket's selected fabric.
  // A user-selected cuff swatch deliberately overrides both channels.
  const legPrint=p.wardrobe?.fabricCamo?.trousers;
  const trouserCuff=resolvedCuffSolid({
   print:legPrint&&fabricCamoCompatible(legPrint,'trousers',clothing)?legPrint:null,
   solid:p.wardrobe?.fabricSolids?.trousers,
   override:p.wardrobe?.cuffSolid,
   fallback:clothing.trousers==='gorka-trousers'?'khaki':'olive-drab'
  });
  r.colors.set(r.visualKit.fieldTrousers['bdu-trousers'].cuffMaterial,
   new THREE.Color(garmentSolidHex(trouserCuff)));
  // The upper and lower Gorka pieces are separate clothing channels. In
  // particular a jacket two-tone choice must never recolor the trousers.
  const selectedTop=p.wardrobe?.fabricCamo?.top;
  const hasAuthoredTop=!!selectedTop&&
    fabricCamoCompatible(selectedTop,'top',clothing);
  const topSolid=p.wardrobe?.fabricSolids?.top;
  const topBaseColor=hasAuthoredTop?0xffffff:
    isGarmentSolidId(topSolid)?garmentSolidHex(topSolid):finish.gorkaBase;
  r.colors.set(additional.mountainCanvas,new THREE.Color(topBaseColor));
  const topCanvasMap=hasAuthoredTop?r.clothMaterial.map:
    operatorPixelTextures.get('fabric');
  if(additional.mountainCanvas.map!==topCanvasMap){
   additional.mountainCanvas.map=topCanvasMap;
   additional.mountainCanvas.needsUpdate=true;
  }
  const panelMap=finish.specialty?
     gorkaSpecialtyTexture(finish.specialty):
     hasAuthoredTop?r.clothMaterial.map:operatorPixelTextures.get('fabric');
  if(additional.mountainPanel.map!==panelMap){
   additional.mountainPanel.map=panelMap;
   additional.mountainPanel.needsUpdate=true;
  }
  r.colors.set(additional.mountainPanel,new THREE.Color(
    finish.specialty||hasAuthoredTop?0xffffff:finish.gorkaPanel));
  const selectedLeg=p.wardrobe?.fabricCamo?.trousers;
  const hasAuthoredLeg=!!selectedLeg&&
    fabricCamoCompatible(selectedLeg,'trousers',clothing);
  const legSolid=p.wardrobe?.fabricSolids?.trousers;
  const legDefaults=garmentColorValues('gorka-jacket','standard');
  const legBaseColor=hasAuthoredLeg?0xffffff:
    isGarmentSolidId(legSolid)?garmentSolidHex(legSolid):legDefaults.gorkaBase;
  r.colors.set(additional.mountainLegCanvas,new THREE.Color(legBaseColor));
  const legMap=hasAuthoredLeg?r.trouserMaterial.map:operatorPixelTextures.get('fabric');
  if(additional.mountainLegCanvas.map!==legMap){
   additional.mountainLegCanvas.map=legMap;
   additional.mountainLegCanvas.needsUpdate=true;
  }
  if(additional.mountainLegPanel.map!==legMap){
   additional.mountainLegPanel.map=legMap;
   additional.mountainLegPanel.needsUpdate=true;
  }
  r.colors.set(additional.mountainLegPanel,new THREE.Color(
    hasAuthoredLeg?0xffffff:
     isGarmentSolidId(legSolid)?garmentSolidHex(legSolid):legDefaults.gorkaPanel));
  if(clothing.top==='smock-jacket'&&!hasAuthoredTop&&
     !p.wardrobe?.fabricSolids?.top)
    r.colors.set(r.clothMaterial,new THREE.Color(finish.smock));
  // Directional shadows are traced once from the actual hat and jacket
  // volumes into tiny receiver atlases; color changes reuse cached bakes.
  const receiverAtlasStart=traceAppearance?performance.now():0;
  const headShadow=headwearCastShadowAtlas(clothing.headwear);
  if(r.faceSkinMaterial.map!==headShadow){
   r.faceSkinMaterial.map=headShadow;r.faceSkinMaterial.needsUpdate=true;
  }
  const collarGroup=(clothing.top==='bdu-shirt'||clothing.top==='acu-shirt')?
   r.visualKit.fieldBlouses[clothing.top].torso:
   (clothing.top==='combat-shirt'||clothing.top==='smock-jacket'||
    clothing.top==='gorka-jacket')?
    r.visualKit.newUpper.cuts[clothing.top].torso:
    isCasualShirtCut(clothing.top)?
    r.visualKit.casualShirts.cuts[clothing.top].torso:null;
  const collarShadow=collarCastShadowAtlas(
   clothing.top+'|'+clothing.armorStyle,
   collarGroup?authoredCollarShadowBoxes(collarGroup,r.chest):[]);
  if(r.neckSkinMaterial.map!==collarShadow){
   r.neckSkinMaterial.map=collarShadow;r.neckSkinMaterial.needsUpdate=true;
  }
  if(traceAppearance){
   receiverAtlasMs=performance.now()-receiverAtlasStart;
   r.root.userData.fieldworkAppearanceCpu={visualKitMs,receiverAtlasMs,
    fingerprintMs,appearanceChanged:1};
  }
  for(const [id,material] of Object.entries(r.visualKit.wardrobeHead.headwearMaterials)){
   const selected=id===clothing.headwear;
   const modelId=(id) as HeadSilhouetteId;
   const requestedCamo=selected&&p.wardrobe?.headwearCamo!=='splittertarn-31'?
     resolvedHeadwearCamo(modelId,p.wardrobe?.headwearCamo):null;
   // Modern printed helmets carry actual cloth covers; preserve the
   // independent shell material beneath them, as on main.
   const fabricOnShell=isH1ModernHelmet(modelId)&&
     resolveHelmetSetup(modelId,p.wardrobe?.helmetSetup,{
      hasLegacyPrint:!!requestedCamo
     }).setup.cover!=='none';
   // A PASGT never prints camouflage directly on the Kevlar shell.
   // With its cloth cover removed, the independent hard-shell solid shows.
   const camo=modelId==='pasgt'||['ach','mich-2001','mich-2002'].includes(modelId)||
    fabricOnShell?null:requestedCamo;
   const map=camo?headwearCamoTexture(modelId,camo,
     headwearCamoPlacement(r.camoIdentity,'headwear:'+modelId,camo,
      p.wardrobe?.headwearCamoRoll??0)):headwearDetailTexture(modelId);
   if(material.map!==map){material.map=map;material.needsUpdate=true;}
   // Subtle baked AO now remains enabled for solids and printed helmets.
   // No vertex-color shader toggle or recompile on camo changes.
   if(camo){
    // Chromatic artwork lives in the map; white avoids a second tint.
    // The pose-time ledger still owns desaturation and replay.
    r.colors.set(material,new THREE.Color(0xffffff));
    continue;
   }
   const solid=selected?headwearSolidHex(
     modelId,p.wardrobe?.headwearColor):null;
   if(solid!==null){
    r.colors.set(material,new THREE.Color(solid));
    const achBinding=r.visualKit.wardrobeHead.achMich[id]?.bindingMaterial;
    if(achBinding){
     // Shell-colored molded rubber, slightly darker than the paint.
     // Reuse the appearance ledger so downed tint and replay remain reversible.
     r.colors.set(achBinding,new THREE.Color(solid)
      .lerp(new THREE.Color(0x18241d),.28));
    }
    continue;
   }
   // Unselected variants remain neutral; they cannot inherit the last
   // inspected item's swatch when another hat/helmet is equipped.
   const soft=['patrol-cap','boonie','beanie','beret'].includes(id);
   const source=r.colors.get(soft?r.headClothMaterial:r.headArmorMaterial);
   const chosen=(source??new THREE.Color(0x899089)).clone();
   r.colors.set(material,new THREE.Color(0x899089).lerp(chosen,.38));
  }
  // Hair is seeded by the costume assembler and must join the same reversible
  // palette ledger used by replay, silhouette mode and injury desaturation.
  r.colors.set(r.visualKit.hairMaterial,r.visualKit.hairMaterial.color.clone());
  r.colors.set(r.visualKit.patchMaterial,r.visualKit.patchMaterial.color.clone());
  updateOperatorEquipmentDetails(r.equipmentDetails,gear,
    visibleFlashes.length>0,legacySmoke);
  if(gear?.utility==='utility-wedge')r.equipmentDetails.tools['utility-wedge'].visible=false;
  if(helmetLightFitted(lightKit)||p.handheldLightHeld||p.flashlightDropped)r.equipmentDetails.tools['utility-light'].visible=false;
  }
  // Dynamic magazine weight is intentionally outside the static appearance
  // fingerprint: firing or replaying a round must not rebuild costume meshes.
  const packState=r.visualKit.packPreview;
  if(appearanceChanged||previousAppearance?.primaryMass!==p.packPrimaryMagazineMass){
   packState.motionScale=packSuspensionScale(packState.active?.style??'no-pack',packState.fit?.mode,
    packCargoMass(p.equipment,p.magazineCarryLocations,p.medicalCarryLocation,p.utilityCarryLocation,p.packPrimaryMagazineMass));
  }
  // Desaturation changes only at injury/surrender transitions, not each
  // animation frame. Replayed appearance or kit changes refresh the palette.
  const downed=p.down&&!p.surrender;
  if(appearanceChanged||previousAppearance?.downed!==downed){
    for(const [material,original] of r.colors){
      material.color.copy(original);
      if(downed)material.color.lerp(DOWNED_TINT,.46);
      if(material instanceof THREE.MeshStandardMaterial)syncGearMarkedMaterials(material);
    }
  }
  if(previousAppearance){
    previousAppearance.key=appearanceKey;
    previousAppearance.downed=downed;
    previousAppearance.outfit=clothing;
    previousAppearance.primaryMass=p.packPrimaryMagazineMass;
  }else appearanceState.set(r,{key:appearanceKey,downed,outfit:clothing,primaryMass:p.packPrimaryMagazineMass});

 syncLiveUnifiedCarry(r,p,clothing.rigStyle,appearanceChanged);
 if(p.equipment?.slots.utility==='utility-light')setLiveUnifiedFlashlightAway(r,!!(p.handheldLightHeld||p.flashlightDropped||helmetLightFitted({equipment:p.equipment,wardrobe:p.wardrobe})));
 return clothing;
}
