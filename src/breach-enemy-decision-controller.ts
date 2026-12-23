import {defenderReactiveAreaResponse,recordReportedReactiveArea} from './breach-reactive-area.ts';
import {fireCorrectionStopReason,correctionMotorClear,cancelFireCorrection}
 from './breach-fire-recovery-policy.ts';
import {safetyBodyFor} from './breach-friendly-safety-volume.ts';
import {sessionWorldGeometry,type SessionWorldGeometry} from './breach-world-context.ts';
/** Roadmap 2 / Stage 9 — authoritative enemy AI decisions and report delivery.
 * Only enemy observation evidence can produce an AI contact. All navigation,
 * shot clearance, cover and events still use the game's physical authority.
 * Preserve evaluation order, reaction latency and seeded random behavior.
 */
import type {Session,TeamActor} from './breach-game.ts';
import {roomContainsPoint} from './worldgen/room-footprint.ts';
import {windowCoveringsBlockSight} from './breach-window-covering-optics.ts';
import {doorBlocksSightRay,type Pt,OPERATOR_RADIUS,doorCenter} from './breach-core.ts';
import {targetAngle,angleDifference,length} from './breach-plan.ts';
import {rotate} from './breach-order-lifecycle.ts';
import type {BattleEvent} from './breach-combat.ts';
import {encounterReactionDelay,encounterReactionPhase} from './breach-encounter-readiness.ts';
import {doorWouldStrikeActors} from './breach-door.ts';
import {releasePrivacyLockOnOpen} from './breach-door-security.ts';
import {doorInteraction} from './breach-interactions.ts';
import {weaponClearance} from './breach-weapon-clearance.ts';
import {effectiveAimHeight,effectiveEyeHeight} from './breach-cover-height.ts';
import {assessFireLane} from './breach-fire-safety.ts';
import {chooseDefense,chooseFiringDefense,watchPoint,suspectedApproach,probeInvestigationRoute} from './breach-defense.ts';
import {scanEnemyVisualEvidence} from './breach-ai-visual-evidence.ts';
import {scanEnemySoundEvidence} from './breach-ai-acoustic-perception.ts';
import {npcSoundResponse,isRoutineNpcSound,quietNpcOrientationSeconds,quietNpcInspectionOutcome} from './breach-ai-identity.ts';
import {pendingNpcSoundFor,freshNpcReport,selectNpcReport,npcReportDisposition,NPC_REPORT_LIFETIME} from './breach-npc-evidence-lifecycle.ts';
import {observeSuspicion,exhaustSuspicionSearch} from './breach-ai-suspicion.ts';
import {bestBelief,addObservation,freshEvidenceAt} from './breach-awareness.ts';
import {reconcileEnemyIntent,reconcileEnemyPosture} from './breach-ai-reconciliation.ts';
import {chooseCombatAction,rememberedAreaResponse} from './breach-ai-combat.ts';
import {npcAreaResponseProfile} from './breach-ai-pressure-policy.ts';
import {shouldSeekHoldCover} from './breach-ai-tactical-response.ts';
import {reportToListener} from './breach-communication.ts';
import {missionGroupResponse} from './breach-ai-coordination.ts';
import {stableCoordination,renewCoordinationUntil} from './breach-ai-team-commitment.ts';
import {coverMoveDeadline,coverMoveCommitted,defensiveTravelState} from './breach-ai-position-commitment.ts';
import {searchCandidates} from './breach-ai-search.ts';
import {actionableSound,investigationTempo,stalledInvestigationAction} from './breach-ai-investigation.ts';
import {routineDwellSeconds,contextualRoutineDwell,ambientStationary,individualRoutineDwell} from './breach-ai-routine-dwell.ts';
import {pressureAdvanceOpportunity} from './breach-ai-initiative.ts';
import {captureTargetMayWithdraw,missionObjectiveResponse,objectiveAttentionSeconds,objectiveInspectionDeadline,witnessedObjectiveCompletion,renewObjectivePressure,rememberObjectiveWitness,rememberObjectiveProximity,observeObjectiveDeparture,personallyWitnessedObjectiveNotice,receiveObjectiveNotice} from './breach-ai-mission-response.ts';
import {retreatDoorClosureEligible,routineDoorClosureEligible,contestedDoorChoice} from './breach-ai-door-response.ts';
import {noteNpcActivity,noteNpcElectiveWork,noteNpcJob} from './breach-npc-activity-diagnostics.ts';
import {retireNpcAmbientRoute,maintainNpcConversation} from './breach-npc-routine-state.ts';
import {routineFailurePause} from './breach-ai-routine-dwell.ts';
import {updateNpcAmbientLight} from './breach-npc-ambient-light.ts';
import {AiWorkScheduler} from './breach-ai-work-scheduler.ts';
import {localFixtureObservation} from './breach-ai-contextual-observation.ts';
import {enemyPeersByGroup} from './breach-ai-morale.ts';
import {encounterDoctrine} from './breach-ai-doctrine.ts';
import {activeCombatant} from './breach-suspect-operational-state.ts';
import {aiSiteIndex,connectedAreaCenters,groupObservationProposals,alternateObservationProposals,alternateObservationRouteAllowed,routeDoorsUsable} from './breach-ai-site-index.ts';
import {clearNpcSearch,clearNpcCoordination,commitNpcWithdrawal,attemptNpcWithdrawal,commitNpcJob as commitJob,maintainNpcJob as maintainJob,finishNpcJob as finishJob,
 markNpcJobAction,resetNpcJobSettling,settleNpcJob,retryNpcJob,transitionNpcJob,releaseNpcDoorReaction} from './breach-ai-task-state.ts';
import {recentlyChecked,rememberChecked,canRecordInspection,inspectionEvidenceEpoch,resumeInspectionCursor,type InspectionProbeCursor} from './breach-ai-search-memory.ts';

/** The authoritative simulation owns the motor, shot/geometry, visibility and
 * event ports. The AI owns observation response, tactical commitments and
 * delivery of genuinely audible warnings. It does not advance the clock.
 */
export type EnemyDecisionPorts={
 approach:(actor:TeamActor,to:Pt,dt:number,session:Session,speedScale?:number)=>unknown;
 cachedEnemyRoute:(session:Session,from:Pt,to:Pt,physicalDoors?:boolean)=>Pt[];
 requestClearFireStep:(session:Session,actor:TeamActor,target:TeamActor,kind:'muzzle'|'friendly')=>boolean;
 inSight:(observer:TeamActor,subject:TeamActor,session:Session)=>boolean;
 enemies:(session:Session)=>TeamActor[];
 hear:(session:Session,p:Pt,radius:number,kind:string)=>void;
 battleEvent:(session:Session,kind:BattleEvent['kind'],actor:TeamActor|null,p:Pt,message:string)=>void;
};
const d=(a:Pt,b:Pt)=>length(a,b);
const clone=(p:Pt):Pt=>({...p});
const angle=(a:Pt,b:Pt)=>targetAngle(a,b);

/** Construct once per game module, not once per frame. Simulation-local
 * work budgets are keyed by Session and cannot bleed into another round.
 */
