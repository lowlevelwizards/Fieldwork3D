import {priorityDepartureText,priorityDepartureMet} from './breach-late-phase.ts';
import {pointInExtraction} from './breach-extraction-zone.ts';
/** Pure mission briefing, status copy and After Action assessment.
 * Reads authoritative Session evidence; does not mutate the simulation or
 * replay. Isolated from frame/render state to keep reporting truthful.
 */
import {equipmentUseReceipts} from './equipment-use-receipts.ts';
import type {Session} from './breach-game.ts';
import {team,enemies} from './breach-session-selectors.ts';
import {operationBrief,assessOperation,HOLD_OBJECTIVE_SECONDS,type OperationKind} from './breach-operations.ts';
import {casualtyCondition,stabilizationSummary} from './breach-casualty-status.ts';
import {attributableCivilianHarm} from './breach-civilian-harm.ts';
import {assessDispatchForce} from './dispatch-force-review.ts';
import {captureVitalStatus} from './breach-capture-vitals.ts';
import {deriveOperationOutcome,deployedTeam,sceneHandoverBlocker,sceneSecurityAssessment,squadLeftAtSite,confirmableSquadDeparture} from './breach-operation-outcomes.ts';
import {verifiedMissingPersonRecovery} from './breach-missing-recovery.ts';
import {optionalIntelRecovered} from './breach-optional-intel.ts';


