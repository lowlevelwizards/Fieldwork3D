import {DEPLOYMENT_SLOTS} from './breach-deployment-slots.ts';
/** OC1–OC10: objective completion and individual physical extraction
 * are separate authorities. The live squad remains the only AI/motor input.
 * A removed operator is archived for replay/debrief, never teleported.
 */
import {EXTRACTION_HALF_EXTENT,pointInExtraction} from './breach-extraction-zone.ts';
import {missingPersonInExtraction} from './breach-missing-recovery.ts';
import {pairInExtraction} from './breach-transport-gameplay.ts';
import {releaseTransport} from './breach-transport-custody.ts';
import type {CivilianActor} from './breach-civilian-types.ts';
import type {Session,TeamActor} from './breach-game.ts';
import {isDetected,liveBodyVisible} from './breach-visual-acquisition.ts';
import {preciseGroundEvidenceAt} from './breach-ground-knowledge.ts';
import {activeCombatant} from './breach-suspect-operational-state.ts';
import {captureVitalStatus,livingCaptureStatus} from './breach-capture-vitals.ts';

export type OperationDisposition='completed'|'withdrawn'|'overwhelmed'|'failed';
export type OperationOutcome={
 disposition:OperationDisposition;
 objectiveSecured:boolean;
 extractedOperatorIds:string[];
 evacuatedCasualtyIds:string[];
 leftBehindOperatorIds:string[];
};
/** Historical export; now denotes the rectangular half extent. */
export const EXTRACTION_RADIUS=EXTRACTION_HALF_EXTENT;
const inExtraction=(s:Pick<Session,'scenario'>,p:{x:number;y:number})=>
 pointInExtraction(p,s.scenario.extract);

/** Reporting only: retained physical extraction snapshots are not actors
 * in the live combat, fog, AI or collision loops. Preserve roster order. */
export function deployedTeam(s:Pick<Session,'operators'|'extractedOperators'>):TeamActor[]{
 const squad=[...s.operators.filter(a=>a.side==='blue'),
  ...(s.extractedOperators??[])];
 const slots:readonly string[]=DEPLOYMENT_SLOTS;
 const order=(id:string)=>{const n=slots.indexOf(id);return n<0?99:n;};
 return squad.sort((a,b)=>order(a.id)-order(b.id)||a.id.localeCompare(b.id));
}

type SquadExitScene=Pick<Session,'operators'|'scenario'|'extractedOperators'>&Partial<Pick<Session,'civilians'|'squadExtractionRequired'>>;
export function squadAtExtraction(s:SquadExitScene):boolean{
 const mobile=s.operators.filter(a=>a.side==='blue'&&a.health>0&&(!s.squadExtractionRequired||!a.surrendered));
 if(!mobile.length)return s.extractedOperators?.some(a=>a.health>0)??false;
 return mobile.every(a=>{
  if(!inExtraction(s,a.p))return false;
  const patient=a.carryingId?[...s.operators,...(s.civilians??[])].find(p=>p.id===a.carryingId&&p.carriedById===a.id&&p.deathAt==null):undefined;
  return !patient||inExtraction(s,patient.p);
 });
}
export function canConcludeWithdrawal(s:SquadExitScene&Pick<Session,'withdrawalRequested'>):boolean{
 return s.withdrawalRequested===true&&squadAtExtraction(s);
}

export function squadLeftAtSite(s:Pick<Session,'operators'|'scenario'>):TeamActor[]{
 return s.operators.filter(a=>a.side==='blue'&&a.deathAt==null&&
  (a.surrendered||!inExtraction(s,a.p)));
}

export function confirmableSquadDeparture(s:Session):TeamActor[]{
 if(!s.squadExtractionRequired||!s.started||s.site?.training||
   (s.phase!=='planning'&&s.phase!=='running')||
   (s.mission!=='extract'&&!s.withdrawalRequested)||!squadAtExtraction(s))return [];
 return squadLeftAtSite(s);
}

