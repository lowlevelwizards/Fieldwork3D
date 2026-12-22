import {freshOfferMapIntel} from './campaign-map-intel-policy.ts';
import {verifiedContinuityReceipts,selectContinuityReceipt,completedContinuityObjective,firstSourceDepth} from './campaign-continuity-core.ts';
import {careerPressureFor,pressureCaseShape,investigationBand,type CareerPressure,type InvestigationPressure} from './dispatch-career-pressure.ts';
import {contextualResponseWindow,responseIsQueued} from './dispatch-response-calendar.ts';
import {retainDispatchNarrative} from './briefing/dispatch-narrative.ts';
import {type CareerCaseBand} from './dispatch-career-case-band.ts';
import {careerOfferBand,withCareerCaseBand} from './dispatch-career-case-policy.ts';
import {canDeployPersonnel} from './campaign-personnel-readiness.ts';
/** CG1/2: authored narrative topology, procedural contract seed, revealed-only metadata.
 * No runtime simulation authority. Settlement owns the only transition call. */
import type {CampaignState,CampaignReport,Contract} from './campaign-state.ts';
import type {BuildingArchetype} from './breach-site.ts';
import {validDispatchCase} from './dispatch-case-contract.ts';
import {validRecoveredIntelReceipt} from './breach-optional-intel.ts';

type NodeId='opening'|'records'|'contact'|'verification'|'conclusion';
type Trigger='records'|'communications'|'objective';
type NodeSpec={kind:Contract['kind'];incidentId:string;archetype:BuildingArchetype;
 scale:Contract['scale'];risk:Contract['risk']};
type Edge={from:NodeId;to:NodeId;trigger:Trigger};
type Template={label:string;opening:NodeSpec;records:NodeSpec;contact:NodeSpec;conclusion:NodeSpec;
 verification?:NodeSpec;edges?:readonly Edge[]};
const defaultEdges:readonly Edge[]=[
 {from:'opening',to:'records',trigger:'records'},
 {from:'opening',to:'contact',trigger:'communications'},
 {from:'records',to:'conclusion',trigger:'objective'},
 {from:'contact',to:'conclusion',trigger:'objective'}
];
const node=(kind:Contract['kind'],incidentId:string,archetype:BuildingArchetype,
 scale:Contract['scale'],risk:Contract['risk']):NodeSpec=>({kind,incidentId,archetype,scale,risk});
const commercial=(opening:NodeSpec,label:string):Template=>({label,opening,
 records:node('intel','records-review','warehouse','medium',2),
 contact:node('capture','fugitive-lead','apartment','medium',2),
 conclusion:node('intel','evidence-seizure','office','large',3)});
const residential=(opening:NodeSpec,label:string):Template=>({label,opening,
 records:node('intel','records-review','office','medium',2),
 contact:node('rescue','witness-recovery','motel','medium',2),
 conclusion:node('capture','organizer-apprehension','warehouse','large',3)});
const TEMPLATES={
 'shop-response':commercial(node('clear','after-hours-sweep','retail','small',1),'Neighborhood retail inquiry'),
 'house-response':residential(node('rescue','welfare-response','house','small',1),'Residential welfare inquiry'),
 'apartment-response':residential(node('rescue','missing-person','apartment','small',1),'Apartment contact inquiry'),
 'townhouse-response':residential(node('clear','compromised-hideout','townhouse','small',1),'Townhouse site inquiry'),
 'warehouse-response':commercial(node('clear','shipment-security','warehouse','small',1),'Commercial shipment inquiry'),
 'office-response':commercial(node('intel','records-review','office','small',1),'Office records inquiry')
 // New IDs preserve the exact meaning of already persisted templates.
 ,'retail-trace-v2':{...commercial(node('clear','after-hours-sweep','retail','small',1),'Retail records trail'),
  edges:[{from:'opening',to:'records',trigger:'records'},
   {from:'opening',to:'contact',trigger:'communications'},
   {from:'records',to:'contact',trigger:'objective'},
   {from:'contact',to:'conclusion',trigger:'objective'}]}
 ,'welfare-trace-v2':{...residential(node('rescue','welfare-response','house','small',1),'Welfare contact trail'),
  verification:node('rescue','isolated-employee','garage','medium',2),
  edges:[{from:'opening',to:'records',trigger:'records'},
   {from:'opening',to:'contact',trigger:'communications'},
   {from:'records',to:'verification',trigger:'objective'},
   {from:'contact',to:'verification',trigger:'objective'},
   {from:'verification',to:'conclusion',trigger:'objective'}]}
 ,'shipment-trace-v2':{...commercial(node('clear','shipment-security','warehouse','small',1),'Shipment documentation trail'),
  verification:node('intel','equipment-trace','garage','medium',2),
  edges:[{from:'opening',to:'records',trigger:'records'},
   {from:'opening',to:'contact',trigger:'communications'},
   {from:'records',to:'verification',trigger:'records'},
   {from:'verification',to:'conclusion',trigger:'objective'},
   {from:'contact',to:'conclusion',trigger:'objective'}]}
} satisfies Record<string,Template>;
type TemplateId=keyof typeof TEMPLATES;
export type GraphSource={contractId:string;trigger:Trigger;receiptId?:string};
type Source=GraphSource;
export type DispatchGraphCaseV1={version:1;templateId:TemplateId;rootId:string;
 nodeId:NodeId;sources:Source[]};
