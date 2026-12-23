/** Mission identity may change a person's priorities, not their knowledge.
 * The session motor chooses and validates actual reachable destinations.
 */
import type {AiMotivation} from './breach-ai-group-profiles.ts';
import type {OperationKind} from './breach-operations.ts';
import type {EncounterRole} from './worldgen/encounter-types.ts';
import type {BattleEvent} from './breach-combat.ts';
import type {Pt} from './breach-core.ts';
export type MissionResponseFacts={
 mission:OperationKind;role:EncounterRole|undefined;
 confirmedSight:boolean;heardAlarm:boolean;hasEstimate:boolean;
 isAlreadyWithdrawing:boolean;secondsSinceAttempt:number;
 motivation?:AiMotivation;
 /** Optional game pacing gate for the designated capture target. */
 alertedFor?:number;
};
export function captureTargetMayWithdraw(f:MissionResponseFacts):boolean{
 return (f.mission==='capture'&&f.role==='target'||f.motivation==='avoid-capture')&&
  !f.isAlreadyWithdrawing&&f.secondsSinceAttempt>=6&&
  f.hasEstimate&&(f.confirmedSight||f.heardAlarm)&&
  (f.alertedFor===undefined||f.alertedFor>=2.5);
}

/** Context changes defense priority, not world knowledge. An assigned
 * guard who actually hears danger near their post should not abandon it
 * just because another position is closer to the acoustic estimate. */
export type ObjectiveDefenseFacts={
 mission:OperationKind;role:EncounterRole|undefined;
 distanceToPost:number;distanceOfEvidenceToPost:number;
 heardActionableEvidence:boolean;directSight:boolean;
 suppression:number;motivation?:AiMotivation;
};
export function shouldProtectObjective(f:ObjectiveDefenseFacts):boolean{
 return missionObjectiveResponse(f)!=='investigate';
}

/** Mission goal is assigned geography, never knowledge of hostile location.
 * The same personally heard cue can justify different defensive intentions.
 * World-safe cover and physical movement remain owned by the motor.
 */
export type ObjectiveResponse='hold-post'|'observe-approach'|'investigate';
export function missionObjectiveResponse(f:ObjectiveDefenseFacts):ObjectiveResponse{
 if(!f.heardActionableEvidence||f.directSight||f.suppression>=.7)
  return 'investigate';
 const assigned=f.role==='sentry'||f.role==='reserve'||f.role==='leader';
 if(!assigned)return 'investigate';
 // An actual assigned security duty makes remaining at a nearby post more
 // likely, rather than sending all guards after every ambiguous noise.
 if(f.motivation==='protect-assignment'&&f.mission!=='clear'&&
   f.distanceToPost<=120&&f.distanceOfEvidenceToPost<=160)return 'hold-post';
 if(f.mission==='hold'&&f.distanceToPost<=175&&
    f.distanceOfEvidenceToPost<=260)return 'hold-post';
 if(f.mission==='intel'&&f.distanceToPost<=135&&
    f.distanceOfEvidenceToPost<=190)return 'hold-post';
 if(f.mission==='rescue'&&f.distanceToPost<=120&&
    f.distanceOfEvidenceToPost<=190)return 'observe-approach';
 if(f.mission==='capture'&&f.distanceToPost<=140&&
    f.distanceOfEvidenceToPost<=220)return 'observe-approach';
 return 'investigate';
}

/** An abstract, finite awareness lease for an existing investigation job.
 * Only characters with an assigned objective duty can infer urgency from
 * credible local evidence. No new observations, destinations or permissions.
 * A witnessed pickup extends that lease, not a mission-wide difficulty switch.
 */
