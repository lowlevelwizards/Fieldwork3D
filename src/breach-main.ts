import type {LegacyMapSize} from './map-size.ts';
import {createFailureDebriefDelay} from './breach-failure-debrief-delay.ts';
import {investigationScope} from './campaign-intelligence.ts';
import {assignmentGeneration} from './campaign-assignment-policy.ts';
import {operationsForce} from './operations-campaign-profile.ts';
import {operatorAccent as colorFor} from './breach-operator-accent.ts';
import {deploymentPlacements,validDeploymentPlacements} from './breach-game.ts';
import {campaignEnemyContext,campaignAmbientPersonality} from './campaign-rules.ts';
import {graphEncounterPressure} from './dispatch-campaign-graph.ts';
import {interactionTargets,paintInteractionTargets} from './ui/interaction-targets.ts';
import {drawTacticalPersonStatus,visibleTacticalPerson} from './ui/tactical-person-status.ts';
import {
  createBreachCanvasGestureController,type TacticalPointer}
 from './breach-canvas-gesture-controller.ts';
import {dispatchTacticalPointerRelease,commitTacticalGroundCommand} from './breach-pointer-command-controller.ts';
import {installTouchCommandHelp as bindTouchCommandHelp}
 from './ui/touch-command-help.ts';
import {
  doorCenter,type Pt,} from './breach-core.ts';
import {
  type Session,
  type TeamActor,team,liveVisibility,
  
  plannedControl,
  finalPoint,undoPlan,redoPlan,
  toggling,
} from './breach-game.ts';
import {TacticalScene3D,type ViewMode} from './breach-3d.ts';
import {createBreach2DWorldRenderer,renderBreachTacticalWorldFrame,fitBreach2DView,centerBreach2DView} from './breach-2d-world-renderer.ts';
import {createBreach2DActorRenderer} from './breach-2d-actor-renderer.ts';
import {createPresentationFrameScope} from './breach-presentation-frame-scope.ts';
import {createBreach2DVisibilityRenderer} from './breach-2d-visibility-renderer.ts';
import {createBreach2DReplayOverlays} from './breach-2d-replay-overlays.ts';
import {createBreach2DRouteOverlays} from './breach-2d-route-overlays.ts';
import {bindVisualSoundSetting} from './breach-acoustic-feedback.ts';
import {createBreach2DProjectedOverlays} from './breach-2d-projected-overlays.ts';
import {executionStatus} from './breach-execution-state.ts';

import {shouldAppendStrokePoint}
 from './ui/touch-hit-targets.ts';
import type {TacticalPick} from './ui/tactical-target-resolver.ts';
import {pickTacticalTarget,insertTacticalRouteWaypoint} from './breach-tactical-picking.ts';
import {activeWatchTarget} from './ui/active-watch-marker.ts';
import {reconcileTacticalUiSelection} from './ui/tactical-selection-presentation.ts';
import {nearestEligibleActor} from './ui/tactical-nearest-actor.ts';
import {nearestTransportCandidate} from './breach-transport-candidate.ts';



import {equipmentTrainingSite} from './equipment-training-range.ts';
import {buildTrainingSite} from './training/training-site-builder.ts';
import {resetPracticeTargets} from './training/training-targets.ts';
import {createBreachTrainingScreen} from './ui/breach-training-screen.ts';
import type {TrainingConfig} from './training/training-courses.ts';
import type {RangeTrial} from './equipment-training-diagnostics.ts';
import type {Site} from './breach-site.ts';
import {BreachMissionController,type MissionTransition} from './breach-mission-controller.ts';
import {createBreachQuickPlayController} from './breach-quickplay-controller.ts';
import {createBreachCampaignFlow,applyCampaignRosterToSession} from './breach-campaign-flow.ts';
import {createOperatorStudioBridge} from './operator-studio-bridge.ts';
import {createBreachEquipmentEditorBridge} from './breach-equipment-editor-bridge.ts';
import {createBreachOperationsBoardController} from './breach-operations-board-controller.ts';
import {createBreachRuntimeLoop} from './breach-runtime-loop.ts';
import {createBreachSessionLifecycleObserver} from './breach-session-lifecycle-observer.ts';
import {createBreachAppFlow} from './breach-app-flow.ts';
import {parseBreachBootConfig,BREACH_LIGHTING_MODES} from './breach-boot-config.ts';
import {loadIntelPreference,loadQuickPlayRoster,saveQuickPlayRoster} from './breach-persistence.ts';
import {createReplayModeController} from './breach-replay-mode-controller.ts';
import {bindAfterActionReplayNavigation,disposeAfterActionPresentation}
 from './ui/breach-after-action-controller.ts';

import {highlightCapture} from './breach-highlight-capture.ts';
import {replayHighlightMoments} from './breach-highlight-frames.ts';
import {restoreAfterActionWorkspace,type AfterActionReturnContext} from './ui/breach-after-action-controller.ts';
import {createBreachReplayPresentationController} from './breach-replay-presentation-controller.ts';
import {createReplayPresentationOptions} from './breach-replay-presentation-options.ts';
import type {MissionStartSnapshot} from './breach-mission-restart.ts';
import type {FavoriteMission} from './breach-mission-favorites.ts';





import {mostUrgentWound} from './breach-medical-wounds.ts';
import {treatmentSupplyForWound} from './breach-medical-treatment.ts';
import {captureVitalStatus} from './breach-capture-vitals.ts';
import {designatedDownedCaptureTarget} from './breach-capture-transport-policy.ts';
import {sweptBodyClear} from './breach-navigation.ts';
import {sessionWorldGeometry} from './breach-world-context.ts';

import type {SiteScale} from './breach-site.ts';
import type {LightingMode} from './equipment-site-lighting.ts';
import {createBreachAudioController} from './breach-audio-controller.ts';
import {ReplayPlaybackController} from './breach-replay-playback-controller.ts';
import {createBreachReplayTimelineController}
  from './ui/breach-replay-timeline-controller.ts';
import {createBreachReplayAnalysisController}
  from './ui/breach-replay-analysis-controller.ts';
import {ReplayKnowledgeController} from './breach-replay-knowledge-controller.ts';
import {ReplayBodycamController} from './breach-replay-bodycam-controller.ts';
import {installReplayBodycamQa} from './breach-replay-bodycam-qa.ts';
import {ReplayCameraController} from './breach-replay-camera-controller.ts';
import {createBreachReplayLibraryController}
  from './ui/breach-replay-library-controller.ts';
import {resolvedReplayCamera,type ReplayPerspective}
  from './breach-replay-ui-state.ts';
import type {RecordedShot} from './breach-replay-ballistics.ts';
import {ReplayQuickVideo} from './breach-replay-video.ts';
import {ReplayMovementHistory} from './breach-replay-movement-history.ts';


import type {ReplayPresentation} from './breach-replay-motion.ts';




import {doorReachable} from './breach-door.ts';

import {doorKnown,type IntelMode} from './breach-intel.ts';
import {DisplayRouteCache} from './breach-route-cache.ts';
import {ProjectedRouteCache} from './breach-plan-projection-cache.ts';
import {applyRosterIdentity,equipRosterShield,equipRosterNightVision,configureRosterWeapon,equipRosterCatalogPreset,equipRosterGear,equipRosterFieldInventory,equipRosterCarryGear,copyRosterCarryLayout,moveRosterMagazine} from './breach-roster.ts';
import {refreshQuickPlayPreparedRoster} from './breach-quickplay-kit-preferences.ts';
import type {CampaignState} from './campaign-state.ts';
import {loadActiveCampaign,loadCampaignSlot,writeCampaignSlot,
 activateCampaignSlot,commitCampaignToSlot,type CampaignSlot}
 from './campaign-save-slots.ts';



import './breach-style.css';
import './ui/ux-r1-sheets.css';
import './ui/ux-r3-hud.css';
import './ui/fieldwork-action-toast.css';

import {createBreachMissionScreens,buildBriefingDossier} from './ui/breach-mission-screens.ts';
import {createBreachEntryMapPicker} from './ui/breach-entry-map-picker.ts';
import {stepCameraFocusGlide,type CameraFocusGlide}
  from './breach-camera-focus-glide.ts';



import {tacticalIcon,tacticalIconForState} from './ui/tactical-icons.ts';
import {createBreachUiElements,requiredBreachElement as el,mountBreachDebugPanels,mountBreachManagementElements,mountBreachDeploymentButton} from './ui/breach-ui-elements.ts';
import {createTacticalHudController} from './ui/tactical-hud-controller.ts';
import {createTacticalInteractionState} from './breach-tactical-interaction-state.ts';
import {createBreachTacticalFrameFeedbackController} from './ui/breach-tactical-frame-feedback-controller.ts';
import {createBreachReplayHudController} from './ui/breach-replay-hud-controller.ts';
import {createBreachPhotoModeController} from './breach-photo-mode-controller.ts';
import {createTacticalPaletteController} from './ui/tactical-palette-controller.ts';


const canvas=el<HTMLCanvasElement>('breachCanvas');
const feedbackLayer=document.createElement('canvas');
feedbackLayer.id='tacticalFeedback';
feedbackLayer.setAttribute('aria-hidden','true');
document.body.append(feedbackLayer);
const feedbackDraw=feedbackLayer.getContext('2d');
const targeting=createTacticalInteractionState();
const hudController=createTacticalHudController(targeting);
const tacticalFeedback=hudController.feedback;
const ctx=canvas.getContext('2d');
if(!ctx)throw Error('Canvas 2D unavailable');
const draw:CanvasRenderingContext2D=ctx;
const ui=createBreachUiElements();
let readDispatchIncident:()=>import('./dispatch-incident-context.ts').DispatchIncidentContext|null=()=>null;
const randomSiteSeed=()=>{
  const bytes=new Uint32Array(1);
  if(typeof crypto!=='undefined'&&crypto.getRandomValues)crypto.getRandomValues(bytes);
  return bytes[0]||((Date.now()^Math.floor(Math.random()*1e9))>>>0);
};
const bootConfig=parseBreachBootConfig(location.search);
// The procedural dossier is the standard briefing; ?briefingV2=0 is an
// optional troubleshooting escape hatch, never a mission rule change.
const briefingPreviewEnabled=bootConfig.briefingPreviewEnabled;
function buildPreviewDossier(session:Session,risk?:1|2|3){
 return buildBriefingDossier(session,risk,briefingPreviewEnabled,appFlow.mode,campaign);
}
// Live civilian field testing is enabled in ordinary Quick Play/Campaign.
// ?civilians=0 is a deliberate rollback switch while testing on phones;
// seeded population limits, rescue compatibility and fog rules are unchanged.
const civilianPreview=bootConfig.civilianPreview;
const legacyStudy=bootConfig.legacyStudy;
const initialSiteSeed=bootConfig.requestedSeed??randomSiteSeed();
let selectedIntelMode:IntelMode=loadIntelPreference();
const requestedCondition=bootConfig.requestedCondition;
let selectedLightingMode:LightingMode=bootConfig.lighting;
let requestedSiteScale:SiteScale=bootConfig.scale;
// Browser saves are optional; Quick Play migration preserves cosmetics only.
let persistentRoster=loadQuickPlayRoster();
function saveRoster():boolean{
 return saveQuickPlayRoster(persistentRoster);
}
const initialCampaignSelection=loadActiveCampaign();
let campaignSlot:CampaignSlot=initialCampaignSelection.slot;
let campaign:CampaignState|null=initialCampaignSelection.campaign;
const campaignInSlot=(slot:CampaignSlot)=>loadCampaignSlot(slot);
function switchCampaignSlot(slot:CampaignSlot):boolean{
 const next=campaignInSlot(slot);
 if(!next||!activateCampaignSlot(slot))return false;
 campaign=next;campaignSlot=slot;return true;
}
function replaceCampaignSlot(next:CampaignState,slot:CampaignSlot):boolean{
 if(!commitCampaignToSlot(next,slot))return false;
 campaign=next;campaignSlot=slot;return true;
}
// Bootstrap controllers may invalidate before the tactical runtime exists.
let wakeTacticalRuntime:()=>void=()=>{};
const appFlow=createBreachAppFlow(
 legacyStudy||bootConfig.quickEntry?'quick':'menu',()=>wakeTacticalRuntime());
function saveCampaign():boolean{
 if(!campaign)return false;
 const saved=writeCampaignSlot(campaign,campaignSlot);
 if(!saved)console.warn('Campaign save unavailable');
 return saved;
}
const studioBridge=createOperatorStudioBridge({
  getCampaign:()=>campaign,setCampaign:value=>{campaign=value;},
  getRoster:()=>persistentRoster,setRoster:value=>{persistentRoster=value;},
  getMode:()=>appFlow.mode,getSelected:()=>selected,getCampaignSlot:()=>String(campaignSlot),
  getSession:()=>state,isReplaying:()=>replaying,
  saveRoster,saveCampaign,onVisibilityChange:()=>wakeTacticalRuntime(),
  applyQuickRoster:()=>applyRosterIdentity(state,persistentRoster),
  onQuickSaved:()=>{renderOperationsBoard();refreshTacticalUi();},
  onCampaignSaved:()=>showCampaignHome()
});
const openOperatorStudio=studioBridge.open;
function applyCampaignSkills(session:Session):void{
 if(appFlow.mode==='mission'&&campaign)applyCampaignRosterToSession(session,campaign);
}

