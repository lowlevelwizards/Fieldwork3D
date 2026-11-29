/** BT8: quantity-only preparation editor for the staged unified authority.
 * No drag targets, manual moves, or numeric legacy carrier budget.
 * The host still owns stock authorization and commits a new snapshot. */
import {quoteUnifiedPreparation,unifiedPreparationSummary,type UnifiedPreparationSource} from '../equipment-unified-preparation.ts';
import {FIELD_ITEMS,FIELD_ITEM_IDS,fieldQuantity,readFieldInventory,replaceFieldQuantity,type FieldInventory,type FieldItemId,type FieldCarryLocation} from '../equipment-field-inventory.ts';
import {quoteUnifiedLoadout} from '../equipment-unified-loadout.ts';
import {itemDefinition} from '../equipment-catalog.ts';
import {CARRIER_LABELS,carryContentSummary,carryItemLabel} from './carry-presentation.ts';
type Options={presentation?:'studio';locked?:boolean;maxFlash?:number;maxWedges?:number;
 onCommit:(inventory:FieldInventory,focusLabel?:string)=>void;
 onInspectLocation?:(location:FieldCarryLocation)=>void};
const el=(tag:string,className:string,value='')=>{
 const n=document.createElement(tag);n.className=className;n.textContent=value;return n;
};
export function createAutomaticCarryEditor(source:UnifiedPreparationSource,options:Options){
 const root=el('section','fw-field-inventory');root.dataset.carryMode='unified';
 root.setAttribute('aria-label','Automatic equipment storage');
 const inventory=readFieldInventory(source.loadout.fieldInventory,source.loadout);
 const {input,manifest}=quoteUnifiedLoadout({kit:source.loadout,wardrobe:source.wardrobe,magazines:source.magazines,
  primaryPart:source.weaponConfiguration?.build?.parts.magazine,shellReserve:source.weapon==='shotgun'?source.reserve:undefined});
 const labels:Record<string,string>={};
 const medical=itemDefinition(source.loadout.slots.medical),utility=itemDefinition(source.loadout.slots.utility);
 if(medical)labels['kit:medical']=medical.name;if(utility)labels['kit:utility']=utility.name;
 const studio=options.presentation==='studio';
 const contentsByCarrier=carryContentSummary(input,manifest,labels);
 root.append(el('strong','fw-carry-section-title',studio?'Storage capacity':'FIELD EQUIPMENT'));
 if(!studio)root.append(el('p','','Storage is fitted automatically.'));
 const status=el('p','fw-carry-change-preview-status',manifest.valid?'All equipment fits':'Cannot fit: '+[...new Set(manifest.unplaced.map(x=>carryItemLabel(x.id,input,labels)))].join(', '));
 status.setAttribute('role','status');root.append(status);
 const slots=el('div','fw-field-inventory-zones');
 for(const s of unifiedPreparationSummary(input,manifest)){
  if(!s.total&&!s.items)continue;
  const b=document.createElement('button');b.type='button';b.textContent=CARRIER_LABELS[s.carrier]+' · '+s.used+'/'+s.total;
  b.dataset.carrier=s.carrier;
  if(studio){
   if(s.total>0){const meter=document.createElement('progress');meter.max=s.total;meter.value=Math.min(s.used,s.total);meter.setAttribute('aria-label',CARRIER_LABELS[s.carrier]+' occupied positions');b.append(meter);}
   const items=contentsByCarrier.find(g=>g.carrier===s.carrier)?.items??[];
   const preview=el('small','fw-carry-zone-summary',items.length?items.map(x=>x.quantity+'× '+x.name).join(' · '):'Empty');b.append(preview);
  }
  b.setAttribute('aria-label','Inspect '+s.carrier+' storage');
  b.addEventListener('click',()=>{if(studio){for(const button of slots.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button===b));}options.onInspectLocation?.(s.carrier==='armor'?'rig':s.carrier);});
  slots.append(b);
 }
 root.append(slots);
 if(studio){root.append(el('strong','fw-carry-section-title','Field equipment quantities'));root.append(el('p','fw-carry-quantity-hint','Use + and − to change quantities. Placement is automatic; occupied positions are not item counts.'));}
 const rows=el('div','fw-field-inventory-automatic-rows');
 const change=(id:FieldItemId,quantity:number)=>{
  const next=replaceFieldQuantity(inventory,id,quantity);
  const q=quoteUnifiedPreparation(source,{kind:'field',inventory:next});
  if(!q.ok){status.textContent='Cannot fit this quantity. Choose compatible storage or reduce carried equipment.';return;}
  options.onCommit(q.kit.fieldInventory??next,FIELD_ITEMS[id].name+' quantity '+quantity);
 };
 for(const id of FIELD_ITEM_IDS){
  if(!FIELD_ITEMS[id].usable||id==='wedge'&&source.loadout.slots.utility!=='utility-wedge')continue;
  const current=fieldQuantity(inventory,id),limit=Math.min(FIELD_ITEMS[id].maxPerOperator,id==='flashbang'?options.maxFlash??Infinity:id==='wedge'?options.maxWedges??Infinity:Infinity);
  const row=el('div','fw-field-inventory-automatic-row');
  row.append(el('strong','',FIELD_ITEMS[id].name),el('span','',String(current)));
  for(const delta of [-1,1]){
   const b=document.createElement('button');b.type='button';b.textContent=delta<0?'−':'+';
   b.setAttribute('aria-label',(delta<0?'Remove one ':'Add one ')+FIELD_ITEMS[id].name);
   const count=current+delta,allowed=count>=0&&(delta<0||count<=limit);
   const next=allowed?quoteUnifiedPreparation(source,{kind:'field',inventory:replaceFieldQuantity(inventory,id,count)}):null;
   b.disabled=!!options.locked||!allowed||!next?.ok;
   if(next&&!next.ok)b.title='Not enough compatible storage';
   b.addEventListener('click',()=>change(id,count));row.append(b);
  }
  rows.append(row);
 }
 root.append(rows);
 const contents=el('details','fw-field-inventory-automatic-details');
 const summary=el('summary','',studio?'View complete fitted inventory':'VIEW FITTED EQUIPMENT');contents.append(summary);
 for(const group of contentsByCarrier){
  const section=el('section','fw-field-inventory-carrier-contents');section.append(el('strong','',CARRIER_LABELS[group.carrier]));
  for(const item of group.items)section.append(el('p','',item.quantity+' × '+item.name));
  contents.append(section);
 }
 root.append(contents);
 return root;
}
