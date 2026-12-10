import {responseIsDeferred,responseTiming} from '../../dispatch-response-calendar.ts';
/** Presentation only: campaign truth is owned by the existing save and settlement. */
import type {CampaignState,Contract} from '../../campaign-state.ts';
import {projectOperationsSummary} from './operations-summary.ts';
export function projectDispatchDuty(c:CampaignState){
 const ops=projectOperationsSummary(c);
 const active=c.contracts.find(k=>k.id===c.activeContractId&&k.status==='accepted');
 const report=c.history.at(-1);
 const readyCases=ops.cases.filter(k=>!responseIsDeferred(k,c.day));
 const actionable=readyCases.filter(k=>k.followUpOf||k.graph?.sources.length);
 const urgent=readyCases.find(k=>responseTiming(k)==='immediate'||k.deadline<=c.day+1);
 const lead:Contract|null=urgent??actionable[0]??ops.leadCase;
 if(active)return {stage:'committed',title:'RESPONSE IN PROGRESS',detail:'Resume your committed assignment. Review the briefing and plan before execution.',lead:active};
 if(ops.ready<(c.rules?.template==='dispatch'?Math.max(1,c.squadIds.length):4))return {stage:'readiness',title:'RESTORE TEAM READINESS',detail:c.dispatchCareerProfile?(ops.freeReady?'Review available personnel. A smaller ready team or a reserve assignment can keep your career moving.':'No deployable personnel. Review recruitment, treatment or a recovery break before taking another assignment.'):'Review available personnel before committing your team to another response.',lead};
 if(!report)return {stage:'first',title:'FIRST SHIFT',detail:'Review a reported incident. Your team is ready; equipment preparation is optional. Bring your people home.',lead};
 if(urgent)return {stage:'urgent',title:'RESPONSE WINDOW CLOSING',detail:'An assignment is approaching its deadline. Review the situation before choosing your next response.',lead};
 if(actionable.length)return {stage:'investigation',title:'FOLLOW THE LEAD',detail:'Recovered material or prior responses have opened related assignments. Review their connections before choosing your next response.',lead};
 if(!lead)return {stage:'standby',title:'ON STANDBY',detail:'Review personnel, reserves and service records while no assignments are open.',lead};
 return {stage:'duty',title:'BACK ON DUTY',detail:'Review the next reported incident or review available assignments. Every response becomes part of your service record.',lead};
}
