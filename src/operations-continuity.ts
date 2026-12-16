/** Conventional detachment continuity profile. Contracts and existing
 * settlement are the owners: no parallel mission graph, clock or rewards. */
import type {CampaignState,CampaignReport,Contract} from './campaign-state.ts';
import {assignmentHash} from './campaign-assignment-selection.ts';
import {assignAuthoredCampaignContract,assignmentBand} from './campaign-assignment-policy.ts';
import {operationsTier} from './operations-content-policy.ts';
import {operationsForce} from './operations-campaign-profile.ts';
import {OPERATIONS_ASSIGNMENTS} from './briefing/operations-assignment-catalog.ts';
import {completedContinuityObjective,verifiedContinuityReceipts,selectContinuityReceipt,firstSourceDepth} from './campaign-continuity-core.ts';
import {type RecoveredIntelReceipt} from './breach-optional-intel.ts';
export const CONTINUITY_PROFILES={operations:{maxDepth:2,maxActive:2,maxRoots:12,objectiveChance:.45}} as const;
const p=CONTINUITY_PROFILES.operations;
type ReceiptKind=RecoveredIntelReceipt['kind'];
export type OperationLink=Readonly<{
 version:1;rootId:string;sourceId:string;depth:1|2;relation:'objective'|'evidence';
 sourceTitle:string;sourceKind:Contract['kind'];sourceIncident:string;
 sourceOutcome:'success'|'failure';sourceDay:number;
 receiptId?:string;receiptKind?:ReceiptKind;
}>;
export type ContinuationReceipt=Readonly<{version:1;orderId:string;title:string;kind:Contract['kind'];incidentId:string;link:OperationLink}>;
const key=(v:unknown,max=200):v is string=>typeof v==='string'&&v.length>0&&v.length<=max;
const day=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=1&&v<=1000000;
const kinds=['clear','intel','rescue','hold','capture'];
const receiptKinds=['documents','communications','digital'];
const assignmentById=(id:string)=>OPERATIONS_ASSIGNMENTS.find(d=>d.id===id);
const targetFor=(kind:Contract['kind'],incident:string,relation:OperationLink['relation'],receiptKind?:ReceiptKind,outcome:OperationLink['sourceOutcome']='success'):string|undefined=>{
 if(relation==='evidence'){
  if(kind==='intel')return receiptKind==='communications'?'ops-courier':receiptKind==='digital'?'ops-officer':'ops-courier';
  return receiptKind==='communications'?'ops-communications':receiptKind==='digital'?'ops-records':'ops-manifest';
 }
 if(outcome!=='success')return undefined;
 // A new, associated site rather than an unimplemented persistent garrison.
 if(kind==='capture')return incident==='ops-officer'?'ops-headquarters':'ops-depot';
 if(kind==='clear')return incident==='ops-depot'?'ops-logistics':'ops-observation';
 if(kind==='rescue')return 'ops-observation';
 return undefined;
};
const childId=(parent:string)=>parent+'-continuation';
const live=(k:Contract,at:number)=>k.status==='accepted'||k.status==='available'&&k.deadline>=at;
const settled=(k:Contract)=>k.status==='completed'||k.status==='failed';
export function validOperationLink(v:unknown):v is OperationLink{
 if(!v||typeof v!=='object'||Array.isArray(v))return false;
 const a=v as OperationLink;
 if(Object.keys(a).some(k=>!['version','rootId','sourceId','depth','relation','sourceTitle','sourceKind','sourceIncident','sourceOutcome','sourceDay','receiptId','receiptKind'].includes(k))||
 a.version!==1||!key(a.rootId)||!key(a.sourceId)||!(a.depth===1||a.depth===2)||!key(a.sourceTitle,160)||!kinds.includes(a.sourceKind)||!key(a.sourceIncident)||
 !assignmentById(a.sourceIncident)?.missions.includes(a.sourceKind)||!['success','failure'].includes(a.sourceOutcome)||!day(a.sourceDay)||
 (a.depth===1?a.rootId!==a.sourceId:a.rootId===a.sourceId))return false;
 return a.relation==='objective'?a.sourceOutcome==='success'&&a.receiptId===undefined&&a.receiptKind===undefined:
 a.relation==='evidence'&&key(a.receiptId)&&!!a.receiptKind&&receiptKinds.includes(a.receiptKind);
}
function matchesReport(link:OperationLink,r:CampaignReport){
 if(r.contractId!==link.sourceId||r.day!==link.sourceDay||r.outcome!==link.sourceOutcome)return false;
 return link.relation==='objective'?completedContinuityObjective(r):r.participatingIds.some(id=>(r.extractedIds??[]).includes(id)||(r.evacuatedIds??[]).includes(id))&&verifiedContinuityReceipts(r).some(x=>x.id===link.receiptId&&x.kind===link.receiptKind);
}
export function validContinuationReceipt(raw:unknown,r:CampaignReport):raw is ContinuationReceipt{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return false;
 const x=raw as ContinuationReceipt;
 return Object.keys(x).length===6&&x.version===1&&key(x.orderId)&&key(x.title,160)&&key(x.incidentId)&&kinds.includes(x.kind)&&validOperationLink(x.link)&&
 x.orderId===childId(r.contractId)&&matchesReport(x.link,r)&&targetFor(x.link.sourceKind,x.link.sourceIncident,x.link.relation,x.link.receiptKind,x.link.sourceOutcome)===x.incidentId&&
 !!assignmentById(x.incidentId)?.missions.includes(x.kind)&&assignmentById(x.incidentId)?.name===x.title;
}
export function operationalLinkLabel(link:OperationLink){
 return 'LINKED ORDER · STAGE '+(link.depth+1)+' · '+(link.relation==='evidence'?'RECOVERED LEAD':'COMMAND FOLLOW-UP');
}
export function operationalLinkReason(link:OperationLink){
 const prior=link.sourceTitle+' ('+(link.sourceOutcome==='success'?'completed':'unresolved')+')';
 return link.relation==='evidence'?'Command issued this related order after reviewing '+link.receiptKind+' recovered during '+prior+'. The records do not confirm current occupants or an exact site.':
 'Command issued a related order following the completed objective in '+prior+'. This is a separate deployment, not a confirmed revisit of the same building.';
}
export function continuationReceiptLabel(x:ContinuationReceipt){
 return 'FOLLOW-UP ORDER · '+x.title+' · '+(x.link.relation==='evidence'?'Recovered material':'Completed objective');
}
export function advanceOperationalContinuity(contracts:readonly Contract[],parent:Contract,r:CampaignReport,at:number,career:CampaignState):Contract[]{
 if(!operationsForce(career)||parent.recoveryOperatorId||!parent.assignment||r.contractId!==parent.id||!day(r.day)||r.day+1!==at)return [...contracts];
 const depth=(parent.continuity?.depth??0)+1;
 if(depth>p.maxDepth||contracts.some(k=>k.id===childId(parent.id)))return [...contracts];
 const rootId=parent.continuity?.rootId??parent.id;
 const activeRoots=new Set(contracts.filter(k=>k.continuity&&live(k,at)).map(k=>k.continuity!.rootId));
 if(activeRoots.size>=p.maxActive&&!activeRoots.has(rootId))return [...contracts];
 const hasReturned=r.participatingIds.some(id=>(r.extractedIds??[]).includes(id)||(r.evacuatedIds??[]).includes(id));
 const receipts=hasReturned?verifiedContinuityReceipts(r):[];
 // A count or a merely discovered item is never a trigger. The existing
 // report producer only includes actual extracted evidence receipts.
 const receipt=selectContinuityReceipt(receipts,x=>!!targetFor(parent.kind,parent.assignment!.incidentId,'evidence',x.kind,r.outcome));
 const objectiveTarget=completedContinuityObjective(r)?targetFor(parent.kind,parent.assignment.incidentId,'objective',undefined,r.outcome):undefined;
 const roll=assignmentHash(parent.seed^0x70d4c17)/0x100000000;
 // On success prefer the authored objective sequence for non-intel work.
 // Otherwise a verified extracted receipt may create a new opportunity.
 const useObjective=!!objectiveTarget&&roll<p.objectiveChance;
 const incidentId=useObjective?objectiveTarget:receipt?targetFor(parent.kind,parent.assignment.incidentId,'evidence',receipt.kind,r.outcome):undefined;
 if(!incidentId)return [...contracts];
 const def=assignmentById(incidentId);if(!def||def.missions.length!==1)return [...contracts];
 const link:OperationLink={version:1,rootId,sourceId:parent.id,depth:depth as 1|2,relation:useObjective?'objective':'evidence',
 sourceTitle:parent.title,sourceKind:parent.kind,sourceIncident:parent.assignment.incidentId,sourceOutcome:r.outcome,sourceDay:r.day,
 ...(!useObjective&&receipt?{receiptId:receipt.id,receiptKind:receipt.kind}:{})};
 if(!validOperationLink(link))return [...contracts];
 const seed=assignmentHash(parent.seed^0x698f4c13)||1;
 const base:Contract={id:childId(parent.id),seed,kind:def.missions[0]!,scale:'standard',region:parent.region,title:def.name,description:'',
 risk:parent.risk,intel:'scouted',objectiveIntel:'approximate',reward:0,deadline:at+3,status:'available',followUpOf:parent.id,continuity:link};
 const authored=assignAuthoredCampaignContract(base,'operations',assignmentBand(operationsTier(career)),contracts,at,false,incidentId);
 return [...contracts,{...authored,description:authored.description+' '+operationalLinkReason(link)}];
}
export function actualContinuationReceipt(contracts:readonly Contract[],parent:Contract):ContinuationReceipt|undefined{
 const child=contracts.find(k=>k.id===childId(parent.id)&&k.continuity?.sourceId===parent.id&&k.assignment);
 if(!child?.continuity||!child.assignment)return undefined;
 return {version:1,orderId:child.id,title:child.title,kind:child.kind,incidentId:child.assignment.incidentId,link:child.continuity};
}
/** Whole-root retention. Independent settled contracts use the unchanged
 * ordinary archive. Linked roots and their nodes cannot be pruned singly. */
