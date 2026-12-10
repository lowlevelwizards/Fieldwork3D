/** BT8: quantity-only preparation editor for the staged unified authority.
 * No drag targets, manual moves, or numeric legacy carrier budget.
 * The host still owns stock authorization and commits a new snapshot. */
import type {CatalogDisposition} from '../dispatch-campaign-selection.ts';
import {futureAuthorizationList} from './campaign/catalog-future.ts';
import {quoteUnifiedPreparation,unifiedPreparationSummary,type UnifiedPreparationSource} from '../equipment-unified-preparation.ts';
import {operationalFieldItems,futureFieldItems,fieldItemEligible,fieldIssueLimit} from './utility-preparation.ts';
import {FIELD_ITEMS,fieldQuantity,readFieldInventory,replaceFieldQuantity,type FieldInventory,type FieldItemId,type FieldCarryLocation} from '../equipment-field-inventory.ts';
import {quoteUnifiedLoadout} from '../equipment-unified-loadout.ts';
import {itemDefinition} from '../equipment-catalog.ts';
import type {Carrier} from '../equipment-fixed-carrier-slots.ts';
import {CARRIER_LABELS,carryContentSummary,carryItemLabel} from './carry-presentation.ts';
type Options={presentation?:'studio';locked?:boolean;maxFlash?:number;maxWedges?:number;maxSmoke?:number;maxFrag?:number;maxCharges?:number;maxMarkers?:number;
 catalog?:(id:FieldItemId)=>CatalogDisposition;quoteInventory?:(inventory:FieldInventory)=>{ok:boolean;reason?:string};
 onCommit:(inventory:FieldInventory,focusLabel?:string)=>void;
 onInspectLocation?:(location:FieldCarryLocation)=>void;
 onInspectCarrier?:(carrier:Carrier)=>void;
 selectedCarrier?:Carrier;onSelectCarrier?:(carrier:Carrier)=>void};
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
 const carrierRows=unifiedPreparationSummary(input,manifest).filter(s=>s.total||s.items);
 const inspector=el('section','fw-field-inventory-carrier-contents');inspector.setAttribute('aria-live','polite');
 let selectedCarrier=carrierRows.find(s=>s.carrier===options.selectedCarrier)?.carrier??carrierRows[0]?.carrier;
 const selectCarrier=(carrier:Carrier,notify:boolean)=>{selectedCarrier=carrier;for(const button of slots.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.carrier===carrier));const items=contentsByCarrier.find(g=>g.carrier===carrier)?.items??[];inspector.replaceChildren(el('strong','',CARRIER_LABELS[carrier]+' contents'));if(!items.length)inspector.append(el('p','','Empty'));else for(const item of items)inspector.append(el('p','',item.quantity+' × '+item.name));if(notify){options.onSelectCarrier?.(carrier);if(options.onInspectCarrier)options.onInspectCarrier(carrier);else options.onInspectLocation?.(carrier==='armor'?'rig':carrier);}};
 for(const s of carrierRows){
  if(!s.total&&!s.items)continue;
  const b=document.createElement('button');b.type='button';b.textContent=CARRIER_LABELS[s.carrier]+' · '+s.used+'/'+s.total;
  b.dataset.carrier=s.carrier;
  if(studio){
   if(s.total>0){const meter=document.createElement('progress');meter.max=s.total;meter.value=Math.min(s.used,s.total);meter.setAttribute('aria-label',CARRIER_LABELS[s.carrier]+' occupied positions');b.append(meter);}
   const items=contentsByCarrier.find(g=>g.carrier===s.carrier)?.items??[];
   const preview=el('small','fw-carry-zone-summary',items.length?items.reduce((total,item)=>total+item.quantity,0)+' items':'Empty');b.append(preview);
  }
  b.setAttribute('aria-label','Inspect '+s.carrier+' storage');
  b.addEventListener('click',()=>{if(studio)selectCarrier(s.carrier,true);else options.onInspectLocation?.(s.carrier==='armor'?'rig':s.carrier);});
  slots.append(b);
 }
 root.append(slots);
 if(studio){if(selectedCarrier){selectCarrier(selectedCarrier,false);root.append(inspector);}root.append(el('strong','fw-carry-section-title','Field equipment quantities'));}
 const rows=el('div','fw-field-inventory-automatic-rows');
 const change=(id:FieldItemId,quantity:number)=>{
  const next=replaceFieldQuantity(inventory,id,quantity);
  const q=quoteUnifiedPreparation(source,{kind:'field',inventory:next});
  if(!q.ok){status.textContent='Cannot fit this quantity. Choose compatible storage or reduce carried equipment.';return;}
  options.onCommit(q.kit.fieldInventory??next,FIELD_ITEMS[id].name+' quantity '+quantity);
 };
 const lockedFuture:{name:string;reason:string}[]=[];
 for(const id of operationalFieldItems()){
  const catalog=options.catalog?.(id),current=fieldQuantity(inventory,id);
  if(catalog?.state==='future'&&!current){lockedFuture.push({name:FIELD_ITEMS[id].name,reason:catalog.reason});continue;}
  if(catalog?.state==='excluded'&&!current)continue;
  const authorized=!catalog||catalog.state==='available';
  const eligible=fieldItemEligible(id,source.loadout.slots.utility);
  const limit=fieldIssueLimit(id,current,options);
  const row=el('div','fw-field-inventory-automatic-row');
  row.append(el('strong','',FIELD_ITEMS[id].name),el('span','',String(current)));
  row.title=eligible?FIELD_ITEMS[id].description:'Equip Door Wedges in Utility to carry wedges';
  if(!eligible&&!current){row.append(el('small','','Requires Door Wedges tool'));rows.append(row);continue;}
  for(const delta of [-1,1]){
   const b=document.createElement('button');b.type='button';b.textContent=delta<0?'−':'+';
   b.setAttribute('aria-label',(delta<0?'Remove one ':'Add one ')+FIELD_ITEMS[id].name);
   const count=current+delta,allowed=count>=0&&(delta<0||authorized&&eligible&&count<=limit);
   const next=allowed?quoteUnifiedPreparation(source,{kind:'field',inventory:replaceFieldQuantity(inventory,id,count)}):null;
   const campaign=next?.ok?options.quoteInventory?.(next.kit.fieldInventory??replaceFieldQuantity(inventory,id,count)):undefined;
   b.disabled=!!options.locked||!allowed||!next?.ok||campaign?.ok===false;
   b.title=options.locked?'Equipment locked during deployment':!allowed?(delta<0?'None carried':(!authorized?catalog?.reason??'Not authorized':'Issue limit or compatible tool required')):next&&!next.ok?'Not enough compatible storage':campaign?.ok===false?campaign.reason??'HQ stock unavailable':delta<0?'Return one item':'Issue one item';
   b.addEventListener('click',()=>{if(!b.disabled)change(id,count);});row.append(b);
  }
  rows.append(row);
 }
 root.append(rows);
 const future=el('details','fw-field-inventory-future');
 const futureItems=options.catalog?[]:futureFieldItems();
 future.append(el('summary','','Not yet available · '+futureItems.length));
 for(const id of futureItems)future.append(el('p','',FIELD_ITEMS[id].name+' · '+FIELD_ITEMS[id].description));
 if(futureItems.length)root.append(future);
 const authorizations=futureAuthorizationList(root.ownerDocument,lockedFuture);if(authorizations)root.append(authorizations);
 const contents=el('details','fw-field-inventory-automatic-details');
 const summary=el('summary','',studio?'View complete fitted inventory':'VIEW FITTED EQUIPMENT');contents.append(summary);
 for(const group of contentsByCarrier){
  const section=el('section','fw-field-inventory-carrier-contents');section.append(el('strong','',CARRIER_LABELS[group.carrier]));
  for(const item of group.items)section.append(el('p','',item.quantity+' × '+item.name));
  contents.append(section);
 }
 if(!studio)root.append(contents);
 return root;
}
