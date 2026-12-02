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
 records:node('intel','records-review','warehouse','standard',2),
 contact:node('capture','fugitive-lead','apartment','standard',2),
 conclusion:node('intel','evidence-seizure','office','expanded',3)});
const residential=(opening:NodeSpec,label:string):Template=>({label,opening,
 records:node('intel','records-review','office','standard',2),
 contact:node('rescue','witness-recovery','motel','standard',2),
 conclusion:node('capture','organizer-apprehension','warehouse','expanded',3)});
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
  verification:node('rescue','isolated-employee','garage','standard',2),
  edges:[{from:'opening',to:'records',trigger:'records'},
   {from:'opening',to:'contact',trigger:'communications'},
   {from:'records',to:'verification',trigger:'objective'},
   {from:'contact',to:'verification',trigger:'objective'},
   {from:'verification',to:'conclusion',trigger:'objective'}]}
 ,'shipment-trace-v2':{...commercial(node('clear','shipment-security','warehouse','small',1),'Shipment documentation trail'),
  verification:node('intel','equipment-trace','garage','standard',2),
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
 if(!spec||contract.kind!==spec.kind||contract.scale!==spec.scale||contract.risk!==spec.risk||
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
function materialize(base:Contract,templateId:TemplateId,rootId:string,nodeId:NodeId,sources:Source[]):Contract{
 const spec=templateFor(templateId)[nodeId];
 if(!spec)throw Error('Missing investigation node');
 const graph:DispatchGraphCaseV1={version:1,templateId,rootId,nodeId,sources};
 const dispatchCase={version:1 as const,incidentId:spec.incidentId,archetype:spec.archetype};
 if(!validDispatchCase(dispatchCase,spec.kind))throw Error('Incompatible authored investigation node');
 return {...base,id:caseId(rootId,nodeId),kind:spec.kind,scale:spec.scale,risk:spec.risk,
  title:TEMPLATES[templateId].label,description:descriptions[spec.kind],dispatchCase,graph,
  ...(sources.length?{followUpOf:sources[0].contractId}:{})};
}
/** All day-one choices are compact. The player cannot bypass size by choosing another case. */
export function graphOpeningOffers(c:CampaignState,legacy=false):CampaignState{
 const open=c.contracts.filter(k=>k.status==='available').sort((a,b)=>a.deadline-b.deadline||a.id.localeCompare(b.id));
 if(!open.length||open.some(k=>k.graph))return c;
 const pool=legacy?legacyIds:ids;
 const offset=hash(c.seed^0x78a45b19)%pool.length;
 const replacements=new Map(open.map((k,i)=>{
  const template=pool[(offset+i)%pool.length];
  return [k.id,materialize({...k,region:'Verdigris City',intel:'floor-plan',
   objectiveIntel:'confirmed',reward:470,deadline:c.day+2},template,k.id,'opening',[])];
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
export function graphSourceNarrative(k:Contract,s:GraphSource,report?:CampaignReport):string{
 const location=graphLocationLabel(k);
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
export function graphCaseCause(k:Contract):string|null{
 return k.graph?.sources.length?k.graph.sources.map(s=>graphSourceNarrative(k,s)).join(' '):null;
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
export function advanceDispatchGraph(contracts:Contract[],parent:Contract,r:CampaignReport,day:number):Contract[]{
 const g=parent.graph;
 if(!g||!validDispatchGraphCase(g,parent))return contracts;
 const receipts=Array.isArray(r.recoveredEvidence)?r.recoveredEvidence.filter(validRecoveredIntelReceipt):[];
 const targets=edgesFor(g.templateId).filter(e=>e.from===g.nodeId).flatMap(e=>{
  const receipt=receipts.filter(x=>e.trigger==='records'?(x.kind==='documents'||x.kind==='digital'):
   e.trigger==='communications'&&x.kind==='communications').sort((a,b)=>a.id.localeCompare(b.id))[0];
  if(e.trigger==='objective'?r.outcome!=='success'||!r.objective:!receipt)return [];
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
    out=out.map(k=>k.id===id?{...k,graph:{...existing.graph!,sources:[...existing.graph!.sources,source]}}:k);
   continue;
  }
  const root=out.find(k=>k.id===g.rootId);
  // Node seed is independent of the path and day that first revealed it.
  const seed=g.templateId.endsWith('-v2')?
   hash((root?.seed??parent.seed)^hash(nodeIds.indexOf(target.id)+97))||1:
   hash(parent.seed^hash(day)^hash(nodeIds.indexOf(target.id)+97))||1;
  const base:Contract={id,seed,kind:'intel',scale:'standard',region:parent.region,
   title:'Related inquiry',description:'',risk:2,intel:'scouted',objectiveIntel:'approximate',
   reward:target.id==='conclusion'?930:700,deadline:day+5,status:'available'};
  out.push(materialize(base,g.templateId,g.rootId,target.id,[source]));
 }
 return out;
}
