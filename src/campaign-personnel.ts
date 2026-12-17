import {personnelReadiness,type PersonnelDutyPolicy} from './campaign-personnel-readiness.ts';
/** Career attachment is an HQ projection, not a second simulation.
 * Stable personal descriptors are derived from persisted career aptitudes, not editable appearance.
 * Shared operations are cumulative, based only on settled career IDs. */
import type {CampaignOperator,CampaignReport,CampaignState} from './campaign-state.ts';
import {SKILL_NAMES,type SkillName} from './campaign-skill-schema.ts';

const dispositions:Record<SkillName,string>={
 pointShooting:'Adaptable',longRange:'Patient',precision:'Methodical',
 recoilControl:'Steady',composure:'Calm',handling:'Practical'
};
export function personnelProfile(o:CampaignOperator){
 const strongest=SKILL_NAMES.reduce((best,key)=>o.aptitudes[key]>o.aptitudes[best]?key:best);
 return {disposition:dispositions[strongest],
  experience:o.missions>=20?'Veteran':o.missions>=8?'Experienced':o.missions>=3?'Field-tested':'New to unit'};
}
const labels:Record<SkillName,string>={
 pointShooting:'Close-range shooting',longRange:'Long-range shooting',precision:'Precision',
 recoilControl:'Weapon control',composure:'Composure',handling:'Handling'
};
/** These describe the existing simulation-backed skill values, not extra bonuses. */
export function personnelCompetencies(o:CampaignOperator){
 return SKILL_NAMES.map(key=>({key,label:labels[key],value:o.skills[key],
  level:o.skills[key]>=.8?'Expert':o.skills[key]>=.65?'Proficient':o.skills[key]>=.45?'Trained':'Developing'}))
  .sort((a,b)=>b.value-a.value);
}
export type ServiceLink={a:string;b:string;count:number;rescues:number};
const pair=(a:string,b:string):[string,string]=>a<b?[a,b]:[b,a];
const key=(a:string,b:string)=>JSON.stringify(pair(a,b));
export function validServiceLinks(value:unknown,ids:readonly string[]):value is ServiceLink[]{
 if(!Array.isArray(value)||value.length>ids.length*(ids.length-1)/2)return false;
 const known=new Set(ids),seen=new Set<string>();
 for(const entry of value){
  if(!entry||typeof entry.a!=='string'||typeof entry.b!=='string'||entry.a>=entry.b||
   !known.has(entry.a)||!known.has(entry.b)||!Number.isSafeInteger(entry.count)||entry.count<0||
   !Number.isSafeInteger(entry.rescues)||entry.rescues<0||(!entry.count&&!entry.rescues))return false;
  const k=key(entry.a,entry.b);if(seen.has(k))return false;seen.add(k);
 }
 return true;
}
export function advanceServiceLinks(previous:readonly ServiceLink[],report:CampaignReport,ids:readonly string[],
 recoveredId?:string|null):ServiceLink[]{
 const known=new Set(ids),links=new Map(previous.map(l=>[key(l.a,l.b),{...l}]));
 const participants=[...new Set(report.participatingIds)].filter(id=>known.has(id)).sort();
 const add=(a:string,b:string,field:'count'|'rescues')=>{
  if(a===b)return;
  const k=key(a,b),[first,second]=pair(a,b);
  const row=links.get(k)??{a:first,b:second,count:0,rescues:0};
  row[field]=Math.min(Number.MAX_SAFE_INTEGER,row[field]+1);links.set(k,row);
 };
 for(let i=0;i<participants.length;i++)for(let j=i+1;j<participants.length;j++)
  add(participants[i]!,participants[j]!,'count');
 if(recoveredId&&known.has(recoveredId)&&report.missingRecoveredBy&&participants.includes(report.missingRecoveredBy))
  add(recoveredId,report.missingRecoveredBy,'rescues');
 return [...links.values()].sort((a,b)=>a.a.localeCompare(b.a)||a.b.localeCompare(b.b));
}
/** Old saves recover only evidence still available; no invented deployments. */
export function campaignServiceLinks(c:Pick<CampaignState,'operators'|'history'|'journal'|'serviceLinks'>):ServiceLink[]{
 if(c.serviceLinks)return c.serviceLinks;
 const ids=c.operators.map(o=>o.id);
 let links:ServiceLink[]=[];
 for(const report of c.history){
  const verified=c.journal.find(e=>e.operationId===report.id&&e.kind==='operator-recovered'&&e.operatorId===report.missingRecoveredId&&e.otherOperatorId===report.missingRecoveredBy);
  links=advanceServiceLinks(links,report,ids,verified?.operatorId);
 }
 return links;
}
export function personnelStatus(o:CampaignOperator,policy:PersonnelDutyPolicy=true):string{
 if(o.confirmedDeathOperationId)return 'Deceased';
 if(o.status==='lost')return 'Missing · fate unconfirmed';
 if(o.status==='retired')return 'Retired';
 if(personnelReadiness(o,policy)==='restricted')return o.recoveryDays?'Restricted duty · '+o.recoveryDays+' days':'Restricted duty · lasting injury';
 if(o.recoveryDays>0)return 'Recovering · '+o.recoveryDays+' days';
 return 'Ready';
}

/** Prior work grants a modest head start in a skill that already affects
 * the tactical simulation, rather than creating an unrelated RPG statistic. */
const backgroundSkills:Readonly<Record<string,SkillName>>={
 Patrol:'pointShooting',Reconnaissance:'longRange',Security:'composure',
 'Emergency Response':'composure',Investigations:'precision','Transit Policing':'composure',
 'Community Policing':'composure','Protective Services':'handling','Search and Rescue':'composure',
 'Rural Policing':'longRange',Infantry:'recoilControl','Infantry Team Leader':'composure','Field Medical Support':'composure',
 Engineering:'handling',Signals:'precision','Military Police':'pointShooting',Logistics:'handling',
 Transport:'handling',Maintenance:'handling','Civil Defence':'composure',
 'Emergency Medical Services':'composure'
};
export function personnelBackgroundSkills(o:CampaignOperator,background:string){
 const key=backgroundSkills[background];
 return key?{...o.skills,[key]:Math.min(.68,Math.max(.56,o.skills[key]+.04))}:{...o.skills};
}
export const MAX_MEDICAL_SERVICE=1000;
export function medicalServiceCredit(o:CampaignOperator,r:CampaignReport):number{
 // The report events are derived from successful tactical treatment,
 // not orders issued or merely having medical gear.
 const events=new Set(r.events.filter(e=>e.kind==='medical-treatment'&&
  e.operatorId===o.id&&e.operationId===r.id).map(e=>e.id));
 return Math.min(MAX_MEDICAL_SERVICE,(o.medicalService??0)+Math.min(2,events.size));
}
export function personnelMedicalCompetency(o:CampaignOperator){
 const trained=['Field Medical Support','Emergency Medical Services'].includes(o.background);
 const episodes=o.medicalService??0;
 // Modest time advantage; equipment accessibility, resources, casualty
 // condition, interruption and physical contact are unchanged.
 const proficiency=Math.min(1,(trained?.4:0)+episodes*.06);
 return {episodes,trained,proficiency,
  level:proficiency>=.85?'Advanced field care':proficiency>=.4?'Field care trained':'Standard first aid'};
}
