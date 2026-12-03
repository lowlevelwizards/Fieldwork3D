/** Build 22.06: a downed operator is not automatically confirmed dead.
 * Status is derived from combat health and wound treatment; no instant revive.
 */
import type {MedicalCondition} from './breach-medical-wounds.ts';
export type CasualtyCondition='fit'|'injured'|'heavy-wound'|'incapacitated'|'stabilized'|'critical'|'deceased';
export function casualtyCondition(health:number,stage:number,
 state:MedicalCondition,deathAt?:number|null):CasualtyCondition{
 if(deathAt!=null&&Number.isFinite(deathAt))return 'deceased';
 if(health>0)return stage>=2?'heavy-wound':stage>=1?'injured':'fit';
 if(state.wounds.length===0)return 'incapacitated';
 const uncontrolled=state.wounds.some(w=>w.bleeding>0&&!w.stabilized);
 return uncontrolled?'critical':state.wounds.some(w=>w.stabilized)?'stabilized':'incapacitated';
}
export function stabilizationSummary(operators:readonly {
 id:string;health:number;injuryStage:number;medical:MedicalCondition;deathAt?:number|null
}[]){
 return {
  stabilized:operators.filter(o=>casualtyCondition(o.health,o.injuryStage,
   o.medical,o.deathAt)==='stabilized').map(o=>o.id),
  critical:operators.filter(o=>casualtyCondition(o.health,o.injuryStage,
   o.medical,o.deathAt)==='critical').map(o=>o.id),
  deceased:operators.filter(o=>casualtyCondition(o.health,o.injuryStage,o.medical,o.deathAt)==='deceased').map(o=>o.id)
 };
}
