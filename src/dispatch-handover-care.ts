/** Deterministic fictional support response using existing game wound rates.
 * Receipts record post-scene outcomes without advancing the tactical clock. */
import type {TeamActor} from './breach-game.ts';
import type {CivilianActor} from './breach-civilian-types.ts';
import {newMedicalCondition} from './breach-medical-wounds.ts';
import {bleedingRate} from './breach-medical-wounds.ts';
import {captureVitalStatus,FATAL_BLOOD_LOSS} from './breach-capture-vitals.ts';
export const SUPPORT_RESPONSE_SECONDS=90;
export type HandoverCareReceipt={id:string;custody:'restrained'|'unsecured'|'civilian'|'medical'|'body-recovery'|'unverified';condition:'healthy'|'wounded'|'bleeding'|'critical'|'stabilized'|'incapacitated'|'deceased'|'unverified';outcome:'routine-arrest'|'released-to-support'|'medical-care'|'emergency-care'|'died-before-care'|'deceased'|'unverified'};
export function suspectHandoverCare(subjects:readonly TeamActor[]):HandoverCareReceipt[]{
 return subjects.filter(a=>a.side==='red').map(a=>{
   const vital=captureVitalStatus(a);
   const rate=a.medical?bleedingRate(a.medical):0;
   const condition:HandoverCareReceipt['condition']=vital==='conscious'?
    rate>0?'bleeding':a.injuryStage>0?'wounded':'healthy':vital;
   const dies=(condition==='bleeding'||condition==='critical')&&
    (a.medical?.bloodLoss??0)+rate*SUPPORT_RESPONSE_SECONDS>=FATAL_BLOOD_LOSS;
   const outcome:HandoverCareReceipt['outcome']=condition==='deceased'?'deceased':
    condition==='unverified'?'unverified':dies?'died-before-care':
    condition==='critical'||condition==='stabilized'||condition==='incapacitated'||condition==='bleeding'?'emergency-care':
    condition==='wounded'?'medical-care':'routine-arrest';
   return {id:a.id,custody:a.restrained?'restrained':condition==='deceased'?'body-recovery':condition==='unverified'?'unverified':a.health<=0?'medical':'unsecured',condition,outcome};
 });
}
export function handoverCareWarning(subjects:readonly TeamActor[]):string{
 const records=suspectHandoverCare(subjects);
 const unstable=records.filter(r=>r.condition==='bleeding'||r.condition==='critical').length;
 const unsecured=records.filter(r=>r.custody==='unsecured'&&['healthy','wounded','bleeding'].includes(r.condition)).length;
 return (unstable?' '+unstable+' bleeding/critical suspect(s) need urgent care. Untreated wounds may be fatal.':'')+
  (unsecured?' '+unsecured+' suspect(s) are not restrained.':'');
}

/** Neutral clinical closeout shares the same simulated support delay. */
export function civilianHandoverCare(people:readonly CivilianActor[]):HandoverCareReceipt[]{
 return people.map(person=>{
   const medical=person.medical??newMedicalCondition();
   const vital=captureVitalStatus({...person,medical});
   const rate=bleedingRate(medical);
   const condition:HandoverCareReceipt['condition']=vital==='conscious'?rate>0?'bleeding':person.injuryStage>0?'wounded':'healthy':vital;
   const dies=(condition==='bleeding'||condition==='critical')&&medical.bloodLoss+rate*SUPPORT_RESPONSE_SECONDS>=FATAL_BLOOD_LOSS;
   return {id:person.id,custody:'civilian',condition,outcome:
     condition==='deceased'?'deceased':condition==='unverified'?'unverified':dies?'died-before-care':
     condition==='healthy'?'released-to-support':condition==='wounded'?'medical-care':'emergency-care'};
 });
}
