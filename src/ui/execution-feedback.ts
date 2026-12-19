import {recoveryAdviceFor} from './recovery-guidance.ts';
import type {ExecutionEvent} from '../breach-execution-events.ts';
import {liveNoticeEligible,type LiveNoticeScope} from './execution-notice-provenance.ts';
/** Priority-based, time-limited HUD notices from the EXISTING player-facing event log.
 * No inspection of enemy state, fog, or world geometry. */
export type FeedbackSeverity='danger'|'contact'|'warning'|'objective'|'progress'|'routine'|'state';
export type ExecutionNotice={
  text:string;label:string;severity:FeedbackSeverity;priority:number;
  born:number;expires:number;recovery?:string;
  actorId?:string;orderId?:number|null;
  /** UI-only source/identity. ExecutionEvent remains forensic and unchanged. */
  origin?:'transition'|'narrative'|'state';
  eventId?:number;eventAt?:number;reason?:string;
};
type Classified={label:string;severity:FeedbackSeverity;priority:number;duration:number};
// Exact objective-transition messages already emitted by the mission.
const objectiveMilestone=/^(OBJECTIVE SECURED|PERSON FOUND|POSITION HELD|DOCUMENTS RECOVERED|TARGET SECURED) — (EXTRACT|CONTINUE OR HAND OVER SCENE)$/;
export function classifyExecutionNotice(message:string):Classified{
  const text=message.toUpperCase();
  if(/\b(DOWN|HEAVY WOUND|INCAPACITATED|BLEEDING|CRITICAL|MISSION FAILED|TEAM LOST)\b/.test(text))
    return {label:'URGENT',severity:'danger',priority:5,duration:5200};
  if(objectiveMilestone.test(text))
    return {label:'OBJECTIVE SECURED',severity:'objective',priority:4.5,duration:6500};
  if(/\b(CONTACT|SPOTTED|UNSEEN GUNFIRE)\b/.test(text))
    return {label:'CONTACT',severity:'contact',priority:4,duration:4100};
  if(/NO UNQUEUED FLASH ALLOWANCE|FLASH UNAVAILABLE|NO FLASH GRENADES REMAINING|SMOKE UNAVAILABLE|FRAG UNAVAILABLE/.test(text))
    return {label:'UNAVAILABLE',severity:'warning',priority:3,duration:2400};
  if(/\b(BLOCKED|OBSTRUCT|NO SAFE ROUTE|CANNOT|INVALID|JAMMED|OUT OF RANGE|NO WALKABLE|LOCKED|RESISTED|INSUFFICIENT CLEARANCE|INVALIDATE A LATER WAYPOINT|NOT REACHABLE|NO KNOWN DOOR|NO PUSHABLE|NO OPERABLE|AIM POINT|TARGET UNAVAILABLE)\b/.test(text))
    return {label:'OBSTRUCTED',severity:'warning',priority:3,duration:2400};
  if(/\b(INJURED|WOUND|HIT|HURT|STABILIZED)\b/.test(text))
    return {label:'MEDICAL',severity:'danger',priority:4,duration:4500};
  if(/\b(RELOAD(?:ED|ING)?|MAGAZINE|FLASH|SMOKE|FRAG|DOOR|OPENED|CLOSING|FORCED|EXTRACT|RECOVERED|SECURED)\b/.test(text))
    return {label:'ACTION',severity:'progress',priority:2,duration:2300};
  return {label:'UPDATE',severity:'routine',priority:1,duration:1750};
}
/** Typed order feedback cannot infer hidden world state or inspect narrative text. */
export function classifyExecutionTransition(event:Pick<ExecutionEvent,'kind'|'reason'>):
 Classified|null{
 switch(event.kind){
  case 'blocked':return event.reason==='door-open-locked'?
   {label:'DOOR LOCKED',severity:'warning',priority:3.5,duration:4200}:
   event.reason==='pick-lock-failed'?
   {label:'PICK LOCK FAILED',severity:'warning',priority:3.5,duration:4200}:
   {label:'OBSTRUCTED',severity:'warning',priority:3,duration:2400};
  case 'recovering':return {label:'RECOVERING',severity:'progress',priority:2,duration:1800};
  case 'resumed':return {label:'RESUMED',severity:'progress',priority:2,duration:1750};
  case 'completed':return {label:'COMPLETE',severity:'progress',priority:2,duration:2200};
  case 'holding':return event.reason==='contact'?
    {label:'CONTACT HOLD',severity:'contact',priority:4,duration:2900}:
    {label:'HOLDING',severity:'state',priority:1,duration:1500};
  case 'waiting':return {label:'WAITING',severity:'state',priority:1,duration:1300};
  case 'started':return null;
 }
}
function executionRecovery(reason:string,text:string):string|undefined{
 // Typed execution transitions already contain only player-visible status
 // detail. Reuse the SAME guide as the legacy event log, not a generic
 // 'edit order' tip that hides the confirmed furniture-at-GO diagnosis.
 if(reason==='order-failed'){
  const action=recoveryAdviceFor(text);
  return action?.next??'Select the affected order to edit or replace it.';
 }
 if(reason==='door-open-locked'||reason==='door-locked'||reason==='door-obstructed'||reason==='door-held')
  return 'Check the known door and select another available action.';
 if(reason==='traffic-stall'||reason==='traffic')
  return 'Check teammate spacing and the shared passage.';

 if(reason.startsWith('collision-'))
  return 'Check the visible obstruction and adjust the route if needed.';
 return undefined;
}
export class ExecutionNoticeFeed{
  private priorEvents:string[]|null=null;
  private priorPhase:string|null=null;
  private lastExecutionId:number|null=null;
  private sessionKey:object|null=null;
  private currentNotice:ExecutionNotice|null=null;
  private queue:ExecutionNotice[]=[];
  /** Last displayed candidate; click handling must still revalidate it. */
  peek():ExecutionNotice|null{return this.currentNotice;}
  reset(){
    this.priorEvents=null;this.priorPhase=null;
    this.lastExecutionId=null;this.queue=[];
    this.currentNotice=null;this.sessionKey=null;
  }
  /** Only the new suffix of a rolling, at-most-12-item game event log is ingested. */
  update(events:readonly string[],phase:string,now:number,
    executionEvents:readonly ExecutionEvent[]=[],
    scope?:LiveNoticeScope):ExecutionNotice|null{
    if(scope&&this.sessionKey&&this.sessionKey!==scope.session){
      // A fresh Quick Play/campaign Session cannot inherit the previous
      // site's rolling event suffix or actor/order IDs, even if reused.
      this.reset();
      this.sessionKey=scope.session;
      this.priorEvents=[...events];
      this.lastExecutionId=executionEvents.at(-1)?.id??null;
    }else if(scope&&!this.sessionKey)this.sessionKey=scope.session;
    let start=events.length;
    if(this.priorEvents===null){
      // Do not replay an entire old log when the screen first opens.
      start=Math.max(0,events.length-1);
    }else{
      const old=this.priorEvents;
      let overlap=0;
      const bound=Math.min(old.length,events.length);
      for(let count=bound;count>=1;count--){
        if(old.slice(-count).every((value,i)=>value===events[i])){
          overlap=count;break;
        }
      }
      start=overlap;
    }
    const latestId=executionEvents.at(-1)?.id;
    const after=this.lastExecutionId??(this.priorEvents===null?Math.max(0,(latestId??0)-1):0);
    const fresh=executionEvents.filter(e=>e.id>after);
    if(latestId!==undefined)this.lastExecutionId=latestId;
    const structuredTexts=new Set(fresh.map(e=>e.text));
    for(const event of events.slice(start))if(!structuredTexts.has(event))
      this.enqueue(event,now);
    for(const event of fresh){
      // A later operator state invalidates a previously displayed obstruction.
      this.queue=this.queue.filter(n=>n.actorId!==event.actor||
        n.severity!=='warning'||n.reason==='door-open-locked'||n.reason==='pick-lock-failed');
      const classification=classifyExecutionTransition(event);
      if(!classification)continue;
      this.queue.push({text:event.text,label:classification.label,
        origin:'transition',eventId:event.id,eventAt:event.t,
        reason:event.reason,actorId:event.actor,orderId:event.orderId,
        severity:classification.severity,priority:classification.priority,
        born:now,expires:now+classification.duration,
        recovery:classification.severity==='warning'?
          executionRecovery(event.reason,event.text):undefined});
      if(this.queue.length>8)this.queue.shift();
    }
    if(this.priorPhase&&phase!==this.priorPhase){
      if(this.priorPhase==='running'&&phase==='planning')
        this.enqueue('Execution paused · Edit orders or resume',now,true);
      else if(this.priorPhase==='planning'&&phase==='running')
        this.enqueue('Executing planned orders',now,true);
    }
    this.priorEvents=[...events];
    this.priorPhase=phase;
    this.queue=this.queue.filter(x=>x.expires>now&&
      (!scope||((x.severity!=='objective'||scope.mission===undefined||scope.mission==='extract')&&
        liveNoticeEligible(x,scope.actors,scope.seconds,scope.phase))));
    // Higher-priority conditions cannot obscure a newer valid event once
    // their source order has completed or this actor has advanced.
    const ranked=this.queue.sort((a,b)=>b.priority-a.priority||b.born-a.born);
    this.currentNotice=ranked[0]??null;
    return this.currentNotice;
  }
  private enqueue(text:string,now:number,phase=false){
    if(!text.trim())return;
    const c:Classified=phase?
      {label:'STATE',severity:'state',priority:1,duration:1600}:
      classifyExecutionNotice(text);
    const recovery=c.severity==='warning'?recoveryAdviceFor(text)?.next:undefined;
    const copy=c.severity==='objective'?
      text.endsWith(' — EXTRACT')?'Move to extraction.':'Continue or hand over the scene.':text;
    this.queue.push({text:copy,label:c.label,severity:c.severity,recovery,
      origin:phase?'state':'narrative',
      priority:c.priority,born:now,expires:now+c.duration});
    if(this.queue.length>8)this.queue.splice(0,this.queue.length-8);
  }
}

/** Match a typed warning only against the currently loaded friendly plan. */
export function locateNoticeOrder(
 notice:Pick<ExecutionNotice,'actorId'|'orderId'>|null,
 operators:readonly {id:string;plan:readonly {id:number}[]}[]):
 {actorId:string;orderId:number|null}|null{
 if(!notice?.actorId)return null;
 const actor=operators.find(a=>a.id===notice.actorId);
 if(!actor)return null;
 const id=notice.orderId;
 return {actorId:actor.id,orderId:id!==null&&id!==undefined&&
  actor.plan[0]?.id===id?id:null};
}