// One lifetime owner: creation, initial snapshots, deployment staging,
// restart/favorite restoration, and replay presentation sessions.
const missionController=new BreachMissionController({
  preferences:()=>({
    legacyStudy,civilianPreview,requestedCondition,electricalPreview:bootConfig.electricalPreview,
    selectedIntelMode,requestedSiteScale,selectedLightingMode,
    mode:appFlow.mode,
    deploymentSize:appFlow.mode==='mission'?campaign?.squadIds.length:undefined
  }),
  randomSeed:randomSiteSeed,
  refreshQuickRoster:()=>{
    persistentRoster=refreshQuickPlayPreparedRoster(persistentRoster);
  },
  applyRoster:session=>applyRosterIdentity(session,persistentRoster),
  applyCampaign:applyCampaignSkills,
  buildDossier:buildPreviewDossier
});
// Front menu intentionally has no site; Quick Play and fixed study are
// initialized exactly once, using the ordinary authoritative session factory.
let state:Session=missionController.create({
  variant:0,seed:initialSiteSeed,
  withoutSite:legacyStudy||appFlow.mode==='menu',initial:true
});
let recorder=missionController.recordInitial(state);
let entryMapPicker:ReturnType<typeof createBreachEntryMapPicker>|null=null;
let priorEntryCamera:{
  mode:ViewMode;focus:Pt|null;yaw:number;stageZoom:number;
  panX:number;panY:number;zoom:number
}|null=null;
const deploymentButton=mountBreachDeploymentButton(ui);
missionController.bindDeployment({
  button:deploymentButton,label:ui.briefingEntryLabel,
  getSession:()=>state,isReplaying:()=>replaying,
  onBrowse:openEntryMapPicker,
  reducedMotion:()=>reducedMotionMedia.matches
});
const restoreFavoriteMission=(saved:FavoriteMission):void=>
  quickPlayController.restoreFavorite(saved);
function refreshDeployment():void{
  missionController.refreshDeployment(state,replaying);
}
const operationHistory=()=>campaignFlow.operationHistory();
const recordCompletedOperation=()=>campaignFlow.recordCompletedOperation();
let replaying=false;
const failureDebriefDelay=createFailureDebriefDelay({
 getSession:()=>state,isReplaying:()=>replaying,
 isSquadLost:session=>team(session).every(operator=>operator.health<=0),
 canShowDebrief:()=>appFlow.surface==='tactical',
 showPhase:phase=>appFlow.observePhase(phase),onReady:()=>refreshTacticalUi()
});
const sessionLifecycleObserver=createBreachSessionLifecycleObserver({
 observePhase:phase=>failureDebriefDelay.observePhase(phase),recordCompletedOperation
});
function observeSessionLifecycle():void{
 sessionLifecycleObserver.observe({session:state,recorder,replaying});
}
const replayPlayback=new ReplayPlaybackController(bootConfig.authoredTransitions,bootConfig.authoredPosture);

const replayQuickVideo=new ReplayQuickVideo(
  (blob,mime)=>{
    audioController.endVideoCapture();
    const url=URL.createObjectURL(blob);
    const anchor=document.createElement('a');
    anchor.href=url;
    anchor.download='fieldwork-replay-'+(recorder.manifest?.site?.seed??'mission')+
      '-'+Math.floor(replayPlayback.time)+'s.'+(mime.includes('mp4')?'mp4':'webm');
    document.body.append(anchor);anchor.click();anchor.remove();
    setTimeout(()=>URL.revokeObjectURL(url),12000);
    ui.replayExportVideo.textContent='VIDEO 20S';
    showUiHelp('REPLAY VIDEO EXPORTED',3000);
  },
  reason=>{
    console.warn('[Replay Video]',reason);
    audioController.endVideoCapture();
    ui.replayExportVideo.textContent='VIDEO 20S';
    showUiHelp(reason,3600);
  }
);
let replayPresentation:ReplayPresentation|null=null;
let finishedSession:Session|null=null;
const replayKnowledge=new ReplayKnowledgeController();
const replayDisplay=createReplayPresentationOptions();
/** Contact lens filters recorded hostile models/events only; environment is
 * still the shared team map until individual ground/door intel is recorded.
 */
/** Optional recorded floor-discovery overlay, not a full actor POV. */
const replayBodycam=new ReplayBodycamController();
function stopReplayBodycam():void{
  replayBodycam.stop(stage);
  ui.replayBodycamStatus.hidden=true;
}
function applyReplayBodycamMount():void{
  if(!replayBodycam.apply(stage,replayKnowledge.observerId))stopReplayBodycam();
}
function startReplayBodycam():boolean{
  const next=replayBodycam.start(replaying,stage,replayKnowledge.observerId);
  if(!next)return false;
  replayKnowledge.observerId=next;
  replayKnowledge.omniscient=false;replayKnowledge.groundLensOn=false;
  chooseReplayCamera('free');replayCamera.follow=false;
  selected=next;replayCamera.followId=next;
  replayAnalysisUi.closeReplayShotInspector();
  cameraMode('iso');
  applyReplayBodycamMount();
  fog2D.invalidate();return true;
}
const replayCamera=new ReplayCameraController();
const replayDirector=replayCamera.director;
let replayMovementHistory:ReplayMovementHistory|null=null;

let photoMode:ReturnType<typeof createBreachPhotoModeController>|null=null;
let stage:TacticalScene3D|null=null;
let viewMode:ViewMode='iso';
try{stage=new TacticalScene3D();}
catch(error){console.warn('3D unavailable; reverting to tactical plan',error);
  document.documentElement.dataset.fieldworkRenderRecovery='floor-plan';
  viewMode='plan2d';}
/** All camera mode writes pass through the same availability policy. */
function chooseReplayCamera(mode:Parameters<ReplayCameraController['selectMode']>[0]):void{
  replayCamera.selectMode(mode,viewMode as ReplayPerspective,!!stage,replayBodycam.active);
}
// Explicit developer opt-in only; no hidden intelligence in normal gameplay.
const {replayDirectorDebugPanel,navPanel}=mountBreachDebugPanels({
 replayDirectorDiagnostics:bootConfig.replayDirectorDiagnostics,
 navDiagnostics:bootConfig.navDiagnostics
});
/** Optional, compact between-mission operations board.
 * No mandatory management screen blocks immediate mission deployment.
 */
const {operationsToggle,rangeTelemetry,operationsBoard,weaponChooser}=mountBreachManagementElements(ui);
let lastRangeTrial:RangeTrial|null=null;
const weaponChooserUi=hudController.bindWeaponChooser({
 ui,weaponChooser,getSession:()=>state,getSelected:()=>selected,
 getMode:()=>appFlow.mode,isReplaying:()=>replaying,
 collapse:()=>collapseTacticalSheets('weapon'),refreshHud:refreshTacticalUi
});
function hideWeaponChooser(){weaponChooserUi.hide();}
function showWeaponChooser(){weaponChooserUi.show();}
/** Full Arsenal editor uses the same pure draft and resolver as the standalone gallery.
 * Quick Play commits remain in the transient roster; weapon/kit progress is not saved.
 */
const equipmentEditor=createBreachEquipmentEditorBridge({
 getRoster:()=>persistentRoster,setRoster:value=>{persistentRoster=value;},
 getCampaign:()=>campaign,setCampaign:value=>{campaign=value;},
 getSession:()=>state,getMode:()=>appFlow.mode,isReplaying:()=>replaying,
 saveCampaign,showHelp:showUiHelp,
 onQuickApplied:id=>{
   applyRosterIdentity(state,persistentRoster);
   operationsBoardController.onQuickApplied(id);refreshTacticalUi();
 },
 onCampaignApplied:()=>showCampaignHome()
});
const openQuickArsenal=equipmentEditor.openQuickArsenal;
const openCampaignArsenal=equipmentEditor.openCampaignArsenal;
const operationsBoardController=createBreachOperationsBoardController({
 board:operationsBoard,toggleButton:operationsToggle,
 getSession:()=>state,getRoster:()=>persistentRoster,
 setRoster:value=>{persistentRoster=value;},
 getMode:()=>appFlow.mode,isReplaying:()=>replaying,
 saveRoster,applyRoster:()=>applyRosterIdentity(state,persistentRoster),
 refreshHud:refreshTacticalUi,
 syncSheets:()=>missionScreens.syncSheets(),
 history:operationHistory,
 enterTrainingRange:()=>{
   if(replaying)return;
   appFlow.setMode('training');lastRangeTrial=null;
   reset(state.variant,undefined,undefined,equipmentTrainingSite(),
     undefined,false,undefined,{squadSize:4,lighting:'day'});
   trainingScreen.useEquipmentRange();
   showUiHelp('TEST RANGE · USE TARGET FIRE TO AIM AT TARGET PLATES',6500);
 },
 openStudio:id=>openOperatorStudio(id,'quick'),
 tryStudioEquipment:(id,fallback)=>studioBridge.tryOpenUnified(id,'quick',{workspace:'operators'},fallback),
 openArsenal:id=>{if(!studioBridge.tryOpenUnified(id,'quick',{workspace:'arsenal',slot:'primary',returnCategory:'primary'},()=>{void openQuickArsenal(id);}))void openQuickArsenal(id);},showHelp:showUiHelp
});
const renderOperationsBoard=operationsBoardController.render;

const missionScreens=createBreachMissionScreens({
 ui,operationsBoard,operationsToggle,boot:bootConfig,
 onPresentationChange:visible=>{
  operationsBoardController.syncVisibility();
  appFlow.briefingVisibility(visible.briefing);
  appFlow.settingsVisibility(visible.settings);
 },
 getSession:()=>state,getCampaign:()=>campaign,getMode:()=>appFlow.mode,
 getIncident:()=>readDispatchIncident(),
 isReplaying:()=>replaying,briefingPreviewEnabled,
 getEntryId:()=>missionController.entryId,
 hideWeaponChooser,hideContextPalette,
 getLighting:()=>selectedLightingMode,setLighting:v=>{selectedLightingMode=v;},
 getScale:()=>requestedSiteScale,setScale:v=>{requestedSiteScale=v;},
 getIntel:()=>selectedIntelMode,setIntel:v=>{selectedIntelMode=v;},
 lightingModes:BREACH_LIGHTING_MODES,
 showHelp:showUiHelp,refreshHud:refreshTacticalUi,
 renderOperationsBoard,updateContext,
 renderFavorites:()=>replayLibrary.renderFavorites(),
 changeCamera:cameraMode,
 fitCamera:()=>{
   cancel2DCameraGlide();
   if(stage&&viewMode!=='plan2d')stage.resetCamera();
   else{zoom=1;panX=0;panY=0;layout();}
 },
 getFocusMode:()=>stage?.getMiniatureFocusMode(),
 setFocusMode:mode=>stage?.setMiniatureFocusMode(mode)
});
const collapseTacticalSheets=missionScreens.collapse;
const closeMissionSettings=missionScreens.closeSettings;
const showMissionBriefing=missionScreens.showBriefing;

let selected='rook';
// One presentation owner for dock/floating palette, touch pointer guard,
 // context command buttons, and screen-space obstruction avoidance.
const reducedMotionMedia=matchMedia('(prefers-reduced-motion: reduce)');
let lastAuthoringAt=0;
const paletteController=createTacticalPaletteController({
  context:ui.context,quickStates:ui.quickStates,tacticalHud:ui.tacticalHud,
  play:ui.play,briefingPanel:ui.briefingPanel,siteSettings:ui.siteSettings,
  hint:ui.hint,feed:ui.feed,
  worldToScreen:(p,z)=>worldToScreen(p,z),
  routePoints:(from,to)=>displayRouteCache.get(from,to,state.intel,true).points,
  iconFor:tacticalIconForState,makeIcon:tacticalIcon,
  installHelp:button=>installTouchCommandHelp(button),
  onDismissPerson:()=>{personFocusId=null;powerFocusId=null;objectFocusId=null;paletteController.invalidate();refreshTacticalUi();},
  onLayoutChange:()=>updateContext()
});
function hideContextPalette():void{paletteController.hide();}
function advanceContextPalette(dt:number):void{paletteController.advance(dt);}
const auditRouteMode=bootConfig.auditRouteMode;
let selectedNode:number|null=null;
// Executed WATCH has no queued waypoint, but its targeting handle is selectable.
let selectedActiveWatch=false;
let doorMenuDismissedId:string|null=null;
let doorFocusId:string|null=null;
let personFocusId:string|null=null;
let powerFocusId:string|null=null;
let objectFocusId:string|null=null;
let draggingNode:Pt|null=null;
let draggingWatchTarget=false;
function cancelTargeting(){
  const hadTarget=targeting.cancel();
  if(hadTarget){
    const actor=uid(selected);
    if(actor)tacticalFeedback.emit('cancel',actor.p,'CANCELLED');
  }
  paletteController.invalidate();refreshTacticalUi();
}

const audioController=createBreachAudioController({
  getContext:()=>({
    state,selected,bodycamActive:replayBodycam.active,
    observerId:replayKnowledge.observerId
  }),
  showUiHelp
});

const displayRouteCache=new DisplayRouteCache();
const projectedRouteCache=new ProjectedRouteCache();
let cssW=innerWidth,cssH=innerHeight,dpr=1;
let viewScale=1,ox=0,oy=0,zoom=1,panX=0,panY=0;
let cameraFocus2D:CameraFocusGlide|null=null;
function cancel2DCameraGlide():void{cameraFocus2D=null;}
/** Move only the 2D projection while gliding; layout() resizes the GPU and
 * canvases, so it must not run every animation frame on mobile.
 */