const legacyIds:TemplateId[]=['shop-response','house-response','apartment-response','townhouse-response','warehouse-response','office-response'];
const ids:TemplateId[]=['retail-trace-v2','welfare-trace-v2','apartment-response','townhouse-response','shipment-trace-v2','office-response'];
/** CG11: bounded campaign days, not wall clock. Keep policy centralized. */
export const GRAPH_PACING=Object.freeze({openingWindow:2,openingStagger:1,
 branchWindow:5,unresolvedWindow:4,conclusionWindow:6,arrivalWindow:4,arrivalCadence:3});
const nodeIds:readonly NodeId[]=['opening','records','contact','conclusion','verification'];
const templateFor=(id:TemplateId):Template=>TEMPLATES[id];
const edgesFor=(id:TemplateId)=>templateFor(id).edges??defaultEdges;
const hash=(value:number)=>{let x=value>>>0;x=Math.imul(x^(x>>>16),0x7feb352d);
 x=Math.imul(x^(x>>>15),0x846ca68b);return (x^(x>>>16))>>>0;};
const caseId=(root:string,id:NodeId)=>id==='opening'?root:root+'-cg-'+id;

export function validDispatchGraphCase(value:unknown,contract:Contract):value is DispatchGraphCaseV1{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const g=value as DispatchGraphCaseV1;
 if(Object.keys(g).length!==5||g.version!==1||!Object.hasOwn(TEMPLATES,g.templateId)||
  typeof g.rootId!=='string'||!g.rootId||g.rootId.length>160||!nodeIds.includes(g.nodeId)||
  contract.id!==caseId(g.rootId,g.nodeId)||!Array.isArray(g.sources)||g.sources.length>2)return false;
 const spec=templateFor(g.templateId)[g.nodeId];
 const band=contract.dispatchCase?.careerBand;
 const shape=band===undefined?spec:pressureCaseShape(contract.seed,band,contract.dispatchCase?.pressure);
 if(!spec||!shape||contract.kind!==spec.kind||contract.scale!==shape.scale||contract.risk!==shape.risk||
  contract.dispatchCase?.incidentId!==spec.incidentId||contract.dispatchCase?.archetype!==spec.archetype)return false;
 if(g.nodeId==='opening')return g.sources.length===0&&!contract.followUpOf;
 if(!g.sources.length||contract.followUpOf!==g.sources[0]?.contractId)return false;
 return new Set(g.sources.map(s=>s?.contractId)).size===g.sources.length&&g.sources.every(s=>
  !!s&&Object.keys(s).every(key=>['contractId','trigger','receiptId'].includes(key))&&
  edgesFor(g.templateId).some(e=>e.to===g.nodeId&&e.trigger===s.trigger&&caseId(g.rootId,e.from)===s.contractId)&&
  (s.receiptId===undefined?(!g.templateId.endsWith('-v2')||s.trigger==='objective'):
   s.trigger!=='objective'&&typeof s.receiptId==='string'&&s.receiptId.length>0&&s.receiptId.length<=200));
}
const descriptions:Record<Contract['kind'],string>={
 clear:'Secure the designated site.',intel:'Recover the designated intelligence package and extract.',
 rescue:'Locate and escort the designated person to extraction.',capture:'Secure the designated target.',
 hold:'Secure and hold the designated location.'
};
function materialize(base:Contract,templateId:TemplateId,rootId:string,nodeId:NodeId,sources:Source[],band?:CareerCaseBand,recentTitles:readonly string[]=[],pressure?:CareerPressure):Contract{
 const spec=templateFor(templateId)[nodeId];
 if(!spec)throw Error('Missing investigation node');
 const graph:DispatchGraphCaseV1={version:1,templateId,rootId,nodeId,sources};
 const dispatchCase={version:1 as const,incidentId:spec.incidentId,archetype:spec.archetype,
  ...(nodeId==='opening'&&base.dispatchCase?.hostileLimit===2?{hostileLimit:2 as const}:{})};
 if(!validDispatchCase(dispatchCase,spec.kind))throw Error('Incompatible authored investigation node');
 const {legacyMapScale:_legacyMapScale,...freshBase}=base;
 const shaped=withCareerCaseBand({...freshBase,narrative:undefined,id:caseId(rootId,nodeId),kind:spec.kind,scale:spec.scale,risk:spec.risk,
  title:TEMPLATES[templateId].label,description:descriptions[spec.kind],dispatchCase,graph,
  ...(sources.length?{followUpOf:sources[0].contractId}:{})},band,pressure);
 if((base.offeredDay??1)>1&&shaped.dispatchCase)shaped.dispatchCase={...shaped.dispatchCase,environmentPolicy:2};
 return retainDispatchNarrative(shaped,recentTitles);
}
/** All day-one choices are compact. The player cannot bypass size by choosing another case. */
export function graphOpeningOffers(c:CampaignState,legacy=false):CampaignState{
 const open=c.contracts.filter(k=>k.status==='available').sort((a,b)=>a.deadline-b.deadline||a.id.localeCompare(b.id));
 if(!open.length||open.some(k=>k.graph))return c;
 const pool=legacy?legacyIds:ids;
 const offset=hash(c.seed^0x78a45b19)%pool.length;
 const titles:string[]=[];
 const authoredOpen:Contract[]=[];
 const replacements=new Map(open.map((k,i)=>{
  const template=pool[(offset+i)%pool.length];
  const offer=materialize({...k,...(c.dispatchCareerProfile?{dispatchCase:{version:1 as const,incidentId:templateFor(template).opening.incidentId,archetype:templateFor(template).opening.archetype,hostileLimit:2 as const}}:{}),region:'Verdigris City',intel:'floor-plan',
   objectiveIntel:'confirmed',reward:470,
   deadline:c.day+GRAPH_PACING.openingWindow+(legacy?0:i*GRAPH_PACING.openingStagger),
   ...(!legacy?{responseTiming:'planned' as const,offeredDay:c.day}:{})},template,k.id,'opening',[],c.dispatchCareerProfile?0:undefined,titles);
  // Keep a fully mapped introductory choice. Other cases are independent
  // new reports; legacy graph openings retain their original authored map.
  if(!legacy&&i>0)offer.intel=freshOfferMapIntel(offer,true,authoredOpen,c.day);
  authoredOpen.push(offer);
  titles.push(offer.narrative?.title??offer.title);
  return [k.id,offer] as const;
 }));
 return {...c,contracts:c.contracts.map(k=>replacements.get(k.id)??k)};
}
export function graphCaseLabel(k:Contract):string|null{
 return k.graph&&validDispatchGraphCase(k.graph,k)?TEMPLATES[k.graph.templateId].label:null;
}
export function graphSourceLabel(trigger:Trigger):string{
 return trigger==='records'?'Recovered documents or digital material prompted a reported records inquiry.':
  trigger==='communications'?'Recovered communications prompted a reported contact inquiry.':
  'The completed related objective prompted a further reported inquiry.';
}
const fictionalStreets=['Mercer Row','Juniper Lane','Foundry Walk','Alder Court',
 'Briar Terrace','Copper Lane','Willow Close','Lantern Street'] as const;