export function objectiveAttentionSeconds(f:{
 mission:OperationKind;role:EncounterRole|undefined;
 distanceToPost:number;distanceOfEvidenceToPost:number;
 credibleEvidence:boolean;witnessedCompletion?:boolean;
}):number{
 if(f.mission!=='intel'&&f.mission!=='rescue'&&f.mission!=='capture')return 0;
 if(f.role!=='sentry'&&f.role!=='reserve'&&f.role!=='leader')return 0;
 if(!f.credibleEvidence||f.distanceToPost>140||f.distanceOfEvidenceToPost>140)return 0;
 return f.witnessedCompletion?9:5;
}
/** Per-character mission pacing state derived solely from already accepted
 * game observations. A witnessed milestone is not overwritten by another
 * ordinary cue; an expired lease returns to ordinary behavior. This is not
 * a second NPC job owner and never grants a target or action. */
export type ObjectivePressureLease={
 phase:'objective-threatened'|'objective-departure-suspected'|'objective-secured'|'objective-departing';until:number;
 /** Directly observed participant at the objective; proximity alone is not
  * proof of completing it. Not the moving player objective marker. */
 witness?:{contributorId:string;origin:Pt;proximityOnly?:true;initialDistance?:number};
 /** A personally heard mission-context report, never a visual witness. */
 reported?:true;
};
export function renewObjectivePressure(
 previous:ObjectivePressureLease|undefined,now:number,
 seconds:number,witnessedCompletion:boolean,motivation?:AiMotivation
):ObjectivePressureLease|undefined{
 if(seconds<=0)return previous;
 const active=previous&&previous.until>now?previous:undefined;
 // Ordinary cues never keep a specific witnessed departure alive forever.
 if((active?.reported||active?.witness&&active.phase!=='objective-threatened')&&!witnessedCompletion)return active;
 const phase=witnessedCompletion&&(active?.reported||active?.witness?.proximityOnly)?'objective-secured':
  active?.phase==='objective-departing'?'objective-departing':
  active?.phase==='objective-departure-suspected'&&!witnessedCompletion?'objective-departure-suspected':
  witnessedCompletion||active?.phase==='objective-secured'?'objective-secured':'objective-threatened';
 // Individual dispositions vary how long a fictional character remains
 // interested in a milestone. Existing action ownership is untouched.
 const duration=seconds*(motivation==='survive'||motivation==='avoid-capture'?.75:1);
 const until=Math.max(active?.until??now,now+duration);
 return active?.phase===phase&&active.until===until?active:{phase,until,...(active?.witness?{witness:active.witness}:{})};
}
export function objectivePressurePhase(lease:ObjectivePressureLease|undefined,now:number){
 return lease&&lease.until>now?lease.phase:'routine';
}
export function objectiveInspectionDwell(seconds:number,now:number,until?:number,phase?:ObjectivePressureLease['phase']):number{
 // Slightly more purposeful pacing only at the next natural job checkpoint.
 // No accelerated acquisition, new routing, or interrupted existing action.
 return until!==undefined&&now<until?seconds*(phase==='objective-departing'?.65:phase==='objective-secured'?.72:phase==='objective-departure-suspected'?.75:.8):seconds;
}

/** The caller supplies a personally confirmed visible contributor, never the
 * current unseen roster. Recognition is limited to the short event tail. */
export function witnessedObjectiveCompletion(events:readonly BattleEvent[],now:number,
 confirmedVisible:{id:string;p:Pt}):boolean{
 for(let i=events.length-1;i>=0&&i>=events.length-8;i--){
  const event=events[i];
  if(now-event.t>.3)break;
  if(now>=event.t&&event.meta?.action==='objective-secure'&&
     event.meta.contributorId===confirmedVisible.id&&event.p&&
     Math.hypot(confirmedVisible.p.x-event.p.x,confirmedVisible.p.y-event.p.y)<=36)return true;
 }
 return false;
}

/** Only a previously seen objective participant can establish departure
 * from the observed objective. Proximity alone remains a suspicion. Do not read the player's route, current
 * objective marker, extraction point, or movement order. No new contact or
 * job is created; the existing inspection lifecycle can consume the phase. */
