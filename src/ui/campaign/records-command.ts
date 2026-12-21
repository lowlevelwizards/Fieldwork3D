import {commandRewardChanges,commandRewardRequirement,startCommandCatalog} from '../../operations-command-rewards.ts';
import type {CampaignState} from '../../campaign-state.ts';
import {commandProgress,commandConfidenceLabel} from '../../career-command-policy.ts';
import {operationsForce,OPERATIONS_FORCES} from '../../operations-campaign-profile.ts';
import {operationsSuccessful,operationsProgressLabel} from '../../operations-content-policy.ts';
import {OPERATIONS_CONTENT,operationsContentTier,type OperationsForce} from '../../operations-content-foundation.ts';
import {familyPreset} from '../../equipment-weapon-families.ts';
import {FIELD_ITEMS,type FieldItemId} from '../../equipment-field-inventory.ts';
import {WEAPON_ATTACHMENTS} from '../../equipment-weapon-assemblies.ts';
import {gearName} from '../../campaign-gear-economy.ts';
import {authorizationCost,authorizationRoadmap,projectAuthorizations} from '../../dispatch-career-authorizations.ts';
import {uiNode as node,uiButton as button} from '../dom-elements.ts';
import {operationTitle} from './career-records-summary.ts';
import {operationImpact} from './career-records.ts';

type Requirement={label:string;value:number;goal:number;missing:(n:number)=>string};
function requirement(label:string,value:number,goal:number,unit:string):Requirement{
 return {label,value,goal,missing:n=>n+' more '+unit};
}
function nextAuthorization(label:string,rows:Requirement[],benefits:readonly string[],note?:string){
 const root=node('section','cxr-record-command-next');
 root.append(node('div','cxr-hq-kicker','Next authorization'),node('h2','',label));
 const gaps=rows.filter(row=>row.value<row.goal);
 root.append(node('p','cxr-command-gap',note??(gaps.length?gaps.map(r=>r.missing(r.goal-r.value)).join(' · ')+' needed':'Requirements met · award confirmed after a qualifying operation')));
 for(const r of rows){
  const row=node('div','cxr-command-requirement'),met=r.value>=r.goal;
  row.dataset.met=String(met);
  row.append(node('span','',r.label),node('strong','',r.value+' / '+r.goal+(met?' · Met':'')));
  if(!met&&r.goal>0){const bar=node('progress','');bar.max=r.goal;bar.value=Math.max(0,r.value);bar.setAttribute('aria-label',r.label+' progress');row.append(bar);}
  root.append(row);
 }
 if(benefits.length){
  const detail=node('details','cxr-record-details');detail.append(node('summary','','What this unlocks'));
  const list=node('ul','');for(const item of benefits)list.append(node('li','',item));detail.append(list,node('p','campaign-note','Authorization does not automatically issue stock.'));root.append(detail);
 }
 return root;
}
export function commandCatalogUnlocks(force:OperationsForce,tier:number){
 const names=new Set<string>();
 for(const item of OPERATIONS_CONTENT){
  if(item.tier!==tier||operationsContentTier(force,item.kind,item.id)!==tier)continue;
  const {kind,id}=item;let name:string|undefined;
  if(kind==='weapon-preset')name=familyPreset(id)?.name;
  else if(kind==='equipment'&&!id.startsWith('primary-'))name=gearName(id);
  else if(kind==='secondary-model')name=gearName('sidearm:'+id);
  else if(kind==='attachment')name=WEAPON_ATTACHMENTS[id]?.name;
  else if(kind==='field')name=FIELD_ITEMS[id as FieldItemId]?.name;
  else if(kind==='night-vision')name=gearName('nvg:'+id);
  else if(kind==='shield')name='Handheld protection';
  if(name)names.add(name);
 }
 return [...names].sort((a,b)=>a.localeCompare(b));
}
export function createRecordsCommand(c:CampaignState,openRecord:(id:string)=>void){
 const force=operationsForce(c),root=node('div','cxr-history-list');
 if(force&&c.command){
  const p=commandProgress(c.command,operationsSuccessful(c));
  const next=commandRewardRequirement(c.command.catalog??startCommandCatalog(force,c.command.tier));
  if(next)root.append(nextAuthorization(next.label,[
   requirement('Merit',p.merit,next.merit,'Merit'),requirement('Successful operations',p.successful,next.successful,'successful operations')
  ],[next.label],p.underReview?'New authorizations paused while command confidence is under review.':undefined));
  else root.append(node('p','campaign-note','All equipment authorized.'));
  const last=c.history.at(-1)?.commandReceipt;
  const earned=last?commandRewardChanges(last.before.catalog,last.after.catalog):[];
  if(earned.length)root.append(node('p','campaign-note','New authorization: '+earned.map(r=>r.label).join(' · ')));
  const current=node('section','cxr-record-section');
  current.append(node('h3','cxr-hq-kicker','Current authorization'),node('strong','','Tier '+c.command.tier+' · '+p.current.label),
   node('p','campaign-note',OPERATIONS_FORCES[force].label+' · '+p.current.deployment+' field / '+p.current.roster+' roster'),
   node('p','campaign-note',commandConfidenceLabel(p.confidence)+' · Standing '+p.confidence+' / 100'));root.append(current);
 }else if(c.dispatchAuthorizations&&c.dispatchDepartment){
  const standing=c.dispatchDepartment.standing,p=projectAuthorizations(c.dispatchAuthorizations,standing),next=p.next;
  if(next)root.append(nextAuthorization(next.label,[requirement('Authorization points',p.credit,p.cost,'authorization points'),requirement('Standing',standing,next.standing,'standing points')],[next.detail]));
  else root.append(node('p','campaign-note','All capabilities authorized.'));
  const current=node('section','cxr-record-section');
  current.append(node('h3','cxr-hq-kicker','Current authorization'),node('strong','',p.tier+' · Standing '+standing+' / 100'));
  const earned=node('details','cxr-record-details');earned.append(node('summary','','Authorized capabilities · '+p.earned.length));
  for(const cap of p.earned)earned.append(node('p','campaign-note',cap.label+' · '+cap.detail));
  current.append(earned);
  const roadmap=node('details','cxr-record-details');roadmap.append(node('summary','','Capability roadmap'));
  for(const cap of authorizationRoadmap())roadmap.append(node('p','campaign-note',(p.earned.some(x=>x.id===cap.id)?'✓ ':'')+cap.label+' · '+authorizationCost(cap.id)+' points · '+cap.detail));
  current.append(roadmap);root.append(current);
 }else if(force)root.append(node('p','campaign-note',OPERATIONS_FORCES[force].label+' · '+operationsProgressLabel(c)));
 else return null;
 const latest=c.history.at(-1);
 if(latest){
  const section=node('section','cxr-record-section'),row=button('',()=>openRecord(latest.id),'cxr-hq-row cxr-record-archive-link'),copy=node('span','cxr-record-row-copy');
  const summary=operationImpact(latest).filter(([label,value])=>label!=='Funding'||value!=='0 CR').map(([label,value])=>label+' '+value);
  copy.append(node('strong','',operationTitle(c,latest)),node('small','',summary.join(' · ')||'Day '+latest.day));
  row.append(copy,node('span','cxr-record-chevron','›'));section.append(node('h3','cxr-hq-kicker','Last operation'),row);root.append(section);
 }
 return root;
}