function advance2DCameraGlide(dt:number):void{
 if(viewMode!=='plan2d'||!cameraFocus2D||dt<=0)return;
 const desired=centerBreach2DView({
   cssW,cssH,zoom,bounds:state.site?.bounds,point:cameraFocus2D.target
 });
 const next=stepCameraFocusGlide({x:panX,y:panY},
   {x:desired.panX,y:desired.panY},cameraFocus2D.velocity,dt);
 panX=next.point.x;panY=next.point.y;
 cameraFocus2D=next.finished?null:{
   target:cameraFocus2D.target,velocity:next.velocity
 };
 ({viewScale,ox,oy}=fitBreach2DView({
   cssW,cssH,zoom,panX,panY,bounds:state.site?.bounds
 }));
}
let cursor:Pt|null=null;
let previewHover=false;
let trace:Pt[]|null=null;
// Pointer state, pinch continuity and iOS missing-release recovery now live in
// the input controller. The read-only pointer map is used for HUD previews.
const tacticalGestures=createBreachCanvasGestureController(canvas);
const activePointers=tacticalGestures.activePointers;

// One palette shared by world routes and the operator's on-screen controls.
// Skip redundant style writes in the frequently refreshed tactical HUD.
function paintOperatorAccent(element:HTMLElement,id:string){
  const accent=colorFor(id);
  if(element.style.getPropertyValue('--operator-accent')!==accent)
    element.style.setProperty('--operator-accent',accent);
}

const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const distance=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
function layout(){
  wakeTacticalRuntime();
  const oldWidth=cssW,oldHeight=cssH;
  cssW=Math.max(1,innerWidth);cssH=Math.max(1,innerHeight);
  if((cssW!==oldWidth||cssH!==oldHeight)&&replayDirector.storyboard)
    replayDirector.storyboard.clear();
  dpr=Math.min(devicePixelRatio||1,2);
  feedbackLayer.width=Math.round(cssW*dpr);
  feedbackLayer.height=Math.round(cssH*dpr);
  feedbackLayer.style.width=cssW+'px';
  feedbackLayer.style.height=cssH+'px';
  canvas.width=Math.round(cssW*dpr);canvas.height=Math.round(cssH*dpr);
  canvas.style.width=cssW+'px';canvas.style.height=cssH+'px';
  stage?.resize(cssW,cssH);
  ({viewScale,ox,oy}=fitBreach2DView({
    cssW,cssH,zoom,panX,panY,bounds:state.site?.bounds
  }));
}
const toWorld=(x:number,y:number):Pt=>{
  if(stage&&viewMode!=='plan2d')return stage.screenToWorld(x,y)??{x:-500,y:-500};
  return {x:(x-ox)/viewScale,y:(y-oy)/viewScale};
};
const worldToScreen=(p:Pt,height=4):Pt=>
  stage&&viewMode!=='plan2d'?stage.project(p,height):
    {x:ox+p.x*viewScale,y:oy+p.y*viewScale};
function fitZoom(next:number,x=cssW/2,y=cssH/2){
  cancel2DCameraGlide();
  if(stage&&viewMode!=='plan2d'){
    stage.zoomAt(clamp(next,.65,6)/stage.view.zoom,x,y);
  }else{
    zoom=clamp(next,.65,4.8);layout();
  }
  updateContext();
}
function cameraMode(mode:ViewMode){
  if(mode!=='plan2d'&&(!stage||stage.isContextLost())){
    document.documentElement.dataset.fieldworkRenderRecovery='floor-plan';
    showUiHelp('3D UNAVAILABLE · FLOOR PLAN REMAINS PLAYABLE',5000);mode='plan2d';
  }
  cancel2DCameraGlide();
  if(replaying&&replayBodycam.active&&mode!=='iso')stopReplayBodycam();
  if(mode!=='plan2d'&&stage&&document.documentElement.dataset.fieldworkRenderRecovery){
    try{stage.applySite(state.site??null);delete document.documentElement.dataset.fieldworkRenderRecovery;}
    catch(error){fallbackToTacticalPlan(error);return;}
  }
  viewMode=stage?mode:'plan2d';
  if(replaying){
    if(viewMode!=='plan2d')replayKnowledge.groundLensOn=false;
    // Resolve follow/director compatibility for every perspective-change path,
    // including personal ground review and legacy advanced-view actions.
    chooseReplayCamera(resolvedReplayCamera(replayCamera.mode,
      viewMode as ReplayPerspective,!!stage,replayBodycam.active));
    
  }
  if(stage){stage.setMode(viewMode);stage.updateCamera(1);}
  for(const [m,button] of [['iso',ui.viewIso],
    ['top',ui.viewTop],['plan2d',ui.view2d]] as const){
    button.setAttribute('aria-pressed',String(m===viewMode));
  }
  paletteController.invalidate();refreshTacticalUi();
}
/** Presentation recovery never regenerates or mutates the live operation. */
function fallbackToTacticalPlan(error:unknown):void{
  console.warn('[Tactical rendering] Switching to playable floor plan',error);
  document.documentElement.dataset.fieldworkRenderRecovery='floor-plan';
  // A failed optional photo pass must not retain the gesture overlay.
  if(photoMode?.active)photoMode.exit();
  zoom=1;panX=panY=0;
  cameraMode('plan2d');
  ({viewScale,ox,oy}=fitBreach2DView({cssW,cssH,zoom,panX,panY,bounds:state.site?.bounds}));
  fog2D.invalidate();
  showUiHelp('3D RECOVERY · FLOOR PLAN ACTIVE · RETRY 3D OR OPEN MISSION OPTIONS',6500);
}
/** User-triggered, bounded retry. Rebuild only presentation, never Session.
 * A browser-restored context may be reused; a persistently lost context is
 * retired before allocating its replacement. */
function retryTactical3D():void{
  if(!document.documentElement.dataset.fieldworkRenderRecovery)return;
  if(stage&&!stage.isContextLost()){cameraMode('iso');return;}
  const old=stage;
  const camera=old?{focus:{...old.view.focus},yaw:old.view.yaw,zoom:old.view.zoom}:null;
  stage=null; // stale canvas events must not affect the new stage
  try{
    try{old?.retireRenderer();}catch(error){console.warn('[Tactical rendering] Retired context cleanup',error);}
    const replacement=new TacticalScene3D({recovery:true,site:state.site??null});
    stage=replacement;bindTacticalContextEvents(replacement);
    // The new renderer already composed this exact site.
    delete document.documentElement.dataset.fieldworkRenderRecovery;
    layout();cameraMode('iso');
    if(camera){replacement.view.zoom=camera.zoom;replacement.setYaw(camera.yaw);replacement.focusOn(camera.focus);}
    else{const actor=uid(selected);if(actor)replacement.focusOn(actor.p);}
    fog2D.invalidate();
  }catch(error){const failed=stage;stage=null;
    try{failed?.retireRenderer();}catch(cleanup){console.warn('[Tactical rendering] Failed retry cleanup',cleanup);}
    fallbackToTacticalPlan(error);
  }
}
function bindTacticalContextEvents(owner:TacticalScene3D):void{
  owner.canvas.addEventListener('webglcontextlost',()=>{
    if(stage!==owner)return;
    fallbackToTacticalPlan(Error('WebGL context lost'));
  });
  owner.canvas.addEventListener('webglcontextrestored',()=>{
    if(stage!==owner)return;
    if(document.documentElement.dataset.fieldworkRenderRecovery)
      showUiHelp('3D RESTORED · RETRY 3D',5000);
  });
}
function turnCamera(shift:number){
  if(stage&&viewMode!=='plan2d'){
    stage.rotate(shift);updateContext();
  }
}
/** Entry selection is a reversible map preview, not an immediate cycle.
 * Only CONFIRM changes the mission start and recorder snapshot.
 */
function openEntryMapPicker():void{
  if(!state.site||replaying||state.started||state.phase!=='planning'||
     team(state).some(actor=>actor.plan.length>0)||!entryMapPicker)return;
  cancel2DCameraGlide();
  stage?.cancelFocusGlide();
  priorEntryCamera={
    mode:viewMode,focus:stage?{...stage.view.focus}:null,
    yaw:stage?.view.yaw??0,stageZoom:stage?.view.zoom??1,
    panX,panY,zoom
  };
  ui.briefingPanel.hidden=true;
  ui.briefingToggle.setAttribute('aria-expanded','false');
  appFlow.briefingVisibility(false);
  hideContextPalette();
  // A north-aligned map fit shows all VERIFIED external entry markers.
  if(stage){
    cameraMode('top');stage.fitEntryMap();
  }else{
    zoom=1;panX=panY=0;layout();
  }
  entryMapPicker.open();
  stage?.setEntryPreview(entryMapPicker.active);
  wakeTacticalRuntime();
}
function closeEntryMapPicker(confirmed:boolean):void{
  stage?.setEntryPreview(false);
  wakeTacticalRuntime();
  const saved=priorEntryCamera;priorEntryCamera=null;
  if(saved){
    cameraMode(saved.mode);
    if(stage){
      stage.view.zoom=saved.stageZoom;
      stage.setYaw(saved.yaw);
      if(saved.focus)stage.focusOn(saved.focus);
    }
    zoom=saved.zoom;panX=saved.panX;panY=saved.panY;layout();
    if(confirmed){
      const actor=uid(selected);
      if(actor)centerOperatorInView(actor.p);
    }
  }
  showMissionBriefing();
  refreshTacticalUi();
}
const uid=(id:string)=>team(state).find(o=>o.id===id);
function centerOperatorInView(point:Pt):void{
  if(stage&&viewMode!=='plan2d'){
    stage.glideFocusOn(point,reducedMotionMedia.matches);return;
  }
  const offset=centerBreach2DView({
    cssW,cssH,zoom,bounds:state.site?.bounds,point
  });
  if(reducedMotionMedia.matches){
    cancel2DCameraGlide();
    panX=offset.panX;panY=offset.panY;layout();
  }else{
    // Re-aim an in-flight glide instead of starting a queued transition.
    cameraFocus2D={
      target:{...point},
      velocity:cameraFocus2D?.velocity??{x:0,y:0}
    };
  }
}
function selectUnit(id:string,center=true){
  const actor=uid(id);if(!actor||actor.health<=0)return;
  hideWeaponChooser();
  audioController.uiClickTone('select');selected=id;targeting.reset();personFocusId=null;powerFocusId=null;objectFocusId=null;
  selectedNode=null;selectedActiveWatch=false;doorFocusId=null;
  doorMenuDismissedId=null;
  // Only explicit selection recenters. A route handle drag may temporarily
  // adopt another actor without moving the map beneath the finger.
  if(center&&!replaying)centerOperatorInView(actor.p);
  else{cancel2DCameraGlide();stage?.cancelFocusGlide();}
  refreshTacticalUi();
}
function selectElectrical(id:string):void{
  const a=uid(selected);if(!a||state.phase!=='planning'||replaying)return;
  const device=interactionTargets(state,selected).find(d=>d.kind==='electrical'&&d.id===id);
  if(!device){showUiHelp('ELECTRICAL CONTROL · PLAN AN APPROACH',2200);return;}
  powerFocusId=id;doorFocusId=null;personFocusId=null;objectFocusId=null;selectedActiveWatch=false;
  audioController.uiClickTone('select');paletteController.invalidate();refreshTacticalUi();
}
function selectObject(id:string):void{
  if(state.phase!=='planning'||replaying||!interactionTargets(state,selected).some(t=>t.kind==='object'&&t.id===id))return;
  objectFocusId=id;powerFocusId=null;personFocusId=null;doorFocusId=null;selectedActiveWatch=false;
  audioController.uiClickTone('select');paletteController.invalidate();refreshTacticalUi();
}
function selectPerson(id:string):void{
  if(!visibleTacticalPerson(state,id))return;
  personFocusId=id;powerFocusId=null;objectFocusId=null;doorFocusId=null;selectedNode=null;selectedActiveWatch=false;
  audioController.uiClickTone('select');paletteController.invalidate();
  showUiHelp('PERSON SELECTED · NO MOVEMENT ORDER',2200);refreshTacticalUi();
}
// InteractionState owns temporary command arming; HUD owns guidance only.
// Only plan authoring APIs can commit an order.
function teach(key:string,description:string,duration=4200):void{
  hudController.teach(key,description,duration);
}
function showUiHelp(text:string,duration=4200):void{
  hudController.showHelp(text,duration);
}

const installTouchCommandHelp=(button:HTMLButtonElement)=>
  bindTouchCommandHelp(button,showUiHelp,refreshTacticalUi);
function armFacing(mode:'look'|'watch'):void{
  if(state.phase!=='planning'||replaying)return;
  doorFocusId=null;personFocusId=null;powerFocusId=null;objectFocusId=null;
  targeting.toggleFacing(mode,selectedNode);
  refreshTacticalUi();
}
/** The tray never competes with the expanded TOOLS panel or GO/BACK. */
function focusedDoor(a:TeamActor,node:ReturnType<typeof selectedPlanNode>){
  const points=node?[node.p]:[finalPoint(a),a.p];
  const explicit=state.doors.find(d=>d.id===doorFocusId&&
    doorKnown(state.intel,d.id)&&
    points.some(p=>doorReachable(p,d)));
  if(explicit)return explicit;
  // A single pass preserves the stable first-door tie break without
  // allocating and sorting every reachable door on context refresh.
  let closest:typeof state.doors[number]|undefined;
  let closestDistance=Infinity;
  for(const door of state.doors){
    if(door.id===doorMenuDismissedId||!doorKnown(state.intel,door.id)||
       !points.some(p=>doorReachable(p,door)))continue;
    const center=doorCenter(door);
    let range=Infinity;
    for(const point of points)range=Math.min(range,distance(point,center));
    if(range<closestDistance){
      closest=door;
      closestDistance=range;
    }
  }
  return closest;
}
function selectedPlanNode(){
  return uid(selected)?.plan.find(n=>n.id===selectedNode);
}
/** The actor itself is HERE. Selected plan nodes own subsequent orders;
 * a door tap brings up ONLY door actions. No redundant HERE/END buttons. */
