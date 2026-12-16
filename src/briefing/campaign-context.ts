import {operationalLinkReason} from '../operations-continuity.ts';
import {historicalIntelReports,scopedHistoricalIntel} from '../campaign-intelligence.ts';
/** Campaign case continuity from REAL contract and operation history only. */
import type {CampaignState} from '../campaign-state.ts';
import {recoveredEvidenceSummary,validRecoveredIntelReceipt} from '../breach-optional-intel.ts';
import {dispatchContinuity,recordedOperationTitle,dispatchInvestigationSubjects} from './dispatch-continuity.ts';
import {campaignIncidentView} from '../dispatch-incident-view.ts';
import type {OperationDossierV1} from './briefing-types.ts';

export function attachCampaignDossierContext(
  dossier:OperationDossierV1,campaign:CampaignState|null
):OperationDossierV1{
  const job=campaign?.contracts.find(c=>c.id===campaign.activeContractId);
  if(!job||!campaign)return dossier;
  const previous=job.followUpOf?
    campaign.contracts.find(c=>c.id===job.followUpOf):undefined;
  const report=previous?
    campaign.history.find(r=>r.contractId===previous.id):undefined;
  const evidence=report?.recoveredEvidence?.filter(validRecoveredIntelReceipt)??[];
  const link=dispatchContinuity(campaign,job).find(l=>l.contractId===job.followUpOf&&l.outcome!=='unrecorded');
  const followUp=job.continuity?{contractId:job.continuity.sourceId,title:job.continuity.sourceTitle,outcome:job.continuity.sourceOutcome,...(job.continuity.receiptKind?{recoveredEvidenceSummary:'Recovered '+job.continuity.receiptKind}: {})}:link&&link.outcome!=='unrecorded'?{contractId:link.contractId,title:link.title,outcome:link.outcome,
    ...(link.evidenceSummary?{recoveredEvidenceSummary:link.evidenceSummary}:{})}:previous&&report?{
    contractId:previous.id,title:recordedOperationTitle(campaign,report),
    outcome:report.outcome,
    ...(campaign.rules?.template!=='dispatch'&&evidence.length?{recoveredEvidenceSummary:recoveredEvidenceSummary(evidence)}:{})
  }:undefined;
  const subjects=dispatchInvestigationSubjects(campaign,job);
  const priorReports=job.continuity?historicalIntelReports(scopedHistoricalIntel(campaign,job)):[];
  const priorNotes=job.continuity?[operationalLinkReason(job.continuity),...priorReports.map(r=>r.text)]:subjects?.notes??[];
  return {
    ...dossier,
    campaign:{
      contractId:job.id,title:campaignIncidentView(campaign,job).title,
      reference:campaignIncidentView(campaign,job).reference,region:job.region,
      risk:job.risk,day:campaign.day,followUp,
      ...(priorNotes.length?{priorRecordNotes:priorNotes}:{}),
      ...(priorReports.length?{priorRecordReports:priorReports}:{})
    }
  };
}
