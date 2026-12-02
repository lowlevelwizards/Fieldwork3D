/** CG1/2: authored narrative topology, procedural contract seed, revealed-only metadata.
 * No runtime simulation authority. Settlement owns the only transition call. */
import type {CampaignState,CampaignReport,Contract} from './campaign-state.ts';
import type {BuildingArchetype} from './breach-site.ts';
import {validDispatchCase} from './dispatch-case-contract.ts';
import {validRecoveredIntelReceipt} from './breach-optional-intel.ts';

type NodeId='opening'|'records'|'contact'|'conclusion';
type Trigger='records'|'communications'|'objective';
type NodeSpec={kind:Contract['kind'];incidentId:string;archetype:BuildingArchetype;
 scale:Contract['scale'];risk:Contract['risk']};
type Template={label:string;opening:NodeSpec;records:NodeSpec;contact:NodeSpec;conclusion:NodeSpec};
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
} satisfies Record<string,Template>;
type TemplateId=keyof typeof TEMPLATES;
type Source={contractId:string;trigger:Trigger};
export type DispatchGraphCaseV1={version:1;templateId:TemplateId;rootId:string;
 nodeId:NodeId;sources:Source[]};
const ids=Object.keys(TEMPLATES) as TemplateId[];
const nodeIds:readonly NodeId[]=['opening','records','contact','conclusion'];
const hash=(value:number)=>{let x=value>>>0;x=Math.imul(x^(x>>>16),0x7feb352d);
 x=Math.imul(x^(x>>>15),0x846ca68b);return (x^(x>>>16))>>>0;};
const caseId=(root:string,id:NodeId)=>id==='opening'?root:root+'-cg-'+id;
const triggers:Readonly<Record<NodeId,readonly Trigger[]>>={
 opening:[],records:['records'],contact:['communications'],conclusion:['objective']
};
export function validDispatchGraphCase(value:unknown,contract:Contract):value is DispatchGraphCaseV1{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const g=value as DispatchGraphCaseV1;
 if(Object.keys(g).length!==5||g.version!==1||!Object.hasOwn(TEMPLATES,g.templateId)||
  typeof g.rootId!=='string'||!g.rootId||g.rootId.length>160||!nodeIds.includes(g.nodeId)||
  contract.id!==caseId(g.rootId,g.nodeId)||!Array.isArray(g.sources)||g.sources.length>2)return false;
 const spec=TEMPLATES[g.templateId][g.nodeId];
 if(contract.kind!==spec.kind||contract.scale!==spec.scale||contract.risk!==spec.risk||
  contract.dispatchCase?.incidentId!==spec.incidentId||contract.dispatchCase?.archetype!==spec.archetype)return false;
 if(g.nodeId==='opening')return g.sources.length===0&&!contract.followUpOf;
 if(!g.sources.length||contract.followUpOf!==g.sources[0]?.contractId)return false;
 return new Set(g.sources.map(s=>s?.contractId)).size===g.sources.length&&g.sources.every(s=>
  !!s&&Object.keys(s).length===2&&triggers[g.nodeId].includes(s.trigger)&&
  (g.nodeId==='conclusion'?[caseId(g.rootId,'records'),caseId(g.rootId,'contact')].includes(s.contractId):
   s.contractId===g.rootId));
}
const descriptions:Record<Contract['kind'],string>={
 clear:'Secure the designated site.',intel:'Recover the designated intelligence package and extract.',
 rescue:'Locate and escort the designated person to extraction.',capture:'Secure the designated target.',
 hold:'Secure and hold the designated location.'
};
function materialize(base:Contract,templateId:TemplateId,rootId:string,nodeId:NodeId,sources:Source[]):Contract{
 const spec=TEMPLATES[templateId][nodeId];
 const graph:DispatchGraphCaseV1={version:1,templateId,rootId,nodeId,sources};
 const dispatchCase={version:1 as const,incidentId:spec.incidentId,archetype:spec.archetype};
 if(!validDispatchCase(dispatchCase,spec.kind))throw Error('Incompatible authored investigation node');
 return {...base,id:caseId(rootId,nodeId),kind:spec.kind,scale:spec.scale,risk:spec.risk,
  title:TEMPLATES[templateId].label,description:descriptions[spec.kind],dispatchCase,graph,
  ...(sources.length?{followUpOf:sources[0].contractId}:{})};
}
/** All day-one choices are compact. The player cannot bypass size by choosing another case. */
export function graphOpeningOffers(c:CampaignState):CampaignState{
 const open=c.contracts.filter(k=>k.status==='available').sort((a,b)=>a.deadline-b.deadline||a.id.localeCompare(b.id));
 if(!open.length||open.some(k=>k.graph))return c;
 const offset=hash(c.seed^0x78a45b19)%ids.length;
 const replacements=new Map(open.map((k,i)=>{
  const template=ids[(offset+i)%ids.length];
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
export function graphCaseCause(k:Contract):string|null{
 return k.graph?.sources.length?k.graph.sources.map(s=>graphSourceLabel(s.trigger)).join(' '):null;
}
/** CG3: only validated physically recovered receipt kinds create evidence branches.
 * A completed branch can expose a shared conclusion; no duplicate node IDs. */
export function advanceDispatchGraph(contracts:Contract[],parent:Contract,r:CampaignReport,day:number):Contract[]{
 const g=parent.graph;
 if(!g||!validDispatchGraphCase(g,parent))return contracts;
 const receipts=Array.isArray(r.recoveredEvidence)?r.recoveredEvidence.filter(validRecoveredIntelReceipt):[];
 const targets:{id:NodeId;trigger:Trigger}[]=[];
 if(g.nodeId==='opening'){
  if(receipts.some(x=>x.kind==='documents'||x.kind==='digital'))targets.push({id:'records',trigger:'records'});
  if(receipts.some(x=>x.kind==='communications'))targets.push({id:'contact',trigger:'communications'});
 }else if((g.nodeId==='records'||g.nodeId==='contact')&&r.outcome==='success'&&r.objective)
  targets.push({id:'conclusion',trigger:'objective'});
 let out=[...contracts];
 for(const target of targets){
  const id=caseId(g.rootId,target.id),source={contractId:parent.id,trigger:target.trigger};
  const existing=out.find(k=>k.id===id);
  if(existing){
   if(existing.graph&&existing.graph.rootId===g.rootId&&
    !existing.graph.sources.some(s=>s.contractId===parent.id)&&existing.graph.sources.length<2)
    out=out.map(k=>k.id===id?{...k,graph:{...existing.graph!,sources:[...existing.graph!.sources,source]}}:k);
   continue;
  }
  const seed=hash(parent.seed^hash(day)^hash(nodeIds.indexOf(target.id)+97))||1;
  const base:Contract={id,seed,kind:'intel',scale:'standard',region:parent.region,
   title:'Related inquiry',description:'',risk:2,intel:'scouted',objectiveIntel:'approximate',
   reward:target.id==='conclusion'?930:700,deadline:day+5,status:'available'};
  out.push(materialize(base,g.templateId,g.rootId,target.id,[source]));
 }
 return out;
}