function updateContext(){
  if(state.phase!=='planning'||replaying||targeting.isArmed||
     !ui.briefingPanel.hidden||
     draggingNode||trace||
     !ui.siteSettings.hidden){
    hideContextPalette();return;
  }
  const a=uid(selected);
  if(!a||a.health<=0){hideContextPalette();return;}
  if(personFocusId&&!visibleTacticalPerson(state,personFocusId))personFocusId=null;
  if(objectFocusId||powerFocusId){
    const targets=interactionTargets(state,selected);
    if(objectFocusId&&!targets.some(t=>t.kind==='object'&&t.id===objectFocusId))objectFocusId=null;
    if(powerFocusId&&!targets.some(t=>t.kind==='electrical'&&t.id===powerFocusId))powerFocusId=null;
  }
  const node=selectedPlanNode();
  const selectedWatch=selectedActiveWatch?activeWatchTarget(a):null;
  // A watch ring is a sightline target, never a physical door/fixture.
  const nearbyDoor=selectedWatch?undefined:focusedDoor(a,node);
  const door=doorFocusId?nearbyDoor:undefined;
  paletteController.showFromAuthorizedState({
    state,actor:a,selected,node,selectedWatch,nearbyDoor,door,personFocusId,powerFocusId,objectFocusId,
    medicalCandidate:at=>medicalCandidate(selected,at),
    width:cssW,height:cssH,lastAuthoringAt
  });
}
// One shared long-press handler is installed on each actual command button.
// Duplicating a second timer on the palette caused conflicting 450/540ms holds.
hudController.bindContextActions({
 ui,
 get state(){return state;},get selected(){return selected;},
 get replaying(){return replaying;},get actor(){return uid(selected)??null;},
 get node(){return selectedPlanNode();},
 get selectedActiveWatch(){return selectedActiveWatch;},
 set selectedActiveWatch(v){selectedActiveWatch=v;},
 get selectedNode(){return selectedNode;},set selectedNode(v){selectedNode=v;},
 get doorFocusId(){return doorFocusId;},set doorFocusId(v){doorFocusId=v;},
 get doorMenuDismissedId(){return doorMenuDismissedId;},
 set doorMenuDismissedId(v){doorMenuDismissedId=v;},
 get personFocusId(){return personFocusId;},
 get powerFocusId(){return powerFocusId;},get objectFocusId(){return objectFocusId;},
 focusedDoor:()=>{const a=uid(selected);return a?focusedDoor(a,selectedPlanNode()):undefined;},
 medicalCandidate:at=>medicalCandidate(selected,at),
 toggleTreatment:()=>paletteController.toggleTreatment(),
 closeTreatment:()=>paletteController.closeTreatment(),
 audio:audioController,
 invalidateFog:()=>fog2D.invalidate(),updateHud:refreshTacticalUi,armFacing,showUiHelp
});

function updateQuickStates():void{
  const actor=uid(selected)??null;
  hudController.renderQuickStates({
    state,replaying,actor,node:selectedPlanNode(),
    selectedActiveWatch,watchTargetPresent:!!(actor&&activeWatchTarget(actor)),
    quickStates:ui.quickStates,tacticalHud:ui.tacticalHud,scopeElement:ui.quickScope,
    iconFor:tacticalIconForState,icon:tacticalIcon,
    installHelp:installTouchCommandHelp,
    plannedControl:(nodeId)=>plannedControl(state,selected,nodeId)
  });
}
const siteIdentityOutput=el<HTMLOutputElement>('siteIdentity');
const frameFeedbackController=createBreachTacticalFrameFeedbackController({
 snapshot:()=>({
   state,replaying,selected,feedbackDraw,dpr,cssW,cssH,activePointers,
   cursor,previewHover,hudController,
   flashMode:targeting.flashMode,throwableItem:targeting.throwableItem,firePlacement:targeting.firePlacement,
   evacMode:targeting.evacMode,pushMode:targeting.pushMode,
   uid,selectedPlanNode,tacticalFeedback,worldToScreen,
   reducedMotion:reducedMotionMedia.matches
 }),
 warn:()=>audioController.uiClickTone('warning')
});
let fieldLightButton:HTMLButtonElement|null=null;
let nvgButton:HTMLButtonElement|null=null;
let medicalButton:HTMLButtonElement|null=null;
let dragButton:HTMLButtonElement|null=null;
let carryButton:HTMLButtonElement|null=null;
let retrieveButton:HTMLButtonElement|null=null;
function casualtyCandidate(id:string){
 return nearestTransportCandidate(state,id,p=>liveVisibility(state,p));
}
function medicalCandidate(id:string,origin?:Pt){
 const squad=team(state);
 const a=squad.find(o=>o.id===id&&o.health>0);
 if(!a)return null;
 const at=origin??a.p;
 const friend=nearestEligibleActor(squad,at,o=>{
  const wound=mostUrgentWound(o.medical);
  return !!wound&&!!treatmentSupplyForWound(wound,a.medicalSupplies);
 });
 // Only the actually observed, reachable designated downed prisoner can
 // receive cross-side care; generic hostile proximity never offers TREAT.
 const captive=state.operators.find(o=>
   designatedDownedCaptureTarget(state,o)&&
   captureVitalStatus(o)!=='deceased'&&
   liveVisibility(state,o.p)&&
   Math.hypot(o.p.x-at.x,o.p.y-at.y)<55&&
   sweptBodyClear(at,o.p,state.doors,5.5,sessionWorldGeometry(state))&&
   !!mostUrgentWound(o.medical)&&
   !!treatmentSupplyForWound(mostUrgentWound(o.medical)!,a.medicalSupplies));
 if(!captive)return friend;
 if(!friend)return captive;
 return Math.hypot(captive.p.x-at.x,captive.p.y-at.y)<
   Math.hypot(friend.p.x-at.x,friend.p.y-at.y)?captive:friend;
}

function updateHud(){
  // An individually extracted member no longer exists in live command space.
  // Preserve replay's independent camera/observer selection.
  if(!replaying&&!team(state).some(a=>a.id===selected)){
    selected=team(state).find(a=>a.health>0)?.id??'';
    selectedNode=null;selectedActiveWatch=false;
    personFocusId=null;powerFocusId=null;objectFocusId=null;doorFocusId=null;
    doorMenuDismissedId=null;targeting.reset();hideWeaponChooser();
  }
  if(state.phase!=='planning')targeting.reset();
  // Read-only reconciliation prevents stale waypoint/WATCH UI following
  // undo, cancelled edits, execution or a mission transition.
  const actor=uid(selected);
  const selection=reconcileTacticalUiSelection({
    selectedNode,selectedActiveWatch
  },actor?.plan??[],actor?activeWatchTarget(actor):null);
  selectedNode=selection.selectedNode;
  selectedActiveWatch=selection.selectedActiveWatch;
  refreshDeployment();
  missionScreens.syncBriefingCard();
  missionScreens.syncMissionPhase();
  missionScreens.syncNextSiteControls();
  campaignFlow.syncExtractionPrompt();
  replayLibrary.syncSavedButtons();
  updateQuickStates();
  hudController.renderSession({
    state,mode:appFlow.mode,replaying,debriefVisible:appFlow.surface==='debrief',selected,selectedNode,selectedActiveWatch,
    ui,siteIdentityOutput,rangeTelemetry,lastRangeTrial,
    medicalCandidate:()=>medicalCandidate(selected),casualty:casualtyCandidate(selected),
    paletteTether:paletteController.tether,paintOperatorAccent,colorFor,
    fieldLightButton,nvgButton,medicalButton,dragButton,carryButton,retrieveButton,navPanel,
    canvas,auditRouteMode,viewMode,cssW,cssH,worldToScreen,displayRouteCache,
    reducedMotion:reducedMotionMedia.matches,weaponChooser,hideWeaponChooser,
    favoriteActive:!!replayLibrary.activeFavoriteId,recorder,campaign,
    captureAfterActionModels:(identities,statuses)=>
      stage&&viewMode!=='plan2d'?
        stage.captureAfterActionSquad(identities,statuses):new Map(),
    incident:!replaying?readDispatchIncident():null,
    operationsLogged:operationHistory().length
  });
  updateContext();
  if(appFlow.mode==='training'){
   trainingScreen.setReplayVisible(replaying);
   if(!replaying)trainingScreen.updateProgress(state);
  }
}
/** Explicit input commit: journal phase/plans before repaint. The RAF
 * separately observes actual GO completions without a scheduled HUD update.
 */
function refreshTacticalUi():void{
 observeSessionLifecycle();
 updateHud();
 wakeTacticalRuntime();
}
function rect(x:number,y:number,w:number,h:number,color:string){
  draw.fillStyle=color;draw.fillRect(x,y,w,h);
}
function line(a:Pt,b:Pt,color:string,width:number){
  draw.beginPath();draw.moveTo(a.x,a.y);draw.lineTo(b.x,b.y);
  draw.lineWidth=width;draw.strokeStyle=color;draw.stroke();
}
function circle(x:number,y:number,r:number,color:string){
  draw.beginPath();draw.arc(x,y,r,0,2*Math.PI);draw.fillStyle=color;draw.fill();
}
/** Show the provisional segment neighbors while dragging an existing move
 * waypoint. It is deliberately a neutral DRAFT, not a promised walkable path.
 * It never probes hidden navigation state or mutates the authored plan. */
/** Persistent order failure anchors use only the operator's own observed
 * motor and authored waypoint; they cannot reveal unseen map geometry.
 */
function executionProblemStatus(a:TeamActor){
  if(replaying||!state.started||a.health<=0)return null;
  const status=executionStatus(a,{
    phase:'running',doors:state.doors,peers:team(state)
  });
  return status.kind==='blocked'&&status.orderId!==null?status:null;
}
function executionMarkerPoint(a:TeamActor,projected:boolean):Pt{
  if(projected){
    const ground=worldToScreen(a.p,24);
    return {x:ground.x+15,y:ground.y-22};
  }
  return {x:a.p.x+15,y:a.p.y-25};
}
// The four overlay presenters share one coherent input sample per draw.
const overlayFrame=createPresentationFrameScope(()=>({
 state,replaying,selected,selectedNode,selectedActiveWatch,draggingNode,
 draggingWatchTarget,trace,cursor,looking:targeting.isFacing,
 ...replayDisplay.options,viewMode,recorder,
 selectedReplayShotId:replayAnalysisUi.selectedReplayShotId,
 viewScale,replayMovementHistory,doorFocusId,stage,cssW,cssH,dpr
}));
const actor2D=createBreach2DActorRenderer({
 draw,rect,line,circle,colorFor,worldToScreen,
 replayKnowledge,executionProblemStatus,executionMarkerPoint,
 getFrame:overlayFrame.read
});
/** Bounded forensic overlay; complete shot evidence stays in recorder. */
function historicalShotVisible(shot:RecordedShot):boolean{
  // Shot endpoints and impacts reveal more than the confirmed observer's
  // recorded contacts. Keep forensic trajectories in Team/Full modes only.
  if(replayKnowledge.observerId)return false;
  if(replayKnowledge.omniscient||shot.side==='blue')return true;
  const frame=recorder.at(shot.recordedAt);
  return !!frame?.knowledge?.visibleActorIds.includes(shot.shooterId);
}
const route2D=createBreach2DRouteOverlays({
 draw,line,circle,uid,colorFor,displayRouteCache,
 getFrame:overlayFrame.read
});
/** Gold denotes actual historically observed cells for the selected operator.
 * Shared geometry/doors/people remain shared and are NEVER claimed as POV.
 * Render only in the Floor Plan view; no speculative real-time raycasts.
 */