export function requestDepartureWithoutSquad(s:Session,acknowledged:readonly string[]):boolean{
 const current=confirmableSquadDeparture(s);
 if(!current.length||current.length!==acknowledged.length||
    !current.every(a=>acknowledged.includes(a.id)))return false;
 s.departureAcknowledgedIds=current.map(a=>a.id);
 // Incomplete primary objectives still settle through the existing withdrawal.
 s.withdrawalRequested=true;
 return true;
}

export function operationsDepartureReady(s:Session):boolean{
 return squadAtExtraction(s)&&squadLeftAtSite(s).every(a=>s.departureAcknowledgedIds?.includes(a.id));
}

/** Dispatch never auto-finishes at the exit; an explicit withdrawal still works. */
export function operationExitAuthorized(s:Pick<Session,
 'manualCloseout'|'operators'|'scenario'|'withdrawalRequested'|'extractedOperators'|'missingRecoveryTargetId'>&Partial<Pick<Session,'civilians'>>):boolean{
 return s.manualCloseout&&!s.missingRecoveryTargetId?canConcludeWithdrawal(s):
  (!s.withdrawalRequested||canConcludeWithdrawal(s));
}
/** Explicit confirmed intent. A running scene consumes it on its next fixed
 * tick; explicit UI confirmation may commit immediately without GO. Neither path grants objective success. */
export function requestSceneHandover(s:Pick<Session,
 'phase'|'started'|'site'|'manualCloseout'|'handoverRequested'|
 'withdrawalRequested'|'missingRecoveryTargetId'|'mission'>):boolean{
 if(!s.started||s.site?.training||!s.manualCloseout||s.handoverRequested||
    s.withdrawalRequested||s.missingRecoveryTargetId||s.mission!=='extract'||
    (s.phase!=='planning'&&s.phase!=='running'))return false;
 s.handoverRequested=true;
 return true;
}
/** Live assessment uses disclosed contacts and actually observed ground, never
 * the count of undiscovered rooms or unseen active opponents. Survey is
 * advisory: a player may explicitly transfer an imperfectly surveyed site. */
export function sceneSecurityAssessment(s:Session){
 const contact=s.operators.some(a=>a.side==='red'&&activeCombatant(a)&&(!s.intel||isDetected(s,a)));
 const recent=[...(s.known??new Map()).entries()].some(([id,m])=>{
   if(!Number.isFinite(m.at)||s.seconds-m.at>8)return false;
   const a=s.operators.find(a=>a.id===id&&a.side==='red');
   // A directly observed resolved subject clears its recent contact.
   return !(a&&!activeCombatant(a)&&s.intel&&(a.health>0?isDetected(s,a):liveBodyVisible(s,a.p)));
 });
 const knownRooms=(s.site?.rooms??[]).filter(r=>s.intel?.rooms?.has(r.id));
 const surveyed=knownRooms.length>0&&knownRooms.every(r=>
   [.25,.5,.75].every(x=>[.25,.5,.75].every(y=>
     preciseGroundEvidenceAt(s.seenGround,{x:r.x+r.w*x,y:r.y+r.h*y}))));
 return {knownThreat:contact||recent,surveyed};
}
/** Fixed-tick on-site closeout. Intent never bypasses actual objective/custody facts. */
export function sceneHandoverBlocker(s:Session,allowPaused=false):string|null{
 if((s.phase!=='running'&&!(allowPaused&&s.phase==='planning'))||!s.started||s.site?.training||!s.manualCloseout||
    s.withdrawalRequested||s.missingRecoveryTargetId)return 'HANDOVER NOT AVAILABLE';
 if(s.mission!=='extract')return 'PRIMARY OBJECTIVE NOT SECURED';
 if(!s.operators.some(a=>a.side==='blue'&&a.health>0))return 'NO MOBILE OPERATOR';
 if(sceneSecurityAssessment(s).knownThreat)return 'KNOWN THREAT UNRESOLVED';
 if(s.missionType==='capture'){
   const target=s.operators.find(a=>a.side==='red'&&a.id===s.captureTarget);
   if(!target||!s.captureSecured||!livingCaptureStatus(captureVitalStatus(target)))return 'CAPTURE OBJECTIVE NOT SECURED';
   if(target.health>0&&!target.restrained)return 'CAPTURE TARGET NEEDS RESTRAINT';
 }
 if(s.missionType==='rescue'){
   if(s.extractedCivilians?.some(c=>c.rescueTarget))return null;
   const person=s.civilians.find(c=>c.rescueTarget);
   if(person){
     if(person.deathAt!=null)return 'RESCUE PERSON DECEASED';
     const transported=person.carriedById&&s.operators.some(a=>a.id===person.carriedById&&a.side==='blue'&&a.health>0&&a.carryingId===person.id);
     if(!transported&&!(person.health>0&&(person.state==='compliant'||person.state==='escorted')))return 'RESCUE PERSON NEEDS CUSTODY OR ASSISTANCE';
   }else if(!s.rescue)return 'RESCUE OBJECTIVE NOT SECURED';
 }
 if(s.missionType==='intel'&&!deployedTeam(s).some(a=>a.id===s.intelCarrierId&&a.health>0))return 'INTEL CARRIER UNAVAILABLE';
 return null;
}
export function canHandOverScene(s:Session,allowPaused=false):boolean{
 return s.handoverRequested===true&&sceneHandoverBlocker(s,allowPaused)===null;
}
/** A cooperative person actually at the exit may leave without retiring their
 * escort. Preserve primary/missing-person objective gates and reciprocal transport. */
