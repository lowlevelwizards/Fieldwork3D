import type {CampaignState,CampaignOperator} from '../../campaign-state.ts';
import {campaignDutyPolicy,type PersonnelDutyPolicy,campaignDeploymentCapacity,rosterCapacity,canDeployPersonnel,personnelReadiness,readinessLabel,advancePersonnelRecovery,followUpAvailable} from '../../campaign-personnel-readiness.ts';
import {campaignRecruitBlock,campaignRecruitCost,assignOperatorToSlot} from '../../campaign-state.ts';
import {effectiveDispatchSetup} from '../../dispatch-campaign-setup.ts';

export function projectOperatorCondition(p:CampaignOperator,dutyPolicy:PersonnelDutyPolicy=true){
 const dispatch=dutyPolicy===true,duty=personnelReadiness(p,dutyPolicy);
 const permanent=p.status==='lost'||p.status==='retired';
 let next=p,days=0;
 while(!permanent&&!canDeployPersonnel(next,dutyPolicy)&&days<p.recoveryDays){next=advancePersonnelRecovery(next);days++;}
 return {duty,label:p.status==='retired'?'Retired':p.status==='lost'?(p.confirmedDeathOperationId?'Deceased':'Missing'):readinessLabel(p,dutyPolicy),
  deployableDays:permanent||!canDeployPersonnel(next,dutyPolicy)?null:days,
  recoveryDays:permanent?null:p.recoveryDays,
  fullDutyDays:permanent||dispatch&&p.aftercare?.lasting?null:p.recoveryDays,
  lasting:dispatch&&!!p.aftercare?.lasting,category:p.aftercare?.category??null,followUp:dispatch&&followUpAvailable(p)};
}
export function projectCareerTeam(c:CampaignState){
 const dispatch=c.rules?.template==='dispatch',duty=campaignDutyPolicy(c);
 const active=c.operators.filter(p=>p.status!=='lost'&&p.status!=='retired');
 const assigned=c.squadIds.map(id=>c.operators.find(o=>o.id===id)??null);
 const reserves=active.filter(p=>!c.squadIds.includes(p.id));
 return {active,assigned,reserves,ready:assigned.filter(p=>p&&canDeployPersonnel(p,duty)).length,
  readyReserves:reserves.filter(p=>canDeployPersonnel(p,duty)).length,
  restricted:assigned.filter(p=>p&&personnelReadiness(p,duty)==='restricted').length,
  capacity:campaignDeploymentCapacity(c),rosterCapacity:rosterCapacity(c),
  recruitBlock:campaignRecruitBlock(c),recruitCost:dispatch&&effectiveDispatchSetup(c).economy==='unlimited'?0:campaignRecruitCost(c),
  locked:!!c.activeContractId};
}
export function careerAssignmentChoices(c:CampaignState,slot:number){
 return c.operators.filter(p=>p.status!=='lost'&&p.status!=='retired').filter(p=>slot!==c.squadIds.length||!c.squadIds.includes(p.id)).map(p=>({operator:p,enabled:assignOperatorToSlot(c,slot,p.id)!==c}))
  .sort((a,b)=>Number(b.enabled)-Number(a.enabled)||Number(personnelReadiness(a.operator,campaignDutyPolicy(c))==='restricted')-Number(personnelReadiness(b.operator,campaignDutyPolicy(c))==='restricted')||a.operator.callsign.localeCompare(b.operator.callsign));
}
