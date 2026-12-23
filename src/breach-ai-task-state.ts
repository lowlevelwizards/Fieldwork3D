/** Shared NPC lifecycle transitions. Evidence memory stays separate;
 * these helpers own transient tasks, not perception or weapon permissions. */
import type {Session,TeamActor} from './breach-game.ts';
import type {Pt} from './breach-core.ts';
import type {AIIntentKind} from './breach-ai-policy.ts';
import {noteNpcJob} from './breach-npc-activity-diagnostics.ts';

/** One lifecycle authority. External systems can invalidate a job or
 * submit a request but never choose a destination. */
export function finishNpcJob(s:Session,a:TeamActor,outcome:'completed'|'failed'|'interrupted',reason:string){
 const job=a.intent;if(!job||job.outcome)return;
 job.outcome=outcome;job.outcomeReason=reason;job.endedAt=s.seconds;
 noteNpcJob(s,a,'outcome');
}
export function commitNpcJob(s:Session,a:TeamActor,kind:AIIntentKind,reason:string,replace=false){
 const current=a.intent;
 // A finished episode may be followed by another of the same type when
 // the controller explicitly requests a different reason.
 if(current?.kind===kind&&!replace&&(!current.outcome||current.reason===reason))return;
 finishNpcJob(s,a,'interrupted',reason);
 a.intent={kind,reason,chosenAt:s.seconds,origin:{...a.p}};
 noteNpcJob(s,a,'chosen');
}
/** A steady routine/watch is not a new episode just because its maintenance
 * branch runs every frame. Explicit decisions use commitNpcJob instead. */
export function maintainNpcJob(s:Session,a:TeamActor,kind:AIIntentKind,reason:string){
 if(a.intent?.kind===kind)return;
 commitNpcJob(s,a,kind,reason);
}
export function markNpcJobAction(s:Session,a:TeamActor){
 const job=a.intent;if(!job||job.outcome||job.firstActionAt!==undefined)return;
 job.firstActionAt=s.seconds;noteNpcJob(s,a,'first-action');
}
export function resetNpcJobSettling(a:TeamActor){
 if(a.intent&&!a.intent.outcome)a.intent.settledAt=undefined;
}
export function settleNpcJob(s:Session,a:TeamActor,maintained:boolean,dwell=.35){
 const job=a.intent;if(!job||job.outcome)return;
 if(!maintained){resetNpcJobSettling(a);return;}
 if(job.settledAt===undefined){job.settledAt=s.seconds;noteNpcJob(s,a,'settled');}
 if(s.seconds-job.settledAt>=dwell)finishNpcJob(s,a,'completed','watch maintained');
}
export function retryNpcJob(s:Session,a:TeamActor,delay=.4,max=1):boolean{
 const job=a.intent;
 if(!job||job.outcome||(job.routeRetries??0)>=max)return false;
 job.routeRetries=(job.routeRetries??0)+1;job.retryAt=s.seconds+delay;
 noteNpcJob(s,a,'route-retry');return true;
}

/** Existing execution fields are adapters, not a second job selection.
 * Only use this at an actual job boundary, never as a per-tick motor. */
type NpcExecutionTransition=Partial<Pick<TeamActor,'alert'|'contact'|'heard'|'watch'|
 'contacted'|'nav'|'defense'|'retreatPoint'|'velocity'|'defenseUntil'|'withdrawRetryAt'|'npcShelterUntil'>>;
export function transitionNpcJob(s:Session,a:TeamActor,kind:AIIntentKind,reason:string,
 state:NpcExecutionTransition,ending?:{outcome:'completed'|'failed'|'interrupted';reason:string}){
 if(ending)finishNpcJob(s,a,ending.outcome,ending.reason);
 Object.assign(a,state);
 commitNpcJob(s,a,kind,reason,true);
}
export function requestNpcWithdrawal(a:TeamActor,threat:Pt,now:number,reason:'morale'|'challenge'):boolean{
 if(a.health<=0||a.surrendered||a.alert==='retreat'||now<(a.withdrawRetryAt??0))return false;
 if(!a.pendingNpcWithdrawal||reason==='challenge')
  a.pendingNpcWithdrawal={threat:{...threat},at:now,reason};
 return true;
}
export function interruptUnavailableNpc(s:Session,a:TeamActor,reason:string){
 finishNpcJob(s,a,'interrupted',reason);
 a.pendingNpcWithdrawal=undefined;a.pendingNpcReport=undefined;a.pendingNpcSound=undefined;
 releaseNpcDoorReaction(s,a);
}
/** Both physical interruption and becoming unavailable release only the
 * door lease owned by this actor; do not disturb someone else's action. */
