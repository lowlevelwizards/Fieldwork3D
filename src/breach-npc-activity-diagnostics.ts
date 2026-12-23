/** Opt-in runtime counters. No events, allocations or clocks during disabled gameplay.
 * Diagnostics never feed decisions or presentation disclosure. */
import type {Session,TeamActor} from './breach-game.ts';
import {npcJobPhase,type NpcJobPhase} from './breach-ai-policy.ts';
export type NpcActivityReason='decision'|'unavailable'|'interrupted'|'dwell'|'retry-wait'|'scheduler-wait'|'arrived'|'motor-blocked'|'no-route'|'travel'|'stationary';
type Row={reason:NpcActivityReason;since:number;changes:number;arrivals:number;routeFailures:number;motorBlocks:number;granted:number;deferred:number;socialReactions:number;};
const sessions=new WeakMap<Session,Map<string,Row>>();
export function enableNpcActivityDiagnostics(s:Session,enabled=true){
 if(enabled)sessions.set(s,new Map());else sessions.delete(s);
}
function rowFor(s:Session,a:TeamActor):Row|undefined{
 const rows=sessions.get(s);if(!rows)return;
 let r=rows.get(a.id);
 if(!r){r={reason:'decision',since:s.seconds,changes:0,arrivals:0,routeFailures:0,motorBlocks:0,granted:0,deferred:0,socialReactions:0};rows.set(a.id,r);}
 return r;
}
export function noteNpcActivity(s:Session,a:TeamActor,reason:NpcActivityReason){
 const r=rowFor(s,a);if(!r)return;
 // The default entry should not reset the last meaningful state's duration.
 if(reason==='decision')return;
 if(r.reason!==reason){r.reason=reason;r.since=s.seconds;r.changes++;}
 if(reason==='arrived')r.arrivals++;
 if(reason==='no-route')r.routeFailures++;
 if(reason==='motor-blocked')r.motorBlocks++;
}
export function noteNpcElectiveWork(s:Session,a:TeamActor,allowed:boolean){
 const r=rowFor(s,a);if(!r)return;if(allowed)r.granted++;else r.deferred++;
}
export function readNpcActivityDiagnostics(s:Session){
 return Array.from(sessions.get(s)??[],([id,row])=>({id,...row,duration:Math.max(0,s.seconds-row.since)}));
}

export function noteNpcSocialReaction(s:Session,a:TeamActor){const r=rowFor(s,a);if(r)r.socialReactions++;}

/** Optional bounded trace; never feeds simulation or player-facing events. */
type JobTrace={actorId:string;at:number;event:'chosen'|'first-action'|'settled'|'outcome'|'route-rejected'|'route-retry';job:NonNullable<TeamActor['intent']>;phase:NpcJobPhase};
type JobTraceBuffer={rows:JobTrace[];dropped:number};
const jobTraces=new WeakMap<Session,JobTraceBuffer>();
export function enableNpcJobTrace(s:Session,enabled=true){
 if(enabled)jobTraces.set(s,{rows:[],dropped:0});else jobTraces.delete(s);
}
export function noteNpcJob(s:Session,a:TeamActor,event:JobTrace['event']){
 const trace=jobTraces.get(s);if(!trace||!a.intent)return;
 trace.rows.push({actorId:a.id,at:s.seconds,event,job:{...a.intent},phase:npcJobPhase(a.intent)});
 if(trace.rows.length>2048){trace.rows.shift();trace.dropped++;}
}
export function readNpcJobTrace(s:Session){return jobTraces.get(s)?.rows.slice()??[];}

/** Read-only QA summary over the retained window, not an AI input. A
 * truncated trace or capture started mid-episode is explicitly partial.
 * Unfinished episodes are not failures, and stationary completions may
 * legitimately need no movement. No per-tick work is added. */
export function summarizeNpcJobTrace(s:Session){
 const trace=jobTraces.get(s);
 const rows=trace?.rows??[];
 const active=new Map<string,JobTrace>();
 const outcomes={completed:0,failed:0,interrupted:0};
 const byKind:Partial<Record<NonNullable<TeamActor['intent']>['kind'],number>>={};
 let chosen=0,firstActions=0,unmatchedOutcomes=0,routeRetries=0,routeRejections=0;
 let latencyTotal=0;
 for(const row of rows){
  if(row.event==='chosen'){
   chosen++;byKind[row.job.kind]=(byKind[row.job.kind]??0)+1;
   active.set(row.actorId,row);
  }else if(row.event==='first-action'){
   if(row.job.firstActionAt!==undefined){
    firstActions++;latencyTotal+=Math.max(0,row.job.firstActionAt-row.job.chosenAt);
   }
  }else if(row.event==='outcome'&&row.job.outcome){
   outcomes[row.job.outcome]++;
   const entry=active.get(row.actorId);
   if(entry?.job.chosenAt===row.job.chosenAt&&entry.job.kind===row.job.kind)active.delete(row.actorId);
   else unmatchedOutcomes++;
  }else if(row.event==='route-retry')routeRetries++;
  else if(row.event==='route-rejected')routeRejections++;
 }
 return {events:rows.length,dropped:trace?.dropped??0,chosen,byKind,firstActions,
  meanFirstActionSeconds:firstActions?latencyTotal/firstActions:null,
  outcomes,unmatchedOutcomes,open:active.size,routeRetries,routeRejections};
}
