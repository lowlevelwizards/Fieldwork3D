/** Bounded, personal inspection records. A received area-clear message
 * is not a target observation, and fresh evidence supersedes old checks. */
import type {Pt} from './breach-core.ts';
import type {AIIntent} from './breach-ai-policy.ts';
import type {SuspicionMemory} from './breach-ai-suspicion.ts';
export type CheckedArea={p:Pt;at:number;source:'personal'|'report'};
const nearby=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y)<26;
export function recentlyChecked(areas:readonly CheckedArea[],p:Pt,now:number,newEvidenceAt:number):boolean{
 return areas.some(a=>a.at>=newEvidenceAt&&now>=a.at&&now-a.at<25&&nearby(a.p,p));
}
export function rememberChecked(areas:CheckedArea[],p:Pt,now:number,
 newEvidenceAt:number,source:CheckedArea['source']):boolean{
 if(recentlyChecked(areas,p,now,newEvidenceAt))return false;
 areas.push({p:{...p},at:now,source});
 if(areas.length>16)areas.shift();
 return true;
}

/** A route failure is not evidence that an area has been inspected. */
export function canRecordInspection(recovering:boolean,remainingDistance:number,now:number,pauseUntil:number):boolean{
 return !recovering&&remainingDistance<35&&pauseUntil>0&&now>=pauseUntil;
}

/** A generic inspection is invalidated by a genuinely new accepted job,
 * not every faint observation that updates the separate suspicion memory. */
export function inspectionEvidenceEpoch(intent:AIIntent|null,suspicion:SuspicionMemory):number{
 return intent?.kind==='investigate'&&!intent.outcome?intent.chosenAt:suspicion.lastEvidenceAt;
}
export type InspectionProbeCursor={
 origin:Pt;target:Pt;revision:number;mode:'approach'|'expand';cursor:number;job:AIIntent|null;
};
/** Keep elective probe progress only for the same active episode and
 * unchanged physical context. No new candidate or path is calculated here. */
export function resumeInspectionCursor(prior:InspectionProbeCursor|undefined,
 job:AIIntent|null,origin:Pt,target:Pt,revision:number,mode:InspectionProbeCursor['mode']):number{
 return prior&&prior.job===job&&job&&!job.outcome&&prior.mode===mode&&prior.revision===revision&&
  prior.origin.x===origin.x&&prior.origin.y===origin.y&&
  prior.target.x===target.x&&prior.target.y===target.y?prior.cursor:0;
}