const fog2D=createBreach2DVisibilityRenderer({
 draw,getState:()=>state,isReplaying:()=>replaying,getViewMode:()=>viewMode,
 replayKnowledge,replayPlayback,
 debugPalette:bootConfig.fogDebugPalette
});
// Blood and bullet decals are part of the floor, not HUD sprites.
// Render beneath architecture AND fog so marks cannot float over walls
// or leak into an unrevealed room.
/** Shared 3D/2D light footprint, shaded beneath architecture and fog. */
const world2D=createBreach2DWorldRenderer({
 draw,rect,line,circle,getState:()=>state,getSelected:()=>selected,isReplaying:()=>replaying,
 getDoorFocusId:()=>doorFocusId,replayKnowledge,replayPlayback,
 getReviewLighting:()=>replayDisplay.options.replayReviewLighting
});
const replay2D=createBreach2DReplayOverlays({
 draw,worldToScreen,colorFor,historicalShotVisible,
 replayPlayback,replayCamera,replayBodycam,
 getFrame:overlayFrame.read
});
const projected2D=createBreach2DProjectedOverlays({
 draw,line,circle,uid,worldToScreen,colorFor,selectedPlanNode,
 displayRouteCache,projectedRouteCache,drawExecutionProblem:actor2D.drawExecutionProblem,
 replayKnowledge,replayCamera,route2D,replay2D,
 getFrame:overlayFrame.read
});
function render(dt=0):void{
 document.body.classList.toggle('replay-nvg-review',replaying&&replayDisplay.options.replayReviewLighting==='nvg');
 advance2DCameraGlide(dt);
 overlayFrame.run(()=>renderBreachTacticalWorldFrame({
  stage,viewMode,draw,dpr,cssW,cssH,ox,oy,viewScale,state,replaying,
  replayAnalysis:replayDisplay.options.replayAnalysis,
  photoClean:(photoMode?.active??false)||(photoMode?.replayClean??false)||(entryMapPicker?.active??false),
  entryPreview:entryMapPicker?.active??false,
  world2D,fog2D,actor2D,route2D,replay2D,projected2D
 }));
 if(!replaying&&!photoMode?.active&&!photoMode?.replayClean&&!entryMapPicker?.active){
  if(personFocusId&&!visibleTacticalPerson(state,personFocusId)){personFocusId=null;paletteController.invalidate();}
  drawTacticalPersonStatus(draw,state,worldToScreen,viewMode==='plan2d',dpr,personFocusId,selected);
  const targets=interactionTargets(state,selected,state.phase!=='planning');
  if(objectFocusId&&!targets.some(t=>t.kind==='object'&&t.id===objectFocusId)){objectFocusId=null;paletteController.invalidate();}
  if(powerFocusId&&!targets.some(t=>t.kind==='electrical'&&t.id===powerFocusId)){powerFocusId=null;paletteController.invalidate();}
  paintInteractionTargets(draw,targets,worldToScreen,viewMode==='plan2d',dpr,personFocusId??objectFocusId??powerFocusId);
 }
 // A successful actual frame confirms more than the presence of the HUD.
 document.documentElement.dataset.fieldworkFirstSceneFrame='1';
}
/** Rejected authoring orders keep the existing plan intact and mark only
 * the attempted world point; no hidden geometry or actors are inspected. */
function rejectAt(pt:Pt,reason:string):void{
 frameFeedbackController.rejectAt(pt,reason);
}
function useSelectedGround(pt:Pt,transportRoute?:readonly Pt[]):void{
 commitTacticalGroundCommand({
  state,selected,replaying,
  get selectedNode(){return selectedNode;},
  set selectedNode(value){selectedNode=value;},
  get selectedActiveWatch(){return selectedActiveWatch;},
  set selectedActiveWatch(value){selectedActiveWatch=value;},
  targeting,tacticalFeedback,audio:audioController,updateHud:refreshTacticalUi,rejectAt,showUiHelp,teach,
  onAuthoring:()=>{lastAuthoringAt=performance.now();}
 },pt,transportRoute);
}
function isMissionTerminal(s:Session){return s.phase==='won'||s.phase==='lost';}
/** Reapply recorded outcomes after timeline navigation, then refresh dependent
 * camera/audio/visibility presentation. The playback controller owns samples.
 */
let replayPresentationController:ReturnType<typeof createBreachReplayPresentationController>|null=null;
function presentReplayAtCurrentTime():void{replayPresentationController?.presentReplayAtCurrentTime();}
function seekReplay(t:number):void{replayPresentationController?.seekReplay(t);wakeTacticalRuntime();}
function rebuildReplayEventIndex():void{replayPresentationController?.rebuildReplayEventIndex();}
function advanceReplayCamera(dt:number,instant=false):void{
 replayPresentationController?.advanceReplayCamera(dt,instant);
}

function clearReplayOverlays():void{
  replayDisplay.clearOverlays();
  // These are analysis/knowledge UI effects, never recorded sight edits.
  replayKnowledge.groundLensOn=false;
  replayAnalysisUi.selectedReplayShotId=null;
}

function applyReplayPreset(next:'clean'|'movement'|'combat'|'visibility'):void{
  replayDisplay.applyPreset(next);
  if(next==='clean'){
    // Preserve Clear's historical UI-side effects without expanding sight.
    replayKnowledge.groundLensOn=false;
    replayAnalysisUi.selectedReplayShotId=null;
  }else if(next==='visibility'){
    const details=ui.replayExtra.querySelector<HTMLDetailsElement>('[data-replay-group="view"]');
    if(details)details.open=true;
    // A visibility preset cannot change historical observer permissions.
  }
  updateReplayHud();
}
function populateReplayInspectActors():void{replayHudController?.populateInspectActors();}
function populateReplayCameraChoices():void{replayHudController?.populateCameraChoices();}
let replayHudController:ReturnType<typeof createBreachReplayHudController>|null=null;
function updateReplayHud():void{replayHudController?.update();}
/** Display compact clusters, not dozens of overlapping tap targets.
 * The scrubber and event navigation remain the accessible interactions.
 */

const replayModeController=createReplayModeController({
 getSession:()=>state,setSession:next=>{state=next;},
 getFinishedSession:()=>finishedSession,
 setFinishedSession:next=>{finishedSession=next;},
 isReplaying:()=>replaying,setReplaying:next=>{replaying=next;},
 getRecorder:()=>recorder,getStage:()=>stage,
 createReplaySession:(film,live)=>missionController.createReplaySession(film,live),
 resumeLiveSession:live=>missionController.resumeLiveSession(live),
 playback:replayPlayback,camera:replayCamera,
 knowledge:replayKnowledge,bodycam:replayBodycam,
 getAnalysis:()=>replayAnalysisUi,
 ui:{replayPanel:ui.replayPanel,replayTopHud:ui.replayTopHud,
   replayRail:ui.replayRail,replaySeek:ui.replaySeek},
 resetTargeting:()=>{targeting.reset();},
 resetReplayOptions:()=>{replayDisplay.resetForReplay();},
 setXray:enabled=>{
   replayDisplay.patch({replayXrayOn:enabled});
   stage?.setReplayXray(enabled);
 },
 setMovementHistory:next=>{replayMovementHistory=next;},
 clearReplayPresentation:()=>{replayPresentation=null;},
 beginAudio:film=>{audioController.beginReplay(film);audioController.unlock();},
 endAudio:()=>audioController.endReplay(),
 stopVideo:()=>{if(replayQuickVideo.active)replayQuickVideo.stop();},
 stopBodycam:()=>stopReplayBodycam(),
 populateCameraChoices:populateReplayCameraChoices,
 populateInspectActors:populateReplayInspectActors,
 rebuildEventIndex:rebuildReplayEventIndex,
 seekReplay,invalidateFog:()=>fog2D.invalidate(),
 afterReplayExit:()=>{
   appFlow.exitReplay();
   replayLibrary.afterReplayExit();
 },
 updateHud:refreshTacticalUi
});
function enterReplay(source:'library'|'debrief'='debrief'):boolean{
 // The flow transition must authorize the destination before playback starts.
 // Roll back the transition if an archive cannot supply playable frames.
 if(!appFlow.beginReplay(source))return false;
 if(!replayModeController.enterReplay()){
   appFlow.exitReplay();
   return false;
 }
 ui.replayExit.setAttribute('aria-label',
   source==='debrief'?'Back to Debrief':'Back to Replay Library');
 ui.replayExit.title=source==='debrief'?'Back to Debrief':'Back to Replay Library';
 return true;
}
let afterActionReturn:AfterActionReturnContext|null=null;
function exitReplay(){
 const origin=afterActionReturn;
 const exited=replayModeController.exitReplay();
 if(!exited)return;
 photoMode?.clearReplayClean();
 afterActionReturn=null;
 ui.afterActionClipHud.hidden=true;
 ui.afterActionClipLabel.textContent='INCIDENT · LOOP';
 ui.afterActionClipToggle.textContent='UNCLIP';
 ui.replayExit.setAttribute('aria-label','Exit replay');
 ui.replayExit.title='Exit replay';
 if(origin){
   // Recorder-identity validation prevents restoring a different mission.
   if(!restoreAfterActionWorkspace(ui.debrief,origin)&&
     appFlow.surface==='debrief')
     showUiHelp('DEBRIEF RETURN CONTEXT EXPIRED · CURRENT REPORT PRESERVED',4000);
 }
 refreshTacticalUi();
}
/** Replay Library: load metadata only until a recording is selected.
 * No campaign result, equipment persistence, or live session is modified.
 */
let replayReturnsToCareer=false;
const replayLibrary=createBreachReplayLibraryController({
  ui:{
    replayLibraryDialog:ui.replayLibraryDialog,
    replayLibraryStatus:ui.replayLibraryStatus,
    replayLibraryList:ui.replayLibraryList,
    replayLibraryBackdrop:ui.replayLibraryBackdrop,
    replayImportButton:ui.replayImportButton,
    replayImportInput:ui.replayImportInput,
    openReplayLibrary:ui.openReplayLibrary,
    closeReplayLibrary:ui.closeReplayLibrary,
    saveReplayDebrief:ui.saveReplayDebrief,
    replaySaveArchive:ui.replaySaveArchive,
    favoriteMission:ui.favoriteMission,
    favoriteMissionsList:ui.favoriteMissionsList,
    replayExportJson:ui.replayExportJson
  },
  showUiHelp,closeMissionSettings,isReplaying:()=>replaying,
  getRecorder:()=>recorder,
  setRecorder:value=>{recorder=value;},
  getBookmarks:()=>replayAnalysisUi.replayBookmarks,
  applyLoadedBookmarks:marks=>replayAnalysisUi.restoreBookmarks(marks),
  enterReplay:()=>enterReplay('library'),exitReplay,refreshHud:refreshTacticalUi,
  getFavoriteDraft:()=>state.site?{
    start:missionController.start,
    label:state.site.name+' · '+state.missionType.toUpperCase()
  }:null,
  playFavorite:restoreFavoriteMission,
  canPlayFavorite:()=>appFlow.mode!=='mission',
  hideCampaignScreen:()=>campaignScreen.hide(),
  onLibraryOpen:fromMenu=>{appFlow.openLibrary(fromMenu);},
  onLibraryClose:restore=>appFlow.closeLibrary(restore),
  returnToCampaignMenu:()=>{
    if(replayReturnsToCareer){replayReturnsToCareer=false;showCampaignHome();return;}
    appFlow.setMode('menu');campaignFlow.showMenu();
  }
});
bindAfterActionReplayNavigation({
 ui, getRecorder:()=>recorder,isReplaying:()=>replaying,
 markDebriefEntry:()=>replayLibrary.markDebriefEntry(),
 enterReplay:()=>enterReplay(),
 exitReplay,
 queueHighlights:()=>highlightCapture.queue(recorder,replayHighlightMoments(recorder)),
 getStage:()=>stage,getViewMode:()=>viewMode,cameraMode,
 camera:replayCamera,director:replayDirector,
 bodycam:replayBodycam,knowledge:replayKnowledge,
 startBodycam:startReplayBodycam,chooseCamera:chooseReplayCamera,
 playback:replayPlayback,presentReplay:presentReplayAtCurrentTime,
 unlockAudio:()=>audioController.unlock(),updateReplayHud,showHelp:showUiHelp,
 setReturn:value=>{afterActionReturn=value;},getReturn:()=>afterActionReturn
});
const replayTimeline=createBreachReplayTimelineController({
  ui:{
    replayPlay:ui.replayPlay,replayMiniPlay:ui.replayMiniPlay,
    replayBack:ui.replayBack,replayForward:ui.replayForward,
    replayPrevFrame:ui.replayPrevFrame,replayNextFrame:ui.replayNextFrame,
    replayPrevSample:ui.replayPrevSample,replayNextSample:ui.replayNextSample,
    replayLoopIn:ui.replayLoopIn,replayLoopOut:ui.replayLoopOut,
    replayLoopToggle:ui.replayLoopToggle,
    replaySpeedChoices:ui.replaySpeedChoices,
    replaySpeedRange:ui.replaySpeedRange,replaySpeedValue:ui.replaySpeedValue,
    replayQuickSpeed:ui.replayQuickSpeed,replaySpeed:ui.replaySpeed,
    replaySeek:ui.replaySeek,replayClusterMenu:ui.replayClusterMenu
  },
  playback:replayPlayback,
  duration:()=>recorder.duration,
  samples:()=>recorder.frames,
  isVideoActive:()=>replayQuickVideo.active,
  seek:seekReplay,stopAudio:()=>audioController.stopReplaySounds(),
  unlockAudio:()=>audioController.unlock(),
  refreshHud:updateReplayHud,showHelp:showUiHelp
});

