/** Quick preparation is a projection of the existing campaign inventory.
 * No alternate inventory, purchase path or appearance draft. */
import {equipCampaignGear,equipCampaignFieldInventory,type CampaignState,type CampaignOperator} from '../../campaign-state.ts';
import {catalogWeaponIssueOptions,ownedCatalogWeaponName} from '../../campaign-weapon-procurement.ts';
import {matchingFamilyPreset} from '../../equipment-weapon-families.ts';
import {itemsForSlot,itemDefinition} from '../../equipment-catalog.ts';
import {FIELD_ITEMS,initialFieldInventory,fieldQuantity,replaceFieldQuantity,type FieldInventory} from '../../equipment-field-inventory.ts';
import {loadMovementScale,totalEquipmentMass,type LoadoutSlot} from '../../equipment-loadouts.ts';
import {equipmentRoleHint,equipmentKitHint} from '../../equipment-gameplay-role.ts';
import {quoteCampaignOperatorRefill} from '../../equipment-campaign-squad-refill.ts';
import {kitMedicalSupplies,medicalSupplyCount} from '../../equipment-medical-supplies.ts';
import {armorGameplayProfile} from '../../equipment-armor.ts';
import {fieldworkSelect} from '../fieldwork-select.ts';
import {uiNode as node} from '../dom-elements.ts';