const textHash=(s:string)=>[...s].reduce((n,ch)=>Math.imul(n^ch.charCodeAt(0),16777619)>>>0,2166136261);
/** Derived from a revealed node ID, not world coordinates. Stable across reloads
 * and alternate paths; only fictional Verdigris locations are presented. */
export function graphLocation(k:Contract){
 const g=k.graph;
 if(!g||!validDispatchGraphCase(g,k))return null;
 const h=hash(textHash(g.rootId));
 const index=nodeIds.indexOf(g.nodeId);
 const streetIndex=(h+index)%fictionalStreets.length;
 const street=fictionalStreets[streetIndex];
 const property=10+((h>>>8)%70)+index*7;
 // The fictional city is a fixed 2x4 district diagram. Address position
 // is stable and independent of reveal order, zoom, active cases or day.
 const x=14+(streetIndex%2)*47+(property%13)*.5;
 const y=13+Math.floor(streetIndex/2)*24+(property%7)*.55;
 return {id:k.id,street,property,streetIndex,x,y,
  label:property+' '+street+' · V-'+g.rootId.split('-').at(-1)?.toUpperCase()};
}
export function graphLocationLabel(k:Contract):string|null{
 return graphLocation(k)?.label??null;
}
export const VERDIGRIS_STREETS=fictionalStreets;
export function graphSourceNarrative(k:Contract,s:GraphSource,report?:CampaignReport,includeAddress=true):string{
 const location=includeAddress?graphLocationLabel(k):k.region+' · '+(k.dispatchCase?.archetype.replace(/-/g,' ')??'property');
 if(!location)return graphSourceLabel(s.trigger);
 const receipt=report?.contractId===s.contractId&&s.receiptId?
  report.recoveredEvidence?.find(r=>r.id===s.receiptId&&validRecoveredIntelReceipt(r)):undefined;
 const item=receipt?(receipt.model??receipt.kind).replaceAll('-',' '):null;
 const template=k.graph?.templateId;
 // Authored interpretations are revealed only after settlement, not claims
 // that the physical prop already displayed a readable address on the map.
 const recordType=template==='retail-trace-v2'?'a business transaction record':
  template==='welfare-trace-v2'?'a contact record':
  template==='shipment-trace-v2'?(k.graph?.nodeId==='verification'?'an equipment provenance record':'a shipment record'):
  'a related property record';
 const record=s.trigger==='records'?
  (item?'Recovered '+item+' contains ':'Recovered material contains ')+recordType+' referring to':
  s.trigger==='communications'?
  (item?'Recovered '+item:'Recovered communications')+' contains a contact reference for':
  'Following the completed objective, a related response has been authorized at';
 return record+': '+location+'. This is a reported lead, not confirmation of occupants or shared suspects.';
}
export function graphCaseCause(k:Contract,campaign?:CampaignState|null):string|null{
 if(!k.graph?.sources.length||!validDispatchGraphCase(k.graph,k))return null;
 if(!campaign)return k.graph.sources.map(s=>graphSourceNarrative(k,s)).join(' ');
 const byId=new Map(campaign.history.map(r=>[r.contractId,r]));
 return k.graph.sources.map(s=>{
  const report=byId.get(s.contractId);
  if(!report)return 'A related response is recorded; its original supporting report is unavailable.';
  if(s.trigger==='objective'){
   return report.outcome==='success'&&report.objective?graphSourceNarrative(k,s,report,false):
    'The supporting objective outcome is not verified.';
  }
  const receipt=report.recoveredEvidence?.find(r=>r.id===s.receiptId&&validRecoveredIntelReceipt(r)&&
   (s.trigger==='records'?r.kind==='documents'||r.kind==='digital':r.kind==='communications'));
  return receipt?graphSourceNarrative(k,s,report,false):
   'A related lead is recorded; its supporting evidence receipt is unavailable.';
 }).join(' ');
}
/** Only receipt IDs that actually unlocked a revealed edge are annotated.
 * Do not display uncollected or merely discovered items as story evidence. */
