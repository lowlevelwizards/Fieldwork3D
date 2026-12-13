import type {CampaignReport} from './campaign-state.ts';
/** A projection only: success, objective secured and physical custody remain
 * separate facts. Old reports with absent custody/evidence are unknown. */
export function projectOperationCloseout(r:CampaignReport){
 const participants=new Set(r.participatingIds);
 const count=(ids:readonly string[]|undefined)=>ids===undefined?null:new Set(ids.filter(id=>participants.has(id))).size;
 const secured=r.objectiveSecured??r.objective;
 const recovered=Array.isArray(r.recoveredEvidence)?new Set(r.recoveredEvidence.map(e=>e.id)).size:
  typeof r.intelRecovered==='number'&&Number.isFinite(r.intelRecovered)?Math.max(0,Math.floor(r.intelRecovered)):null;
 const partial=r.outcome!=='success'&&(secured||!!recovered||!!count(r.evacuatedIds));
 return {secured,completed:r.outcome==='success',partial,
  objectiveLabel:r.outcome==='success'&&secured?'Objective recorded complete':
   secured?'Objective secured · assignment not completed':'Objective recorded incomplete',
  recovered,extracted:count(r.extractedIds),evacuated:count(r.evacuatedIds),
  leftBehind:count(r.leftBehindIds),handedOver:count(r.handedOverIds),deceased:count(r.deceasedIds)};
}