export function operationalArchive(existing:readonly Contract[],at:number){
 const groups=new Map<string,Contract[]>();
 for(const child of existing.filter(k=>k.continuity)){
  const id=child.continuity!.rootId,rows=groups.get(id)??[];
  rows.push(child);groups.set(id,rows);
 }
 const members=new Set<string>(),retain=new Set<string>();
 const ordered=[...groups].map(([root,children])=>{
  const rows=[...children,...existing.filter(k=>k.id===root)];
  rows.forEach(k=>members.add(k.id));
  return {rows,active:children.some(k=>live(k,at)),last:Math.max(...rows.map(k=>k.continuity?.sourceDay??0))};
 }).sort((a,b)=>Number(b.active)-Number(a.active)||b.last-a.last);
 for(const g of ordered.slice(0,p.maxRoots))for(const k of g.rows)retain.add(k.id);
 return {members,retain};
}
export function validOperationalBoard(c:CampaignState){
 const rows=c.contracts.filter(k=>k.continuity);
 if(!rows.length)return !c.history.some(r=>r.continuationOrder&&c.contracts.some(k=>k.id===r.continuationOrder!.orderId));
 if(!operationsForce(c)||new Set(c.contracts.map(k=>k.id)).size!==c.contracts.length)return false;
 const index=new Map(c.contracts.map(k=>[k.id,k])),reports=new Map(c.history.map(r=>[r.contractId,r]));
 const roots=new Set(rows.map(k=>k.continuity!.rootId));
 const active=new Set(rows.filter(k=>live(k,c.day)).map(k=>k.continuity!.rootId));
 if(roots.size>p.maxRoots||active.size>p.maxActive||rows.length>p.maxRoots*p.maxDepth)return false;
 const children=new Set<string>();
 for(const r of c.history){const x=r.continuationOrder;if(!x)continue;const child=index.get(x.orderId);if(child&&!child.continuity)return false;}
 for(const k of rows){
  const a=k.continuity!;
  if(!validOperationLink(a)||k.continuityDeclined!==undefined&&(k.continuityDeclined!==true||k.status!=='expired')||!k.assignment||k.recoveryOperatorId||k.graph||k.followUpOf!==a.sourceId||k.id!==childId(a.sourceId)||children.has(a.sourceId)||a.sourceDay>=c.day)return false;
  children.add(a.sourceId);
  const source=index.get(a.sourceId),root=index.get(a.rootId);
  if(!source||!root||root.continuity||root.recoveryOperatorId||!settled(source)||!source.assignment||
    source.region!==k.region||source.title!==a.sourceTitle||source.kind!==a.sourceKind||source.assignment.incidentId!==a.sourceIncident||
    (source.status==='completed'?'success':'failure')!==a.sourceOutcome||
    (source.continuity?.rootId??source.id)!==a.rootId||(source.continuity?.depth??0)+1!==a.depth||
    targetFor(a.sourceKind,a.sourceIncident,a.relation,a.receiptKind,a.sourceOutcome)!==k.assignment.incidentId)return false;
  if(firstSourceDepth(k,node=>node.continuity?index.get(node.continuity.sourceId):undefined,node=>node.id===a.rootId,p.maxDepth+1)!==a.depth+1)return false;
  const report=reports.get(source.id);
  if(report){const receipt=report.continuationOrder;if(!receipt||!matchesReport(a,report)||!validContinuationReceipt(receipt,report)||receipt.orderId!==k.id||receipt.kind!==k.kind||receipt.title!==k.title||receipt.incidentId!==k.assignment.incidentId||Object.keys(a).length!==Object.keys(receipt.link).length||Object.keys(a).some(key=>a[key as keyof OperationLink]!==receipt.link[key as keyof OperationLink]))return false;}
 }
 return true;
}
