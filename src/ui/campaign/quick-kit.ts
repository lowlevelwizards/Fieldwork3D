import './quick-equip.css';
import {backpackRemovalFitHint} from '../../equipment-unified-preparation.ts';
import {equipmentPurposeHint,equipmentProcurementProfile,weaponProcurementProfile} from '../../equipment-procurement-profile.ts';
import {campaignShieldPrices} from '../../dispatch-career-economy.ts';
import {equipmentReadiness} from '../../equipment-readiness.ts';
import {commandRewardChanges} from '../../operations-command-rewards.ts';
import {authorizationReceiptIds,CAPABILITIES} from '../../dispatch-career-authorizations.ts';
import {focusCampaignDetail} from './focused-detail.ts';
import {quoteCampaignSecondaryRecipe} from '../../equipment-campaign-quick-prep.ts';
import {captureStudioSecondary} from '../../studio/secondary-draft.ts';
import type {GlockRecipe} from '../../arsenal/glock-saved-builds.ts';
import {createAttachmentChoice,sidearmVariants} from './attachment-choice.ts';
import {createAttachmentBrowser} from './attachment-browser.ts';
import type {WeaponAttachmentSlot} from '../../equipment-weapon-assemblies.ts';
import {campaignCatalogDisposition} from '../../dispatch-campaign-selection.ts';
import {careerEquipmentAuthorization} from '../../dispatch-career-equipment.ts';
import {gearChangeHint} from '../../campaign-gear-economy.ts';
import {EQUIPMENT_ROLE_RECIPES,type EquipmentRoleRecipe} from '../../equipment-role-recipes.ts';
import {quoteCampaignRoleRecipe} from '../../campaign-state.ts';
import {shieldServiceCost,shieldStockSummary,quoteShieldExchange} from '../../equipment-shields.ts';
import {serviceCampaignShield,canAffordCampaignPurchase} from '../../campaign-state.ts';
import {carriedEquipmentSummary} from '../../equipment-carried-burden.ts';
import {createShieldEquipmentChoices} from '../shield-equipment-choices.ts';
import type {ShieldModel} from '../../equipment-shields.ts';
/** Quick preparation is a projection of the existing campaign inventory.
 * No alternate inventory, purchase path or appearance draft. */
import {unequipCampaignPrimary,equipCampaignGear,equipCampaignFieldInventory,equipCampaignShield,equipCampaignNightVision,equipCampaignWeaponAttachment,purchaseAndEquipWeaponAttachment,purchaseAndEquipCatalogWeapon,type CampaignState,type CampaignOperator} from '../../campaign-state.ts';
import {catalogWeaponIssueOptions,catalogWeaponOfferings,ownedCatalogWeaponName} from '../../campaign-weapon-procurement.ts';
import {matchingFamilyPreset} from '../../equipment-weapon-families.ts';
import {itemsForSlot,itemDefinition} from '../../equipment-catalog.ts';
import {operationalFieldItems,fieldItemEligible} from '../utility-preparation.ts';
import {FIELD_ITEMS,initialFieldInventory,fieldQuantity,replaceFieldQuantity,type FieldInventory} from '../../equipment-field-inventory.ts';
import {issuedNightVision,hasIssuedPrimary,type NightVisionModel,type LoadoutSlot} from '../../equipment-loadouts.ts';
import {equipmentRoleHint,equipmentGameplaySummary,equipmentComparisonPips} from '../../equipment-gameplay-role.ts';
import {quoteCampaignOperatorRefill} from '../../equipment-campaign-squad-refill.ts';
import {GLOCK_APPEARANCE_REFERENCES,type GlockAppearanceId} from '../../weapons/geometry/glock-family-silhouettes.ts';
import {SECONDARY_CAPACITY,secondaryRoundTotal,SECONDARY_MASS_KG} from '../../secondary-equipment.ts';
import {equipCampaignSecondary,setCampaignPrimaryRounds,setCampaignSecondaryRounds,setCampaignMedicalQuantities,refillCampaignSecondaryRounds,primaryAmmoTarget,secondaryAmmoTarget} from '../../equipment-campaign-quick-prep.ts';
import {mayChooseCampaignContent} from '../../dispatch-campaign-eligibility.ts';
import {kitMedicalSupplies,medicalSupplyCount,MEDICAL_SUPPLY_DEFINITIONS,type FieldMedicalSupplies,type MedicalSupplyId} from '../../equipment-medical-supplies.ts';
import {armorGameplayProfile} from '../../equipment-armor.ts';
import {fittedWeaponLight} from '../../equipment-weapon-light-operations.ts';
import {nvgMounted} from '../../equipment-night-vision.ts';
import {confirmFieldworkAction} from '../fieldwork-controls.ts';
import {fieldworkSelect,type FieldworkChoice} from '../fieldwork-select.ts';
import {uiNode as node} from '../dom-elements.ts';

export type QuickKitFocus='primary-ammo'|'secondary-ammo'|'medical-kit'|'medical'|'light';

export function focusCampaignQuickKit(scope:HTMLElement,target:QuickKitFocus){
 const row=scope.querySelector<HTMLElement>('[data-quick-kit-target="'+target+'"]');
 if(!row?.isConnected)return;
 const control=row.matches('button:not(:disabled)')?row:row.querySelector<HTMLElement>('button:not(:disabled)')??row;
 if(control===row&&!control.matches('button:not(:disabled)'))control.tabIndex=-1;
 row.scrollIntoView({block:'center'});control.focus({preventScroll:true});
}

