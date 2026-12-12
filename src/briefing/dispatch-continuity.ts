/** One read-only continuity projection. A recorded prior relationship does
 * not establish current occupants, shared suspects, or a future encounter. */
import type {CampaignState,CampaignReport,Contract} from '../campaign-state.ts';
import {campaignIncidentView} from '../dispatch-incident-view.ts';
import {validDispatchGraphCase} from '../dispatch-campaign-graph.ts';
import {validRecoveredIntelReceipt,recoveredEvidenceSummary} from '../breach-optional-intel.ts';
import {validDispatchNarrativeSnapshot} from './dispatch-narrative.ts';

export function recordedOperationTitle(c:CampaignState,r:CampaignReport){
 const k=c.contracts.find(x=>x.id===r.contractId);
 return validDispatchNarrativeSnapshot(r.narrativeSnapshot,r.contractId)?r.narrativeSnapshot.title:
  k?campaignIncidentView(c,k).title:'Earlier operation';
}
export type ContinuityLink=Readonly<{
 contractId:string;title:string;outcome:'success'|'failure'|'unrecorded';
 trigger:'records'|'communications'|'objective'|'related';
 provenance:'verified'|'recorded'|'unavailable';evidenceSummary?:string;
}>;
export function dispatchContinuity(c:CampaignState,k:Contract):readonly ContinuityLink[]{
 if(c.rules?.template!=='dispatch')return [];
 const current=c.contracts.find(x=>x.id===k.id);
 if(!current)return [];
 const sources=current.graph&&validDispatchGraphCase(current.graph,current)?current.graph.sources:
  current.followUpOf?[{contractId:current.followUpOf,trigger:'related' as const}]:[];
 return sources.slice(0,2).map(s=>{
  const parent=c.contracts.find(x=>x.id===s.contractId);
  const report=c.history.find(x=>x.contractId===s.contractId);
  const retained=(report?.recoveredEvidence??[]).filter(validRecoveredIntelReceipt);
  const receipt='receiptId' in s?retained.find(x=>x.id===s.receiptId&&
   (s.trigger==='records'?x.kind==='documents'||x.kind==='digital':s.trigger==='communications'&&x.kind==='communications')):undefined;
  const evidence=s.trigger==='related'?retained:receipt?[receipt]:[];
  const provenance=receipt||s.trigger==='objective'&&report?.outcome==='success'&&report.objective?'verified':
   report&&s.trigger==='related'?'recorded':'unavailable';
  return {contractId:s.contractId,title:report?recordedOperationTitle(c,report):parent?campaignIncidentView(c,parent).title:'Earlier operation record unavailable',
   outcome:report?.outcome??'unrecorded',trigger:s.trigger,provenance,
   ...(evidence.length?{evidenceSummary:recoveredEvidenceSummary(evidence)}:{})};
 });
}
