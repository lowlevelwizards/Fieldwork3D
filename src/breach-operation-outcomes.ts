/** OC1–OC10: objective completion and individual physical extraction
 * are separate authorities. The live squad remains the only AI/motor input.
 * A removed operator is archived for replay/debrief, never teleported.
 */
import {pairInExtraction} from './breach-transport-gameplay.ts';
import {releaseTransport} from './breach-transport-custody.ts';
import type {Session,TeamActor} from './breach-game.ts';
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
export const EXTRACTION_RADIUS=37;
const inExtraction=(s:Pick<Session,'scenario'>,p:{x:number;y:number})=>
 Math.hypot(p.x-s.scenario.extract.x,p.y-s.scenario.extract.y)<=EXTRACTION_RADIUS;

/** Reporting only: retained physical extraction snapshots are not actors
 * in the live combat, fog, AI or collision loops. Preserve roster order. */
export function deployedTeam(s:Pick<Session,'operators'|'extractedOperators'>):TeamActor[]{
 const squad=[...s.operators.filter(a=>a.side==='blue'),
  ...(s.extractedOperators??[])];
 const slots=['rook','moss','ash','vale'];
 const order=(id:string)=>{const n=slots.indexOf(id);return n<0?99:n;};
 return squad.sort((a,b)=>order(a.id)-order(b.id)||a.id.localeCompare(b.id));
}

export function canConcludeWithdrawal(s:Pick<Session,
 'operators'|'scenario'|'withdrawalRequested'|'extractedOperators'>):boolean{
 if(s.withdrawalRequested!==true)return false;
 const mobile=s.operators.filter(a=>a.side==='blue'&&a.health>0);
 if(!mobile.length)return s.extractedOperators?.some(a=>a.health>0)??false;
 return mobile.every(a=>inExtraction(s,a.p));
}
/** Dispatch never auto-finishes at the exit; an explicit withdrawal still works. */
export function operationExitAuthorized(s:Pick<Session,
 'manualCloseout'|'operators'|'scenario'|'withdrawalRequested'|'extractedOperators'|'missingRecoveryTargetId'>):boolean{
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
/** Fixed-tick on-site closeout. Intent never bypasses actual objective/custody facts. */
export function canHandOverScene(s:Session,allowPaused=false):boolean{
 if((s.phase!=='running'&&!(allowPaused&&s.phase==='planning'))||!s.started||s.site?.training||!s.manualCloseout||
   !s.handoverRequested||s.withdrawalRequested||s.missingRecoveryTargetId||s.mission!=='extract')return false;
 if(!s.operators.some(a=>a.side==='blue'&&a.health>0)||
   s.operators.some(a=>a.side==='red'&&activeCombatant(a)))return false;
 if(s.missionType==='capture'){
   const target=s.operators.find(a=>a.side==='red'&&a.id===s.captureTarget);
   return !!target&&s.captureSecured&&livingCaptureStatus(captureVitalStatus(target))&&
    (target.health<=0||target.restrained===true);
 }
 if(s.missionType==='rescue'){
   const person=s.civilians.find(c=>c.rescueTarget);
   return person?person.health>0&&(person.state==='compliant'||person.state==='escorted'||!!person.carriedById):!!s.rescue;
 }
 if(s.missionType==='intel')return deployedTeam(s).some(a=>a.id===s.intelCarrierId&&a.health>0);
 return true;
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

/** A player may commit a single person only after they physically reach the
 * live extraction zone. The click queues intent; the next fixed GO tick
 * verifies the position again before retiring the actor from combat. */
export function requestIndividualExtraction(s:Pick<Session,
 'phase'|'started'|'withdrawalRequested'|'operators'|
 'scenario'|'pendingExtractionIds'>,actorId:string):boolean{
 if(!s.started||s.phase!=='planning'||!s.withdrawalRequested)return false;
 const actor=s.operators.find(a=>a.id===actorId&&a.side==='blue'&&a.health>0);
 if(!actor||!inExtraction(s,actor.p)||actor.carryingId)return false;
 const pending=s.pendingExtractionIds??(s.pendingExtractionIds=[]);
 if(pending.includes(actor.id))return false;
 pending.push(actor.id);
 return true;
}

/** The sole fixed-tick player-exit commit: removes only actors already at
 * the actual gate, so no active AI, shots, sight or path can reference a
 * "departed" combatant in the following simulation phase. */
export function commitIndividualExtractions(s:Session):TeamActor[]{
 // Never retire a live actor from planning, replay, or terminal presentation.
 // The mission phase owner calls this only after GO on the fixed step.
 if(s.phase!=='running'||!s.withdrawalRequested||
   !s.pendingExtractionIds?.length)return [];
 const queue=[...s.pendingExtractionIds];
 s.pendingExtractionIds.length=0;
 const archive=s.extractedOperators??(s.extractedOperators=[]);
 const moved:TeamActor[]=[];
 for(const id of queue){
  const idx=s.operators.findIndex(a=>a.id===id&&a.side==='blue');
  if(idx<0)continue;
  const actor=s.operators[idx];
  if(actor.health<=0||!inExtraction(s,actor.p)||actor.carryingId)continue;
  s.operators.splice(idx,1);
  actor.plan.length=0;actor.path.length=0;
  if(s.passageLeases)delete s.passageLeases[actor.id];
  archive.push(actor);moved.push(actor);
 }
 return moved;
}

export function deriveOperationOutcome(s:Pick<Session,
 'phase'|'mission'|'operators'|'scenario'|
 'withdrawalCompleted'|'extractedOperators'|'handoverCompleted'>):OperationOutcome{
 const active=s.operators.filter(a=>a.side==='blue');
 const archived=s.extractedOperators??[];
 const extracted=[...archived.filter(a=>a.health>0),
  ...active.filter(a=>!s.handoverCompleted&&a.health>0&&inExtraction(s,a.p))];
 const evacuated=[...archived.filter(a=>a.health<=0),
  ...active.filter(a=>!s.handoverCompleted&&a.health<=0&&a.deathAt==null&&inExtraction(s,a.p))];
 const accounted=new Set([...extracted,...evacuated,...(s.handoverCompleted?active:[])].map(a=>a.id));
 const disposition:OperationDisposition=s.phase==='won'?'completed':
  s.withdrawalCompleted===true&&s.phase==='lost'?'withdrawn':
  [...active,...archived].every(a=>a.health<=0)?'overwhelmed':'failed';
 return {disposition,objectiveSecured:s.mission==='extract'||s.mission==='done',
   extractedOperatorIds:extracted.map(a=>a.id),
   evacuatedCasualtyIds:evacuated.map(a=>a.id),
   leftBehindOperatorIds:[...active,...archived].filter(a=>a.deathAt==null&&!accounted.has(a.id)).map(a=>a.id)};
}