export function commitCivilianExtractions(s:Session):CivilianActor[]{
 if(s.phase!=='running'||s.site?.training)return [];
 const departed:CivilianActor[]=[];
 for(const person of s.civilians){
   if(person.rescueTarget&&s.mission!=='extract')continue;
   const recovery=person.rescueTarget&&s.missingRecoveryTargetId&&s.squadExtractionRequired?
     missingPersonInExtraction(s):null;
   if(person.rescueTarget&&s.missingRecoveryTargetId&&!recovery)continue;
   if(person.deathAt!=null||!inExtraction(s,person.p))continue;
   const carrier=person.carriedById?s.operators.find(a=>a.id===person.carriedById&&a.side==='blue'&&a.health>0&&a.carryingId===person.id):undefined;
   if(person.carriedById){
     if(!carrier||!pairInExtraction(carrier.p,person.p,s.scenario.extract,EXTRACTION_RADIUS))continue;
     if(!releaseTransport(carrier,person))continue;
   }else if(person.health<=0||!(person.state==='escorted'||person.state==='compliant'))continue;
   person.following=null;person.directedMovement=undefined;person.nav=[];person.goal=null;person.velocity=0;
   if(person.rescueTarget&&s.rescue){s.rescue.following=null;s.rescue.p={...person.p};}
   if(recovery)s.missingRecoveryHandoff=recovery;
   departed.push(person);
 }
 if(departed.length){
   const ids=new Set(departed.map(c=>c.id));
   (s.extractedCivilians??(s.extractedCivilians=[])).push(...departed);
   s.civilians=s.civilians.filter(c=>!ids.has(c.id));
 }
 return departed;
}
export function requestWithdrawal(s:Pick<Session,
 'phase'|'site'|'started'|'withdrawalRequested'>):boolean{
 if(s.site?.training||!s.started||
    (s.phase!=='running'&&s.phase!=='planning')||
    s.withdrawalRequested===true)return false;
 s.withdrawalRequested=true;
 return true;
}

/** Real transport handoff at the extraction boundary. The primary capture
 * target retains its dedicated mission resolution and clinical gate. */