const replayAnalysisUi=createBreachReplayAnalysisController({
 ui,playback:replayPlayback,camera:replayCamera,knowledge:replayKnowledge,
 presentationOptions:replayDisplay,
 getRecorder:()=>recorder,getSession:()=>state,shotVisible:historicalShotVisible,
 seek:seekReplay,presentCurrent:presentReplayAtCurrentTime,refreshHud:updateReplayHud,
 selectActor:id=>{selected=id;},
 enableMovementAnalysis:()=>{
    replayDisplay.patch({
      replayAnalysis:true,replayPlanScope:'selected',
      replayPlanVersion:'active',replayTrailMode:'recent'
    });
  },
  markRecentTrace:()=>{replayDisplay.patch({replayTraceMode:'recent'});},
 applyPreset:applyReplayPreset,
 getOverlayState:()=>({
    names:replayDisplay.options.replayNameTags,
    contacts:replayDisplay.options.replayContactMarkers,
    plans:replayDisplay.options.replayPlanScope!=='none',
    objectives:replayDisplay.options.replayObjectiveMarkers
  }),
 isVideoActive:()=>replayQuickVideo.active,
 persistBookmarks:()=>replayLibrary.persistCurrentBookmarks(),
 unlockAudio:()=>audioController.unlock(),showHelp:showUiHelp,
 focusShot:shot=>{
   chooseReplayCamera('free');replayCamera.follow=false;replayPlayback.pause();
   if(stage&&viewMode!=='plan2d'){
     stage.cancelFocusGlide();
     stage.view.focus={...shot.end};
     stage.view.zoom=Math.max(stage.view.zoom,1.7);
     stage.updateCamera(1);
   }else{
     cancel2DCameraGlide();
     const projected=worldToScreen(shot.end);
     panX+=cssW/2-projected.x;panY+=cssH/2-projected.y;
     layout();
   }
   updateReplayHud();
 }
});
replayPresentationController=createBreachReplayPresentationController(()=>({
 ui,replayQuickVideo,audioController,replayDirector,
 get stage(){return stage;},replayPlayback,
 get recorder(){return recorder;},get state(){return state;},
 get replayPresentation(){return replayPresentation;},
 set replayPresentation(v){replayPresentation=v;},
 fog2D,replayAnalysisUi,updateReplayHud,replayKnowledge,
 get cssW(){return cssW;},get cssH(){return cssH;},replayCamera,
 get replaying(){return replaying;},get viewMode(){return viewMode;},
 replayBodycam,replayDirectorDebugPanel,historicalShotVisible
}));
replayHudController=createBreachReplayHudController({
 ui,snapshot:()=>({
   state,recorder,replayPlayback,replayCamera,replayKnowledge,replayBodycam,
   videoActive:replayQuickVideo.active,
   library:replayLibrary,analysisUi:replayAnalysisUi,viewMode,
   stageAvailable:!!stage,selected,replaying,
   presentationOptions:replayDisplay.options,
    audioSoundEnabled:audioController.replaySoundEnabled
 }),
 presentation:{
  options:replayDisplay,
  setXray:enabled=>stage?.setReplayXray(enabled)
 },
 followReplayOperator,
 interactions:{
  get state(){return state;},get recorder(){return recorder;},get stage(){return stage;},
  get replaying(){return replaying;},get viewMode(){return viewMode;},
  get selected(){return selected;},set selected(v){selected=v;},
  get cssW(){return cssW;},get cssH(){return cssH;},
  replayKnowledge,replayPlayback,replayCamera,replayBodycam,replayDirector,
  replayAnalysisUi,replayQuickVideo,audio:audioController,
  stopReplayBodycam,startReplayBodycam,applyReplayBodycamMount,
  chooseReplayCamera,cameraMode,advanceReplayCamera,rebuildReplayEventIndex,
  seekReplay,exitReplay,showUiHelp,applyReplayPreset,invalidateFog:()=>fog2D.invalidate()
 },
 onOverlayChoice:choice=>{
   const options=replayDisplay.options;
   replayDisplay.setPreset('custom');
   if(choice==='names')replayDisplay.patch({replayNameTags:!options.replayNameTags});
   else if(choice==='contacts')replayDisplay.patch({
     replayContactMarkers:!options.replayContactMarkers});
   else if(choice==='plans')replayDisplay.patch({
     replayPlanScope:options.replayPlanScope==='none'?'selected':'none'});
   else if(choice==='objectives')replayDisplay.patch({
     replayObjectiveMarkers:!options.replayObjectiveMarkers});
   else if(choice==='clear')clearReplayOverlays();
   else if(choice==='show')replayDisplay.patch({
     replayNameTags:true,replayContactMarkers:true,
     replayPlanScope:'selected',replayObjectiveMarkers:true
   });
   if(choice==='clear'||choice==='show')replayAnalysisUi.closeReplayChoices();
 }
});
replayHudController.bind();
replayAnalysisUi.bindReplayUi();
replayHudController.bindQuickInteractions();
audioController.bindReplayMute(ui.replaySound,updateReplayHud);
function followReplayOperator(id:string):void{replayHudController?.followReplayOperator(id);}
replayHudController.bindDirectInteractions();
if(import.meta.env.DEV&&bootConfig.bodycamQa){
 installReplayBodycamQa({
  get state(){return state;},get recorder(){return recorder;},
  get stage(){return stage;},get replaying(){return replaying;},
  get viewMode(){return viewMode;},
  get selected(){return selected;},set selected(value){selected=value;},
  get cssW(){return cssW;},get cssH(){return cssH;},
  replayKnowledge,replayCamera,replayPlayback,chooseReplayCamera,cameraMode,
  seekReplay,updateReplayHud,updateHud:refreshTacticalUi,invalidateFog:()=>fog2D.invalidate(),
  worldToScreen,resetIndoorSite:site=>reset(0,731,'hold',site)
 });
}
replayHudController.bindLateInteractions();
/** A mission transition is an ordered release → creation → mount.
 * The lifecycle controller owns Session construction, snapshots, and recording;
 * the presentation owners release only their own graphics, UI and sound.
 */
function releaseMissionPresentation():void{
  entryMapPicker?.dismiss();stage?.setEntryPreview(false);priorEntryCamera=null;
  // Historical scene is retained across replay, never across mission resets.
  disposeAfterActionPresentation(ui.debrief);
  cancel2DCameraGlide();stage?.cancelFocusGlide();
  if(replayQuickVideo.active)replayQuickVideo.stop();
  photoMode?.exit();
  if(replaying){
    stopReplayBodycam();
    replayCamera.reset(stage);
    replayKnowledge.reset();
    audioController.endReplay();
  }
  replaying=false;replayPlayback.pause();finishedSession=null;
  afterActionReturn=null;
  ui.afterActionClipHud.hidden=true;
  ui.replayExit.setAttribute('aria-label','Exit replay');
  ui.replayExit.title='Exit replay';
  replayLibrary.resetSession();
  // Clear old recording indexes and UI selections on every replacement.
  replayAnalysisUi.reset();replayPresentation=null;
  replayDisplay.resetForMission();stage?.setReplayXray(false);
  replayMovementHistory=null;
  replayDirector.reset();
  replayKnowledge.reset();
  replayBodycam.observers=[];replayBodycam.groundObservers.clear();
  audioController.endReplay();
  campaignFlow.resetOutcome();
  operationsBoard.hidden=true;
  operationsBoardController.syncVisibility();
  hideWeaponChooser();
  targeting.reset();document.body.classList.remove('replaying');
  ui.replayPanel.hidden=true;
  ui.replayTopHud.hidden=true;ui.replayRail.hidden=true;
  replayAnalysisUi.closeReplayChoices();
  hudController.resetNotices();
  frameFeedbackController.reset();
  runtimeLoop.resetPresentation();
  missionController.releasePresentation();
}
function mountMissionSession(transition:MissionTransition):void{
  state=transition.session;
  appFlow.missionMounted();
  targeting.reset();
  if(!transition.deferScene){
    try{stage?.applySite(state.site??null);}
    catch(error){fallbackToTacticalPlan(error);}
  }
  selected='rook';
  selectedNode=null;selectedActiveWatch=false;
  doorFocusId=null;personFocusId=null;powerFocusId=null;objectFocusId=null;draggingNode=null;draggingWatchTarget=false;
  tacticalGestures.clear();cursor=null;trace=null;
  cancel2DCameraGlide();stage?.cancelFocusGlide();
  zoom=1;panX=panY=0;
  fog2D.invalidate();audioController.resetLive();
  recorder=transition.recorder;
  tacticalFeedback.clear();
  if(!transition.deferScene){layout();refreshTacticalUi();}
}
function reset(next=state.variant,siteSeed?:number,
  missionOverride?:Session['missionType'],prebuiltSite?:Site,
  encounterRisk?:1|2|3,deferScene=false,
  restartStart?:MissionStartSnapshot,
  training?:{squadSize:1|2|3|4;lighting:TrainingConfig['lighting'];
   lightKit?:TrainingConfig['lightKit']},
  dispatchCase?:import('./dispatch-case-contract.ts').DispatchCaseV1,
  assignment?:import('./campaign-assignment-policy.ts').CampaignAssignmentV1,legacyMapScale?:LegacyMapSize):void{
  const activeCampaign=campaign;
  const oppositionJob=appFlow.mode==='mission'&&activeCampaign&&operationsForce(activeCampaign)?activeCampaign.contracts.find(k=>k.id===activeCampaign.activeContractId):undefined;
  missionController.transition(state,{
    variant:next,seed:siteSeed,missionOverride,prebuiltSite,
    risk:encounterRisk,deferScene,restartStart,
    forceContext:campaignEnemyContext(appFlow.mode,campaign),
    operationsOpposition:appFlow.mode==='mission'&&operationsForce(campaign)?(operationsForce(campaign)==='western'?'eastern':'western'):undefined,
    oppositionScope:oppositionJob&&activeCampaign&&!prebuiltSite?investigationScope(activeCampaign,oppositionJob):undefined,
    ambientPersonality:campaignAmbientPersonality(appFlow.mode,activeCampaign,!!prebuiltSite),
    campaignPressure:dispatchCase?graphEncounterPressure(appFlow.mode,campaign,siteSeed,!!prebuiltSite):undefined,
    legacyMapScale,
    ...assignmentGeneration({assignment,dispatchCase}),
    trainingSquadSize:training?.squadSize,trainingLighting:training?.lighting,
    trainingLightKit:training?.lightKit
  },{
    beforeReplace:releaseMissionPresentation,
    mount:mountMissionSession
  });
}
/** RESTART and debrief RETRY restore the same resolved site, squad and
 * insertion snapshot. NEW SITE deliberately creates a new session instead.
 */
function restartMission():void{
  if(appFlow.mode==='training'){trainingScreen.retry();return;}
  const start=missionController.restartSnapshot(state);
  const request=missionController.restartRequest(start);
  reset(request.variant,request.seed,request.missionOverride,
    request.prebuiltSite,undefined,false,start);
  missionController.restoreStartingSetup(state,start,entry=>
    console.warn('[Restart mission] Original entry no longer valid',entry));
  recorder=missionController.recordInitial(state);
  layout();refreshTacticalUi();
}
/* Quick Play uses Map Lab-style progress checkpoints. Percentages represent
 * completed work, not predicted time; expensive 3D mesh creation remains
 * synchronous, but the status is painted immediately before it begins. */
const quickPlayController=createBreachQuickPlayController({
  boot:bootConfig,randomSeed:randomSiteSeed,
  getRoster:()=>persistentRoster,
  equipFieldInventory:(id,inventory)=>{
   const updated=equipRosterFieldInventory(persistentRoster,id,inventory);
   if(updated===persistentRoster)return false;
   persistentRoster=updated;saveRoster();return true;
  },
  moveMagazine:(id,magazineId,to)=>{
   const updated=moveRosterMagazine(persistentRoster,id,magazineId,to);
   if(updated===persistentRoster)return false;
   persistentRoster=updated;saveRoster();return true;
  },
  equipCarryGear:(id,slot,itemId)=>{
   const updated=equipRosterCarryGear(persistentRoster,id,slot,itemId);
   if(updated===persistentRoster)return false;
   persistentRoster=updated;saveRoster();return true;
  },
  equipGear:(id,slot,itemId)=>{
   const updated=equipRosterGear(persistentRoster,id,slot,itemId);
   if(updated===persistentRoster)return false;
   persistentRoster=updated;saveRoster();return true;
  },
  equipShield:(id,model)=>{
   const updated=equipRosterShield(persistentRoster,id,model);
   if(updated===persistentRoster)return false;
   persistentRoster=updated;saveRoster();return true;
  },
  equipNightVision:(id,model)=>{
   const updated=equipRosterNightVision(persistentRoster,id,model);
   if(updated===persistentRoster)return false;
   persistentRoster=updated;saveRoster();return true;
  },
  equipLight:(id,partId)=>{
   const updated=configureRosterWeapon(persistentRoster,id,'light',partId);
   if(updated===persistentRoster)return false;
   persistentRoster=updated;saveRoster();return true;
  },
  equipLaser:(id,partId)=>{
   const updated=configureRosterWeapon(persistentRoster,id,'laser',partId);
   if(updated===persistentRoster)return false;
   persistentRoster=updated;saveRoster();return true;
  },
  equipWeaponPreset:(id,presetId)=>{
   const updated=equipRosterCatalogPreset(persistentRoster,id,presetId);
   if(updated===persistentRoster)return false;
   persistentRoster=updated;saveRoster();return true;
  },
  copyCarryLayout:(sourceId,targetId)=>{
   const updated=copyRosterCarryLayout(persistentRoster,sourceId,targetId);
   if(updated===persistentRoster)return false;
   persistentRoster=updated;saveRoster();return true;
  },
  onConfiguratorVisibilityChange:visible=>{appFlow.creatorVisibility(visible);wakeTacticalRuntime();},
  onRuntimeActivityChange:()=>wakeTacticalRuntime(),getScale:()=>requestedSiteScale,
  getMode:()=>appFlow.mode,setMode:mode=>{appFlow.setMode(mode);},
  getSession:()=>state,
  startSession:(seed,site,mission)=>reset(state.variant,seed,mission,site,undefined,true),
  getStage:()=>stage,getViewMode:()=>viewMode,
  layout,refreshHud:refreshTacticalUi,onSceneFailure:fallbackToTacticalPlan,
  prepareFirstFrame:()=>{
    if(stage&&viewMode!=='plan2d')
      stage.update(state,selected,0,doorFocusId,false,null,null,
        recorder.motion.presentation(0,state.operators.map(a=>a.id)),
        null,null,null,null,true);
  },
  renderFirstFrame:()=>{
    try{
      if(stage&&viewMode!=='plan2d'&&!stage.drawPreparedColdFrame())
        stage.update(state,selected,0,doorFocusId,false,null,null,
          recorder.motion.presentation(0,state.operators.map(a=>a.id)));
    }catch(error){fallbackToTacticalPlan(error);}
    render();
  },
  hideMenu:()=>campaignScreen.hide(),showBriefing:showMissionBriefing,
  restoreFavoriteStart:start=>{
    reset(start.variant,start.seed,start.missionType,
      missionController.restartRequest(start).prebuiltSite,undefined,false,start);
    missionController.restoreStartingSetup(state,start,entry=>
      console.warn('[Favorite mission] Saved entry no longer valid',entry));
    recorder=missionController.recordInitial(state);
    closeMissionSettings(false);
  },
  activateFavorite:id=>replayLibrary.activateFavorite(id),
  showHelp:showUiHelp
});
/** Enter Quick Play through its scenario creator, never directly regenerate. */
const launchQuickPlay=()=>quickPlayController.customize();
function returnToQuickPlayGenerator(){
  if(appFlow.mode!=='quick'||replaying||quickPlayController.busy)return;
  // Opening the creator does not discard the current mission, routes or replay.
  const cameFromSettings=!ui.siteSettings.hidden;
  closeMissionSettings(false);
  // Return keyboard focus to a visible control if Settings was the origin.
  if(cameFromSettings)ui.siteSettingsToggle.focus();
  quickPlayController.customize();
}
ui.quickPlaySetup.addEventListener('click',returnToQuickPlayGenerator);
ui.briefingQuickPlaySetup.addEventListener('click',returnToQuickPlayGenerator);
/** Campaign Arsenal drafts are always re-quoted against live ownership and credits.
 * The existing editor remains usable until the new UI completes its cutover.
 */
