/** New independent offers vary what is known about the map. This policy
 * only authors the persisted contract; objective/threat intel, purchased
 * reconnaissance, player overrides and evidence-linked jobs stay separate. */
import type {Contract} from './campaign-state.ts';
import {assignmentHash} from './campaign-assignment-selection.ts';

type OfferFacts=Pick<Contract,'seed'|'kind'|'risk'|'responseTiming'|'dispatchCase'|'assignment'>;
type BoardFacts=Pick<Contract,'intel'|'status'|'deadline'|'followUpOf'|'recoveryOperatorId'|'continuity'>;

/** Use a separate seeded lane so map disclosure never changes encounter,
 * property or mission selection. More demanding and urgent assignments tend
 * to have less documentation, but all three levels remain possible. */
export function freshOfferMapIntel(job:OfferFacts,dispatch:boolean,
 recent:readonly BoardFacts[]=[],day=1):Contract['intel']{
 const level=job.risk-1;
 let floor=30-8*level,blind=22+12*level;
 if(job.kind==='hold'){floor+=8;blind-=5;}
 if(job.kind==='intel'||job.kind==='rescue'){floor-=5;blind+=6;}
 if(job.assignment?.band==='established'||job.dispatchCase?.careerBand===2){floor-=3;blind+=3;}
 if(job.assignment?.band==='veteran'||(job.dispatchCase?.careerBand??0)>=3){floor-=6;blind+=6;}
 if(dispatch){
  floor+=6;blind-=4;
  if(job.responseTiming==='immediate'){floor-=12;blind+=12;}
  else if(job.responseTiming==='urgent'){floor-=6;blind+=6;}
 }
 floor=Math.max(8,floor);blind=Math.min(65,Math.max(12,blind));
 const roll=(assignmentHash(job.seed^0x6a7da19b)/0x100000000)*100;
 let intel:Contract['intel']=roll<blind?'unknown':roll<blind+floor?'floor-plan':'scouted';
 // A newly generated choice is a chance to offer contrast. Never rewrite
 // retained offers, and never turn a whole board into only full floor plans.
 const open=recent.filter(k=>k.status==='available'&&k.deadline>=day&&
  !k.followUpOf&&!k.recoveryOperatorId&&!k.continuity);
 if(intel==='floor-plan'&&open.length&&open.every(k=>k.intel==='floor-plan'))intel='scouted';
 return intel;
}
