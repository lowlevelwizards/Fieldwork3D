/** Simulated campaign dates only. No real-time ticking, fabricated results or
 * hidden incident facts. Calendar receipts remain distinct from field reports. */
import type {CampaignState,Contract} from './campaign-state.ts';
import {dispatchNarrative} from './briefing/dispatch-narrative.ts';
import {initialDispatchDepartment,applyDispatchStandingDelta} from './dispatch-department.ts';
import {canDeployPersonnel} from './campaign-personnel-readiness.ts';
export type ResponseTiming=NonNullable<Contract['responseTiming']>;
export type ResponseCalendarEvent={caseId:string;title:string;day:number;kind:'deferred'|'recalled'|'transferred'|'missed'|'reopened';timing:ResponseTiming;standingDelta:number;reason?:'capacity'|'priority'};
export const responseTiming=(job:Contract):ResponseTiming=>job.responseTiming??'planned';
export const responseIsQueued=(job:Contract)=>job.dispatchQueueDays!==undefined;
export const responseIsDeferred=(job:Contract,day:number)=>job.status==='available'&&!responseIsQueued(job)&&(job.deferredUntil??0)>day;
export const responseIsActionable=(job:Contract,day:number)=>job.status==='available'&&!responseIsQueued(job)&&job.deadline>=day&&!responseIsDeferred(job,day);
export function responsePriority(a:Contract,b:Contract,day:number){
 const rank=(k:Contract)=>responseIsDeferred(k,day)?3:responseTiming(k)==='immediate'?0:responseTiming(k)==='urgent'?1:2;
 return rank(a)-rank(b)||a.deadline-b.deadline||a.id.localeCompare(b.id);
}
const validDay=(n:unknown)=>typeof n==='number'&&Number.isInteger(n)&&n>=1&&n<=1000006;
export function validResponseSchedule(k:Contract,dispatch:boolean):boolean{
 if(responseIsQueued(k)&&(!dispatch||k.status!=='available'||k.acceptedDay!==undefined||k.deferredUntil!==undefined||!Number.isSafeInteger(k.dispatchQueueDays)||k.dispatchQueueDays!<0||k.dispatchQueueDays!>1000006))return false;
 const has=k.offeredDay!==undefined||k.deferredUntil!==undefined||k.acceptedDay!==undefined||k.responseClosure!==undefined||k.rescheduled!==undefined;
 if(!has)return true;
 if(!dispatch)return false;
 return (k.offeredDay===undefined||validDay(k.offeredDay)&&k.offeredDay<=k.deadline)&&
 (k.deferredUntil===undefined||validDay(k.deferredUntil)&&k.deferredUntil<=k.deadline&&k.status==='available'&&responseTiming(k)!=='immediate')&&
 (k.acceptedDay===undefined||validDay(k.acceptedDay)&&k.acceptedDay<=k.deadline&&(k.offeredDay===undefined||k.acceptedDay>=k.offeredDay)&&['accepted','completed','failed'].includes(k.status))&&
 (k.responseClosure===undefined||['transferred','missed'].includes(k.responseClosure)&&k.status==='expired')&&
 (k.rescheduled===undefined||k.rescheduled===true);
}
export function validResponseCalendar(raw:unknown,day:number):raw is ResponseCalendarEvent[]{
 return Number.isInteger(day)&&Array.isArray(raw)&&raw.length<=200&&raw.every(e=>e&&typeof e.caseId==='string'&&e.caseId.length>0&&e.caseId.length<=256&&typeof e.title==='string'&&e.title.length<=200&&validDay(e.day)&&e.day<=day&&['deferred','recalled','transferred','missed','reopened'].includes(e.kind)&&['immediate','urgent','planned'].includes(e.timing)&&Number.isInteger(e.standingDelta)&&e.standingDelta>=-4&&e.standingDelta<=0&&(e.reason===undefined||['capacity','priority'].includes(e.reason)));
}
export function classifyIndependentResponse(kind:Contract['kind'],seed:number):{responseTiming:ResponseTiming;days:number}{
 const roll=(seed>>>8)%100;
 if(kind==='rescue')return roll<60?{responseTiming:'immediate',days:0}:{responseTiming:'urgent',days:1};
 if(kind==='hold'||kind==='clear')return roll<25?{responseTiming:'immediate',days:0}:roll<60?{responseTiming:'urgent',days:1}:{responseTiming:'planned',days:3};
 return {responseTiming:'planned',days:4};
}
/** Offer-time policy only. A response window is independent of the threat
 * band, and is never recomputed on reload, defer, or acceptance. Keep at
 * least one forgiving routine patrol opportunity available. */
