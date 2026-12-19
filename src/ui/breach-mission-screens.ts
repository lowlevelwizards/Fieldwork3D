/** Stage 11: briefing, settings and mission sheet coordinator.
 * UI ownership only: no tactical orders, campaign persistence or mission rules.
 */
import type {CampaignMode} from '../breach-app-mode.ts';
import {dispatchNarrative,narrativeTruthIssues} from '../briefing/dispatch-narrative.ts';
import {operationsMissionBrief} from '../briefing/operations-mission-brief.ts';
import {compileMissionFacts} from '../briefing/mission-facts.ts';
import {isOperationsCareer} from '../operations-campaign-profile.ts';
import {createOperationDossier} from '../briefing/briefing-composer.ts';
import {attachCampaignDossierContext} from '../briefing/campaign-context.ts';
import type {createBreachAudioController} from '../breach-audio-controller.ts';
import {confirmFieldworkAction} from './fieldwork-controls.ts';
import {disposeAfterActionPresentation} from './breach-after-action-controller.ts';
import {team,operationBriefing,type Session} from '../breach-game.ts';
import {sceneHandoverBlocker,confirmableSquadDeparture} from '../breach-operation-outcomes.ts';
import {contractThreatIntel,type CampaignState} from '../campaign-state.ts';
import {graphCaseCause,graphSituation} from '../dispatch-campaign-graph.ts';
import type {DispatchIncidentContext} from '../dispatch-incident-context.ts';
import {createBriefingCardModel,type BriefingReport,type BriefingTab}
 from '../briefing/briefing-view-model.ts';
import {playtestContextText} from './fieldwork-playtest-context.ts';
import {createTacticalSheetNavigation} from './tactical-sheet-navigation.ts';
import {INTEL_MODES,type IntelMode} from '../breach-intel.ts';
import {objectiveIntelDescription} from '../breach-objective-intel.ts';
import type {BreachBootConfig} from '../breach-boot-config.ts';
import {readStoredText,writeStoredText,saveIntelPreference}
 from '../breach-persistence.ts';
import type {SiteScale} from '../breach-site.ts';
import type {LightingMode} from '../equipment-site-lighting.ts';
import {setSessionLightingMode} from '../equipment-site-power.ts';
import {initialEnvironmentLabel} from '../equipment-operation-environment.ts';
import type {ViewMode} from '../breach-3d.ts';
import {initialMiniatureFocusMode,MINIATURE_FOCUS_STORAGE_KEY,
 type MiniatureFocusMode} from '../rendering/miniature-focus-config.ts';
