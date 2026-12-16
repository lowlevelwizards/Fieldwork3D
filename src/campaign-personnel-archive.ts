/** Bounded immutable personnel identity archive. Never stores equipment stock
 * or a deployable operator. Only fully resolved retired/deceased records. */
import type {CampaignState,CampaignOperator} from './campaign-state.ts';
export type ArchivedPersonnel=Pick<CampaignOperator,'id'|'callsign'|'serviceName'|'appearanceSeed'|'background'|'joinedDay'|'missions'|'successful'|'confirmedDeathDay'> & {status:'retired'|'deceased'};
export const PERSONNEL_ARCHIVE_LIMIT=256;
export function nextRecruitIndex(c:CampaignState){
 const all=[...c.operators,...(c.personnelArchive??[])];
 return Math.max(c.nextRecruitIndex??4,4,...all.map(o=>/^recruit-\d+$/.test(o.id)?Number(o.id.slice(8))+1:0));
}
export function validPersonnelArchive(c:CampaignState){
 const archive=c.personnelArchive??[],ids=new Set(c.operators.map(o=>o.id));
 if(!Array.isArray(archive)||archive.length>PERSONNEL_ARCHIVE_LIMIT)return false;
 for(const o of archive){
  if(!o||typeof o.id!=='string'||!o.id||ids.has(o.id)||typeof o.callsign!=='string'||typeof o.background!=='string'||!Number.isSafeInteger(o.appearanceSeed)||!Number.isSafeInteger(o.joinedDay)||o.joinedDay<1||o.joinedDay>c.day||!Number.isSafeInteger(o.missions)||o.missions<0||!Number.isSafeInteger(o.successful)||o.successful<0||o.successful>o.missions||!['retired','deceased'].includes(o.status)||o.status==='deceased'&&(!Number.isSafeInteger(o.confirmedDeathDay)||o.confirmedDeathDay!<o.joinedDay||o.confirmedDeathDay!>c.day))return false;
  ids.add(o.id);
 }
 return c.nextRecruitIndex===undefined||Number.isSafeInteger(c.nextRecruitIndex)&&c.nextRecruitIndex>=nextRecruitIndex({...c,nextRecruitIndex:undefined})&&c.nextRecruitIndex<=1000000;
}
export function compactPersonnelForRecruit(c:CampaignState):CampaignState{
 if(!c.logistics||c.activeContractId||c.operators.length<32||(c.personnelArchive?.length??0)>=PERSONNEL_ARCHIVE_LIMIT)return c;
 // Preserve full records while a retained report, journal entry, contract,
 // or owned/quarantined serial still needs them. Replay snapshots are separate.
 const referenced=new Set([...c.squadIds,...c.history.flatMap(r=>[...r.participatingIds,r.missingRecoveredId??'',r.missingRecoveredBy??'']),...c.journal.flatMap(e=>[e.operatorId,e.otherOperatorId??'']),...c.contracts.map(k=>k.recoveryOperatorId??'')]);
 const o=c.operators.find(o=>(o.status==='retired'||o.status==='lost'&&!!o.confirmedDeathOperationId)&&!o.missingSinceOperationId&&!o.weaponSerialId&&!referenced.has(o.id));
 if(!o)return c;
 const record:ArchivedPersonnel={id:o.id,callsign:o.callsign,serviceName:o.serviceName,appearanceSeed:o.appearanceSeed,background:o.background,joinedDay:o.joinedDay,missions:o.missions,successful:o.successful,status:o.status==='retired'?'retired':'deceased',...(o.confirmedDeathDay?{confirmedDeathDay:o.confirmedDeathDay}:{})};
 return {...c,nextRecruitIndex:nextRecruitIndex(c),personnelArchive:[...(c.personnelArchive??[]),record],operators:c.operators.filter(x=>x.id!==o.id)};
}
export const careerPersonnelName=(c:CampaignState,id:string)=>c.operators.find(o=>o.id===id)?.callsign??c.personnelArchive?.find(o=>o.id===id)?.callsign??id;