export function operationBriefing(s:Session){
  const brief=operationBrief(s.missionType);
  return { ...brief,
    ...(s.missionType==='rescue'&&s.civilians.some(c=>c.rescueTarget)?
      {condition:'Locate the person and arrange safe transport or an escort. A frightened person may need reassurance.'}:{}),
    ...(s.manualCloseout&&!s.missingRecoveryTargetId?{extraction:'Secure the scene and hand over to support.'}:
      s.squadExtractionRequired?{extraction:'Bring the whole squad to extraction. Carry or drag casualties out, or confirm that you are leaving them behind.'}:{}),
    building:s.site?.archetype?.toUpperCase()??'UNSPECIFIED SITE',
    layout:s.intel.mode==='floor-plan'&&s.site?
      s.site.roomCount+' DOCUMENTED ROOMS':'INTERIOR NOT FULLY CHARTED',
    squad:team(s).length,
  };
}
// This is reporting, not an exit authorization. Only show moving-person
// position when it is tied to a current friendly custody owner.
function extractionProgress(s:Session):string|null{
 const atExit=(p:{x:number;y:number})=>pointInExtraction(p,s.scenario.extract);
 const live=team(s).filter(a=>a.health>0);
 if(s.missionType==='intel'){
  if(s.primaryIntelDelivered)return 'INTEL EXTRACTED · ACCOUNT FOR SQUAD';
  const courier=live.find(a=>a.id===s.intelCarrierId);
  if(courier)return atExit(courier.p)?'INTEL CARRIER AT EXIT · COMPLETE EXTRACTION':'INTEL CARRIER MUST REACH EXIT · DOCUMENTS RECOVERED';
  if(s.extractedOperators?.some(a=>a.id===s.intelCarrierId&&a.health>0))return 'INTEL EXTRACTED · ACCOUNT FOR REMAINING SQUAD';
  return 'INTEL CARRIER UNAVAILABLE · CHECK SQUAD';
 }
 if(s.missionType==='rescue'){
  if(s.extractedCivilians?.some(c=>c.rescueTarget))return 'RESCUE PERSON EXTRACTED · ACCOUNT FOR SQUAD';
  const person=s.civilians.find(c=>c.rescueTarget);
  const owner=live.find(a=>person?
   (person.following===a.id&&s.rescue?.following===a.id)||
   (person.carriedById===a.id&&a.carryingId===person.id):
   s.rescue?.following===a.id);
  const position=person?.p??s.rescue?.p;
  if(!owner||!position)return 'PERSON FOUND · ASSIGN ESCORT OR TRANSPORT';
  if(atExit(owner.p)&&!atExit(position))return 'ESCORT AT EXIT · PERSON STILL OUTSIDE EXIT';
  if(atExit(owner.p)&&atExit(position))return 'PERSON AND ESCORT AT EXIT · COMPLETE EXTRACTION';
  return 'PERSON IN CUSTODY · REACH EXIT TOGETHER';
 }
 if(s.missionType==='capture'){
  if(s.extractedSuspects?.some(a=>a.id===s.captureTarget))return 'CAPTIVE EXTRACTED · ACCOUNT FOR SQUAD';
  const person=s.operators.find(a=>a.side==='red'&&a.id===s.captureTarget);
  // Without linked friendly custody, do not publish a target's live location
  // or clinical status. A nearby actor can still satisfy the actual exit gate.
  const owner=person&&live.find(a=>
   (person.carriedById===a.id&&a.carryingId===person.id)||
   (person.escortLeaderId===a.id&&person.restrained===true));
  if(!person||!owner)return 'LIVING CAPTIVE REQUIRED · TREAT IF BLEEDING · ESCORT/DRAG/CARRY';
  if(atExit(owner.p)&&!atExit(person.p))return 'ESCORT AT EXIT · CAPTIVE STILL OUTSIDE EXIT';
  if(atExit(owner.p)&&atExit(person.p))return 'CAPTIVE AND ESCORT AT EXIT · VERIFY EXTRACTION';
  return 'CAPTIVE IN CUSTODY · TREAT IF BLEEDING · REACH EXIT TOGETHER';
 }
 return null;
}
export function missionText(s:Session){
 if(s.site?.training)return 'TRAINING · '+s.site.name+' · PRACTICE';
  if(s.phase==='won')return s.handoverCompleted?(s.handoverUnresolvedThreats?'COMPLETE — INCOMPLETE SCENE SECURITY':'COMPLETE — SCENE HANDED OVER'):'COMPLETE — OPERATION SUCCESS';
  if(s.phase==='lost')return s.withdrawalCompleted?
    (s.extractedCivilians?.some(c=>c.rescueTarget)||s.extractedSuspects?.some(a=>a.id===s.captureTarget)||s.primaryIntelDelivered?'SQUAD WITHDRAWN · OBJECTIVE DELIVERED':
     !s.squadExtractionRequired&&s.mission==='extract'||s.mission==='done'?'SQUAD WITHDRAWN · OBJECTIVE SECURED':
     s.squadExtractionRequired&&s.missionType==='rescue'?'SQUAD WITHDRAWN · RESCUE NOT COMPLETED':'SQUAD WITHDRAWN · OBJECTIVE INCOMPLETE'):'MISSION FAILED';
  if(s.handoverRequested)return 'HANDOVER REQUESTED · AWAITING CONFIRMATION';
  if(confirmableSquadDeparture(s).some(a=>!s.departureAcknowledgedIds?.includes(a.id)))
    return 'SQUAD AT EXIT · RECOVER OPERATORS OR CONFIRM DEPARTURE';
  if(s.withdrawalRequested){
    const mobile=s.operators.filter(a=>a.side==='blue'&&a.health>0);
    const atExit=mobile.filter(a=>pointInExtraction(a.p,s.scenario.extract)).length;
    const archived=s.extractedOperators??[];
    const exited=archived.filter(a=>a.health>0).length;
    const evacuated=archived.filter(a=>a.health<=0&&a.deathAt==null).length;
    return 'WITHDRAWAL · '+atExit+'/'+mobile.length+' MOBILE AT EXIT'+
      (exited?' · '+exited+' EXTRACTED':'')+(evacuated?' · '+evacuated+(evacuated===1?' CASUALTY EVACUATED':' CASUALTIES EVACUATED'):'');
  }
  if(s.missingRecoveryTargetId)return s.missingRecoveryHandoff?'MISSING OPERATOR EVACUATED · EXTRACT SQUAD':
    'RECOVER MISSING OPERATOR · DRAG OR CARRY TO EXTRACTION';
  if(s.squadExtractionRequired&&s.mission==='clear'){
    if(s.missionType==='intel')return 'LOCATE THE INTELLIGENCE PACKAGE';
    if(s.missionType==='rescue')return 'LOCATE THE DESIGNATED PERSON';
    if(s.missionType==='hold')return 'REACH THE HOLD POSITION';
  }
  if(s.mission==='clear')return s.missionType==='capture'?
    'TAKE TARGET ALIVE · RESTRAIN OR TREAT IF DOWN':
    'CLEAR HOSTILES • SECURE OBJECTIVE';
  if(s.mission==='secure')return s.missionType==='hold'?
    'HOLD OBJECTIVE • '+Math.floor(s.holdTime)+'/'+HOLD_OBJECTIVE_SECONDS+' SECONDS':
    s.missionType==='rescue'?(s.squadExtractionRequired?'FIND PERSON · SECURE OR ASSIST':'REACH PERSON IN TARGET ROOM'):
    s.missionType==='intel'?'REACH AND RECOVER INTELLIGENCE':
    s.missionType==='capture'?
      'SECURE TARGET · CHECK VITALS · TREAT IF BLEEDING':
    'SECURE OBJECTIVE';
  if(s.manualCloseout&&s.mission==='extract'&&!s.missingRecoveryTargetId){
    const blocker=sceneHandoverBlocker(s,true);
    if(blocker)return 'OBJECTIVE SECURED · '+blocker;
    return 'OBJECTIVE SECURED · '+(sceneSecurityAssessment(s).surveyed?'KNOWN AREAS SURVEYED':'SECURITY UNCONFIRMED')+' · HANDOVER AVAILABLE';
  }
  if(s.squadExtractionRequired){
    const outside=squadLeftAtSite(s);
    return (extractionProgress(s)??'EXTRACT SQUAD')+
      (outside.length?' · '+outside.length+' STILL IN FIELD':'')+priorityDepartureText(s);
  }
  return (extractionProgress(s)??'RETURN TO EXTRACTION OUTSIDE')+priorityDepartureText(s);
}
export function debrief(s:Session){
  const own=deployedTeam(s);
  const equipmentUse=equipmentUseReceipts(s.battleEvents,new Set(own.map(a=>a.id)));
  const operationOutcome=deriveOperationOutcome(s);
  const missingPersonRecovery=verifiedMissingPersonRecovery(s);
  const recoveredIntel=optionalIntelRecovered(s);
  const casualties=own.filter(a=>a.health<=0).length;
  const casualtyCare=stabilizationSummary(own);
  const evacuated=operationOutcome.evacuatedCasualtyIds;
  const shots=own.reduce((t,a)=>t+a.shots,0);
  const hits=own.reduce((t,a)=>t+a.hits,0);
  const target=enemies(s).find(e=>e.id===s.captureTarget)??s.extractedSuspects?.find(e=>e.id===s.captureTarget);
  const captureVitals=target?captureVitalStatus(target):'unverified';
  const captureDelivered=!!s.extractedSuspects?.some(a=>a.id===s.captureTarget);
  const captureDisposition=s.missionType!=='capture'?'not-applicable':
    captureDelivered?'extracted':s.phase==='won'&&s.captureSecured?
      (s.handoverCompleted?'handed-over':'extracted'):
      s.captureSecured?'secured-not-extracted':'not-secured';
  const captureOutcome=s.missionType!=='capture'?'not-applicable':
    captureVitals==='deceased'?'deceased':
    (captureDelivered||s.phase==='won'&&s.captureSecured)?captureVitals:
    s.captureSecured?'secured-not-extracted':
    captureVitals==='unverified'?'unverified':'not-secured';
  const allCivilians=[...new Map([...s.civilians,...(s.extractedCivilians??[])].map(c=>[c.id,c])).values()];
  const rescuePerson=allCivilians.find(c=>c.rescueTarget);
  const rescueStatus=!rescuePerson?'none':
    s.mission!=='done'&&!s.extractedCivilians?.some(c=>c.rescueTarget)?'not-extracted':
    rescuePerson.health<=0?'incapacitated':
    rescuePerson.injuryStage>0?'injured':'healthy';
  const rescueDisposition=s.extractedCivilians?.some(c=>c.rescueTarget)?'extracted':
    !s.rescue&&!rescuePerson?'none':
    s.phase!=='won'||s.mission!=='done'?'not-extracted':
    s.handoverCompleted?'handed-over':'extracted';
  const civilianInjured=allCivilians.filter(c=>c.health>0&&
    c.injuryStage>0).length;
  const civilianDown=allCivilians.filter(c=>c.health<=0).length;
  // Retrospective outcome categories reflect final AUTHORITATIVE civilian
  // states. SECURE is not RESTRAIN, and escorting remains a separate action.
  // Counts do not change score/mission completion or live fog disclosure.
  const civilianContact={
    frightened:allCivilians.filter(c=>c.health>0&&
      ['attentive','startled','frozen','fleeing','hiding'].includes(c.state)).length,
    secured:allCivilians.filter(c=>c.health>0&&
      c.state==='compliant'&&c.restrained!==true).length,
    restrained:allCivilians.filter(c=>c.health>0&&
      c.restrained===true).length,
    escorted:allCivilians.filter(c=>c.health>0&&c.state==='escorted'&&c.restrained!==true).length
  };
  const attributable=attributableCivilianHarm(s.civilianHarmEvents);
  // Retrospective only: the reviewer never feeds AI, fog, or score rules.
  const forceReview=assessDispatchForce(s.civilianHarmEvents,s.battleEvents,s.civilianNearMissShotIds);
  // Count distinct physical evidence and current custody, not UI commands.
  const allSuspects=[...new Map([...enemies(s),...(s.extractedSuspects??[])].map(e=>[e.id,e])).values()];
  const extractedSuspectIds=new Set((s.extractedSuspects??[]).map(e=>e.id));
  if(s.missionType==='capture'&&s.phase==='won'&&s.captureSecured&&!s.handoverCompleted&&s.captureTarget)
    extractedSuspectIds.add(s.captureTarget);
  const ownIds=new Set(own.map(a=>a.id)),suspectIds=new Set(allSuspects.map(e=>e.id));
  const securedWeaponIds=new Set((s.droppedFirearms??[]).filter(w=>
    w.status==='secured'&&!w.temporaryPlacement&&suspectIds.has(w.originOwnerId??w.ownerId)&&
    w.securedById&&ownIds.has(w.securedById)).map(w=>w.physicalId??String(w.id)));
  const interventionCounts={
    weaponsSecured:securedWeaponIds.size,
    suspectsRestrained:allSuspects.filter(e=>e.restrained&&captureVitalStatus(e)!=='deceased').length,
    personsStabilized:[...own,...allSuspects].filter(a=>
      captureVitalStatus(a)!=='deceased'&&a.medical.wounds.some(w=>w.stabilized)&&
      !a.medical.wounds.some(w=>w.bleeding>0&&!w.stabilized)).length,
    suspectsExtracted:extractedSuspectIds.size,
    casualtiesEvacuated:evacuated.length,
    intelligenceRecovered:recoveredIntel.length
  };
  // Retained event metadata records observed completed care and restrained-subject impacts, not safe-opportunity judgments.
  const restrainedImpacts=new Set<number>(),careEpisodes=new Map<string,number>();
  for(const event of s.battleEvents){
   const impact=event.meta?.conductImpact;if(impact?.restrainedSuspect)restrainedImpacts.add(impact.shotId);
   const care=event.meta?.careTiming;if(care&&event.meta?.targetId&&event.meta.contributorId&&own.some(a=>a.id===event.meta!.contributorId)&&Number.isFinite(care.elapsed)){
    const key=event.meta.targetId+'|'+care.woundId;if(!careEpisodes.has(key))careEpisodes.set(key,care.elapsed);
   }
  }
  const conductTiming={restrainedSuspectImpacts:restrainedImpacts.size,careEpisodes:careEpisodes.size,promptCareEpisodes:[...careEpisodes.values()].filter(t=>t<=30).length};
  // Score only mutually exclusive terminal squad outcomes. Handover is
  // legitimate medical custody; old non-squad-extraction play does not
  // invent MIA status for otherwise mobile operators.
  const missingIds=new Set(s.squadExtractionRequired?operationOutcome.leftBehindOperatorIds:[]);
  const recoveredDown=own.filter(a=>a.health<=0&&a.deathAt==null&&
    (s.handoverCompleted||evacuated.includes(a.id)));
  const recoveredDownIds=new Set(recoveredDown.map(a=>a.id));
  const wounded=own.filter(a=>a.health>0&&a.deathAt==null&&!missingIds.has(a.id)&&a.medical.wounds.length>0);
  const optionalCustody=allSuspects.filter(a=>a.id!==s.captureTarget&&
    captureVitalStatus(a)!=='deceased'&&a.restrained&&!extractedSuspectIds.has(a.id));
  const optionalExtracted=allSuspects.filter(a=>a.id!==s.captureTarget&&
    captureVitalStatus(a)!=='deceased'&&extractedSuspectIds.has(a.id));
  const extraCivilians=allCivilians.filter(c=>!c.rescueTarget&&c.health>0&&c.deathAt==null&&
    (s.extractedCivilians?.some(x=>x.id===c.id)||s.handoverCompleted&&c.restrained!==true&&
      (c.state==='compliant'||c.state==='escorted')));
  const assessment=assessOperation({
    assessmentVersion:3,
    priorityDeparture:priorityDepartureMet(s)&&squadLeftAtSite(s).length===0,
    missingOperators:missingIds.size,
    deceasedOperators:own.filter(a=>a.deathAt!=null).length,
    unrecoveredCasualties:own.filter(a=>a.health<=0&&a.deathAt==null&&!missingIds.has(a.id)&&!recoveredDownIds.has(a.id)).length,
    lightlyWounded:wounded.filter(a=>a.medical.wounds.every(w=>w.severity<2)).length,
    heavilyWounded:wounded.filter(a=>a.medical.wounds.some(w=>w.severity>=2)).length,
    optionalSuspectsRestrained:optionalCustody.length,
    optionalSuspectsExtracted:optionalExtracted.length,
    optionalCiviliansRecovered:extraCivilians.length,
    ...(rescuePerson?{rescuedPersonCondition:rescuePerson.deathAt!=null?'deceased':
       rescuePerson.health<=0?'incapacitated':rescuePerson.injuryStage>0?'injured':'healthy'} as const:{}),
    restrainedSuspectImpacts:conductTiming.restrainedSuspectImpacts,
    unsecuredSurrenders:allSuspects.filter(e=>e.health>0&&e.surrendered&&!e.restrained&&!extractedSuspectIds.has(e.id)).length,
    outcome:s.phase==='won'?'success':'failure',
    disposition:operationOutcome.disposition,
    handover:s.handoverCompleted,dispatch:s.manualCloseout,
    evacuatedCasualties:recoveredDown.length,
    recoveredIntel:recoveredIntel.length,
    weaponsSecured:interventionCounts.weaponsSecured,
    kind:s.missionType as OperationKind,
    elapsed:Math.floor(s.seconds),casualties,teamSize:own.length,
    shots,hits,objective:operationOutcome.objectiveSecured,
    captureOutcome:s.missionType==='capture'?captureOutcome:undefined,
    civilianInjured,civilianDown,
    civilianPlayerInjured:attributable.injured,
    civilianPlayerDown:attributable.down,
    civilianNearMisses:forceReview.blueCivilianNearMisses,
    handoverUnresolvedThreats:s.handoverUnresolvedThreats,
    untreatedHandoverDeaths:s.handoverCare?.filter(r=>r.outcome==='died-before-care').length??0,
    extracted:operationOutcome.extractedOperatorIds.length,
  },true);
  return {result:s.phase,operationOutcome,interventionCounts,conductTiming,
    ...(equipmentUse.length?{equipmentUse}:{}),
    ...(own.some(a=>a.shieldState)?{shieldProtection:own.flatMap(a=>a.shieldState?[{id:a.id,name:a.name,model:a.shieldState.issue.model,condition:a.shieldState.issue.condition,mode:a.shieldState.mode}]:[])}:{}),
    suspectCloseout:{restrained:interventionCounts.suspectsRestrained,extracted:interventionCounts.suspectsExtracted,
      incapacitated:allSuspects.filter(e=>e.health<=0&&captureVitalStatus(e)!=='deceased').length,deceased:allSuspects.filter(e=>captureVitalStatus(e)==='deceased').length,
      unsecuredSurrenders:allSuspects.filter(e=>e.health>0&&e.surrendered&&!e.restrained).length,
      critical:allSuspects.filter(e=>captureVitalStatus(e)==='critical').length},
    handoverCare:s.handoverCare??[],
    handoverCompleted:!!s.handoverCompleted,
    handoverUnresolvedThreats:s.handoverUnresolvedThreats??0,
    handedOverPersonnel:s.handoverCompleted?s.operators.filter(a=>a.side==='blue'&&a.deathAt==null).length:0,
    missingPersonRecovery,
    optionalIntel:{total:s.optionalIntel?.length??0,
      discovered:s.optionalIntel?.filter(i=>i.discovered).length??0,
      collected:s.optionalIntel?.filter(i=>i.collectedBy!==null).length??0,
      recovered:recoveredIntel.length,
      itemIds:recoveredIntel.map(i=>i.id)},
    time:Math.floor(s.seconds),casualties,
    stabilizedCasualties:casualtyCare.stabilized,
    criticalCasualties:casualtyCare.critical,
    deceasedCasualties:casualtyCare.deceased,
    evacuatedCasualties:evacuated,
    shots,hits,civilianInjured,civilianDown,rescueStatus,
    civilianContact,rescueDisposition,civilianTotal:allCivilians.length,
    civilianProtected:allCivilians.filter(c=>c.health>0&&(c.state==='compliant'||c.state==='escorted'||c.restrained===true||s.extractedCivilians?.some(x=>x.id===c.id))).length,
    civilianDeceased:allCivilians.filter(c=>c.deathAt!=null).length,
    civilianExtracted:s.extractedCivilians?.length??0,
    personnelCustody:{
      suspectEscorted:allSuspects.filter(e=>e.health>0&&e.surrendered&&!!e.escortLeaderId&&!extractedSuspectIds.has(e.id)).length,
      suspectEscortedUnrestrained:allSuspects.filter(e=>e.health>0&&e.surrendered&&!!e.escortLeaderId&&!e.restrained&&!extractedSuspectIds.has(e.id)).length,
      suspectSearched:allSuspects.filter(e=>e.suspectSearched).length,
      civilianEscortedRestrained:allCivilians.filter(c=>c.health>0&&c.state==='escorted'&&c.restrained).length,
      civilianTransported:allCivilians.filter(c=>!!c.carriedById).length
    },
    civilianPlayerInjured:attributable.injured,
    civilianPlayerDown:attributable.down,
    kills:own.reduce((t,a)=>t+a.kills,0),
    pauses:s.timesPaused,variant:s.scenario.name,
    objective:operationOutcome.objectiveSecured,
    type:s.missionType,
    grade:assessment.grade,score:assessment.score,
    scoreComponents:assessment.scoreComponents,
    forceReview,
    accuracy:assessment.accuracy,survived:assessment.survived,
    squad:own.map(a=>({id:a.id,name:a.name,
      survived:a.health>0,injury:a.injuryStage,
      condition:casualtyCondition(a.health,a.injuryStage,a.medical,a.deathAt),
      fired:a.shots,hits:a.hits})),
    captureSecured:s.captureSecured,
    captureVitals,captureOutcome,captureDisposition,
    captureDeathAt:target?.deathAt??null,
    captureDownedAt:target?.downedAt??null,
    rescueExtracted:rescueDisposition==='extracted',
    intelCarrier:s.intelCarrierId};
}