export type MissionScreensElements={
 briefingBody:HTMLElement;
 briefingCampaignContext:HTMLElement;
 briefingCaseContext:HTMLElement;
 briefingCaseReports:HTMLElement;
 briefingCondition:HTMLElement;
 briefingExtraction:HTMLElement;
 briefingIntel:HTMLElement;
 briefingIntelToggle:HTMLButtonElement;
 briefingIntelView:HTMLElement;
 briefingLayout:HTMLElement;
 briefingLocation:HTMLElement;
 briefingOverview:HTMLElement;
 briefingPanel:HTMLElement;
 briefingPrimary:HTMLElement;
 briefingRoster:HTMLElement;
 briefingSite:HTMLElement;
 briefingSiteReports:HTMLElement;
 briefingSituation:HTMLElement;
 briefingSituationBlock:HTMLElement;
 briefingSteps:HTMLElement;
 briefingThreat:HTMLElement;
 briefingTitle:HTMLElement;
 briefingToggle:HTMLButtonElement;
 briefingType:HTMLElement;
 siteSettings:HTMLElement;
 siteSettingsToggle:HTMLButtonElement;
 siteLighting:HTMLButtonElement;
 siteSize:HTMLButtonElement;
 intelMode:HTMLButtonElement;
 restart:HTMLButtonElement;
 play:HTMLButtonElement;
 retry:HTMLButtonElement;
 next:HTMLButtonElement;
 debrief:HTMLElement;
 variant:HTMLButtonElement;
 uiHelp:HTMLButtonElement;
 briefingClose:HTMLButtonElement;
 briefingQuickPlaySetup:HTMLButtonElement;
 cameraFit:HTMLButtonElement;
 cameraFitQuick:HTMLButtonElement;
 view2d:HTMLButtonElement;
 viewTop:HTMLButtonElement;
 viewIso:HTMLButtonElement;
};
export type MissionActionsHooks={
 returnToQuickPlayGenerator:()=>void;returnAfterCampaignMission:()=>boolean;
 resetMission:(variant?:number)=>void;restartMission:()=>void;
 setMode:(mode:CampaignMode)=>void;campaignEntry:(hasCampaign:boolean)=>void;
 audio:ReturnType<typeof createBreachAudioController>;
 resetTargeting:()=>void;captureBeforeExecution:()=>void;toggleExecution:()=>void;
};
export type MissionScreensHooks={
 ui:MissionScreensElements;
 boot:BreachBootConfig;
 operationsBoard:HTMLElement;operationsToggle:HTMLButtonElement;
 getSession:()=>Session;getCampaign:()=>CampaignState|null;
 getIncident?:()=>DispatchIncidentContext|null;
 getMode:()=> CampaignMode;getPlaytestMode:()=>string;getViewMode:()=>ViewMode;
 isReplaying:()=>boolean;briefingPreviewEnabled:boolean;
 getEntryId:()=>string;hideWeaponChooser:()=>void;
 hideContextPalette:()=>void;
 getLighting:()=>LightingMode;setLighting:(value:LightingMode)=>void;
 getScale:()=>SiteScale;setScale:(value:SiteScale)=>void;
 getIntel:()=>IntelMode;setIntel:(value:IntelMode)=>void;
 lightingModes:readonly LightingMode[];
 showHelp:(message:string,duration?:number)=>void;refreshHud:()=>void;
 renderFavorites:()=>void;
 changeCamera:(mode:ViewMode)=>void;fitCamera:()=>void;
 getFocusMode:()=>MiniatureFocusMode|undefined;
 setFocusMode:(mode:MiniatureFocusMode)=>void;
 renderOperationsBoard:()=>void;updateContext:()=>void;
 onPresentationChange?:(visible:{briefing:boolean;settings:boolean})=>void;
};
export function createBreachMissionScreens(config:MissionScreensHooks){
 const ui=config.ui;
 const notifyPresentation=()=>config.onPresentationChange?.({
  briefing:!ui.briefingPanel.hidden,settings:!ui.siteSettings.hidden
 });
const siteChoicePopup=document.createElement('div');
siteChoicePopup.className='fw-site-choice';
let siteChoiceOwner:HTMLButtonElement|null=null;
function closeSiteChoice(){
 siteChoicePopup.remove();
 siteChoiceOwner?.setAttribute('aria-expanded','false');
 siteChoiceOwner=null;
}
function openSiteChoices(button:HTMLButtonElement,label:string,
 choices:readonly {value:string;label:string;description:string}[],
 selectedValue:string,choose:(value:string)=>void,scopeLabel='NEXT SITE'){
 if(siteChoiceOwner===button){closeSiteChoice();return;}
 closeSiteChoice();
 siteChoiceOwner=button;
 button.setAttribute('aria-expanded','true');
 siteChoicePopup.replaceChildren();
 const heading=document.createElement('strong');
 heading.textContent=label+' · '+scopeLabel;
 siteChoicePopup.append(heading);
 for(const choice of choices){
  const option=document.createElement('button');
  option.type='button';option.className='fw-site-choice-option';
  option.setAttribute('aria-pressed',String(choice.value===selectedValue));
  const name=document.createElement('strong');name.textContent=choice.label;
  const detail=document.createElement('small');detail.textContent=choice.description;
  option.append(name,detail);
  option.addEventListener('click',()=>{choose(choice.value);closeSiteChoice();});
  siteChoicePopup.append(option);
 }
 button.insertAdjacentElement('afterend',siteChoicePopup);
}

const tacticalSheetNavigation=createTacticalSheetNavigation({
 settings:ui.siteSettings,squad:config.operationsBoard,briefing:ui.briefingPanel
},()=>{collapseTacticalSheets(null);config.updateContext();});
/** Only one major tactical sheet owns the viewport and touch focus at a time. */
function collapseTacticalSheets(except:'squad'|'weapon'|'settings'|'briefing'|null){
 if(except!=='squad')config.operationsBoard.hidden=true;
 if(except!=='weapon')config.hideWeaponChooser();
 if(except!=='settings'){
  ui.siteSettings.hidden=true;
  ui.siteSettingsToggle.setAttribute('aria-expanded','false');
  closeSiteChoice();
 }
 if(except!=='briefing'){
  ui.briefingPanel.hidden=true;
  ui.briefingToggle.setAttribute('aria-expanded','false');
 }
 tacticalSheetNavigation.sync();
 notifyPresentation();
}
config.operationsToggle.addEventListener('click',()=>{
 if(config.getSession().phase!=='planning'||config.isReplaying())return;
 const opening=config.operationsBoard.hidden;
 collapseTacticalSheets(opening?'squad':null);
 config.operationsBoard.hidden=!opening;
 if(opening){
  config.hideContextPalette();
  config.renderOperationsBoard();
 }
 tacticalSheetNavigation.sync();
 if(opening)tacticalSheetNavigation.focusFirst();
 config.updateContext();
});

/** V3: render only when mission identity or roster changes; never on each frame. */
let briefingRenderedSession:Session|null=null;
let briefingRenderedDossier:Session['operationDossier'];
let briefingRenderedRoster='';
let briefingRenderedEntry='';
let briefingRenderedIncident:DispatchIncidentContext|null=null;
const dispatchSettingsReference=document.createElement('p');
dispatchSettingsReference.className='campaign-note';
dispatchSettingsReference.hidden=true;
config.ui.siteSettings.prepend(dispatchSettingsReference);
function renderBriefingReports(root:HTMLElement,reports:readonly BriefingReport[]):void{
 const fragment=document.createDocumentFragment();
 if(!reports.length){
  const message=document.createElement('p');message.className='fw-brief-v3-report-empty';
  message.textContent='No additional verified reports available.';
  fragment.append(message);
 }
 for(const report of reports){
  const article=document.createElement('article');article.className='fw-brief-v3-report';
  const meta=document.createElement('div');meta.className='fw-brief-v3-report-meta';
  meta.textContent=report.source.toUpperCase()+' · '+report.confidence.toUpperCase()+(report.freshness==='historical'?' · HISTORICAL':'');
  const body=document.createElement('p');body.textContent=report.text;
  article.append(meta,body);fragment.append(article);
 }
 root.replaceChildren(fragment);
}
function syncBriefingCard():void{
 const state=config.getSession();
 const dossier=config.briefingPreviewEnabled?state.operationDossier:undefined;
 const names=team(state).map(actor=>actor.name).join(' · ');
 const incident=config.getMode()==='mission'&&!config.isReplaying()?
  config.getIncident?.()??null:null;
 if(state===briefingRenderedSession&&dossier===briefingRenderedDossier&&
    names===briefingRenderedRoster&&config.getEntryId()===briefingRenderedEntry&&
    incident===briefingRenderedIncident)return;
 briefingRenderedSession=state;
 briefingRenderedDossier=dossier;
 briefingRenderedRoster=names;
 briefingRenderedEntry=config.getEntryId();
 briefingRenderedIncident=incident;
 const orders=state.squadExtractionRequired?operationsMissionBrief(state.missionType,
  state.objectiveIntel?.level??'unknown',!!state.missingRecoveryTargetId):undefined;
 const brief={...operationBriefing(state),...(orders?{
  objective:orders.objective,condition:orders.condition,
 }:{})};
 const model=createBriefingCardModel(state.missionType,brief,dossier);
 ui.briefingTitle.textContent=incident?.title??model.title;
 ui.briefingType.textContent=model.missionLabel.toUpperCase();
 const environment=dossier?.claims.find(c=>c.id==='environment')?.text;
 ui.briefingLocation.textContent=(incident?incident.region+' · ':'')+model.siteLabel+(environment?' · '+environment.split('.')[0]:'');
 ui.briefingPrimary.textContent=orders?.objective??model.primary;
 ui.briefingSituationBlock.hidden=false;
 const situationLabel=ui.briefingSituationBlock.querySelector('h3');
 if(situationLabel)situationLabel.textContent=orders?'COMPLICATION':'SITUATION';
 ui.briefingSituation.textContent=orders?.complication??model.situation;
 ui.briefingThreat.textContent=model.threat.value;
 const layoutLabel=ui.briefingLayout.previousElementSibling?.querySelector('[data-briefing-layout-label]');
 if(layoutLabel)layoutLabel.textContent=orders?'UNKNOWN':'SITE KNOWLEDGE';
 ui.briefingLayout.textContent=orders?.unknown??model.layout;
 const steps=document.createDocumentFragment();
 (orders?.steps??model.steps).forEach((step,index)=>{
  const cell=document.createElement('div');cell.className='fw-brief-v3-step';
  const head=document.createElement('strong');
  head.textContent=String(index+1).padStart(2,'0')+' / '+step.action;
  const subtitle=document.createElement('small');subtitle.textContent=step.detail;
  cell.append(head,subtitle);steps.append(cell);
 });
 ui.briefingSteps.replaceChildren(steps);
 // Full authority remains available under ORDERS, never re-authored by prose.
 ui.briefingBody.textContent=brief.objective;
 ui.briefingCondition.textContent=brief.condition;
 ui.briefingExtraction.textContent=brief.extraction;
 ui.briefingSite.textContent=model.siteLabel+' · '+model.layout+'\n'+
  objectiveIntelDescription(state)+(environment?'\n'+environment:'');
 ui.briefingCaseContext.textContent=model.situation+
   (model.caseContext?'\n\n'+model.caseContext:'');
 const campaign=config.getCampaign();
 const job=config.getMode()==='mission'&&campaign?.activeContractId?
   campaign.contracts.find(c=>c.id===campaign.activeContractId):undefined;
 ui.briefingCampaignContext.textContent=incident?[
   incident.region.toUpperCase()+' · RISK '+incident.risk+' · DAY '+incident.day,
   incident.followUp?
    'FOLLOW-UP · '+incident.followUp.title+' · '+incident.followUp.outcome.toUpperCase():''
 ].filter(Boolean).join('\n'):[
   model.campaignLabel??(job?
     job.region.toUpperCase()+' · RISK '+job.risk+' · '+job.title:''),
   model.followUp??''
 ].filter(Boolean).join('\n');
 if(incident&&job){
  const cause=graphCaseCause(job,campaign);
  if(cause)ui.briefingCampaignContext.textContent+='\n'+cause;
  if(campaign)for(const note of graphSituation(campaign,job)?.notes??[])
   ui.briefingCampaignContext.textContent+='\n'+note;
 }
 if(incident&&job&&campaign?.history.length===0){
  ui.briefingCampaignContext.textContent+='\nFIRST ASSIGNMENT · Review the objective and available intelligence. Equipment preparation is optional. Close this briefing to plan on the map; GO starts execution.';
 }
 ui.briefingRoster.textContent=brief.squad+' OPERATORS · '+names;
 renderBriefingReports(ui.briefingIntel,model.reports.threat);
 renderBriefingReports(ui.briefingSiteReports,model.reports.site);
 renderBriefingReports(ui.briefingCaseReports,model.reports.case);
}
function setBriefingIntelTab(tab:BriefingTab):void{
 for(const control of ui.briefingPanel.querySelectorAll<HTMLButtonElement>(
   '[data-briefing-tab]'))
  control.setAttribute('aria-pressed',String(control.dataset.briefingTab===tab));
 for(const section of ui.briefingPanel.querySelectorAll<HTMLElement>(
   '[data-briefing-section]'))
  section.hidden=section.dataset.briefingSection!==tab;
}
function setBriefingView(mode:'brief'|'intel'):void{
 const intel=mode==='intel';
 ui.briefingOverview.hidden=intel;
 ui.briefingIntelView.hidden=!intel;
 ui.briefingIntelToggle.textContent=intel?'BACK TO BRIEF':'VIEW INTEL';
 ui.briefingIntelToggle.setAttribute('aria-expanded',String(intel));
 if(intel)setBriefingIntelTab('threat');
}
 function requireCloseButton():HTMLButtonElement{
  const node=document.getElementById('closeSiteSettings');
  if(!(node instanceof HTMLButtonElement))
    throw Error('Missing mission Settings close button');
  return node;
 }
function closeMissionSettings(returnFocus=true){
  if(ui.siteSettings.hidden)return;
  collapseTacticalSheets(null);
  if(returnFocus)ui.siteSettingsToggle.focus();
  config.updateContext();
}
function showMissionBriefing(){
  if(config.getSession().phase!=='planning'||config.isReplaying()||!config.getSession().site)return;
  // Always open on the five-second overview; details are optional.
  setBriefingView('brief');
  config.refreshHud();
  collapseTacticalSheets('briefing');
  ui.briefingPanel.hidden=false;
  ui.briefingQuickPlaySetup.hidden=config.getMode()!=='quick';
  ui.briefingToggle.setAttribute('aria-expanded','true');
  tacticalSheetNavigation.sync();tacticalSheetNavigation.focusFirst();
  notifyPresentation();
  config.updateContext();
}
 function bindMenus():void{
// The Settings trigger lives in the collapsible Tools drawer. Settings
// therefore owns an always-visible close action, and camera changes return
// immediately to the map without leaving a hidden trigger focused.
const closeSiteSettingsButton=requireCloseButton();

closeSiteSettingsButton.addEventListener('click',()=>{
 closeMissionSettings();tacticalSheetNavigation.sync();
});
const copyContext=ui.siteSettings.querySelector<HTMLButtonElement>('#copyPlaytestContext');
const contextStatus=ui.siteSettings.querySelector<HTMLElement>('#playtestContextStatus');
const contextText=ui.siteSettings.querySelector<HTMLTextAreaElement>('#playtestContextText');
function clearPlaytestContext(){
 if(contextText){contextText.hidden=true;contextText.value='';}
 if(contextStatus)contextStatus.textContent='Copy the build, mission seed and timestamp to paste with a bug report.';
}
copyContext?.addEventListener('click',async()=>{
 if(!contextStatus||!contextText)return;
 const value=playtestContextText({
  session:config.getSession(),replay:config.isReplaying(),
  build:document.querySelector<HTMLMetaElement>('meta[name="fieldwork-build"]')?.content,
  mode:config.getPlaytestMode(),view:config.getViewMode(),entry:config.getEntryId(),
 });
 try{
  await navigator.clipboard.writeText(value);
  if(ui.siteSettings.hidden)return;
  contextText.hidden=true;contextText.value='';
  contextStatus.textContent='Copied. Paste it with what you expected and what actually happened.';
 }catch{
  if(ui.siteSettings.hidden)return;
  contextText.value=value;contextText.hidden=false;
  contextStatus.textContent='Clipboard unavailable. Copy the text below manually.';
  contextText.focus();contextText.select();
 }
});
const missionSettingsTabs=Array.from(ui.siteSettings.querySelectorAll<HTMLButtonElement>(
 '[data-site-tab]'));
const missionSettingsPanels=Array.from(ui.siteSettings.querySelectorAll<HTMLElement>(
 '[data-site-panel]'));
function selectMissionSettingsTab(tab:string){
 for(const button of missionSettingsTabs)
  button.setAttribute('aria-pressed',String(button.dataset.siteTab===tab));
 for(const panel of missionSettingsPanels)
  panel.hidden=panel.dataset.sitePanel!==tab;
 const title=ui.siteSettings.querySelector<HTMLElement>('.site-settings-heading strong');
 if(title)title.textContent=tab==='environment'?'ENVIRONMENT':
  tab==='preferences'?'PREFERENCES':'MISSION';
}
config.renderFavorites();
for(const button of missionSettingsTabs)button.addEventListener('click',()=>{
 selectMissionSettingsTab(button.dataset.siteTab??'mission');
});
function chooseCameraView(mode:ViewMode){
  config.changeCamera(mode);
  closeMissionSettings();
}
ui.viewIso.addEventListener('click',()=>chooseCameraView('iso'));
ui.viewTop.addEventListener('click',()=>chooseCameraView('top'));
ui.view2d.addEventListener('click',()=>chooseCameraView('plan2d'));
ui.cameraFit.addEventListener('click',()=>{
  config.fitCamera();
  closeMissionSettings();
  config.updateContext();
});
ui.cameraFitQuick.addEventListener('click',()=>{
  // A header shortcut is presentation-only, never an order or modal escape.
  if(config.isReplaying()||!ui.siteSettings.hidden||
     !ui.briefingPanel.hidden||!config.operationsBoard.hidden)return;
  config.fitCamera();
  config.updateContext();
});

ui.briefingToggle.addEventListener('click',showMissionBriefing);
ui.briefingIntelToggle.addEventListener('click',()=>{
 const opening=ui.briefingIntelView.hidden;
 setBriefingView(opening?'intel':'brief');
});
for(const button of ui.briefingPanel.querySelectorAll<HTMLButtonElement>(
 '[data-briefing-tab]')){
 button.addEventListener('click',()=>setBriefingIntelTab(
  button.dataset.briefingTab as BriefingTab));
}
ui.briefingClose.addEventListener('click',()=>{
  ui.briefingPanel.hidden=true;
  ui.briefingToggle.setAttribute('aria-expanded','false');
  tacticalSheetNavigation.sync();
  notifyPresentation();
  config.updateContext();
});
// Shelved graphics experiment: the controls remain in source for future
// development but are hidden. Only explicit ?focusFx developer URLs opt in.
const miniatureFocusButtons=Array.from(
 ui.siteSettings.querySelectorAll<HTMLButtonElement>('[data-miniature-focus]'));
const storedMiniatureFocus=()=>readStoredText(MINIATURE_FOCUS_STORAGE_KEY);
let miniatureFocusSetting:MiniatureFocusMode=config.getFocusMode()??
 initialMiniatureFocusMode(
   config.boot.focusFx,storedMiniatureFocus());
function syncMiniatureFocusPreference():void{
 for(const button of miniatureFocusButtons){
   const active=button.dataset.miniatureFocus===miniatureFocusSetting;
   button.setAttribute('aria-pressed',String(active));
 }
}
for(const button of miniatureFocusButtons)button.addEventListener('click',()=>{
 const value=button.dataset.miniatureFocus;
 if(value!=='off'&&value!=='subtle'&&value!=='strong'&&value!=='replay')return;
 miniatureFocusSetting=value;
 config.setFocusMode(value);
 writeStoredText(MINIATURE_FOCUS_STORAGE_KEY,value);
 syncMiniatureFocusPreference();
});
syncMiniatureFocusPreference();

ui.uiHelp.addEventListener('click',()=>{
  closeMissionSettings();
  config.showHelp('Tap a route line to insert a waypoint · LOOK = brief check · WATCH = keep watching as you move · Hold a command for help.',8500);
  config.refreshHud();
});
ui.siteSettingsToggle.addEventListener('click',()=>{
  const opening=ui.siteSettings.hidden;
  collapseTacticalSheets(opening?'settings':null);
  ui.siteSettings.hidden=!opening;
  ui.siteSettingsToggle.setAttribute('aria-expanded',String(opening));
  if(opening){clearPlaytestContext();selectMissionSettingsTab('mission');}
  tacticalSheetNavigation.sync();
  if(opening)tacticalSheetNavigation.focusFirst();
  else ui.siteSettingsToggle.focus();
  notifyPresentation();
  config.updateContext();
});

 }
 function syncMissionPhase():void{
  const phase=config.getSession().phase;
  if(phase!=='planning'){
    ui.briefingPanel.hidden=true;config.operationsBoard.hidden=true;
  }
  config.operationsToggle.hidden=
    (config.getMode()!=='quick'&&config.getMode()!=='training')||
    phase!=='planning'||config.isReplaying();
  config.operationsToggle.disabled=config.operationsToggle.hidden;
  if(config.operationsToggle.hidden)config.operationsBoard.hidden=true;
  notifyPresentation();
 }
 function syncNextSiteControls():void{
  // Reconcile into the existing mission-settings surface on UI transitions.
  const incident=config.getMode()==='mission'&&!config.isReplaying()?
   config.getIncident?.()??null:null;
  const nextRef=incident?.reference??'';
  if(dispatchSettingsReference.textContent!==nextRef)
   dispatchSettingsReference.textContent=nextRef;
  dispatchSettingsReference.hidden=!incident;
  const settingsTitle=incident?'MISSION · '+nextRef:'MISSION SETTINGS';
  if(ui.siteSettingsToggle.title!==settingsTitle)
   ui.siteSettingsToggle.title=settingsTitle;
  const campaignMission=config.getMode()==='mission';
  const quickPlay=config.getMode()==='quick';
  const training=config.getMode()==='training';
  const live=config.getSession();
  const environmentLabel=live.deploymentMinute!==undefined?
    initialEnvironmentLabel(live.lightingMode,live.sitePower,live.deploymentMinute):
    campaignMission||training||config.isReplaying()||live.started?
    live.operationDossier?.claims.find(c=>c.id==='environment')?.text.split('.')[0]??
      (live.lightingMode==='day'?'Daylight':live.lightingMode==='evening'?'Evening':'Night'):
    initialEnvironmentLabel(live.lightingMode,live.sitePower);
  ui.siteLighting.textContent='LIGHTING · '+environmentLabel.toUpperCase();
  ui.siteLighting.disabled=campaignMission||training||config.isReplaying()||live.started||live.phase!=='planning';
  ui.siteLighting.title=campaignMission?'Conditions are assigned by the active contract':'Choose starting conditions before GO';
  // Quick Play size and building selection live in the scenario creator.
  // Do not show a competing size control that its worker will not read.
  ui.siteSize.hidden=quickPlay||training;
  ui.variant.hidden=training;
  ui.variant.textContent=quickPlay?'MISSION SETUP':'GENERATE NEW SITE';
  ui.variant.disabled=campaignMission||training;
  ui.siteSize.disabled=campaignMission;
  ui.intelMode.disabled=campaignMission;
  ui.restart.disabled=campaignMission;
  const returnButton=document.getElementById('campaignReturnButton') as HTMLButtonElement|null;
  if(returnButton)returnButton.disabled=
    campaignMission&&config.getSession().phase==='running';
  const withdrawButton=document.getElementById('campaignWithdrawButton') as HTMLButtonElement|null;
  if(withdrawButton){
    const live=config.getSession(),active=(campaignMission||quickPlay)&&
      live.started&&!config.isReplaying()&&
      (live.phase==='running'||live.phase==='planning');
    withdrawButton.hidden=!active;
    withdrawButton.textContent=live.withdrawalRequested?'CANCEL WITHDRAWAL':'WITHDRAW SQUAD';
    withdrawButton.title=live.withdrawalRequested?
      'Cancel the departure order; resume the mission':
      'Preserve partial results by physically returning surviving operators to extraction';
  }
  const handover=document.getElementById('campaignHandoverButton') as HTMLButtonElement|null;
  if(handover){
   const live=config.getSession();
   if(live.squadExtractionRequired){
    handover.hidden=!campaignMission||config.isReplaying()||
     !confirmableSquadDeparture(live).some(a=>!live.departureAcknowledgedIds?.includes(a.id));
    handover.textContent='LEAVE WITHOUT SQUAD';
    handover.setAttribute('aria-label','Review operators still in the field');
    handover.title='Review who would be left behind before departing';
   }else{
    handover.hidden=!campaignMission||config.isReplaying()||!live.manualCloseout||
     !!live.missingRecoveryTargetId||live.mission!=='extract'||!!live.withdrawalRequested||
     !['planning','running'].includes(live.phase)||(!live.handoverRequested&&sceneHandoverBlocker(live,true)!==null);
    handover.textContent=live.handoverRequested?'CANCEL HANDOVER':'HAND OVER SCENE';
    handover.setAttribute('aria-label',live.handoverRequested?'Cancel scene handover':'Hand over scene');
    handover.title='Conclude a secured incident without returning the squad to extraction';
   }
  }
  const individualExit=document.getElementById('campaignExtractSelectedButton') as HTMLButtonElement|null;
  if(individualExit){
   const s=config.getSession();
   individualExit.hidden=!(campaignMission||quickPlay)||config.isReplaying()||
     !s.started||s.phase!=='planning'||!!s.site?.training;
   individualExit.textContent='EXTRACT SELECTED'+
     ((s.pendingExtractionIds?.length??0)?' · '+s.pendingExtractionIds!.length+' QUEUED':'');
  }
  ui.intelMode.textContent='NEXT SITE INTEL · '+
    config.getIntel().replaceAll('-', ' ').toUpperCase();
  ui.intelMode.disabled=campaignMission||training||config.isReplaying();
  ui.intelMode.title=campaignMission?
    'Campaign intelligence is defined by the active contract':
    'Applies to your next new site; current mission stays unchanged';
  ui.siteSize.textContent='NEXT SITE SIZE · '+config.getScale().toUpperCase();
  ui.siteSize.disabled=campaignMission||training||config.isReplaying();
 }
 
 let missionActionPorts:MissionActionsHooks|null=null;
 function executePlay(keyboard=false):void{
  const port=missionActionPorts;
  if(!port)return;
  const state=config.getSession();
  port.audio.unlock();
  if(!keyboard)port.audio.uiClickTone(state.phase==='running'?'pause':'go');
  if(state.phase==='won'||state.phase==='lost'){
   if(!port.returnAfterCampaignMission()){
    if(config.getMode()==='quick')port.returnToQuickPlayGenerator();
    else if(config.getMode()==='training')port.restartMission();
    else port.resetMission();
   }
  }else{
   port.resetTargeting();port.captureBeforeExecution();port.toggleExecution();
   if(!keyboard)config.refreshHud();
  }
  if(keyboard)config.refreshHud();
 }
 function bindMissionActions(port:MissionActionsHooks):void{
  if(missionActionPorts)return;
  missionActionPorts=port;
  ui.variant.addEventListener('click',async()=>{
   if(config.isReplaying()||config.getMode()==='mission')return;
   if(config.getMode()==='quick'){port.returnToQuickPlayGenerator();return;}
   const state=config.getSession();
   if((state.started||team(state).some(a=>a.plan.length>0))&&
     !await confirmFieldworkAction({
       title:'Generate a new site?',
       message:'Your current routes and progress will be replaced. Your Quick Play campaign data remains separate.',
       confirmLabel:'GENERATE NEW SITE',danger:true
     }))return;
   port.resetMission(state.variant+1);
  });
  ui.retry.addEventListener('click',()=>{
   if(config.getMode()!=='mission')port.restartMission();
  });
  ui.next.addEventListener('click',()=>{
   if(port.returnAfterCampaignMission())return;
   if(config.getMode()==='quick')port.returnToQuickPlayGenerator();
   else if(config.getMode()==='training')port.restartMission();
   else port.resetMission(config.getSession().variant+1);
  });
  const afterActionMainMenu=document.getElementById('afterActionMainMenu') as HTMLButtonElement|null;
  afterActionMainMenu?.addEventListener('click',()=>{
   if(config.isReplaying())return;
   disposeAfterActionPresentation(ui.debrief);
   ui.debrief.hidden=true;config.operationsBoard.hidden=true;
   closeMissionSettings(false);port.setMode('menu');
   port.campaignEntry(!!config.getCampaign());
  });
  ui.play.addEventListener('click',()=>executePlay(false));
  ui.restart.addEventListener('click',async()=>{
   if(config.getMode()==='mission'||config.isReplaying())return;
   const state=config.getSession();
   if((state.started||team(state).some(a=>a.plan.length>0))&&
     !await confirmFieldworkAction({
       title:'Restart this mission?',
       message:'All current orders and discoveries will be discarded.',
       confirmLabel:'RESTART MISSION',danger:true
     }))return;
   port.restartMission();closeMissionSettings(false);showMissionBriefing();
  });
 }

 function bindSitePreferences():void{
ui.siteLighting.textContent='LIGHTING · '+config.getLighting().toUpperCase();
ui.siteLighting.addEventListener('click',()=>{
  if(config.getMode()==='mission'||config.getMode()==='training'||config.isReplaying()||
   config.getSession().started||config.getSession().phase!=='planning'){
    config.showHelp('CHOOSE LIGHTING BEFORE DEPLOYMENT');return;
  }
  const labels:Record<LightingMode,{label:string;description:string}>={
   day:{label:'DAYLIGHT',description:'Outdoor daylight · local interior lighting'},
   evening:{label:'EVENING',description:'Fading exterior light · powered fixtures'},
   night:{label:'POWERED NIGHT',description:'Dark exterior · mains supplied'},
   blackout:{label:'BLACKOUT',description:'Dark exterior · no mains or emergency supply'},
   emergency:{label:'EMERGENCY',description:'Dark exterior · backup fixtures only'}
  };
  openSiteChoices(ui.siteLighting,'STARTING CONDITIONS',config.lightingModes.map(value=>({value,...labels[value]})),
   config.getSession().lightingMode,selected=>{
    const mode=selected as LightingMode;
    if(!config.lightingModes.includes(mode))return;
    const state=config.getSession();
    if(state.started||config.getMode()==='mission'||config.isReplaying())return;
    config.setLighting(mode);
    setSessionLightingMode(state,mode);
    // Rebuild only pre-GO Quick Play report; no campaign or historical mutation.
    state.operationDossier=buildBriefingDossier(state,undefined,config.briefingPreviewEnabled,config.getMode(),config.getCampaign());
    ui.siteLighting.textContent='LIGHTING · '+initialEnvironmentLabel(mode,state.sitePower).toUpperCase();
    const url=new URL(location.href);
    if(mode==='day')url.searchParams.delete('lighting');
    else url.searchParams.set('lighting',mode);
    history.replaceState(null,'',url.href);
    config.refreshHud();
   },'THIS SITE');
});
ui.siteSize.textContent='MAP SIZE · '+config.getScale().toUpperCase();
// Explicit, touch-friendly choices for next-site rules. This chooser only
// updates future generation settings and never mutates the active mission.

ui.siteSize.addEventListener('click',()=>{
 if(config.isReplaying()||config.getMode()==='mission')return;
 openSiteChoices(ui.siteSize,'BUILDING SIZE',[
  {value:'small',label:'SMALL',description:'Shorter operation · compact site'},
  {value:'medium',label:'MEDIUM',description:'Balanced layout and encounter'},
  {value:'large',label:'LARGE',description:'Larger, more involved operation'}
 ],config.getScale(),selected=>{
  config.setScale(selected as SiteScale);
  ui.siteSize.textContent='NEXT SITE SIZE · '+selected.toUpperCase();
  const url=new URL(location.href);
  url.searchParams.set('scale',selected);
  history.replaceState(null,'',url.href);
  config.showHelp('NEXT SITE SIZE SET · CURRENT SITE UNCHANGED',2300);
 });
});

ui.intelMode.addEventListener('click',()=>{
 if(config.isReplaying()||config.getMode()==='mission')return;
 openSiteChoices(ui.intelMode,'INTELLIGENCE',[
  {value:'true-blind',label:'TRUE BLIND',description:'Discover the environment during play'},
  {value:'exterior-known',label:'EXTERIOR KNOWN',description:'Exterior known · interior unexplored'},
  {value:'floor-plan',label:'FLOOR PLAN',description:'Building plan known · threats unknown'},
  {value:'full-view',label:'FULL VIEW',description:'Sandbox-style full site knowledge'}
 ],config.getIntel(),selected=>{
  if(!INTEL_MODES.includes(selected as IntelMode))return;
  config.setIntel(selected as IntelMode);
  saveIntelPreference(config.getIntel());
  config.showHelp('NEXT SITE INTEL SET · CURRENT KNOWLEDGE UNCHANGED',3000);
  config.refreshHud();
 });
});

 }
 return {
  bindSitePreferences,bindMenus,bindMissionActions,executePlay,syncMissionPhase,syncNextSiteControls,
  syncSheets:()=>tacticalSheetNavigation.sync(),
  closeSettings:closeMissionSettings,showBriefing:showMissionBriefing,
  navigation:tacticalSheetNavigation,collapse:collapseTacticalSheets,
  syncBriefingCard,setBriefingIntelTab,setBriefingView
 };
}

export function buildBriefingDossier(session:Session,risk:1|2|3|undefined,
 briefingPreviewEnabled:boolean,mode:CampaignMode,campaign:CampaignState|null){
  if(!briefingPreviewEnabled||!session.site)return undefined;
  try{
    const job=mode==='mission'?campaign?.contracts.find(c=>c.id===campaign.activeContractId):undefined;
    const truth=compileMissionFacts(session,{contractRisk:risk});
    const narrative=job?dispatchNarrative(job):undefined;
    const issues=job&&narrative?narrativeTruthIssues(job,truth):[];
    if(issues.length)console.warn('[Briefing] Contract narrative reconciliation',job?.id,issues);
    const dossier=createOperationDossier(truth,
      job?{quality:contractThreatIntel(job),...(isOperationsCareer(campaign)?{style:'operations' as const}:{}),...(narrative&&!issues.length?{dispatchNarrative:narrative,forceIncidentId:narrative.incidentId}:{})}:{});
    return mode==='mission'?
      attachCampaignDossierContext(dossier,campaign):dossier;
  }
  catch(error){
    // Narrative validation must never prevent a valid tactical mission loading.
    console.warn('[Briefing] Safe static contract fallback',error);
    return undefined;
  }
}
