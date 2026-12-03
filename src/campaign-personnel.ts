/** Career attachment is an HQ projection, not a second simulation.
 * Stable personal descriptors are derived from persisted career aptitudes, not editable appearance.
 * Shared operations are cumulative, based only on settled career IDs. */
import type {CampaignOperator,CampaignReport,CampaignState} from './campaign-state.ts';
import {SKILL_NAMES,type SkillName} from './campaign-skill-schema.ts';

const mix=(n:number)=>{n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);return (n^(n>>>16))>>>0;};
const dispositions=['Methodical','Adaptable','Reserved','Steady','Observant','Outgoing','Determined','Patient'] as const;
export function personnelProfile(o:CampaignOperator){
 const seed=SKILL_NAMES.reduce((n,k)=>mix(n^Math.round(o.aptitudes[k]*1000000)),0x4f57);
 return {disposition:dispositions[mix(seed^0x4b612)%dispositions.length]!,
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
export function personnelStatus(o:CampaignOperator):string{
 if(o.confirmedDeathOperationId)return 'Deceased';
 if(o.status==='lost')return 'Missing · fate unconfirmed';
 if(o.status==='retired')return 'Retired';
 if(o.recoveryDays>0)return 'Recovering · '+o.recoveryDays+' days';
 return 'Ready';
}
