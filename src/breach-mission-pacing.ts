/** Retrospective mission pacing from actual sim events, never predictions.
 * Player-facing only after the run; no hidden opponent coordinates or
 * generated scenario truth is consulted.
 */
import type {BattleEvent} from './breach-combat.ts';
export type MissionPacing={
 firstContactAt:number|null;firstShotAt:number|null;
 objectiveAt:number|null;extractionAt:number|null;
 objectiveDeliveredAt:number|null;closeoutAt:number|null;
 closeoutKind:'extraction'|'handover'|'withdrawal'|null;
 postObjectiveShotEvents:number|null;
 contactToObjective:number|null;objectiveToExtraction:number|null;
 };
const elapsed=(a:number|null,b:number|null)=>a===null||b===null?null:
 Math.max(0,Math.round((b-a)*10)/10);
const earlier=(a:number|null,b:number)=>a===null?b:Math.min(a,b);
const legacyObjective=new Set(['OBJECTIVE SECURED','PERSON FOUND','POSITION HELD','DOCUMENTS RECOVERED','TARGET SECURED']);
export function summarizeMissionPacing(events:readonly BattleEvent[]):MissionPacing{
 let firstContactAt:number|null=null,firstShotAt:number|null=null,
  objectiveAt:number|null=null,extractionAt:number|null=null,
  objectiveDeliveredAt:number|null=null,closeoutAt:number|null=null;
 let closeoutKind:MissionPacing['closeoutKind']=null;
 for(const e of events){
  if(e.kind==='intel'&&(e.meta?.action==='spot'||e.text.includes('SPOTTED')))
   firstContactAt=earlier(firstContactAt,e.t);
  if(e.kind==='shot')firstShotAt=earlier(firstShotAt,e.t);
  if(e.kind!=='objective')continue;
  if(e.meta?.action==='objective-secure'||legacyObjective.has(e.text))
   objectiveAt=earlier(objectiveAt,e.t);
  if(e.text==='INTEL EXTRACTED'||e.text==='CAPTIVE EXTRACTED'||
      e.text==='CIVILIAN EXTRACTED'&&e.meta?.objectId==='rescue')
   objectiveDeliveredAt=earlier(objectiveDeliveredAt,e.t);
  const ended=e.text==='MISSION COMPLETE'?'extraction':
   e.text==='SCENE HANDED OVER'?'handover':
   e.meta?.action==='withdrawal-complete'||e.text==='SQUAD WITHDRAWN'?'withdrawal':null;
  if(ended==='extraction')extractionAt=earlier(extractionAt,e.t);
  if(ended&&(closeoutAt===null||e.t<closeoutAt)){
   closeoutAt=e.t;closeoutKind=ended;
  }
 }
 // Historical recordings may not contain a distinct delivery event. Never
 // infer it from a generic civilian/suspect evacuation or prior clearance.
 let postObjectiveShotEvents:number|null=null;
 if(objectiveAt!==null){
  const after=objectiveAt;
  postObjectiveShotEvents=events.reduce((sum,e)=>sum+
   Number(e.kind==='shot'&&e.t>after&&(closeoutAt===null||e.t<=closeoutAt)),0);
 }
 return {firstContactAt,firstShotAt,objectiveAt,extractionAt,
  objectiveDeliveredAt,closeoutAt,closeoutKind,postObjectiveShotEvents,
  contactToObjective:elapsed(firstContactAt,objectiveAt),
  objectiveToExtraction:elapsed(objectiveAt,extractionAt)};
}
export function formatMissionPacing(events:readonly BattleEvent[]):string{
 const p=summarizeMissionPacing(events);
 const stamp=(t:number|null)=>t===null?'—':Math.floor(t/60)+
   ':'+String(Math.floor(t%60)).padStart(2,'0');
 const length=(t:number|null)=>t===null?'—':t.toFixed(1)+'s';
 return 'FIRST CONFIRMED CONTACT '+stamp(p.firstContactAt)+
   ' · FIRST SHOT '+stamp(p.firstShotAt)+'\n'+
   'OBJECTIVE REACHED '+stamp(p.objectiveAt)+
   ' · OBJECTIVE DELIVERED '+stamp(p.objectiveDeliveredAt)+'\n'+
   'CLOSEOUT '+(p.closeoutKind?.toUpperCase()??'—')+' '+stamp(p.closeoutAt)+'\n'+
   'CONTACT → OBJECTIVE '+length(p.contactToObjective)+
   ' · OBJECTIVE → EXIT '+length(p.objectiveToExtraction);
}