export function contextualResponseWindow(k:Pick<Contract,'kind'|'seed'|'dispatchCase'>,
 options:{protectedRoutine?:boolean;emergencyAlreadyOpen?:boolean}={}):{responseTiming:ResponseTiming;days:number}{
 const band=k.dispatchCase?.careerBand;
 if(options.protectedRoutine)return {responseTiming:'planned',days:3};
 const id=k.dispatchCase?.incidentId;
 const roll=(Math.imul(k.seed^0x43dc14af,0x85ebca6b)>>>0)%100;
 const welfare=id==='welfare-response'||id==='missing-person'||id==='isolated-employee';
 const security=k.kind==='clear'||k.kind==='hold';
 const urgentLead=id==='fugitive-lead'||id==='witness-recovery'||id==='organizer-apprehension';
 let timing:ResponseTiming='planned';
 if(welfare)timing=roll<25?'immediate':roll<75?'urgent':'planned';
 else if(security)timing=roll<10?'immediate':roll<48?'urgent':'planned';
 else if(urgentLead)timing=roll<32?'urgent':'planned';
 else if(k.kind==='rescue')timing=roll<45?'urgent':'planned';
 // Patrol teams get genuine urgency without an unavoidable same-day deadline.
 if(timing==='immediate'&&(band===0||options.emergencyAlreadyOpen))timing='urgent';
 return {responseTiming:timing,days:timing==='immediate'?0:timing==='urgent'?1:k.kind==='intel'?4:3};
}
export function responseWindowView(k:Contract,day:number){
 if(responseIsQueued(k))return {priority:'scheduled',label:'Pending assignment',due:'Not assigned',days:k.dispatchQueueDays!,actionable:false,deferred:false,standingLoss:0,consequence:'No response window runs before assignment.',window:'Awaiting an available assignment slot',preparation:'Planning does not advance the duty calendar.'};
 const timing=responseTiming(k),days=Math.max(0,k.deadline-day),deferred=responseIsDeferred(k,day);
 const actionable=responseIsActionable(k,day);
 const due=days===0?'Today':days===1?'Tomorrow':'In '+days+' days';
 const priority=deferred?'scheduled':timing==='immediate'?'emergency':timing==='urgent'?'urgent':days<=1?'closing':'planned';
 const label=deferred?'Scheduled':timing==='immediate'?'Emergency':timing==='urgent'?'Time-sensitive':days<=1?'Window closing':'Planned';
 const standingLoss=timing==='immediate'?4:timing==='urgent'?2:0;
 const consequence=standingLoss?'Missing this window can cost up to '+standingLoss+' department standing.':'Missing this window closes the offer without a field outcome.';
 return {priority,label,due,days,actionable,deferred,standingLoss,consequence,
  window:deferred?'Scheduled for day '+k.deferredUntil+' · due '+due.toLowerCase():'Due '+due.toLowerCase(),
  preparation:'Planning and equipment preparation do not advance the duty calendar.'};
}
export function calendarProjection(c:CampaignState){
 const open=c.contracts.filter(k=>k.status==='available'&&!responseIsQueued(k)&&k.deadline>=c.day).sort((a,b)=>responsePriority(a,b,c.day));
 const actionable=open.filter(k=>responseIsActionable(k,c.day));
 const ready=c.operators.filter(o=>canDeployPersonnel(o,true)).length;
 const assigned=c.operators.filter(o=>c.squadIds.includes(o.id)&&canDeployPersonnel(o,true)).length;
 return {open,actionable,queued:c.contracts.filter(responseIsQueued),deferred:open.filter(k=>responseIsDeferred(k,c.day)),expiring:open.filter(k=>k.deadline===c.day),emergency:actionable.filter(k=>responseTiming(k)==='immediate'),ready,assigned,history:(c.responseCalendar??[]).slice(-8).reverse()};
}
export function responseScheduleLabel(k:Contract,day:number){
 if(responseIsQueued(k))return 'PENDING ASSIGNMENT';
 if(k.responseClosure==='transferred')return 'TRANSFERRED';
 if(k.responseClosure==='missed')return 'WINDOW MISSED';
 if(responseIsDeferred(k,day))return 'SCHEDULED DAY '+k.deferredUntil;
 if(responseTiming(k)==='immediate')return 'EMERGENCY · TODAY';
 if(responseTiming(k)==='urgent')return 'URGENT · DUE DAY '+k.deadline;
 return 'PLANNED · DUE DAY '+k.deadline;
}
function record(c:CampaignState,k:Contract,kind:ResponseCalendarEvent['kind'],day:number,penalty=0,reason?:ResponseCalendarEvent['reason']):CampaignState{
 const department=c.dispatchDepartment??initialDispatchDepartment();
 const actual=applyDispatchStandingDelta(department.standing,penalty)-department.standing;
 const event:ResponseCalendarEvent={caseId:k.id,title:(dispatchNarrative(k)?.title??k.title).slice(0,200),day,kind,timing:responseTiming(k),standingDelta:actual,...(reason?{reason}:{})};
 return {...c,responseCalendar:[...(c.responseCalendar??[]),event].slice(-200),...(actual?{dispatchDepartment:{...department,standing:department.standing+actual}}:{})};
}
const unlocked=(c:CampaignState)=>c.rules?.template==='dispatch'&&!c.activeContractId;
function replaceCase(c:CampaignState,k:Contract):CampaignState{return {...c,contracts:c.contracts.map(j=>j.id===k.id?k:j)};}
export function deferResponse(c:CampaignState,id:string):CampaignState{
 const k=c.contracts.find(j=>j.id===id);
 if(!unlocked(c)||!k||!responseIsActionable(k,c.day)||responseTiming(k)==='immediate'||k.deadline<=c.day)return c;
 return record(replaceCase(c,{...k,deferredUntil:c.day+1}),k,'deferred',c.day);
}
export function recallResponse(c:CampaignState,id:string):CampaignState{
 const k=c.contracts.find(j=>j.id===id);
 if(!unlocked(c)||!k||!responseIsDeferred(k,c.day)||k.deadline<c.day)return c;
 const {deferredUntil:_,...rest}=k;
 return record(replaceCase(c,rest),k,'recalled',c.day);
}
export function transferResponse(c:CampaignState,id:string):CampaignState{
 const k=c.contracts.find(j=>j.id===id);
 if(!unlocked(c)||!k||k.status!=='available'||responseIsQueued(k)||k.deadline<c.day||k.recoveryOperatorId)return c;
 const ready=calendarProjection(c).ready;
 const {deferredUntil:_,...rest}=k;
 // Responsible transfer with no deployable personnel is not abandonment.
 const reason=ready===0?'capacity':'priority';
 const penalty=ready>0&&responseTiming(k)==='immediate'?-1:0;
 return reconcileDispatchCaseBoard(record(replaceCase(c,{...rest,status:'expired',responseClosure:'transferred'}),k,'transferred',c.day,penalty,reason));
}
/** Only a revealed, missed planned follow-up is eligible, once. No new evidence,
 * no duplicate field result and no claim about what happened off-screen. */
