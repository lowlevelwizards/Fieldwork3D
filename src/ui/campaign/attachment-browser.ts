import {memberCarriedPayload} from '../../equipment-carried-burden.ts';
/** CP6 shared equipment browser. Candidate state uses actual campaign
 * transactions; no preview grants ownership or commits a purchase. */
import {equipCampaignWeaponAttachment,purchaseAndEquipWeaponAttachment,type CampaignState,type CampaignOperator} from '../../campaign-state.ts';
import {campaignCatalogDisposition} from '../../dispatch-campaign-selection.ts';
import {futureAuthorizationList} from './catalog-future.ts';
import {hasIssuedPrimary} from '../../equipment-loadouts.ts';
import {WEAPON_ATTACHMENT_SLOTS,WEAPON_ATTACHMENTS,weaponAttachmentAllowed,setWeaponAttachment,type WeaponAttachmentSlot,type WeaponConfiguration} from '../../equipment-weapon-assemblies.ts';
import {campaignAttachmentPrice} from '../../equipment-weapon-inventory.ts';
import {equipmentGameplaySummary} from '../../equipment-gameplay-role.ts';
import {confirmFieldworkAction} from '../fieldwork-controls.ts';
import {createAttachmentChoice} from './attachment-choice.ts';
import {uiNode as node} from '../dom-elements.ts';
export const ATTACHMENT_GROUP_LABELS:Record<WeaponAttachmentSlot,string>={opticMount:'Mount',optic:'Sight',muzzle:'Muzzle',foregrip:'Fore-end',stock:'Stock',light:'Light',laser:'Laser',sling:'Sling'};
export function projectAttachmentChoices(c:CampaignState,p:CampaignOperator,slot:WeaponAttachmentSlot){
 if(!hasIssuedPrimary(p.loadout))return [];
 const original=p.weaponConfiguration;
 const payload=memberCarriedPayload(p);
 const before=equipmentGameplaySummary(p.weapon,p.loadout,original,p.skills.handling,payload);
 return Object.values(WEAPON_ATTACHMENTS).filter(part=>part.slot===slot&&(part.id===original.slots[slot]||weaponAttachmentAllowed(original,slot,part.id)&&setWeaponAttachment(original,slot,part.id)!==original)).flatMap(part=>{
  const id=part.id,equipped=id===original.slots[slot],stock=c.inventory.attachments[id]??0,price=campaignAttachmentPrice(c,id);
  const authorization=campaignCatalogDisposition(c,'attachment',id,undefined,equipped);
  const allowed=authorization.state==='available';
  if(authorization.state==='excluded')return [];
  const config=setWeaponAttachment(original,slot,id);
  const own=equipped||!allowed?c:equipCampaignWeaponAttachment(c,p.id,slot,id);
  const purchase=equipped||!allowed||own!==c?c:purchaseAndEquipWeaponAttachment(c,p.id,slot,id);
  const next=own!==c?own:purchase;
  const candidate=next.operators.find(o=>o.id===p.id);
  const changed=next!==c;
  const after=equipmentGameplaySummary(p.weapon,p.loadout,config,p.skills.handling,payload);
  const status=equipped?'equipped':!allowed?'locked':own!==c?'fit':purchase!==c?'buy':c.activeContractId?'deployment':stock===0&&price>c.funds?'funds':'unavailable';
  const reason=equipped?'Equipped':!allowed?(authorization?.reason??'Outside current department catalog'):status==='fit'?(price===0?'Factory option':'Fit from HQ · '+stock+' spare'):status==='buy'?'Buy & fit · '+(c.funds-next.funds)+' CR':status==='deployment'?'Finish current deployment':status==='funds'?'Insufficient funds':'Physical fit or stock unavailable';
  return [{id,name:part.name,slot,availability:authorization.state,config:changed?candidate!.weaponConfiguration:config,status,reason,equipped,enabled:changed,acquire:status==='buy',cost:changed?c.funds-next.funds:price,
   mass:after.kg-before.kg,ready:after.readySeconds-before.readySeconds,mobility:after.mobility-before.mobility}];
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
 const slots=WEAPON_ATTACHMENT_SLOTS.filter(s=>!(s==='stock'&&p.weaponConfiguration.build)&&Object.values(WEAPON_ATTACHMENTS).some(a=>a.slot===s&&a.id!==p.weaponConfiguration.slots[s]&&weaponAttachmentAllowed(p.weaponConfiguration,s,a.id)&&setWeaponAttachment(p.weaponConfiguration,s,a.id)!==p.weaponConfiguration&&campaignCatalogDisposition(c,'attachment',a.id).state!=='excluded'));
 if(!slots.length){root.append(node('p','campaign-note','No interchangeable accessories for this weapon.'));return root;}
 if(!slots.includes(slot))slot=slots[0]!;
 const sign=(n:number,digits:number)=>Math.abs(n)<.0001?'0':(n>0?'+':'')+n.toFixed(digits);
 function draw(){
  const token=++generation;categories.replaceChildren();cards.replaceChildren();
  for(const s of slots){
   const b=node('button','',ATTACHMENT_GROUP_LABELS[s]);b.type='button';b.setAttribute('aria-pressed',String(slot===s));b.addEventListener('click',()=>{slot=s;draw();});categories.append(b);
  }
  const queue:{row:Row;image:HTMLElement}[]=[];
  const projected=projectAttachmentChoices(c,p,slot);
  root.querySelector('.fw-catalog-future')?.remove();
  const future=futureAuthorizationList(root.ownerDocument,projected.filter(row=>row.availability==='future'));if(future)root.append(future);
  for(const row of projected.filter(row=>row.availability!=='future')){
   const {tile,preview:image}=createAttachmentChoice({name:row.name,asset:actions.renderModel?undefined:'attachment:'+row.id,owner:p.id,status:row.status,reason:row.reason,
    stats:'Mass '+sign(row.mass,2)+' kg · Ready '+sign(row.ready,2)+' s · Mobility '+sign(row.mobility*100,1)+' pp',
    label:row.equipped?'EQUIPPED':row.enabled?(row.acquire?'BUY & FIT · '+row.cost+' CR':'FIT'):'UNAVAILABLE',
    aria:(row.acquire?'Buy and fit ':'Fit ')+row.name+' for '+p.callsign,enabled:row.enabled,selected:row.equipped,
    commit:async()=>{
     if(!valid()||token!==generation||!row.enabled)return;
     if(row.acquire&&!await confirmFieldworkAction({title:'Buy and fit '+row.name+'?',message:row.cost+' CR · Existing attachment returned to stock.',confirmLabel:'BUY & FIT'}))return;
     if(valid()&&token===generation)actions.commit(slot,row.id,row.acquire);
    }});
   if(actions.renderModel&&(row.enabled||row.equipped)){image.textContent='';queue.push({row,image});}
   cards.append(tile);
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
