/** Committed NPC job state; only the live controller chooses jobs. */
export type AIIntentKind='routine'|'orient'|'investigate'|'hold'|'engage'|'relocate'|'withdraw';
export type AIIntent={kind:AIIntentKind;chosenAt:number;reason:string;origin?:{x:number;y:number};firstActionAt?:number;settledAt?:number;routeRetries?:number;retryAt?:number;outcome?:'completed'|'failed'|'interrupted';outcomeReason?:string;endedAt?:number};
export type NpcJobPhase='entered'|'active'|'settled'|'completed'|'failed'|'interrupted';
/** Derived from the actual lifecycle; no independently mutable phase. */
export function npcJobPhase(job:AIIntent):NpcJobPhase{
 return job.outcome??(job.settledAt!==undefined?'settled':job.firstActionAt!==undefined?'active':'entered');
}
/** A never-heard sentinel (-1) is not a recent sound. Otherwise opening
 * seconds of every mission falsely trigger INVESTIGATE before any evidence.
 */
export function hasRecentSound(now:number,lastHeardAt:number,horizon=6):boolean{
 return lastHeardAt>=0&&now>=lastHeardAt&&now-lastHeardAt<horizon;
}
