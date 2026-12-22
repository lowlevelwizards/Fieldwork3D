import {equipCampaignGear,equipCampaignFieldInventory,type CampaignState,type CampaignOperator} from '../../campaign-state.ts';
import {campaignDutyPolicy,canDeployPersonnel} from '../../campaign-personnel-readiness.ts';
import {itemDefinition} from '../../equipment-catalog.ts';
import {equipmentProcurementProfile} from '../../equipment-procurement-profile.ts';
import {FIELD_ITEMS,fieldQuantity,initialFieldInventory,replaceFieldQuantity,type FieldItemId} from '../../equipment-field-inventory.ts';
import {commandRewardChanges} from '../../operations-command-rewards.ts';
import {uiNode as node,uiButton as button} from '../dom-elements.ts';
import {openRecordsDialog} from './records-dialog.ts';
import {fieldItemEligible} from '../utility-preparation.ts';
import type {QuickKitFocus} from './quick-kit.ts';

type Reward=ReturnType<typeof commandRewardChanges>[number];
const earlyPurpose:Partial<Record<string,string>>={
 'web-light':'Light dark interiors without occupying a hand. Replaces your current utility tool.',
 'field-trousers':'An additional uniform style. Cosmetic, not a protection upgrade.',
 'flash':'Adds a brief distraction effect. Issue individual flashbangs from Supply stock.',
 'carrier':'More front and rear torso protection, at the cost of extra weight.',
 'camo-west':'Adds a desert uniform pattern. Appearance only.',
 'camo-east':'Adds a Berezka uniform pattern. Appearance only.',
 'sling':'Adds another sling option to compatible in-game loadouts.',
 'optic':'Adds a sight option for compatible in-game equipment.',
 'smoke':'Adds temporary visual obscuration. Issue individual items from Supply stock.',
 'frag':'Adds an area-effect consumable. Issue individual items from Supply stock.',
 'door-wedge':'Adds a way to keep a compatible door from opening. Requires the wedge utility and a stocked wedge.',
 'day-pack':'Adds carry space for spare equipment, with extra weight and bulk.',
 'ir-nvg':'Improves low-light visibility when mounted and active. Requires compatible headgear.',
};
export function commandUnlockPurpose(reward:Reward){
 if(earlyPurpose[reward.id])return earlyPurpose[reward.id];
 const [kind,id]=reward.items[0]??[];
 if(kind==='wardrobe-style'||kind==='camouflage'||kind==='reference'||kind==='solid-color'||kind==='identity-marking')return 'Adds an appearance option in Studio.';
 const key=kind==='equipment'?id:kind==='night-vision'?'nvg:'+id:kind==='weapon-preset'?'weapon:'+id:kind==='secondary-model'?'sidearm:'+id:kind+':'+id;
 return equipmentProcurementProfile(key)?.purpose??'Adds an option to your campaign catalog.';
}
export function latestCommandUnlocks(c:CampaignState,includeEarlier=false){
 for(let i=c.history.length-1;i>=0;i--){
  const receipt=c.history[i]?.commandReceipt;
  const changes=receipt?commandRewardChanges(receipt.before.catalog,receipt.after.catalog):[];
  if(changes.length||!includeEarlier)return changes;
 }
 return [];
}
type KitTarget={kind:'equipment';id:string;slot:'utility'|'armor'|'backpack'|'head'|'medical'}|{kind:'field';id:FieldItemId}|{kind:'focus';focus:QuickKitFocus};
export function commandUnlockTarget(reward:Reward):KitTarget|undefined{
 for(const [kind,id] of reward.items)if(kind==='field'&&Object.hasOwn(FIELD_ITEMS,id)&&FIELD_ITEMS[id as FieldItemId].usable)return {kind,id:id as FieldItemId};
 for(const [kind,id] of reward.items){
  if(kind==='equipment'){
   const slot=itemDefinition(id)?.slot;
   if(slot==='primary')return {kind:'focus',focus:'primary'};
   if(id==='utility-nvg')continue;
   if(slot==='utility'||slot==='armor'||slot==='backpack'||slot==='head'||slot==='medical')return {kind,id,slot};
  }
  if(kind==='weapon-preset')return {kind:'focus',focus:'primary'};
  if(kind==='secondary-model')return {kind:'focus',focus:'secondary'};
  if(kind==='attachment')return {kind:'focus',focus:'attachments'};
  if(kind==='night-vision')return {kind:'focus',focus:'night-vision'};
 }
 return undefined;
}
export function commandUnlockOperator(c:CampaignState,p:CampaignOperator,target:KitTarget,mode?:'unified'):{focus:QuickKitFocus;label:string;enabled:boolean}{
 const eligible=canDeployPersonnel(p,campaignDutyPolicy(c))&&!c.activeContractId;
 if(target.kind==='focus')return {focus:target.focus,label:eligible?'Review compatible options':'Not available for the next deployment',enabled:eligible};
 if(target.kind==='equipment'){
  const current=p.loadout.slots[target.slot];
  const quote=eligible&&current!==target.id?equipCampaignGear(c,p.id,target.slot,target.id,mode):c;
  const from=itemDefinition(current)?.name??current;
  const currentText=current===target.id?'Already equipped':quote!==c?
   'Replaces '+from+' · '+(quote.funds<c.funds?'Buy & equip · '+(c.funds-quote.funds)+' CR':'Ready to equip'):
   'Current: '+from+' · '+(eligible?'Does not fit or is unavailable':'Not available for the next deployment');
  return {focus:target.slot==='utility'?'light' as const:target.slot==='head'?'headgear' as const:target.slot==='medical'?'medical-kit' as const:target.slot,label:currentText,enabled:eligible&&quote!==c};
 }
 const inventory=p.loadout.fieldInventory??initialFieldInventory(p.loadout);
 const count=fieldQuantity(inventory,target.id);
 const next=count<FIELD_ITEMS[target.id].maxPerOperator?replaceFieldQuantity(inventory,target.id,count+1):inventory;
 const available=eligible&&fieldItemEligible(target.id,p.loadout.slots.utility)&&next!==inventory&&equipCampaignFieldInventory(c,p.id,next,mode)!==c;
 return {focus:`field:${target.id}`,label:count+' carried · '+(available?'Can issue one':eligible?'Check stock, equipment or carry space':'Not available for the next deployment'),enabled:available};
}
export function openCommandUnlock(host:HTMLElement,c:CampaignState,reward:Reward,a:{
 carryMode?:'unified';quick:(id:string,focus:QuickKitFocus)=>void;supply:()=>void;studio:(id:string)=>void;
}){
 const target=commandUnlockTarget(reward);
 const people=c.squadIds.flatMap(id=>c.operators.filter(o=>o.id===id));
 return openRecordsDialog(host,reward.label,'Return',(body,close)=>{
  body.append(node('p','campaign-note',commandUnlockPurpose(reward)));
  body.append(node('p','campaign-note','Authorization opens a catalog option. It does not issue stock or change your loadout.'));
  if(!people.length)body.append(node('p','campaign-note','Assign an operator to review their loadout.'));
  for(const p of people){
   const row=node('section','cxr-record-objective');
   row.append(node('strong','',p.serviceName??p.callsign));
   if(target){
    const q=commandUnlockOperator(c,p,target,a.carryMode);
    row.append(node('p','campaign-note',q.label));
    if(q.enabled)row.append(button('Open Quick Equip',()=>{close();a.quick(p.id,q.focus);},'cxr-hq-text-action'));
   }else if(!c.activeContractId)row.append(button('Review in Studio',()=>{close();a.studio(p.id);},'cxr-hq-text-action'));
   body.append(row);
  }
  if(target?.kind==='field'||target?.kind==='equipment')body.append(button('Review Supply',()=>{close();a.supply();},'cxr-hq-text-action'));
 });
}