type QuickKitActions={
 carryMode?:'unified';
 equipCatalogWeapon:(id:string,serial:string)=>void;
 equipGear:(id:string,slot:LoadoutSlot,item:string)=>void;
 equipFieldInventory:(id:string,inventory:FieldInventory)=>void;
 resupply:(id:string)=>void;
 resupplyMedical:(id:string)=>void;
 resupplyField:(id:string)=>void;
};
export function campaignQuickWeaponLabel(c:CampaignState,p:CampaignOperator):string{
 const serial=c.inventory.serializedWeapons?.find(w=>w.id===p.weaponSerialId);
 return serial?ownedCatalogWeaponName(serial):
  (p.weaponConfiguration.build?matchingFamilyPreset(p.weaponConfiguration.build)?.name:undefined)??p.weapon.toUpperCase();
}
export function createCampaignQuickKit(c:CampaignState,p:CampaignOperator,actions:QuickKitActions){
 const root=node('section','campaign-quick-kit');
 root.setAttribute('aria-label',p.callsign+' quick mission kit');
 const heading=node('div','campaign-quick-kit-heading');
 heading.append(node('h3','','MISSION KIT'),node('small','','TAP A SLOT TO CHANGE'));
 root.append(heading);
 const locked=!!c.activeContractId||p.status==='lost'||p.status==='retired';
 const grid=node('div','campaign-quick-kit-grid');
 const field=(label:string,trigger:HTMLButtonElement)=>{
  const row=node('div','campaign-quick-kit-field');
  trigger.disabled=locked||trigger.disabled;
  row.append(node('small','',label),trigger);grid.append(row);
 };
 const weaponName=campaignQuickWeaponLabel(c,p);
 const equipped={value:p.weaponSerialId??'current',label:weaponName,hint:'Equipped · '+equipmentRoleHint(p.weapon)};
 field('PRIMARY',fieldworkSelect({
  label:'Change weapon for '+p.callsign,value:equipped.value,
  choices:[equipped],controlledLabel:true,
  choicesOnOpen:()=>[equipped,...catalogWeaponIssueOptions(c,p.id)
   .filter(w=>w.serialId!==equipped.value)
   .map(w=>({value:w.serialId,label:w.name,
    hint:equipmentRoleHint(w.platform)+' · '+w.condition+'% condition'+
     (w.enabled?' · Refill ammunition after issue':' · Unavailable for issue'),disabled:!w.enabled}))],
  onChange:serialId=>actions.equipCatalogWeapon(p.id,serialId)
 }));
 for(const [slot,label] of [['armor','ARMOR'],['head','HEAD PROTECTION'],['utility','UTILITY'],['medical','MEDICAL KIT']] as const){
  const current=p.loadout.slots[slot];
  const currentChoice={value:current,label:itemDefinition(current)?.name??current,disabled:false,hint:'Equipped'};
  const options=()=>itemsForSlot(slot).map(item=>{
   const candidate=item.id===current?c:equipCampaignGear(c,p.id,slot,item.id,actions.carryMode);
   const disabled=item.id!==current&&candidate===c;
   const kit=candidate.operators.find(o=>o.id===p.id)?.loadout??p.loadout;
   const profile=armorGameplayProfile(kit);
   const comparison=disabled?'':slot==='armor'||slot==='head'?
    (slot==='armor'?profile.torso.label:profile.head.label)+' · '+Math.round(loadMovementScale(kit,p.weaponConfiguration)*100)+'% mobility · ':
    slot==='medical'?medicalSupplyCount(kitMedicalSupplies(kit))+' supply capacity · ':'';
   return {value:item.id,label:item.name,disabled,
    hint:(item.id===current?'Equipped · ':'')+comparison+item.massKg.toFixed(1)+' kg · '+item.description};
  }).sort((a,b)=>Number(a.disabled)-Number(b.disabled));
  field(label,fieldworkSelect({label:'Change '+(slot==='utility'?'tool':label.toLowerCase())+' for '+p.callsign,
   value:current,choices:[currentChoice],controlledLabel:true,
   choicesOnOpen:()=>{const rows=options();if(!rows.some(o=>o.value===current))rows.unshift(currentChoice);
    return rows.map(o=>o.disabled?{...o,hint:o.hint+' · Not eligible or does not fit'}:o);},
   onChange:value=>actions.equipGear(p.id,slot,value)}));
 }
 // Campaign secondary ownership is not a standalone Studio issue path.
 // Display saved equipment without minting a new weapon or ammunition.
 const secondary=p.loadout.secondary;
 const sidearm=node('div','campaign-quick-kit-field');
 sidearm.append(node('small','','SECONDARY'),node('span','campaign-quick-kit-readonly',
  secondary?.weapon?secondary.weapon.replace(/^glock-/,'Glock ').replace(/-/g,' '):'Not issued'),
  node('small','','Campaign sidearm issue unavailable'));
 grid.append(sidearm);
 const inventory=p.loadout.fieldInventory??initialFieldInventory(p.loadout);
 for(const kind of ['flashbang','wedge'] as const){
  if(kind==='wedge'&&p.loadout.slots.utility!=='utility-wedge')continue;
  const current=fieldQuantity(inventory,kind);
  const max=Math.max(current,FIELD_ITEMS[kind].maxPerOperator);
  const options=()=>Array.from({length:max+1},(_,count)=>({
   value:String(count),label:String(count),hint:count===current?'Carried':undefined,
   disabled:count!==current&&equipCampaignFieldInventory(c,p.id,
    replaceFieldQuantity(inventory,kind,count),actions.carryMode)===c
  }));
  field(kind==='flashbang'?'FLASHBANGS · HQ '+c.supplies.flash:'WEDGES · HQ '+c.supplies.wedges,fieldworkSelect({
   label:'Change '+FIELD_ITEMS[kind].name+' quantity for '+p.callsign,value:String(current),
   choices:[{value:String(current),label:String(current),hint:'Carried'}],controlledLabel:true,
   choicesOnOpen:()=>options().map(o=>o.disabled?{...o,hint:'Stock or carry limit'}:o),
   onChange:value=>actions.equipFieldInventory(p.id,replaceFieldQuantity(inventory,kind,Number(value)))
  }));
 }
 const refill=quoteCampaignOperatorRefill(c,p.id);
 const issue=(label:string,detail:string,enabled:boolean,action:()=>void)=>{
  const row=node('div','campaign-quick-kit-field');
  const button=node('button','campaign-quick-kit-refill',detail);
  button.type='button';button.disabled=locked||!enabled;
  button.setAttribute('aria-label',label.startsWith('AMMUNITION')?'Resupply ammunition for '+p.callsign:
   label.startsWith('MEDICAL')?'Reissue medical supplies for '+p.callsign:label+' for '+p.callsign);
  button.addEventListener('click',action);
  row.append(node('small','',label),button);grid.append(row);
 };
 const capacity=medicalSupplyCount(kitMedicalSupplies(p.loadout));
 issue('AMMUNITION · HQ '+c.supplies.ammo,
  (p.magazine+p.reserve)+' carried · '+((refill?.roundsWanted??0)===0?'Ready':
   'Refill '+(refill?.roundsIssued??0)+' / '+refill!.roundsWanted),
  !!refill?.roundsIssued,()=>actions.resupply(p.id));
 issue('MEDICAL · HQ '+c.supplies.medical,
  medicalSupplyCount(p.medicalSupplies)+' / '+capacity+' carried'+
   (refill?.medicalWanted?' · Reissue '+(refill.medicalIssued?'1 pack':'unavailable'):''),
  !!refill?.medicalIssued,()=>actions.resupplyMedical(p.id));
 if(refill?.wedgesWanted)issue('UTILITY REFILL','Restore '+refill.wedgesIssued+' / '+refill.wedgesWanted+' wedges',
  refill.wedgesIssued>0,()=>actions.resupplyField(p.id));
 root.append(grid,node('small','campaign-note',totalEquipmentMass(p.loadout,p.weaponConfiguration).toFixed(1)+' kg · '+equipmentKitHint(p.weapon,p.loadout,p.weaponConfiguration,p.skills.handling)));
 if(locked)root.append(node('p','campaign-note','Equipment locked during active deployment.'));
 return root;
}