export function graphRecoveredLeads(c:CampaignState,report:CampaignReport){
 return c.contracts.flatMap(k=>(k.graph?.sources??[]).filter(s=>
  s.contractId===report.contractId&&!!s.receiptId&&report.recoveredEvidence?.some(r=>r.id===s.receiptId&&validRecoveredIntelReceipt(r)))
  .map(s=>({contractId:k.id,receiptId:s.receiptId!,location:graphLocationLabel(k),
   description:graphSourceNarrative(k,s,report)})));
}
/** CG3: only validated physically recovered receipt kinds create evidence branches.
 * A completed branch can expose a shared conclusion; no duplicate node IDs. */
/** Follow the immutable first revealing edge. Corroboration never changes depth. */
export function investigationDepth(contracts:readonly Contract[],k:Contract):number{
 return firstSourceDepth(k,cur=>cur.graph?.sources[0]?contracts.find(row=>row.id===cur.graph!.sources[0].contractId&&row.graph?.rootId===k.graph?.rootId):undefined,
  cur=>cur.graph?.nodeId==='opening'&&!cur.graph.sources[0],4);
}
export function investigationPressureFor(contracts:readonly Contract[],parent:Contract,unresolved:boolean):InvestigationPressure|undefined{
 const depth=investigationDepth(contracts,parent)+1;
 if(depth<2||depth>4)return undefined;
 return {version:2,depth:depth as 2|3|4,parentBand:parent.dispatchCase?.careerBand??0,unresolved};
}
export function validInvestigationLineage(contracts:readonly Contract[],k:Contract):boolean{
 const p=k.dispatchCase?.pressure;
 if(p?.version!==2)return true;
 const parent=contracts.find(row=>row.id===k.graph?.sources[0]?.contractId);
 if(!parent||!k.graph||parent.graph?.rootId!==k.graph.rootId||!['completed','failed'].includes(parent.status))return false;
 const expected=investigationPressureFor(contracts,parent,parent.status==='failed');
 return !!expected&&p.depth===expected.depth&&p.parentBand===expected.parentBand&&p.unresolved===expected.unresolved;
}
export function advanceDispatchGraph(contracts:Contract[],parent:Contract,r:CampaignReport,day:number,career?:CampaignState):Contract[]{
 const g=parent.graph;
 if(!g||!validDispatchGraphCase(g,parent))return contracts;
 const receipts=verifiedContinuityReceipts(r);
 const targets=edgesFor(g.templateId).filter(e=>e.from===g.nodeId).flatMap(e=>{
  const receipt=selectContinuityReceipt(receipts,x=>e.trigger==='records'?(x.kind==='documents'||x.kind==='digital'):
   e.trigger==='communications'&&x.kind==='communications');
  if(e.trigger==='objective'?!completedContinuityObjective(r):!receipt)return [];
  return [{id:e.to,trigger:e.trigger,receiptId:receipt?.id}];
 });
 let out=[...contracts];
 for(const target of targets){
  const id=caseId(g.rootId,target.id),source:Source={contractId:parent.id,trigger:target.trigger,
   ...(target.receiptId?{receiptId:target.receiptId}:{})};
  const existing=out.find(k=>k.id===id);
  if(existing){
   if(existing.graph&&existing.graph.rootId===g.rootId&&
    !existing.graph.sources.some(s=>s.contractId===parent.id)&&existing.graph.sources.length<2)
    out=out.map(k=>{
     if(k.id!==id)return k;
     const sources=[...existing.graph!.sources,source];
     // Corroborating a location authorizes a department floor plan before
     // commitment. No live enemy or objective coordinates are awarded.
     const improve=k.status==='available'&&(responseIsQueued(k)||k.deadline>=day)&&k.intel==='scouted'&&
      sources.every(s=>out.some(p=>p.id===s.contractId&&p.status==='completed'));
     return {...k,...(improve?{intel:'floor-plan' as const}:{}),
      graph:{...existing.graph!,sources}};
    });
   continue;
  }
  const root=out.find(k=>k.id===g.rootId);
  // Node seed is independent of the path and day that first revealed it.
  const seed=g.templateId.endsWith('-v2')?
   hash((root?.seed??parent.seed)^hash(nodeIds.indexOf(target.id)+97))||1:
   hash(parent.seed^hash(day)^hash(nodeIds.indexOf(target.id)+97))||1;
  const base:Contract={id,seed,kind:'intel',scale:'medium',region:parent.region,
   title:'Related inquiry',description:'',risk:2,intel:'scouted',objectiveIntel:'approximate',
   reward:target.id==='conclusion'?930:700,
   deadline:day+(target.id==='conclusion'?GRAPH_PACING.conclusionWindow:
    r.outcome==='failure'?GRAPH_PACING.unresolvedWindow:GRAPH_PACING.branchWindow),status:'available',responseTiming:'planned',offeredDay:day};
  const pressure=career?.dispatchAuthorizations&&career.dispatchCareerProfile?
   investigationPressureFor(out,parent,r.outcome==='failure'):undefined;
  const band=pressure?investigationBand(pressure):careerOfferBand(career,seed,true);
  out.push(materialize(base,g.templateId,g.rootId,target.id,[source],band,out.slice(-12).map(k=>k.narrative?.title??k.title),pressure));
 }
 return out;
}