export function canReopenResponse(c:CampaignState,k:Contract){
 return unlocked(c)&&c.day<1000000&&k.status==='expired'&&k.responseClosure==='missed'&&!k.rescheduled&&responseTiming(k)==='planned'&&!!k.followUpOf&&!k.recoveryOperatorId&&!c.history.some(r=>r.contractId===k.id)&&
 c.contracts.some(parent=>parent.id===k.followUpOf&&['completed','failed'].includes(parent.status));
}
export function reopenResponse(c:CampaignState,id:string):CampaignState{
 const k=c.contracts.find(j=>j.id===id);if(!k||!canReopenResponse(c,k))return c;
 const {responseClosure:_,...rest}=k;
 return reconcileDispatchCaseBoard(record(replaceCase(c,{...rest,status:'available',deadline:c.day+2,offeredDay:c.day,rescheduled:true}),k,'reopened',c.day));
}
/** Called only when the campaign's explicit day advances. Never creates a
 * report, success, casualty, reward, evidence or completed response. */
export function expireDispatchResponses(c:CampaignState,day:number):CampaignState{
 if(c.rules?.template!=='dispatch')return c;
 let next=c;
 for(const k of c.contracts){
  if(k.status!=='available'||responseIsQueued(k)||k.deadline>=day)continue;
  const {deferredUntil:_,...rest}=k;
  const penalty=responseTiming(k)==='immediate'?-4:responseTiming(k)==='urgent'?-2:0;
  next=record(replaceCase(next,{...rest,status:'expired',responseClosure:'missed'}),k,'missed',day,penalty);
 }
 // Scheduled cases become actionable without changing their original deadline.
 return {...next,contracts:next.contracts.map(k=>{
  if(k.deferredUntil===undefined||k.deferredUntil>day)return k;
  const {deferredUntil:_,...rest}=k;return rest;
 })};
}

