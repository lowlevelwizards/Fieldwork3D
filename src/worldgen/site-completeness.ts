/** Prioritize complete real spaces over the first merely walkable layout.
 * The actual placement/route solver remains authoritative. The comparison is
 * bounded to protect mobile initial-load performance and never treats
 * diagnostics as proof that impossible furniture has been installed.
 */
import type {Site,SiteScale} from '../breach-site.ts';
import {assessRoomContracts} from './room-contracts.ts';
import {assessUnitContracts} from './unit-contracts.ts';
import {auditFixtureService} from './fixture-service-clearance.ts';
import {roomContractFor} from './room-contracts.ts';
import {inspectCounterAccess} from './service-counter-access.ts';
import {auditTacticalMobility,type MobilityAudit} from './tactical-mobility-audit.ts';
const important=new Set(['kitchen','bathroom','restroom','guest','exam',
 'treatment','bay','workshop','waiting','bedroom','living']);
export type CompletenessScore={missingEssentials:number;
 criticalMissing:number;incompleteUnits:number;blockedWorkingFaces:number;
 counterAccessProblems:number;mobilityIssues:number;hardMobilityIssues?:number;score:number};
export function measureSiteCompleteness(site:Site,precomputedMobility?:MobilityAudit):CompletenessScore{
 const contracts=assessRoomContracts(site);
 let missingEssentials=0,criticalMissing=0;
 for(const contract of contracts){
  missingEssentials+=contract.missing.length;
  if(important.has(contract.purpose))criticalMissing+=contract.missing.length;
 }
 const incompleteUnits=assessUnitContracts(site).filter(x=>!x.complete).length;
 // A present but inaccessible mandatory fixture cannot be considered equal
 // to a reachable one when comparing alternative physical layouts.
 const blockedWorkingFaces=auditFixtureService(site).filter(issue=>{
  const room=site.rooms.find(r=>r.id===issue.roomId);
  return (roomContractFor(site,room?.purpose??'')?.required??[])
   .some(group=>group.includes(issue.fixture));
 }).length;
 // Counters are unlike wall-side fixtures: a clear customer face does not
 // compensate for a worker trapped against a wall or blocked by stock.
 const counterAccessProblems=inspectCounterAccess(site).reduce((count,counter)=>
  count+Number(!counter.customerClear)+Number(!counter.staffClear),0);
 // Assess only local door clearances during generator candidate selection.
 // Full operational routes are evaluated separately in the on-demand audit.
 const mobility=precomputedMobility??auditTacticalMobility(site);
 return {missingEssentials,criticalMissing,incompleteUnits,blockedWorkingFaces,
  counterAccessProblems,hardMobilityIssues:mobility.blockedApproaches+mobility.blockedFlow+mobility.pinchedThresholds,
  mobilityIssues:mobility.blockedApproaches+
    mobility.pinchedThresholds+mobility.blockedSwings+
    mobility.blockedFlow*3+mobility.tightApproaches,
  score:criticalMissing*3+missingEssentials+incompleteUnits*8+
   blockedWorkingFaces*2+counterAccessProblems*3+
   mobility.blockedApproaches*3+mobility.pinchedThresholds*4+
   mobility.blockedSwings+mobility.blockedFlow*5+
   mobility.tightApproaches};
}
export function shouldTryAnotherLayout(score:CompletenessScore,scale:SiteScale){
 // Only serious deficiencies merit one more expensive architecture build.
 // Compact and standard mobile cases have the tighter threshold.
 return score.criticalMissing>=
   (scale==='small'||scale==='standard'?3:2)||
   score.incompleteUnits>=2||score.mobilityIssues>=3;
}
export function preferCompleteCandidate(candidate:CompletenessScore,
 incumbent:CompletenessScore):boolean{
 return candidate.score<incumbent.score;
}

/** AD10a: for a new architecture cohort, do not trade a blocked passage
 * for a marginally better furnishing score. Keep the ordinary scoring
 * policy available for legacy generation and historical fixture tests. */
export function preferNavigableCandidate(candidate:CompletenessScore,incumbent:CompletenessScore):boolean{
 const a=candidate.hardMobilityIssues??0,b=incumbent.hardMobilityIssues??0;
 return a!==b?a<b:preferCompleteCandidate(candidate,incumbent);
}