const trainingScreen=createBreachTrainingScreen({
 onStart:config=>{
  if(replaying||quickPlayController.busy)return;
  appFlow.setMode('training');
  reset(state.variant,undefined,undefined,buildTrainingSite(config),
   undefined,false,undefined,{squadSize:config.squadSize,lighting:config.lighting,
    lightKit:config.lightKit});
  trainingScreen.setActive(true);campaignScreen.hide();
  showUiHelp(config.activity==='trial'?
   'TRIAL · USE TARGET FIRE TO ENGAGE PLATES · AVOID GREEN NO-SHOOT TARGETS':
   'TRAINING · AUTHOR A PLAN · USE TARGET FIRE FOR PLATES · RETRY ANY TIME',5500);
 },
 onReplay:()=>enterReplay('debrief'),
 onArmTargetFire:()=>{
  if(appFlow.mode!=='training'||replaying||state.phase!=='planning'||
   !state.operators.some(a=>a.id===selected&&a.side==='blue'&&a.health>0))
   return false;
  // K1 targets use the existing authored suppression placement and the
  // real shot/cover collision pipeline, never a fabricated target hit.
  targeting.armSuppress();
  showUiHelp('TARGET FIRE · TAP A PLATE TO PLACE FIRE, THEN GO · REAL HITS COUNT',5500);
  refreshTacticalUi();return true;
 },
 onResetTargets:()=>{
  if(appFlow.mode!=='training'||replaying)return false;
  const ok=resetPracticeTargets(state);
  if(ok){recorder.capture(state,true);fog2D.invalidate();refreshTacticalUi();}
  return ok;
 },
 onReturnToMenu:()=>{
  trainingScreen.setActive(false);
  appFlow.setMode('menu');campaignFlow.showMenu();
 }
});
const campaignFlow=createBreachCampaignFlow({
  getCampaign:()=>campaign,setCampaign:value=>{campaign=value;},saveCampaign,
  getCampaignSlot:()=>campaignSlot,getCampaignInSlot:campaignInSlot,
  switchCampaignSlot,replaceCampaignSlot,
  getMode:()=>appFlow.mode,setMode:mode=>{appFlow.setMode(mode);},
  getIntel:()=>selectedIntelMode,setIntel:value=>{selectedIntelMode=value;},
  getScale:()=>requestedSiteScale,setScale:value=>{requestedSiteScale=value;},
  getSession:()=>state,getSelected:()=>selected,isReplaying:()=>replaying,
  siteSize:ui.siteSize,siteSettings:ui.siteSettings,handoverAnchor:ui.quickStates,
  briefingRoster:ui.briefingRoster,refreshHud:refreshTacticalUi,
  captureTerminalHandover:session=>{recorder.capture(session,true);},
  randomSeed:randomSiteSeed,
  resetContract:(job,legacyMapScale)=>reset(0,job.seed,job.kind,undefined,job.risk,
    false,undefined,undefined,job.dispatchCase,job.assignment,legacyMapScale),
  launchQuickPlay,
  launchTraining:()=>trainingScreen.show(),
  openReplayLibrary:()=>replayLibrary.openFromMenu(),
  archiveCampaignReplay:id=>{void replayLibrary.saveCurrentReplay(id);},
  openCampaignReplay:id=>{
    replayReturnsToCareer=true;replayLibrary.openFromMenu();
    void replayLibrary.playSavedReplay(id);
  },
  openMenuStudio:()=>openOperatorStudio(persistentRoster.members[0]?.id,'quick'),
  openStudio:id=>openOperatorStudio(id,'campaign'),
  tryStudioEquipment:(id,fallback)=>studioBridge.tryOpenUnified(id,'campaign',{workspace:'operators'},fallback),
  openArsenal:id=>{if(!studioBridge.tryOpenUnified(id,'campaign',{workspace:'arsenal',slot:'primary',returnCategory:'primary'},()=>{void openCampaignArsenal(id);}))void openCampaignArsenal(id);},
  showBriefing:showMissionBriefing
});
readDispatchIncident=campaignFlow.getIncident;
const campaignScreen=campaignFlow.screen;
const showCampaignHome=campaignFlow.showHome;
const returnAfterCampaignMission=campaignFlow.returnAfterMission;
const toolbarButtons=hudController.bindToolbar({
 ui,get state(){return state;},get selected(){return selected;},
 get replaying(){return replaying;},
 get selectedNode(){return selectedNode;},set selectedNode(v){selectedNode=v;},
 get selectedActiveWatch(){return selectedActiveWatch;},
 set selectedActiveWatch(v){selectedActiveWatch=v;},
 get doorFocusId(){return doorFocusId;},set doorFocusId(v){doorFocusId=v;},
 get weaponChooser(){return weaponChooser;},audio:audioController,
 showWeaponChooser,hideWeaponChooser,selectUnit,cancelTargeting,
 showUiHelp,updateHud:refreshTacticalUi,medicalCandidate:()=>medicalCandidate(selected),
 casualtyCandidate:()=>casualtyCandidate(selected),
 openTreatment:()=>{
   if(state.phase!=='planning'||replaying)return;
   selectedNode=null;selectedActiveWatch=false;doorFocusId=null;
   paletteController.closeTreatment();paletteController.invalidate();
   updateContext();paletteController.toggleTreatment();
 },
 invalidateFog:()=>fog2D.invalidate(),
 setRangeTrial:value=>{lastRangeTrial=value;},
 resetMission:()=>appFlow.mode==='training'?trainingScreen.retry():reset(),
 restartRange:()=>appFlow.mode==='training'?trainingScreen.retry():
  reset(state.variant,undefined,undefined,equipmentTrainingSite())
});
fieldLightButton=toolbarButtons.light;
nvgButton=toolbarButtons.nvg;
medicalButton=toolbarButtons.medical;
dragButton=toolbarButtons.drag;
carryButton=toolbarButtons.carry;
retrieveButton=toolbarButtons.recover;
missionScreens.bindSitePreferences();
missionScreens.bindMissionActions({
 returnToQuickPlayGenerator,returnAfterCampaignMission,
 resetMission:variant=>reset(variant),restartMission,
 setMode:mode=>{if(mode==='menu')trainingScreen.setActive(false);
  appFlow.setMode(mode);},
 campaignEntry:()=>campaignFlow.showMenu(),
 audio:audioController,resetTargeting:()=>targeting.reset(),
 captureBeforeExecution:()=>missionController.captureBeforeExecution(state,recorder),
 toggleExecution:()=>toggling(state)
});
hudController.bindShortcuts({
 ui,getMode:()=>appFlow.mode,isQuickConfiguring:()=>quickPlayController.configuring,
 isReplaying:()=>replaying,replayAnalysisUi,replayTimeline,replayPlayback,
 exitReplay,seekReplay,selectUnit,armFacing,weaponChooser,hideWeaponChooser,
 operationsBoard,cancelTargeting,
 onExecute:()=>missionScreens.executePlay(true),
 onUndoRedo:redo=>{if(redo)redoPlan(state,selected);else undoPlan(state,selected);refreshTacticalUi();},
 getViewMode:()=>viewMode,cameraMode,turnCamera,
 isPhotoModeActive:()=>photoMode?.active??false
});
function pointerWorld(e:PointerEvent){return toWorld(e.clientX,e.clientY);}
/** Aim can be placed through the rendered silhouette of a door, enemy,
 * window or counter, whether or not that object is known. This reads only
 * the camera ray: never query hidden actors to snap a LOOK/WATCH marker. */
