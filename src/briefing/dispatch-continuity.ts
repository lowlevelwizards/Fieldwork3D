/** One read-only continuity projection. A recorded prior relationship does
 * not establish current occupants, shared suspects, or a future encounter. */
import type {CampaignState,CampaignReport,Contract} from '../campaign-state.ts';
import {campaignIncidentView} from '../dispatch-incident-view.ts';
import {validDispatchGraphCase} from '../dispatch-campaign-graph.ts';
import {validRecoveredIntelReceipt,recoveredEvidenceSummary,evidenceDescription} from '../breach-optional-intel.ts';
import {validDispatchNarrativeSnapshot} from './dispatch-narrative.ts';

export function recordedOperationTitle(c:CampaignState,r:CampaignReport){
 const k=c.contracts.find(x=>x.id===r.contractId);
 return validDispatchNarrativeSnapshot(r.narrativeSnapshot,r.contractId)?r.narrativeSnapshot.title:
  k?campaignIncidentView(c,k).title:'Earlier operation';
}
export type ContinuityLink=Readonly<{
 contractId:string;title:string;outcome:'success'|'failure'|'unrecorded';
 trigger:'records'|'communications'|'objective'|'related';
 provenance:'verified'|'recorded'|'unavailable';evidenceSummary?:string;recordSubjects?:readonly string[];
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
   ...(evidence.length?{evidenceSummary:recoveredEvidenceSummary(evidence),recordSubjects:[...new Set(evidence.flatMap(e=>e.evidence?[evidenceDescription(e.evidence)]:[]))]}:{})};
 });
}

/** Read-only field outcome, not a legal finding or a claim about unseen events.
 * Names come only from actual career participants/receipts; no generated NPCs. */
export function dispatchOutcomeStory(c:CampaignState,r:CampaignReport):readonly string[]{
 if(c.rules?.template!=='dispatch')return [];
 const stored=c.history.find(x=>x.id===r.id&&x.contractId===r.contractId);
 if(!stored)return [];
 const subject=recordedOperationTitle(c,stored);
 const lines=[subject+': '+(stored.disposition==='withdrawn'?'the team withdrew.':stored.outcome==='success'?'the response was recorded as successful.':'the response ended unresolved.')+
  ' The assigned objective was '+(stored.objective?'recorded complete.':'not recorded complete.')];
 const participants=new Set(stored.participatingIds);
 const names=(ids:readonly string[]|undefined)=>[...new Set(ids??[])].filter(id=>participants.has(id)).map(id=>c.operators.find(o=>o.id===id)?.serviceName??c.operators.find(o=>o.id===id)?.callsign??'Recorded operator');
 const deceased=names(stored.deceasedIds),left=names(stored.leftBehindIds).filter(n=>!deceased.includes(n));
 if(deceased.length)lines.push('Confirmed deceased in the operation record: '+deceased.join(', ')+'.');
 if(left.length)lines.push('Personnel recorded left behind: '+left.join(', ')+'. Subsequent status is tracked separately.');
 if(stored.missingRecoveredId){
  const person=c.operators.find(o=>o.id===stored.missingRecoveredId);
  lines.push('Missing operator recovered: '+(person?.serviceName??person?.callsign??'recorded operator')+'.');
 }
 const receipts=(stored.recoveredEvidence??[]).filter(validRecoveredIntelReceipt);
 if(receipts.length)lines.push('Recovered material: '+recoveredEvidenceSummary(receipts)+'. These records describe prior evidence, not the current occupants of another site.');
 const leads=c.contracts.filter(k=>dispatchContinuity(c,k).some(l=>l.contractId===stored.contractId&&l.provenance==='verified'));
 if(leads.length)lines.push('Recorded follow-up responses: '+leads.slice(0,4).map(k=>campaignIncidentView(c,k).title).join('; ')+'.');
 return lines;
}
