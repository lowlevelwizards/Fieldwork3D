import {createOperatorShield} from './operator-shield-visuals.ts';
import type {ShieldModel} from './equipment-shields.ts';
/** Shared equipment inspection. Studio uses a detached, lazy catalog pose
 * with the same authored operator rig and a single WebGL renderer. */
import * as THREE from 'three';
import type {WeaponId} from './breach-combat.ts';
import type {EquipmentLoadout} from './equipment-loadouts.ts';
import type {WardrobeOptions} from './operator-wardrobe-data.ts';
import type {MagazineItem} from './breach-magazines.ts';
import {carryPlacementLedger} from './equipment-carry-placement.ts';
import {previewCarryFocus,type PreviewCarryLocation} from './equipment-preview-carry-focus.ts';
import {inspectEquipmentMesh,measureEquipmentMesh,
 type EquipmentInspectionTarget} from './equipment-visual-inspection.ts';
import {equippedFlashCharges,hasIssuedPrimary} from './equipment-loadouts.ts';
import type {WeaponConfiguration} from './equipment-weapon-assemblies.ts';
import {createOperatorRig,poseOperator,type OperatorRig} from './breach-operator-rig.ts';
import {releaseOperatorPreviewRig} from './operator-preview-rig-lifecycle.ts';
import {setEquipmentChoice,type LoadoutSlot} from './equipment-loadouts.ts';
import {resolvedWardrobe,initialWardrobe,setWardrobeStyle,type WardrobeSlot} from './operator-wardrobe-data.ts';
import {frameArmoryObject,frameStudioArmoryObject,visibleArmoryBounds,studioCatalogLightPositions,type ArmoryShotCategory}
 from './equipment-thumbnail-camera.ts';
import {copyLinearRgbaToSrgbFlipped} from './equipment-thumbnail-color.ts';
import {headsetThumbnailWardrobe,shemaghThumbnailWardrobe} from './operator-appearance-thumbnail-context.ts';
import {assembleVisibleThumbnail,wardrobeGarmentThumbnail,wardrobeAccessoryThumbnail,wardrobeGearMannequin,isCosmeticThumbnailSlot} from './equipment-wardrobe-thumbnail.ts';
import {inspectionPose,inspectionPoseFrame,type InspectionPoseId} from './operator-inspection-poses.ts';
import {equipmentPreviewVisualKey} from './equipment-preview-visual-key.ts';
import {clothesInspection} from './studio/clothes-inspection.ts';
import {detachedCatalogModel} from './studio/catalog-preview-model.ts';
import {studioFullViewDistance,STUDIO_OVERVIEW_PITCH} from './studio/full-view-fit.ts';
import {studioOrbitPitch,studioOrbitDelta} from './studio/camera-gesture.ts';
import {studioCarryComponentFrame,type StudioComponentFrame} from './studio/component-camera.ts';
import {studioThumbnailKey,readStudioThumbnail,rememberStudioThumbnail} from './studio/thumbnail-cache.ts';
import {buildGlockAppearance,clearGlockAppearance} from './weapons/geometry/glock-family-silhouettes.ts';
import type {GlockRecipe} from './arsenal/glock-saved-builds.ts';
import {studioEquipEnvelope,studioPoseProgress,studioHeadApproach} from './studio/presentation-context.ts';
import {sampleStudioAmbient,nextStudioReadiness} from './studio/presentation-timeline.ts';
import {sampleStudioVisualAction,studioVisualActionAllowed,type StudioVisualActionFrame} from './studio/visual-action.ts';
import {studioGestureFor,sampleStudioGesture,type StudioGestureFrame,type StudioGestureKind} from './studio/gear-gesture.ts';
import {sampleStudioSidearmInspection,type StudioSidearmFrame} from './studio/sidearm-inspection.ts';
import type {HandlingTransition} from './breach-handling-transition.ts';

/** Optional explicit authored configuration is for isolated thumbnail capture only. */
export type OperatorThumbnailTarget={kind:'operator';weapon:WeaponId;appearanceSeed:number;equipment:EquipmentLoadout;weaponConfiguration?:WeaponConfiguration;wardrobe?:WardrobeOptions;magazines:readonly MagazineItem[];portrait?:true;campaignFull?:true};
export type EquipmentThumbnailTarget=EquipmentInspectionTarget|OperatorThumbnailTarget|
 {kind:'gear';slot:LoadoutSlot;itemId:string;weaponConfiguration?:WeaponConfiguration;appearance?:{slot:WardrobeSlot;id:string};detailPreview?:{group:string;wardrobe:WardrobeOptions};secondaryPreview?:GlockRecipe;shieldPreview?:ShieldModel};
