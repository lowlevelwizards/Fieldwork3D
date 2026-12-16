/** H1: shared, case-scoped knowledge derived from physically recovered receipts.
 * No live mission truth, coordinates, NPC IDs or second persistent fact ledger.
 * Scope is a case/operation lineage, NOT a persistent organization identity. */
import type {CampaignState,CampaignReport,Contract,InvestigationEvidence} from './campaign-state.ts';
import type {ClaimConfidence} from './briefing/briefing-types.ts';
import {validRecoveredIntelReceipt,evidenceDescription,type IntelEvidence,type RecoveredIntelReceipt} from './breach-optional-intel.ts';

export function investigationScope(c:Pick<CampaignState,'contracts'>,job:Contract):string{
 const seen=new Set<string>();
 let current=job;
 while(!seen.has(current.id)){
  if(current.graph)return current.graph.rootId;
  if(current.continuity)return current.continuity.rootId;
  seen.add(current.id);
  if(!current.followUpOf)return current.id;
  const parent=c.contracts.find(k=>k.id===current.followUpOf);
  if(!parent)return current.followUpOf;
  current=parent;
 }
 return job.id;
}

const key=(source:string,receipt:string)=>JSON.stringify([source,receipt]);
export const OPERATIONS_INTEL_ARCHIVE_LIMIT=2048;
const validDay=(day:unknown):day is number=>typeof day==='number'&&Number.isInteger(day)&&day>=1&&day<=1000000;
const exactPayload=(r:RecoveredIntelReceipt)=>JSON.stringify([r.id,r.kind,r.model??null,r.evidence?.group??null,r.evidence?.topic??null,r.evidence?.tiers??null,r.evidence?.equipment??null]);
function copyReceipt(r:RecoveredIntelReceipt):RecoveredIntelReceipt{
 const e=r.evidence;
 return {id:r.id,kind:r.kind,...(r.model?{model:r.model}:{}),
  ...(e?{evidence:{group:e.group,topic:e.topic,...(e.tiers?{tiers:[...e.tiers]}:{}),...(e.equipment?{equipment:[...e.equipment]}:{})}}:{})};
}

/** Existing Dispatch retention behavior is preserved; Operations opts into
 * date-bearing, bounded records only for an accountable returned report. */
export function retainInvestigationEvidence(c:CampaignState,job:Contract,r:CampaignReport,operations=false):InvestigationEvidence[]{
 const retained=[...(c.investigationEvidence??[])];
 if(operations&&(!validDay(r.day)||r.day!==c.day||r.contractId!==job.id||!hasReturnedParticipant(r)))return retained;
 const known=new Set(retained.map(e=>key(e.sourceCaseId,e.receipt.id)));
 for(const receipt of (r.recoveredEvidence??[]).slice(0,7)){
  if(!validRecoveredIntelReceipt(receipt))continue;
  const id=key(job.id,receipt.id);
  if(known.has(id))continue;
  known.add(id);
  retained.push({sourceCaseId:job.id,scopeId:investigationScope(c,job),receipt:operations?copyReceipt(receipt):structuredClone(receipt),
   ...(operations?{recordedDay:r.day}:{})});
 }
 return operations?compactOperationsIntel(c,retained):retained;
}

function hasReturnedParticipant(r:CampaignReport):boolean{
 return Array.isArray(r.participatingIds)&&r.participatingIds.some(id=>(r.extractedIds??[]).includes(id)||(r.evacuatedIds??[]).includes(id));
}
/** Keep open and just-settled lineage first. Preserve stable insertion order
 * so archive compaction never changes display order or spending semantics. */
export function compactOperationsIntel(c:Pick<CampaignState,'contracts'>,rows:readonly InvestigationEvidence[]):InvestigationEvidence[]{
 if(rows.length<=OPERATIONS_INTEL_ARCHIVE_LIMIT)return [...rows];
 const active=new Set(c.contracts.filter(k=>k.status==='available'||k.status==='accepted').map(k=>investigationScope(c,k)));
 const keep=new Set<number>();
 for(let i=rows.length-1;i>=0&&keep.size<OPERATIONS_INTEL_ARCHIVE_LIMIT;i--)if(active.has(rows[i]!.scopeId))keep.add(i);
 for(let i=rows.length-1;i>=0&&keep.size<OPERATIONS_INTEL_ARCHIVE_LIMIT;i--)keep.add(i);
 return rows.filter((_,i)=>keep.has(i));
}
/** Verify retained references whenever their source survives. Missing archived
 * sources require a dated receipt; never turn a numeric balance into a fact. */
export function validOperationsIntelArchive(c:Pick<CampaignState,'contracts'|'history'|'investigationEvidence'|'day'>):boolean{
 const rows=c.investigationEvidence??[];
 if(rows.length>OPERATIONS_INTEL_ARCHIVE_LIMIT)return false;
 const cases=new Map(c.contracts.map(k=>[k.id,k])),reports=new Map(c.history.map(r=>[r.contractId,r]));
 const seen=new Set<string>();
 for(const row of rows){
  if(!validDay(row.recordedDay)||row.recordedDay>=c.day||!validRecoveredIntelReceipt(row.receipt)||!row.sourceCaseId||!row.scopeId||row.analyzedFor!==undefined)return false;
  const id=key(row.sourceCaseId,row.receipt.id);
  if(seen.has(id))return false;seen.add(id);
  const source=cases.get(row.sourceCaseId),report=reports.get(row.sourceCaseId);
  if(source&&(!['completed','failed'].includes(source.status)||investigationScope(c,source)!==row.scopeId))return false;
  if(report&&(!hasReturnedParticipant(report)||report.day!==row.recordedDay||!report.recoveredEvidence?.some(r=>validRecoveredIntelReceipt(r)&&exactPayload(r)===exactPayload(row.receipt))))return false;
 }
 return true;
}
/** Import compatibility: backfill only genuinely returned, retained reports
 * whose settled contract and scope still exist. No new rewards or reports. */
