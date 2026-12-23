/** Verbal tactical reports are physical events, not global knowledge sharing. */
import type {Pt,Door,Segment} from './breach-core.ts';
import {heardIntensity} from './breach-acoustics.ts';
import {freshEvidenceAt,type AwarenessObservation} from './breach-awareness.ts';
import type {GroupRole} from './breach-ai-coordination.ts';
export type TacticalReport={
 id:number;senderId:string;at:number;origin:Pt;estimate:Pt;
 uncertainty:number;deliveredTo:string[];coordinated?:boolean;
 source?:'visual'|'auditory';sourceEventId?:number;
 kind?:'warning'|'area-checked';
 assignedRoles?:Record<string,GroupRole>;
 /** Optional non-positional context on an existing audible warning. */
 objectiveNotice?:import('./breach-ai-mission-response.ts').ObjectiveNotice;
};
export function reportToListener(report:TacticalReport,listenerId:string,
 listenerPosition:Pt,doors:readonly Door[],walls:readonly Segment[],
 now:number):AwarenessObservation|null{
 if(listenerId===report.senderId||!freshEvidenceAt(report.at,now,1.5))return null;
 const clarity=heardIntensity(report.origin,listenerPosition,235,doors,walls);
 if(clarity<.18)return null;
 return {id:'report/'+report.id+'/'+listenerId,
  observerId:listenerId,at:now,source:'reported',
  kind:report.kind==='area-checked'?'area-checked':'hostile-warning',estimate:{...report.estimate},
  uncertainty:report.uncertainty+Math.round((1-clarity)*65)};
}