export type StudioCameraMemory=Readonly<{azimuth:number;zoom:number;pitch:number|null;distance:number|null;aspect:number}>;
export type EquipmentPreviewFocus='full'|'head'|'torso'|'weapon'|'carry'|'back'|'belt'|'legs';
const PREVIEW_FOCUS_TARGETS:Record<EquipmentPreviewFocus,readonly [number,number,number]>={
 full:[34,84,22],head:[57,66,23],torso:[38,69,22],
 weapon:[35,78,24],carry:[29,75,25],back:[38,77,26],
 belt:[25,64,19],legs:[16,85,19]
};
export class CampaignKitPreview{
 private host:HTMLElement;
 private operatorId:string;
 private readonly chromeOwner:'preview'|'studio';
 private readonly scene=new THREE.Scene();
 private readonly camera=new THREE.PerspectiveCamera(34,1,.1,700);
 private renderer:THREE.WebGLRenderer|null=null;
 private rig:OperatorRig|null=null;
 // SP1: offscreen catalog captures own a separate pose, never the live rig.
 private thumbnailRig:OperatorRig|null=null;
 private carryMarker:THREE.Mesh<THREE.RingGeometry,THREE.MeshBasicMaterial>|null=null;
 private selectedCarryLocation:PreviewCarryLocation|null=null;
 private selectedInspection:EquipmentInspectionTarget|null=null;
 private inspectedMesh:THREE.Object3D|null=null;
 private readonly inspectionBounds=new THREE.Box3();
 private inspectionBox:THREE.Box3Helper|null=null;
 private inspectionCenter:THREE.Vector3|null=null;
 private inspectionSize:THREE.Vector3|null=null;
 private currentEquipment:EquipmentLoadout|null=null;
 private visualSnapshot:{
  weapon:WeaponId;appearanceSeed:number;equipment:EquipmentLoadout;
  weaponConfiguration?:WeaponConfiguration;magazines:readonly MagazineItem[];
  wardrobe?:WardrobeOptions
 }|null=null;
 private readonly modelThumbCache=new Map<string,string>();
 private studioPlacementCache:{equipment:EquipmentLoadout;magazines:readonly MagazineItem[];value:ReturnType<typeof carryPlacementLedger>}|null=null;
 private visualKey:string|null=null;
 private static readonly MAX_THUMB_CACHE=96;
 // Reuse GPU color/depth attachments and the CPU readback surface across
 // visible equipment choices; a fresh GL render target per tile forces
 // driver allocation/deletion on the very frame that paints the thumbnail.
 private thumbnailTarget:THREE.WebGLRenderTarget|null=null;
 private thumbnailPixels:Uint8Array|null=null;
 private thumbnailCanvas:HTMLCanvasElement|null=null;
 // Async captures have a separate reusable FBO: legacy synchronous consumers
 // may still inspect an item while a GPU fence is pending. Never resize an
 // in-flight async readback target from the synchronous path.
 private thumbnailAsyncTarget:THREE.WebGLRenderTarget|null=null;
 private thumbnailAsyncPixels:Uint8Array|null=null;
 private thumbnailReadbackTail:Promise<void>=Promise.resolve();
 private thumbnailRevision=0;
 private observer:ResizeObserver|null=null;
 private azimuth=.72;
 private studioOrbitFrame:number|null=null;
 private pointerId:number|null=null;
 private lastX=0;
 private lastY=0;
 private studioManualPitch:number|null=null;
 private studioManualDistance:number|null=null;
 private studioManualAspect=1;
 private studioComponent:StudioComponentFrame|null=null;
 private downX=0;
 private downY=0;
 private movedOnPress=false;
 private onTapSlot:((slot:LoadoutSlot)=>void)|null=null;
 private activeHotspot:LoadoutSlot|null=null;
 private readonly hotspotButtons=new Map<LoadoutSlot,HTMLButtonElement>();
 private hotspotLayer:HTMLDivElement|null=null;
 private zoomScale=1;
 private showHeldWeapon=true;
 private clothesOnly=false;
 private visibleFace=false;
 private inspectionPoseId:InspectionPoseId='low';
 private inspectionAnimation=true;
 private studioSecondaryHeld=false;
 private studioRenderedFraction=0;
 private studioPoseMotion:{at:number;transition:HandlingTransition;fromFraction:number;toFraction:number}|null=null;
 private studioPendingFeedback:{slot:LoadoutSlot;physical:boolean}|null=null;
 private studioIdleVariation=false;
 private studioWeaponInspection=false;
 private studioActionAt:number|null=null;
 private studioGearContext:{slot:LoadoutSlot|null;component:string}|null=null;
 private studioGesture:{at:number;kind:StudioGestureKind}|null=null;
 private studioGestureCursor=0;
 private studioNextGestureAt=Infinity;
 private studioSidearmContext=false;
 private studioSidearmAt:number|null=null;
 private studioNextSidearmAt=Infinity;
 private studioNextActionAt=Infinity;
 private studioIdleNextAt=0;
 private studioReadinessCursor=0;
 private studioAmbientStarted=0;
 private studioDebugWitness=false;
 private studioBodyScales:readonly number[]|null=null;
 private studioHeadSampleAt=0;
 private studioFeedback:{at:number;nodes:{node:THREE.Object3D;y:number}[];pitch:number;yaw:number}|null=null;
 private poseToggle:HTMLButtonElement|null=null;
 onWeaponVisibilityChange:((held:boolean)=>void)|null=null;
 /** One projected white pip only for the actual selected visible mesh. */
 private selectedDot:HTMLDivElement|null=null;
 private dotTarget:EquipmentInspectionTarget|
  {kind:'gear';slot:LoadoutSlot;itemId:string}|null=null;
 private dotMesh:THREE.Object3D|null=null;
 private idleFrame:number|null=null;
 private idleLastPaint=0;
 private idleStarted=0;
 private idleQuietUntil=0;
 private idleBase:{headY:number;headX:number;chestZ:number;weaponX:number;hipY:number;chestY:number}|null=null;
 private readonly touchPointers=new Map<number,{x:number;y:number}>();
 private pinchDistance=0;
 private focusArea:EquipmentPreviewFocus='full';
 private focusHeight=26;
 private focusRadius=110;
 private focusRise=35;
 private focusFrame:number|null=null;
 /** The camera projection and WebGL backing surface change only on resize. */
 private studioBounds:THREE.Box3|null=null;
 private readonly studioBoundsSize=new THREE.Vector3();
 private readonly studioBoundsCenter=new THREE.Vector3();
 private readonly cameraAim=new THREE.Vector3();
 private readonly studioVisibilityChange=()=>{if(document.hidden){this.stopInspectionIdle();this.studioPoseMotion=null;this.studioPendingFeedback=null;this.host.dataset.studioPoseMotion='settled';}else{const now=performance.now();this.studioAmbientStarted=now;this.studioIdleNextAt=now+13000;this.repaintInspectionPose();this.startInspectionIdle();}};
 private renderedWidth=0;
 private renderedHeight=0;
 /** Coalesce bursty pointermove events to one render per display frame. */
 private dragFrame:number|null=null;
 /** ResizeObserver can fire several times while the armory layout settles. */
 private resizeFrame:number|null=null;
 constructor(host:HTMLElement,id:string,weapon:WeaponId,
  appearanceSeed:number,equipment:EquipmentLoadout,
  weaponConfiguration?:WeaponConfiguration,
  magazines:readonly MagazineItem[]=[],wardrobe?:WardrobeOptions,
  initialFocus:EquipmentPreviewFocus='full',initialAzimuth=.72,
  chromeOwner:'preview'|'studio'='preview'){
  this.host=host;this.operatorId=id;this.chromeOwner=chromeOwner;
  if(this.chromeOwner==='studio'){this.camera.fov=28;this.camera.updateProjectionMatrix();}
  // Restored operator angles also apply before the first paint, never as a
  // second frame after WebGL and procedural rig initialization.
  this.azimuth=Number.isFinite(initialAzimuth)?initialAzimuth:.72;
  // Apply the selected category framing before the first WebGL paint.
  // Setting it after construction would submit an unnecessary full-body frame.
  const [height,radius,rise]=PREVIEW_FOCUS_TARGETS[initialFocus];
  this.focusArea=initialFocus;
  this.focusHeight=height;this.focusRadius=radius;this.focusRise=rise;
  host.dataset.previewFocus=initialFocus;
  host.classList.add('campaign-kit-preview');
  host.setAttribute('role','group');
  host.tabIndex=0;
  host.setAttribute('aria-keyshortcuts',this.chromeOwner==='studio'?'ArrowLeft ArrowRight Home + -':'ArrowLeft ArrowRight Home');
  this.updateOrientationLabel();
  const profile=this.chromeOwner==='studio'&&new URLSearchParams(window.location.search).get('studioDebug')==='1';
  this.studioDebugWitness=profile;
  let phaseStart=profile?performance.now():0;
  const phase=(name:string)=>{if(!profile)return;const end=performance.now();performance.measure('studio-preview:'+name,{start:phaseStart,end});phaseStart=end;};
  try{
   this.renderer=new THREE.WebGLRenderer({
    antialias:this.chromeOwner==='studio',alpha:false,powerPreference:'low-power'});
   this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
   this.renderer.setClearColor(this.chromeOwner==='studio'?0xc4c7bd:0x1b2d2a,1);
   host.append(this.renderer.domElement);
   this.createHotspots();
   const studio=this.chromeOwner==='studio';
   const ambient=new THREE.HemisphereLight(studio?0xffffff:0xe0e6ce,studio?0x798a7f:0x1a2927,studio?1.65:2.6);
   const key=new THREE.DirectionalLight(studio?0xfff2d6:0xf2d6ac,2.3);
   if(studio){const fill=new THREE.DirectionalLight(0xaec5c2,.65);fill.position.set(-50,45,-60);this.scene.add(fill);}
   key.position.set(60,100,55);
   this.scene.add(ambient,key);
   phase('renderer-and-lighting');
   this.rig=createOperatorRig(id,'blue',studio);
   this.scene.add(this.rig.root);
   phase('rig-construction');
   this.updateEquipment(weapon,appearanceSeed,equipment,weaponConfiguration,
    magazines,wardrobe);
   phase('first-pose-and-draw');
   host.addEventListener('pointerdown',this.pointerDown);
   host.addEventListener('pointermove',this.pointerMove);
   host.addEventListener('pointerup',this.pointerUp);
   host.addEventListener('pointercancel',this.pointerUp);
   host.addEventListener('lostpointercapture',this.pointerUp);
   host.addEventListener('keydown',this.keyDown);
  if(this.chromeOwner==='studio')host.addEventListener('wheel',this.studioWheel,{passive:false});
   this.observer=new ResizeObserver(()=>this.scheduleResize());
   this.observer.observe(host);
   if(this.chromeOwner==='studio')document.addEventListener('visibilitychange',this.studioVisibilityChange);
   this.startInspectionIdle();
   // updateEquipment already painted the initial pose. Subsequent resize
   // notifications redraw only when dimensions actually change.
  }catch{
   // WebGL may be unavailable or its context limit already reached.
   this.dispose();
   const note=document.createElement('p');
   note.className='campaign-note';
   note.textContent='3D preview is unavailable on this device. Kit editing remains available.';
   host.append(note);
  }
 }
 /** The operator changes while the renderer and WebGL context remain alive. */
 setOperatorId(id:string):void{
  if(this.operatorId===id)return;
  this.clearStudioFeedback();this.studioPoseMotion=null;this.studioPendingFeedback=null;this.studioRenderedFraction=0;
  this.operatorId=id;
  this.studioBounds=null;this.studioComponent=null;this.studioManualPitch=null;this.studioManualDistance=null;this.studioBodyScales=null;this.studioHeadSampleAt=0;
  this.releaseThumbnailRig();
  this.visualKey=null;this.studioPlacementCache=null;this.thumbnailRevision++;if(this.chromeOwner!=='studio')this.modelThumbCache.clear();
  // Retire prior person's inspection without painting a stale, detached host.
  // The caller attaches the new host and draws the new pose immediately.
  this.dotTarget=null;this.dotMesh=null;
  if(this.selectedDot)this.selectedDot.hidden=true;
  this.selectedCarryLocation=null;this.selectedInspection=null;
  this.inspectedMesh=null;this.inspectionCenter=null;this.inspectionSize=null;
  if(this.carryMarker)this.carryMarker.visible=false;
  if(this.inspectionBox)this.inspectionBox.visible=false;
  delete this.host.dataset.carryHighlight;
  delete this.host.dataset.inspectedItem;
  delete this.host.dataset.inspectionVisible;
  this.idleStarted=performance.now();
 }
 /** A kit change updates the existing rig, without creating another WebGL context. */
 updateEquipment(weapon:WeaponId,appearanceSeed:number,equipment:EquipmentLoadout,
  weaponConfiguration?:WeaponConfiguration,magazines:readonly MagazineItem[]=[],
  wardrobe?:WardrobeOptions):void{
  if(!this.rig)return;
  // Update authority refs without forcing a full rig/GPU refresh on UI rerenders.
  this.currentEquipment=equipment;
  this.visualSnapshot={weapon,appearanceSeed,equipment,weaponConfiguration,magazines,wardrobe};
  const key=equipmentPreviewVisualKey(this.operatorId,weapon,appearanceSeed,
   equipment,weaponConfiguration,magazines,wardrobe);
  if(key===this.visualKey)return;
  const retainHead=this.chromeOwner==='studio'&&this.visualKey!==null&&this.inspectionAnimation&&!document.hidden&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const previousPitch=this.rig.head.rotation.x,previousYaw=this.rig.head.rotation.y;
  this.visualKey=key;
  this.studioPlacementCache=null;
  this.studioActionAt=null;this.studioGesture=null;this.studioSidearmAt=null;this.studioNextSidearmAt=performance.now()+10000;this.studioNextGestureAt=performance.now()+12000;this.studioNextActionAt=performance.now()+28000;
  this.studioPoseMotion=null;this.studioPendingFeedback=null;
  this.host.dataset.studioPoseMotion='settled';
  // A genuinely changed outfit invalidates pending asynchronous readbacks.
  this.thumbnailRevision++;
  if(this.chromeOwner!=='studio')this.modelThumbCache.clear();
  this.poseForThumb(weapon,appearanceSeed,equipment,weaponConfiguration,magazines,wardrobe);
  if(retainHead){const head=this.rig.head;head.rotation.x+=THREE.MathUtils.clamp(previousPitch-head.rotation.x,-.35,.35);head.rotation.y+=THREE.MathUtils.clamp(previousYaw-head.rotation.y,-.40,.40);this.studioHeadSampleAt=performance.now();}
  this.fitFullOperator(this.chromeOwner==='studio'&&this.focusArea==='full'&&this.studioManualDistance===null);
  this.refreshInspection();
  this.refreshSelectionDot();
  this.draw();
 }
 /** Bound encoded PNGs without interrupting pending GPU readbacks. */
 private rememberThumbnail(key:string,data:string):void{
  if(this.chromeOwner==='studio'){rememberStudioThumbnail(this.modelThumbCache,key,data,CampaignKitPreview.MAX_THUMB_CACHE);return;}
  if(!this.modelThumbCache.has(key)&&
   this.modelThumbCache.size>=CampaignKitPreview.MAX_THUMB_CACHE){
   const oldest=this.modelThumbCache.keys().next().value;
   if(oldest!==undefined)this.modelThumbCache.delete(oldest);
  }
  this.modelThumbCache.set(key,data);
 }
 /** The same battle rig pose, used for production and read-only thumbnail
  * captures; no separate model definitions or inventory state are created. */
 private poseForThumb(weapon:WeaponId,appearanceSeed:number,equipment:EquipmentLoadout,
  weaponConfiguration?:WeaponConfiguration,magazines:readonly MagazineItem[]=[],
  wardrobe?:WardrobeOptions,forceHeldWeapon=false,thumbnail=false,rig=this.rig,motion?:{transition?:HandlingTransition;fraction:number;action?:StudioVisualActionFrame;gesture?:StudioGestureFrame;sidearm?:StudioSidearmFrame}):void{
  if(!rig)return;
  if(rig===this.rig&&!thumbnail)this.clearStudioFeedback();
  const clothes=this.clothesOnly&&!thumbnail;
  if(clothes){const projected=clothesInspection(equipment,wardrobe,this.visibleFace);equipment=projected.equipment;wardrobe=projected.wardrobe;magazines=[];}
  const liveStudio=rig===this.rig&&!thumbnail&&this.chromeOwner==='studio';
  const cached=liveStudio&&!clothes?this.studioPlacementCache:null;
  const placements=cached&&cached.equipment===equipment&&cached.magazines===magazines?cached.value:carryPlacementLedger(equipment,magazines);
  if(liveStudio&&!clothes&&placements!==cached?.value)this.studioPlacementCache={equipment,magazines,value:placements};
  const fraction=liveStudio&&this.showHeldWeapon&&!clothes&&equipment.secondary?.weapon?(motion?.fraction??(this.studioSecondaryHeld?1:0)):0;
  if(liveStudio)this.studioRenderedFraction=fraction;
  poseOperator(rig,{x:0,z:0,heading:0,velocity:0,seconds:0,
   stride:0,injury:0,weapon,
   reload:0,reloadDuration:0,lastThrowAt:-100,lastDoorAt:-100,
   down:false,surrender:false,aiming:false,firing:false,turning:0,
   appearanceSeed,equipment,weaponConfiguration,wardrobe,
   magazineCarryLocations:placements.filter(item=>item.kind==='magazine')
    .map(item=>item.location),
   medicalCarryLocation:placements.find(item=>item.kind==='medical')?.location,
   utilityCarryLocation:placements.find(item=>item.kind==='utility')?.location,
   flashCharges:equippedFlashCharges(equipment),
   ...(fraction>0?{secondarySwitch:{active:fraction>=1?'secondary' as const:'primary' as const,desired:this.studioSecondaryHeld?'secondary' as const:'primary' as const,fraction},labPistolStance:'low' as const}:{}),
   ...(liveStudio&&motion?.transition?{handlingTransition:motion.transition}:{}),
   deterministic:true,...inspectionPoseFrame(this.inspectionPoseId,rig!==this.rig&&thumbnail?forceHeldWeapon:this.showHeldWeapon&&!clothes,thumbnail,forceHeldWeapon),
   ...(liveStudio&&motion?.action?motion.action:{}),...(liveStudio&&motion?.gesture?motion.gesture:{}),...(liveStudio&&fraction===1&&motion?.sidearm?motion.sidearm:{})},0);
  if(rig===this.rig)this.idleBase={
   headY:rig.head.rotation.y,headX:rig.head.rotation.x,
   chestZ:rig.chest.rotation.z,weaponX:rig.weapon.rotation.x,
   hipY:rig.hip.position.y,chestY:rig.chest.position.y
  };
 }

