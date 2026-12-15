import {deliverCampaignGrant,type LogisticsGrant} from './campaign-logistics-core.ts';
/** CP3: only invoked inside the existing idempotent settlement. */
import type {CampaignState} from './campaign-state.ts';
import type {DispatchProgressionReceipt,DispatchCareerMilestoneId} from './dispatch-career-profile.ts';
export type CareerGrant=LogisticsGrant;
const GRANTS:Partial<Record<DispatchCareerMilestoneId,readonly CareerGrant[]>>={
 enhanced:[{kind:'weapon',id:'r870-police-synthetic',quantity:1}],
 'enhanced-protection':[{kind:'gear',id:'head-helmet',quantity:1}],
 tactical:[{kind:'weapon',id:'hk-mp5a3',quantity:1},{kind:'supply',id:'flash',quantity:4},{kind:'supply',id:'wedges',quantity:4}],
 special:[{kind:'weapon',id:'ar-m4a1',quantity:1},{kind:'gear',id:'armor-carrier',quantity:1}],
 established:[{kind:'gear',id:'nvg:monocular',quantity:1}]
};
export const careerMilestoneGrants=(id:DispatchCareerMilestoneId)=>GRANTS[id]??[];
export function validCareerGrantReceipt(raw:unknown,receipt?:DispatchProgressionReceipt):raw is CareerGrant[]{
 if(!receipt||!Array.isArray(raw)||raw.length>6)return false;
 const allowed=receipt.milestones.flatMap(careerMilestoneGrants);
 const keys=new Set<string>();
 return raw.every(g=>{
  if(!g||typeof g!=='object'||Object.keys(g).length!==3||!Number.isInteger(g.quantity)||g.quantity<=0)return false;
  const key=g.kind+':'+g.id;if(keys.has(key))return false;keys.add(key);
  return allowed.some(a=>a.kind===g.kind&&a.id===g.id&&g.quantity<=a.quantity);
 });
}
export function applyCareerMilestoneGrants(c:CampaignState,receipt?:DispatchProgressionReceipt):CampaignState{
 if(!c.dispatchCareerProfile||!receipt||!receipt.milestones.length)return c;
 let next=c;const granted:CareerGrant[]=[];
 for(const milestone of receipt.milestones)for(const grant of careerMilestoneGrants(milestone)){
  const delivered=deliverCampaignGrant(next,grant);next=delivered.state;
  if(delivered.delivered)granted.push({...grant,quantity:delivered.delivered});
 }
 // Actual delivered quantities only, not promised rewards or inferred from current stock.
 const latest=next.history.at(-1);
 if(latest?.dispatchProgression===receipt)next={...next,history:[...next.history.slice(0,-1),{...latest,dispatchGrants:granted}]};
 return next;
}