/** CG9: maintain a rolling set of investigations without rewriting an existing
 * contract. Only a career that already has graph metadata is eligible.
 * Archive whole inactive graphs, never isolated parents of retained nodes. */
export const MAX_GRAPH_ROOTS=12;
export const MAX_GRAPH_NODES=MAX_GRAPH_ROOTS*5;
export const MAX_ACTIVE_INVESTIGATIONS=3;
const isOpen=(k:Contract,day:number)=>k.status==='accepted'||(k.status==='available'&&(responseIsQueued(k)||k.deadline>=day));
function rootDay(k:Contract):number{
 const parts=k.id.split('-');
 const day=Number(parts[0]==='cg'?parts[2]:parts[1]);
 return Number.isInteger(day)&&day>0?day:1;
}
/** New incidents receive immutable simulated-calendar response windows.
 * Existing investigations and authored introductory pacing stay unchanged. */
export function dispatchArrivalTiming(template:TemplateId,seed:number):{kind:'immediate'|'urgent'|'planned';days:number}{
 const roll=hash(seed^0x3bb21577)%100;
 const person=templateFor(template).opening.kind==='rescue';
 if(person&&roll<70||!person&&roll<15)return {kind:'immediate',days:0};
 if(roll<60||person)return {kind:'urgent',days:1};
 return {kind:'planned',days:GRAPH_PACING.arrivalWindow};
}
export function refreshDispatchInvestigations(c:CampaignState,contracts:Contract[],day:number):Contract[]{
 if(c.rules?.template!=='dispatch'||c.dispatchSetup?.preset!=='career'||day<=1||
  !contracts.some(k=>k.graph))return contracts;
 const roots=contracts.filter(k=>k.graph?.nodeId==='opening');
 const activeRoots=new Set(contracts.filter(k=>k.graph&&isOpen(k,day)).map(k=>k.graph!.rootId));
 if(activeRoots.size>=MAX_ACTIVE_INVESTIGATIONS)return contracts;
 const assigned=contracts.filter(k=>k.status==='available'&&!responseIsQueued(k)&&k.deadline>=day);
 const saturated=assigned.length>=3;
 if(c.dispatchCareerProfile&&!c.dispatchAuthorizations&&contracts.filter(k=>k.status==='available'&&(responseIsQueued(k)||k.deadline>=day)).length>=3)return contracts;
 // Periodic fresh incident; do not leave a career with no open investigations.
 // Settlement calls this once per day. A stable ID also makes retry harmless.
 const ready=c.operators.filter(o=>canDeployPersonnel(o)).length;
 const cadence=ready===0?GRAPH_PACING.arrivalCadence+2:ready<3?GRAPH_PACING.arrivalCadence+1:GRAPH_PACING.arrivalCadence;
 if(activeRoots.size>0&&(day-1)%cadence!==0)return contracts;
 const seed=hash(c.seed^hash(day)^0x61e4b7ad)||1;
 const rootId='cg-root-'+day+'-'+seed.toString(16);
 if(contracts.some(k=>k.id===rootId))return contracts;
 let out=contracts;
 if(roots.length>=MAX_GRAPH_ROOTS){
  // Preserve any group referenced by an open independent follow-up or MIA case.
  const byId=new Map(contracts.map(k=>[k.id,k]));
  const protectedRoots=new Set(activeRoots);
  for(const k of contracts.filter(k=>!k.graph&&isOpen(k,day))){
   const seen=new Set<string>();
   let parent=k.followUpOf;
   while(parent&&!seen.has(parent)){
    seen.add(parent);
    const p=byId.get(parent);
    if(!p)break;
    if(p.graph)protectedRoots.add(p.graph.rootId);
    parent=p.followUpOf;
   }
  }
  const removable=roots.filter(k=>!protectedRoots.has(k.id))
   .sort((a,b)=>rootDay(a)-rootDay(b)||a.id.localeCompare(b.id))[0];
  if(!removable)return contracts;
  out=contracts.filter(k=>k.graph?.rootId!==removable.id);
 }
 const used=new Set(out.filter(k=>k.graph?.nodeId==='opening'&&activeRoots.has(k.id)).map(k=>k.graph!.templateId));
 const offset=hash(seed^0x78a45b19)%ids.length;
 const template=Array.from({length:ids.length},(_,i)=>ids[(offset+i)%ids.length]).find(id=>!used.has(id))??ids[offset];
 const band=careerOfferBand(c,seed);
 const spec=templateFor(template).opening;
 const policy=contextualResponseWindow({kind:spec.kind,seed,dispatchCase:{version:1,incidentId:spec.incidentId,archetype:spec.archetype,careerBand:band}},{emergencyAlreadyOpen:out.some(k=>k.status==='available'&&k.deadline>=day&&k.responseTiming==='immediate')});
 if(c.dispatchAuthorizations&&saturated&&(policy.responseTiming!=='immediate'||assigned.some(k=>k.responseTiming==='immediate')))return contracts;
 const timing={kind:policy.responseTiming,days:policy.days};
 const base:Contract={id:rootId,seed,kind:'clear',scale:'small',region:'Verdigris City',
  title:'New investigation',description:'',risk:1,intel:'scouted',objectiveIntel:'approximate',
  reward:470,deadline:day+timing.days,status:'available',responseTiming:timing.kind,offeredDay:day};
 const offer=materialize(base,template,rootId,'opening',[],band,out.slice(-12).map(k=>k.narrative?.title??k.title),careerPressureFor(c));
 offer.intel=freshOfferMapIntel(offer,true,out,day);
 return [...out,offer];
}


