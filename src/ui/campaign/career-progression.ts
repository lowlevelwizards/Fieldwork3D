import {CAPABILITIES,authorizationRoadmap,projectAuthorizations,authorizationReceiptIds,authorizationCost} from '../../dispatch-career-authorizations.ts';
/** Read-only campaign projection: no duplicate progression counter or inventory. */
import type {CampaignState} from '../../campaign-state.ts';
import {dispatchCareerProgress,DISPATCH_CAREER_MILESTONES,DISPATCH_CAREER_CHAPTERS} from '../../dispatch-career-profile.ts';
import {CAREER_EQUIPMENT_LADDER} from '../../dispatch-career-equipment.ts';
import {careerMilestoneGrants,type CareerGrant} from '../../dispatch-career-grants.ts';
import {familyPreset} from '../../equipment-weapon-families.ts';
import {itemDefinition} from '../../equipment-catalog.ts';
import {WEAPON_ATTACHMENTS} from '../../equipment-weapon-assemblies.ts';
import {GLOCK_APPEARANCE_REFERENCES} from '../../weapons/geometry/glock-family-silhouettes.ts';
import {FIELD_ITEMS,type FieldItemId} from '../../equipment-field-inventory.ts';
import {gearName} from '../../campaign-gear-economy.ts';
import {rosterCapacity,canDeployPersonnel} from '../../campaign-personnel-readiness.ts';
import {createCatalogCard} from './visual-catalog.ts';
import {campaignRecruitBlock,campaignRecruitCost} from '../../campaign-state.ts';
import {uiNode as node} from '../dom-elements.ts';
import {focusCampaignDetail} from './focused-detail.ts';
export type UnlockTile={id:string;label:string;asset?:string;category:string};
export function careerUnlockTiles(at:number):UnlockTile[]{
 const row=CAREER_EQUIPMENT_LADDER.find(r=>r.at===at);if(!row)return [];
 return [
  ...(row.weapons??[]).flatMap(id=>{const m=familyPreset(id);return m?[{id,label:m.name,asset:'weapon:'+id,category:'Weapon'}]:[];}),
  ...(row.sidearms??[]).flatMap(id=>{const m=GLOCK_APPEARANCE_REFERENCES.find(x=>x.id===id);return m?[{id,label:m.name,asset:'sidearm:'+id,category:'Sidearm'}]:[];}),
  ...(row.equipment??[]).filter(id=>!id.startsWith('primary-')&&!id.endsWith('-none')).flatMap(id=>{const m=itemDefinition(id);return m?[{id,label:m.name,asset:'gear:'+id,category:'Equipment'}]:[];}),
  ...(row.attachments??[]).flatMap(id=>WEAPON_ATTACHMENTS[id]?[{id,label:WEAPON_ATTACHMENTS[id].name,category:'Accessory'}]:[]),
  ...(row.field??[]).flatMap(id=>FIELD_ITEMS[id as FieldItemId]?[{id,label:FIELD_ITEMS[id as FieldItemId].name,asset:'field:'+id,category:'Supply'}]:[]),
  ...(row.shield?[{id:'shield',label:'Handheld protection',category:'Equipment'}]:[]),
  ...(row.nvg??[]).map(id=>({id:'nvg:'+id,label:gearName('nvg:'+id),category:'Equipment'}))
 ];
}
export function careerGrantLabel(g:CareerGrant){
 return g.kind==='weapon'?familyPreset(g.id)?.name??g.id:g.kind==='gear'?gearName(g.id):g.id==='flash'?'Flashbangs':'Wedges';
}
export function projectCareerProgression(c:CampaignState){
 const p=dispatchCareerProgress(c);if(!p)return null;
 const last=c.history.at(-1),milestones=DISPATCH_CAREER_MILESTONES.map(m=>({...m,earned:m.successful<=p.successful,
  tiles:careerUnlockTiles(m.successful),grants:careerMilestoneGrants(m.id)}));
 return {...p,milestones,nextMilestone:milestones.find(m=>!m.earned)??null,
  latest:milestones.filter(m=>last?.dispatchProgression?.milestones.includes(m.id)),
  delivered:last?.dispatchGrants??null,active:c.operators.filter(o=>o.status!=='lost'&&o.status!=='retired').length,
  capacity:rosterCapacity(c),ready:c.operators.filter(o=>canDeployPersonnel(o,true)).length,
  recruitBlock:campaignRecruitBlock(c),recruitCost:campaignRecruitCost(c)};
}
function tiles(items:readonly UnlockTile[],visual:boolean){
 const list=node('div','campaign-cp-unlocks');
 for(const item of items){
  if(visual&&item.asset){const {tile,preview}=createCatalogCard({name:item.label,asset:item.asset,status:item.category});tile.classList.add('campaign-cp-unlock');preview.classList.add('campaign-cp-asset');list.append(tile);}
  else{const tile=node('div','campaign-cp-unlock');tile.append(node('strong','',item.label),node('small','',item.category));list.append(tile);}
 }
 return list;
}
function action(label:string,run:()=>void){const b=node('button','',label);b.type='button';b.addEventListener('click',run);return b;}
export function createCareerProgression(c:CampaignState,actions:{supply:()=>void;personnel:()=>void;cases:()=>void;paint?:()=>void},presentation:'hq'|'career-page'='hq'){
 const p=projectCareerProgression(c);if(!p)return null;
 if(c.dispatchAuthorizations){
  const a=projectAuthorizations(c.dispatchAuthorizations,c.dispatchDepartment!.standing),root=node('section','campaign-cp-progress');
  root.append(node('small','','DEPARTMENT STANDING'),node('h2','',a.tier),node('p','campaign-note',p.successful+' successful operations · '+a.earned.length+' capabilities earned'));
  const last=c.history.at(-1)?.dispatchAuthorization;if(last)root.append(node('p','campaign-note',last.earned?'Last response authorized '+authorizationReceiptIds(last).map(id=>CAPABILITIES.find(x=>x.id===id)?.label??id).join(' · '):last.change>0?'Last response improved authorization progress':last.change<0?'Last response reduced authorization progress':'Last response did not change authorization progress'));
  if(a.next){const meter=node('progress','campaign-cp-meter');meter.max=a.cost;meter.value=Math.min(a.credit,a.cost);meter.setAttribute('aria-label','Progress toward '+a.next.label);root.append(node('h3','','Next authorization · '+a.next.label),meter,node('p','campaign-note',a.next.detail),node('small','campaign-note',Math.min(a.credit,a.cost)+' / '+a.cost+' authorization points · Standing '+c.dispatchDepartment!.standing+' / '+a.next.standing+' required'),node('small','campaign-note','Earn trust through responsible operations. Authorization does not deliver physical stock.'));}else root.append(node('p','campaign-note','All capabilities authorized.'));
  if(a.next)root.append(node('small','campaign-note',a.earned.length+' / '+CAPABILITIES.length+' capabilities authorized'));
  const road=node('details','campaign-cp-roadmap');road.append(node('summary','','Capability roadmap'));for(const cap of authorizationRoadmap()){const row=node('div','campaign-cp-stage');row.append(node('strong','',(a.earned.some(x=>x.id===cap.id)?'✓ ':'')+cap.label),node('small','campaign-note',cap.detail+' · '+authorizationCost(cap.id)+' authorization points'));road.append(row);}root.append(road);return root;
 }
 const root=node('section','campaign-cp-progress');root.setAttribute('aria-label',presentation==='hq'?'Department career progression':'Career roadmap');
 const header=node('div','campaign-cp-header');header.append(node('small','','DEPARTMENT CAREER'),node('h2','',p.chapter.label),node('span','campaign-note',p.successful+' successful operations'));root.append(header);
 const capacity=node('div','campaign-cp-capacity');
 for(const [label,value] of [['ROSTER',p.active+' / '+p.capacity],['FIELD TEAM',c.squadIds.length+' / '+p.chapter.deployment],['FUNDS',c.funds+' CR']]){
  const cell=node('div','');cell.append(node('strong','',value),node('small','',label));capacity.append(cell);
 }
 if(p.capacity>p.chapter.roster)capacity.append(node('small','campaign-note','Temporary roster capacity while personnel recover: +'+(p.capacity-p.chapter.roster)));
 const more=node('details','campaign-cp-more');more.dataset.campaignDetail=presentation+'-career-more';more.append(node('summary','','View career roadmap & unlocks'),capacity);
 const chapterProgress=node('section','cxr-career-chapter');
 if(p.next){
  const bar=node('progress','campaign-cp-meter');bar.max=p.next.successful-p.chapter.successful;bar.value=p.successful-p.chapter.successful;bar.setAttribute('aria-label','Progress toward '+p.next.label);
  chapterProgress.append(node('small','campaign-note','NEXT CHAPTER'),node('h3','',p.next.label),bar,node('p','campaign-note',p.successful+' / '+p.next.successful+' lifetime successes · '+p.remaining+' remaining'),
   node('p','campaign-note','Roster '+p.chapter.roster+' → '+p.next.roster+' · Deployment '+p.chapter.deployment+' → '+p.next.deployment));
 }else chapterProgress.append(node('p','campaign-note','Final department chapter reached. Continue building your team.'));
 root.append(chapterProgress);
 if(p.nextMilestone){
  const m=p.nextMilestone,remaining=m.successful-p.successful;
  const next=node('section','cxr-career-next');
  next.append(node('small','campaign-cp-eyebrow','NEXT UNLOCK · '+remaining+' '+(remaining===1?'SUCCESS':'SUCCESSES')),node('h3','',m.label));
  const preview=node('details','campaign-cp-next-preview');preview.dataset.campaignDetail=presentation+'-career-next-preview';preview.append(node('summary','','Preview upcoming equipment · '+m.tiles.length));
  preview.addEventListener('toggle',()=>{if(preview.open){if(preview.childElementCount===1){preview.append(tiles(m.tiles,true));if(m.grants.length)preview.append(node('p','campaign-note','Scheduled milestone stock · '+m.grants.map(g=>g.quantity+' × '+careerGrantLabel(g)).join(' · ')));}actions.paint?.();}});
  next.append(preview);root.append(next);
 }else root.append(node('p','campaign-note','All career milestones authorized.'));
 if(p.latest.length){
  const reward=node('div','campaign-cp-earned');reward.append(node('strong','','Last response · '+p.latest.map(m=>m.label).join(' / ')+' authorized'));
  if(p.delivered?.length)reward.append(node('small','',p.delivered.map(g=>g.quantity+' × '+careerGrantLabel(g)).join(' · ')+' added to HQ'));
  else reward.append(node('small','',p.delivered===null?'Historical delivery not recorded':'No physical stock delivered'));
  root.append(reward);
 }
 if(!p.successful)more.append(node('p','campaign-note','Start with your patrol team. Complete small assignments to unlock new equipment and recruitment. Basic service ammunition and first aid are supported.'));
 let route:ReturnType<typeof focusCampaignDetail>;
 const navigate=(run:()=>void)=>()=>{route?.close();run();};
 const links=node('div','campaign-cp-actions');
 links.append(action('SUPPLY',navigate(actions.supply)),action(p.recruitBlock?'TEAM':'RECRUIT · '+(p.recruitCost?p.recruitCost+' CR':'NO CHARGE'),navigate(actions.personnel)),action('CASES',navigate(actions.cases)));more.append(links);
 const road=node('details','campaign-cp-roadmap');road.dataset.campaignDetail=presentation+'-career-roadmap';road.append(node('summary','','CAREER ROADMAP'));
 let built=false;const buildRoad=()=>{if(built)return;built=true;for(const m of p.milestones){
  const row=node('div','campaign-cp-stage');row.dataset.earned=String(m.earned);row.dataset.stage=m.earned?'earned':m.id===p.nextMilestone?.id?'next':'locked';
  row.append(node('strong','',(m.earned?'✓ ':'')+m.successful+' OPS · '+m.label),node('small','campaign-milestone-status',m.earned?'Earned':m.id===p.nextMilestone?.id?'Next milestone':'Upcoming'));
  const chapter=DISPATCH_CAREER_CHAPTERS.find(x=>x.successful===m.successful);
  if(chapter)row.append(node('small','',chapter.roster+' roster / '+chapter.deployment+' field'));
  const detail=node('details','cxr-milestone-detail');detail.append(node('summary','',m.tiles.length+' equipment authorizations'+(m.grants.length?' · milestone stock':'') ));
  detail.addEventListener('toggle',()=>{if(!detail.open||detail.childElementCount>1)return;detail.append(tiles(m.tiles,true));if(m.grants.length)detail.append(node('p','campaign-note','Scheduled stock: '+m.grants.map(g=>g.quantity+' × '+careerGrantLabel(g)).join(' · ')));const report=c.history.find(r=>r.dispatchProgression?.milestones.includes(m.id));if(m.earned)detail.append(node('p','campaign-note',report?.dispatchGrants?report.dispatchGrants.length?'Recorded delivery: '+report.dispatchGrants.map(g=>g.quantity+' × '+careerGrantLabel(g)).join(' · '):'No physical stock delivered':'Original delivery receipt not retained'));actions.paint?.();});row.append(detail);
  road.append(row);
 } };road.addEventListener('toggle',()=>{if(road.open)buildRoad();});more.append(road);
 if(presentation==='career-page'){
  buildRoad();const timeline=node('section','campaign-career-timeline-full');timeline.append(node('h3','','Career roadmap'));
  for(const child of Array.from(road.children))if(child.tagName!=='SUMMARY')timeline.append(child);
  road.remove();
  for(const child of Array.from(more.children))if(child.tagName!=='SUMMARY')root.append(child);
  root.append(timeline);
 }else{
  root.append(more);route=focusCampaignDetail(more,'Department progression');
  more.addEventListener('toggle',()=>{if(more.open)actions.paint?.();});
 }
 return root;
}
export function createCareerReward(c:CampaignState,openSupply:()=>void){
 const receipt=c.history.at(-1)?.dispatchAuthorization;if(receipt?.earned){const caps=authorizationReceiptIds(receipt).map(id=>CAPABILITIES.find(x=>x.id===id)!);if(caps.length){const root=node('section','campaign-cp-reward');root.append(node('h3','','NEW AUTHORIZATIONS'));for(const cap of caps)root.append(node('strong','',cap.label),node('p','campaign-note',cap.detail));root.append(node('p','campaign-note','Available for purchase or issue; no automatic stock delivery.'),action('OPEN SUPPLY',openSupply));return root;}}
 if(receipt&&c.dispatchAuthorizations&&c.dispatchDepartment){
  const projection=projectAuthorizations(c.dispatchAuthorizations,c.dispatchDepartment.standing);
  if(projection.next){
   const root=node('section','campaign-cp-reward');
   root.append(node('h3','','AUTHORIZATION PROGRESS'),node('strong','',(receipt.change>0?'+':'')+receipt.change+' authorization points'),node('p','campaign-note',projection.next.label+' · '+Math.min(projection.credit,projection.cost)+' / '+projection.cost+' points'));
   const meter=node('progress','campaign-cp-meter');meter.max=projection.cost;meter.value=Math.min(projection.credit,projection.cost);meter.setAttribute('aria-label','Next authorization progress');root.append(meter);
   if(c.dispatchDepartment.standing<projection.next.standing)root.append(node('p','campaign-note','Standing '+c.dispatchDepartment.standing+' / '+projection.next.standing+' required'));
   return root;
  }
 }
 const p=projectCareerProgression(c);if(!p?.latest.length)return null;
 const root=node('section','campaign-cp-reward');root.append(node('h3','','NEW AUTHORIZATIONS'),node('p','campaign-note','Unlocked for purchase or issue; delivered stock is listed separately.'));
 for(const m of p.latest)root.append(node('strong','',m.label),tiles(m.tiles,true));
 if(p.delivered===null)root.append(node('p','campaign-note','Historical receipt: stock delivery not recorded.'));
 else if(p.delivered.length)root.append(node('strong','','ADDED TO HQ'),node('p','campaign-note',p.delivered.map(g=>g.quantity+' × '+careerGrantLabel(g)).join(' · ')));
 else root.append(node('p','campaign-note','No physical stock delivered for this milestone.'));
 root.append(action('OPEN SUPPLY',openSupply));return root;
}
