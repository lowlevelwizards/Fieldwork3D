/** Read-only, privacy-bounded treatment choices for the tactical TREAT menu.
 * Stable means no current bleeding, NOT fully recovered. Only the existing
 * simulation can authorize and complete treatment.
 */
import type {Pt} from './breach-core.ts';
import {team,liveVisibility,type Session,type TeamActor} from './breach-game.ts';
import type {CivilianActor} from './breach-civilian-types.ts';
import {mostUrgentWound,bleedingRate} from './breach-medical-wounds.ts';
import {treatmentSupplyForWound} from './breach-medical-treatment.ts';
import {captureVitalStatus} from './breach-capture-vitals.ts';
import {sweptBodyClear} from './breach-navigation.ts';
import {sessionWorldGeometry} from './breach-world-context.ts';

export type MedicalTargetStatus='BLEEDING'|'STABLE'|'UNINJURED';
export type MedicalPatientChoice={
 id:string;name:string;status:MedicalTargetStatus;
 canTreat:boolean;isSelf:boolean;note:string;bleedingGrade:number;
};
export function medicalPatientStatus(patient:Pick<TeamActor,'medical'>):MedicalTargetStatus{
 if(bleedingRate(patient.medical)>0)return 'BLEEDING';
 return patient.medical.wounds.length?'STABLE':'UNINJURED';
}
export function medicalTreatmentChoices(s:Session,actor:TeamActor,at:Pt,patientId?:string):
 MedicalPatientChoice[]{
 if(actor.side!=='blue'||actor.health<=0)return [];
 const world=sessionWorldGeometry(s);
 const choices:MedicalPatientChoice[]=[];
 const candidates:(TeamActor|CivilianActor)[]=[...team(s)];
 for(const person of s.civilians)if(person.deathAt==null&&person.medical?.wounds.length&&
  (person.health<=0||['compliant','escorted','wounded'].includes(person.state))&&liveVisibility(s,person.p))candidates.push(person);
 for(const suspect of s.operators){
  if(suspect.side==='red'&&(suspect.health<=0||suspect.surrendered===true)&&
    captureVitalStatus(suspect)!=='deceased'&&suspect.medical.wounds.length>0&&
    liveVisibility(s,suspect.p))candidates.push(suspect);
 }
 for(const patient of candidates){
  if(patientId!==undefined&&patient.id!==patientId)continue;
  if(!patient.medical||patient.carriedById||('side' in patient&&captureVitalStatus(patient)==='deceased'))continue;
  const self=patient.id===actor.id;
  const distance=Math.hypot(patient.p.x-at.x,patient.p.y-at.y);
  if(!self&&(distance>65||(('side' in patient?patient.side!=='blue':true)&&!liveVisibility(s,patient.p))||
    !sweptBodyClear(at,patient.p,s.doors,5.5,world)))continue;
  const status=medicalPatientStatus({medical:patient.medical});
  if(!self&&status==='UNINJURED')continue;
  const urgent=mostUrgentWound(patient.medical);
  const supply=urgent&&treatmentSupplyForWound(urgent,actor.medicalSupplies);
  const canTreat=!!supply;
  const note=status==='STABLE'?'No active bleeding; injury may remain':
    status==='UNINJURED'?'No recorded wound':
    !canTreat?'Active bleeding; appropriate medical supplies unavailable':
    'Active bleeding; game bleed grade '+String(urgent!.bleeding)+
    ' · '+supply;
  choices.push({id:patient.id,name:'name' in patient?patient.name:patient.rescueTarget?'RESCUE PERSON':'CIVILIAN',status,canTreat,isSelf:self,
    note,bleedingGrade:urgent?.bleeding??0});
 }
 if(!choices.some(c=>c.status!=='UNINJURED'))return [];
 const pointOf=(id:string)=>candidates.find(p=>p.id===id)?.p??at;
 return choices.sort((a,b)=>Number(b.isSelf)-Number(a.isSelf)||
   Math.hypot(pointOf(a.id).x-at.x,pointOf(a.id).y-at.y)-
   Math.hypot(pointOf(b.id).x-at.x,pointOf(b.id).y-at.y)).slice(0,6);
}