/** CG10: derive a scenario circumstance from the revealed, settled case only.
 * Accepted contracts retain their day and source records during deployment.
 * No hidden future node, guessed actor identity, or actual threat report. */
export function graphSituation(c:CampaignState,k:Contract){
 if(c.rules?.template!=='dispatch'||!k.graph||!validDispatchGraphCase(k.graph,k))return null;
 const sources=k.graph.sources.map(s=>c.contracts.find(p=>p.id===s.contractId));
 const unresolved=sources.some(p=>p?.status==='failed');
 const corroborated=sources.length>1&&sources.every(p=>p?.status==='completed');
 const daysLeft=Math.max(0,k.deadline-c.day);
 const actionable=k.status==='available'||k.status==='accepted';
 const urgent=actionable&&daysLeft<=1;
 // Time pressure only changes a connected response, not an opening call.
 const snapshot=k.dispatchCase?.pressure;
 const heightened=snapshot?.version===2?actionable&&snapshot.unresolved:
  actionable&&sources.length>0&&(unresolved||urgent)&&(k.dispatchCase?.careerBand===undefined||k.dispatchCase.careerBand>=2);
 const notes:string[]=[];
 if(snapshot?.version===2)notes.push('Investigation response '+snapshot.depth+' · escalated assignment. Staffing recommendations are advisory; conditions and occupants remain unverified.');
 if(unresolved)notes.push('A related response ended unresolved. Conditions at this property may have changed.');
 if(corroborated)notes.push('Two completed responses corroborate the location.'+
  (k.intel==='floor-plan'?' Department floor plan available.':' No additional live threat information confirmed.'));
 if(urgent)notes.push(daysLeft===0?'Response window closes today.':'Response window closes tomorrow.');
 if(heightened)notes.push('Allow for a less predictable encounter; the actual occupants and their readiness remain unverified.');
 return {unresolved,corroborated,urgent,daysLeft,pressure:heightened?'heightened' as const:undefined,notes};
}
/** Only a newly generated, accepted campaign mission may receive this context.
 * Restarts use their stored resolved site and never recalculate the scenario. */
export function graphEncounterPressure(mode:string,c:CampaignState|null,seed:number|undefined,
 prebuilt:boolean):'heightened'|undefined{
 if(mode!=='mission'||!c||prebuilt||!c.activeContractId)return undefined;
 const job=c.contracts.find(k=>k.id===c.activeContractId&&k.status==='accepted'&&k.seed===seed);
 return job?graphSituation(c,job)?.pressure:undefined;
}
