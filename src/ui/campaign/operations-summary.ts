import {isOperationsCareer,operationsForce} from '../../operations-campaign-profile.ts';
import {campaignSquadPresent} from '../../campaign-state.ts';
import {responseIsDeferred,responsePriority,responseIsQueued} from '../../dispatch-response-calendar.ts';
import {canDeployPersonnel,personnelReadiness,advancePersonnelRecovery,rosterCapacity} from '../../campaign-personnel-readiness.ts';
/** UXR-02: presentation-only Operations Room projection.
 * Authority stays in CampaignState and CampaignHandlers; no mutations, no
 * inferred tactical intelligence and no changes to save serialization. */
import {campaignRecruitBlock,campaignRecruitCost} from '../../campaign-state.ts';
import type {CampaignState,Contract} from '../../campaign-state.ts';

export interface OperationsAttention {
  id:'squad'|'recovery'|'ammo'|'medical';
  label:string;
  destination:'personnel'|'logistics';
}
export interface OperationsSummary {
  cases:Contract[];
  leadCase:Contract|null;
  assigned:number;
  ready:number;
  freeReady:number;
  attention:OperationsAttention[];
}
export function projectOperationsSummary(c:CampaignState):OperationsSummary {
 const cases=c.contracts.filter(k=>k.status==='available'&&!responseIsQueued(k)&&k.deadline>=c.day)
  .sort((a,b)=>c.rules?.template==='dispatch'?responsePriority(a,b,c.day):(operationsForce(c)?Number(!!b.recoveryOperatorId)-Number(!!a.recoveryOperatorId):0)||a.deadline-b.deadline||a.id.localeCompare(b.id));
 const roster=c.squadIds.map(id=>c.operators.find(p=>p.id===id))
  .filter((p):p is CampaignState['operators'][number]=>!!p);
 const dispatch=c.rules?.template==='dispatch';
 const ready=roster.filter(p=>canDeployPersonnel(p,dispatch)).length;
 const recovering=roster.filter(p=>personnelReadiness(p,dispatch)!=='fit'&&p.status!=='lost'&&p.status!=='retired').length;
 const freeReady=c.operators.filter(p=>canDeployPersonnel(p,dispatch)).length;
 const attention:OperationsAttention[]=[];
 if(isOperationsCareer(c)&&!campaignSquadPresent(c))attention.push({id:'squad',label:'ASSIGN READY PERSONNEL · '+ready+' READY',destination:'personnel'});
 else if(!isOperationsCareer(c)&&roster.length<(c.rules?.template==='dispatch'?c.squadIds.length:4))attention.push({
  id:'squad',label:'SQUAD INCOMPLETE · '+roster.length+'/'+(c.rules?.template==='dispatch'?c.squadIds.length:4),destination:'personnel'});
 if(recovering)attention.push({
  id:'recovery',label:recovering+' DEPLOYING OPERATOR'+
  (recovering===1?'':'S')+' RECOVERING',destination:'personnel'});
 if(c.supplies.ammo<60)attention.push({
  id:'ammo',label:'LOW HQ AMMO · '+c.supplies.ammo+' ROUNDS',destination:'logistics'});
 if(c.supplies.medical===0)attention.push({
  id:'medical',label:'NO HQ MEDICAL RESERVE',destination:'logistics'});
 return {cases,leadCase:cases.find(k=>!responseIsDeferred(k,c.day))??null,assigned:roster.length,ready,freeReady,attention};
}

/** Read-only continuation options for the patrol career. No automatic team changes. */
export function projectCareerContinuity(c:CampaignState){
 if(!c.dispatchCareerProfile||c.rules?.template!=='dispatch')return null;
 const active=c.operators.filter(o=>o.status!=='lost'&&o.status!=='retired');
 const ready=active.filter(o=>canDeployPersonnel(o,true));
 const assignedReady=ready.filter(o=>c.squadIds.includes(o.id));
 const unavailableAssigned=c.squadIds.filter(id=>!assignedReady.some(o=>o.id===id));
 const recovering=active.filter(o=>!canDeployPersonnel(o,true)&&o.recoveryDays>0);
 const returnDays=recovering.map(o=>{
  let member=o,days=0;
  while(days<o.recoveryDays&&!canDeployPersonnel(member,true)){member=advancePersonnelRecovery(member);days++;}
  return {id:o.id,name:o.serviceName??o.callsign,days};
 }).sort((a,b)=>a.days-b.days||a.id.localeCompare(b.id));
 return {ready:ready.length,assignedReady:assignedReady.length,unavailableAssigned,
  reserves:ready.filter(o=>!c.squadIds.includes(o.id)).length,
  roster:active.length,capacity:rosterCapacity(c),nextReturn:returnDays[0]??null,
  recruitBlock:campaignRecruitBlock(c),recruitCost:campaignRecruitCost(c),
  canRecoveryBreak:!c.activeContractId&&!ready.length&&returnDays.length>0,
  canReduceTeam:!c.activeContractId&&assignedReady.length>0&&unavailableAssigned.length>0};
}
