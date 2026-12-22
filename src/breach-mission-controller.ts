import type {LegacyMapSize} from './map-size.ts';
import type {CampaignMode} from './breach-app-mode.ts';
import {adoptPresentationWorldSession,setPresentationWorldSession}
 from './breach-world-context.ts';
/** One owner for tactical session lifetimes and deployment preparation.
 * Session creation and insertion validity remain in breach-game.ts. This
 * controller sequences snapshots, resources, and transitions; it does NOT
 * implement order validation, enemy logic, or campaign persistence.
 */
import {
  newSession,team,availableDeployments,selectDeployment,type Session
} from './breach-game.ts';
import {enableSmartDeployment} from './breach-smart-deployment.ts';
import type {DeploymentPlacement} from './breach-deployment.ts';
import type {Site,SiteScale} from './breach-site.ts';
import type {IntelMode} from './breach-intel.ts';
import type {LightingMode} from './equipment-site-lighting.ts';
import type {OperationDossierV1} from './briefing/briefing-types.ts';
import {MissionRecorder} from './breach-replay.ts';
import {installMissingPersonRecovery} from './breach-missing-recovery.ts';
import {applyReplayActorIdentity} from './breach-replay-manifest.ts';
import {validDeploymentMinute} from './environment-conditions.ts';
import {setSessionLightingMode,copySitePowerState} from './equipment-site-power.ts';
import {campaignEnvironment,prepareMissionEnvironment,freshQuickPower} from './equipment-operation-environment.ts';
import {issuePracticeNightKit,issuePracticeFlashlightKit} from './equipment-training-flashlight-kit.ts';
import {
  captureMissionStart,siteForMissionRestart,restoreMissionStartingTeam,
  type MissionStartSnapshot
} from './breach-mission-restart.ts';

export type MissionPreferences={
  legacyStudy:boolean;
  civilianPreview:boolean;
  electricalPreview?:boolean;
  requestedCondition:number|null;
  selectedIntelMode:IntelMode;
  requestedSiteScale:SiteScale;
  selectedLightingMode:LightingMode;
  mode:CampaignMode;
  deploymentSize?:number;
};
export type MissionCreation={
  variant:number;
  seed?:number;
  missionOverride?:Session['missionType'];
  prebuiltSite?:Site;
  legacyMapScale?:LegacyMapSize;
  risk?:1|2|3;
  forceContext?:import('./worldgen/encounter-types.ts').EncounterContext['forceContext'];
  operationsOpposition?:import('./worldgen/encounter-types.ts').EncounterContext['operationsOpposition'];
  oppositionScope?:string;
  ambientPersonality?:1;
  campaignPressure?:'heightened';
  propertyPlanV1?:import('./worldgen/property-plan.ts').PropertyPlanV1;
  operationsPacing?:import('./worldgen/encounter-types.ts').OperationsPacing;
  hostileLimit?:number;
  assignmentEnvironment?:import('./equipment-operation-environment.ts').OperationEnvironment;
  careerBand?:import('./dispatch-career-case-band.ts').CareerCaseBand;
  environmentPolicy?:2;
  pressure?:import('./dispatch-career-pressure.ts').CareerPressure;
  /** Optional D8 Dispatch contract-owned generation inputs. */
  incidentId?:string;
  archetype?:import('./breach-site.ts').BuildingArchetype;
  restartStart?:MissionStartSnapshot;
  /** The menu and fixed study intentionally start without generated sites. */
  withoutSite?:boolean;
  /** Initial boot keeps the already loaded Quick Play wardrobe untouched. */
  initial?:boolean;
  trainingSquadSize?:1|2|3|4;
  trainingLighting?:LightingMode;
  trainingLightKit?:import('./training/training-courses.ts').TrainingConfig['lightKit'];
};
export type MissionTransition={
  session:Session;
  recorder:MissionRecorder;
  deferScene:boolean;
};
type DeploymentControls={
  button:HTMLButtonElement;label:HTMLElement;
  getSession:()=>Session;isReplaying:()=>boolean;
  onBrowse:()=>void;
  reducedMotion:()=>boolean;
};

export class BreachMissionController{
  private currentStart:MissionStartSnapshot|null=null;
  private selectedInsertion='FRONT';
  private deploymentSession:Session|null=null;
  private deploymentOptions:ReturnType<typeof availableDeployments>=[];
  private controls:DeploymentControls|null=null;

