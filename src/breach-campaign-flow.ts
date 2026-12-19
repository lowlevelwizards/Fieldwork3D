import {requestCampaignRequisition,cancelCampaignRequisition} from './campaign-logistics.ts';
import {serviceCampaignSquad} from './campaign-workshop.ts';
import {issuedPrimarySettlement} from './breach-grounded-primary.ts';
import {allowsCapturedPrimaryStock,captureRecoveredPrimaries} from './equipment-recovered-primary-stock.ts';
import {calendarProjection,deferResponse,recallResponse,transferResponse,reopenResponse,responseTiming} from './dispatch-response-calendar.ts';
import {campaignActionFeedback} from './campaign-action-feedback.ts';
import {enableCampaignGearEconomy,buyCampaignGearStock,gearName} from './campaign-gear-economy.ts';
import {readinessFromDisclosedEnvironment} from './equipment-readiness.ts';
/** Stage 10b: Campaign screen and transitions; authoritative state stays in host.
 * All Campaign actions continue using campaign-state and campaign-persistence.
 */
import {captureDeploymentInventory} from './equipment-deployment-snapshot.ts';
import {applyCampaignRosterToSession} from './breach-campaign-deployment.ts';
export {applyCampaignRosterToSession} from './breach-campaign-deployment.ts';
import {refillCampaignSquad} from './equipment-campaign-squad-refill.ts';
import {replenishCampaignFieldPieces}
 from './equipment-campaign-field-stock.ts';
import {undoCampaignCarryGear,copyCampaignCarryLayout} from './campaign-state.ts';
import type {CampaignMode} from './breach-app-mode.ts';
import {CampaignScreen} from './campaign-ui.ts';
import {debrief,completeSceneHandover} from './breach-game.ts';
import {createExtractionArrivalTracker} from './breach-extraction-arrivals.ts';
import {handoverCareWarning,civilianHandoverCare} from './dispatch-handover-care.ts';
import {requestWithdrawal,deployedTeam,requestIndividualExtraction,canRequestIndividualExtraction,requestSceneHandover,sceneHandoverBlocker,sceneSecurityAssessment,confirmableSquadDeparture,requestDepartureWithoutSquad} from './breach-operation-outcomes.ts';
import {presentActor,presentCivilian} from './rendering/breach-3d-disclosure-presenter.ts';
import {installMissingPersonRecovery} from './breach-missing-recovery.ts';
import type {OperationRecord} from './breach-operations.ts';
import {loadOperationHistory,appendOperationHistory} from './breach-persistence.ts';
import {careerEventsForOperation} from './campaign-history.ts';
import {resolveOperation,tacticalSlotOperator,campaignSquadPresent,type CampaignReport}
  from './campaign-state.ts';
import {newCampaign,acceptContract,purchaseAmmo,purchaseMedical,purchaseFlash,
 purchaseFieldStock,purchaseUtilityStock,
  resupplyOperator,resupplyMedicalOperator,treatOperator,standDownCampaignDay,quoteCareerRecoveryBreak,hireRecruit,recruitAndAssignDeploymentMember,
  assignOperatorToSlot,removeDeploymentMember,buyCatalogWeapon,equipCampaignCatalogWeapon,purchaseAndEquipCatalogWeapon,repairCampaignArmor,
  serviceCampaignWeapon,serviceCampaignShield,equipCampaignShield,equipCampaignNightVision,equipCampaignGear,equipCampaignCarryGear,equipCampaignFieldInventory,equipCampaignPreGoFieldInventory,copyCampaignFieldInventory,equipCampaignOwnedPreset,
  equipCampaignWeaponFamilyPart,equipCampaignWeaponAttachment,
  purchaseAndEquipWeaponAttachment,moveCampaignMagazine,saveCampaignKitPreset,
  applyCampaignRoleRecipe,applyCampaignKitPreset,deleteCampaignKitPreset,renameCampaignOperator,
  setCampaignOperatorColor,cycleCampaignAppearance,setCampaignWardrobe,retireOperator,
  reconContract,researchContractThreat,contractObjectiveIntel,type CampaignState} from './campaign-state.ts';
import {equipCampaignSecondary,applyCampaignSecondaryRecipe,setCampaignPrimaryRounds,setCampaignSecondaryRounds,setCampaignMedicalQuantities} from './equipment-campaign-quick-prep.ts';
import {exportCampaign,importCampaign} from './campaign-persistence.ts';
import {familyPreset} from './equipment-weapon-families.ts';
import {campaignDeploymentSettings} from './campaign-rules.ts';
import {recoveredIntelReceipts} from './breach-optional-intel.ts';
import {setObjectiveIntelLevel} from './breach-objective-intel.ts';
import {createDispatchCareerFromDraft} from './dispatch-campaign-starter.ts';
import {createDispatchSetup,type DispatchCampaignDraft} from './dispatch-campaign-setup.ts';
import {isDispatchPilot} from './dispatch-campaign-eligibility.ts';
import {dispatchForceHistory} from './dispatch-force-review.ts';
import {deployedDispatchIncident,validatedDispatchIncident,
 type DispatchIncidentContext} from './dispatch-incident-context.ts';
import {validateCampaignDraft,type CampaignCreationDraft} from './campaign-creation.ts';
import {campaignMatchesSlot,type CampaignSlot} from './campaign-save-slots.ts';
import {newOperationsCampaign,declineOperationalContinuation} from './campaign-state.ts';
import {isOperationsCareer} from './operations-campaign-profile.ts';
import {chooseOperationsForce} from './ui/campaign/operations-creator.ts';
import {confirmFieldworkAction,showFieldworkNotice} from './ui/fieldwork-controls.ts';
import {showFieldworkActionFeedback} from './ui/fieldwork-action-toast.ts';
import {mountCampaignPreGoPrep} from './ui/campaign-pre-go-prep.ts';
import type {FieldInventory} from './equipment-field-inventory.ts';
import {captureMissionFieldInventory}
 from './equipment-mission-field-reconciliation.ts';
import type {IntelMode} from './breach-intel.ts';
import type {SiteScale} from './breach-site.ts';
import type {Session} from './breach-game.ts';

