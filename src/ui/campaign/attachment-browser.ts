/** CP6 shared equipment browser. Candidate state uses actual campaign
 * transactions; no preview grants ownership or commits a purchase. */
import {equipCampaignWeaponAttachment,purchaseAndEquipWeaponAttachment,type CampaignState,type CampaignOperator} from '../../campaign-state.ts';
import {careerEquipmentAuthorization} from '../../dispatch-career-equipment.ts';
import {dispatchPilotUnclassifiedEditingEnabled,mayChooseCampaignContent} from '../../dispatch-campaign-eligibility.ts';
import {hasIssuedPrimary} from '../../equipment-loadouts.ts';
import {WEAPON_ATTACHMENT_SLOTS,WEAPON_ATTACHMENTS,weaponAttachmentAllowed,setWeaponAttachment,type WeaponAttachmentSlot,type WeaponConfiguration} from '../../equipment-weapon-assemblies.ts';
import {attachmentPrice} from '../../equipment-weapon-inventory.ts';
import {equipmentGameplaySummary} from '../../equipment-gameplay-role.ts';
import {confirmFieldworkAction} from '../fieldwork-controls.ts';
import {createCatalogCard} from './visual-catalog.ts';
import {uiNode as node} from '../dom-elements.ts';
export const ATTACHMENT_GROUP_LABELS:Record<WeaponAttachmentSlot,string>={opticMount:'Mount',optic:'Sight',muzzle:'Muzzle',foregrip:'Fore-end',stock:'Stock',light:'Light',sling:'Sling'};
export function projectAttachmentChoices(c:CampaignState,p:CampaignOperator,slot:WeaponAttachmentSlot){
 if(!hasIssuedPrimary(p.loadout))return [];
 const original=p.weaponConfiguration;
 const before=equipmentGameplaySummary(p.weapon,p.loadout,original,p.skills.handling);
 return Object.values(WEAPON_ATTACHMENTS).filter(part=>part.slot===slot&&(part.id===original.slots[slot]||weaponAttachmentAllowed(original,slot,part.id)&&setWeaponAttachment(original,slot,part.id)!==original)).map(part=>{
  const id=part.id,equipped=id===original.slots[slot],stock=c.inventory.attachments[id]??0,price=attachmentPrice(id);
  const authorization=careerEquipmentAuthorization(c,'attachment',id);
  const allowed=authorization?.allowed??(dispatchPilotUnclassifiedEditingEnabled(c)||(slot==='light'&&(id==='light-none'||id==='light-compact'&&mayChooseCampaignContent(c,'equipment','utility-light','utility'))));
  const config=setWeaponAttachment(original,slot,id);
  const own=equipped||!allowed?c:equipCampaignWeaponAttachment(c,p.id,slot,id);
  const purchase=equipped||!allowed||own!==c?c:purchaseAndEquipWeaponAttachment(c,p.id,slot,id);
  const next=own!==c?own:purchase;
  const candidate=next.operators.find(o=>o.id===p.id);
  const changed=next!==c;
  const after=equipmentGameplaySummary(p.weapon,p.loadout,config,p.skills.handling);
  const status=equipped?'equipped':!allowed?'locked':own!==c?'fit':purchase!==c?'buy':c.activeContractId?'deployment':stock===0&&price>c.funds?'funds':'unavailable';
  const reason=equipped?'Equipped':!allowed?(authorization?.reason??'Outside current department catalog'):status==='fit'?(price===0?'Factory option':'Fit from HQ · '+stock+' spare'):status==='buy'?'Buy & fit · '+(c.funds-next.funds)+' CR':status==='deployment'?'Finish current deployment':status==='funds'?'Insufficient funds':'Physical fit or stock unavailable';
  return {id,name:part.name,slot,config:changed?candidate!.weaponConfiguration:config,status,reason,equipped,enabled:changed,acquire:status==='buy',cost:changed?c.funds-next.funds:price,
   mass:after.kg-before.kg,ready:after.readySeconds-before.readySeconds,mobility:after.mobility-before.mobility};
 }).sort((a,b)=>Number(b.equipped)-Number(a.equipped)||Number(b.enabled)-Number(a.enabled)||a.name.localeCompare(b.name));
}
type Row=ReturnType<typeof projectAttachmentChoices>[number];
export function createAttachmentBrowser(c:CampaignState,p:CampaignOperator,actions:{
 commit:(slot:WeaponAttachmentSlot,id:string,acquire:boolean)=>void;
 paint?:()=>void;
 renderModel?:(config:WeaponConfiguration,current:()=>boolean)=>Promise<string|null>;
 current?:()=>boolean;
 initialSlot?:WeaponAttachmentSlot;
}){
 const root=node('section','campaign-cp-attachments');root.setAttribute('aria-label','Equipped weapon attachments');
 const categories=node('div','campaign-cp-attachment-tabs'),cards=node('div','campaign-cp-attachment-grid');
 const heading=node('div','campaign-cp-attachment-heading');
 heading.append(node('strong','','EQUIPPED WEAPON · ATTACHMENTS'),node('small','','Choose a socket to compare compatible parts.'));
 root.append(heading,categories,cards);
 let slot=actions.initialSlot??'optic',generation=0;
 const valid=()=>root.isConnected&&!root.closest('[hidden]')&&(actions.current?.()??true);
 const slots=WEAPON_ATTACHMENT_SLOTS.filter(s=>!(s==='stock'&&p.weaponConfiguration.build)&&Object.values(WEAPON_ATTACHMENTS).some(a=>a.slot===s&&a.id!==p.weaponConfiguration.slots[s]&&weaponAttachmentAllowed(p.weaponConfiguration,s,a.id)&&setWeaponAttachment(p.weaponConfiguration,s,a.id)!==p.weaponConfiguration));
 if(!slots.length){root.append(node('p','campaign-note','No interchangeable accessories for this weapon.'));return root;}
 if(!slots.includes(slot))slot=slots[0]!;
 const sign=(n:number,digits:number)=>Math.abs(n)<.0001?'0':(n>0?'+':'')+n.toFixed(digits);
 function draw(){
  const token=++generation;categories.replaceChildren();cards.replaceChildren();
  for(const s of slots){
   const b=node('button','',ATTACHMENT_GROUP_LABELS[s]);b.type='button';b.setAttribute('aria-pressed',String(slot===s));b.addEventListener('click',()=>{slot=s;draw();});categories.append(b);
  }
  const queue:{row:Row;image:HTMLElement}[]=[];
  for(const row of projectAttachmentChoices(c,p,slot)){
   const {tile,preview:image,name:label}=createCatalogCard({name:row.name});tile.classList.add('campaign-cp-attachment-card');tile.dataset.status=row.status;
   image.classList.add('campaign-cp-attachment-preview');
   if(actions.renderModel)queue.push({row,image});
   else{image.dataset.campaignAsset='attachment:'+row.id;image.dataset.campaignPortrait=p.id;}
   const state=node('small','',row.reason);
   const stats=node('small','campaign-note','Mass '+sign(row.mass,2)+' kg · Ready '+sign(row.ready,2)+' s · Mobility '+sign(row.mobility*100,1)+' pp');
   const action=node('button','',row.equipped?'EQUIPPED':row.enabled?(row.acquire?'BUY & FIT · '+row.cost+' CR':'FIT'):'UNAVAILABLE');action.type='button';action.disabled=!row.enabled;
   action.setAttribute('aria-label',(row.acquire?'Buy and fit ': 'Fit ')+row.name+' for '+p.callsign);
   action.addEventListener('click',async()=>{
    if(!valid()||token!==generation||!row.enabled)return;
    if(row.acquire&&!await confirmFieldworkAction({title:'Buy and fit '+row.name+'?',message:row.cost+' CR · Existing attachment returned to stock.',confirmLabel:'BUY & FIT'}))return;
    if(valid()&&token===generation)actions.commit(slot,row.id,row.acquire);
   });
   tile.append(state,stats,action);cards.append(tile);
  }
  if(actions.renderModel){void (async()=>{for(const {row,image} of queue){
   const current=()=>valid()&&generation===token&&image.isConnected;
   if(!current())return;
   try{const data=await actions.renderModel!(row.config,current);if(data&&current()){const img=document.createElement('img');img.alt='';img.src=data;image.append(img);}}catch{/* keep textual fallback */}
  }})();}else actions.paint?.();
 }
 // Attach first: caller inserts root synchronously before preview work.
 queueMicrotask(()=>{if(valid())draw();});return root;
}
