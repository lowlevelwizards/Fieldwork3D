/** Admission of already observed game cues. This module cannot generate
 * observations, destinations, tasks, or authorize any physical action. */
import type {TeamActor} from './breach-game.ts';
import {freshEvidenceAt} from './breach-awareness.ts';
import {npcSoundResponse,type NpcIdentity} from './breach-ai-identity.ts';
import {soundPriority,type HeardEvidence} from './breach-sound-evidence.ts';
import {canAcceptNpcAssignment} from './breach-ai-task-state.ts';
import {actionableSound} from './breach-ai-investigation.ts';

type ReportProposal=NonNullable<TeamActor['pendingNpcReport']>;
export const NPC_SOUND_PAUSE_LIFETIME=2;
export const NPC_REPORT_LIFETIME=1.5;

/** Same ordering at intake and on resuming an occupied actor. No changes to
 * acoustic propagation or existing response classification. */
export function preferNpcSound(prior:HeardEvidence|null,candidate:HeardEvidence|null,
 identity?:NpcIdentity):HeardEvidence|null{
 if(!candidate)return prior;
 const next=soundPriority(npcSoundResponse(candidate.kind,candidate.intensity,identity));
 if(next===0)return prior;
 if(!prior)return candidate;
 const old=soundPriority(npcSoundResponse(prior.kind,prior.intensity,identity));
 return next>old||next===old&&(candidate.intensity>prior.intensity||
   candidate.intensity===prior.intensity&&candidate.at>prior.at)?candidate:prior;
}
export function pendingNpcSoundFor(now:number,exhaustedAt:number,
 pending:HeardEvidence|undefined,incoming:HeardEvidence|null,identity?:NpcIdentity):HeardEvidence|null{
 const usable=(e:HeardEvidence|null|undefined)=>e&&freshEvidenceAt(e.at,now,NPC_SOUND_PAUSE_LIFETIME,exhaustedAt)?e:null;
 return preferNpcSound(usable(pending),usable(incoming),identity);
}
export function freshNpcReport(proposal:ReportProposal|undefined,now:number,exhaustedAt=-Infinity):proposal is ReportProposal{
 return !!proposal&&freshEvidenceAt(proposal.at,now,NPC_REPORT_LIFETIME,exhaustedAt)&&
  freshEvidenceAt(proposal.sourceAt??proposal.at,now,NPC_REPORT_LIFETIME,exhaustedAt);
}
/** Pending proposal is not evidence ownership. Retain better local context
 * if the incoming report repeats the same area with less certainty. */
export function selectNpcReport(prior:ReportProposal|undefined,next:ReportProposal,
 now:number,exhaustedAt:number):ReportProposal|undefined{
 const old=freshNpcReport(prior,now,exhaustedAt)?prior:undefined;
 if(!freshNpcReport(next,now,exhaustedAt))return old;
 if(!old)return next;
 if(old.id===next.id||next.at<old.at)return old;
 const redundant=!actionableSound('investigate',next.estimate,next.uncertainty,old.estimate);
 if(redundant&&next.uncertainty>=old.uncertainty)return old;
 return next;
}

export type NpcReportDisposition='accept'|'defer'|'discard';
/** Keep the same eligibility and physical boundaries, but distinguish a
 * temporary commitment from a stale/duplicate/superseded proposal. */
export function npcReportDisposition(a:TeamActor,proposal:ReportProposal,now:number,
 hasDirectObservation:boolean,freshAlarm:boolean):NpcReportDisposition{
 if(!freshNpcReport(proposal,now,a.suspicion.searchExhaustedAt)||
    a.health<=0||a.surrendered||a.alert==='retreat'||a.retreatPoint||
    hasDirectObservation||freshAlarm||a.intent?.kind==='engage')return 'discard';
 const activeSearch=a.intent?.kind==='investigate'&&!a.intent.outcome?
  a.searchOrigin??a.contact:null;
 if(activeSearch&&!actionableSound('investigate',proposal.estimate,proposal.uncertainty,activeSearch))return 'discard';
 if(a.alert==='cover'&&a.heard&&Math.hypot(a.heard.x-proposal.estimate.x,a.heard.y-proposal.estimate.y)<
    Math.max(45,proposal.uncertainty))return 'discard';
 if(a.traversal||a.traversalPending||a.squeeze||a.doorTraversal||
    a.enemyDoorReaction||a.flashUntil>now||!canAcceptNpcAssignment(a,now))return 'defer';
 return 'accept';
}