 /** Fit the visible operator instead of a fixed rig origin. */
 private fitFullOperator(force=false):void{
  if(this.chromeOwner==='studio'&&this.rig){
   if(this.studioBounds&&!force)return;
   // A new canonical fit supersedes any previously scheduled camera tween.
   // Otherwise an old closure can write obsolete dimensions after this fit.
   if(this.focusFrame!==null){cancelAnimationFrame(this.focusFrame);this.focusFrame=null;}
   this.rig.root.updateWorldMatrix(true,true);
   const bounds=visibleArmoryBounds(this.rig.root);
   this.studioBounds=bounds.isEmpty()?null:bounds;
   if(this.studioBounds){this.studioBounds.getSize(this.studioBoundsSize);this.studioBounds.getCenter(this.studioBoundsCenter);}
  }
  const [height,radius,rise]=this.operatorFocus(this.focusArea);
  this.focusHeight=height;this.focusRadius=radius;this.focusRise=rise;
 }
 /** The field rig is ~50 model-space units tall, but garments and weapon
  * attachments vary. Anchor each equipment view to the ACTUAL posed 3D
  * bounds and the camera FOV. Never use an unrelated 57-unit head pivot
  * or an upper distance clamp that crops tall kits on phone aspect ratios. */
 private operatorFocus(area:EquipmentPreviewFocus):readonly [number,number,number]{
  if(!this.rig)return PREVIEW_FOCUS_TARGETS[area];
  this.rig.root.updateWorldMatrix(true,true);
  const bounds=this.chromeOwner==='studio'&&this.studioBounds?this.studioBounds:new THREE.Box3().setFromObject(this.rig.root,true);
  if(bounds.isEmpty())return PREVIEW_FOCUS_TARGETS[area];
  const span=Math.max(1,bounds.max.y-bounds.min.y);
  const halfFov=Math.tan(THREE.MathUtils.degToRad(this.camera.fov*.5));
  const fitDistance=this.chromeOwner==='studio'?span/(2*halfFov)*1.22:Math.max(78,span/(2*halfFov)*1.2);
  if(this.chromeOwner==='studio'&&this.studioComponent?.area===area){
   const c=this.studioComponent;
   const height=c.headOffset===undefined?bounds.min.y+span*c.height:this.rig.head.getWorldPosition(this.cameraAim).y+c.headOffset;
   return [height,fitDistance*c.span,fitDistance*c.span*c.rise];
  }
  const heights:Record<EquipmentPreviewFocus,number>={
   full:.50,head:.65,torso:.55,weapon:.53,carry:.49,
   back:.55,belt:.43,legs:.39
  };
  const distances:Record<EquipmentPreviewFocus,number>={
   full:1,head:.98,torso:.98,weapon:1,carry:.99,
   back:1,belt:1,legs:1.01
  };
  return [bounds.min.y+span*heights[area],
   fitDistance*(this.chromeOwner==='studio'?(area==='full'||area==='carry'?1:area==='head'?.64:area==='legs'?.78:.85):distances[area]),this.chromeOwner==='studio'?span*.12:Math.min(22,span*.35)];
 }
 /** Render an equipped item's actual procedural 3D mesh in isolation, using
  * the EXISTING WebGL renderer (no second context, no icon substitutes).
  * A missing/unmounted model returns null and is labeled accordingly.
  * Caller may request alternate gear options; the active operator pose is
  * restored in finally before any presentation draw. */
 renderModelThumbnail(target:EquipmentThumbnailTarget):string|null{
  // Older carry editors require synchronous images. They retain that API.
  return this.captureModelThumbnail(target,false) as string|null;
 }
 async renderModelThumbnailAsync(target:EquipmentThumbnailTarget,isCurrent:()=>boolean=()=>true):Promise<string|null>{
  if(!isCurrent())return null;
  if(this.chromeOwner==='studio'&&this.renderer&&this.rig&&this.visualSnapshot){
   const hit=readStudioThumbnail(this.modelThumbCache,studioThumbnailKey(this.visualKey,target));if(hit!==undefined)return hit;
  }
  // Reserve a queue slot BEFORE the first await. Multiple category or
  // operator requests must not race the one reusable async GPU buffer.
  const requestedRevision=this.thumbnailRevision;
  const previous=this.thumbnailReadbackTail;
  let release:()=>void=()=>{};
  this.thumbnailReadbackTail=new Promise<void>(resolve=>{release=resolve;});
  await previous;
  try{
   if(!this.renderer||requestedRevision!==this.thumbnailRevision||!isCurrent())return null;
   const result=await this.captureModelThumbnail(target,true);
   // A category/roster consumer may retire while the GPU readback is in
   // flight without retiring this shared preview. Do not deliver stale
   // data to it. The reusable valid-key cache and queue still own their
   // existing lifetimes; the next caller can consume the cached image.
   return this.renderer&&requestedRevision===this.thumbnailRevision&&isCurrent()?result:null;
  }finally{release();}
 }
 private releaseThumbnailRig():void{
  const rig=this.thumbnailRig;this.thumbnailRig=null;rig?.dispose();
 }
 /** One lazy, detached pose owner per operator; one shared renderer. */
 private captureModelThumbnail(target:EquipmentThumbnailTarget,
  asynchronous:boolean):string|null|Promise<string|null>{
  if(!this.renderer||!this.rig||!this.visualSnapshot)return null;
  const key=this.chromeOwner==='studio'?studioThumbnailKey(this.visualKey,target):JSON.stringify(target);
  const previous=this.chromeOwner==='studio'?readStudioThumbnail(this.modelThumbCache,key):this.modelThumbCache.get(key);
  if(previous)return previous;
  const original=this.visualSnapshot;
  const studio=this.chromeOwner==='studio';
  if(target.kind==='operator'&&!studio)return null;
  // Debug-only witness compares the live transform state synchronously around
  // each GPU submission, before idle can advance on the next animation frame.
  const witness=studio&&new URLSearchParams(window.location.search).get('studioDebug')==='1';
  const live=this.rig;
  const fingerprint=()=>JSON.stringify([live.root,live.hip,live.chest,live.head,live.weapon].map(node=>[
   ...node.position.toArray(),...node.quaternion.toArray(),...node.scale.toArray()]));
  const before=witness?fingerprint():null,baseline=this.idleBase;
  let sidearm:THREE.Group|null=null,shieldModel:THREE.Group|null=null;
  try{
   const standaloneSidearm=target.kind==='gear'&&!!(target.secondaryPreview||target.shieldPreview);
   const captureRig=studio&&!standaloneSidearm?(this.thumbnailRig??=createOperatorRig(this.operatorId,'blue',true)):live;
   // An explicitly chosen cosmetic helmet does not override the catalog
   // preview for a DIFFERENT head item. Remove only that cosmetic override
   // during the temporary capture, then restore the real wardrobe below.
   let previewWardrobe=target.kind==='gear'&&target.detailPreview?target.detailPreview.wardrobe:target.kind==='gear'&&target.appearance?
    setWardrobeStyle(original.wardrobe??initialWardrobe(),target.appearance.slot,target.appearance.id):
    target.kind==='gear'&&target.slot==='head'&&
     target.itemId!==original.equipment.slots.head&&original.wardrobe?
    {...original.wardrobe,styles:{
      ...original.wardrobe.styles,headwear:undefined
    }}:original.wardrobe;
   const shemaghItem=target.kind==='gear'&&target.appearance?.slot==='facewear'&&target.appearance.id==='shemagh';
   const shemaghPosition=target.kind==='gear'&&target.detailPreview?.group==='face-wear'&&previewWardrobe?.styles.facewear==='shemagh';
   const shemaghCard=studio&&(shemaghItem||shemaghPosition);
   if(shemaghCard)previewWardrobe=shemaghThumbnailWardrobe(previewWardrobe??initialWardrobe(),
    shemaghPosition?previewWardrobe?.d2FaceMode:'draped');
   const headsetItem=studio&&target.kind==='gear'&&target.appearance?.slot==='headset'?target.appearance.id:undefined;
   const headsetMount=studio&&target.kind==='gear'&&target.detailPreview?.group==='headset-mount';
   if(headsetItem)previewWardrobe=headsetThumbnailWardrobe(previewWardrobe??initialWardrobe(),headsetItem);
   if(headsetMount&&previewWardrobe)previewWardrobe={...previewWardrobe,styles:{...previewWardrobe.styles,
    facewear:'face-none',eyewear:'eyes-none'}};
   let previewKit=target.kind==='gear'&&target.itemId!==original.equipment.slots[target.slot]?
    setEquipmentChoice(original.equipment,target.slot,target.itemId):
    original.equipment;
   const garment=target.kind==='gear'&&(target.appearance||target.detailPreview)&&['top','legs','feet','hands'].includes(target.slot);
   // Standalone clothing must not inherit vest/rig occlusion or the
   // corresponding baked receiver shadows from the selected operator.
   if(studio&&garment){
    const projected=clothesInspection(previewKit,previewWardrobe);
    previewKit=projected.equipment;previewWardrobe=projected.wardrobe;
   }
   if(target.kind==='operator')this.poseForThumb(target.weapon,target.appearanceSeed,target.equipment,target.weaponConfiguration,target.magazines,target.wardrobe,!(target.portrait||target.campaignFull)||hasIssuedPrimary(target.equipment),true,captureRig);
   else if(target.kind==='gear'&&target.shieldPreview){shieldModel=createOperatorShield(target.shieldPreview,live.weaponDark,live.weaponSteel,live.weaponLensMaterial);}
   else if(target.kind==='gear'&&target.secondaryPreview){sidearm=buildGlockAppearance(target.secondaryPreview.model,{customization:target.secondaryPreview.customization});}
   else if(target.kind==='gear'||studio){
    const weapon=target.kind==='gear'&&target.slot==='primary'&&target.itemId.startsWith('primary-')?
     target.itemId.slice(8) as WeaponId:original.weapon;
    this.poseForThumb(weapon,original.appearanceSeed,previewKit,
     target.kind==='gear'&&target.slot==='primary'&&target.weaponConfiguration?.weapon===weapon?target.weaponConfiguration:
      weapon===original.weapon?original.weaponConfiguration:undefined,
     studio&&garment?[]:original.magazines,previewWardrobe,target.kind==='gear'&&target.slot==='primary',true,captureRig);
   }
   let selected=shieldModel??sidearm??(target.kind==='operator'?captureRig.root:target.kind==='gear'?
    headsetMount?(previewWardrobe?.headsetMount==='rail'?captureRig.head:wardrobeAccessoryThumbnail(captureRig,'headset','active-comms')):
    shemaghCard?wardrobeAccessoryThumbnail(captureRig,'facewear','shemagh'):
    target.appearance&&isCosmeticThumbnailSlot(target.appearance.slot)?wardrobeAccessoryThumbnail(captureRig,target.appearance.slot,target.appearance.id):
    target.detailPreview&&target.slot==='head'&&/^(face-wear|mask-construction|goggle-position|frame-shape|identity-hair)$/.test(target.detailPreview.group)?captureRig.head:
    garment?wardrobeGarmentThumbnail(captureRig,target.slot,resolvedWardrobe(previewWardrobe,previewKit),target.detailPreview?.group==='hem',studio):
    this.catalogPreviewMesh(target.slot,target.itemId,previewKit,previewWardrobe,captureRig):
    inspectEquipmentMesh(captureRig,original.equipment,target));
   if(!selected)return null;
   if(studio&&target.kind==='gear'&&!garment&&!target.secondaryPreview&&!target.shieldPreview&&['head','armor','rig','belt','backpack'].includes(target.slot)&&selected!==captureRig.head){
    // The pose belongs to thumbnailRig, never the live operator. A head
    // accessory uses the same crop as a helmet with the chosen part visible.
    selected=wardrobeGearMannequin(captureRig,target.slot,selected)??selected;
   }
   selected.updateWorldMatrix(true,true);
   const isolated=selected.clone(true);
   isolated.matrixAutoUpdate=false;
   // Catalog weapons are authored in the local +X muzzle axis. Ignore
   // the animated parent grip, sling and operator transforms for the card.
   if(studio&&target.kind==='gear'&&target.slot==='primary')isolated.matrix.identity();
   else isolated.matrix.copy(selected.matrixWorld);
   // Preserve per-subpart visibility (hidden cap/rails are not real gear).
   const modelScene=new THREE.Scene();
   modelScene.background=new THREE.Color(this.chromeOwner==='studio'?0x263830:0x1b2d2a);
   modelScene.add(isolated);
   const bounds=this.chromeOwner==='studio'?visibleArmoryBounds(isolated):new THREE.Box3().setFromObject(isolated,true);
   if(bounds.isEmpty())return null;
   const shotBounds=target.kind==='operator'&&target.portrait&&studio?
    (()=>{const head=captureRig.head.getWorldPosition(new THREE.Vector3());
     // Focus on the actual head and shoulders, not a scaled full-body icon.
     const height=bounds.max.y-bounds.min.y;
     return new THREE.Box3(new THREE.Vector3(head.x-height*.19,head.y-height*.27,head.z-height*.19),
      new THREE.Vector3(head.x+height*.19,head.y+height*.15,head.z+height*.19));})():bounds;
   const center=shotBounds.getCenter(new THREE.Vector3());
   const category:ArmoryShotCategory=target.kind==='operator'?'operator':target.kind==='gear'?
    target.secondaryPreview?'sidearm':target.slot==='primary'?'weapon':
    (headsetItem||headsetMount)?'headset':target.slot==='head'?'head':garment&&target.slot==='top'?'top':garment&&target.slot==='legs'?'legs':garment&&target.slot==='feet'?'feet':
    target.slot==='armor'?'armor':target.slot==='rig'?'rig':
    target.slot==='belt'?'belt':target.slot==='backpack'?'backpack':'small':
    target.kind==='armor'?'armor':target.kind==='rig'?'rig':
    target.kind==='belt'?'belt':target.kind==='backpack'?'backpack':'small';
   const studioShot=this.chromeOwner==='studio'?frameStudioArmoryObject(shotBounds,category):null;
   const baseShot=studioShot??frameArmoryObject(bounds,category);
   // Campaign portraits need their own image aspect and pixel density.
   // Keep the orthographic bounds, expand horizontally for a square crop,
   // and leave ordinary Studio catalog images unchanged.
   const shot=target.kind==='operator'&&target.portrait&&studioShot?
    {...studioShot,width:320,height:320,halfWidth:studioShot.halfHeight}:
    target.kind==='operator'&&target.campaignFull?
     {...baseShot,width:480,height:672}:baseShot;
   const halfHeight=studioShot?Math.max(studioShot.halfHeight,target.kind==='operator'&&target.campaignFull?studioShot.halfWidth*shot.height/shot.width:0):0;
   const halfWidth=studioShot?(target.kind==='operator'&&(target.portrait||target.campaignFull)?halfHeight*shot.width/shot.height:studioShot.halfWidth):0;
   const camera=studioShot?new THREE.OrthographicCamera(-halfWidth,halfWidth,halfHeight,-halfHeight,.1,1200):new THREE.PerspectiveCamera(34,shot.width/shot.height,.1,1200);
   camera.position.copy(shot.position);
   camera.lookAt(shot.center);
   if(studio){
    // Match the neutral Studio preview rather than bleaching fabrics with
    // the older warm, over-bright item lights. Rear-facing packs get fill too.
    modelScene.add(new THREE.HemisphereLight(0xffffff,0x798a7f,target.kind==='operator'&&(target.portrait||target.campaignFull)?2.5:1.65));
    const positions=studioCatalogLightPositions(center,camera.position);
    const light=new THREE.DirectionalLight(0xfff2d6,2.3);
    const fill=new THREE.DirectionalLight(0xaec5c2,.65);
    light.position.copy(positions.key);fill.position.copy(positions.fill);
    light.target.position.copy(center);fill.target.position.copy(center);
    modelScene.add(light,light.target,fill,fill.target);
   }else{
    modelScene.add(new THREE.HemisphereLight(0xe1e9d8,0x293634,3.1));
    const light=new THREE.DirectionalLight(0xf2dbb8,2.4);
    light.position.set(center.x+40,center.y+65,center.z+55);
    modelScene.add(light);
   }
   // Render at the ITEM'S aspect ratio, never the operator viewport ratio.
   // One temporary offscreen target on the existing WebGL context; a 2D
   // readback canvas encodes a thumbnail without another WebGL renderer.
   // A distinct async FBO prevents a legacy synchronous carry preview from
   // resizing the target while its GPU readback has not completed.
   const asyncReadback=asynchronous&&
    typeof this.renderer.readRenderTargetPixelsAsync==='function'&&
    new URLSearchParams(window.location.search).get('thumbnailReadback')!=='sync';
   let targetBuffer=asyncReadback?this.thumbnailAsyncTarget:this.thumbnailTarget;
   if(!targetBuffer){
    targetBuffer=new THREE.WebGLRenderTarget(shot.width,shot.height,{
     depthBuffer:true,stencilBuffer:false});
    if(asyncReadback)this.thumbnailAsyncTarget=targetBuffer;
    else this.thumbnailTarget=targetBuffer;
   }else if(targetBuffer.width!==shot.width||targetBuffer.height!==shot.height){
    targetBuffer.setSize(shot.width,shot.height);
   }
   const previousTarget=this.renderer.getRenderTarget();
   const byteLength=shot.width*shot.height*4;
   let pixels=asyncReadback?this.thumbnailAsyncPixels:this.thumbnailPixels;
   if(!pixels||pixels.length!==byteLength)pixels=new Uint8Array(byteLength);
   if(asyncReadback)this.thumbnailAsyncPixels=pixels;
   else this.thumbnailPixels=pixels;
   const encode=():string|null=>{
    if(!this.thumbnailCanvas)this.thumbnailCanvas=document.createElement('canvas');
    const canvas=this.thumbnailCanvas;
    if(canvas.width!==shot.width)canvas.width=shot.width;
    if(canvas.height!==shot.height)canvas.height=shot.height;
    const context=canvas.getContext('2d');
    if(!context)return null;
    const image=context.createImageData(shot.width,shot.height);
    image.data.set(copyLinearRgbaToSrgbFlipped(pixels,shot.width,shot.height));
    context.putImageData(image,0,0);
    const data=canvas.toDataURL('image/png');
    return data.length>=128?data:null;
   };
   let pending:Promise<unknown>|null=null;
   let data:string|null=null;
   try{
    this.renderer.setRenderTarget(targetBuffer);
    this.renderer.render(modelScene,camera);
    if(asyncReadback){
     // Issue the fence while the GPU target is current, but restore the
     // operator framebuffer BEFORE awaiting it (as in Studio R7.7).
     pending=this.renderer.readRenderTargetPixelsAsync(targetBuffer,0,0,
      shot.width,shot.height,pixels);
    }else{
     this.renderer.readRenderTargetPixels(targetBuffer,0,0,
      shot.width,shot.height,pixels);
     data=encode();
    }
   }finally{
    this.renderer.setRenderTarget(previousTarget);
   }
   if(pending){
    const revision=this.thumbnailRevision;
    return pending.then(()=>{
     // Rapid roster swaps may retire the preview before the GPU resolves.
     if(!this.renderer||revision!==this.thumbnailRevision)return null;
     const result=encode();
     if(result)this.rememberThumbnail(key,result);
     return result;
    }).catch(()=>null);
   }
   if(data)this.rememberThumbnail(key,data);
   return data;
  }catch{return null;}
  finally{
   if(sidearm)clearGlockAppearance(sidearm);
   if(shieldModel)shieldModel.traverse(n=>{if(n instanceof THREE.Mesh)n.geometry.dispose();});
   if(!studio){
    this.poseForThumb(original.weapon,original.appearanceSeed,
     original.equipment,original.weaponConfiguration,
     original.magazines,original.wardrobe);
    this.refreshInspection();
    this.draw();
   }else if(witness){
    const data=this.host.dataset;
    data.thumbnailIsolationChecks=String(Number(data.thumbnailIsolationChecks??0)+1);
    if(before!==fingerprint()||baseline!==this.idleBase)
     data.thumbnailIsolationFailures=String(Number(data.thumbnailIsolationFailures??0)+1);
   }
  }
 }
 /** A catalog shot may show a detached copy of the actual authored item.
  * Live carry inspection still requires a physically visible mesh. */
 private catalogPreviewMesh(slot:LoadoutSlot,itemId:string,equipment:EquipmentLoadout,wardrobe?:WardrobeOptions,rig=this.rig):THREE.Object3D|null{
  if(!rig)return null;
  if(this.chromeOwner==='studio'&&slot==='utility'){
   if(itemId==='utility-wedge')return inspectEquipmentMesh(rig,equipment,{kind:'field',id:'wedge'});
   if(itemId==='utility-nvg'){
    const found:THREE.Object3D[]=[];
    rig.root.traverseVisible(node=>{if(node.userData.l15FunctionalNvg===true)found.push(node);});
    if(found[0])return found[0];
    const head=rig.visualKit.wardrobeHead;
    const layers=head.helmetField;
    const shell=resolvedWardrobe(wardrobe,equipment).headwear;
    // A bare head or cloth hat has no mounted module. Materialize the
    // canonical catalog asset only when that thumbnail is requested.
    if(!layers[shell]&&!layers.ach)head.deferredHeadwear.ach?.();
    return detachedCatalogModel((layers[shell]??layers.ach)?.modules['nvg-stowed']);
   }
  }
  if(this.chromeOwner==='studio'&&slot==='backpack'){
   const pack=rig.visualKit.packPreview;
   if(pack.active)return assembleVisibleThumbnail([
    {object:pack.active.root},...(pack.harness?[{object:pack.harness}]:[])
   ]);
  }
  if(this.chromeOwner==='studio'&&slot==='rig'){
   const looks=resolvedWardrobe(wardrobe,equipment),gear=rig.visualKit.wardrobeGear;
   const roots=[gear.rig[looks.rigStyle],gear.waistRig[looks.rigStyle]].filter((object):object is THREE.Group=>!!object);
   if(roots.length)return assembleVisibleThumbnail(roots.map(object=>({object})));
  }
  const worn=this.previewGearMesh(slot,itemId,equipment,wardrobe,rig);
  if(!worn&&this.chromeOwner==='studio'&&slot==='medical'&&itemId==='medical-trauma'&&equipment.slots.medical===itemId)
   return detachedCatalogModel(rig.medicalPouch);
  return worn;
 }
 private previewGearMesh(slot:LoadoutSlot,itemId:string,
  equipment:EquipmentLoadout,wardrobe?:WardrobeOptions,rig=this.rig):THREE.Object3D|null{
  if(!rig||itemId.endsWith('-none'))return null;
  const visual=rig.visualKit;
  const looks=resolvedWardrobe(wardrobe,equipment);
  // Wardrobe-authored equipment REPLACES the old generic shells. Query the
  // actual worn variant, or the picker previously reported NO MODEL while
  // a real armor/rig mesh was visibly attached to the operator.
  if(slot==='head')return visual.wardrobeHead.headwear[looks.headwear]??null;
  if(slot==='armor')
   return visual.wardrobeGear.armor[looks.armorStyle]??null;
  if(slot==='rig')return visual.wardrobeGear.rig[looks.rigStyle]??null;
  if(slot==='belt')return visual.wardrobeGear.belt[looks.beltStyle]??null;
  if(slot==='backpack')return visual.packPreview.active?.root??null;
  if(slot==='primary')return rig.weaponBody;
  if(slot==='tactical'&&itemId==='tactical-flash')return inspectEquipmentMesh(rig,equipment,{kind:'field',id:'flashbang'});
  if(slot==='medical'||slot==='utility')
   return inspectEquipmentMesh(rig,equipment,{kind:slot});
  return null;
 }