  private readonly hooks:{
    preferences:()=>MissionPreferences;
    randomSeed:()=>number;
    refreshQuickRoster:()=>void;
    applyRoster:(session:Session)=>void;
    applyCampaign:(session:Session)=>void;
    buildDossier:(session:Session,risk?:1|2|3)=>OperationDossierV1|undefined;
  };
  constructor(hooks:BreachMissionController['hooks']){
    this.hooks=hooks;
  }

  get entryId(){return this.selectedInsertion;}
  get start():MissionStartSnapshot{
    if(!this.currentStart)throw Error('Mission start is not initialized');
    return this.currentStart;
  }
  /** Only the creation path is allowed to choose seed, intel, lighting,
   * opening equipment, and narrative; the simulation builds the world. */
  create(request:MissionCreation):Session{
    const prefs=this.hooks.preferences();
    const siteSeed=request.withoutSite||prefs.legacyStudy?undefined:
      request.seed??this.hooks.randomSeed();
    const session=newSession(request.variant,siteSeed,
      request.restartStart?.intelMode??prefs.selectedIntelMode,
      request.restartStart?.scale??request.legacyMapScale??prefs.requestedSiteScale,
      request.missionOverride,request.prebuiltSite,
      {risk:request.risk,enableCivilians:prefs.civilianPreview,livingNpc:true,
       latePhaseVariety:!request.restartStart&&(prefs.mode==='quick'||request.forceContext==='military')?1:undefined,
       objectiveCharacterVariety:!request.restartStart&&(prefs.mode==='quick'||request.forceContext==='military')?1:undefined,
       enableIncidentIntent:true,incidentId:request.incidentId,
       archetype:request.archetype,electricalInfrastructure:!request.restartStart,forceContext:request.forceContext,operationsOpposition:request.operationsOpposition,oppositionScope:request.oppositionScope,ambientPersonality:request.ambientPersonality,strictIncident:!!request.incidentId,
       propertyPlanV1:request.propertyPlanV1,operationsPacing:request.operationsPacing,campaignPressure:request.campaignPressure,hostileLimit:request.hostileLimit,careerBand:request.careerBand,pressure:request.pressure},request.restartStart?.squad.length??(prefs.mode==='mission'?prefs.deploymentSize:undefined));
    setSessionLightingMode(session,request.trainingLighting??
      request.restartStart?.lightingMode??prefs.selectedLightingMode);
    if(validDeploymentMinute(request.restartStart?.deploymentMinute))
      session.deploymentMinute=request.restartStart.deploymentMinute;
    if(request.restartStart?.sitePower)
      session.sitePower=copySitePowerState(request.restartStart.sitePower);
    // A fresh campaign contract owns its conditions, never a global Quick
    // Play preference. Historical restart, authored training and study stay exact.
    if(!request.restartStart&&!request.trainingLighting&&session.site&&!session.site.training){
      if(prefs.mode==='mission')prepareMissionEnvironment(session,request.assignmentEnvironment??campaignEnvironment(
        request.pressure?(request.seed??session.site.seed):session.site.seed,request.forceContext,request.careerBand,request.environmentPolicy,request.pressure));
      else if(prefs.mode==='quick'&&!prefs.legacyStudy){
        session.sitePower=freshQuickPower(session.site,session.lightingMode);
        session.illuminationRevision=(session.illuminationRevision??0)+1;
      }
    }
    this.applyRequestedCondition(session,prefs.requestedCondition);
    if(!request.initial&&prefs.mode==='quick')this.hooks.refreshQuickRoster();
    this.hooks.applyRoster(session);
    this.hooks.applyCampaign(session);
    // Actual participating squad size precedes snapshots and replay.
    if(session.site?.training&&request.trainingSquadSize){
      let retained=0;
      session.operators=session.operators.filter(a=>a.side!=='blue'||
       ++retained<=request.trainingSquadSize!);
    }
    // Non-scored practice kit is issued only to physically compatible guns.
    // Historical scored trials, Campaign loadouts and saved rosters are inert.
    if(!request.restartStart&&request.trainingLightKit){
      if(request.trainingLightKit==='flashlight'&&!session.site?.trainingTrial)issuePracticeFlashlightKit(session);
      else issuePracticeNightKit(session,request.trainingLightKit);
    }
    session.operationDossier=request.restartStart?.dossier?
      structuredClone(request.restartStart.dossier):
      this.hooks.buildDossier(session,request.risk);
    const recovery=request.restartStart?.missingRecovery;
    if(recovery&&!installMissingPersonRecovery(session,recovery.operatorId,recovery.appearanceSeed))
      throw Error('Unable to restore named recovery objective');
    this.selectedInsertion='FRONT';
    if(session.site&&!session.site.training){
      enableSmartDeployment(session);
      if(!request.restartStart)selectDeployment(session,'FRONT',undefined,{silent:true});
    }
    this.currentStart=captureMissionStart(session,prefs.requestedSiteScale);
    this.deploymentSession=null;
    this.deploymentOptions=[];
    // The actual mission is adopted only after creation and roster edits.
    adoptPresentationWorldSession(session);
    return session;
  }
  private applyRequestedCondition(session:Session,condition:number|null):void{
    if(condition===null||!session.site)return;
    // Only metadata changes. The session's physical wall/cover snapshots
    // remain valid; presentation adoption occurs at an explicit handoff.
    session.site={...session.site,conditionLevel:condition};
  }
  /** Resource release always precedes construction; presenter setup only
   * occurs after the fresh session and recording are fully assigned. */
  transition(previous:Session,request:MissionCreation&{deferScene?:boolean},
    hooks:{
      beforeReplace:(previous:Session)=>void;
      mount:(transition:MissionTransition)=>void;
    }):MissionTransition{
    hooks.beforeReplace(previous);
    const session=this.create(request);
    const recorder=this.recordInitial(session);
    const result={session,recorder,deferScene:!!request.deferScene};
    hooks.mount(result);
    return result;
  }
  recordInitial(session:Session):MissionRecorder{
    const recorder=new MissionRecorder();
    recorder.capture(session,true);
    return recorder;
  }
  /** Snapshot at the initial GO, including final loadout and insertion. */
  captureBeforeExecution(session:Session,recorder:MissionRecorder):void{
    if(session.phase!=='planning')return;
    if(!session.started)this.currentStart=captureMissionStart(
      session,this.hooks.preferences().requestedSiteScale,this.selectedInsertion);
    recorder.capture(session,true);
  }
  /** A pre-GO restart uses the current gear/entry, not transient orders. */
  restartSnapshot(session:Session):MissionStartSnapshot{
    return session.started?this.start:
      captureMissionStart(session,this.hooks.preferences().requestedSiteScale,
        this.selectedInsertion);
  }
  restartRequest(start:MissionStartSnapshot):MissionCreation{
    return {
      variant:start.variant,seed:start.seed,
      missionOverride:start.missionType,
      prebuiltSite:siteForMissionRestart(start),
      restartStart:start
    };
  }
  /** Restore kit/identity before insertion. The authoritative deployment
   * validator alone decides whether a recorded entry remains reachable. */
  restoreStartingSetup(session:Session,start:MissionStartSnapshot,
    onInvalidEntry?:(entryId:string)=>void):void{
    this.selectedInsertion='FRONT';
    const placements=start.squad.map(a=>({id:a.id,p:{...a.p},heading:a.heading,posture:a.posture}));
    if(session.site){
      if(selectDeployment(session,start.entryId,placements,{recorded:true}))this.selectedInsertion=start.entryId;
      else if(selectDeployment(session,start.entryId))this.selectedInsertion=start.entryId;
      else onInvalidEntry?.(start.entryId);
    }
    const validPositions=team(session).map(a=>({id:a.id,p:{...a.p},heading:a.heading,posture:a.posture}));
    restoreMissionStartingTeam(session,start);
    if(session.site)for(const a of team(session)){
      const p=validPositions.find(p=>p.id===a.id);if(!p)continue;
      a.p={...p.p};a.priorP={...p.p};a.heading=p.heading;a.weaponYaw=p.heading;a.posture=p.posture;
    }
    this.currentStart=structuredClone(start);
    this.deploymentSession=session;
    this.deploymentOptions=availableDeployments(session)
      .filter(choice=>choice.id!=='FRONT');
  }
  /** The replay gets a distinct read-only presentation session. Never
   * mutate this controller's live start snapshot or selected entry. */
  createReplaySession(recorder:MissionRecorder,live:Session):Session{
   // Construction is now session-local. Only replay entry may adopt
   // historical geometry for the displayed presentation.
    const manifest=recorder.manifest;
    const site=manifest?.site;
    const session=newSession(manifest?.variant??live.variant,
      site?.seed??live.site?.seed,
      manifest?.intelMode??live.intel.mode,
      // Recordings without a site size predate canonical sizes.
      site?.scale??live.site?.scale??'standard',
      manifest?.missionType,
      site?structuredClone(site):undefined,{},site&&manifest?manifest.actors.filter(a=>a.side==='blue').length:undefined);
    setSessionLightingMode(session,manifest?.lightingMode??live.lightingMode);
    if(validDeploymentMinute(manifest?.deploymentMinute))session.deploymentMinute=manifest.deploymentMinute;
    if(manifest?.sitePower)session.sitePower=copySitePowerState(manifest.sitePower);
    session.operationDossier=manifest?.dossier?
      structuredClone(manifest.dossier):undefined;
    this.applyRequestedCondition(session,
      this.hooks.preferences().requestedCondition);
    this.hooks.applyRoster(session);
    applyReplayActorIdentity(session,manifest);
    return session;
  }
  /** Refresh the UI from session state, not inferred scene geometry. */
  refreshDeployment(session:Session,replaying:boolean):void{
    // Replay uses a temporary presentation Session. It must not consume
    // or reset the insertion selected for the paused live mission.
    if(replaying){
      if(this.controls){
        this.controls.button.hidden=true;this.controls.button.disabled=true;
      }
      return;
    }
    if(this.deploymentSession!==session){
      this.deploymentSession=session;
      this.selectedInsertion='FRONT';
      this.deploymentOptions=availableDeployments(session)
        .filter(choice=>choice.id!=='FRONT');
    }
    const controls=this.controls;
    if(!controls)return;
    const editable=session.phase==='planning'&&!session.started&&
      !replaying&&team(session).every(actor=>actor.plan.length===0);
    controls.button.hidden=!session.site||session.started;
    controls.button.disabled=!editable;
    controls.button.textContent='EDIT INSERTION · MAP';
    controls.label.textContent=this.selectedInsertion==='FRONT'?
      'FRONT ENTRANCE':this.selectedInsertion.toUpperCase().replaceAll('-', ' ');
    controls.button.title=editable?
      'View the map and choose a verified exterior entry point':
      'Select the insertion before plotting routes or starting GO';
  }
  /** Map markers come from the SAME authoritative verified deployment set
   * as the actual insertion mutation; no guessed or hidden entrances.
   */
  deploymentChoices(session:Session,replaying:boolean){
    this.refreshDeployment(session,replaying);
    return replaying?[]:[...this.deploymentOptions];
  }
  /** Select exactly one player-picked entry; never silently rotate the list. */
  selectDeploymentById(session:Session,replaying:boolean,id:string,placements?:readonly DeploymentPlacement[]):boolean{
    this.refreshDeployment(session,replaying);
    if(session.phase!=='planning'||session.started||replaying||
      team(session).some(actor=>actor.plan.length>0)||
      (id!=='FRONT'&&!this.deploymentOptions.some(choice=>choice.id===id)))
      return false;
    if(id===this.selectedInsertion&&!placements)return true;
    if(!selectDeployment(session,id,placements))return false;
    this.selectedInsertion=id;
    if(session.operationDossier)session.operationDossier.identity.entryId=id;
    this.currentStart=captureMissionStart(
      session,this.hooks.preferences().requestedSiteScale,id);
    this.refreshDeployment(session,replaying);
    return true;
  }
  /** Retained for existing scripted/testing callers. UI uses the picker. */
  selectNextDeployment(session:Session,replaying:boolean):boolean{
    this.refreshDeployment(session,replaying);
    const ids=['FRONT',...this.deploymentOptions.map(choice=>choice.id)];
    const next=ids[(ids.indexOf(this.selectedInsertion)+1)%ids.length];
    return this.selectDeploymentById(session,replaying,next);
  }
  bindDeployment(controls:DeploymentControls):void{
    this.controls=controls;
    controls.button.addEventListener('click',()=>{
      const session=controls.getSession(),replaying=controls.isReplaying();
      this.refreshDeployment(session,replaying);
      if(controls.button.disabled)return;
      controls.onBrowse();
    });
  }
  /** Leaving a replay restores the original site's authoritative core
   * geometry, not merely the 3D mesh. This matters when an archived replay
   * came from a completely different mission.
   */
  resumeLiveSession(live:Session):Session{
    adoptPresentationWorldSession(live);
    return live;
  }
  /** Explicitly forget view cache when exiting a live tactical session. */
  releasePresentation():void{
    this.deploymentSession=null;
    this.deploymentOptions=[];
    setPresentationWorldSession(null);
  }
}