export type CampaignFlowHooks={
 carryMode?:'unified';
 getCampaign:()=>CampaignState|null;setCampaign:(value:CampaignState|null)=>void;
 saveCampaign:()=>boolean;
 getCampaignSlot:()=>CampaignSlot;
 getCampaignInSlot:(slot:CampaignSlot)=>CampaignState|null;
 switchCampaignSlot:(slot:CampaignSlot)=>boolean;
 replaceCampaignSlot:(campaign:CampaignState,slot:CampaignSlot)=>boolean;
 getMode:()=>CampaignMode;setMode:(value:CampaignMode)=>void;
 getIntel:()=>IntelMode;setIntel:(value:IntelMode)=>void;
 getScale:()=>SiteScale;setScale:(value:SiteScale)=>void;
 getSession:()=>Session;getSelected:()=>string;isReplaying:()=>boolean;
 siteSize:HTMLButtonElement;siteSettings:HTMLElement;briefingRoster:HTMLElement;
 handoverAnchor?:HTMLElement;
 refreshHud:()=>void;captureTerminalHandover:(session:Session)=>void;randomSeed:()=>number;
 resetContract:(job:CampaignState['contracts'][number])=>void;
 missionLoading:()=>boolean;
 loadCampaignMission:(start:{title:string;prepare:()=>boolean;enter:()=>void;
   onError:(error:unknown)=>void})=>Promise<void>;
 launchQuickPlay:()=>void|Promise<void>;
 launchTraining:()=>void;
 openReplayLibrary:()=>void;openMenuStudio:()=>void;
 archiveCampaignReplay?:(id:string)=>void;
 openCampaignReplay?:(id:string)=>void;
 openStudio:(id:string)=>void;openArsenal:(id:string)=>void;
 tryStudioEquipment?:(id:string,fallback:()=>void)=>boolean;
 showBriefing:()=>void;
};
export function createBreachCampaignFlow(config:CampaignFlowHooks){
 const model={
   get campaign(){return config.getCampaign();},
   set campaign(next:CampaignState|null){config.setCampaign(next);},
   get mode(){return config.getMode();},
   set mode(next:CampaignMode){config.setMode(next);},
   get intel(){return config.getIntel();},
   set intel(next:IntelMode){config.setIntel(next);},
   get scale(){return config.getScale();},
   set scale(next:SiteScale){config.setScale(next);}
 };
let recordedOperation:Session|null=null;
let deployedIncident:DispatchIncidentContext|null=null;
/** Only the staged Dispatch mission in its originating career owns this. */
const currentIncident=()=>config.getMode()==='mission'&&!config.isReplaying()?
 validatedDispatchIncident(config.getCampaign(),deployedIncident):null;
const operationHistory=()=>loadOperationHistory();
function recordCompletedOperation(){
 const state=config.getSession();
 const currentCampaign=config.getCampaign();
  if(config.getMode()==='training'||state.site?.training||
    config.isReplaying()||recordedOperation===state||!state.started||
    (state.phase!=='won'&&state.phase!=='lost'))return;
  recordedOperation=state;
  if(config.getMode()==='mission'&&currentCampaign?.activeContractId){
   const members=deployedTeam(state);
   const careerId=(slotId:string)=>tacticalSlotOperator(currentCampaign!,slotId)?.id??slotId;
   const mapping=Object.fromEntries(members.map(a=>[a.id,careerId(a.id)]));
   const stats=debrief(state);
   const recoveredIds=new Set([...stats.operationOutcome.extractedOperatorIds,...stats.operationOutcome.evacuatedCasualtyIds,
    ...(state.handoverCompleted?state.operators.filter(a=>a.side==='blue'&&a.deathAt==null).map(a=>a.id):[])]);
   const primaryReceipts:NonNullable<CampaignReport['primaryReceipts']>={};
   for(const a of members){
    const serialId=tacticalSlotOperator(currentCampaign,a.id)?.weaponSerialId;
    if(!serialId)continue;
    const receipt=issuedPrimarySettlement(state,a,members,serialId,recoveredIds);
    if(receipt)primaryReceipts[careerId(a.id)]={serialId,...receipt};
   }
   const captured=allowsCapturedPrimaryStock(currentCampaign)?captureRecoveredPrimaries(state,recoveredIds,careerId):[];
   const result:CampaignReport={
    ...(captured.length?{recoveredPrimaries:captured}:{}),
    ...(Object.keys(primaryReceipts).length?{primaryReceipts}:{}),
    id:'operation-'+currentCampaign.activeContractId,contractId:currentCampaign.activeContractId,
    day:currentCampaign.day,outcome:state.phase==='won'?'success':'failure',
    grade:stats.grade,operationScore:stats.score,elapsed:stats.time,
    ...(isOperationsCareer(currentCampaign)&&currentCampaign.operationsProfile?.version===2?{commandEvidence:{version:1 as const,playerCivilianDown:stats.forceReview.blueCivilianDown,restrainedPersonImpacts:stats.conductTiming.restrainedSuspectImpacts}}:{}),
    ...(config.archiveCampaignReplay?{replayId:'career-'+(currentCampaign.seed>>>0).toString(16)+'-'+currentCampaign.day}:{}),
    disposition:stats.operationOutcome.disposition,
    objectiveSecured:stats.operationOutcome.objectiveSecured,
    ...(stats.missingPersonRecovery?{
      missingRecoveredId:stats.missingPersonRecovery.operatorId,
      missingRecoveredBy:careerId(stats.missingPersonRecovery.carrierId)}:{}),
    ...(state.handoverCare?{handoverCare:state.handoverCare}:{}),
    ...(state.handoverCompleted?{handoverUnresolvedThreats:state.handoverUnresolvedThreats??0}:{}),
    intelRecovered:stats.optionalIntel.recovered,
    recoveredEvidence:[
       ...recoveredIntelReceipts(state.optionalIntel,stats.optionalIntel.itemIds),
       ...(state.primaryIntel&&stats.operationOutcome.objectiveSecured&&state.primaryIntel.collectedBy&&
         (state.handoverCompleted||state.primaryIntelDelivered||stats.operationOutcome.extractedOperatorIds.includes(state.primaryIntel.collectedBy))?
         recoveredIntelReceipts([state.primaryIntel],[state.primaryIntel.id]):[])
     ],
    intelRecoveryBy:Object.fromEntries(members.flatMap(member=>{
      const n=state.handoverCompleted?0:state.optionalIntel.filter(item=>item.collectedBy===member.id&&
        stats.optionalIntel.itemIds.includes(item.id)).length;
      return n?[[careerId(member.id),n]]:[];
    })),
    extractedIds:stats.operationOutcome.extractedOperatorIds.map(careerId),
    leftBehindIds:stats.operationOutcome.leftBehindOperatorIds.map(careerId),
    ...(state.handoverCompleted?{handedOverIds:state.operators.filter(a=>a.side==='blue'&&a.deathAt==null).map(a=>careerId(a.id))}:{}),
    ...(isDispatchPilot(currentCampaign)?
      {dispatchForce:dispatchForceHistory(stats.forceReview),dispatchConductEvidence:{version:1,
        civilians:stats.civilianTotal,civilianInjured:stats.civilianInjured,civilianDown:stats.civilianDown,civilianProtected:stats.civilianProtected,
        otherSideInjured:stats.forceReview.redCivilianInjured,otherSideDown:stats.forceReview.redCivilianDown,
        suspectsRestrained:stats.interventionCounts.suspectsRestrained,suspectsExtracted:stats.interventionCounts.suspectsExtracted,
        unsecuredSurrenders:stats.suspectCloseout.unsecuredSurrenders,personsStabilized:stats.interventionCounts.personsStabilized,
        discoveredEvidence:Math.max(stats.optionalIntel.discovered,stats.optionalIntel.recovered),recoveredEvidence:stats.optionalIntel.recovered,
        restrainedSuspectImpacts:stats.conductTiming.restrainedSuspectImpacts,careEpisodes:stats.conductTiming.careEpisodes,promptCareEpisodes:stats.conductTiming.promptCareEpisodes,
        untreatedHandoverDeaths:stats.handoverCare.filter(r=>r.outcome==='died-before-care').length}}:{}),
    participatingIds:members.map(a=>careerId(a.id)),
    casualties:members.filter(a=>a.health<=0).map(a=>careerId(a.id)),
    stabilizedIds:stats.stabilizedCasualties.map(careerId),
    criticalIds:stats.criticalCasualties.map(careerId),
    deceasedIds:stats.deceasedCasualties.map(careerId),
    evacuatedIds:stats.evacuatedCasualties.map(careerId),
    ...(members.some(a=>a.shieldState)?{shieldRemaining:Object.fromEntries(members.flatMap(a=>a.shieldState?
     [[careerId(a.id),!state.handoverCompleted&&(a.shieldState.mode==='grounded'||stats.operationOutcome.leftBehindOperatorIds.includes(a.id)||a.deathAt!=null)?null:{...a.shieldState.issue}]]:[]))}:{}),
    secondaryRemaining:Object.fromEntries(members.flatMap(a=>a.equipment?.secondary?.weapon?
     [[careerId(a.id),structuredClone(a.equipment.secondary)]]:[])),
    medicalRemaining:Object.fromEntries(members.map(a=>[
     careerId(a.id),{...a.medicalSupplies}])),
    // Report the actual detached live carriers, keyed by authoritative career
    // identities (tactical slots may be mapped to different recruits).
    fieldRemaining:Object.fromEntries(members.flatMap(a=>{
     const remaining=captureMissionFieldInventory(a.equipment);
     return remaining?[[careerId(a.id),remaining]]:[];
    })),
    objective:stats.objective,
    flashUsed:state.battleEvents.filter(e=>e.kind==='flash'&&
     e.actor!==undefined&&e.text.endsWith('FLASH OUT')).length,
    events:careerEventsForOperation(currentCampaign,'operation-'+currentCampaign.activeContractId,state.battleEvents,mapping),
    performance:members.map(a=>({
     id:careerId(a.id),shots:a.shots,hits:a.hits,pointShots:a.pointShots,
     aimedShots:a.aimedShots,longHits:a.longHits,injuryStage:a.injuryStage,
     newInjuryStage:a.medical.wounds.length?a.injuryStage:0,
     survived:a.health>0,magazine:a.magazine,reserve:a.reserve,
     armorIntegrity:a.armorIntegrity,helmetIntegrity:a.helmetIntegrity,
     spareMagazines:a.spareMagazines.map(m=>({...m})),
     loadedMagazineId:a.insertedMagazineId
    }))
   };
   config.setCampaign(resolveOperation(currentCampaign,result));config.saveCampaign();
   if(result.replayId)config.archiveCampaignReplay?.(result.replayId);
   return;
  }
  const stats=debrief(state);
  const record:OperationRecord={
    seed:state.site?.seed??state.variant,
    kind:state.missionType,
    outcome:state.phase==='won'?'success':'failure',
    grade:stats.grade,elapsed:stats.time,casualties:stats.casualties
  };
  appendOperationHistory(record);
}

 const withdrawButton=document.createElement('button');
 withdrawButton.type='button';withdrawButton.id='campaignWithdrawButton';
 withdrawButton.textContent='WITHDRAW SQUAD';
 withdrawButton.title='Order an organized withdrawal; surviving mobile operators must reach extraction';
 config.siteSettings.append(withdrawButton);
 let confirmingWithdrawal=false;
 withdrawButton.addEventListener('click',async()=>{
  const state=config.getSession();
  if(confirmingWithdrawal||config.isReplaying()||!['mission','quick'].includes(config.getMode())||
     !state.started||!['running','planning'].includes(state.phase))return;
  if(state.withdrawalRequested){
   state.withdrawalRequested=false;
   state.departureAcknowledgedIds=undefined;
   if(state.pendingExtractionIds)state.pendingExtractionIds.length=0;
   showFieldworkActionFeedback('Withdrawal cancelled; already-extracted personnel remain evacuated');
  }else{
   if(config.getMode()==='mission'&&state.squadExtractionRequired&&state.missionType==='rescue'&&
      !state.extractedCivilians?.some(c=>c.rescueTarget)){
    confirmingWithdrawal=true;
    try{
     if(!await confirmFieldworkAction({title:'Withdraw without the rescue?',
      message:'You can still evacuate the person before the squad leaves. If you depart without them, the rescue will count as incomplete.',
      confirmLabel:'ORDER WITHDRAWAL',danger:true}))return;
    }finally{confirmingWithdrawal=false;}
    if(config.getSession()!==state||config.isReplaying()||config.getMode()!=='mission')return;
   }
   if(requestWithdrawal(state)){
    state.handoverRequested=false;
    showFieldworkActionFeedback('Withdrawal ordered — move all mobile operators to extraction');
   }
  }
  config.refreshHud();
 });
 const handover=document.createElement('button');
 handover.type='button';handover.id='campaignHandoverButton';handover.hidden=true;
 handover.textContent='HAND OVER SCENE';
 if(config.handoverAnchor){handover.className='tactical-handover';config.handoverAnchor.before(handover);}
 else config.siteSettings.append(handover);
 let confirmingHandover=false;
 handover.addEventListener('click',async()=>{
  const state=config.getSession();
  if(confirmingHandover||config.isReplaying()||config.getMode()!=='mission')return;
  if(state.squadExtractionRequired){
   const remaining=confirmableSquadDeparture(state);
   if(!remaining.length)return;
   const ids=remaining.map(a=>a.id);
   const names=remaining.map(a=>a.name).join(', ');
   confirmingHandover=true;
   try{
    if(!await confirmFieldworkAction({title:'Leave operators behind?',
     message:names+' will be listed as MIA. A recovery mission is not guaranteed. Cancel to return for them, or leave now. Any objective not delivered to extraction will be forfeited.',
     confirmLabel:'LEAVE BEHIND',danger:true}))return;
    if(config.getSession()!==state||config.isReplaying()||config.getMode()!=='mission'||
      !requestDepartureWithoutSquad(state,ids)){
     showFieldworkActionFeedback('EXTRACTION CHANGED — REVIEW THE SQUAD BEFORE DEPARTING');
    }else showFieldworkActionFeedback(state.phase==='planning'?'DEPARTURE CONFIRMED — PRESS GO':'DEPARTURE CONFIRMED');
    config.refreshHud();
   }finally{confirmingHandover=false;}
   return;
  }
  if(!state.manualCloseout||
     state.missingRecoveryTargetId||state.mission!=='extract'||state.withdrawalRequested)return;
  if(state.handoverRequested){state.handoverRequested=false;config.refreshHud();return;}
  if(state.phase!=='planning'&&state.phase!=='running')return;
  const blocker=sceneHandoverBlocker(state,true);
  if(blocker){showFieldworkActionFeedback('HANDOVER UNAVAILABLE — '+blocker);return;}
  confirmingHandover=true;
  try{
   if(!await confirmFieldworkAction({title:'Hand over scene?',message:
    'Support will assume responsibility for the scene and casualties. Unresolved custody and injuries remain in the report. You may continue searching instead.'+(!sceneSecurityAssessment(state).surveyed?' Scene security is unconfirmed; missed threats may be recorded at closeout.':' Known areas have been surveyed; undiscovered threats remain possible.')+handoverCareWarning(state.operators.filter(a=>presentActor(state,a,false,null)))+(civilianHandoverCare(state.civilians.filter(c=>presentCivilian(state,c,false,null))).some(r=>r.condition==='critical'||r.condition==='bleeding')?' Bleeding or critical civilians also need urgent medical attention.':''),confirmLabel:'HAND OVER SCENE'}))return;
   if(config.getSession()!==state||config.isReplaying()||config.getMode()!=='mission'||sceneHandoverBlocker(state,true)!==null||!requestSceneHandover(state)){
    showFieldworkActionFeedback('HANDOVER UNAVAILABLE — SCENE STATE CHANGED');return;
   }
   if(!completeSceneHandover(state,true)){
    showFieldworkActionFeedback('HANDOVER UNAVAILABLE — '+(sceneHandoverBlocker(state,true)??'SCENE STATE CHANGED'));
    config.refreshHud();return;
   }
   // Capture terminal evidence before lifecycle settlement archives the replay.
   config.captureTerminalHandover(state);
   config.refreshHud();
  }finally{confirmingHandover=false;}
 });
 const extractSelected=document.createElement('button');
 extractSelected.type='button';extractSelected.id='campaignExtractSelectedButton';
 extractSelected.textContent='EXTRACT SELECTED';
 extractSelected.title='Queue the selected operator to exit permanently, after reaching extraction and pressing GO';
 config.siteSettings.append(extractSelected);
 extractSelected.addEventListener('click',()=>{
  const state=config.getSession();
  if(config.isReplaying()||!['mission','quick'].includes(config.getMode())||
    !requestIndividualExtraction(state,config.getSelected())){
   showFieldworkActionFeedback(state.squadExtractionRequired?'USE SQUAD EXTRACTION IF THIS IS THE LAST MOBILE OPERATOR':'SELECT A MOBILE OPERATOR AT EXTRACTION; RELEASE CARRIED CASUALTIES FIRST');
  }else showFieldworkActionFeedback('INDIVIDUAL EXTRACTION QUEUED — PRESS GO');
  config.refreshHud();
 });
 // Contextual arrival confirmation stays in measured tactical HUD flow.
 const exitPrompt=document.createElement('section');
 exitPrompt.id='campaignExtractionPrompt';exitPrompt.hidden=true;
 exitPrompt.setAttribute('aria-label','Individual extraction confirmation');
 const exitLabel=document.createElement('span');exitLabel.setAttribute('aria-live','polite');
 const exitYes=document.createElement('button');exitYes.type='button';exitYes.textContent='EXTRACT';
 const exitNo=document.createElement('button');exitNo.type='button';exitNo.textContent='REMAIN';
 exitPrompt.append(exitLabel,exitNo,exitYes);
 if(config.handoverAnchor)config.handoverAnchor.before(exitPrompt);
 else config.siteSettings.append(exitPrompt);
 let arrivalSession:Session|null=null,arrivalTracker=createExtractionArrivalTracker(),promptId:string|null=null;
 function syncExtractionPrompt(){
  const state=config.getSession();
  const active=!config.isReplaying()&&['mission','quick'].includes(config.getMode())&&
   !state.site?.training&&['planning','running'].includes(state.phase);
  if(!active){arrivalSession=null;promptId=null;exitPrompt.hidden=true;return;}
  if(arrivalSession!==state){arrivalSession=state;arrivalTracker=createExtractionArrivalTracker();promptId=null;}
  const ids=arrivalTracker.observe(state).filter(id=>canRequestIndividualExtraction(state,id,true));
  const next=promptId&&ids.includes(promptId)?promptId:ids[0]??null;
  if(next!==promptId||exitPrompt.hidden===!!next){
   promptId=next;exitPrompt.hidden=!next;
   if(next){const actor=state.operators.find(a=>a.id===next);
    exitLabel.textContent='Extract '+(actor?.name??next)+'?';
    exitYes.setAttribute('aria-label','Extract '+(actor?.name??next));
    exitNo.setAttribute('aria-label','Keep '+(actor?.name??next)+' deployed');
   }
  }
 }
 function decideExtraction(accept:boolean){
  const state=config.getSession(),id=promptId;
  if(!id||arrivalSession!==state)return;
  arrivalTracker.dismiss(id);promptId=null;exitPrompt.hidden=true;
  if(accept){
   if(config.isReplaying()||!['mission','quick'].includes(config.getMode())||!requestIndividualExtraction(state,id,true))
    showFieldworkActionFeedback('EXTRACTION UNAVAILABLE — OPERATOR STATE CHANGED');
   else showFieldworkActionFeedback(state.phase==='planning'?'INDIVIDUAL EXTRACTION QUEUED — PRESS GO':'INDIVIDUAL EXTRACTION CONFIRMED');
  }
  syncExtractionPrompt();config.refreshHud();
 }
 exitYes.addEventListener('click',()=>decideExtraction(true));
 exitNo.addEventListener('click',()=>decideExtraction(false));
 const backButton=document.createElement('button');
 backButton.type='button';backButton.id='campaignReturnButton';
 backButton.textContent='OPERATIONS ROOM';
 backButton.setAttribute('aria-label','Return to campaign operations room');
 config.siteSettings.append(backButton);
function saveFile(campaign:CampaignState){
 const blob=new Blob([exportCampaign(campaign)],{type:'application/json'});
 const href=URL.createObjectURL(blob),link=document.createElement('a');
 link.href=href;link.download='fieldwork-'+campaign.id+'.json';
 document.body.append(link);link.click();link.remove();
 window.setTimeout(()=>URL.revokeObjectURL(href),1000);
}
function campaignMenu(){
 preGoPrep.setAvailable(false);
 deployedIncident=null;
 model.mode='menu';
 campaignScreen.entry(!!config.getCampaignInSlot('legacy'),
  !!config.getCampaignInSlot('sandbox'),config.getCampaignSlot(),
  !!config.getCampaignInSlot('dispatch'),'main',{
   legacy:config.getCampaignInSlot('legacy'),
   sandbox:config.getCampaignInSlot('sandbox'),
   dispatch:config.getCampaignInSlot('dispatch'),
   operations:config.getCampaignInSlot('operations')
  });
}
function resumeSlot(slot:CampaignSlot){
 if(config.getMode()!=='menu'&&config.getMode()!=='home')return;
 if(config.switchCampaignSlot(slot))showCampaignHome();
 else void showFieldworkNotice('Campaign unavailable',
  'Could not open the selected campaign. Existing saves were not changed.');
}
/** Only acknowledge a campaign action when authoritative state actually changed. */
async function applyPaidGearAction(change:(current:CampaignState)=>CampaignState,message:string,stockPurchase=false){
 const before=model.campaign;if(!before)return;
 const next=change(before);if(next===before)return;
 const cost=Math.max(0,before.funds-next.funds);
 if(cost&&before.equipmentEconomy&&!await confirmFieldworkAction({title:stockPurchase?'Confirm stock purchase':'Confirm equipment acquisition',message:cost+(stockPurchase?' CR · Added to HQ inventory.':' CR · Owned equipment will be retained in HQ when returned.'),confirmLabel:stockPurchase?'PURCHASE':'BUY & EQUIP'}))return;
 if(model.campaign!==before)return;
 applyVisibleCampaignAction(()=>next,message);
}
function applyVisibleCampaignAction(change:(current:CampaignState)=>CampaignState,message:string){
 const before=model.campaign;
 if(!before)return;
 const after=change(before);
 if(after===before)return;
 model.campaign=after;
 const saved=config.saveCampaign();
 showCampaignHome();
 if(saved)showFieldworkActionFeedback(campaignActionFeedback(before,after,message));
 else void showFieldworkNotice('Save unavailable',
  'The change is not yet saved. Export your campaign before leaving this session.');
}
/** L2.7: only the accepted mission's unstarted planning phase may
 * adjust issued field consumables. A failed save cannot quietly mutate the
 * tactical session or the campaign's authoritative stock.
 */
function issuePreGoFieldKit(operatorId:string,inventory:FieldInventory):boolean{
 const current=model.campaign;
 const session=config.getSession();
 if(!current?.activeContractId||model.mode!=='mission'||
   config.isReplaying()||session.started||session.phase!=='planning')return false;
 const next=equipCampaignPreGoFieldInventory(current,operatorId,inventory,config.carryMode);
 if(next===current)return false;
 if(config.carryMode==='unified'){
  const failure=campaignCarryPreflight(next);
  if(failure){void showFieldworkNotice('Equipment cannot fit',failure);return false;}
 }
 model.campaign=next;
 if(!config.saveCampaign()){
  model.campaign=current;
  void showFieldworkNotice('Equipment not saved',
   'The mission equipment has not changed. Free storage or export the campaign first.');
  return false;
 }
 applyCampaignRosterToSession(session,next,config.carryMode);
 config.refreshHud();
 showFieldworkActionFeedback('PRE-GO EQUIPMENT UPDATED');
 return true;
}
const preGoPrep=mountCampaignPreGoPrep(config.briefingRoster,{
 carryMode:config.carryMode,
 getCampaign:()=>model.campaign,
 getReadinessBrief:()=>readinessFromDisclosedEnvironment(config.getSession().operationDossier?.claims.find(c=>c.id==='environment')?.text),
 canPrepare:()=>{
  const s=config.getSession();
  return model.mode==='mission'&&!config.isReplaying()&&
   s.phase==='planning'&&!s.started;
 },
 issue:issuePreGoFieldKit
});

const campaignScreen=new CampaignScreen({
 carryMode:config.carryMode,
 newCampaign:async()=>{
  if(config.getCampaignInSlot('legacy')&&!await confirmFieldworkAction({
   title:'Start a new campaign?',
   message:'This replaces the active local campaign. Export a save first if you want to preserve it.',
   confirmLabel:'START NEW CAMPAIGN',danger:true
  }))return;
  const next=newCampaign(config.randomSeed());
  if(!config.replaceCampaignSlot(next,'legacy')){
   void showFieldworkNotice('Save unavailable',
    'Could not save the new campaign. Your existing campaign was preserved.');
   return;
  }
  showCampaignHome();
 },
 continueCampaign:()=>resumeSlot('legacy'),
 newSandbox:()=>campaignScreen.creator(),
 continueSandbox:()=>resumeSlot('sandbox'),
 newOperations:async()=>{
  const before=config.getCampaignInSlot('operations');
  const draft=await chooseOperationsForce(config.randomSeed(),!!before);
  if(!draft)return;
  let next:CampaignState;
  try{next=newOperationsCampaign(draft.seed,draft.force,draft.name);}catch(error){console.error('[Operations] Starter issue failed',error);void showFieldworkNotice('Operations unavailable','The starting equipment could not be issued. Existing saves were preserved.');return;}
  if(!config.replaceCampaignSlot(next,'operations')){void showFieldworkNotice('Save unavailable','Operations could not be saved. Existing saves were preserved.');return;}
  showCampaignHome();
 },
 continueOperations:()=>resumeSlot('operations'),
 exportOperations:()=>{const c=config.getCampaignInSlot('operations');if(c)saveFile(c);},
 newDispatch:()=>campaignScreen.dispatchCreator(),
 createDispatch:async(draft:DispatchCampaignDraft)=>{
  try{createDispatchSetup(draft);}catch{
   void showFieldworkNotice('Invalid Dispatch setup',
    'Choose a supported agency, era and compatible campaign rules.');
   return false;
  }
  if(config.getCampaignInSlot('dispatch')&&!await confirmFieldworkAction({
   title:'Replace existing Dispatch campaign?',
   message:'This replaces only the Dispatch save. Export it to keep the existing team and operation history.',
   confirmLabel:'REPLACE DISPATCH',danger:true
  }))return null;
  const next=createDispatchCareerFromDraft(config.randomSeed(),draft);
  if(!config.replaceCampaignSlot(next,'dispatch')){
   void showFieldworkNotice('Save unavailable',
    'Dispatch campaign could not be saved. Other campaign saves were preserved.');
   return false;
  }
  showCampaignHome();return true;
 },
 exportDispatch:()=>{const c=config.getCampaignInSlot('dispatch');if(c)saveFile(c);},
 continueDispatch:()=>resumeSlot('dispatch'),
 showMenu:campaignMenu,
 exportSandbox:()=>{const c=config.getCampaignInSlot('sandbox');if(c)saveFile(c);},
 createSandbox:async(draft:CampaignCreationDraft)=>{
  const valid=validateCampaignDraft(draft);
  if(!valid.ok){void showFieldworkNotice('Invalid campaign',valid.error);return false;}
  if(config.getCampaignInSlot('sandbox')&&!await confirmFieldworkAction({
   title:'Replace Sandbox Campaign?',
   message:'This replaces the saved Sandbox Campaign. Export it first to keep your operators, equipment and history.',
   confirmLabel:'REPLACE SANDBOX',danger:true
  }))return null;
  const next=enableCampaignGearEconomy(newCampaign(valid.seed??config.randomSeed(),valid.rules,valid.name));
  if(!config.replaceCampaignSlot(next,'sandbox')){
   void showFieldworkNotice('Save unavailable',
    'Sandbox Campaign could not be saved. Existing saves were preserved.');
   return false;
  }
  showCampaignHome();return true;
 },
 quickPlay:()=>{void config.launchQuickPlay();},
 training:()=>config.launchTraining(),
 openReplayLibrary:()=>config.openReplayLibrary(),
 openCampaignReplay:id=>config.openCampaignReplay?.(id),
 openMenuStudio:()=>config.openMenuStudio(),
 chooseContract:(id,openingReadiness)=>{
  const previous=model.campaign;
  if(!previous||config.missionLoading())return;
  if(!campaignSquadPresent(previous)){
   void showFieldworkNotice('Squad incomplete','Assign fit or restricted-duty personnel, or remove unavailable members before accepting an assignment.');return;
  }
  const next=acceptContract(previous,id,openingReadiness);
  if(next===previous)return;
  if(config.carryMode==='unified'){
   const failure=campaignCarryPreflight(next);
   if(failure){void showFieldworkNotice('Equipment cannot fit',failure);return;}
  }
  model.campaign=next;
  if(!config.saveCampaign()){
   model.campaign=previous;
   void showFieldworkNotice('Save unavailable',
    'The contract was not accepted. Free up storage or export your campaign, then try again.');
   return;
  }
  deployCampaignContract();
 },
 resumeContract:()=>deployCampaignContract(),
 reconContract:id=>applyVisibleCampaignAction(c=>reconContract(c,id),
  'Mission reconnaissance upgraded'),
 researchThreat:id=>applyVisibleCampaignAction(c=>researchContractThreat(c,id),
  'Threat assessment upgraded'),
 buyAmmo:()=>applyVisibleCampaignAction(purchaseAmmo,'Ammunition replenished'),
 buyMedical:()=>applyVisibleCampaignAction(purchaseMedical,'Medical reserves replenished'),
 buyFlash:()=>applyVisibleCampaignAction(purchaseFlash,'Diversion supplies replenished'),
 buyWedges:()=>applyVisibleCampaignAction(c=>purchaseFieldStock(c,'wedges'),
  'Door wedges acquired'),
 buySmoke:()=>applyVisibleCampaignAction(c=>purchaseUtilityStock(c,'smoke'),'Smoke utility stock added'),
 buyFrag:()=>applyVisibleCampaignAction(c=>purchaseUtilityStock(c,'frag'),'Frag utility stock added'),
 buyCharge:()=>applyVisibleCampaignAction(c=>purchaseUtilityStock(c,'door-charge'),'Door utility stock added'),
 buyMarker:()=>applyVisibleCampaignAction(c=>purchaseUtilityStock(c,'chem-light'),'Chemlight stock added'),
 buyCuffs:()=>applyVisibleCampaignAction(c=>purchaseFieldStock(c,'cuffs'),
  'Restraint supplies acquired'),
 resupply:(id)=>applyVisibleCampaignAction(c=>resupplyOperator(c,id,config.carryMode),
  'Operator ammunition replenished'),
 resupplyMedical:(id)=>applyVisibleCampaignAction(c=>resupplyMedicalOperator(c,id),
  'Operator medical supplies replenished'),
 resupplySquad:()=>applyVisibleCampaignAction(c=>refillCampaignSquad(c,config.carryMode),
  'Squad inventory replenished from HQ stock'),
 resupplyField:(id)=>applyVisibleCampaignAction(
  c=>config.carryMode==='unified'?replenishCampaignFieldPieces(c,id,'unified').result:replenishCampaignFieldPieces(c,id).result,
  'Carried field equipment replenished from HQ'),
 standDown:async()=>{
  const campaign=model.campaign;if(!campaign||campaign.activeContractId)return;
  if(isOperationsCareer(campaign)){
   if(await confirmFieldworkAction({title:'Advance one campaign day?',message:'Personnel recover, expiring assignments are lost and the assignment board is refreshed. No operation is completed or rewarded.',confirmLabel:'ADVANCE ONE DAY'})&&model.campaign===campaign)applyVisibleCampaignAction(standDownCampaignDay,'One day elapsed · recovery and assignments updated');
   return;
  }
  const calendar=calendarProjection(campaign);
  const penalty=calendar.expiring.reduce((n,k)=>n+(responseTiming(k)==='immediate'?4:responseTiming(k)==='urgent'?2:0),0);
  if(!await confirmFieldworkAction({title:'Advance one duty day?',message:'Recovery advances and scheduled responses become available. '+(calendar.expiring.length?calendar.expiring.length+' assignment(s) will expire. ':'')+(penalty?'Up to '+penalty+' department standing lost. ':'')+'No operation is completed or rewarded.',confirmLabel:'ADVANCE ONE DAY'}))return;
  if(model.campaign!==campaign)return;
  applyVisibleCampaignAction(standDownCampaignDay,'One day elapsed · calendar and recovery updated');
 },
 recoveryBreak:async()=>{
  const before=model.campaign;if(!before)return;
  const q=quoteCareerRecoveryBreak(before);if(!q.days)return;
  const dayLabel=q.days===1?'1 duty day':q.days+' duty days';
  if(!await confirmFieldworkAction({title:'Advance '+dayLabel+' for recovery?',message:'Advance to day '+q.result.day+'. '+(q.ready?'At least one operator becomes deployable. ':'No operator cleared yet; review recovery again. ')+q.missed+' assignment(s) expire during this period, including new offers. Standing change: -'+q.standingLost+'. No operation, reward or evidence is credited.',confirmLabel:'ADVANCE '+q.days+' DAY'+(q.days===1?'':'S')}))return;
  if(model.campaign!==before)return;
  applyVisibleCampaignAction(c=>c===before?q.result:c,dayLabel+' elapsed · calendar and recovery updated');
 },
 deferResponse:id=>applyVisibleCampaignAction(c=>deferResponse(c,id),'Response scheduled for tomorrow · original deadline retained'),
 recallResponse:id=>applyVisibleCampaignAction(c=>recallResponse(c,id),'Response recalled for today'),
 transferResponse:async id=>{
  const before=model.campaign;const job=before?.contracts.find(k=>k.id===id);if(!before||!job)return;
  if(!await confirmFieldworkAction({title:'Transfer assignment?',message:'Another unit receives this assignment. No reward, intelligence, or field outcome is credited to your team. '+(responseTiming(job)==='immediate'&&calendarProjection(before).ready?'Emergency transfer costs 1 department standing.':''),confirmLabel:'TRANSFER ASSIGNMENT'}))return;
  if(model.campaign!==before)return;
  applyVisibleCampaignAction(c=>transferResponse(c,id),'Assignment transferred · service record retained');
 },
 reopenResponse:id=>applyVisibleCampaignAction(c=>reopenResponse(c,id),'Reopened planned follow-up · two-day response window'),
 treat:async(id)=>{
  const before=model.campaign;if(!before)return;
  if(before.rules?.template==='dispatch'&&!await confirmFieldworkAction({title:'Arrange follow-up care?',message:'90 CR in standard economy · reduces recovery by one day, once per injury episode. Does not erase lasting limitations.',confirmLabel:'ARRANGE CARE'}))return;
  if(model.campaign!==before)return;
  applyVisibleCampaignAction(c=>treatOperator(c,id),'Treatment completed · recovery time reduced');
 },
 recruit:(choice=0)=>applyVisibleCampaignAction(c=>hireRecruit(c,choice),'New operator joined the roster'),
 recruitAndAssign:(choice=0)=>applyVisibleCampaignAction(c=>recruitAndAssignDeploymentMember(c,choice),'New operator recruited and assigned to deployment'),
 assignSlot:(slot,id)=>applyVisibleCampaignAction(
  c=>assignOperatorToSlot(c,slot,id),'Assigned to slot '+(slot+1)),
 removeDeploymentMember:id=>applyVisibleCampaignAction(c=>removeDeploymentMember(c,id),'Operator returned to reserve'),
 enableGearEconomy:()=>applyVisibleCampaignAction(enableCampaignGearEconomy,'Equipment ownership enabled · current issue retained'),
 requestRequisition:(kind,id)=>applyVisibleCampaignAction(c=>requestCampaignRequisition(c,kind,id),'Request placed · paid once'),
 declineContinuation:id=>applyVisibleCampaignAction(c=>declineOperationalContinuation(c,id),'Optional continuation declined'),
 cancelRequisition:id=>applyVisibleCampaignAction(c=>cancelCampaignRequisition(c,id),'Pending request cancelled · refund returned'),
 serviceSquad:()=>applyVisibleCampaignAction(serviceCampaignSquad,'Available squad maintenance completed'),
 buyGearStock:id=>applyPaidGearAction(c=>buyCampaignGearStock(c,id),gearName(id)+' added to HQ stock',true),
 buyCatalogWeapon:(presetId)=>applyVisibleCampaignAction(
  c=>buyCatalogWeapon(c,presetId),(familyPreset(presetId)?.name??'Weapon')+' added to armory'),
 purchaseEquipCatalogWeapon:(id,presetId)=>applyVisibleCampaignAction(c=>purchaseAndEquipCatalogWeapon(c,id,presetId),'Weapon purchased and issued · refill ammunition'),
 equipCatalogWeapon:(id,serialId)=>applyVisibleCampaignAction(
  c=>equipCampaignCatalogWeapon(c,id,serialId),serialId==='primary-none'?'Primary returned to armory':'Owned weapon issued'),
 repairArmor:(id)=>applyVisibleCampaignAction(
  c=>repairCampaignArmor(c,id),'Operator armor repaired'),
 serviceWeapon:(id)=>applyVisibleCampaignAction(
  c=>serviceCampaignWeapon(c,id),'Weapon maintenance completed'),
 equipFieldInventory:(id,inventory)=>applyVisibleCampaignAction(
  c=>equipCampaignFieldInventory(c,id,inventory,config.carryMode),'Field equipment updated'),
 copyFieldInventory:(sourceId,targetId)=>applyVisibleCampaignAction(
  c=>copyCampaignFieldInventory(c,sourceId,targetId,config.carryMode),'Carried gadgets copied'),
 copyCarryLayout:(sourceId,targetId)=>applyVisibleCampaignAction(
  c=>copyCampaignCarryLayout(c,sourceId,targetId,config.carryMode),'Carry layout copied · positions only'),
 serviceShield:id=>applyVisibleCampaignAction(c=>serviceCampaignShield(c,id),'Shield serviced'),
 equipShield:(id,model)=>applyVisibleCampaignAction(c=>equipCampaignShield(c,id,model,config.carryMode),'Shield issue updated'),
 equipNightVision:(id,model)=>applyPaidGearAction(c=>equipCampaignNightVision(c,id,model,config.carryMode),'Night vision updated'),
 equipSecondary:(id,model)=>applyPaidGearAction(c=>equipCampaignSecondary(c,id,model,config.carryMode),'Sidearm issue updated'),
  equipSecondaryRecipe:(id,recipe)=>applyPaidGearAction(c=>applyCampaignSecondaryRecipe(c,id,recipe,config.carryMode),'Sidearm configuration updated'),
 setPrimaryRounds:(id,total)=>applyVisibleCampaignAction(c=>setCampaignPrimaryRounds(c,id,total,config.carryMode),'Primary ammunition updated'),
 setSecondaryRounds:(id,total)=>applyVisibleCampaignAction(c=>setCampaignSecondaryRounds(c,id,total,config.carryMode),'Secondary ammunition updated'),
 setMedicalQuantities:(id,desired)=>applyVisibleCampaignAction(c=>setCampaignMedicalQuantities(c,id,desired),'Medical supplies updated'),
 equipGear:(id,slot,itemId)=>applyPaidGearAction(
  c=>equipCampaignGear(c,id,slot,itemId,config.carryMode),'Operator equipment updated'),
 equipCarryGear:(id,slot,itemId)=>applyPaidGearAction(
  c=>equipCampaignCarryGear(c,id,slot,itemId,config.carryMode),'Carrying equipment updated'),
 undoCarryGear:(id,expected,before)=>applyPaidGearAction(
  c=>undoCampaignCarryGear(c,id,expected,before,config.carryMode),'Physical carry change undone'),
 equipWeaponPreset:(id,presetId)=>applyVisibleCampaignAction(
  c=>equipCampaignOwnedPreset(c,id,presetId),'Owned weapon model issued'),
 equipWeaponFamilyPart:(id,slot,partId)=>applyVisibleCampaignAction(
  c=>equipCampaignWeaponFamilyPart(c,id,slot,partId),'Weapon component updated'),
 equipAttachment:(id,slot,partId,acquire)=>applyVisibleCampaignAction(
  c=>acquire?purchaseAndEquipWeaponAttachment(c,id,slot,partId):
   equipCampaignWeaponAttachment(c,id,slot,partId),
  acquire?'Attachment acquired and equipped':'Weapon attachment updated'),
 moveMagazine:(id,magazineId,location)=>applyVisibleCampaignAction(
  c=>config.carryMode==='unified'?c:moveCampaignMagazine(c,id,magazineId,location),'Magazine placement updated'),
 saveKitPreset:(id,name)=>applyVisibleCampaignAction(
  c=>saveCampaignKitPreset(c,id,name),'Operator kit preset saved'),
 applyRoleRecipe:(id,role)=>applyPaidGearAction(c=>applyCampaignRoleRecipe(c,id,role,config.carryMode),'Equipment recipe applied'),
 applyKitPreset:(id,presetId)=>applyPaidGearAction(
  c=>applyCampaignKitPreset(c,id,presetId,config.carryMode),'Operator kit preset applied'),
 deleteKitPreset:(presetId)=>applyVisibleCampaignAction(
  c=>deleteCampaignKitPreset(c,presetId),'Operator kit preset deleted'),
 renameOperator:(id,callsign)=>applyVisibleCampaignAction(
  c=>renameCampaignOperator(c,id,callsign),'Operator callsign updated'),
 setOperatorColor:(id,color)=>applyVisibleCampaignAction(
  c=>setCampaignOperatorColor(c,id,color),'Operator identification color updated'),
 cycleAppearance:(id)=>applyVisibleCampaignAction(
  c=>cycleCampaignAppearance(c,id),'Operator appearance updated'),
 setWardrobe:(id,look)=>applyVisibleCampaignAction(
  c=>setCampaignWardrobe(c,id,look),'Operator wardrobe updated'),
 openStudio:(id)=>config.openStudio(id),
 tryStudioEquipment:(id,fallback)=>config.tryStudioEquipment?.(id,fallback)??false,
 openArsenal:(id)=>{void config.openArsenal(id);},
 exportSave:()=>{if(model.campaign)saveFile(model.campaign);},
 retire:(id)=>{
  if(!model.campaign||!window.confirm('Retire this operator from active service? Their career record will remain.'))return;
  applyVisibleCampaignAction(c=>retireOperator(c,id),'Operator retired from active service');
 },
 importSave:(raw,slot)=>{
  if(config.getMode()!=='menu'&&config.getMode()!=='home')return;
  const next=importCampaign(raw);
  if(!next){void showFieldworkNotice('Invalid import','This is not a valid Fieldwork campaign save.');return;}
  if(!campaignMatchesSlot(next,slot)){
   void showFieldworkNotice('Save belongs to another mode',
    'Import this save into its matching campaign slot.');return;
  }
  if(config.getCampaignInSlot(slot)&&!window.confirm(
   'Replace the '+slot+' campaign save with this import? Export the current save first if needed.'))return;
  if(!config.replaceCampaignSlot(next,slot)){
   void showFieldworkNotice('Import not saved','Storage is unavailable. Existing campaign data was preserved.');
   return;
  }
  showCampaignHome();
 }
});
function showCampaignHome(){
 if(!model.campaign)return;
 preGoPrep.setAvailable(false);
 deployedIncident=null;
 model.mode='home';campaignScreen.home(model.campaign,config.getCampaignSlot());
}
function deployCampaignContract(){
 const career=model.campaign;
 if(!career?.activeContractId||config.missionLoading())return;
 const originMode=model.mode;
 if(!campaignSquadPresent(career)){
  void showFieldworkNotice('Squad incomplete',
   'Unavailable personnel cannot deploy. Assign fit or medically cleared restricted-duty personnel, or reduce the deployment team.');
  showCampaignHome();return;
 }
 if(config.carryMode==='unified'){
  const failure=campaignCarryPreflight(career);
  if(failure){void showFieldworkNotice('Equipment cannot fit',failure);showCampaignHome();return;}
 }
 preGoPrep.close();
 const job=career.contracts.find(k=>k.id===career.activeContractId);
 if(!job)return;
 let recoveryUnavailable=false;
 campaignScreen.root.inert=true;
 void config.loadCampaignMission({
  title:job.title,
  prepare:()=>{
   // Nothing should replace a different career if navigation won the first paint.
   if(model.campaign!==career||model.mode!==originMode)return false;
   model.mode='mission';
   const deployment=campaignDeploymentSettings(career,job);
   model.intel=deployment.intel;
   model.scale=deployment.scale;
   config.siteSize.textContent='MAP SIZE · '+model.scale.toUpperCase();
   config.resetContract(job);
   if(job.recoveryOperatorId&&
      !installMissingPersonRecovery(config.getSession(),job.recoveryOperatorId,
       career.operators.find(o=>o.id===job.recoveryOperatorId)?.appearanceSeed)){
    recoveryUnavailable=true;
    throw new Error('Missing person recovery staging failed');
   }
   setObjectiveIntelLevel(config.getSession(),contractObjectiveIntel(job));
   // Capture AFTER reset: the reset pathway invalidates prior mission state.
   deployedIncident=deployedDispatchIncident(model.campaign,job.id);
   return true;
  },
  enter:()=>{
   campaignScreen.hide();
   preGoPrep.setAvailable(true);
   config.showBriefing();
  },
  onError:error=>{
   console.error('[Campaign] Unable to create deployment',error);
   campaignScreen.root.inert=false;
   showCampaignHome();
   void showFieldworkNotice(recoveryUnavailable?'Recovery mission unavailable':'Deployment unavailable',
    recoveryUnavailable?'Unable to establish a transportable casualty at this site.':
     'Unable to establish safe staging for this assignment. The committed assignment is retained; no operation has been recorded.');
  }
 }).finally(()=>{campaignScreen.root.inert=false;});
}
function returnAfterCampaignMission(){
 if(model.mode==='mission'&&(config.getSession().phase==='won'||config.getSession().phase==='lost')){
  showCampaignHome();
  if(model.campaign)campaignScreen.showCareerDevelopments(model.campaign);
  return true;
 }
 return false;
}
backButton.addEventListener('click',()=>{
 if(config.missionLoading())return;
 if(model.mode==='mission'&&config.getSession().phase==='running')return;
 if(returnAfterCampaignMission())return;
 if(model.campaign)showCampaignHome();
 else campaignMenu();
});

 return {screen:campaignScreen,operationHistory,recordCompletedOperation,
   getIncident:currentIncident,syncExtractionPrompt,
   resetOutcome:()=>{recordedOperation=null;},showHome:showCampaignHome,showMenu:campaignMenu,
   deployContract:deployCampaignContract,
   returnAfterMission:returnAfterCampaignMission};
}

/** Validate assigned personnel before accepting a contract or replacing a session. */
export function campaignCarryPreflight(campaign:CampaignState):string|null{
 for(const id of campaign.squadIds){
  const m=campaign.operators.find(o=>o.id===id);if(!m)continue;
  try{captureDeploymentInventory({...m,carryMode:'unified'});}
  catch(error){return m.callsign+' · '+(error instanceof Error?error.message:String(error));}
 }
 return null;
}