export function releaseNpcDoorReaction(s:Session,a:TeamActor):boolean{
 const reaction=a.enemyDoorReaction;if(!reaction)return false;
 const door=s.doors.find(d=>d.id===reaction.doorId);
 if(door?.heldBy===a.id)door.heldBy=null;
 a.enemyDoorReaction=undefined;return true;
}
export function retireNpcJob(s:Session,a:TeamActor,reason:string){
 interruptUnavailableNpc(s,a,reason);
 a.intent=null;clearNpcTasks(a);
}

export function clearNpcSearch(a:TeamActor):void{
 a.searchOrigin=null;if(a.searchQueue.length)a.searchQueue=[];a.searchPauseUntil=0;a.searchRecoveryPending=false;
}
export function clearNpcCoordination(a:TeamActor,releaseDestination=false):void{
 if(releaseDestination&&a.coordinationOwnsDefense){a.defense=null;a.nav=[];}
 a.coordinationRole=null;a.coordinationUntil=0;
 a.coordinationReportId=undefined;a.coordinationPending=false;a.coordinationOwnsDefense=false;
 a.coordinationCandidates=undefined;
}
export function canAcceptNpcAssignment(a:TeamActor,now:number):boolean{
 return a.health>0&&!a.surrendered&&a.alert!=='retreat'&&!a.retreatPoint&&
  a.intent?.kind!=='engage'&&!(a.coordinationRole&&a.coordinationUntil>now);
}
export function commitNpcWithdrawal(a:TeamActor,point:Pt,now:number):void{
 clearNpcSearch(a);clearNpcCoordination(a);
 a.npcShelterUntil=undefined;a.defense=null;a.retreatPoint={...point};a.alert='retreat';
 a.nav=[];a.defenseUntil=now+9;a.withdrawRetryAt=undefined;
}
export function clearNpcTasks(a:TeamActor):void{
 a.pendingNpcReport=undefined;a.pendingNpcWithdrawal=undefined;a.pendingNpcSound=undefined;
 clearNpcSearch(a);clearNpcCoordination(a);
 a.contact=null;a.heard=null;a.contacted=false;a.watch=null;
 a.npcShelterUntil=undefined;a.retreatPoint=null;a.defense=null;a.nav=[];a.alert='idle';
 a.checkedSearchAreas=[];a.lastSearchReportAt=undefined;
}

/** Evidence expiry does not erase awareness history. Only the expiring
 * job's execution state is released; custody and physical motor are separate. */
export function standDownNpc(s:Session,a:TeamActor,clearDefense:boolean){
 const physical=!!(a.traversal||a.traversalPending||a.doorTraversal||a.squeeze);
 clearNpcSearch(a);clearNpcCoordination(a,!physical);
 transitionNpcJob(s,a,'routine','resume routine',{
   alert:'idle',contact:null,heard:null,contacted:false,
   ...(!physical?{nav:[]}:{}),...(clearDefense?{defense:null}:{})
 },{outcome:'interrupted',reason:'evidence expired'});
}

/** Both injury-driven and contact-driven withdrawal use one attempt owner.
 * The caller provides existing physical shelter lookup; retries are bounded.
 * preserveContactFallback retains the earlier contact-only hold response. */
export function attemptNpcWithdrawal(a:TeamActor,now:number,findShelter:()=>Pt|null,
 minimumDistance=0,preserveContactFallback=false):'committed'|'unavailable'|'deferred'{
 if(a.alert==='retreat'||now<(a.withdrawRetryAt??0))return 'deferred';
 const point=findShelter();
 if(point&&(minimumDistance===0||Math.hypot(point.x-a.p.x,point.y-a.p.y)>minimumDistance)){
  commitNpcWithdrawal(a,point,now);return 'committed';
 }
 if(preserveContactFallback){a.alert='cover';a.nav=[];a.defense=null;}
 a.withdrawRetryAt=now+1.5;return 'unavailable';
}