/** Three regular assigned calls plus one emergency. Overflow is an unassigned
 * lead, not a missed response. No time, funds or accepted case mutation. */
export function reconcileDispatchCaseBoard(c:CampaignState):CampaignState{
 if(!c.dispatchCareerProfile||c.rules?.template!=='dispatch'||c.activeContractId)return c;
 const day=c.day;
 const candidates=c.contracts.filter(k=>k.status==='available'&&(responseIsQueued(k)||k.deadline>=day));
 const due=(k:Contract)=>responseIsQueued(k)?day+k.dispatchQueueDays!:k.deadline;
 const order=(a:Contract,b:Contract)=>Number(responseIsQueued(a))-Number(responseIsQueued(b))||due(a)-due(b)||a.id.localeCompare(b.id);
 const emergencies=candidates.filter(k=>responseTiming(k)==='immediate').sort(order);
 const ordinary=candidates.filter(k=>responseTiming(k)!=='immediate');
 const selected=new Set<string>();
 if(emergencies.length)selected.add(emergencies[0].id);
 // Previously assigned ordinary calls are retained before assigning new leads.
 const carried=ordinary.filter(k=>!responseIsQueued(k)&&(k.offeredDay??0)<day).sort(order);
 const dayRoll=((Math.imul(c.seed^day,0x45d9f3b)>>>0)%10);
 const variedAvailable=ordinary.some(k=>(k.dispatchCase?.careerBand??0)>0&&!k.recoveryOperatorId);
 const capacity=c.dispatchAuthorizations&&day>1?Math.min(3,Math.max(carried.length,variedAvailable&&c.dispatchDepartment!.standing>=35?2:1,dayRoll<2?1:dayRoll<7?2:3)):3;
 const ordinaryCount=()=>selected.size-Number(emergencies.length>0);
 const choose=(k:Contract|undefined)=>{if(k&&ordinaryCount()<capacity)selected.add(k.id);};
 if(c.dispatchAuthorizations)for(const k of carried)choose(k);
 choose(ordinary.filter(k=>!!k.recoveryOperatorId).sort(order)[0]);
 choose(ordinary.filter(k=>k.dispatchCase?.careerBand===0&&responseTiming(k)==='planned'&&due(k)>day&&!k.recoveryOperatorId).sort(order)[0]);
 // Protect routine availability without filling every free slot with routine work.
 // Assign a different band whenever the board has capacity; never pause a carried window.
 if(c.dispatchAuthorizations&&capacity>=2&&!ordinary.some(k=>selected.has(k.id)&&(k.dispatchCase?.careerBand??0)>0&&!k.recoveryOperatorId)){
  const varied=ordinary.filter(k=>(k.dispatchCase?.careerBand??0)>0&&!k.recoveryOperatorId).sort(order);
  choose(varied[0]);
 }
 const ranked=ordinary.slice().sort((a,b)=>Number(!!b.recoveryOperatorId)-Number(!!a.recoveryOperatorId)||Number(responseIsQueued(a))-Number(responseIsQueued(b))||Number(responseTiming(b)==='urgent')-Number(responseTiming(a)==='urgent')||order(a,b));
 for(const k of ranked)if(selected.size-Number(emergencies.length>0)<capacity)selected.add(k.id);
 const overflow=c.dispatchAuthorizations?emergencies.slice(1):[];
 const transferred=new Set(overflow.map(k=>k.id));
 if(!overflow.length&&!candidates.some(k=>selected.has(k.id)===responseIsQueued(k)))return c;
 const projected=c.contracts.map(k=>{
  if(k.status!=='available'||(!responseIsQueued(k)&&k.deadline<day))return k;
  if(transferred.has(k.id)){const {dispatchQueueDays:_,deferredUntil:__,...rest}=k;return {...rest,status:'expired' as const,responseClosure:'transferred' as const};}
  if(selected.has(k.id)){
   if(!responseIsQueued(k))return k;
   const {dispatchQueueDays:remaining,...rest}=k;
   return {...rest,offeredDay:day,deadline:Math.min(1000006,day+remaining!)};
  }
  if(responseIsQueued(k))return k;
  const {deferredUntil:_,...rest}=k;
  return {...rest,dispatchQueueDays:Math.max(0,k.deadline-day)};
 });
 let next:CampaignState={...c,contracts:[...projected.filter(k=>!responseIsQueued(k)),...projected.filter(responseIsQueued)]};
 for(const k of overflow)next=record(next,k,'transferred',day,0,'capacity');
 return next;
}