 /** Resolve the actual visible mesh for one carried object. No proxy gear
  * or inventory mutation; closed-pack contents explicitly remain concealed. */
 inspectCarryItem(target:EquipmentInspectionTarget|null):void{
  this.clearTransientSelection();
  this.selectedInspection=target;
  this.selectedCarryLocation=null;
  if(this.carryMarker)this.carryMarker.visible=false;
  delete this.host.dataset.carryHighlight;
  this.refreshInspection();
  if(target&&this.inspectedMesh)this.focusOn('carry',false);
  this.draw();
 }
 private refreshInspection():void{
  if(!this.rig||!this.currentEquipment)return;
  this.inspectedMesh=this.selectedInspection?
   inspectEquipmentMesh(this.rig,this.currentEquipment,this.selectedInspection):null;
  const result=measureEquipmentMesh(this.inspectedMesh);
  this.host.dataset.inspectedItem=this.selectedInspection?
   (this.selectedInspection.id??this.selectedInspection.kind):'';
  this.host.dataset.inspectionVisible=String(result.visible);
  this.inspectionCenter=result.center??null;
  this.inspectionSize=result.size??null;
  if(result.center&&result.size){
   this.inspectionBounds.setFromCenterAndSize(result.center,result.size);
   if(!this.inspectionBox){
    this.inspectionBox=new THREE.Box3Helper(this.inspectionBounds,0xc8efaf);
    this.inspectionBox.name='preview-only-real-mesh-outline';
    this.inspectionBox.renderOrder=1000;
    this.scene.add(this.inspectionBox);
   }
   this.inspectionBox.visible=true;
  }else if(this.inspectionBox)this.inspectionBox.visible=false;
 }
 /** Highlight the actual operator carrying position; no new renderer, stock
  * write, item mesh, physics or perpetual animation loop is created. */
 highlightCarryLocation(location:PreviewCarryLocation|null):void{
  if(!this.rig||!this.renderer)return;
  this.clearTransientSelection();
  if(this.inspectionBox)this.inspectionBox.visible=false;
  delete this.host.dataset.inspectedItem;
  if(!location){
   this.selectedCarryLocation=null;
   if(this.carryMarker){this.carryMarker.visible=false;this.draw();}
   delete this.host.dataset.carryHighlight;
   return;
  }
  if(location===this.selectedCarryLocation&&this.carryMarker?.visible)return;
  this.selectedCarryLocation=location;
  if(!this.carryMarker){
   const material=new THREE.MeshBasicMaterial({
    color:0xc8efaf,transparent:true,opacity:.88,depthTest:false,
    side:THREE.DoubleSide});
   this.carryMarker=new THREE.Mesh(new THREE.RingGeometry(5.5,6.2,24),material);
   this.carryMarker.name='preview-only-carry-zone-marker';
   this.carryMarker.renderOrder=1000;
  }
  const marker=this.carryMarker,socket=previewCarryFocus(location);
  // Never render a pack cue through the operator's chest.
  marker.material.depthTest=true;
  marker.material.depthWrite=false;
  marker.renderOrder=0;
  const bone=this.rig[socket.bone];
  if(marker.parent!==bone)bone.add(marker);
  marker.position.set(socket.x,socket.y,socket.z);
  marker.rotation.set(0,Math.PI/2,0);
  marker.scale.setScalar(socket.radius/6.2);
  marker.visible=true;
  this.host.dataset.carryHighlight=location;
  if(this.chromeOwner==='studio'){this.focusStudioComponent(studioCarryComponentFrame(location),true);}else this.focusOn('carry');
  this.draw();
 }
 /** Move one canvas between rebuilt HTML hosts while maintaining its view state. */
 attachHost(host:HTMLElement,drawImmediately=true):void{
  if(host===this.host)return;
  this.observer?.disconnect();
  if(this.resizeFrame!==null)cancelAnimationFrame(this.resizeFrame);
  this.resizeFrame=null;
  this.host.removeEventListener('pointerdown',this.pointerDown);
  this.host.removeEventListener('pointermove',this.pointerMove);
  this.host.removeEventListener('pointerup',this.pointerUp);
  this.host.removeEventListener('pointercancel',this.pointerUp);
  this.host.removeEventListener('lostpointercapture',this.pointerUp);
  this.host.removeEventListener('keydown',this.keyDown);
  this.host.removeEventListener('wheel',this.studioWheel);
  if(this.dragFrame!==null)cancelAnimationFrame(this.dragFrame);
  this.dragFrame=null;this.pointerId=null;this.host=host;
  host.dataset.previewFocus=this.focusArea;
  if(this.selectedCarryLocation)host.dataset.carryHighlight=this.selectedCarryLocation;
  if(this.selectedInspection)host.dataset.inspectedItem=
   this.selectedInspection.id??this.selectedInspection.kind;
  else delete host.dataset.carryHighlight;
  host.classList.add('campaign-kit-preview');
  host.setAttribute('role','img');
  host.tabIndex=0;
  host.setAttribute('aria-keyshortcuts',this.chromeOwner==='studio'?'ArrowLeft ArrowRight Home + -':'ArrowLeft ArrowRight Home');
  this.updateOrientationLabel();
  if(this.renderer)host.append(this.renderer.domElement);
  if(this.hotspotLayer)host.append(this.hotspotLayer);
  host.addEventListener('pointerdown',this.pointerDown);
  host.addEventListener('pointermove',this.pointerMove);
  host.addEventListener('pointerup',this.pointerUp);
  host.addEventListener('pointercancel',this.pointerUp);
  host.addEventListener('lostpointercapture',this.pointerUp);
  host.addEventListener('keydown',this.keyDown);
  if(this.chromeOwner==='studio')host.addEventListener('wheel',this.studioWheel,{passive:false});
  this.observer?.observe(host);
  // Campaign updates the rig immediately after a host swap; avoid a stale
  // pre-update render while preserving the default standalone behavior.
  if(drawImmediately)this.draw();
  // A detached host may stop the idle RAF before the new operator is mounted.
  // Resume the same preview loop without allocating a second WebGL renderer.
  if(this.idleFrame===null)this.startInspectionIdle();
 }
 isReady():boolean{return this.renderer!==null&&this.rig!==null;}
 /** Selection belongs to the caller; preview never commits kit changes. */
 setOnTapSlot(callback:((slot:LoadoutSlot)=>void)|null):void{
  this.onTapSlot=callback;
  this.createHotspots();
  this.syncHotspots();
 }
 setSelectedSlot(slot:LoadoutSlot,_changePresentation=true):void{
  this.activeHotspot=slot;
  this.syncHotspots();
 }
 /** Retire stale highlight geometry on any context change. */
 clearTransientSelection(redraw=true):void{
  this.dotTarget=null;this.dotMesh=null;
  if(this.selectedDot)this.selectedDot.hidden=true;
  this.selectedCarryLocation=null;
  this.selectedInspection=null;
  this.inspectedMesh=null;
  this.inspectionCenter=null;
  this.inspectionSize=null;
  if(this.carryMarker)this.carryMarker.visible=false;
  if(this.inspectionBox)this.inspectionBox.visible=false;
  delete this.host.dataset.carryHighlight;
  delete this.host.dataset.inspectedItem;
  delete this.host.dataset.inspectionVisible;
  if(redraw)this.draw();
 }
 /** Apply the Studio's retained view state in a single rig pose and paint.
  * Individual controls still use their own setters during direct interaction. */
 setStudioInspectionState(held:boolean,clothes:boolean,pose:InspectionPoseId,animation:boolean,visibleFace=false,secondaryHeld=false):void{
  if(this.chromeOwner!=='studio'||!inspectionPose(pose))return;
  const changed=this.showHeldWeapon!==held||this.clothesOnly!==clothes||
   this.inspectionPoseId!==pose||this.inspectionAnimation!==animation||this.visibleFace!==visibleFace||this.studioSecondaryHeld!==secondaryHeld;
  this.host.dataset.clothesOnly=String(clothes);this.host.dataset.visibleFace=String(clothes&&visibleFace);this.host.dataset.studioPose=pose;this.host.dataset.studioSecondaryHeld=String(secondaryHeld&&held&&!clothes&&!!this.visualSnapshot?.equipment.secondary?.weapon);
  if(!changed)return;
  const clothesChanged=this.clothesOnly!==clothes;
  const previous=this.inspectionPoseId,fromFraction=this.studioRenderedFraction,toFraction=secondaryHeld&&held&&!clothes&&this.visualSnapshot?.equipment.secondary?.weapon?1:0;
  const animate=!!this.rig&&held&&this.showHeldWeapon&&!clothes&&!this.clothesOnly&&animation&&this.inspectionAnimation&&previous!=='crouch'&&pose!=='crouch'&&(previous!==pose||Math.abs(fromFraction-toFraction)>.001)&&!document.hidden&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  this.showHeldWeapon=held;this.clothesOnly=clothes;this.inspectionPoseId=pose;this.inspectionAnimation=animation;this.visibleFace=visibleFace;this.studioSecondaryHeld=secondaryHeld;
  this.stopInspectionIdle();
  if(clothesChanged)this.clearTransientSelection(false);
  this.studioPoseMotion=null;this.studioPendingFeedback=null;
  if(animate)this.beginStudioPoseMotion(previous,pose,fromFraction,toFraction);
  else this.repaintInspectionPose();
  this.startInspectionIdle();
 }
 setClothesOnly(enabled:boolean):void{
  if(this.chromeOwner!=='studio'||enabled===this.clothesOnly)return;
  this.clothesOnly=enabled;this.host.dataset.clothesOnly=String(enabled);
  this.clearTransientSelection();this.repaintInspectionPose();
 }
 setWeaponPresentation(held:boolean):void{
  if(this.showHeldWeapon===held)return;
  this.showHeldWeapon=held;this.studioPoseMotion=null;this.studioPendingFeedback=null;
  this.onWeaponVisibilityChange?.(held);
  this.poseToggle?.setAttribute('aria-pressed',String(held));
  if(this.poseToggle)this.poseToggle.textContent=held?'HIDE WEAPON':'SHOW LOW READY';
  const state=this.visualSnapshot;
  if(!state)return;
  this.poseForThumb(state.weapon,state.appearanceSeed,state.equipment,
   state.weaponConfiguration,state.magazines,state.wardrobe);
  if(this.chromeOwner==='studio')this.fitFullOperator();
  this.refreshInspection();this.refreshSelectionDot();this.draw();
 }
 setInspectionPose(id:InspectionPoseId):void{
  if(!inspectionPose(id)||this.inspectionPoseId===id)return;
  this.inspectionPoseId=id;this.studioPoseMotion=null;this.studioPendingFeedback=null;this.stopInspectionIdle();this.repaintInspectionPose();
  this.startInspectionIdle();
 }
 setInspectionAnimation(enabled:boolean):void{
  if(this.inspectionAnimation===enabled)return;
  this.inspectionAnimation=enabled;this.studioPoseMotion=null;this.studioPendingFeedback=null;this.stopInspectionIdle();this.repaintInspectionPose();
  this.startInspectionIdle();
 }
 private beginStudioPoseMotion(from:InspectionPoseId,to:InspectionPoseId,fromFraction:number,toFraction:number):void{
  const r=this.rig;if(!r)return;
  this.studioPoseMotion={at:performance.now(),fromFraction,toFraction,transition:{from:inspectionPose(from)!.handlingOverride,to:inspectionPose(to)!.handlingOverride,alpha:0,fromProfile:r.handlingProfile??undefined,fromWeapon:{origin:r.weapon.position.clone(),rotation:r.weapon.rotation.clone()}}};
  this.host.dataset.studioPoseMotion='active';
 }
 setStudioIdleVariation(enabled:boolean,weaponInspection=false):void{
  if(this.studioIdleVariation===enabled&&this.studioWeaponInspection===weaponInspection)return;
  this.studioIdleVariation=enabled;this.studioWeaponInspection=weaponInspection;const now=performance.now();this.studioNextActionAt=weaponInspection?now+28000:Infinity;this.cancelStudioVisualAction();this.studioIdleNextAt=now+(weaponInspection?4500:13000);this.studioAmbientStarted=now;this.studioReadinessCursor=0;
 }
 private sampleStudioPoseMotion(now:number):boolean{
  const motion=this.studioPoseMotion,state=this.visualSnapshot;
  if(!motion||!state)return false;
  const alpha=studioPoseProgress((now-motion.at)/1000,Math.abs(motion.fromFraction-motion.toFraction)>.001);
  const fraction=motion.fromFraction+(motion.toFraction-motion.fromFraction)*alpha;
  this.poseForThumb(state.weapon,state.appearanceSeed,state.equipment,state.weaponConfiguration,state.magazines,state.wardrobe,false,false,this.rig,{fraction,transition:alpha<1?{...motion.transition,alpha}:undefined});
  if(alpha>=1){
   this.studioPoseMotion=null;this.host.dataset.studioPoseMotion='settled';this.studioIdleNextAt=Math.max(this.studioIdleNextAt,now+(this.studioWeaponInspection?1500:10000));
   const pending=this.studioPendingFeedback;this.studioPendingFeedback=null;
   if(pending)this.playStudioEquipFeedback(pending.slot,pending.physical);
  }
  return true;
 }
 setStudioSidearmContext(enabled:boolean):void{
  if(this.studioSidearmContext===enabled)return;this.studioSidearmContext=enabled;this.cancelStudioSidearmInspection();this.studioNextSidearmAt=performance.now()+10000;
 }
 private cancelStudioSidearmInspection(repaint=true):void{
  if(this.studioSidearmAt===null)return;this.studioSidearmAt=null;this.host.dataset.studioSidearmInspection='settled';if(repaint)this.repaintInspectionPose();
 }
 private sampleStudioSidearmFrame(now:number):boolean{
  const s=this.visualSnapshot;if(!this.studioSidearmContext||!s?.equipment.secondary?.weapon||!this.rig||!this.showHeldWeapon||this.clothesOnly||!this.studioSecondaryHeld||this.studioPoseMotion||this.studioFeedback||this.pointerId!==null||this.touchPointers.size){this.cancelStudioSidearmInspection();return false;}
  if(this.studioSidearmAt===null){if(now<this.studioNextSidearmAt)return false;this.studioSidearmAt=now;this.host.dataset.studioSidearmInspection='active';}
  const sidearm=sampleStudioSidearmInspection((now-this.studioSidearmAt)/1000);if(!sidearm){this.cancelStudioSidearmInspection();this.studioNextSidearmAt=now+18000;return true;}
  this.poseForThumb(s.weapon,s.appearanceSeed,s.equipment,s.weaponConfiguration,s.magazines,s.wardrobe,false,false,this.rig,{fraction:1,sidearm});return true;
 }
 setStudioGearContext(slot:LoadoutSlot|null,component:string,enabled:boolean):void{
  const next=enabled?{slot,component}:null;
  if(next?.slot===this.studioGearContext?.slot&&next?.component===this.studioGearContext?.component)return;
  this.cancelStudioGearGesture();this.studioGearContext=next;this.studioNextGestureAt=performance.now()+12000;this.studioGestureCursor=0;
 }
 private cancelStudioGearGesture(repaint=true):void{
  if(!this.studioGesture)return;this.studioGesture=null;this.host.dataset.studioGearGesture='settled';if(repaint)this.repaintInspectionPose();
 }
 private sampleStudioGearGestureFrame(now:number):boolean{
  const context=this.studioGearContext,state=this.visualSnapshot;
  if(!context||!state||!this.rig||this.studioActionAt!==null||this.studioSecondaryHeld||this.studioPoseMotion||this.studioFeedback||this.pointerId!==null||this.touchPointers.size||(context.slot==='primary'&&(!this.showHeldWeapon||this.clothesOnly))){this.cancelStudioGearGesture();return false;}
  if(!this.studioGesture){if(now<this.studioNextGestureAt||(context.slot==='primary'&&this.inspectionPoseId!=='low'))return false;const looks=resolvedWardrobe(state.wardrobe??initialWardrobe(),state.equipment),kind=studioGestureFor(context.slot,context.component,looks,this.studioGestureCursor++);if(!kind){this.studioNextGestureAt=now+18000;return false;}this.studioGesture={at:now,kind};this.host.dataset.studioGearGesture=kind;}
  const gesture=sampleStudioGesture(this.studioGesture.kind,(now-this.studioGesture.at)/1000,this.showHeldWeapon&&!this.clothesOnly);
  if(!gesture){this.cancelStudioGearGesture();this.studioNextGestureAt=now+20000;this.studioIdleNextAt=now+7000;this.studioAmbientStarted=now;return true;}
  this.poseForThumb(state.weapon,state.appearanceSeed,state.equipment,state.weaponConfiguration,state.magazines,state.wardrobe,false,false,this.rig,{fraction:0,gesture});return true;
 }
 private cancelStudioVisualAction(repaint=true):void{
  if(this.studioActionAt===null)return;this.studioActionAt=null;this.host.dataset.studioVisualAction='settled';
  if(repaint)this.repaintInspectionPose();
 }
 private sampleStudioVisualActionFrame(now:number):boolean{
  const state=this.visualSnapshot;if(!state||!this.rig)return false;
  const allowed=studioVisualActionAllowed({weaponInspection:this.studioWeaponInspection,held:this.showHeldWeapon,clothes:this.clothesOnly,secondary:this.studioSecondaryHeld,moving:!!this.studioPoseMotion||!!this.studioGesture,feedback:!!this.studioFeedback,dragging:this.pointerId!==null||this.touchPointers.size>0,hasSpare:state.magazines.length>0});
  if(!allowed){this.cancelStudioVisualAction();return false;}
  if(this.studioActionAt===null){if(now<this.studioNextActionAt||this.inspectionPoseId!=='low')return false;this.studioActionAt=now;this.host.dataset.studioVisualAction='active';}
  const action=sampleStudioVisualAction(state.weapon,(now-this.studioActionAt)/1000);
  if(!action){this.cancelStudioVisualAction();this.studioNextActionAt=now+32000;this.studioIdleNextAt=now+8000;this.studioAmbientStarted=now;return true;}
  this.poseForThumb(state.weapon,state.appearanceSeed,state.equipment,state.weaponConfiguration,state.magazines,state.wardrobe,false,false,this.rig,{fraction:0,action});return true;
 }
 private stopInspectionIdle():void{
  this.cancelStudioSidearmInspection(false);this.cancelStudioGearGesture(false);this.cancelStudioVisualAction(false);this.clearStudioFeedback();
  if(this.idleFrame!==null)cancelAnimationFrame(this.idleFrame);
  this.idleFrame=null;
 }
 private repaintInspectionPose():void{
  const state=this.visualSnapshot;if(!state)return;
  this.poseForThumb(state.weapon,state.appearanceSeed,state.equipment,
   state.weaponConfiguration,state.magazines,state.wardrobe);
  this.fitFullOperator();this.refreshInspection();this.refreshSelectionDot();this.draw();
 }
 zoomBy(factor:number):void{
  if(!Number.isFinite(factor)||factor<=0)return;
  this.zoomScale=THREE.MathUtils.clamp(this.zoomScale*factor,.55,1.65);
  this.draw();
 }
 getZoomScale():number{return this.zoomScale;}
 setZoomScale(value:number):void{if(!Number.isFinite(value))return;const next=THREE.MathUtils.clamp(value,.55,1.65);if(next===this.zoomScale)return;this.zoomScale=next;this.draw();}
 resetZoom():void{this.setZoomScale(1);}
 private createHotspots():void{
  if(!this.renderer||this.hotspotLayer||!this.onTapSlot)return;
  const layer=document.createElement('div');
  layer.className='campaign-kit-hotspots';
  layer.setAttribute('aria-label','Interactive equipment positions');
  if(this.chromeOwner==='preview'){
  for(const [slot,label] of [
   ['head','Head'],['armor','Armor'],['rig','Chest rig'],['belt','Belt'],
   ['backpack','Backpack'],['primary','Weapon'],
   ['medical','Medical'],['utility','Tool']
  ] as const){
   const dot=document.createElement('button');
   dot.type='button';dot.className='campaign-kit-hotspot';
   dot.dataset.slot=slot;dot.textContent='•';
   dot.setAttribute('aria-label','Inspect '+label+' equipment');
   dot.title='Inspect '+label;
   dot.addEventListener('pointerdown',event=>event.stopPropagation());
   dot.addEventListener('pointerup',event=>event.stopPropagation());
   dot.addEventListener('click',event=>{
    event.stopPropagation();this.activeHotspot=slot;
    this.onTapSlot?.(slot);this.syncHotspots();
   });
   layer.append(dot);this.hotspotButtons.set(slot,dot);
  }
  const zoom=document.createElement('div');
  zoom.className='campaign-kit-zoom';
  for(const [label,factor] of [['+',.83],['−',1.2]] as const){
   const control=document.createElement('button');
   control.type='button';control.textContent=label;
   control.setAttribute('aria-label',factor<1?'Zoom into operator':'Zoom out of operator');
   control.addEventListener('pointerdown',event=>event.stopPropagation());
   control.addEventListener('click',event=>{
    event.stopPropagation();this.zoomBy(factor);
   });
   zoom.append(control);
  }
  layer.append(zoom);
  const pose=document.createElement('button');
  pose.type='button';pose.className='campaign-kit-preview-pose-toggle';
  pose.textContent=this.showHeldWeapon?'HIDE WEAPON':'SHOW LOW READY';
  pose.setAttribute('aria-pressed',String(this.showHeldWeapon));
  pose.setAttribute('aria-label','Toggle neutral equipment inspection and held weapon view');
  pose.addEventListener('pointerdown',event=>event.stopPropagation());
  pose.addEventListener('click',event=>{
   event.stopPropagation();this.setWeaponPresentation(!this.showHeldWeapon);
  });
  layer.append(pose);this.poseToggle=pose;
  }
  const pip=document.createElement('div');
  pip.className='campaign-kit-selected-dot';pip.hidden=true;
  pip.setAttribute('aria-hidden','true');
  layer.append(pip);this.selectedDot=pip;
  this.hotspotLayer=layer;this.host.append(layer);
  this.syncHotspots();
 }
 /** Select the ACTUAL worn/carry mesh, without a bounding-box outline or
  * camera jump. No phantom marker if the option is not equipped/visible. */
 selectItemDot(target:EquipmentInspectionTarget|
  {kind:'gear';slot:LoadoutSlot;itemId:string}|null):void{
  this.dotTarget=target;this.refreshSelectionDot();
  this.idleQuietUntil=performance.now()+550;
  this.draw();
 }
 private refreshSelectionDot():void{
  if(!this.rig||!this.currentEquipment||!this.dotTarget){
   this.dotMesh=null;if(this.selectedDot)this.selectedDot.hidden=true;return;
  }
  const t=this.dotTarget;
  const selected=t.kind==='gear'?
   (this.currentEquipment.slots[t.slot]===t.itemId?
    this.previewGearMesh(t.slot,t.itemId,this.currentEquipment,
     this.visualSnapshot?.wardrobe):null):
   inspectEquipmentMesh(this.rig,this.currentEquipment,t);
  this.dotMesh=selected;
  if(!selected&&this.selectedDot)this.selectedDot.hidden=true;
 }
 private syncSelectionDot():void{
  const dot=this.selectedDot,mesh=this.dotMesh;
  if(!dot||!mesh||!this.rig){if(dot)dot.hidden=true;return;}
  const result=measureEquipmentMesh(mesh);
  if(!result.visible||!result.center){dot.hidden=true;return;}
  const center=result.center.clone();
  // Put the pip on the surface closest to the camera, not inside the item.
  // This makes caps, armor and weapon parts reliably selectable.
  const direction=center.clone().sub(this.camera.position).normalize();
  const ray=new THREE.Raycaster(this.camera.position,direction,.1,700);
  const surface=ray.intersectObject(mesh,true)[0];
  if(!surface){dot.hidden=true;return;}
  const closest=ray.intersectObject(this.rig.root,true)[0];
  // Another model part in front means the selection is concealed.
  let ancestor:THREE.Object3D|null=closest?.object??null;
  let same=false;
  while(ancestor){if(ancestor===mesh){same=true;break;}ancestor=ancestor.parent;}
  if(closest&&!same&&closest.distance<surface.distance-.8){
   dot.hidden=true;return;
  }
  const screen=surface.point.clone().project(this.camera);
  if(screen.z<-.9||screen.z>1||Math.abs(screen.x)>.9||Math.abs(screen.y)>.9){
   dot.hidden=true;return;
  }
  dot.hidden=false;
  dot.style.left=((screen.x+1)*50).toFixed(2)+'%';
  dot.style.top=((1-screen.y)*50).toFixed(2)+'%';
 }
 private syncHotspots():void{
  if(!this.hotspotLayer||!this.rig||!this.renderer)return;
  // The phone layout intentionally hides every projected category button.
  // Do not traverse the full rig and all worn gear bounds on each 15 Hz
  // breathing frame merely to re-hide those buttons. The independently
  // selected white dot must still follow its real mesh on mobile.
  if(this.chromeOwner==='studio'){this.syncSelectionDot();return;}
  if(this.host.clientWidth<=620){
   this.syncSelectionDot();
   for(const button of this.hotspotButtons.values())
    if(!button.hidden)button.hidden=true;
   return;
  }
  this.rig.root.updateWorldMatrix(true,true);
  this.camera.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(this.rig.root);
  if(bounds.isEmpty())return;
  const center=bounds.getCenter(new THREE.Vector3());
  const height=bounds.max.y-bounds.min.y;
  const groups=this.rig.visualKit.wardrobeGear;
  const worn:Partial<Record<LoadoutSlot,THREE.Object3D[]>>={
   armor:Object.values(groups.armor),rig:Object.values(groups.rig),
   belt:Object.values(groups.belt),backpack:this.rig.visualKit.packPreview.active?[this.rig.visualKit.packPreview.active.root]:[],
   primary:[this.rig.weaponBody]
  };
  const fallback:Partial<Record<LoadoutSlot,[number,number,number]>>={
   head:[0,.87,0],armor:[-.11,.69,.02],rig:[.10,.59,.06],
   belt:[-.12,.42,.02],backpack:[0,.63,-.17],
   primary:[.28,.52,.15],medical:[.18,.4,.06],utility:[-.22,.4,.06]
  };
  this.syncSelectionDot();
  for(const [slot,button] of this.hotspotButtons){
   const meshes=worn[slot]??[];
   const mesh=meshes.find(item=>item.visible&&item.parent);
   const itemBounds=mesh?new THREE.Box3().setFromObject(mesh,true):null;
   const local=fallback[slot]??[0,.5,0];
   const point=itemBounds&&!itemBounds.isEmpty()?
    itemBounds.getCenter(new THREE.Vector3()):
    new THREE.Vector3(center.x+local[0]*height,
     bounds.min.y+local[1]*height,center.z+local[2]*height);
   const projected=point.project(this.camera);
   const onScreen=projected.z>=-1&&projected.z<=1&&
    Math.abs(projected.x)<.92&&Math.abs(projected.y)<.92;
   // Three well-spaced front-side markers are legible on a phone.
   // The bottom equipment buttons remain the explicit accessible fallback
   // for armor, medical, tools and the weapon's hidden/holstered state.
   const compact=this.host.clientWidth<=620;
   const rear=Math.sin(this.azimuth)<-.15;
   const reduced=compact&&(
    slot==='armor'||slot==='medical'||slot==='utility'||
    (slot==='primary'&&!this.showHeldWeapon));
   const hiddenSide=slot==='backpack'?!rear:rear&&slot==='rig';
   // Side icons and ray-picked real meshes serve every slot on mobile.
   // Projected pips only remain available on larger inspection workspaces.
   button.hidden=compact||!onScreen||hiddenSide||reduced;
   button.style.left=((projected.x+1)*50).toFixed(2)+'%';
   button.style.top=((1-projected.y)*50).toFixed(2)+'%';
   button.setAttribute('aria-pressed',String(slot===this.activeHotspot));
  }
 }
 private tapEquipmentAt(clientX:number,clientY:number):void{
  if(!this.rig||!this.onTapSlot||!this.renderer)return;
  const rect=this.host.getBoundingClientRect();
  if(rect.width<2||rect.height<2)return;
  const xy=new THREE.Vector2(
   ((clientX-rect.left)/rect.width)*2-1,
   -((clientY-rect.top)/rect.height)*2+1
  );
  const ray=new THREE.Raycaster();
  this.rig.root.updateMatrixWorld(true);
  this.camera.updateMatrixWorld(true);
  ray.setFromCamera(xy,this.camera);
  const hit=ray.intersectObject(this.rig.root,true)[0];
  // A tap on empty stage retires transient callouts, never another category.
  if(!hit){this.clearTransientSelection();return;}
  const ancestorOf=(candidate:THREE.Object3D,parent:THREE.Object3D)=>{
   let node:THREE.Object3D|null=candidate;
   while(node){if(node===parent)return true;node=node.parent;}
   return false;
  };
  const worn=this.rig.visualKit.wardrobeGear;
  const match=(groups:Record<string,THREE.Object3D>)=>
   Object.values(groups).some(mesh=>ancestorOf(hit.object,mesh));
  let slot:LoadoutSlot;
  if(ancestorOf(hit.object,this.rig.weaponBody))slot='primary';
  else if(this.rig.visualKit.packPreview.active&&ancestorOf(hit.object,this.rig.visualKit.packPreview.active.root))slot='backpack';
  else if(match(worn.belt))slot='belt';
  else if(match(worn.rig))slot='rig';
  else if(match(worn.armor))slot='armor';
  else{
   const extents=new THREE.Box3().setFromObject(this.rig.root);
   const ratio=(hit.point.y-extents.min.y)/Math.max(1,
    extents.max.y-extents.min.y);
   slot=ratio>.75?'head':ratio>.48?'armor':ratio>.26?'belt':'legs';
  }
  this.activeHotspot=slot;this.onTapSlot(slot);this.syncHotspots();
 }
 /** Keep rotation discoverable and usable without touch or a mouse. */
 private updateOrientationLabel():void{
  const degrees=((Math.round(this.azimuth*180/Math.PI)%360)+360)%360;
  const target:Record<EquipmentPreviewFocus,string>={
   full:'Full operator',head:'Head',torso:'Torso',
   weapon:'Weapon',carry:'Carried equipment',back:'Back',belt:'Belt',legs:'Legs'
  };
  this.host.setAttribute('aria-label','Rotatable, tappable 3D preview of '+
   this.operatorId+' with equipped gear. '+target[this.focusArea]+
   ' view. View angle '+degrees+
   ' degrees. Use Left and Right arrow keys to rotate; Home resets the angle.');
 }
 private claimStudioCamera():void{
  if(this.chromeOwner!=='studio')return;
  this.cancelStudioOrbit();if(this.focusFrame!==null){cancelAnimationFrame(this.focusFrame);this.focusFrame=null;}
  if(this.studioManualDistance!==null)return;
  const target=this.inspectionCenter??this.cameraAim.set(0,this.focusHeight,0);
  const center=!this.inspectionCenter&&this.focusArea==='full'&&this.studioBounds?this.studioBoundsCenter:target;
  const dx=this.camera.position.x-center.x,dy=this.camera.position.y-center.y,dz=this.camera.position.z-center.z;
  this.studioManualDistance=Math.max(1,Math.hypot(dx,dy,dz)/this.zoomScale);
  this.studioManualPitch=studioOrbitPitch(Math.atan2(dy,Math.hypot(dx,dz)));
  this.studioManualAspect=this.camera.aspect;
 }
 private studioWheel=(event:WheelEvent)=>{
  if(!this.renderer||this.chromeOwner!=='studio')return;
  event.preventDefault();this.claimStudioCamera();
  const pixels=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?this.host.clientHeight:1);
  this.zoomBy(Math.exp(THREE.MathUtils.clamp(pixels,-180,180)*.002));
 };
 private keyDown=(event:KeyboardEvent)=>{
  if(this.chromeOwner==='studio'&&this.renderer&&['+','=','-','_'].includes(event.key)){event.preventDefault();this.claimStudioCamera();this.zoomBy(event.key==='+'||event.key==='='?.88:1/.88);return;}
  if(this.chromeOwner==='studio'&&this.renderer&&['ArrowUp','ArrowDown'].includes(event.key)){event.preventDefault();this.claimStudioCamera();this.studioManualPitch=studioOrbitPitch((this.studioManualPitch??0)+(event.key==='ArrowUp'?1:-1)*.08);this.draw();return;}
  if(!this.renderer||!['ArrowLeft','ArrowRight','Home'].includes(event.key))return;
  event.preventDefault();
  if(this.dragFrame!==null)cancelAnimationFrame(this.dragFrame);
  this.dragFrame=null;
  // The same idempotent camera path powers buttons and keyboard. Home
  // restores the original angle but never discards the active kit focus.
  if(event.key==='Home'){if(this.chromeOwner==='studio')this.resetZoom();this.resetOrientation();return;}
  this.claimStudioCamera();this.rotateBy((event.key==='ArrowRight'?1:-1)*(event.shiftKey?15:5));
 };
 private pointerDown=(event:PointerEvent)=>{
  this.cancelStudioOrbit();
  this.idleQuietUntil=performance.now()+1200;
  if(this.chromeOwner==='studio'){this.cancelStudioSidearmInspection();this.studioNextSidearmAt=performance.now()+10000;this.cancelStudioGearGesture();this.studioNextGestureAt=performance.now()+12000;this.cancelStudioVisualAction();this.studioNextActionAt=Math.max(this.studioNextActionAt,performance.now()+12000);}
  // Ignore secondary touch contacts and non-primary mouse/pen buttons.
  // An ignored press must not capture the preview or block the next drag.
  if(event.target instanceof Element&&
   event.target.closest('.campaign-kit-hotspot'))return;
  if(event.pointerType==='touch'){
   this.touchPointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
   if(this.touchPointers.size===2){
    const [a,b]=[...this.touchPointers.values()];
    this.pinchDistance=Math.hypot(a.x-b.x,a.y-b.y);
    this.movedOnPress=true;
   }
  }
  if(this.pointerId!==null||!event.isPrimary||event.button!==0)return;
  this.pointerId=event.pointerId;this.lastX=event.clientX;this.lastY=event.clientY;
  this.downX=event.clientX;this.downY=event.clientY;
  this.movedOnPress=false;
  try{this.host.setPointerCapture(event.pointerId);}catch{/* optional */}
 };
 private pointerMove=(event:PointerEvent)=>{
  if(event.pointerType==='touch'&&this.touchPointers.has(event.pointerId)){
   this.touchPointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
   if(this.touchPointers.size>=2){
    const [a,b]=[...this.touchPointers.values()];
    const distance=Math.hypot(a.x-b.x,a.y-b.y);
    if(this.pinchDistance>5){this.claimStudioCamera();this.zoomBy(this.pinchDistance/Math.max(5,distance));}
    this.pinchDistance=distance;this.movedOnPress=true;
    return;
   }
  }
  if(event.pointerId!==this.pointerId)return;
  const delta=event.clientX-this.lastX,dy=event.clientY-this.lastY;
  if(Math.abs(event.clientX-this.downX)>7||
   Math.abs(event.clientY-this.downY)>7)this.movedOnPress=true;
  if(!delta&&(!dy||this.chromeOwner!=='studio'))return;
  if(this.chromeOwner==='studio'){this.claimStudioCamera();const orbit=studioOrbitDelta(this.azimuth,this.studioManualPitch??0,delta,dy);this.azimuth=orbit.azimuth;this.studioManualPitch=orbit.pitch;}
  else this.azimuth+=delta*.012;
  this.lastX=event.clientX;this.lastY=event.clientY;
  if(this.dragFrame===null)this.dragFrame=requestAnimationFrame(()=>{
   this.dragFrame=null;this.draw();
  });
 };
 private pointerUp=(event:PointerEvent)=>{
  this.touchPointers.delete(event.pointerId);
  if(this.touchPointers.size<2){this.pinchDistance=0;const remaining=this.pointerId===null?undefined:this.touchPointers.get(this.pointerId);if(remaining){this.lastX=remaining.x;this.lastY=remaining.y;}}
  if(event.pointerId!==this.pointerId)return;
  this.pointerId=null;
  if(this.chromeOwner==='studio')this.studioIdleNextAt=Math.max(this.studioIdleNextAt,performance.now()+2500);
  const tap=!this.movedOnPress&&
   Math.hypot(event.clientX-this.downX,event.clientY-this.downY)<9;
  if(tap&&event.type==='pointerup')this.tapEquipmentAt(event.clientX,event.clientY);
  // Commit any final rotation immediately, including before a quick release.
  if(this.dragFrame!==null){
   cancelAnimationFrame(this.dragFrame);this.dragFrame=null;this.draw();
  }
  // One announcement per completed gesture, not on every high-frequency move.
  this.updateOrientationLabel();
  try{this.host.releasePointerCapture(event.pointerId);}catch{/* optional */}
 };
 /** Explicit recenter is the only same-category fit request in normal Studio. */
 refitStudioCamera():void{if(this.chromeOwner==='studio'){this.studioManualPitch=null;this.studioManualDistance=null;this.fitFullOperator(true);this.draw();}}
 /** An explicit new component owns framing; repeated renders keep manual input. */
 focusStudioComponent(frame:StudioComponentFrame,force=false):void{
  if(this.chromeOwner!=='studio'||(!force&&this.studioComponent?.key===frame.key))return;
  this.studioComponent=frame;this.studioManualDistance=null;this.studioManualPitch=null;this.zoomScale=1;
  this.host.dataset.studioComponentFocus=frame.key;
  this.focusOn(frame.area,true,true);this.orbitStudioTo(frame.azimuth);
 }
 /** One 220 ms context transition, with no recurring animation while idle. */
 focusOn(area:EquipmentPreviewFocus,animate=true,componentChange=false):void{
  if(this.chromeOwner==='studio'){if(!componentChange&&area===this.focusArea&&this.studioManualDistance!==null)return;if(area!==this.focusArea){this.studioManualDistance=null;this.studioManualPitch=null;if(!componentChange){this.studioComponent=null;delete this.host.dataset.studioComponentFocus;}}}
  if(this.chromeOwner==='studio'&&area!==this.focusArea&&this.rig){
   const bounds=visibleArmoryBounds(this.rig.root);
   if(!bounds.isEmpty()){this.studioBounds=bounds;bounds.getSize(this.studioBoundsSize);bounds.getCenter(this.studioBoundsCenter);}
  }
  const [height,radius,rise]=this.operatorFocus(area);
  const instant=!animate||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // Re-selecting a focus target must not restart an identical transition,
  // especially when a category and its equipment picker both request it.
  if(area===this.focusArea&&!componentChange){
   if(!instant&&this.focusFrame!==null)return;
   if(this.focusFrame===null&&this.focusHeight===height&&
    this.focusRadius===radius&&this.focusRise===rise)return;
  }
  this.focusArea=area;this.host.dataset.previewFocus=area;
  this.idleQuietUntil=performance.now()+650;
  // Announce category changes once, not during the 220 ms interpolation.
  this.updateOrientationLabel();
  if(this.focusFrame!==null){
   cancelAnimationFrame(this.focusFrame);this.focusFrame=null;
  }
  if(instant){
   this.focusHeight=height;this.focusRadius=radius;this.focusRise=rise;
   this.draw();return;
  }
  const from=[this.focusHeight,this.focusRadius,this.focusRise];
  const start=performance.now(),duration=220;
  const animateFrame=(time:number)=>{
   this.focusFrame=null;
   const t=Math.max(0,Math.min(1,(time-start)/duration));
   const eased=t*t*(3-2*t);
   this.focusHeight=from[0]+(height-from[0])*eased;
   this.focusRadius=from[1]+(radius-from[1])*eased;
   this.focusRise=from[2]+(rise-from[2])*eased;
   this.draw();
   if(t<1)this.focusFrame=requestAnimationFrame(animateFrame);
  };
  this.focusFrame=requestAnimationFrame(animateFrame);
 }
 /** Collapse same-frame resize notifications; projection stays stable on drags. */
 private scheduleResize():void{
  if(!this.renderer||!this.host.isConnected)return;
  const width=Math.max(this.chromeOwner==='studio'?1:160,this.host.clientWidth);
  const height=Math.max(this.chromeOwner==='studio'?1:180,this.host.clientHeight);
  if(width===this.renderedWidth&&height===this.renderedHeight)return;
  if(this.resizeFrame!==null)return;
  this.resizeFrame=requestAnimationFrame(()=>{
   this.resizeFrame=null;
   if(this.renderer&&this.host.isConnected)this.draw();
  });
 }
 getAzimuth(){return this.azimuth;}
 getStudioCameraMemory():StudioCameraMemory{return {azimuth:this.azimuth,zoom:this.zoomScale,pitch:this.studioManualPitch,distance:this.studioManualDistance,aspect:this.studioManualAspect};}
 restoreStudioCameraMemory(view:StudioCameraMemory):void{if(this.chromeOwner!=='studio')return;this.cancelStudioOrbit();if(this.focusFrame!==null){cancelAnimationFrame(this.focusFrame);this.focusFrame=null;}this.azimuth=view.azimuth;this.zoomScale=view.zoom;this.studioManualPitch=view.pitch;this.studioManualDistance=view.distance;this.studioManualAspect=view.aspect;this.updateOrientationLabel();this.draw();}
 /** Discrete, touch-accessible orbit controls share keyboard/drag camera state. */
 rotateBy(degrees:number):void{
  if(Number.isFinite(degrees))this.setAzimuth(this.azimuth+degrees*Math.PI/180);
 }
 /** Reset rotation only; retain the equipment category's current focus. */
 resetOrientation():void{if(this.chromeOwner==='studio'){this.studioManualPitch=null;this.studioManualDistance=null;}this.setAzimuth(.72);this.draw();}
 private cancelStudioOrbit():void{if(this.studioOrbitFrame!==null)cancelAnimationFrame(this.studioOrbitFrame);this.studioOrbitFrame=null;}
 orbitStudioTo(value:number):void{
  if(this.chromeOwner!=='studio'||!Number.isFinite(value))return;
  this.cancelStudioOrbit();
  const from=this.azimuth,delta=Math.atan2(Math.sin(value-from),Math.cos(value-from));
  if(Math.abs(delta)<.001||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){this.setAzimuth(value);return;}
  const start=performance.now();const step=(now:number)=>{this.studioOrbitFrame=null;const t=Math.min(1,Math.max(0,(now-start)/320));this.azimuth=from+delta*t*t*(3-2*t);this.draw();if(t<1)this.studioOrbitFrame=requestAnimationFrame(step);else this.updateOrientationLabel();};this.studioOrbitFrame=requestAnimationFrame(step);
 }
 setAzimuth(value:number){
  this.cancelStudioOrbit();
  if(!Number.isFinite(value)||Math.abs(this.azimuth-value)<1e-7)return;
  this.azimuth=value;
  this.updateOrientationLabel();
  this.draw();
 }
 /** Restore only local authored attachment positions, never scale the rig. */
 private clearStudioFeedback():void{
  if(!this.studioFeedback)return;
  for(const {node,y} of this.studioFeedback.nodes)node.position.y=y;
  this.studioFeedback=null;
  this.host.dataset.studioEquipFeedback='settled';
 }
 playStudioEquipFeedback(slot:LoadoutSlot,physical=true):void{
  if(this.chromeOwner!=='studio'||!this.rig||!this.visualSnapshot||!this.inspectionAnimation||document.hidden||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
  if(this.studioPoseMotion){this.studioPendingFeedback={slot,physical};return;}
  this.cancelStudioSidearmInspection();this.cancelStudioGearGesture();this.cancelStudioVisualAction();this.clearStudioFeedback();
  const r=this.rig,state=this.visualSnapshot;
  const mesh=this.previewGearMesh(slot,state.equipment.slots[slot],state.equipment,state.wardrobe);
  const nodes:THREE.Object3D[]=[];
  if(physical&&mesh?.visible&&['head','armor','rig','belt','backpack'].includes(slot)){
   nodes.push(mesh);
   if(slot==='backpack'&&r.visualKit.packPreview.harness?.visible)nodes.push(r.visualKit.packPreview.harness);
  }
  let target:THREE.Object3D=mesh??r.chest;
  if(slot==='top'||slot==='hands')target=r.arms[0].lower;
  if(slot==='legs')target=r.feet[0].lower;
  if(slot==='feet')target=r.feet[0].shoe;
  r.root.updateWorldMatrix(true,true);
  const from=r.legacyFrame.worldToLocal(r.head.getWorldPosition(new THREE.Vector3()));
  const center=mesh===target?visibleArmoryBounds(target).getCenter(new THREE.Vector3()):target.getWorldPosition(new THREE.Vector3());
  const direction=r.legacyFrame.worldToLocal(center).sub(from);
  const yaw=slot==='head'||slot==='backpack'?0:THREE.MathUtils.clamp(Math.atan2(-direction.z,Math.max(3,direction.x)),-.32,.32);
  const pitch=slot==='head'?-.12:slot==='backpack'?-.08:THREE.MathUtils.clamp(Math.atan2(-direction.y,Math.max(4,Math.hypot(direction.x,direction.z))),-.16,.34);
  const at=performance.now();this.studioAmbientStarted=at;this.studioIdleNextAt=Math.max(this.studioIdleNextAt,at+11000);
  this.studioFeedback={at,nodes:nodes.map(node=>({node,y:node.position.y})),pitch,yaw};
  this.host.dataset.studioEquipFeedback='active';
  this.host.dataset.studioFeedbackCount=String(Number(this.host.dataset.studioFeedbackCount??0)+1);
  this.idleQuietUntil=0;
  this.startInspectionIdle();
 }
 /** Gentle inspection-only activity; never writes to the simulation or
  * alters foot IK. No GPU work while hidden or with reduced motion. */
 private startInspectionIdle():void{
  if(this.idleFrame!==null||!this.renderer||!this.inspectionAnimation||(this.chromeOwner!=='studio'&&this.inspectionPoseId!=='low'))return;
  if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
  if(this.chromeOwner==='studio'&&document.hidden)return;
  this.idleStarted=performance.now();
  const frame=(now:number)=>{
   this.idleFrame=null;
   if(!this.renderer||!this.host.isConnected)return;
   this.idleFrame=requestAnimationFrame(frame);
   if(now-this.idleLastPaint<(this.chromeOwner==='studio'?33:65)||document.hidden||
    !this.host.getClientRects().length||(!this.studioPoseMotion&&!this.studioFeedback&&now<this.idleQuietUntil))return;
   this.idleLastPaint=now;
   if(this.chromeOwner==='studio'){
    if(this.sampleStudioPoseMotion(now)){this.draw();return;}
    if(this.sampleStudioVisualActionFrame(now)){this.draw();return;}
    if(this.sampleStudioGearGestureFrame(now)){this.draw();return;}
    if(this.sampleStudioSidearmFrame(now)){this.draw();return;}
    if(this.studioIdleVariation&&this.showHeldWeapon&&!this.clothesOnly&&!this.studioSecondaryHeld&&!this.studioFeedback&&this.pointerId===null&&this.touchPointers.size===0&&now>=this.studioIdleNextAt){
     const from=this.inspectionPoseId,cue=nextStudioReadiness(from,this.studioReadinessCursor,this.studioWeaponInspection),to=cue.pose;this.studioReadinessCursor=cue.cursor;this.inspectionPoseId=to;this.host.dataset.studioPose=to;
     this.beginStudioPoseMotion(from,to,0,0);this.studioIdleNextAt=now+cue.delay;return;
    }
   }
   if(this.applyInspectionIdle((now-this.idleStarted)/1000))this.draw();
  };
  this.idleFrame=requestAnimationFrame(frame);
 }
 private applyInspectionIdle(t:number):boolean{
  if(!this.rig||!this.idleBase)return false;
  const b=this.idleBase;
  const lastPitch=this.rig.head.rotation.x,lastYaw=this.rig.head.rotation.y;
  if(this.chromeOwner==='studio'){
   const now=performance.now(),feedback=this.studioFeedback;
   const cue=sampleStudioAmbient((now-this.studioAmbientStarted)/1000,this.studioIdleVariation&&!feedback&&this.inspectionPoseId!=='sight'&&this.pointerId===null&&this.touchPointers.size===0);
   let pitch=b.headX+cue.pitch,yaw=b.headY+cue.yaw;
   // Stable canonical pose: never rotate a held weapon after hand IK or
   // bounce hip/chest independently of their already solved limbs.
   this.rig.chest.rotation.z=b.chestZ;this.rig.hip.position.y=b.hipY;this.rig.chest.position.y=b.chestY;this.rig.weapon.rotation.x=b.weaponX;
   if(feedback){const motion=studioEquipEnvelope((now-feedback.at)/1000);for(const {node,y} of feedback.nodes)node.position.y=y+motion.pop*.55;pitch+=feedback.pitch*motion.gaze;yaw+=feedback.yaw*motion.gaze;if(motion.done){this.clearStudioFeedback();this.studioAmbientStarted=now;}}
   const dt=this.studioHeadSampleAt?(now-this.studioHeadSampleAt)/1000:.033;this.studioHeadSampleAt=now;
   this.rig.head.rotation.x=studioHeadApproach(lastPitch,pitch,dt);this.rig.head.rotation.y=studioHeadApproach(lastYaw,yaw,dt);
   this.host.dataset.studioAmbientCue=cue.kind;
   // Resting frames are identical; don't submit WebGL work just to poll the cue clock.
   return !!feedback||Math.abs(lastPitch-this.rig.head.rotation.x)>1e-7||Math.abs(lastYaw-this.rig.head.rotation.y)>1e-7;
  }
  // Legacy preview keeps its existing idle presentation.
  // Smooth low-amplitude breathing; slight occasional independent gaze.
  const glanceCycle=t%13,glanceWindow=Math.max(0,1-
   Math.abs(glanceCycle-6.5)/2.0);
  const glance=glanceWindow*glanceWindow*(3-2*glanceWindow);
  const weightCycle=t%10,shift=Math.sin(weightCycle/10*Math.PI*2);
  const checkCycle=t%19,check=Math.max(0,1-
   Math.abs(checkCycle-12)/1.9);
  const settle=check*check*(3-2*check);
  // More readable head sweeps, breathing and deliberate weapon check.
  // Preserve planted feet and use smooth envelopes for all gestures.
  this.rig.head.rotation.y=b.headY+glance*.26*Math.sin(t*.41);
  this.rig.head.rotation.x=b.headX-settle*.09+glance*.04;
  this.rig.chest.rotation.z=b.chestZ+Math.sin(t*1.4)*.01+shift*.021;
  // A tiny synchronized hip/torso settle evokes a knee bounce without
  // touching the planted feet, ground contact or the production IK solver.
  const bounce=Math.pow(Math.max(0,Math.sin(t*.8)),6)*.22;
  this.rig.hip.position.y=b.hipY-bounce;
  this.rig.chest.position.y=b.chestY-bounce;
  this.rig.weapon.rotation.x=b.weaponX+(this.showHeldWeapon&&!this.clothesOnly&&!this.studioSecondaryHeld&&this.inspectionPoseId==='low'?settle*.055:0);
  const feedback=this.studioFeedback;
  if(feedback){const motion=studioEquipEnvelope((performance.now()-feedback.at)/1000);
   for(const {node,y} of feedback.nodes)node.position.y=y+motion.pop*.55;
   this.rig.head.rotation.x+=feedback.pitch*motion.gaze;this.rig.head.rotation.y+=feedback.yaw*motion.gaze;
   if(motion.done)this.clearStudioFeedback();
  }
  return true;
 }
 private verifyStudioBodyScales():void{
  if(!this.studioDebugWitness||!this.rig)return;
  const r=this.rig,scales=[r.root,r.legacyFrame,r.hip,r.chest,r.head].flatMap(node=>[node.scale.x,node.scale.y,node.scale.z]);
  const baseline=this.studioBodyScales??scales;this.studioBodyScales=baseline;
  const d=this.host.dataset;d.studioScaleChecks=String(Number(d.studioScaleChecks??0)+1);
  if(scales.some((value,i)=>!Number.isFinite(value)||Math.abs(value-baseline[i])>1e-6))d.studioScaleFailures=String(Number(d.studioScaleFailures??0)+1);
 }
 private draw(){
  if(!this.renderer)return;
  const width=Math.max(this.chromeOwner==='studio'?1:160,this.host.clientWidth);
  const height=Math.max(this.chromeOwner==='studio'?1:180,this.host.clientHeight);
  if(width!==this.renderedWidth||height!==this.renderedHeight){
   this.renderer.setSize(width,height,false);
   this.camera.aspect=width/height;
   this.camera.updateProjectionMatrix();
   this.renderedWidth=width;this.renderedHeight=height;
  }
  // Selected mesh, not a nearby carrier zone, becomes the orbit target.
  const center=this.inspectionCenter;
  let baseRadius=center?Math.max(19,Math.min(48,
   (this.inspectionSize?.length()??8)*2.35)):this.focusRadius;
  const overview=this.chromeOwner==='studio'&&!center&&this.studioBounds&&this.focusArea==='full';
  if(this.chromeOwner==='studio'&&!center&&this.studioBounds&&!overview){
   const size=this.studioBoundsSize;
   const width=this.studioComponent?size.y*this.studioComponent.width:Math.max(size.x,size.z);
   const halfHorizontal=Math.tan(THREE.MathUtils.degToRad(this.camera.fov*.5))*Math.max(.15,this.camera.aspect);
   baseRadius=Math.max(baseRadius,width/(2*halfHorizontal)*1.18);
  }
  if(this.chromeOwner==='studio'&&this.studioManualDistance!==null&&this.studioManualPitch!==null){
   const c=overview?this.studioBoundsCenter:center??this.cameraAim.set(0,this.focusHeight,0);
   const distance=this.studioManualDistance*this.zoomScale*Math.max(1,this.studioManualAspect/Math.max(.15,this.camera.aspect));
   const radius=distance*Math.cos(this.studioManualPitch);
   this.camera.position.set(c.x+radius*Math.cos(this.azimuth),c.y+distance*Math.sin(this.studioManualPitch),c.z+radius*Math.sin(this.azimuth));this.camera.lookAt(c);
  }else if(overview){
   const size=this.studioBoundsSize,c=this.studioBoundsCenter;
   const distance=studioFullViewDistance(size.x,size.y,size.z,this.azimuth,this.camera.fov,this.camera.aspect)*this.zoomScale;
   const radius=distance*Math.cos(STUDIO_OVERVIEW_PITCH);
   this.camera.position.set(c.x+radius*Math.cos(this.azimuth),c.y+distance*Math.sin(STUDIO_OVERVIEW_PITCH),c.z+radius*Math.sin(this.azimuth));
   this.camera.lookAt(c);
  }else{
  const radius=baseRadius*this.zoomScale;
  this.camera.position.set((center?.x??0)+radius*Math.cos(this.azimuth),
   center?center.y+radius*.38:this.focusHeight+this.focusRise,
   (center?.z??0)+radius*Math.sin(this.azimuth));
  this.camera.lookAt(center??this.cameraAim.set(0,this.focusHeight,0));
  }
  if(this.inspectionBox?.visible)this.inspectionBox.updateMatrixWorld(true);
  if(this.carryMarker&&this.selectedCarryLocation==='backpack')
   this.carryMarker.visible=Math.cos(this.azimuth)<-.2;
  if(this.studioDebugWitness){this.host.dataset.studioZoom=String(this.zoomScale);this.host.dataset.studioPitch=String(this.studioManualPitch??STUDIO_OVERVIEW_PITCH);this.host.dataset.studioManualDistance=String(this.studioManualDistance??0);}
  this.verifyStudioBodyScales();
  this.renderer.render(this.scene,this.camera);
  this.syncHotspots();
 }
 dispose(){
  this.clearStudioFeedback();this.studioPoseMotion=null;this.studioPendingFeedback=null;
  this.cancelStudioOrbit();
  if(this.chromeOwner==='studio')document.removeEventListener('visibilitychange',this.studioVisibilityChange);
  if(this.idleFrame!==null)cancelAnimationFrame(this.idleFrame);
  this.idleFrame=null;
  if(this.resizeFrame!==null)cancelAnimationFrame(this.resizeFrame);
  this.resizeFrame=null;
  if(this.dragFrame!==null)cancelAnimationFrame(this.dragFrame);
  this.dragFrame=null;
  if(this.focusFrame!==null)cancelAnimationFrame(this.focusFrame);
  this.focusFrame=null;
  this.observer?.disconnect();this.observer=null;
  this.host.removeEventListener('pointerdown',this.pointerDown);
  this.host.removeEventListener('pointermove',this.pointerMove);
  this.host.removeEventListener('pointerup',this.pointerUp);
  this.host.removeEventListener('pointercancel',this.pointerUp);
  this.host.removeEventListener('lostpointercapture',this.pointerUp);
  this.host.removeEventListener('keydown',this.keyDown);
  this.host.removeEventListener('wheel',this.studioWheel);
  if(this.carryMarker){
   this.carryMarker.removeFromParent();this.carryMarker.geometry.dispose();
   this.carryMarker.material.dispose();this.carryMarker=null;
  }
  this.selectedCarryLocation=null;
  this.touchPointers.clear();this.hotspotLayer?.remove();
  this.hotspotLayer=null;this.poseToggle=null;this.selectedDot=null;
  this.onWeaponVisibilityChange=null;
  this.dotTarget=null;this.dotMesh=null;this.hotspotButtons.clear();
  this.selectedInspection=null;this.inspectedMesh=null;
  this.currentEquipment=null;
  this.visualSnapshot=null;this.visualKey=null;this.studioPlacementCache=null;
  if(this.inspectionBox){
   this.inspectionBox.removeFromParent();
   this.inspectionBox.geometry.dispose();
   (this.inspectionBox.material as THREE.Material).dispose();
   this.inspectionBox=null;
  }
  this.releaseThumbnailRig();
  if(this.rig){releaseOperatorPreviewRig(this.scene,this.rig);this.rig=null;}
  this.thumbnailRevision++;
  this.thumbnailTarget?.dispose();this.thumbnailTarget=null;
  this.thumbnailAsyncTarget?.dispose();this.thumbnailAsyncTarget=null;
  this.thumbnailPixels=null;this.thumbnailAsyncPixels=null;
  this.thumbnailCanvas=null;
  this.modelThumbCache.clear();
  this.renderer?.dispose();this.renderer?.forceContextLoss();
  this.renderer?.domElement.remove();this.renderer=null;
  this.pointerId=null;
 }
}