export function createEnemyDecisionController(ports:EnemyDecisionPorts){
 const {approach,cachedEnemyRoute,requestClearFireStep,inSight,
   enemies,hear,battleEvent}=ports;
 const aiSchedulers=new WeakMap<Session,AiWorkScheduler>();
function electiveAiWork(s:Session,a:TeamActor,kind:string):boolean{
  let scheduler=aiSchedulers.get(s);
  if(!scheduler){
    scheduler=new AiWorkScheduler(2,
      s.operators.filter(actor=>actor.side==='red').map(actor=>actor.id));
    aiSchedulers.set(s,scheduler);
  }
  const allowed=scheduler.allow(a.id,kind,Math.round(s.seconds*60));
  noteNpcElectiveWork(s,a,allowed);
  return allowed;
}

function defensivePosition(a:TeamActor,from:Pt,s:Session,purpose:'observe'|'shelter'='observe'):Pt|null{
  const others=enemies(s).map(other=>({id:other.id,p:other.p,
    health:other.health,defense:activeCombatant(other)?other.defense:null,posture:other.posture}));
  const world=sessionWorldGeometry(s);
  const local=chooseDefense(a.p,from,s.doors,others,a.id,{purpose},world);
  // A cautious actor need not pace around the current room when a nearby
  // authored room offers shelter. At most one extra cached route per
  // eligible decision; otherwise retain the ordinary local cover option.
  if(s.npcRoomChanges!==false&&purpose==='shelter'&&a.personality==='cautious'&&
     electiveAiWork(s,a,'withdrawal-room')){
    const candidate=connectedAreaCenters(aiSiteIndex(world,s.doors),a.p,1)
      .find(p=>d(p,a.p)>35&&d(p,from)>d(a.p,from)+25&&d(p,a.p)<210&&
        world.passable(p)&&world.staticWallBlocksRay({a:from,b:p})&&
        others.every(peer=>peer.id===a.id||peer.health<=0||d(peer.defense??peer.p,p)>30));
    if(candidate){
      const route=cachedEnemyRoute(s,a.p,candidate);
      if(route.length&&routeDoorsUsable(a.p,route,s.doors))return candidate;
    }
  }
  return local;
}
/** Commit once for new evidence; use the ordinary cover motor and expiry. */
function commitApproachWatch(s:Session,a:TeamActor,estimate:Pt,world:SessionWorldGeometry):void{
  a.watch=suspectedApproach(a.p,estimate,s.doors,world);
  const defenders=enemies(s).filter(activeCombatant);
  a.defense=chooseDefense(a.p,a.watch,s.doors,defenders,a.id,
    {requireFiringLane:true,requireCover:true},world);
  a.alert='cover';a.nav=[];a.retreatPoint=null;
  a.defenseUntil=a.defense?coverMoveDeadline(s.seconds,d(a.p,a.defense)):s.seconds+3;
}
/** Firing reposition differs from a safe withdrawal. It must actually
 * expose a legal muzzle lane to the confirmed visible opponent. */
function firingPosition(a:TeamActor,target:TeamActor,s:Session):Pt|null{
  const others=enemies(s).map(other=>({id:other.id,p:other.p,
    health:other.health,defense:other.defense,posture:other.posture}));
  return chooseFiringDefense(a.p,target.p,s.doors,others,a.id,
    effectiveAimHeight(target),sessionWorldGeometry(s));
}
// Resume elective route probes across work slots, never a separate clock.
 const pendingInvestigation=new WeakMap<TeamActor,InspectionProbeCursor>();
 function probeInvestigation(s:Session,a:TeamActor,target:Pt,
   mode:'approach'|'expand'){
   const world=sessionWorldGeometry(s),revision=world.revision;
   const prior=pendingInvestigation.get(a);
   const cursor=resumeInspectionCursor(prior,a.intent,a.p,target,revision,mode);
   const result=probeInvestigationRoute(a.p,target,cursor,4,
      (from,to)=>cachedEnemyRoute(s,from,to),p=>world.passable(p));
   if(result.kind==='pending')pendingInvestigation.set(a,{
     origin:clone(a.p),target:clone(target),revision,mode,cursor:result.cursor,job:a.intent
   });
   else pendingInvestigation.delete(a);
   return result;
 }
// Only sampled when choosing a watch or arriving at a routine stop.
function exteriorWatch(s:Session,p:Pt,world:SessionWorldGeometry):Pt|null{
 if(!s.site||!s.windows.length||s.site.rooms.some(room=>roomContainsPoint(room,p)))return null;
 let best:Pt|null=null,range=130;
 for(const w of s.windows){
   const distance=d(p,w);
   if(w.interior||w.treatment==='boarded'||distance>=range||distance<1||
      (w.sillHeight??14)>=32||(w.headHeight??42)<=32)continue;
   const beyond={x:w.x+(w.x-p.x)*6/distance,y:w.y+(w.y-p.y)*6/distance};
   const ray={a:p,b:beyond};
   if(!s.site.rooms.some(room=>roomContainsPoint(room,beyond))||
      world.staticWallBlocksRay(ray)||doorBlocksSightRay(s.doors,ray)||
      windowCoveringsBlockSight(s,p,beyond,32))continue;
   best=beyond;range=distance;
 }
 return best;
}
function enemyDecisions(s:Session,a:TeamActor,dt:number){
  const x=a.p.x,y=a.p.y,heading=a.heading,doorAt=a.lastDoorAt,priorAttempts=a.recoveryAttempts;
  executeDecision(s,a,dt);
  const job=a.intent;if(!job||job.outcome)return;
  if(!activeCombatant(a)){finishJob(s,a,'interrupted','unavailable');return;}
  if(a.flashUntil>s.seconds){resetNpcJobSettling(a);return;}
  if(a.recoveryAttempts>priorAttempts){noteNpcJob(s,a,'route-rejected');noteNpcJob(s,a,'route-retry');}
  if(job.firstActionAt===undefined&&(Math.hypot(a.p.x-x,a.p.y-y)>.05||
      Math.abs(angleDifference(heading,a.heading))>.005||doorAt!==a.lastDoorAt||job.kind==='engage'&&a.lastShotAt>=job.chosenAt||
      job.kind==='hold'&&a.watch&&Math.abs(angleDifference(a.heading,angle(a.p,a.watch)))<.18)){
    markNpcJobAction(s,a);
  }
  if(job.kind==='engage'&&a.lastShotAt>=job.chosenAt){finishJob(s,a,'completed','engaged confirmed contact');return;}
  if(!a.coordinationPending&&(job.kind==='hold'||job.kind==='routine'&&!a.encounterRoutine?.length&&a.alert==='idle')&&a.watch&&!a.enemyDoorReaction&&a.flashUntil<=s.seconds&&(!a.defense||d(a.p,a.defense)<=10)&&
      a.velocity<10&&Math.abs(angleDifference(a.heading,angle(a.p,a.watch)))<.18){
    settleNpcJob(s,a,true);
  }else resetNpcJobSettling(a);
}
// Objective duty is assigned at the start. The player-facing objective
// point can follow a courier or person later; never read that moving truth
// to refresh a guard’s urgency.
const objectiveDutyPosts=new WeakMap<Session,Pt>();
function assignedObjectiveFor(s:Session):Pt{
 let assignedObjective=objectiveDutyPosts.get(s);
 if(!assignedObjective){assignedObjective=clone(s.scenario.objective);objectiveDutyPosts.set(s,assignedObjective);}
 return assignedObjective;
}
function executeDecision(s:Session,a:TeamActor,dt:number){
 const world=sessionWorldGeometry(s);
 const assignedObjective=assignedObjectiveFor(s);
  updateNpcAmbientLight(s,a);
  if(!activeCombatant(a)){noteNpcActivity(s,a,'unavailable');return;}
  noteNpcActivity(s,a,'decision');
  if(!a.intent)commitJob(s,a,'routine','authored post or routine');
  if(a.coordinationRole&&s.seconds>=a.coordinationUntil){
    if(a.intent?.kind==='relocate'){
      transitionNpcJob(s,a,'hold','coordination expired',{},
        {outcome:'failed',reason:'coordination lease expired'});
    }
    clearNpcCoordination(a,true);
  }
  const priorRole=a.coordinationRole;
  // Sound events expire quickly. The optional muzzle-clearance early return
  // must not consume away an actionable noise before the guard can react.
  const newlyHeard=scanEnemySoundEvidence(s,a);
  const strongest=pendingNpcSoundFor(s.seconds,a.suspicion.searchExhaustedAt,
    a.pendingNpcSound,newlyHeard,a.npcIdentity);
  a.pendingNpcSound=undefined;
  if(!freshNpcReport(a.pendingNpcReport,s.seconds,a.suspicion.searchExhaustedAt))
    a.pendingNpcReport=undefined;
  // A physical action already in progress has priority over choosing
  // another task. Keep recent evidence for the first free decision tick.
  if(a.flashUntil>s.seconds||a.traversal){
    if(a.encounterActivity==='talking')maintainNpcConversation(s,a);
    if(strongest)a.pendingNpcSound=strongest;
    if(releaseNpcDoorReaction(s,a)){
      transitionNpcJob(s,a,'hold','resume after physical interruption',{},
        {outcome:'interrupted',reason:'physical interruption'});
    }
    if(a.flashUntil>s.seconds){a.velocity=0;a.aim=0;return;}
    if(a.traversal)approach(a,a.nav.at(-1)??a.traversal.landing,dt,s);return;
  }
  const withdrawal=a.pendingNpcWithdrawal;
  if(withdrawal){
    a.pendingNpcWithdrawal=undefined;
    if(s.seconds-withdrawal.at<=3&&attemptNpcWithdrawal(a,s.seconds,
      ()=>defensivePosition(a,withdrawal.threat,s,'shelter'))==='committed'){
      pendingInvestigation.delete(a);cancelFireCorrection(a);
      a.combatChoice='withdraw';commitJob(s,a,'withdraw',withdrawal.reason+' withdrawal',true);
    }
  }
  const noiseDisposition=strongest?
    npcSoundResponse(strongest.kind,strongest.intensity,a.npcIdentity):'ignore';
  const activeSearch=a.alert==='investigating'?(a.searchOrigin??a.contact):null;
  const sameHeldArea=!!strongest&&a.alert==='cover'&&!!a.heard&&
    d(a.heard,strongest.estimate)<=Math.max(45,Math.min(110,strongest.uncertainty+25))&&
    s.seconds-a.lastNoiseAt<8;
  const freshAlarm=!!strongest&&!sameHeldArea&&actionableSound(noiseDisposition,strongest.estimate,strongest.uncertainty,activeSearch);
  if(sameHeldArea&&strongest&&(noiseDisposition==='alarm'||noiseDisposition==='investigate'))
    a.lastNoiseAt=Math.max(a.lastNoiseAt,strongest.at);
  if(a.npcRoutineV2&&(freshAlarm||a.contacted||a.contact||a.alert!=='idle'&&a.alert!=='suspicious'))retireNpcAmbientRoute(a,s.seconds);
  // The same local clearance motor is available to red and blue, but
  // never outranks a defensive withdrawal or interrupts a timed traversal.
  if(a.fireRetreatTarget){
    const goal=a.fireRetreatTarget;
    if(fireCorrectionStopReason(a,s.seconds,!!freshAlarm)||
       d(a.p,goal)<((a.fireRetreatPosture||a.fireRetreatReason==='forward') ? .9 : 3)||
       !correctionMotorClear(a,goal,s,world)){
      cancelFireCorrection(a);
    }else{
      approach(a,goal,dt,s,.64);
      return;
    }
  }
  maintainNpcConversation(s,a);
  if(!a.watch){
    const quietOccupant=s.site?.encounter?.careerBand!==undefined&&a.encounterRole==='occupant'&&
      !a.contacted&&!a.contact&&a.alert==='idle'&&
      (a.encounterActivity==='idle'||a.encounterActivity==='inspecting');
    const modernInspection=s.site?.encounter?.ambientLife===1&&a.encounterActivity==='inspecting'?
      localFixtureObservation(a.p,world.cover,s.site?.rooms??[],true):null;
    a.watch=modernInspection??exteriorWatch(s,a.p,world)??(a.encounterActivity==='inspecting'?
      localFixtureObservation(a.p,world.cover,s.site?.rooms??[]):null)??
      (quietOccupant?localFixtureObservation(a.p,world.cover,s.site?.rooms??[])??watchPoint(a.p,s.doors,world):
        watchPoint(a.p,s.doors,world));
  }
  const visible=scanEnemyVisualEvidence(s,a,dt,inSight);
  if(visible.length){
    // The objective location is already assigned geography for these roles.
    // A pickup can only increase urgency if the actual contributor is
    // personally observed at that position at the recorded game event.
    // A personally witnessed objective participant may later be seen
    // departing that location, even after leaving the original post's
    // vicinity. This is not knowledge of their extraction destination.
    if(a.objectivePressure?.witness&&a.objectivePressure.until>s.seconds){
      const subject=visible.find(b=>b.id===a.objectivePressure?.witness?.contributorId);
      if(subject)a.objectivePressure=observeObjectiveDeparture(a.objectivePressure,s.seconds,subject,a.npcIdentity?.motivation);
    }
    const objective=assignedObjective;
    const postDistance=d(a.p,objective);
    if(postDistance<=140&&
       (a.encounterRole==='sentry'||a.encounterRole==='reserve'||a.encounterRole==='leader')&&
       (s.missionType==='intel'||s.missionType==='rescue'||s.missionType==='capture')){
      for(const subject of visible){
        const evidenceDistance=d(subject.p,objective);
        if(evidenceDistance>140)continue;
        const witnessedCompletion=witnessedObjectiveCompletion(s.battleEvents,s.seconds,subject);
        const lease=objectiveAttentionSeconds({
          mission:s.missionType,role:a.encounterRole,distanceToPost:postDistance,
          distanceOfEvidenceToPost:evidenceDistance,credibleEvidence:true,witnessedCompletion});
        if(lease>0){
          a.objectivePressure=renewObjectivePressure(a.objectivePressure,s.seconds,lease,witnessedCompletion,a.npcIdentity?.motivation);
          if(witnessedCompletion)a.objectivePressure=rememberObjectiveWitness(a.objectivePressure,subject);
          else a.objectivePressure=rememberObjectiveProximity(a.objectivePressure,subject,objective);
        }
      }
    }
  }
  if(visible.length){if(a.npcRoutineV2)retireNpcAmbientRoute(a,s.seconds);noteNpcActivity(s,a,'interrupted');}
  // Arrival in shelter is a completed withdrawal, not permission to walk
  // back when its old evidence decays. Reassess on new meaningful evidence.
  if(s.npcRoomChanges!==false&&a.npcShelterUntil!==undefined){
    if(visible.length||freshAlarm||a.suppression>=.65||a.alert==='retreat'||
       s.seconds>=a.npcShelterUntil&&a.pendingNpcReport){
      a.npcShelterUntil=undefined;
      a.withdrawRetryAt=undefined;
    }else{
      a.pendingNpcReport=undefined;a.nav=[];a.velocity=0;
      a.alert='cover';a.combatChoice='hold';a.defense=clone(a.p);
      maintainJob(s,a,'hold','remain at shelter');
      if(a.watch)rotate(a,angle(a.p,a.watch),dt,s,'attention','npc');
      reconcileEnemyPosture(s,a,visible);
      return;
    }
  }
  // A guard on the other side of a window can have confirmed sight but
  // an unusable short-stock muzzle. Try the same small backstep available
  // to blue BEFORE normal cover doctrine decides to hold fire forever.
  if(visible.length&&a.velocity<10&&a.magazine>0&&
     (a.encounterReactionUntil??0)<=s.seconds&&
     a.alert!=='retreat'&&!a.fireRetreatTarget){
    const target=visible[0],yaw=angle(a.p,target.p);
    if(Math.abs(angleDifference(a.heading,yaw))<.90){
      const check=weaponClearance({
        x:a.p.x,z:a.p.y,heading:a.heading,weaponYaw:yaw,
        weapon:a.weapon,weaponConfiguration:a.weaponConfiguration,equipment:a.equipment,
        aim:a.aim,posture:a.posture,coverStanceDrop:a.coverStanceDrop??0,velocity:0,recoil:a.recoil,
        threatRange:d(a.p,target.p)
      },s.doors,world.cover,world.walls);
      if(check.blocked&&
         (check.blocker==='wall'||check.blocker==='cover')&&
         requestClearFireStep(s,a,target,'muzzle'))return;
    }
  }
  // A faint noise can turn a head without becoming an indefinitely
  // actionable contact. Do not replace it with a psychic search target.
  if(!visible.length&&!a.contacted&&a.alert==='suspicious'&&a.heard){
    // Continue collecting physical evidence while orienting. Only an
    // actually heard NEW event interrupts this head-turn, not distant
    // hidden gunfire or a globally visible noise event.
    if(s.seconds<a.alertUntil&&!freshAlarm&&!a.pendingNpcReport){
      a.velocity=0;rotate(a,angle(a.p,a.heard),dt,s,'attention','npc');return;
    }
    if(s.seconds>=a.alertUntil)transitionNpcJob(s,a,'routine','resume post or routine',{alert:'idle',heard:null},{outcome:'completed',reason:'orientation elapsed'});
  }
  // Delivery only records evidence and a proposed role. The live owner
  // accepts it after local perception and physical constraints are known.
  const proposal=a.pendingNpcReport;
  if(proposal){
    const disposition=npcReportDisposition(a,proposal,s.seconds,visible.length>0,freshAlarm);
    if(disposition!=='defer')a.pendingNpcReport=undefined;
    if(disposition==='accept'){
      a.lastNoiseAt=Math.max(a.lastNoiseAt,proposal.at);
      const localAttention=objectiveAttentionSeconds({
        mission:s.missionType,role:a.encounterRole,
        distanceToPost:d(a.p,assignedObjective),
        distanceOfEvidenceToPost:d(proposal.estimate,assignedObjective),
        credibleEvidence:true});
      if(localAttention>0)a.objectivePressure=renewObjectivePressure(a.objectivePressure,s.seconds,localAttention,false,a.npcIdentity?.motivation);
      pendingInvestigation.delete(a);clearNpcSearch(a);
      a.coordinationRole=proposal.role;a.coordinationReportId=proposal.id;
      const group=s.site?.encounter?.groups.find(g=>g.id===a.encounterGroupId);
      a.coordinationUntil=renewCoordinationUntil(s.seconds,a.coordinationUntil,
        proposal.role,proposal.uncertainty,encounterDoctrine(group),a.npcIdentity);
      const covering=proposal.role==='watch'||proposal.role==='support';
      a.coordinationPending=covering;a.coordinationOwnsDefense=false;
      transitionNpcJob(s,a,covering?'hold':'investigate','heard local warning',{
        heard:clone(proposal.estimate),contact:clone(proposal.estimate),
        contacted:true,watch:clone(proposal.estimate),alert:covering?'cover':'investigating',
        defense:null,nav:[]
      });
    }
  }
  if(reconcileEnemyIntent(s,a,visible.length))pendingInvestigation.delete(a);
  if(a.alert==='idle'&&!visible.length&&!freshAlarm)maintainJob(s,a,'routine','resume routine');
  if(visible.length||freshAlarm||a.contacted||a.contact||a.alert!=='idle'&&a.alert!=='suspicious'){
    if(a.npcRoutineV2)retireNpcAmbientRoute(a,s.seconds);
    noteNpcActivity(s,a,'interrupted');
  }
  if(visible.length){
    if(a.coordinationRole)clearNpcCoordination(a,true);
    pendingInvestigation.delete(a);
    clearNpcSearch(a);
    // Only the closest confirmed visible threat is consumed downstream.
    // Preserve first-in-order tie behavior without sorting every contact.
    let nearest=0,bestDistance=Infinity;
    for(let i=0;i<visible.length;i++){
      const dx=visible[i].p.x-a.p.x,dy=visible[i].p.y-a.p.y;
      const distanceSq=dx*dx+dy*dy;
      if(distanceSq<bestDistance){bestDistance=distanceSq;nearest=i;}
    }
    if(nearest!==0)[visible[0],visible[nearest]]=[visible[nearest],visible[0]];
    const b=visible[0];
    // A fresh surprise first makes the defender orient. The observed target
    // may update WATCH, but no cover sprint or radio report happens before
    // they register contact. Firing remains gated through READY.
    if(a.alert!=='retreat'&&encounterReactionPhase(s.seconds,a.encounterReactionStartedAt,
        a.encounterReactionUntil)==='orient'){
      maintainJob(s,a,'orient','confirmed contact reaction');
      a.contact=clone(b.p);a.watch=clone(b.p);
      a.contacted=true;a.alert='suspicious';a.velocity=0;
      rotate(a,angle(a.p,b.p),dt,s,'attention','npc');return;
    }
    a.contact=clone(b.p);a.alertUntil=s.seconds+3;a.contacted=true;
    if(s.seconds-a.lastReportAt>5){
      const objectiveNotice=personallyWitnessedObjectiveNotice(a.objectivePressure,s.seconds,b.id);
      s.reports.push({id:s.nextReportId++,senderId:a.id,at:s.seconds,
        origin:clone(a.p),estimate:clone(b.p),uncertainty:35,deliveredTo:[],
        ...(objectiveNotice?{objectiveNotice}:{})});
      if(s.reports.length>16)s.reports.shift();
      a.lastReportAt=s.seconds;
      hear(s,a.p,220,'warning');
      battleEvent(s,'intel',a,a.p,a.name+' WARNED NEARBY DEFENDERS');
    }
    a.watch=clone(b.p);
    // Reaction to direct fire follows actual suppression/morale thresholds;
    // high pressure alone no longer forces every personality to sprint.
    // Any cover movement remains physically verified by the motor below.
    // An eye-level contact may be behind solid cover at muzzle height.
    // Reposition to an actual firing lane instead of staring at it while
    // repeatedly attempting blocked shots. Reposition has a cooldown.
    // Contact-only evidence. Keep the identical friendly safety volumes,
    // but avoid a filter array plus a second map allocation.
    const friends:ReturnType<typeof safetyBodyFor>[]=[];
    for(const ally of enemies(s))
      if(ally!==a&&ally.health>0)friends.push(safetyBodyFor(ally));
    const lane=assessFireLane(a.p,effectiveEyeHeight(a),
      b.p,effectiveAimHeight(b),world.cover,world.walls,s.doors,friends);
    a.combatChoice=a.alert==='retreat'?'withdraw':chooseCombatAction({visible:true,remembered:true,
      laneClear:lane.blocker==='clear',ammunition:a.magazine,
      suppression:a.suppression,morale:a.morale,temperament:a.personality});
    if(a.combatChoice==='withdraw'&&a.alert!=='retreat'&&s.seconds>=(a.withdrawRetryAt??0)){
      if(attemptNpcWithdrawal(a,s.seconds,()=>defensivePosition(a,b.p,s,'shelter'),11,true)==='committed')
        pendingInvestigation.delete(a);
    }
    if(a.combatChoice==='hold'&&a.alert!=='retreat'){
      // HOLD is not permission to repeatedly cancel and replan movement.
      // Keep an already chosen position; if none exists, request a new
      // physically validated cover spot only on a bounded cooldown.
      if(a.alert!=='cover'&&!a.defense)a.nav=[];
      a.alert='cover';
      if(shouldSeekHoldCover(a.combatChoice,!!a.defense,
           s.seconds,a.defenseUntil)){
        const safe=defensivePosition(a,b.p,s,'shelter');
        a.defenseUntil=s.seconds+2.5;
        if(safe&&d(safe,a.p)>15){
          a.defense=safe;a.nav=[];
          a.defenseUntil=coverMoveDeadline(s.seconds,d(a.p,safe));
        }
      }
    }
    const committed=coverMoveCommitted(a.alert==='cover'&&!!a.defense,
      a.defense?d(a.p,a.defense):0,s.seconds,a.defenseUntil);
    let nearbyAllies=0;
    if(a.combatChoice==='engage')
      for(const ally of enemies(s))
        if(ally!==a&&activeCombatant(ally)&&
           ally.encounterGroupId===a.encounterGroupId&&
           (ally.p.x-a.p.x)**2+(ally.p.y-a.p.y)**2<150*150)
          nearbyAllies++;
    const initiative=a.combatChoice==='engage'&&
      pressureAdvanceOpportunity({
        personality:a.personality,directSight:true,
        clearFireLane:lane.blocker==='clear',range:d(a.p,b.p),
        suppression:a.suppression,morale:a.morale,
        nearbyAllies,
        secondsSinceLastMove:s.seconds-a.lastFireRepositionAt
      });
    if((a.combatChoice==='reposition'||initiative)&&
      a.alert!=='retreat'&&!committed&&
      s.seconds-a.lastFireRepositionAt>(initiative?6:2.6)){
      const candidate=firingPosition(a,b,s);
      a.lastFireRepositionAt=s.seconds;
      // An aggressive advance must actually shorten the distance to a
      // directly seen contact. The candidate's firearm lane and motor
      // path have already passed the existing physical validation.
      const closesDistance=candidate&&
        d(candidate,b.p)<d(a.p,b.p)-18;
      if(candidate&&d(candidate,a.p)>15&&
         (!initiative||closesDistance)){
        a.defense=candidate;a.alert='cover';a.nav=[];
        a.defenseUntil=coverMoveDeadline(s.seconds,d(a.p,candidate));
      }
    }
    const maneuvering=coverMoveCommitted(a.alert==='cover'&&!!a.defense,
      a.defense?d(a.p,a.defense):0,s.seconds,a.defenseUntil);
    if(a.alert!=='retreat'&&!maneuvering&&
       a.combatChoice!=='hold'&&a.combatChoice!=='withdraw'){
      a.alert='engaging';if(a.nav.length)a.nav=[];
    }
    maintainJob(s,a,a.alert==='retreat'?'withdraw':a.alert==='cover'?'hold':'engage',
      a.alert==='retreat'?'danger withdrawal':a.alert==='cover'?'contact cover':'confirmed contact');
  }else if(s.seconds>a.alertUntil&&a.alert!=='idle'&&
    a.alert!=='retreat'&&a.alert!=='cover'&&a.alert!=='investigating'){
    // This is the entry to investigation, not an update to its destination.
    // Running it during an existing search overwrote the committed route
    // target with an older hearing estimate on each no-contact frame.
    transitionNpcJob(s,a,'investigate','contact lost',{
      alert:'investigating',contact:a.heard??a.contact
    });
  }
  reconcileEnemyPosture(s,a,visible);
  if(strongest&&noiseDisposition==='orient'&&!visible.length&&
     !a.contacted&&a.alert==='idle'){
    transitionNpcJob(s,a,'orient','weak local sound',{
      heard:clone(strongest.estimate),alert:'suspicious',velocity:0
    });
    a.alertUntil=s.seconds+(a.encounterRole==='occupant'&&isRoutineNpcSound(strongest.kind)?
      quietNpcOrientationSeconds(a.npcIdentity):1.15);
    rotate(a,angle(a.p,strongest.estimate),dt,s,'attention','npc');
    return;
  }
  if(strongest&&freshAlarm&&(!a.encounterGroupId||noiseDisposition==='alarm')&&
     a.encounterReactionUntil===Number.POSITIVE_INFINITY){
    a.encounterReactionStartedAt=s.seconds;
    a.encounterReactionUntil=s.seconds+encounterReactionDelay(
      a.encounterReadiness??'attentive',a.id,0,a.encounterGroupId?a.npcIdentity?.competence:undefined);
  }
  if(strongest&&freshAlarm&&!visible.length&&a.alert!=='retreat'&&
     (!(a.coordinationRole&&s.seconds<a.coordinationUntil)||noiseDisposition==='alarm')){
    if(a.coordinationRole)clearNpcCoordination(a,true);
    // Only genuinely heard alarms can produce an uncertain local warning.
    // One reported event per sound; speech is audible, not squad-wide magic.
    if(noiseDisposition==='alarm'&&a.encounterGroupId&&
       s.seconds-a.lastReportAt>5&&
       !s.reports.some(r=>r.source==='auditory'&&r.sourceEventId===strongest.id)&&
       enemies(s).some(other=>other!==a&&other.health>0&&
         other.encounterGroupId===a.encounterGroupId&&d(a.p,other.p)<220)){
      s.reports.push({id:s.nextReportId++,senderId:a.id,at:s.seconds,
        origin:clone(a.p),estimate:clone(strongest.estimate),
        uncertainty:strongest.uncertainty+18,deliveredTo:[],
        source:'auditory',sourceEventId:strongest.id});
      if(s.reports.length>16)s.reports.shift();
      a.lastReportAt=s.seconds;
      hear(s,a.p,190,'warning');
      battleEvent(s,'intel',a,a.p,a.name+' REPORTED A SUSPICIOUS NOISE');
    }
    a.lastNoiseAt=Math.max(a.lastNoiseAt,strongest.at);
    const heard=strongest.estimate;
    a.heard=heard;a.contact=heard;a.watch=clone(heard);
    pendingInvestigation.delete(a);
    clearNpcSearch(a);
    a.defense=null;a.nav=[];
    a.alertUntil=s.seconds+(a.personality==='aggressor'?.5:1.4);
    a.contacted=true;
    const localAttention=objectiveAttentionSeconds({
      mission:s.missionType,role:a.encounterRole,
      distanceToPost:d(a.p,assignedObjective),
      distanceOfEvidenceToPost:d(heard,assignedObjective),
      credibleEvidence:noiseDisposition==='alarm'||noiseDisposition==='investigate'
    });
    if(localAttention>0)a.objectivePressure=renewObjectivePressure(a.objectivePressure,s.seconds,localAttention,false,a.npcIdentity?.motivation);
    const objectiveResponse=missionObjectiveResponse({
      mission:s.missionType,role:a.encounterRole,
      distanceToPost:d(a.p,assignedObjective),
      distanceOfEvidenceToPost:d(heard,assignedObjective),
      heardActionableEvidence:noiseDisposition==='alarm'||
        noiseDisposition==='investigate',
      directSight:visible.length>0,suppression:a.suppression,
      motivation:a.encounterGroupId?a.npcIdentity?.motivation:undefined
    });
    const needsCover=a.personality==='cautious'||
      (a.personality==='guard'&&a.morale<.65)||
      (a.encounterGroupId&&a.npcIdentity?.motivation==='survive'&&noiseDisposition==='alarm'&&a.morale<.72);
    if(objectiveResponse==='hold-post'){
      // Objective position is assigned mission geography, not enemy intel.
      a.defense=defensivePosition(a,heard,s);
      a.alert='cover';a.nav=[];a.retreatPoint=null;
      a.defenseUntil=s.seconds+4;
    }else if(objectiveResponse==='observe-approach'){
      // Stay near the assigned person/area, watching the heard approach.
      a.alert='cover';a.nav=[];a.defense=null;a.retreatPoint=null;
      a.defenseUntil=s.seconds+3;
    }else if(!needsCover&&noiseDisposition==='alarm'&&a.personality!=='aggressor'&&
       a.encounterRole!=='investigator'&&a.encounterRole!=='target'&&
       (a.personality==='guard'||a.encounterRole==='sentry'||
        a.encounterRole==='lookout'||a.encounterReadiness==='prepared')){
      commitApproachWatch(s,a,heard,world);
    }else if(needsCover){
      const safe=defensivePosition(a,heard,s,'shelter');
      if(safe)commitNpcWithdrawal(a,safe,s.seconds);
      else{a.alert='cover';a.nav=[];}
    }else a.alert='investigating';
    const benignInspection=a.encounterRole==='occupant'&&a.alert==='investigating'&&
      noiseDisposition==='investigate'&&isRoutineNpcSound(strongest.kind);
    commitJob(s,a,a.retreatPoint?'withdraw':a.alert==='cover'?'hold':'investigate',
      benignInspection?'routine disturbance':'credible local disturbance',true);
    rotate(a,angle(a.p,a.watch??heard),dt,s,'attention','npc');
  }
  // The designated capture target has a different *purpose*, not secret
  // knowledge. Only real direct sight or its own recent audible warning
  // can provoke a move toward an already physically validated safe point.
  const threatEstimate=visible[0]?.p??(
    a.suspicion.stage==='alerted'?(a.heard??a.contact):null);
  const heardAlarm=a.lastNoiseAt>=0&&
    s.seconds-a.lastNoiseAt<6&&a.suspicion.stage==='alerted';
  const designatedTarget=s.missionType==='capture'&&a.id===s.captureTarget;
  // The first locally perceived credible cue owns this grace clock,
  // not repeated sight updates that can refresh the suspicion timestamp.
  if(designatedTarget){
    if(visible.length>0||heardAlarm)a.captureAlertSince??=s.seconds;
    else if(a.suspicion.stage!=='alerted')a.captureAlertSince=undefined;
  }
  if(captureTargetMayWithdraw({
    mission:s.missionType,role:designatedTarget?'target':a.encounterRole,
    confirmedSight:visible.length>0,heardAlarm,
    hasEstimate:!!threatEstimate,
    isAlreadyWithdrawing:a.alert==='retreat',
    secondsSinceAttempt:s.seconds-a.lastMissionEvadeAt,
    alertedFor:designatedTarget?s.seconds-(a.captureAlertSince??s.seconds):undefined,
    motivation:a.encounterGroupId?a.npcIdentity?.motivation:undefined
  })&&threatEstimate){
    a.lastMissionEvadeAt=s.seconds;
    const safe=defensivePosition(a,threatEstimate,s,'shelter');
    if(safe&&d(safe,a.p)>15&&
       d(safe,threatEstimate)>d(a.p,threatEstimate)+15){
      pendingInvestigation.delete(a);
      commitNpcWithdrawal(a,safe,s.seconds);
      a.combatChoice='withdraw';commitJob(s,a,'withdraw','capture target withdrawal');
    }
  }
  // IR5: finite environmental action lease. Confirmed contact or a retreat
  // preempts the lease; the actual hinge remains the only collision owner.
  const reaction=a.enemyDoorReaction;
  if(reaction){
    const door=s.doors.find(d=>d.id===reaction.doorId);
    const expired=visible.length>0||s.seconds>=reaction.until||
      a.alert==='retreat'||!door||
      reaction.kind==='brace'&&door.heldBy!==a.id;
    if(expired){
      const lostDoor=!door||reaction.kind==='brace'&&door.heldBy!==a.id;
      if(door?.heldBy===a.id)door.heldBy=null;
      a.enemyDoorReaction=undefined;
      if(a.intent?.reason==='door brace'||a.intent?.reason==='brief existing door response'){
        transitionNpcJob(s,a,a.alert==='retreat'?'withdraw':a.alert==='investigating'?'investigate':a.alert==='engaging'?'engage':'hold',
          'resume after door action',{},
          {outcome:visible.length||a.alert==='retreat'?'interrupted':lostDoor?'failed':'completed',reason:'door action lease ended'});
      }
    }else{
      a.velocity=0;rotate(a,angle(a.p,reaction.point),dt,s,'physical','npc');
      if(reaction.kind==='brace')a.aim=0;
      return;
    }
  }
  if(strongest&&freshAlarm&&!visible.length&&a.alert!=='retreat'&&!a.retreatPoint&&
     !a.traversal&&!a.traversalPending&&!a.squeeze&&!a.carryingId&&
     (a.encounterReactionUntil??0)<=s.seconds){
    const selected=contestedDoorChoice(a.p,s.doors,strongest,{
      personality:a.personality,identity:a.npcIdentity,morale:a.morale,
      suppression:a.suppression,ammunition:a.magazine,now:s.seconds,
      lastResponseAt:a.lastEnemyDoorResponseAt??-100,activeRole:priorRole});
    if(selected){
      const {door,choice}=selected,point=doorCenter(door);
      const profile=npcAreaResponseProfile(a.personality,a.npcIdentity,priorRole);
      a.lastEnemyDoorResponseAt=s.seconds;
      const allowed=(action:'hold'|'open')=>doorInteraction({
        target:door,actorId:a.id,actorPosition:a.p,action}).allowed;
      if(choice==='brace'&&allowed('hold')){
        clearNpcSearch(a);clearNpcCoordination(a,true);a.nav=[];a.velocity=0;
        commitJob(s,a,'hold','door brace',true);
        door.heldBy=a.id;a.aim=0;a.lastDoorAt=s.seconds;
        a.lastDoorId=door.id;a.lastDoorMethod='hold';
        a.enemyDoorReaction={doorId:door.id,kind:'brace',until:s.seconds+profile.braceDuration,point};
        battleEvent(s,'door',a,point,a.name+' BRACED '+door.id);
        return;
      }
      if(choice==='area'&&a.reload<=0&&a.pace!=='run'&&
          Object.values(a.awareness.contacts).some(b=>b.source==='visual'&&b.lastSeenAt!==null&&s.seconds>=b.lastSeenAt&&s.seconds-b.lastSeenAt<=2&&d(b.estimate,point)<=44)){
        clearNpcSearch(a);clearNpcCoordination(a,true);a.nav=[];a.velocity=0;
        commitJob(s,a,'hold','brief existing door response',true);
        a.enemyDoorReaction={doorId:door.id,kind:'area',until:s.seconds+profile.doorAreaDuration,point};
        rotate(a,angle(a.p,point),dt,s,'attention','npc');return;
      }
      if(choice!=='area'&&electiveAiWork(s,a,'contested-door-withdrawal')){
        const safe=defensivePosition(a,strongest.estimate,s,'shelter');
        if(safe&&d(a.p,safe)>11){
          if(choice==='open-withdraw'&&allowed('open')&&
             !doorWouldStrikeActors(door,1,[a.p],OPERATOR_RADIUS)){
            releasePrivacyLockOnOpen(door,a.p);door.open=true;door.openedAt=s.seconds;
            door.pushTarget=Math.max(1,door.pushTarget??1);
            a.lastDoorAt=s.seconds;a.lastDoorId=door.id;a.lastDoorMethod='open';
            hear(s,point,90,'door');
            battleEvent(s,'door',a,point,a.name+' OPENED '+door.id+' BEFORE WITHDRAWING');
          }
          commitNpcWithdrawal(a,safe,s.seconds);commitJob(s,a,'withdraw','door withdrawal');a.velocity=0;return;
        }
      }
    }
  }
  // A short area response can hold the current position before ordinary
  // investigation resumes. The shared firing pipeline revalidates evidence,
  // weapon and actual physical clearance; this never creates a player order.
  if(!visible.length&&a.alert!=='retreat'&&!a.retreatPoint&&
     !a.fireRetreatTarget&&!a.traversal&&!a.traversalPending&&!a.squeeze&&
     !a.carryingId&&a.reload<=0&&a.pace!=='run'&&
     (a.encounterReactionUntil??0)<=s.seconds){
    const reactive=a.combatChoice!=='hold'&&a.combatChoice!=='withdraw'?
      defenderReactiveAreaResponse(a,s.seconds,()=>true):null;
    const estimate=reactive?.cue.point??rememberedAreaResponse({awareness:a.awareness,now:s.seconds,
      exhaustedAt:a.suspicion.searchExhaustedAt,personality:a.personality,
      identity:a.npcIdentity,morale:a.morale,suppression:a.suppression,
      activeRole:a.coordinationRole,ammunition:a.magazine,visible:false});
    if(estimate){a.velocity=0;rotate(a,angle(a.p,estimate),dt,s,'attention','npc');return;}
  }
  // An anonymous sound or secondhand report isn't an instantaneous
  // navigation command. First orient toward the uncertain estimate; direct
  // visual contact or retreat preempts this brief assessment.
  if(!visible.length&&a.alert==='investigating'&&a.contact&&
     a.lastNoiseAt>=0){
    const tempo=investigationTempo(a.personality,
      bestBelief(a.awareness)?.uncertainty??65,a.npcIdentity);
    if(s.seconds-a.lastNoiseAt<tempo.orientSeconds){
      a.velocity=0;rotate(a,angle(a.p,a.contact),dt,s,'attention','npc');return;
    }
  }
  // Quiet functional activities use bounded, collision-checked local journeys.
  // Combat reports, seen contacts, or sounds immediately interrupt the routine.
  if((!a.npcRoutineV2||!freshAlarm&&!visible.length)&&!a.contacted&&!a.contact&&a.alert==='idle'&&a.encounterRoutine?.length){
    if(s.seconds<(a.routinePauseUntil??0)){
      noteNpcActivity(s,a,(a.routineFailures??0)>0?'retry-wait':'dwell');
      a.velocity=0;
      if(a.watch)
        rotate(a,angle(a.p,a.watch),dt,s,'attention','npc');
      return;
    }
    const visit=a.routineIndex??0;
    const index=visit%a.encounterRoutine.length;
    const target=a.encounterRoutine[index];
    // Dwell ended: a new authored stop is a distinct attempt even when
    // it immediately fails or is already at the current position.
    if(a.intent?.outcome)commitJob(s,a,'routine','next routine stop',true);
    if(d(a.p,target)<13){
      // An existing patrol may acquire one additional routine stop in a
      // connected area. This is ambient activity, never contact pursuit.
      // Only a physical route permits adoption, and the normal motor owns travel.
      if((a.encounterRole==='patrol'||a.encounterRole==='investigator')&&!a.routineExtensionAttempted&&
         a.encounterRoutine.length<4&&a.npcIdentity?.competence!=='untrained'){
        if(!electiveAiWork(s,a,'routine-extension')){noteNpcActivity(s,a,'scheduler-wait');a.velocity=0;return;}
        a.routineExtensionAttempted=true;
        const candidates=connectedAreaCenters(aiSiteIndex(world,s.doors),a.p)
          .filter(p=>world.passable(p)&&a.encounterRoutine!.every(q=>d(p,q)>35));
        const candidate=candidates.slice(0,2).find(p=>cachedEnemyRoute(s,a.p,p).length);
        if(candidate)
          a.encounterRoutine.push(candidate);
      }
      // A settled occupant may quietly close a nearby hinged leaf after a
      // real journey. Other travelers retain priority over the doorway.
      if(visit%2===1){
        const inUse=s.operators.filter(other=>other!==a&&other.health>0&&
          (other.velocity>5||other.nav.length>0)).map(other=>other.p);
        const door=s.doors.find(candidate=>
          routineDoorClosureEligible(a.p,candidate,s.seconds,
            a.lastEnemyDoorCloseAt,inUse)&&
          !doorWouldStrikeActors(candidate,0,[a.p],OPERATOR_RADIUS));
        if(door&&doorInteraction({target:door,actorId:a.id,
          actorPosition:a.p,action:'close'}).allowed){
          door.open=false;door.openedAt=s.seconds;
          a.lastEnemyDoorCloseAt=s.seconds;
          hear(s,doorCenter(door),62,'door');
          battleEvent(s,'door',a,doorCenter(door),
            a.name+' CLOSED '+door.id+' AFTER ROUTINE');
        }
      }
      const inspection=s.site?.encounter?.ambientLife===1&&a.encounterActivity==='inspecting'?
        localFixtureObservation(a.p,world.cover,s.site?.rooms??[],true):null;
      const windowWatch=exteriorWatch(s,a.p,world);
      if(inspection)a.watch=inspection;
      else if(windowWatch)a.watch=windowWatch;
      else if(a.encounterActivity==='inspecting'){
        const fixture=localFixtureObservation(a.p,world.cover,s.site?.rooms??[]);
        if(fixture)a.watch=fixture;
        else if(s.site?.encounter?.careerBand!==undefined&&a.encounterRole==='occupant')a.watch=null;
        if(a.watch)rotate(a,angle(a.p,a.watch),dt,s,'attention','npc');
      }else if(s.site?.encounter?.careerBand!==undefined&&a.encounterRole==='occupant'&&a.encounterActivity==='idle'){
        // No stale observation point back at the original spawn.
        a.watch=localFixtureObservation(a.p,world.cover,s.site?.rooms??[])??watchPoint(a.p,s.doors,world);
      }
      if(a.npcRoutineV2){a.routineTravelIndex=undefined;a.routineTravelStartedAt=undefined;a.routineFailures=0;}
      finishJob(s,a,'completed','routine stop reached');
      noteNpcActivity(s,a,'arrived');
      a.routineIndex=visit+1;
      const dwell=a.encounterGroupId?contextualRoutineDwell:routineDwellSeconds;
      a.routinePauseUntil=s.seconds+(s.site?.encounter?.pressure||
        (s.site?.encounter?.ambientPersonality===1||s.site?.encounter?.ambientLife===1)&&a.encounterRole==='occupant'?
        individualRoutineDwell(s.site.encounter.seed,a.id,a.encounterActivity??'idle',index,visit,a.npcIdentity?.patience,!!a.encounterGroupId):
        dwell(a.id,a.encounterActivity??'idle',index,visit,a.npcIdentity?.patience));
      a.nav=[];a.velocity=0;
      return;
    }
    if(a.blockedTime>=2.7&&(!a.npcRoutineV2||a.routineTravelIndex===index&&a.nav.length&&d(a.nav.at(-1)!,target)<=13&&s.seconds-(a.routineTravelStartedAt??0)>=2.7)){
      if(a.npcRoutineV2){a.routineTravelIndex=undefined;a.routineTravelStartedAt=undefined;a.routineFailures=(a.routineFailures??0)+1;}
      finishJob(s,a,'failed','routine motor blocked');
      noteNpcActivity(s,a,'motor-blocked');
      a.nav=[];a.routineIndex=visit+1;a.routinePauseUntil=s.seconds+(a.npcRoutineV2?routineFailurePause(a.routineFailures??1):4);
      a.velocity=0;return;
    }
    if(!a.nav.length||d(a.nav.at(-1)!,target)>13){
      if(!electiveAiWork(s,a,'routine-route')){
        noteNpcActivity(s,a,'scheduler-wait');a.velocity=0;return;
      }
      a.nav=cachedEnemyRoute(s,a.p,target);
      if(a.npcRoutineV2&&a.nav.length){a.routineTravelIndex=index;a.routineTravelStartedAt=s.seconds;}
    }
    if(!a.nav.length){
      if(a.npcRoutineV2){a.routineTravelIndex=undefined;a.routineTravelStartedAt=undefined;a.routineFailures=(a.routineFailures??0)+1;}
      finishJob(s,a,'failed','no routine route');
      noteNpcActivity(s,a,'no-route');
      a.routineIndex=visit+1;
      a.routinePauseUntil=s.seconds+(a.npcRoutineV2?routineFailurePause(a.routineFailures??1):4);a.velocity=0;return;
    }
    noteNpcActivity(s,a,'travel');approach(a,target,dt,s,.52);return;
  }
  // Generated stationary people retain their assigned post or quiet activity.
  // Once evidence has faded they can settle without a gratuitous cover search.
  // Existing authored routines above still take priority.
  if(a.encounterGroupId&&!a.contacted&&!a.contact&&a.alert==='idle'&&
     (ambientStationary(a.encounterActivity,a.encounterRole)||a.npcRoutineV2&&a.encounterActivity==='watching'&&!a.encounterRoutine?.length)){
    noteNpcActivity(s,a,'stationary');a.velocity=0;
    if(a.nav.length)a.nav=[];
    if(a.defense)a.defense=null;
    if(a.watch)rotate(a,angle(a.p,a.watch),dt,s,'attention','npc');
    return;
  }
  // Unprepared occupants do not automatically run to combat positions.
  // Any credible sound or visual contact above interrupts this inactivity.
  if(!a.contacted&&!a.contact&&a.alert==='idle'&&
    (a.encounterReadiness==='relaxed'||a.encounterReadiness==='unaware')){
    noteNpcActivity(s,a,'stationary');a.velocity=0;
    if(a.watch)rotate(a,angle(a.p,a.watch),dt,s,'attention','npc');return;
  }
  if(!a.contacted&&!a.contact&&a.alert==='idle'&&a.watch){
    if(a.defense===null&&s.seconds>=a.defenseUntil&&
       electiveAiWork(s,a,'idle-defense')){
      a.defense=defensivePosition(a,a.watch,s);
      a.defenseUntil=s.seconds+2;
    }
    if(a.defense&&d(a.p,a.defense)>11){
      if(!a.nav.length){
        if(!electiveAiWork(s,a,'idle-route')){
          a.velocity=0;rotate(a,angle(a.p,a.watch),dt,s,'attention','npc');return;
        }
        a.nav=cachedEnemyRoute(s,a.p,a.defense);
      }
      if(!a.nav.length){
        a.defense=null;a.defenseUntil=s.seconds+.7;
      }else{
        approach(a,a.defense,dt,s,.62);
        if(a.nav.length&&!a.squeeze)rotate(a,angle(a.p,a.nav[0]),dt,s,'travel','npc');
        return;
      }
    }
    rotate(a,angle(a.p,a.watch),dt,s,'attention','npc');
  }
  if(a.alert==='retreat'&&a.retreatPoint){
    maintainJob(s,a,'withdraw','withdraw to shelter');
    if(d(a.p,a.retreatPoint)>9&&(a.blockedTime>=3||s.seconds>=a.defenseUntil)){
      transitionNpcJob(s,a,'hold','withdrawal fallback',{
        retreatPoint:null,nav:[],alert:'cover',velocity:0,withdrawRetryAt:s.seconds+1.5
      },{outcome:'failed',reason:'withdrawal route blocked or expired'});return;
    }
    if(d(a.p,a.retreatPoint)>9){
      if(s.npcRoomChanges!==false&&!a.nav.length){
        if(s.seconds<(a.intent?.retryAt??0)){a.velocity=0;return;}
        if(!electiveAiWork(s,a,'withdrawal-route')){a.velocity=0;return;}
        a.nav=cachedEnemyRoute(s,a.p,a.retreatPoint);
        if(!a.nav.length||!routeDoorsUsable(a.p,a.nav,s.doors)){
          a.nav=[];noteNpcJob(s,a,'route-rejected');
          if(retryNpcJob(s,a)){a.velocity=0;return;}
          transitionNpcJob(s,a,'hold','withdrawal fallback',{
            retreatPoint:null,nav:[],alert:'cover',velocity:0,withdrawRetryAt:s.seconds+1.5
          },{outcome:'failed',reason:'no withdrawal route'});return;
        }
      }
      approach(a,a.retreatPoint,dt,s);
      if(a.nav.length&&!a.squeeze)rotate(a,angle(a.p,a.nav[0]),dt,s,'travel','npc');
    }else{
      transitionNpcJob(s,a,'hold','remain at shelter',{
        alert:'cover',retreatPoint:null,nav:[],defense:clone(a.p)
      },{outcome:'completed',reason:'shelter reached'});
      if(s.npcRoomChanges!==false)a.npcShelterUntil=s.seconds+8;
      a.withdrawRetryAt=a.npcShelterUntil??s.seconds+1.5;
      // This internal AI decision is not a player-facing event.
      // Only upon REAL physical arrival, and only after a genuinely
      // observed/alarmed retreat, try to close an open nearby door.
      // Closing uses the same interaction gate and physical hinge motor
      // as an authored player action, with no teleport or instant sealing.
      const candidate=s.doors.find(door=>retreatDoorClosureEligible(
        a.p,door,s.seconds,a.lastEnemyDoorCloseAt,
        visible.length>0,a.contact??a.heard));
      if(candidate&&doorInteraction({target:candidate,actorId:a.id,
           actorPosition:a.p,action:'close'}).allowed){
        candidate.open=false;candidate.openedAt=s.seconds;
        a.lastEnemyDoorCloseAt=s.seconds;
        hear(s,doorCenter(candidate),90,'door');
        battleEvent(s,'door',a,doorCenter(candidate),
          a.name+' CLOSED '+candidate.id+' AFTER RETREAT');
      }
    }
    return;
  }
  // WATCH anchors a firing sector; SUPPORT moves into its nearby
  // complementary defensive position. Both know only the reported estimate.
  // Direct vision or severe suppression always overrides the role.
  if((a.coordinationRole==='watch'||a.coordinationRole==='support')&&
     s.seconds<a.coordinationUntil&&!visible.length&&a.suppression<.65){
    a.alert='cover';
    if(a.coordinationPending){
      if(!electiveAiWork(s,a,'group-position')){a.velocity=0;return;}
      const estimate=a.heard??a.contact??a.watch;
      if(a.coordinationRole==='support'&&estimate&&a.npcIdentity&&
         a.npcIdentity.competence!=='untrained'){
        if(!a.coordinationCandidates){
          const reservations=enemies(s).filter(peer=>peer!==a&&activeCombatant(peer)&&
            peer.encounterGroupId===a.encounterGroupId&&
            peer.coordinationReportId===a.coordinationReportId)
            .map(peer=>peer.defense??peer.p);
          a.coordinationCandidates=(s.npcRoomChanges===false?groupObservationProposals:alternateObservationProposals)(aiSiteIndex(world,s.doors),a.p,
            estimate,reservations,a.npcIdentity.competence==='experienced'?1:3);
        }
        const candidate=a.coordinationCandidates.shift();
        if(candidate&&world.passable(candidate)){
          const route=cachedEnemyRoute(s,a.p,candidate);
          if(s.npcRoomChanges===false?route.length>0:alternateObservationRouteAllowed(aiSiteIndex(world,s.doors),a.p,estimate,candidate,route,s.doors)){
            a.defense=candidate;a.nav=route;commitJob(s,a,'relocate','verified alternate observation route',true);
          }else noteNpcJob(s,a,'route-rejected');
        }
        // Failed alternatives are retried on later scheduled slots, never
        // an unbounded route-search burst or invented relocation.
        if(!a.defense&&a.coordinationCandidates.length){noteNpcJob(s,a,'route-retry');a.velocity=0;return;}
      }
      a.coordinationPending=false;a.coordinationCandidates=undefined;
      if(a.coordinationRole==='watch'&&estimate)commitApproachWatch(s,a,estimate,world);
      else if(!a.defense&&estimate&&s.npcRoomChanges===false)a.defense=defensivePosition(a,estimate,s);
      else if(!a.defense&&estimate){a.watch=suspectedApproach(a.p,estimate,s.doors,world);a.nav=[];commitJob(s,a,'hold','no usable alternate observation route',true);}
      a.coordinationOwnsDefense=!!a.defense;
      a.defenseUntil=Math.min(a.coordinationUntil,s.seconds+9);
    }
    if(a.defense&&d(a.p,a.defense)>10){
      if(a.blockedTime>=2.7){
        clearNpcCoordination(a,true);
        transitionNpcJob(s,a,'hold','blocked route fallback',{velocity:0},
          {outcome:'failed',reason:'coordination route blocked'});return;
      }
      approach(a,a.defense,dt,s,a.coordinationRole==='support'?.82:.65);
      if(a.coordinationRole==='support'&&a.nav.length&&!a.squeeze)rotate(a,angle(a.p,a.nav[0]),dt,s,'travel','npc');
    }else{
      a.velocity=0;
      if(a.intent?.kind==='relocate'){
        const arrived=!!a.defense&&!!a.intent.origin&&d(a.p,a.intent.origin)>10;
        transitionNpcJob(s,a,'hold','settle observation',
          a.heard?{watch:suspectedApproach(a.p,a.heard,s.doors,world)}:{},
          {outcome:arrived?'completed':'failed',reason:arrived?'observation area reached':'no alternate route'});
      }
      if(a.watch)rotate(a,angle(a.p,a.watch),dt,s,'attention','npc');
    }
    return;
  }
  let recoveringSearch=!!a.searchRecoveryPending;
  if(a.contact&&a.alert==='investigating'&&!visible.length){
    // A failed approach is not proof that the disturbance vanished. Move
    // through remaining uncertain probes or eventually settle back down.
    if(a.blockedTime>=2.7&&!a.searchOrigin){
      a.searchOrigin=clone(a.contact);
      a.searchQueue=searchCandidates(a.searchOrigin,
        bestBelief(a.awareness)?.uncertainty??65,
        s.site?.rooms??[],s.doors,world.cover);
    }
    const recovery=stalledInvestigationAction(a.blockedTime,a.searchQueue.length);
    if(recovery==='inspect-next'){
      if(!recoveringSearch){noteNpcJob(s,a,'route-rejected');noteNpcJob(s,a,'route-retry');}
      recoveringSearch=true;a.searchRecoveryPending=true;
      a.nav=[];a.contact=clone(a.p);
      a.searchPauseUntil=s.seconds-.01;
    }else if(recovery==='stand-down'){
      clearNpcSearch(a);
      transitionNpcJob(s,a,'hold','search fallback',{
        nav:[],contact:null,alert:'cover',defenseUntil:s.seconds+2
      },{outcome:'failed',reason:'investigation stalled'});
      exhaustSuspicionSearch(a.suspicion,s.seconds);
    }
  }
  if(a.contact){
    const focus=!visible.length&&a.alert==='cover'?a.watch??a.contact:a.contact;
    rotate(a,angle(a.p,focus),dt,s,'attention','npc');
    if(a.alert==='investigating'&&d(a.p,a.contact)>=35){
      // Noise gives a region to investigate, never a magic target.
      if(!a.nav.length){
        if(!electiveAiWork(s,a,'investigation-route')){
          a.velocity=0;return;
        }
        const result=probeInvestigation(s,a,a.contact,'approach');
        if(result.kind==='pending'){a.velocity=0;return;}
        if(result.kind==='found'){
          a.nav=result.route;
          if(!a.searchOrigin){
            a.searchOrigin=clone(a.contact);
            a.searchQueue=searchCandidates(a.searchOrigin,
              bestBelief(a.awareness)?.uncertainty??65,
              s.site?.rooms??[],s.doors,world.cover);
          }
          a.contact=clone(result.point);
        }else{
          noteNpcJob(s,a,'route-rejected');
          clearNpcSearch(a);
          transitionNpcJob(s,a,'hold','search fallback',{alert:'cover',contact:null,defense:null},
            {outcome:'failed',reason:'no investigation route'});
          exhaustSuspicionSearch(a.suspicion,s.seconds);
        }
      }
      if(a.nav.length&&a.contact)approach(a,a.nav.at(-1)??a.contact,dt,s,
        investigationTempo(a.personality,
          bestBelief(a.awareness)?.uncertainty??65,a.npcIdentity).approachScale);
    }
    if(a.alert==='investigating'&&a.contact&&d(a.p,a.contact)<35){
      const belief=bestBelief(a.awareness);
      const tempo=investigationTempo(a.personality,
        belief?.uncertainty??65,a.npcIdentity);
      if(!a.searchOrigin){
        a.searchOrigin=clone(a.contact);
        a.searchQueue=searchCandidates(a.searchOrigin,
          belief?.uncertainty??65,s.site?.rooms??[],s.doors,world.cover);
      }
      a.searchPauseUntil=objectiveInspectionDeadline(a.searchPauseUntil,tempo.inspectSeconds,
        s.seconds,a.objectivePressure,a.objectiveAttentionUntil);
      // Examine this location before selecting another. Strictly bound
      // reachability checks to avoid a pathfinding spike on contact.
      if(s.seconds<a.searchPauseUntil){
        a.velocity=0;rotate(a,angle(a.p,a.contact),dt,s,'attention','npc');return;
      }
      const checked=a.checkedSearchAreas??(a.checkedSearchAreas=[]);
      const evidenceEpoch=inspectionEvidenceEpoch(a.intent,a.suspicion);
      if(canRecordInspection(recoveringSearch,d(a.p,a.contact),s.seconds,a.searchPauseUntil)&&
         rememberChecked(checked,a.p,s.seconds,evidenceEpoch,'personal')&&
         a.encounterGroupId&&s.seconds-(a.lastSearchReportAt??-100)>2&&
         enemies(s).some(peer=>peer!==a&&activeCombatant(peer)&&peer.encounterGroupId===a.encounterGroupId)){
        s.reports.push({id:s.nextReportId++,senderId:a.id,at:s.seconds,
          origin:clone(a.p),estimate:clone(a.p),uncertainty:8,deliveredTo:[],kind:'area-checked'});
        if(s.reports.length>16)s.reports.shift();
        a.lastSearchReportAt=s.seconds;
      }
      if(!electiveAiWork(s,a,'search-expand')){
        a.velocity=0;return;
      }
      let next:Pt|null=null,nextRoute:Pt[]=[],checks=0;
      while(a.searchQueue.length&&!next&&checks++<2){
        const candidate=a.searchQueue[0];
        if(d(candidate,a.p)<24||recentlyChecked(checked,candidate,s.seconds,evidenceEpoch)){
          a.searchQueue.shift();continue;
        }
        const result=probeInvestigation(s,a,candidate,'expand');
        if(result.kind==='pending'){a.velocity=0;return;}
        a.searchQueue.shift();
        if(result.kind==='found'){next=result.point;nextRoute=result.route;}
        break;
      }
      a.nav=nextRoute;
      if(next){
        a.contact=clone(next);
        // Inspect only after arriving at the next search point.
        a.searchPauseUntil=0;a.searchRecoveryPending=false;
      }else if(!a.searchQueue.length){
        const result=quietNpcInspectionOutcome({
          identity:a.npcIdentity,ordinaryOccupant:a.encounterRole==='occupant',
          benignInspection:a.intent?.reason==='routine disturbance',
          completed:!recoveringSearch,pressure:a.suspicion.pressure,
          objectiveAttention:(a.objectivePressure?.until??a.objectiveAttentionUntil??0)>s.seconds,
          unsettledReport:!!a.pendingNpcReport||!!a.coordinationRole,
          seriousSuspicion:a.suspicion.stage==='alerted',
          retainedObservedContact:!!bestBelief(a.awareness,Math.max(a.suspicion.searchExhaustedAt,s.seconds-24))});
        clearNpcSearch(a);
        if(result==='resume-routine'){
          transitionNpcJob(s,a,'routine','benign inspection resolved',{
            alert:'idle',contact:null,heard:null,contacted:false,watch:null,
            defense:null,nav:[],velocity:0
          },{outcome:'completed',reason:'search exhausted'});
          a.routinePauseUntil=s.seconds+quietNpcOrientationSeconds(a.npcIdentity);
          exhaustSuspicionSearch(a.suspicion,s.seconds);
        }else{
          transitionNpcJob(s,a,'hold','search finished',{alert:'cover',contact:null},
            {outcome:recoveringSearch?'failed':'completed',reason:recoveringSearch?'search routes exhausted':'search exhausted'});
          exhaustSuspicionSearch(a.suspicion,s.seconds);
          a.defense=defensivePosition(a,a.heard??a.p,s);
          a.defenseUntil=s.seconds+6;
        }
      }else{
        // Keep the current estimate; inspect the remaining candidates on
        // another fixed simulation tick instead of looping through all.
        a.velocity=0;
      }
    }
  }
  if(a.alert==='cover'&&a.defense&&d(a.p,a.defense)>10){
    // A destination has a finite physical commitment. Don't retry a
    // blocked elective cover route sixty times a second.
    if(defensiveTravelState(d(a.p,a.defense),a.blockedTime,s.seconds,a.defenseUntil)==='expired'){
      transitionNpcJob(s,a,'hold','hold in place',{
        defense:null,nav:[],velocity:0,defenseUntil:s.seconds+.8
      },{outcome:'failed',reason:'cover route blocked or expired'});
    }else{
      if(!a.nav.length){
        if(s.seconds<(a.intent?.retryAt??0)){a.velocity=0;return;}
        if(a.encounterGroupId&&!visible.length&&!electiveAiWork(s,a,'cover-route')){
          a.velocity=0;return;
        }
        a.nav=cachedEnemyRoute(s,a.p,a.defense);
      }
      if(a.nav.length)approach(a,a.defense,dt,s,.7);
      else{
        noteNpcJob(s,a,'route-rejected');
        if(s.seconds+.4<a.defenseUntil&&retryNpcJob(s,a)){a.velocity=0;return;}
        transitionNpcJob(s,a,'hold','hold in place',{defense:null,defenseUntil:s.seconds+.8},
          {outcome:'failed',reason:'no cover route'});
      }
    }
  }
  if(!visible.length&&a.alert==='cover'&&(!a.defense||d(a.p,a.defense)<=10)){
    a.velocity=0;a.nav=[];
  }
  if(!a.contact&&a.watch)rotate(a,angle(a.p,a.watch),dt,s,'attention','npc');
}
/** A verbal warning only reaches physically audible allies; no team hive mind. */
function distributeReports(s:Session){
 const world=sessionWorldGeometry(s);
 if(!s.reports.some(report=>freshEvidenceAt(report.at,s.seconds,NPC_REPORT_LIFETIME)))return;
 const roster=enemies(s);
 const byId=new Map(roster.map(a=>[a.id,a]));
 const byGroup=enemyPeersByGroup(roster);
 for(const report of s.reports){
  if(!freshEvidenceAt(report.at,s.seconds,NPC_REPORT_LIFETIME))continue;
  const sender=byId.get(report.senderId);
  if(!sender)continue;
  const eligible=(a:TeamActor)=>activeCombatant(a)&&
    a.encounterGroupId===sender.encounterGroupId;
  const peers=byGroup.get(sender.encounterGroupId)??[];
  const newlyInformed=new Set<string>();
  const delivered=new Set(report.deliveredTo);
  for(const recipient of peers){
   if(!eligible(recipient)||delivered.has(recipient.id))continue;
   const observation=reportToListener(report,recipient.id,recipient.p,
     s.doors,world.walls,s.seconds);
   if(!observation)continue;
   report.deliveredTo.push(recipient.id);delivered.add(recipient.id);
   addObservation(recipient.awareness,observation);
   if(report.kind==='area-checked'){
    const evidenceEpoch=inspectionEvidenceEpoch(recipient.intent,recipient.suspicion);
    if(observation.uncertainty<=30&&report.at>=evidenceEpoch)
      rememberChecked(recipient.checkedSearchAreas??(recipient.checkedSearchAreas=[]),
        observation.estimate,report.at,evidenceEpoch,'report');
    continue;
   }
   if(report.source!=='auditory')recordReportedReactiveArea(recipient.awareness,
     observation.estimate,report.at,observation.uncertainty);
   // The ordinary acoustic delivery is the sole admission gate. A mission
   // notice conveys context only, not a second observation or destination.
   if(report.objectiveNotice)recipient.objectivePressure=receiveObjectiveNotice(
     recipient.objectivePressure,s.seconds,report.objectiveNotice);
   newlyInformed.add(recipient.id);
   observeSuspicion(recipient.suspicion,{
     id:observation.id,at:s.seconds,kind:'report',
     cause:'heard-verbal-warning'
   });

  }
  // A report may reach another ally on a later tick. The earlier
  // investigator keeps their role; only newcomers receive fresh orders.
  // Never coordinate an actor who did not actually hear the report.
  if(!newlyInformed.size)continue;
  const listeners=peers.filter(a=>eligible(a)&&
    delivered.has(a.id)&&a.alert!=='retreat'&&!a.retreatPoint&&a.intent?.kind!=='engage');
  const prior=stableCoordination(listeners,s.seconds);
  // For a sound warning, the person who heard and raised it is already
  // investigating. Recipients can watch/support instead of duplicating
  // the same blind move. Direct-sight reports keep their prior behavior.
  const reporter=report.source==='auditory'?
    (eligible(sender)?sender:undefined):undefined;
  const participants=reporter?
     [{id:reporter.id,p:reporter.p,role:reporter.encounterRole},
       ...listeners.map(a=>({id:a.id,p:a.p,role:a.encounterRole}))]:
       listeners.map(a=>({id:a.id,p:a.p,role:a.encounterRole}));
  const committed={...(report.assignedRoles??{}),...prior,
       ...(reporter?{[reporter.id]:'investigate' as const}:{})};
  const roles=missionGroupResponse(participants,report.estimate,
      committed,s.missionType,assignedObjectiveFor(s),sender.encounterGroupId?sender.npcIdentity?.groupKind:undefined);
  report.assignedRoles=roles;report.coordinated=true;
  for(const a of listeners){
   if(!newlyInformed.has(a.id))continue;
   const heard=a.awareness.observations.find(observation=>
     observation.id==='report/'+report.id+'/'+a.id);
   if(heard&&roles[a.id])a.pendingNpcReport=selectNpcReport(a.pendingNpcReport,{
     id:report.id,at:heard.at,sourceAt:report.at,estimate:clone(heard.estimate),
     uncertainty:heard.uncertainty,role:roles[a.id]
   },s.seconds,a.suspicion.searchExhaustedAt);
  }
 }
}

 return {decide:enemyDecisions,distributeReports};
}