type QuickKitActions={
 carryMode?:'unified';
 equipCatalogWeapon:(id:string,serial:string)=>void;
 purchaseEquipCatalogWeapon?:(id:string,presetId:string)=>void;
 equipGear:(id:string,slot:LoadoutSlot,item:string)=>void;
 equipFieldInventory:(id:string,inventory:FieldInventory)=>void;
 applyRoleRecipe?:(id:string,role:EquipmentRoleRecipe)=>void;
 serviceShield?:(id:string)=>void;
 equipShield?:(id:string,model:ShieldModel|null)=>void;
 equipNightVision?:(id:string,model:NightVisionModel|null)=>void;
 equipAttachment?:(id:string,slot:WeaponAttachmentSlot,partId:string,acquire:boolean)=>void;
 paintAssets?:(scope?:HTMLElement)=>void;
 focusTarget?:QuickKitFocus;
 equipSecondary?:(id:string,model:GlockAppearanceId|null)=>void;
 equipSecondaryRecipe?:(id:string,recipe:GlockRecipe)=>void;
 setPrimaryRounds?:(id:string,total:number)=>void;
 setSecondaryRounds?:(id:string,total:number)=>void;
 setMedicalQuantities?:(id:string,desired:FieldMedicalSupplies)=>void;
 resupply:(id:string)=>void;
 resupplyMedical:(id:string)=>void;
 resupplyField:(id:string)=>void;
};
export function campaignQuickWeaponLabel(c:CampaignState,p:CampaignOperator):string{
 if(!hasIssuedPrimary(p.loadout))return GLOCK_APPEARANCE_REFERENCES.find(m=>m.id===p.loadout.secondary?.weapon)?.name??'No firearm issued';
 const serial=c.inventory.serializedWeapons?.find(w=>w.id===p.weaponSerialId);
 return serial?ownedCatalogWeaponName(serial):
  (p.weaponConfiguration.build?matchingFamilyPreset(p.weaponConfiguration.build)?.name:undefined)??p.weapon.toUpperCase();
}
/** Lightweight slot pictograms, independent of the 3D preview lifecycle. */
function kitSlotIcon(label:string):SVGSVGElement{
 const paths:Record<string,string>={
  PRIMARY:'M2 9h5l2-2h10v2h3v2h-8l-2 5H9l1-5H2Z',
  SECONDARY:'M5 6h15v5h-8l-1 7H6l1-7H5Z','SERVICE PISTOL':'M5 6h15v5h-8l-1 7H6l1-7H5Z',
  ARMOR:'M7 3h3l2 3 2-3h3l3 6-3 2v10H7V11L4 9Z',
  'HEAD PROTECTION':'M3 13a9 9 0 0 1 18 0v3H3ZM9 16v4h6v-4',
  BACKPACK:'M9 6V4a3 3 0 0 1 6 0v2M6 20V10a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v10ZM9 19v-6h6v6',
  UTILITY:'M8 5h8v15H8ZM10 5V2M10 10h4M10 14h4',
  'MEDICAL KIT':'M3 7h18v13H3ZM9 7V4h6v3M12 10v7M8.5 13.5h7',
  'WEAPON LIGHT':'M3 9h12l5-3v12l-5-3H3ZM7 9v6',
  'PORTABLE LIGHT':'M9 3h6v6l2 3v8H7v-8l2-3ZM7 13h10',
  'NIGHT VISION':'M2 8h8v8H2ZM14 8h8v8h-8ZM10 12h4M5 8V5h14v3',
  'NVG MOUNT':'M6 5h12v5H6ZM12 10v8M8 18h8',
  SHIELD:'M4 3h16v14l-8 5-8-5Z'
 };
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
 svg.classList.add('campaign-kit-icon');
 const shape=document.createElementNS(svg.namespaceURI,'path');
 shape.setAttribute('d',paths[label]??'M4 4h16v16H4Z');
 shape.setAttribute('fill','none');shape.setAttribute('stroke','currentColor');
 shape.setAttribute('stroke-width','1.6');shape.setAttribute('stroke-linejoin','round');
 shape.setAttribute('stroke-linecap','round');svg.append(shape);return svg;
}
export function createCampaignQuickKit(c:CampaignState,p:CampaignOperator,actions:QuickKitActions){
 const root=node('section','campaign-quick-kit qe-loadout');
 root.setAttribute('aria-label',p.callsign+' quick mission kit');
 const burden=carriedEquipmentSummary(p.loadout,p.weaponConfiguration,{magazine:p.magazine,reserve:p.reserve,insertedMagazineId:p.loadedMagazineId,spareMagazines:p.magazines,medicalSupplies:p.medicalSupplies});
 const latest=c.history.at(-1)?.commandReceipt;
 const recent=new Set(latest?commandRewardChanges(latest.before.catalog,latest.after.catalog).flatMap(reward=>reward.items.map(([kind,id])=>kind+':'+id)):[]);
 const dispatchRecent=authorizationReceiptIds(c.history.at(-1)?.dispatchAuthorization);
 for(const cap of CAPABILITIES)if(dispatchRecent.includes(cap.id))for(const key of cap.keys)recent.add(key);
 const unlocked=(kind:string,id:string)=>recent.has(kind+':'+id);
 const recentFor=(label:string,slot?:LoadoutSlot)=>Array.from(recent).some(key=>{
  if(label==='PRIMARY')return key.startsWith('weapon-preset:')||key.startsWith('attachment:')&&key!=='attachment:light-compact';
  if(label==='SECONDARY'||label==='SERVICE PISTOL')return key.startsWith('secondary-model:');
  if(label==='NIGHT VISION')return key.startsWith('night-vision:');
  if(label==='WEAPON LIGHT')return key==='attachment:light-compact';
  return key.startsWith('equipment:')&&itemDefinition(key.slice(10))?.slot===slot;
 });
 const summary=node('div','qe-burden');
 summary.append(node('strong','',burden.kg.toFixed(1)+' kg'),node('span','',Math.round(burden.mobility*100)+'% mobility'));
 const ready=equipmentReadiness([p],undefined,c.supplies.flash,actions.carryMode).rows[0];
 const warning=actions.focusTarget==='light'&&!ready?.light&&!ready?.nvg?'No fitted illumination':ready?.deploymentError?'Review carry in Studio':ready?.ammo&&[ready.ammo.primary,ready.ammo.secondary].some(a=>a.issued&&a.loaded+a.spare===0)?'Ammunition required':!ready?.medical?'No medical supplies':null;
 const readiness=node('div','qe-readiness',warning??'Kit checks clear');
 readiness.dataset.attention=String(!!warning);
 readiness.append(summary);
 root.append(readiness);
 const group=(title:string,kind:string)=>{
  const section=node('section','qe-group qe-'+kind);
  section.append(node('h3','qe-heading',title));
  const rows=node('div','qe-rows');
  section.append(rows);root.append(section);return rows;
 };
 const visualChoice=(args:Parameters<typeof fieldworkSelect>[0])=>{
  const assetFor=(entry:FieldworkChoice):string|undefined=>{
   const id=entry.value;
   if(args.label.startsWith('Change weapon for ')){
    if(id===p.weaponSerialId&&hasIssuedPrimary(p.loadout))return 'issued-primary';
    if(id.startsWith('purchase:'))return 'weapon:'+id.slice(9);
    const serial=c.inventory.serializedWeapons?.find(w=>w.id===id);
    const preset=serial?matchingFamilyPreset(serial.catalogBody):undefined;
    return preset?'weapon:'+preset.id:undefined;
   }
   if(args.label.startsWith('Change secondary for '))return id==='none'?undefined:'sidearm:'+id;
   if(itemDefinition(id)&&!id.endsWith('-none'))return 'gear:'+id;
   if(id==='light-compact')return 'attachment:'+id;
   return undefined;
  };
  const decorate=(choices:readonly FieldworkChoice[])=>choices.filter(choice=>{
   if(choice.value===args.value||choice.value==='none'||choice.value.endsWith('-none'))return true;
   const item=itemDefinition(choice.value);
   const auth=args.label.startsWith('Change secondary for ')?campaignCatalogDisposition(c,'secondary-model',choice.value):
    item?campaignCatalogDisposition(c,'equipment',item.id,item.slot):args.label.startsWith('Change night vision for ')?campaignCatalogDisposition(c,'night-vision',choice.value):null;
   return !auth||auth.state!=='excluded';
  }).map(choice=>{
   const id=choice.value,item=itemDefinition(id);
   const recentKind=args.label.startsWith('Change secondary for ')?'secondary-model':args.label.startsWith('Change night vision for ')?'night-vision':id==='light-compact'?'attachment':item?'equipment':'weapon-preset';
   const rewardId=id.startsWith('purchase:')?id.slice(9):id;
   const asset=assetFor(choice),parts=(choice.hint??'').split(' · '),newly=unlocked(recentKind,rewardId);
   const summary=choice.value===args.value?'Equipped':choice.disabled?parts.at(-1)||'Unavailable':
    id==='none'||id.endsWith('-none')?'Unequip':parts[0]==='Buy & equip'||parts[0]==='Buy and fit'?parts.slice(0,2).join(' · '):parts[0]||'Available';
   const profile=asset==='issued-primary'?weaponProcurementProfile(p.weaponConfiguration):
    item?equipmentProcurementProfile(item.id):asset?equipmentProcurementProfile(asset):recentKind==='night-vision'?equipmentProcurementProfile('nvg:'+id):null;
   const metrics=profile?.metrics.filter(m=>['mass','capacity','integrity','coverage'].includes(m.id)||m.pips!==undefined).slice(0,4);
   return {...choice,asset,assetOwner:p.id,summary:(newly?'NEW · ':'')+summary,previewFacts:metrics,hint:(newly?'NEW · ':'')+(choice.hint??'')};
  }).sort((a,b)=>Number(b.value===args.value)-Number(a.value===args.value)||Number(!!a.disabled)-Number(!!b.disabled));
  return fieldworkSelect({...args,reviewSelection:true,choices:decorate(args.choices),choicesOnOpen:args.choicesOnOpen?()=>decorate(args.choicesOnOpen!()):undefined,paintChoices:menu=>actions.paintAssets?.(menu)});
 };
 const locked=!!c.activeContractId||p.status==='lost'||p.status==='retired';
 const grid=group('Weapons','weapons');
 const equipment=group('Equipment','equipment');
 const supplies=node('div','qe-supply-content');
 const supplyRows=group('Carried supplies','supplies');
 const lightGrid=group('Lighting & specialist','specialist');
 const field=(label:string,trigger:HTMLButtonElement,destination=grid)=>{
  const row=node('div','qe-slot');
  row.dataset.slot=label.toLowerCase();
  if(label==='UTILITY')row.dataset.quickKitTarget='light';
  if(label==='MEDICAL KIT')row.dataset.quickKitTarget='medical-kit';
  trigger.disabled=locked||trigger.disabled;
  trigger.classList.add('qe-slot-button');
  trigger.dataset.presentation='kit-tiles';
  const name=node('span','qe-slot-name',trigger.textContent??'');
  const copy=node('span','qe-slot-copy');
  const caption=node('small','qe-slot-caption',label==='NVG MOUNT'?'NVG mount':label.toLowerCase().replace(/^./,x=>x.toUpperCase()));
  copy.append(caption,name);
  if(label==='PRIMARY'&&hasIssuedPrimary(p.loadout))copy.append(node('small','qe-slot-detail',(p.magazine+p.reserve)+' rounds'));
  if((label==='SECONDARY'||label==='SERVICE PISTOL')&&p.loadout.secondary?.weapon)copy.append(node('small','qe-slot-detail',secondaryRoundTotal(p.loadout.secondary)+' rounds'));
  const icon=kitSlotIcon(label);
  const slot=({ARMOR:'armor','HEAD PROTECTION':'head',BACKPACK:'backpack',UTILITY:'utility','MEDICAL KIT':'medical'} as Partial<Record<string,LoadoutSlot>>)[label];
  if(recentFor(label,slot))caption.append(node('span','qe-new','NEW'));
  const asset=label==='PRIMARY'?(hasIssuedPrimary(p.loadout)?'issued-primary':null):(label==='SERVICE PISTOL'||label==='SECONDARY')&&p.loadout.secondary?.weapon?'sidearm:'+p.loadout.secondary.weapon:slot?'gear:'+p.loadout.slots[slot]:label==='WEAPON LIGHT'&&fittedWeaponLight(p)?'attachment:light-compact':null;
  const present=!!asset&&!asset.endsWith('-none');
  row.dataset.empty=String(!present&&['No long gun','Not issued','None','No Backpack','No backpack'].includes(name.textContent??''));
  const preview=node('span','qe-slot-preview');
  preview.setAttribute('aria-hidden','true');preview.append(icon);
  if(present&&asset&&c.equipmentEconomy){
   preview.dataset.campaignAsset=asset;preview.dataset.campaignPortrait=p.id;
   const pistol=asset.startsWith('sidearm:')?captureStudioSecondary(p):null;
   if(pistol)preview.dataset.campaignSecondaryRecipe=JSON.stringify(pistol);
  }
  trigger.replaceChildren(preview,copy,node('span','qe-chevron','›'),icon.cloneNode(true));
  row.append(trigger);destination.append(row);
 };
 const primaryIssued=hasIssuedPrimary(p.loadout);
 const weaponName=primaryIssued?campaignQuickWeaponLabel(c,p):'No long gun';
 const game=equipmentGameplaySummary(p.weapon,p.loadout,p.weaponConfiguration,p.skills.handling,{magazine:p.magazine,reserve:p.reserve,insertedMagazineId:p.loadedMagazineId,spareMagazines:p.magazines,medicalSupplies:p.medicalSupplies});
 const equipped={value:primaryIssued?p.weaponSerialId??'current':'primary-none',label:weaponName,hint:primaryIssued?'Equipped · '+equipmentRoleHint(p.weapon):'No primary issued'};
 field('PRIMARY',visualChoice({
  label:'Change weapon for '+p.callsign,value:equipped.value,
  choices:[equipped],controlledLabel:true,
  choicesOnOpen:()=>[equipped,...(primaryIssued?[{value:'primary-none',label:'None / Unequip',hint:'Return weapon and ammunition to HQ',disabled:unequipCampaignPrimary(c,p.id)===c}]:[]),...catalogWeaponIssueOptions(c,p.id)
   .filter(w=>w.serialId!==equipped.value)
   .map(w=>({value:w.serialId,label:w.name,
    hint:equipmentRoleHint(w.platform)+' · #'+(w.serialId.split(':').at(-1)??w.serialId)+' · '+w.condition+'% condition'+
     (w.enabled?' · Refill ammunition after issue':' · Unavailable for issue'),disabled:!w.enabled})),...(actions.purchaseEquipCatalogWeapon?catalogWeaponOfferings(c).filter(q=>q.canPurchase&&q.stock===0&&purchaseAndEquipCatalogWeapon(c,p.id,q.presetId)!==c).map(q=>({value:'purchase:'+q.presetId,label:q.name+' · '+q.priceLabel,hint:'Buy & equip · '+equipmentRoleHint(q.weapon)+' · ammunition issued separately'})):[])],
  onChange:async serialId=>{
   if(!serialId.startsWith('purchase:')){actions.equipCatalogWeapon(p.id,serialId);return;}
   const presetId=serialId.slice('purchase:'.length);const quote=catalogWeaponOfferings(c).find(q=>q.presetId===presetId);
   if(!quote||!actions.purchaseEquipCatalogWeapon)return;
   if(await confirmFieldworkAction({title:'Buy and equip '+quote.name+'?',message:quote.priceLabel+' · Replaces the currently issued weapon; refill ammunition separately.',confirmLabel:'BUY & EQUIP'}))actions.purchaseEquipCatalogWeapon(p.id,presetId);
  }
 }));
 const secondary=p.loadout.secondary;
 const sidearmId=secondary?.weapon??'none';
 const sidearmLabel=GLOCK_APPEARANCE_REFERENCES.find(m=>m.id===sidearmId)?.name??'Not issued';
 field(primaryIssued?'SECONDARY':'SERVICE PISTOL',visualChoice({
  label:'Change secondary for '+p.callsign,value:sidearmId,
  choices:[{value:sidearmId,label:sidearmLabel}],controlledLabel:true,
  choicesOnOpen:()=>[
   {value:'none',label:'None',hint:'Return issued sidearm rounds to HQ',
    disabled:sidearmId!=='none'&&equipCampaignSecondary(c,p.id,null,actions.carryMode)===c},
   ...GLOCK_APPEARANCE_REFERENCES.map(model=>{
    const next=equipCampaignSecondary(c,p.id,model.id,actions.carryMode);
    const disabled=model.id!==sidearmId&&next===c;
    return {value:model.id,label:model.name,disabled,
     hint:model.id===sidearmId?'Equipped':disabled?(!mayChooseCampaignContent(c,'secondary-model',model.id)?careerEquipmentAuthorization(c,'secondary-model',model.id)?.reason??'Not in current campaign catalog':'Requires compatible carry space'):
      gearChangeHint(c,next)+SECONDARY_MASS_KG[model.id].toFixed(2)+' kg · '+SECONDARY_CAPACITY[model.id]+' round capacity · '+Math.min(SECONDARY_CAPACITY[model.id],c.supplies.ammo+(secondary?secondaryRoundTotal(secondary):0))+' rounds issued'};
   })],
  onChange:value=>actions.equipSecondary?.(p.id,value==='none'?null:value as GlockAppearanceId)
 }));
 if(!actions.equipSecondary)grid.lastElementChild?.querySelector('button')?.setAttribute('disabled','');
 for(const [slot,label] of [['armor','ARMOR'],['head','HEAD PROTECTION'],['backpack','BACKPACK'],['utility','UTILITY'],['medical','MEDICAL KIT']] as const){
  const current=p.loadout.slots[slot];
  const currentChoice={value:current,label:itemDefinition(current)?.name??current,disabled:false,hint:'Equipped'};
  const options=()=>itemsForSlot(slot).filter(item=>slot!=='utility'||item.id===current||item.id!=='utility-nvg').map(item=>{
   const candidate=item.id===current?c:equipCampaignGear(c,p.id,slot,item.id,actions.carryMode);
   const disabled=item.id!==current&&candidate===c;
   const kit=candidate.operators.find(o=>o.id===p.id)?.loadout??p.loadout;
   const profile=armorGameplayProfile(kit);
   const comparison=disabled?'':slot==='armor'||slot==='head'?
    (slot==='armor'?profile.torso.label:profile.head.label)+' · '+Math.round(carriedEquipmentSummary(kit,p.weaponConfiguration,{magazine:p.magazine,reserve:p.reserve,insertedMagazineId:p.loadedMagazineId,spareMagazines:p.magazines,medicalSupplies:p.medicalSupplies}).mobility*100)+'% mobility · ':
    slot==='medical'?medicalSupplyCount(kitMedicalSupplies(kit))+' supply capacity · ':'';
   return {value:item.id,label:item.name,disabled,
    hint:item.id==='backpack-none'?'Moves gear to available rig, belt or pocket space.':(item.id===current?'Equipped · ':gearChangeHint(c,candidate,item.id))+comparison+item.massKg.toFixed(1)+' kg · '+(slot==='medical'?'Select supplies below · '+equipmentPurposeHint(item.id):item.id==='utility-web-light'?'Chest webbing · hands free':item.id==='utility-light'?'Handheld · free hand or fitted helmet mount':item.id==='utility-ir'?'NVG only · replaces utility tool':equipmentPurposeHint(item.id)||item.description)};
  }).sort((a,b)=>Number(a.disabled)-Number(b.disabled));
  field(label,visualChoice({label:'Change '+(slot==='utility'?'tool':label.toLowerCase())+' for '+p.callsign,
   value:current,choices:[currentChoice],controlledLabel:true,
   choicesOnOpen:()=>{const rows=options();if(!rows.some(o=>o.value===current))rows.unshift(currentChoice);
    return rows.map(o=>{
     if(!o.disabled)return o;
     const authorization=careerEquipmentAuthorization(c,'equipment',o.value,slot);
     const reason=authorization&&!authorization.allowed?authorization.reason:o.value==='backpack-none'?backpackRemovalFitHint(p):undefined;
     return {...o,hint:o.hint+' · '+(reason??'Not eligible or does not fit')};
    });},
   onChange:value=>actions.equipGear(p.id,slot,value)}),slot==='utility'?lightGrid:equipment);
 }
 // Illumination belongs beside the common mission equipment, not in Arsenal.
 if(primaryIssued&&actions.equipAttachment){
  const fitted=fittedWeaponLight(p);
  const current=p.weaponConfiguration.slots.light;
  const owned=equipCampaignWeaponAttachment(c,p.id,'light','light-compact');
  const purchased=owned!==c?owned:purchaseAndEquipWeaponAttachment(c,p.id,'light','light-compact');
  const acquire=owned===c;
  const price=Math.max(0,c.funds-purchased.funds);
  field('WEAPON LIGHT',visualChoice({
   label:'Change weapon flashlight for '+p.callsign,value:current,
   choices:[{value:current,label:fitted?'Fitted':current==='light-compact'?'Mount incompatible':'None'}],controlledLabel:true,
   choicesOnOpen:()=>[
    {value:'light-none',label:'None',hint:'Return attachment to HQ',disabled:current!=='light-none'&&equipCampaignWeaponAttachment(c,p.id,'light','light-none')===c},
    {value:'light-compact',label:'Compact flashlight',hint:fitted?'Equipped':purchased===c?'Unavailable · mount, catalog, funds or stock limit':acquire?'Buy and fit · '+price+' CR':'Fit from HQ stock',
     disabled:current!=='light-compact'&&purchased===c}
   ],
   onChange:async value=>{
    const buying=value==='light-compact'&&acquire;
    if(buying&&!await confirmFieldworkAction({title:'Buy compact flashlight?',message:price+' CR · Fit to current weapon.',confirmLabel:'BUY & FIT'}))return;
    actions.equipAttachment?.(p.id,'light',value,buying);
   }
  }),lightGrid);
 }
 if(actions.equipNightVision){
  const current=issuedNightVision(p.loadout)??'none';
  const mounted=nvgMounted({equipment:p.loadout,wardrobe:p.wardrobe});
  const labels={none:'None',monocular:'Monocular NVG','dual-tube':'Dual-tube NVG'};
  field('NIGHT VISION',visualChoice({
   label:'Change night vision for '+p.callsign,value:current,
   choices:[{value:current,label:labels[current]+(current!=='none'&&!mounted?' · no mount':'')}],controlledLabel:true,
   choicesOnOpen:()=> (['none','monocular','dual-tube'] as const).map(model=>{
    const changed=equipCampaignNightVision(c,p.id,model==='none'?null:model,actions.carryMode);
    return {value:model,label:labels[model],disabled:model!==current&&changed===c,
     hint:model===current&&mounted?'Equipped':model==='none'?'Remove device':changed===c?'Unavailable · compatible helmet or catalog required':gearChangeHint(c,changed)+equipmentPurposeHint('nvg:'+model)+' · Fits compatible bracket automatically'};
   }),
   onChange:value=>actions.equipNightVision?.(p.id,value==='none'?null:value as NightVisionModel)
  }),lightGrid);
  if(current!=='none'&&!mounted){
   const fix= node('button','campaign-quick-kit-refill','Fit NVG bracket');
   fix.type='button';fix.disabled=locked||equipCampaignNightVision(c,p.id,current,actions.carryMode)===c;
   fix.addEventListener('click',()=>actions.equipNightVision?.(p.id,current));
   field('NVG MOUNT',fix,lightGrid);
  }
 }

 const pistol=captureStudioSecondary(p);
 if(pistol&&actions.equipSecondaryRecipe){
  const detail=node('details','campaign-kit-section');detail.dataset.campaignDetail='kit-pistol:'+p.id;detail.append(node('summary','','Customize sidearm'));
  const groups=node('div','campaign-cp-attachments');
  const tabs=node('div','campaign-cp-attachment-tabs');
  const cards=node('div','campaign-cp-attachment-grid');
  const choices=[['finish','Finish'],['optic','Sight'],['light','Light']] as const;
  let selectedSlot:'finish'|'optic'|'light'='finish';
  const draw=()=>{
   tabs.replaceChildren();cards.replaceChildren();
   for(const [slot,label] of choices){
    const tab=node('button','',label);tab.type='button';tab.setAttribute('aria-pressed',String(selectedSlot===slot));tab.addEventListener('click',()=>{selectedSlot=slot;draw();});tabs.append(tab);
    if(slot!==selectedSlot)continue;
    for(const {id:value,name,recipe} of sidearmVariants(pistol,slot)){
     const q=quoteCampaignSecondaryRecipe(c,p.id,recipe,actions.carryMode),chosen=pistol.customization[slot]===value;
     const {tile,preview}=createAttachmentChoice({name,asset:'sidearm:'+recipe.model,owner:p.id,status:chosen?'equipped':q.ok?(q.cost?'buy':'fit'):'locked',
      reason:chosen?'Equipped':q.ok?(q.cost?q.cost+' CR':'Available'):q.reason,label:chosen?'Equipped':q.ok?(q.cost?'Buy & fit · '+q.cost+' CR':'Fit'):'Unavailable',
      enabled:!locked&&!chosen&&q.ok,selected:chosen,aria:'Fit '+name+' for '+p.callsign,commit:()=>{if(tile.isConnected)actions.equipSecondaryRecipe?.(p.id,recipe);}});
     preview.dataset.campaignSecondaryRecipe=JSON.stringify(recipe);cards.append(tile);
    }
   }
   if(groups.isConnected)actions.paintAssets?.();
  };
  groups.append(tabs,cards);detail.append(groups);grid.append(detail);
  focusCampaignDetail(detail,'Customize sidearm','page',()=>draw());
  detail.addEventListener('toggle',()=>{if(detail.open)actions.paintAssets?.();});
 }
 if(primaryIssued&&actions.equipAttachment){
  const accessories=node('details','campaign-kit-section');accessories.dataset.campaignDetail='kit-attachments:'+p.id;
  accessories.append(node('summary','','Customize primary'));
  grid.insertBefore(accessories,grid.children[1]??null);
  focusCampaignDetail(accessories,'Customize primary','page',body=>body.append(createAttachmentBrowser(c,p,{commit:(slot,id,buy)=>actions.equipAttachment?.(p.id,slot,id,buy),paint:actions.paintAssets})));
  accessories.addEventListener('toggle',()=>{if(accessories.open)actions.paintAssets?.();});
 }
 if(actions.equipShield){
  const protection=node('details','campaign-kit-section qe-shield');protection.dataset.empty=String(!p.loadout.shield);
  protection.dataset.campaignDetail='kit-protection:'+p.id;
  const shieldSummary=node('summary','qe-shield-summary');
  const shieldCopy=node('span','qe-slot-copy');shieldCopy.append(node('small','qe-slot-caption','Shield'),node('span','qe-slot-name',p.loadout.shield?.model??'None'));
  shieldSummary.append(kitSlotIcon('SHIELD'),shieldCopy);protection.append(shieldSummary);
  protection.append(createShieldEquipmentChoices(p.loadout.shield,{
  locked,canChoose:model=>equipCampaignShield(c,p.id,model,actions.carryMode)!==c,
  choose:model=>actions.equipShield?.(p.id,model),
  choiceDetail:model=>{if(!model)return 'Return to HQ';if(p.loadout.shield?.model===model)return 'Issued · '+p.loadout.shield.condition+' condition';const stock=shieldStockSummary(c.inventory.shields??[],model);const q=quoteShieldExchange(p.loadout.shield,model,c.inventory.shields??[],campaignShieldPrices(c));return stock.ready?stock.ready+' in HQ · next condition '+stock.nextCondition:stock.disabled?stock.disabled+' disabled in HQ · service required':q?'Purchase · '+q.cost+' CR':'Stock unavailable';},
  ...(actions.serviceShield&&shieldServiceCost(p.loadout.shield)>0?{service:{label:'Service shield · '+shieldServiceCost(p.loadout.shield)+' CR',enabled:canAffordCampaignPurchase(c,shieldServiceCost(p.loadout.shield))&&serviceCampaignShield(c,p.id)!==c,commit:()=>actions.serviceShield?.(p.id)}}:{})
 }));
  lightGrid.append(protection);focusCampaignDetail(protection,'Handheld protection','page');
 }
 const inventory=p.loadout.fieldInventory??initialFieldInventory(p.loadout);
 const otherFlash=c.operators.filter(o=>o.id!==p.id&&c.squadIds.includes(o.id)).reduce((n,o)=>n+fieldQuantity(o.loadout.fieldInventory??initialFieldInventory(o.loadout),'flashbang'),0);
 const flashAvailable=Math.max(0,c.supplies.flash-otherFlash);
 const grenadeKinds=['flashbang','frag','smoke'] as const;
 const grenadeList=node('section','qe-supply-section');
 grenadeList.append(node('h3','qe-heading','Grenades'));
 const fieldList=node('section','qe-supply-section');
 fieldList.append(node('h3','qe-heading','Other carried items'));
 for(const kind of [...grenadeKinds,...operationalFieldItems().filter(k=>!grenadeKinds.some(g=>g===k))]){
  const isGrenade=grenadeKinds.some(g=>g===kind),current=fieldQuantity(inventory,kind);
  const authorization=careerEquipmentAuthorization(c,'field',kind);
  const eligible=fieldItemEligible(kind,p.loadout.slots.utility);
  if(!isGrenade&&(!eligible||authorization?.allowed===false&&current===0))continue;
  const stock=kind==='flashbang'?flashAvailable:kind==='wedge'?c.supplies.wedges:c.supplies[kind as 'smoke'|'frag'|'door-charge'|'chem-light']??0;
  const status=authorization?.allowed===false?authorization.reason:!eligible?'Requires compatible equipment':kind==='flashbang'?(c.squadIds.includes(p.id)?stock+' available to operator':'Squad reservation'):stock+' in HQ';
  const row=node('div','qe-supply-row');
  row.dataset.qeFieldItem=kind;
  const copy=node('div','qe-supply-copy');
  copy.append(node('strong','',FIELD_ITEMS[kind].name+(unlocked('field',kind)?' · NEW':'')),node('small','',status));
  const preview=node('span','qe-supply-preview');preview.dataset.campaignAsset='field:'+kind;preview.dataset.campaignPortrait=p.id;preview.append(kitSlotIcon('UTILITY'));
  const controls=node('div','qe-stepper');
  const count=node('span','',String(current));count.setAttribute('aria-label',current+' '+FIELD_ITEMS[kind].name+' carried');
  for(const delta of [-1,1]){
   const amount=current+delta;
   const button=node('button','campaign-quick-kit-refill',delta<0?'−':'+');
   button.type='button';button.setAttribute('aria-label',(delta<0?'Return one ':'Issue one ')+FIELD_ITEMS[kind].name+' for '+p.callsign);
   const next=replaceFieldQuantity(inventory,kind,amount);
   button.disabled=locked||amount<0||amount>FIELD_ITEMS[kind].maxPerOperator||!eligible||equipCampaignFieldInventory(c,p.id,next,actions.carryMode)===c;
   button.title=locked?'Equipment locked':amount<0?'None carried':authorization?.allowed===false?authorization.reason:button.disabled?'Stock or carry limit':button.getAttribute('aria-label')??'';
   button.addEventListener('click',()=>actions.equipFieldInventory(p.id,next));controls.append(button);if(delta<0)controls.append(count);
  }
  row.append(preview,copy,controls);(isGrenade?grenadeList:fieldList).append(row);
 }
 const refill=quoteCampaignOperatorRefill(c,p.id,actions.carryMode);
 const refills=node('section','qe-supply-refills');refills.append(node('h3','qe-heading','Other restock actions'));
 const refillRows=new Map<string,HTMLElement>();
 const issue=(label:string,detail:string,enabled:boolean,action:()=>void)=>{
  const row=node('div','campaign-quick-kit-field');
  const button=node('button','campaign-quick-kit-refill',detail);
  button.type='button';button.disabled=locked||!enabled;
  button.setAttribute('aria-label',label.startsWith('AMMUNITION')?'Resupply ammunition for '+p.callsign:
   label.startsWith('MEDICAL')?'Reissue medical supplies for '+p.callsign:label+' for '+p.callsign);
  button.addEventListener('click',action);
  row.append(node('small','',label),button);
  refills.append(row);refillRows.set(label.split(' · ')[0]??label,row);
 };
 const capacity=medicalSupplyCount(kitMedicalSupplies(p.loadout));
 if(primaryIssued)issue('AMMUNITION · HQ '+c.supplies.ammo,
  (p.magazine+p.reserve)+' carried · '+((refill?.roundsWanted??0)===0?'Ready':
   'Refill '+(refill?.roundsIssued??0)+' / '+refill!.roundsWanted),
  !!refill?.roundsIssued,()=>actions.resupply(p.id));
 issue('MEDICAL · HQ '+c.supplies.medical,
  medicalSupplyCount(p.medicalSupplies)+' / '+capacity+' carried'+
   (refill?.medicalWanted?' · Reissue '+(refill.medicalIssued?'1 pack':'unavailable'):''),
  !!refill?.medicalIssued,()=>actions.resupplyMedical(p.id));
 if(refill){const entries=Object.entries(refill.utilities??{}).filter(([,q])=>q.wanted>0);const parts=[...(refill.wedgesWanted?[refill.wedgesIssued+' / '+refill.wedgesWanted+' wedges']:[]),...entries.map(([id,q])=>q.issued+' / '+q.wanted+' '+id)];if(parts.length)issue('UTILITY REFILL','Restore '+parts.join(' · '),refill.wedgesIssued>0||entries.some(([,q])=>q.issued>0),()=>actions.resupplyField(p.id));}
 // Common actions stay visible; exact quantities are an optional inline panel.
 const quantityGrid=node('section','qe-supply-section');quantityGrid.append(node('h3','qe-heading','Ammunition'));
 const numberStepper=(input:HTMLInputElement,step:number,disabled:boolean,update:()=>void)=>{
  const row=node('div','qe-stepper qe-number-stepper');
  const make=(delta:number)=>{
   const b=node('button','campaign-quick-kit-refill',delta<0?'−':'+');b.type='button';
   b.setAttribute('aria-label',(delta<0?'Decrease ':'Increase ')+input.getAttribute('aria-label'));
   b.disabled=disabled;b.addEventListener('click',()=>{
    input.value=String(Math.max(Number(input.min),Math.min(Number(input.max),(Number.isFinite(input.valueAsNumber)?input.valueAsNumber:0)+delta*step)));
    input.dispatchEvent(new Event('input'));update();
   });return b;
  };
  row.append(make(-1),input,make(1));return row;
 };
 const amount=(label:string,current:number,max:number,quote:(n:number)=>boolean,apply:(n:number)=>void)=>{
  const row=node('div','qe-quantity-row');
  const title=node('label','qe-supply-copy',label);
  const input=node('input','campaign-quick-kit-amount');
  input.type='number';input.inputMode='numeric';input.min='0';input.max=String(max);
  input.step='1';input.value=String(current);input.disabled=locked;
  input.setAttribute('aria-label',label+' for '+p.callsign);
  const applyButton=node('button','campaign-quick-kit-refill','Apply');
  applyButton.type='button';applyButton.disabled=true;
  applyButton.setAttribute('aria-label','Apply '+label.toLowerCase()+' for '+p.callsign);
  const status=node('small','','');
  const update=()=>{
   const count=input.valueAsNumber;
   const valid=Number.isSafeInteger(count)&&count>=0&&count<=max;
   const changed=valid&&count!==current;
   const ok=changed&&quote(count);
   applyButton.disabled=locked||!ok;
   status.textContent=!valid?'Enter a valid quantity':!changed?'Current issue':!ok?'Stock or carry limit':
    count>current?'Issue '+(count-current)+' from HQ':'Return '+(current-count)+' to HQ';
  };
  input.addEventListener('input',update);applyButton.addEventListener('click',()=>{
   if(!applyButton.disabled&&quote(input.valueAsNumber))apply(input.valueAsNumber);
  });
  const stepper=numberStepper(input,1,locked,update);
  title.append(node('small','',current+' issued · HQ '+c.supplies.ammo));
  row.append(title,stepper,applyButton,status);quantityGrid.append(row);
 };
 if(primaryIssued&&actions.setPrimaryRounds)amount('Primary rounds',p.magazine+p.reserve,
  Math.max(p.magazine+p.reserve,primaryAmmoTarget(p)),
  n=>setCampaignPrimaryRounds(c,p.id,n,actions.carryMode)!==c,n=>actions.setPrimaryRounds?.(p.id,n));
 if(secondary?.weapon&&actions.setSecondaryRounds){
  const carried=secondaryRoundTotal(secondary);
  amount('Secondary rounds',carried,Math.max(carried,secondaryAmmoTarget(p)),
   n=>setCampaignSecondaryRounds(c,p.id,n,actions.carryMode)!==c,n=>actions.setSecondaryRounds?.(p.id,n));
  const quoted=refillCampaignSecondaryRounds(c,p.id,actions.carryMode);
  const target=carried+c.supplies.ammo-quoted.supplies.ammo;
  issue('SECONDARY AMMUNITION',carried+' carried · '+(target>carried?'Refill '+(target-carried):carried>=secondaryAmmoTarget(p)?'Ready':c.supplies.ammo===0?'No HQ stock':'Carry limit'),
   target>carried,()=>actions.setSecondaryRounds?.(p.id,target));
 }
 if(capacity&&actions.setMedicalQuantities){
  const limits=kitMedicalSupplies(p.loadout);
  const draft:FieldMedicalSupplies={...p.medicalSupplies};
  const medPanel=node('section','qe-supply-section qe-medical-panel');medPanel.append(node('h3','qe-heading','Medical · '+medicalSupplyCount(p.medicalSupplies)+' / '+capacity));
  const kinds=(Object.keys(limits) as MedicalSupplyId[]).filter(k=>limits[k]>0);
  const apply=node('button','campaign-quick-kit-refill','Apply medical quantities');
  apply.type='button';apply.disabled=true;
  apply.setAttribute('aria-label','Apply medical quantities for '+p.callsign);
  const status=node('small','','Increasing supplies uses one HQ pack.');
  const update=()=>{
   const changed=kinds.some(k=>draft[k]!==p.medicalSupplies[k]);
   const cost=kinds.some(k=>draft[k]>p.medicalSupplies[k]);
   const ok=setCampaignMedicalQuantities(c,p.id,draft)!==c;
   apply.disabled=locked||!ok;
   status.textContent=!changed?'Current issue':!ok?'Stock or kit limit':
    cost?'Issue from one HQ pack · unused supplies not credited':'Remove supplies · no HQ pack refund';
  };
  for(const kind of kinds){
   const label=node('label','',MEDICAL_SUPPLY_DEFINITIONS[kind].name);
   const input=node('input','campaign-quick-kit-amount');
   input.type='number';input.inputMode='numeric';input.min='0';input.max=String(limits[kind]);
   input.step='1';input.value=String(draft[kind]);input.disabled=locked;
   input.setAttribute('aria-label',MEDICAL_SUPPLY_DEFINITIONS[kind].name+' quantity for '+p.callsign);
   input.addEventListener('input',()=>{draft[kind]=input.valueAsNumber;update();});
   const line=node('div','qe-supply-row');label.className='qe-supply-copy';label.append(node('small','',p.medicalSupplies[kind]+' carried · '+limits[kind]+' capacity'));line.append(label,numberStepper(input,1,locked,update));medPanel.append(line);
  }
  apply.addEventListener('click',()=>{if(!apply.disabled)actions.setMedicalQuantities?.(p.id,{...draft});});
  medPanel.append(apply,status);supplies.append(medPanel);
 }
 // Put refill and exact quantity controls in the same section; one place per supply.
 const attachRefill=(key:string,destination:HTMLElement)=>{
  const former=refillRows.get(key);if(!former)return;
  const button=former.querySelector('button');if(button&&!button.disabled){destination.append(button);}
  former.remove();
 };
 attachRefill('AMMUNITION',quantityGrid);attachRefill('SECONDARY AMMUNITION',quantityGrid);
 const medicalPanel=supplies.querySelector<HTMLElement>('.qe-medical-panel');
 if(medicalPanel)attachRefill('MEDICAL',medicalPanel);
 attachRefill('UTILITY REFILL',fieldList);
 if(quantityGrid.childElementCount>1)supplies.prepend(quantityGrid);
 supplies.insertBefore(grenadeList,supplies.children[quantityGrid.childElementCount>1?1:0]??null);
 if(fieldList.childElementCount>1)supplies.insertBefore(fieldList,grenadeList.nextSibling);
 const impact=node('section','qe-supply-section');impact.append(node('h3','qe-heading','Loadout impact'),node('p','campaign-note',burden.kg.toFixed(1)+' kg · '+Math.round(burden.mobility*100)+'% mobility'));
 supplies.append(impact);if(refills.childElementCount>1)supplies.append(refills);
 const supplyDetails=node('details','qe-supply-route campaign-kit-section');
 supplyDetails.dataset.campaignDetail='kit-quantities:'+p.id;
 supplyDetails.append(node('summary','','Edit carried supplies'),supplies);
 const supplyRoute=focusCampaignDetail(supplyDetails,'Carried supplies','page');
 const done=node('button','campaign-primary qe-supply-done','Done · Return to loadout');done.type='button';done.addEventListener('click',()=>supplyRoute?.close());supplies.append(done);
 let source:HTMLElement|undefined;
 const openSupplies=(button:HTMLElement)=>{source=button;supplyDetails.open=true;};

 supplyRoute?.dialog.addEventListener('close',()=>{(source?.isConnected?source:supplyRows.querySelector<HTMLElement>('.qe-supply-tile'))?.focus({preventScroll:true});});
 supplyDetails.addEventListener('toggle',()=>{if(supplyDetails.open){
  actions.paintAssets?.(supplyRoute?.body);
  const target=source?.dataset.quickKitTarget;
  const focus=target==='primary-ammo'?Array.from(quantityGrid.querySelectorAll<HTMLInputElement>('input')).find(input=>input.getAttribute('aria-label')==='Primary rounds for '+p.callsign):
   target==='secondary-ammo'?Array.from(quantityGrid.querySelectorAll<HTMLInputElement>('input')).find(input=>input.getAttribute('aria-label')==='Secondary rounds for '+p.callsign):
   target==='medical'?supplies.querySelector<HTMLElement>('.qe-medical-panel input'):source?grenadeList:null;
  if(focus){focus.scrollIntoView({block:'nearest'});if(focus.matches('input:not(:disabled)'))focus.focus({preventScroll:true});}
 }});
 const overview=(label:string,value:string,detail:string,target?:QuickKitFocus)=>{
  const b=node('button','qe-supply-tile');b.type='button';
  if(target)b.dataset.quickKitTarget=target;
  b.setAttribute('aria-label','Edit '+label.toLowerCase()+' for '+p.callsign);
  const heading=node('small','',label);
  b.append(heading,node('strong','',value),node('small','',detail));
  b.addEventListener('click',()=>openSupplies(b));supplyRows.append(b);
 };
 if(primaryIssued)overview('Primary ammo',String(p.magazine+p.reserve)+' rds','HQ '+c.supplies.ammo,'primary-ammo');
 if(secondary?.weapon)overview('Secondary ammo',String(secondaryRoundTotal(secondary))+' rds','HQ '+c.supplies.ammo,'secondary-ammo');
 overview('Medical',medicalSupplyCount(p.medicalSupplies)+' / '+capacity,'Supplies','medical');
 const grenades=node('button','qe-supply-tile qe-grenade-tile');grenades.type='button';grenades.setAttribute('aria-label','Edit grenades for '+p.callsign);
 const grenadeCaption=node('small','','Grenades');
 if(grenadeKinds.some(kind=>unlocked('field',kind)))grenadeCaption.append(node('span','qe-new','NEW'));
 const counts=node('span','qe-grenade-counts');
 for(const [kind,label] of [['flashbang','Flash'],['frag','Frag'],['smoke','Smoke']] as const){
  const entry=node('span','qe-grenade-count');entry.append(node('strong','',String(fieldQuantity(inventory,kind))),node('small','',label));counts.append(entry);
 }
 grenades.append(grenadeCaption,counts,node('span','qe-chevron','›'));grenades.addEventListener('click',()=>openSupplies(grenades));supplyRows.append(grenades);
 supplyRows.style.setProperty('--qe-supply-cols',String(Number(primaryIssued)+Number(!!secondary?.weapon)+1));
 supplyRows.append(supplyDetails);
 const warningTarget:QuickKitFocus|undefined=warning==='No fitted illumination'?'light':warning==='Ammunition required'?(ready?.ammo?.primary.issued&&ready.ammo.primary.loaded+ready.ammo.primary.spare===0?'primary-ammo':'secondary-ammo'):warning==='No medical supplies'?(capacity?'medical':'medical-kit'):undefined;
 if(warningTarget&&!locked){
  const review=node('button','qe-readiness-action','Review ›');review.type='button';
  review.addEventListener('click',()=>{const target=root.querySelector<HTMLElement>('[data-quick-kit-target="'+warningTarget+'"]');const control=target?.matches('button')?target:target?.querySelector('button');control?.click();});
  readiness.append(review);
 }
 if(actions.applyRoleRecipe){
  const recipes=node('details','qe-support-route');recipes.dataset.campaignDetail='kit-presets:'+p.id;recipes.append(node('summary','','Presets'));
  for(const role of Object.keys(EQUIPMENT_ROLE_RECIPES) as EquipmentRoleRecipe[]){
   const spec=EQUIPMENT_ROLE_RECIPES[role],q=quoteCampaignRoleRecipe(c,p.id,role,actions.carryMode);
   const row=node('div','campaign-quick-kit-field');const b=node('button','campaign-quick-kit-refill',spec.name);b.type='button';b.disabled=locked||!q.ok;b.title=q.ok?spec.description:q.reason;
   b.addEventListener('click',()=>actions.applyRoleRecipe?.(p.id,role));
   row.append(b,node('small','',q.ok?q.credits+' CR · '+q.burden.kg.toFixed(1)+' KG · '+Math.round(q.burden.mobility*100)+'% mobility'+Object.entries(q.stockDelta).map(([key,n])=>' · '+(Number(n)>0?'issue ':'return ')+Math.abs(Number(n))+' '+key).join(''):q.reason));recipes.append(row);
  }
  root.append(recipes);focusCampaignDetail(recipes,'Equipment presets','page');
 }
 if(c.equipmentEconomy){
  const compare=node('details','campaign-kit-section');compare.dataset.campaignDetail='kit-performance:'+p.id;
  compare.append(node('summary','','HANDLING & PROTECTION'));
  const stats=node('div','campaign-kit-performance');
   const pips=equipmentComparisonPips(game),meter=(n:number)=>'●'.repeat(n)+'○'.repeat(5-n);
  for(const [label,value] of [['HANDLING',game.readySeconds.toFixed(2)+'s ready · '+meter(pips.handling)],['MOBILITY',Math.round(game.mobility*100)+'% · '+meter(pips.mobility)],['PROTECTION',p.armorCondition.torso+'/'+game.armor.torso.integrity],['HELMET',p.armorCondition.head+'/'+game.armor.head.integrity]]){
   const entry=node('div','campaign-kit-performance-stat');entry.append(node('small','',label),node('strong','',value));stats.append(entry);
  }
  compare.append(stats,node('small','campaign-note',game.strength+' · '+game.tradeoff+' · '+game.armor.torso.coverage+' torso coverage · condition is remaining integrity, not guaranteed protection'));root.append(compare);focusCampaignDetail(compare,'Handling & protection','sheet');
 }
 if(locked)root.append(node('p','campaign-note','Equipment locked during active deployment.'));
 return root;
}
