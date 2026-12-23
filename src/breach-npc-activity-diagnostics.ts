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
const jobTraces=new WeakMap<Session,JobTrace[]>();
export function enableNpcJobTrace(s:Session,enabled=true){
 if(enabled)jobTraces.set(s,[]);else jobTraces.delete(s);
}
export function noteNpcJob(s:Session,a:TeamActor,event:JobTrace['event']){
 const trace=jobTraces.get(s);if(!trace||!a.intent)return;
 trace.push({actorId:a.id,at:s.seconds,event,job:{...a.intent},phase:npcJobPhase(a.intent)});
 if(trace.length>2048)trace.shift();
}
export function readNpcJobTrace(s:Session){return (jobTraces.get(s)??[]).slice();}