export function restoreOperationsIntel(c:CampaignState):InvestigationEvidence[]|undefined{
 const rows=[...(c.investigationEvidence??[])],seen=new Set(rows.map(e=>key(e.sourceCaseId,e.receipt.id)));
 const cases=new Map(c.contracts.map(k=>[k.id,k]));
 for(const r of c.history){
  const job=cases.get(r.contractId);
  if(!job||!['completed','failed'].includes(job.status)||!validDay(r.day)||r.day>=c.day||!hasReturnedParticipant(r))continue;
  for(const receipt of (r.recoveredEvidence??[]).slice(0,7)){
   if(!validRecoveredIntelReceipt(receipt))continue;
   const id=key(job.id,receipt.id);
   if(seen.has(id))continue;seen.add(id);
   rows.push({sourceCaseId:job.id,scopeId:investigationScope(c,job),receipt:copyReceipt(receipt),recordedDay:r.day});
  }
 }
 return rows.length||c.investigationEvidence!==undefined?compactOperationsIntel(c,rows):undefined;
}

/** Date is optional on legacy evidence, and never fabricated by migration. */
export function validEvidenceDate(e:InvestigationEvidence,day:number):boolean{
 return e.recordedDay===undefined||(validDay(e.recordedDay)&&e.recordedDay<=day);
}
export type HistoricalIntelFact=Readonly<{
 sourceCaseId:string;receiptId:string;scopeId:string;subject:IntelEvidence['group'];
 category:IntelEvidence['topic'];source:'recovered-record';confidence:ClaimConfidence;
 recordedDay?:number;freshness:'historical';text:string;
}>;
/** The fact is a dated reference, not proof the referenced group occupies
 * the new site. Unrelated roots never share knowledge simply by region. */
export function scopedHistoricalIntel(c:Pick<CampaignState,'contracts'|'history'|'investigationEvidence'|'day'>,job:Contract):HistoricalIntelFact[]{
 const current=c.contracts.find(k=>k.id===job.id);
 if(!current)return [];
 const scope=investigationScope(c,current);
 const cases=new Map(c.contracts.map(k=>[k.id,k])),reports=new Map(c.history.map(r=>[r.contractId,r]));
 const seen=new Set<string>(),facts:HistoricalIntelFact[]=[];
 for(const item of c.investigationEvidence??[]){
  if(item.scopeId!==scope||!validRecoveredIntelReceipt(item.receipt)||!item.receipt.evidence||!validEvidenceDate(item,c.day))continue;
  const source=cases.get(item.sourceCaseId),report=reports.get(item.sourceCaseId);
  if(source&&(investigationScope(c,source)!==scope||!['completed','failed'].includes(source.status)))continue;
  if(report&&(!report.recoveredEvidence?.some(r=>validRecoveredIntelReceipt(r)&&exactPayload(r)===exactPayload(item.receipt))||
    item.recordedDay!==undefined&&item.recordedDay!==report.day))continue;
  // No invented historic source: a retained record outlives bounded archives
  // only if its original settlement date was persisted.
  if(!source&&!report&&item.recordedDay===undefined)continue;
  const id=key(item.sourceCaseId,item.receipt.id);
  if(seen.has(id))continue;
  seen.add(id);
  const e=item.receipt.evidence;
  facts.push({sourceCaseId:item.sourceCaseId,receiptId:item.receipt.id,scopeId:scope,subject:e.group,category:e.topic,
    source:'recovered-record',confidence:'credible',freshness:'historical',
    ...(item.recordedDay!==undefined?{recordedDay:item.recordedDay}:report&&validDay(report.day)?{recordedDay:report.day}:{}),
    text:evidenceDescription(e)});
 }
 return facts.sort((a,b)=>(b.recordedDay??0)-(a.recordedDay??0)||a.sourceCaseId.localeCompare(b.sourceCaseId)||a.receiptId.localeCompare(b.receiptId));
}
export type HistoricalIntelReport=Readonly<{
 id:string;source:'records';confidence:ClaimConfidence;freshness:'historical';
 category:IntelEvidence['topic'];recordedDay?:number;text:string;
}>;
export function historicalIntelReports(facts:readonly HistoricalIntelFact[],limit=4):HistoricalIntelReport[]{
 const seen=new Set<string>(),out:HistoricalIntelReport[]=[];
 if(limit<=0)return out;
 for(const fact of facts){
  const signature=JSON.stringify([fact.subject,fact.category,fact.text]);
  if(seen.has(signature))continue;
  seen.add(signature);
  out.push({id:key(fact.sourceCaseId,fact.receiptId),source:'records',confidence:fact.confidence,
   freshness:'historical',category:fact.category,...(fact.recordedDay!==undefined?{recordedDay:fact.recordedDay}:{}),
   text:(fact.recordedDay===undefined?'Prior record':'Day '+fact.recordedDay+' record')+': '+fact.text+'. Historical reference; current presence unconfirmed.'});
  if(out.length>=limit)break;
 }
 return out;
}
export function historicalIntelNotes(facts:readonly HistoricalIntelFact[],limit=4):string[]{
 return historicalIntelReports(facts,limit).map(r=>r.text);
}