export function observeObjectiveDeparture(
 previous:ObjectivePressureLease|undefined,now:number,visible:{id:string;p:Pt},
 motivation?:AiMotivation
):ObjectivePressureLease|undefined{
 const witness=previous?.witness;
 if(!previous||previous.until<=now||!witness||visible.id!==witness.contributorId||
    Math.hypot(visible.p.x-witness.origin.x,visible.p.y-witness.origin.y)<45+(witness.initialDistance??0))return previous;
 const phase=witness.proximityOnly?'objective-departure-suspected':'objective-departing';
 const until=Math.max(previous.until,now+(witness.proximityOnly?5:9)*(motivation==='survive'||motivation==='avoid-capture'?.75:1));
 return previous.phase===phase&&until===previous.until?previous:{phase,until,witness};
}

/** Latch a locally witnessed milestone once. Ordinary sound/report cues
 * may renew attention but cannot create or replace the witness. */
export function rememberObjectiveWitness(
 lease:ObjectivePressureLease|undefined,visible:{id:string;p:Pt}
):ObjectivePressureLease|undefined{
 if(!lease||lease.phase!=='objective-secured'||lease.witness&&!lease.witness.proximityOnly)return lease;
 const {reported,...personal}=lease;
 return {...personal,witness:{contributorId:visible.id,origin:{...visible.p}}};
}

/** A score/state cue piggybacks an existing audible NPC warning. It contains
 * no target ID, position, route, or extra observation. Never relay hearsay. */
export type ObjectiveNotice={phase:'objective-secured'|'objective-departing';until:number};
export function personallyWitnessedObjectiveNotice(
 lease:ObjectivePressureLease|undefined,now:number,visibleContributorId:string
):ObjectiveNotice|undefined{
 if(!lease?.witness||lease.until<=now||lease.witness.contributorId!==visibleContributorId||
    lease.witness.proximityOnly||
    (lease.phase!=='objective-secured'&&lease.phase!=='objective-departing'))return;
 return {phase:lease.phase,until:lease.until};
}
export function receiveObjectiveNotice(previous:ObjectivePressureLease|undefined,
 now:number,notice:ObjectiveNotice|undefined):ObjectivePressureLease|undefined{
 if(!notice||!Number.isFinite(notice.until)||notice.until<=now||
    (notice.phase!=='objective-secured'&&notice.phase!=='objective-departing'))return previous;
 const active=previous&&previous.until>now?previous:undefined;
 if(active?.witness&&!active.witness.proximityOnly)return active;
 if(active?.phase==='objective-departing'&&notice.phase==='objective-secured')return active;
 const until=Math.min(notice.until,now+9);
 if(active?.phase===notice.phase&&active.until>=until)return active;
 return {phase:notice.phase,until,reported:true};
}

/** Existing inspection wait can respond to a newly escalated phase without
 * restarting the job or extending an in-progress pause every simulation tick. */
export function objectiveInspectionDeadline(existing:number,seconds:number,now:number,
 lease:ObjectivePressureLease|undefined,legacyUntil?:number):number{
 const deadline=now+objectiveInspectionDwell(seconds,now,lease?.until??legacyUntil,lease?.phase);
 if(existing===0)return deadline;
 if((lease?.until??legacyUntil??-1)<=now)return existing;
 return Math.min(existing,deadline);
}

/** Seeing a participant near the assigned objective can support a later
 * suspicion of departure, but cannot claim that the objective was secured. */
export function rememberObjectiveProximity(
 lease:ObjectivePressureLease|undefined,visible:{id:string;p:Pt},objective:Pt=visible.p
):ObjectivePressureLease|undefined{
 if(!lease||lease.phase!=='objective-threatened'||lease.witness)return lease;
 return {...lease,witness:{contributorId:visible.id,origin:{...objective},proximityOnly:true,
   initialDistance:Math.hypot(visible.p.x-objective.x,visible.p.y-objective.y)}};
}