function pointerAimWorld(e:PointerEvent,height=24):Pt{
 return stage&&viewMode!=='plan2d'?
   stage.screenToWorldAtHeight(e.clientX,e.clientY,height)??
     pointerWorld(e):pointerWorld(e);
}
/** Read-only semantic picking; gesture controller owns pointer mechanics. */
function tacticalPickAt(screen:Pt,pointerKind:string):TacticalPick|null{
 return pickTacticalTarget({
  screen,pointerKind,state,replaying,selected,selectedNode,selectedActiveWatch,doorFocusId,personFocusId,
  viewMode,worldToScreen,executionProblemStatus,executionMarkerPoint,
  displayRouteCache
 });
}
function adoptPointerOwner(p:{pick?:TacticalPick|null}):void{
  const owner=p.pick?.owner;
  if(owner&&owner!==selected)selectUnit(owner,false);
}
function activatePointerEdit(p:{pick?:TacticalPick|null}):void{
  adoptPointerOwner(p);
  const pick=p.pick;
  if(!pick)return;
  selectedActiveWatch=pick.kind==='activeWatch';
  selectedNode=selectedActiveWatch?null:pick.nodeId??null;
  doorFocusId=null;
}
function restorePointerSelection(p:{selectionBefore?:{
  owner:string;node:number|null;watch:boolean;door:string|null
}}):void{
  const prior=p.selectionBefore;
  if(!prior)return;
  if(selected!==prior.owner)selectUnit(prior.owner,false);
  selectedNode=prior.node;selectedActiveWatch=prior.watch;
  doorFocusId=prior.door;
}
// The input controller owns DOM pointer events, camera gesture arbitration and
// interruption cleanup. This scene retains semantic picking and plan edits.
tacticalGestures.install({
  is3D:()=>!!stage&&viewMode!=='plan2d',
  isPlanning:()=>state.phase==='planning',
  isLooking:()=>targeting.isFacing,
  isEvacArmed:()=>!!targeting.evacMode,
  targetArmed:()=>targeting.isArmed,
  world:pointerWorld,
  aimWorld:pointerAimWorld,
  pick:tacticalPickAt,
  selection:()=>({owner:selected,node:selectedNode,watch:selectedActiveWatch,
    door:doorFocusId}),
  restoreSelection:restorePointerSelection,
  activateEdit:activatePointerEdit,
  adoptOwner:adoptPointerOwner,
  cursor:point=>{cursor=point;},
  hover:(active,point)=>{previewHover=active;if(point)cursor=point;},
  clearDrag:()=>{trace=null;draggingNode=null;draggingWatchTarget=false;},
  dragNode:(point,watch)=>{draggingNode=point;draggingWatchTarget=watch;},
  traceRoute:(screen,point)=>{
    if(!trace){
      const carrying=targeting.evacMode;
      const body=carrying?(state.operators.find(a=>a.id===carrying.patientId)??
        state.civilians.find(c=>c.id===carrying.patientId)):null;
      trace=[{...(body?.p??uid(selected)!.p)}];
    }
    if(shouldAppendStrokePoint(worldToScreen(trace.at(-1)!,8),screen))
      trace.push({...point});
  },
  orbit:(dx,dy)=>{
    if(replaying&&replayCamera.mode!=='free'){
      chooseReplayCamera('free');replayCamera.follow=false;updateReplayHud();
    }
    stage?.orbit(dx,dy);
    for(const [mode,button] of [['iso',ui.viewIso],
      ['top',ui.viewTop],['plan2d',ui.view2d]] as const)
      button.setAttribute('aria-pressed',String(mode===stage?.view.mode));
  },
  pan:(dx,dy)=>{
    cancel2DCameraGlide();
    if(replaying&&replayCamera.mode!=='free'){
      chooseReplayCamera('free');replayCamera.follow=false;updateReplayHud();
    }
    if(stage&&viewMode!=='plan2d')stage.pan(dx,dy);
    else{panX+=dx;panY+=dy;layout();}
  },
  pinch:(previous,current,ratio)=>{
    cancel2DCameraGlide();
    if(stage&&viewMode!=='plan2d'){
      if(replaying&&replayCamera.mode!=='free'){
        chooseReplayCamera('free');replayCamera.follow=false;updateReplayHud();
      }
      if(previous)stage.panBetween(previous.x,previous.y,current.x,current.y);
      if(ratio!==1)stage.zoomAt(ratio,current.x,current.y);
    }else{
      if(previous){panX+=current.x-previous.x;panY+=current.y-previous.y;}
      if(ratio!==1)zoom=clamp(zoom*ratio,.65,4.8);
      layout();
    }
  },
  release:commitPointerRelease,
  complete:refreshTacticalUi,
  wheel:e=>{
    const z=stage&&viewMode!=='plan2d'?stage.view.zoom:zoom;
    fitZoom(z*Math.exp(-e.deltaY*.001),e.clientX,e.clientY);
  }
});
/** A route tap commits once; presentation feedback stays with the app. */
function insertAtRouteLine(screen:Pt,pointerKind:string):boolean{
 const result=insertTacticalRouteWaypoint({
   state,selected,screen,pointerKind,worldToScreen,displayRouteCache
 });
 if(result.status==='miss'){
   canvas.dataset.lastRouteTap='miss:'+(uid(selected)?.plan.length??0)+'/'+selected;
   return false;
 }
 canvas.dataset.lastRouteTap=result.status+':'+result.index;
 if(result.status==='blocked'){
   rejectAt(result.point,'CANNOT INSERT WAYPOINT HERE');
   return true;
 }
 lastAuthoringAt=performance.now();
 tacticalFeedback.emit('node',result.point);
 teach('route-inserted','Waypoint inserted. Drag to reposition, or add LOOK / WATCH.',4100);
 selectedNode=result.nodeId;doorFocusId=null;paletteController.invalidate();
 return true;
}
/** Map gestures have resolved; this is the gameplay-only commit boundary. */
function commitPointerRelease(e:PointerEvent,p:TacticalPointer,
 cancelled:boolean,pointerCount:number):void{
 if(!cancelled&&pointerCount===1&&p.pick?.kind!=='person'&&
    !['cameraMulti','cameraOrbit','cameraPan'].includes(p.mode)&&(!p.moved||p.dragCommitted))personFocusId=null;
 if(!cancelled&&pointerCount===1&&p.pick?.kind!=='object'&&!['cameraMulti','cameraOrbit','cameraPan'].includes(p.mode)&&(!p.moved||p.dragCommitted))objectFocusId=null;
 if(!cancelled&&pointerCount===1&&p.pick?.kind!=='electrical'&&!['cameraMulti','cameraOrbit','cameraPan'].includes(p.mode)&&(!p.moved||p.dragCommitted))powerFocusId=null;
 dispatchTacticalPointerRelease({
 get state(){return state;},get replaying(){return replaying;},
 replayBodycam,get replayTraceMode(){return replayDisplay.options.replayTraceMode;},
 get recorder(){return recorder;},replayPlayback,replayAnalysisUi,
 hudController,get selected(){return selected;},
 get selectedNode(){return selectedNode;},set selectedNode(v){selectedNode=v;},
 get selectedActiveWatch(){return selectedActiveWatch;},
 set selectedActiveWatch(v){selectedActiveWatch=v;},
 get doorFocusId(){return doorFocusId;},set doorFocusId(v){doorFocusId=v;},
 get doorMenuDismissedId(){return doorMenuDismissedId;},
 set doorMenuDismissedId(v){doorMenuDismissedId=v;},
 get flashMode(){return targeting.flashMode;},get pushMode(){return targeting.pushMode;},
 get firePlacement(){return targeting.firePlacement;},get evacMode(){return targeting.evacMode;},
 get trace(){return trace;},get viewMode(){return viewMode;},tacticalFeedback,pointerAimWorld,pointerWorld,
 worldToScreen,followReplayOperator,historicalShotVisible,selectUnit,selectPerson,selectElectrical,selectObject,
 useSelectedGround,showUiHelp,adoptPointerOwner,uid,rejectAt,teach,
 insertAtRouteLine,selectedPlanNode
},e,p,cancelled,pointerCount);
}
entryMapPicker=createBreachEntryMapPicker({
  getPlacements:id=>deploymentPlacements(state,id),
  getCurrentPlacements:()=>team(state).map(a=>({id:a.id,p:{...a.p},heading:a.heading,posture:a.posture})),
  validatePlacements:(id,placements)=>validDeploymentPlacements(state,id,placements),
  operatorName:id=>team(state).find(a=>a.id===id)?.name??id,
  getSite:()=>state.site??null,
  getChoices:()=>missionController.deploymentChoices(state,replaying),
  getSelected:()=>missionController.entryId,
  project:point=>worldToScreen(point,0),
  unproject:point=>stage&&viewMode!=='plan2d'?stage.screenToWorld(point.x,point.y):toWorld(point.x,point.y),
  pan:(from,to)=>{
    if(stage&&viewMode!=='plan2d')stage.panBetween(from.x,from.y,to.x,to.y);
    else{panX+=to.x-from.x;panY+=to.y-from.y;layout();}
    wakeTacticalRuntime();
  },
  zoom:(factor,anchor)=>{
    if(stage&&viewMode!=='plan2d')stage.zoomAt(factor,anchor.x,anchor.y);
    else{
      const world=toWorld(anchor.x,anchor.y);
      zoom=clamp(zoom*factor,.65,4.8);layout();
      const projected=worldToScreen(world,0);
      panX+=anchor.x-projected.x;panY+=anchor.y-projected.y;layout();
    }
    wakeTacticalRuntime();
  },
  fit:()=>{
    if(stage&&viewMode!=='plan2d')stage.fitEntryMap();
    else{zoom=1;panX=panY=0;layout();}
    wakeTacticalRuntime();
  },
  select:(id,placements)=>{
    if(!missionController.selectDeploymentById(state,replaying,id,placements))return false;
    recorder=missionController.recordInitial(state);
    fog2D.invalidate();
    return true;
  },
  onExit:closeEntryMapPicker
});
window.addEventListener('resize',()=>{
  layout();
  entryMapPicker?.reposition();
});
missionScreens.bindMenus();
bindVisualSoundSetting(document.querySelector<HTMLButtonElement>('#visualSoundToggle'));
audioController.bindSettings({
  liveMix:el<HTMLButtonElement>('liveMixToggle'),
  roomAudio:el<HTMLButtonElement>('roomAudioToggle'),
  uiSound:ui.uiSoundToggle
});
/** Authoring previews and blocker feedback stay with tactical presentation;
 * the scheduler invokes them once per rendered/active frame. */
function drawTacticalFrameFeedback(studioOccludesTactical:boolean):void{
 frameFeedbackController.draw(studioOccludesTactical);
}

// Performance capture is available in *every* tactical match, without a
// query parameter. The compact control lives with the tactical HUD (so home,
// menu and entry-map overlays hide it along with normal game commands).
let liveProfilerButton:HTMLButtonElement|null=null;
function syncLiveProfilerControl(open:boolean,recording:boolean):void{
 if(!liveProfilerButton)return;
 liveProfilerButton.textContent=recording?'PERF ●':'PERF';
 liveProfilerButton.title=recording?
  'Performance recording active. Tap to '+(open?'hide':'open')+' graph.':
  'Open performance graph; previous 60 seconds of basic frame history are available.';
 liveProfilerButton.setAttribute('aria-expanded',String(open));
 liveProfilerButton.setAttribute('aria-pressed',String(open));
 liveProfilerButton.setAttribute('aria-label',open?
  'Hide performance graph; recording continues':
  recording?'Open performance graph; recording is active':
  'Start detailed performance recording and open graph');
 liveProfilerButton.dataset.recording=String(recording);
}
// The runtime owns RAF cadence; the host supplies live state and presentation boundaries.
const runtimeLoop=createBreachRuntimeLoop({
 boot:bootConfig,
 getSession:()=>state,getRecorder:()=>recorder,getMode:()=>appFlow.mode,
 isReplaying:()=>replaying,
 isQuickPlayBusy:()=>quickPlayController.busy||quickPlayController.configuring,
 getSelected:()=>selected,getSelectedActor:()=>uid(selected),
 getDoorFocusId:()=>doorFocusId,getStage:()=>stage,getViewMode:()=>viewMode,
 isMissionTerminal,isStudioVisible:()=>studioBridge.visible,
 isBriefingVisible:()=>!ui.briefingPanel.hidden,
 hasPresentationMotion:()=>viewMode==='plan2d'?!!cameraFocus2D:!!stage?.hasCameraPresentationMotion(),
 getReplayPresentation:()=>replayPresentation,
 getReplayDisplay:()=>replayDisplay.options,
 setReplayPresentation:value=>{replayPresentation=value;},
 invalidateFog:()=>fog2D.invalidate(),advanceReplayCamera,
 updateHud,observeSessionLifecycle,updateReplayHud,updateContext,advanceContextPalette,
 renderFrame:render,drawTacticalFrameFeedback,onSceneFailure:fallbackToTacticalPlan,
 isPhotoModeActive:()=>photoMode?.active??false,
 photoNeedsFrame:()=>photoMode?.needsFrame??false,
 photoFrame:(scene,overlay)=>{void photoMode?.onFrame(scene,overlay);},
 captureHighlightFrame:(scene,overlay,time,perspective)=>{
   // Never save a screenshot of an explicitly omniscient replay view.
   if(!replayKnowledge.omniscient&&replayDisplay.options.replayReviewLighting==='recorded'&&!replayDisplay.options.replayActorOutlines)
     highlightCapture.frame(recorder,scene,overlay,time,perspective);
 },
 worldToScreen,
 canvas,playback:replayPlayback,camera:replayCamera,
 knowledge:replayKnowledge,bodycam:replayBodycam,video:replayQuickVideo,
 audio:audioController,
 recordColdRuntimeFrame:frame=>quickPlayController.recordRuntimeFrame(frame),
 onProfilerChange:syncLiveProfilerControl
});
wakeTacticalRuntime=runtimeLoop.wake;
photoMode=createBreachPhotoModeController({
 getState:()=>state,getStage:()=>stage,getViewMode:()=>viewMode,
 getSelected:()=>selected,
 isReplaying:()=>replaying,getPlayback:()=>replayPlayback,
 getCamera:()=>replayCamera,getBodycam:()=>replayBodycam,
 getKnowledge:()=>replayKnowledge,
 isLoading:()=>quickPlayController.busy||quickPlayController.configuring,
 isMenu:()=>appFlow.mode==='menu'||appFlow.mode==='home'||studioBridge.visible,
 videoActive:()=>replayQuickVideo.active,
 requestHud:refreshTacticalUi,requestFrame:()=>wakeTacticalRuntime(),invalidateFog:()=>fog2D.invalidate(),
 restoreReplayCamera:()=>advanceReplayCamera(0,true),showHelp:showUiHelp
});
// Keep the control small and touch-accessible without reducing the space
// available for operator cards or inserting a new HUD row.
liveProfilerButton=document.createElement('button');
liveProfilerButton.type='button';
liveProfilerButton.id='liveMatchPerf';
liveProfilerButton.style.cssText=
 'position:absolute;right:2px;top:-37px;z-index:15;'+
 'min-width:66px;min-height:33px;padding:6px 9px;'+
 'border:1px solid #6e918a;border-radius:6px;'+
 'background:rgba(18,38,39,.94);color:#c4e4d5;'+
 'font:700 11px Saira Condensed,monospace;letter-spacing:.07em;'+
 'touch-action:manipulation;pointer-events:auto;';
liveProfilerButton.addEventListener('pointerdown',event=>event.stopPropagation());
liveProfilerButton.addEventListener('click',event=>{
 event.stopPropagation();
 const open=runtimeLoop.toggleProfiler();
 syncLiveProfilerControl(open,runtimeLoop.isProfilerRecording());
});
ui.tacticalHud.append(liveProfilerButton);
// Only present during an actual render failure. The existing settings flow
// owns confirmed restart/new-site actions, so recovery never silently discards orders.
const recoveryControls=document.createElement('div');
recoveryControls.id='tacticalRenderRecovery';
recoveryControls.setAttribute('role','group');
recoveryControls.setAttribute('aria-label','Tactical rendering recovery');
for(const [label,action] of [
  ['RETRY 3D',retryTactical3D],
  ['MISSION OPTIONS',()=>{if(ui.siteSettings.hidden)ui.siteSettingsToggle.click();}]
] as const){
  const button=document.createElement('button');button.type='button';button.textContent=label;
  button.addEventListener('pointerdown',event=>event.stopPropagation());
  button.addEventListener('click',event=>{event.stopPropagation();action();});
  recoveryControls.append(button);
}
ui.tacticalHud.append(recoveryControls);
syncLiveProfilerControl(runtimeLoop.isProfilerVisible(),
 runtimeLoop.isProfilerRecording());
if(stage)bindTacticalContextEvents(stage);
layout();cameraMode(viewMode);refreshTacticalUi();
if(appFlow.mode==='menu')campaignFlow.showMenu();
runtimeLoop.start();
// Only the completed bootstrap, not static HTML placeholders, claims readiness.
document.documentElement.dataset.fieldworkAppReady='1';
window.dispatchEvent(new Event('fieldwork:boot-ready'));