export function commitTransportExtractions(s:Session):{patient:TeamActor;carrier:TeamActor}[]{
 if(s.phase!=='running'||s.site?.training)return [];
 const handedOff:{patient:TeamActor;carrier:TeamActor}[]=[];
 for(const carrier of s.operators){
  if(carrier.side!=='blue'||carrier.health<=0||carrier.surrendered||
    !carrier.carryingId||!inExtraction(s,carrier.p))continue;
  const patient=s.operators.find(p=>p.id===carrier.carryingId&&
   p.carriedById===carrier.id&&p.health<=0&&pairInExtraction(carrier.p,p.p,s.scenario.extract,EXTRACTION_RADIUS));
  if(!patient||patient.deathAt!=null||
    s.missionType==='capture'&&patient.id===s.captureTarget)continue;
  releaseTransport(carrier,patient);
  patient.plan=[];patient.nav=[];patient.path=[];patient.velocity=0;
  if(s.passageLeases)delete s.passageLeases[patient.id];
  const archive=patient.side==='blue'?
   (s.extractedOperators??(s.extractedOperators=[])):
   (s.extractedSuspects??(s.extractedSuspects=[]));
  archive.push(patient);handedOff.push({patient,carrier});
 }
 if(handedOff.length){
  const ids=new Set(handedOff.map(h=>h.patient.id));
  for(let i=s.operators.length-1;i>=0;i--)
   if(ids.has(s.operators[i].id))s.operators.splice(i,1);
 }
 return handedOff;
}

/** Non-objective living detainees transfer only with verified restraint,
 * actual escort custody and both people physically in the zone. The primary
 * capture target retains its existing objective/medical resolution. */
export function commitEscortedSuspectExtractions(s:Session):{patient:TeamActor;carrier:TeamActor}[]{
 if(s.phase!=='running'||s.site?.training)return [];
 const departed:{patient:TeamActor;carrier:TeamActor}[]=[];
 for(const patient of s.operators){
  if(patient.side!=='red'||patient.health<=0||patient.deathAt!=null||!patient.surrendered||!patient.restrained||
    !patient.escortLeaderId||patient.carriedById||s.missionType==='capture'&&patient.id===s.captureTarget||
    !inExtraction(s,patient.p))continue;
  const carrier=s.operators.find(a=>a.id===patient.escortLeaderId&&a.side==='blue'&&a.health>0&&a.deathAt==null&&!a.surrendered&&inExtraction(s,a.p));
  if(!carrier)continue;
  patient.escortLeaderId=null;patient.escortGoal=null;patient.escortApproachPoint=null;
  patient.plan=[];patient.path=[];patient.nav=[];patient.velocity=0;
  if(s.passageLeases)delete s.passageLeases[patient.id];
  (s.extractedSuspects??(s.extractedSuspects=[])).push(patient);
  departed.push({patient,carrier});
 }
 if(departed.length){
  const ids=new Set(departed.map(d=>d.patient.id));
  for(let i=s.operators.length-1;i>=0;i--)if(ids.has(s.operators[i].id))s.operators.splice(i,1);
 }
 return departed;
}

/** A player may commit a single person only after they physically reach the
 * live extraction zone. The click queues intent; the next fixed GO tick
 * verifies the position again before retiring the actor from combat. */
type ExtractionRequestScene=Pick<Session,'phase'|'started'|'withdrawalRequested'|'operators'|'scenario'|'pendingExtractionIds'|'site'|'squadExtractionRequired'>;
function wouldStrandSquad(s:ExtractionRequestScene,id:string,pending:readonly string[]):boolean{
 return !!s.squadExtractionRequired&&squadLeftAtSite(s).length>0&&
   !s.operators.some(a=>a.side==='blue'&&a.health>0&&!a.surrendered&&
     a.id!==id&&!pending.includes(a.id));
}
export function canRequestIndividualExtraction(s:ExtractionRequestScene,actorId:string,allowRunning=false):boolean{
 if(!s.started||s.site?.training||(s.phase!=='planning'&&!(allowRunning&&s.phase==='running')))return false;
 const actor=s.operators.find(a=>a.id===actorId&&a.side==='blue'&&a.health>0);
 return !!actor&&actor.deathAt==null&&!actor.surrendered&&!actor.carryingId&&!actor.carriedById&&
  inExtraction(s,actor.p)&&!s.pendingExtractionIds?.includes(actorId)&&
  !wouldStrandSquad(s,actorId,s.pendingExtractionIds??[]);
}
export function requestIndividualExtraction(s:ExtractionRequestScene,actorId:string,allowRunning=false):boolean{
 if(!canRequestIndividualExtraction(s,actorId,allowRunning))return false;
 (s.pendingExtractionIds??(s.pendingExtractionIds=[])).push(actorId);
 return true;
}

/** The sole fixed-tick player-exit commit: removes only actors already at
 * the actual gate, so no active AI, shots, sight or path can reference a
 * "departed" combatant in the following simulation phase. */
export function commitIndividualExtractions(s:Session):TeamActor[]{
 // Never retire a live actor from planning, replay, or terminal presentation.
 // The mission phase owner calls this only after GO on the fixed step.
 if(s.phase!=='running'||s.site?.training||!s.pendingExtractionIds?.length)return [];
 const queue=[...s.pendingExtractionIds];
 s.pendingExtractionIds.length=0;
 const archive=s.extractedOperators??(s.extractedOperators=[]);
 const moved:TeamActor[]=[];
 for(const id of queue){
  const idx=s.operators.findIndex(a=>a.id===id&&a.side==='blue');
  if(idx<0)continue;
  const actor=s.operators[idx];
  if(wouldStrandSquad(s,id,[]))continue;
  if(actor.health<=0||actor.deathAt!=null||actor.surrendered||actor.carriedById||!inExtraction(s,actor.p)||actor.carryingId)continue;
  s.operators.splice(idx,1);
  actor.plan.length=0;actor.path.length=0;actor.nav=[];actor.velocity=0;
  if(s.passageLeases)delete s.passageLeases[actor.id];
  archive.push(actor);moved.push(actor);
 }
 // The final voluntary departure concludes as withdrawal; a partial team
 // extraction does not change the remaining team's mission or orders.
 if(moved.length&&!s.operators.some(a=>a.side==='blue'&&a.health>0))s.withdrawalRequested=true;
 return moved;
}

export function deriveOperationOutcome(s:Pick<Session,
 'phase'|'mission'|'operators'|'scenario'|
 'withdrawalCompleted'|'extractedOperators'|'handoverCompleted'|'squadExtractionRequired'>):OperationOutcome{
 const active=s.operators.filter(a=>a.side==='blue');
 const archived=s.extractedOperators??[];
 const extracted=[...archived.filter(a=>a.health>0),
  ...active.filter(a=>!s.handoverCompleted&&a.health>0&&(!s.squadExtractionRequired||!a.surrendered)&&inExtraction(s,a.p))];
 const evacuated=[...archived.filter(a=>a.health<=0),
  ...active.filter(a=>!s.handoverCompleted&&a.health<=0&&a.deathAt==null&&inExtraction(s,a.p))];
 const accounted=new Set([...extracted,...evacuated,...(s.handoverCompleted?active:[])].map(a=>a.id));
 const disposition:OperationDisposition=s.phase==='won'?'completed':
  s.withdrawalCompleted===true&&s.phase==='lost'?'withdrawn':
  [...active,...archived].every(a=>a.health<=0)?'overwhelmed':'failed';
 return {disposition,objectiveSecured:s.mission==='done'||(!s.squadExtractionRequired&&s.mission==='extract'),
   extractedOperatorIds:extracted.map(a=>a.id),
   evacuatedCasualtyIds:evacuated.map(a=>a.id),
   leftBehindOperatorIds:[...active,...archived].filter(a=>a.deathAt==null&&!accounted.has(a.id)).map(a=>a.id)};
}
