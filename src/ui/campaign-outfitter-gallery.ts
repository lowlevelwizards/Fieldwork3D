import {carriedEquipmentSummary,type CarriedPayload} from '../equipment-carried-burden.ts';
import {uiNode as el,uiButton as action} from './dom-elements.ts';
/** Outfitter R4 — one horizontal gallery + one contextual detail area.
 * Read-only presentation: all equipment/stock/magazine changes still go
 * through the existing campaign and physical-carry handlers/quotes.
 */
import {futureAuthorizationList} from './campaign/catalog-future.ts';
import {itemDefinition} from '../equipment-catalog.ts';
import {studioOptionalEmpty} from '../studio/optional-removal.ts';
import {initialFieldInventory} from '../equipment-field-inventory.ts';
import type {OutfitterChoiceSource} from './outfitter-choice-sources.ts';
import {physicalCarryBoard} from '../equipment-physical-board.ts';
import {quoteCarryGearChange}
 from '../equipment-carry-gear-change.ts';
import {loadMovementScale,type EquipmentLoadout,type LoadoutSlot} from '../equipment-loadouts.ts';
import type {WeaponConfiguration} from '../equipment-weapon-assemblies.ts';
import {equipmentGameplaySummary,equipmentRoleHint,equipmentComparisonPips} from '../equipment-gameplay-role.ts';
import {armorGameplayProfile} from '../equipment-armor.ts';
import type {MagazineItem} from '../breach-magazines.ts';

const SLOT_LABEL:Partial<Record<LoadoutSlot,string>>={
 primary:'Weapon',head:'Head',armor:'Armor',rig:'Chest',belt:'Belt',
 backpack:'Pack',medical:'Medical',utility:'Tools',top:'Top',legs:'Legs',
 hands:'Hands',feet:'Footwear',tactical:'Tactical'
};
export type OutfitterGalleryOptions={
 host:HTMLElement;
 presentation?:'studio';
 expandedCatalog?:boolean;
 sources:ReadonlyMap<LoadoutSlot,OutfitterChoiceSource>;
 kit:EquipmentLoadout;
 weaponConfiguration?:WeaponConfiguration;handling?:number;
 magazines:readonly MagazineItem[];
 payload?:CarriedPayload;
 locked:boolean;
 renderModel:(slot:LoadoutSlot,itemId:string,isCurrent?:()=>boolean)=>string|null|Promise<string|null>;
 onEquip:(slot:LoadoutSlot,itemId:string)=>void;
 onArsenal:()=>void;
 onAutoPack?:()=>void;
 arsenalDisabled?:boolean;
 selectedItems?:Map<string,string>;
 scrollPositions?:Map<string,number>;
 onInspect?:(slot:LoadoutSlot,id:string)=>void;
 onSelectCategory?:(slot:LoadoutSlot)=>void;
 onAdvanced?:()=>void;
 extraFuture?:(slot:LoadoutSlot)=>readonly {name:string;reason:string}[];
 favorite?:{read:(id:string)=>boolean|undefined;toggle:(id:string)=>void};
};
type Choice={id:string;label:string;mass:string;kind:'gear';
 issued:boolean;equipped:boolean;reason?:string;physicalId?:string;gameplayRole?:string;availability?:string;};
export function createOutfitterGallery(options:OutfitterGalleryOptions){
 const root=el('section','fw-outfitter-gallery');
 root.setAttribute('aria-label','Selected equipment and options');
 const studio=options.presentation==='studio';if(studio){root.dataset.presentation='studio';if(options.expandedCatalog)root.dataset.expandedCatalog='true';}
 const heading=el('div','fw-outfitter-gallery-head');
 const name=el('strong','','WEAPON');
 const detail=el('span','','SWIPE TO BROWSE');
 heading.append(name,detail);
 const viewport=el('div','fw-outfitter-gallery-scroll');
 const rail=el('div','fw-outfitter-options');
 rail.setAttribute('role','group');
 rail.setAttribute('aria-label',studio&&options.expandedCatalog?'Equipment catalog':'Horizontal equipment choices');
 viewport.append(rail);
 const context=el('div','fw-outfitter-context');
 context.setAttribute('aria-live','polite');
 root.append(heading,viewport,context);
 options.host.append(root);
 const inventory=options.kit.fieldInventory??initialFieldInventory(options.kit);
 const board=physicalCarryBoard(options.kit,options.magazines,inventory);
 const remembered=options.selectedItems??new Map<string,string>();
 const positions=options.scrollPositions??new Map<string,number>();
 let active:LoadoutSlot='primary';
 let choices:Choice[]=[];
 let removal:Choice|undefined;
 // Render only thumbnails that approach the visible rail. Rendering every
 // procedural model in one RAF was a major phone navigation hitch.
 const queued:{tile:HTMLElement;frame:HTMLElement;choice:Choice;slot:LoadoutSlot}[]=[];
 let thumbnailFrame=0;
 let scrollFrame=0;
 let disposed=false;
 let thumbnailBusy=false;
 let thumbnailGeneration=0;
 const paintNext=async()=>{
  thumbnailFrame=0;
  if(disposed||thumbnailBusy)return;
  const pending=queued.shift();
  if(!pending)return;
  thumbnailBusy=true;
  const {tile,frame,choice,slot}=pending;
  const generation=thumbnailGeneration;
  const current=()=>!disposed&&generation===thumbnailGeneration&&root.isConnected&&
    tile.isConnected&&root.dataset.slot===slot;
  try{
   if(!current()||tile.dataset.thumbReady==='true')return;
   // A single in-flight GPU readback per gallery. Promise output is supported
   // without forcing older synchronous thumbnail providers to change.
   const url=await options.renderModel(slot,choice.id,current);
   if(!current())return;
   tile.dataset.thumbReady='true';
   frame.dataset.thumbnail=url?'rendered':'unavailable';
   if(url){
    const img=el('img');img.src=url;img.alt='';img.decoding='async';
    frame.replaceChildren(img);
   }else if(studio)frame.textContent='No preview';
  }catch{
   // A failed WebGL context leaves kit selection usable. The tile simply
   // keeps its textual fallback instead of repeatedly enqueueing failure.
   if(current()){
    tile.dataset.thumbReady='true';frame.dataset.thumbnail='unavailable';if(studio)frame.textContent='No preview';
   }
  }finally{
   thumbnailBusy=false;
   if(queued.length&&root.isConnected&&!thumbnailFrame)
    thumbnailFrame=requestAnimationFrame(paintNext);
  }
 };
 const scheduleThumb=(tile:HTMLElement,frame:HTMLElement,choice:Choice,slot:LoadoutSlot)=>{
  if(disposed)return;
  if(tile.dataset.thumbReady||queued.some(job=>job.tile===tile))return;
  queued.push({tile,frame,choice,slot});
  if(!thumbnailBusy&&!thumbnailFrame)thumbnailFrame=requestAnimationFrame(paintNext);
 };
 const thumbTargets=new Map<HTMLElement,{frame:HTMLElement;choice:Choice;slot:LoadoutSlot}>();
 const observer:IntersectionObserver|null=typeof IntersectionObserver!=='undefined'?
  new IntersectionObserver(entries=>{
   for(const entry of entries){
    if(!entry.isIntersecting)continue;
    const tile=entry.target as HTMLElement;
    const data=thumbTargets.get(tile);
    if(data){thumbTargets.delete(tile);observer?.unobserve(tile);scheduleThumb(tile,data.frame,data.choice,data.slot);}
   }
  },{root:viewport,rootMargin:'60px'}):null;
 const addImage=(tile:HTMLElement,choice:Choice,slot:LoadoutSlot)=>{
  const frame=el('div','fw-outfitter-gallery-image');
  const empty=choice.id.endsWith('-none')||choice.id==='look:no-rig'||/^no\s/i.test(choice.label)||['none','uncovered'].includes(choice.label.trim().toLowerCase());
  frame.dataset.thumbnail=empty?'empty':!choice.issued?'restricted':'pending';
  frame.textContent=empty?'—':studio&&!choice.issued?'Restricted':studio?'…':'';if(empty)frame.dataset.empty='true';
  tile.prepend(frame);
  if(empty||!choice.issued)return;
  if(observer){thumbTargets.set(tile,{frame,choice,slot});observer.observe(tile);}
  else scheduleThumb(tile,frame,choice,slot);
 };
 const equipmentChoices=(slot:LoadoutSlot)=>{
  const source=options.sources.get(slot);
  if(!source)return [] as Choice[];
  const result:Choice[]=[];
  for(const option of [...source.options]){
   const id=option.value,physicalId=option.dataset?.physicalId??id,item=itemDefinition(physicalId);
   if(!id)continue;
   const current=id===source.value;
   if(slot==='primary'&&option.dataset?.catalogName){
    result.push({id,label:option.dataset.catalogName,mass:current?'EQUIPPED':option.dataset.catalogDetail??'OWNED',
     kind:'gear',gameplayRole:option.dataset.gameplayRole,availability:option.dataset.availability,equipped:current,issued:current||(!options.locked&&!option.disabled),reason:option.dataset.catalogDetail??'NOT ISSUED / RESTRICTED'});
    continue;
   }
   if(!item)continue;
   const carrier=slot==='rig'||slot==='belt'||slot==='backpack';
   const quote=carrier&&!current&&!option.dataset?.availability&&!option.dataset?.physicalId?quoteCarryGearChange(
    options.kit,options.magazines,slot as 'rig'|'belt'|'backpack',
    physicalId,inventory):null;
   const unavailable=!current&&(options.locked||
    option.disabled||(quote!==null&&!quote.ok));
   const delta=item.massKg-(itemDefinition(options.kit.slots[slot])?.massKg??0);
   result.push({id,label:option.dataset?.catalogName??item.name,mass:current?'EQUIPPED':
    (delta>=0?'+':'')+delta.toFixed(2)+' KG',
    kind:'gear',physicalId,equipped:current,issued:!unavailable,availability:option.dataset?.availability,
    reason:quote&&!quote.ok?quote.reason:options.locked?
     'LOCKED DURING DEPLOYMENT':option.dataset?.catalogDetail??'NOT ISSUED / RESTRICTED'});
  }
  return result.filter(choice=>choice.issued).concat(result.filter(choice=>!choice.issued));
 };
 const detailSection=(title:string,info?:string)=>{
  const section=el('div','fw-outfitter-detail-copy');
  section.append(el('strong','',title));
  if(info)section.append(el('small','',info));
  context.append(section);return section;
 };
 const showDetail=(choice:Choice)=>{
  context.replaceChildren();
  const title=detailSection(choice.label,studio&&choice.equipped?undefined:choice.mass);
  if(active==='primary'){
   const weapon=itemDefinition(options.kit.slots.primary)?.weapon;
   if(choice.equipped&&weapon){
    const profile=equipmentGameplaySummary(weapon,options.kit,options.weaponConfiguration,options.handling,options.payload);
    title.append(el('small','',equipmentRoleHint(weapon)+' · '+Math.round(profile.mobility*100)+'% mobility'));
    // Bounded display pips derived from the actual neutral acquisition clock.
    // This is a relative game readiness rating, not an overall power score.
    const pips=equipmentComparisonPips(profile).handling;
    const meter=el('small','','Handling '+ '●'.repeat(pips)+'○'.repeat(5-pips));
    meter.setAttribute('aria-label','Relative handling '+pips+' of 5; neutral stationary readiness estimate');title.append(meter);
   }else if(choice.gameplayRole)title.append(el('small','',choice.gameplayRole));
  }else if(active==='utility'||active==='tactical'||active==='medical'){
   const definition=itemDefinition(choice.physicalId??choice.id);
   if(definition)title.append(el('small','',definition.description));
  }else if(active==='armor'||active==='head'){
   const kit={...options.kit,slots:{...options.kit.slots,[active]:choice.physicalId??options.kit.slots[active]}};
   const protection=armorGameplayProfile(kit);
   const label=active==='armor'?protection.torso.label+' · '+protection.torso.coverage+' coverage':protection.head.label;
   const projected=Math.round((options.payload?carriedEquipmentSummary(kit,options.weaponConfiguration,options.payload).mobility:loadMovementScale(kit,options.weaponConfiguration))*100);
   const current=Math.round((options.payload?carriedEquipmentSummary(options.kit,options.weaponConfiguration,options.payload).mobility:loadMovementScale(options.kit,options.weaponConfiguration))*100);
   title.append(el('small','',label+' · '+(choice.equipped?projected+'%':current+'% → '+projected+'%')+' mobility'));
  }
  {
   if(choice.availability==='purchase')title.append(el('small','',choice.reason??'Purchase required'));
   if(!choice.issued&&!choice.equipped){
    title.append(el('small','fw-outfitter-disabled-note',choice.reason??'UNAVAILABLE'));
    return;
   }
   if(choice.equipped){
    if(!studio)title.append(el('span','fw-outfitter-current','✓ EQUIPPED'));
   }else{
    title.append(el('small','','Tap the card to equip'));
   }
   if(studio&&removal&&choice.equipped&&!studioOptionalEmpty(active,choice.id)&&removal.issued&&!options.locked){
    const remove=action('Remove',()=>options.onEquip(active,removal!.id),'fw-outfitter-context-action');remove.dataset.studioRemove='true';context.append(remove);
   }
   if(active==='primary'&&!options.arsenalDisabled&&(!studio||choice.equipped)){
    const button=action(studio?'Edit attachments':'ARSENAL',options.onArsenal,'fw-outfitter-context-action');
    if(studio){button.dataset.studioEditAttachments='true';button.setAttribute('aria-label','Edit equipped weapon attachments');}
    button.disabled=!!options.arsenalDisabled;
    context.append(button);
   }
   if(['rig','belt','backpack'].includes(active)){
    const loc=active==='rig'?'rig':active==='belt'?'belt':'backpack';
    const zone=board.zones.find(z=>z.location===loc);
    context.append(el('span','fw-outfitter-detail-capacity',
     (zone?.used??0)+' / '+(zone?.capacity??0)+' SLOTS'));
    if(options.onAutoPack&&zone&&zone.capacity>0&&zone.used>=zone.capacity){
     const pack=action('AUTO PACK',options.onAutoPack,'fw-outfitter-context-action');
     pack.disabled=options.locked;context.append(pack);
    }
   }
  }
  if(options.onAdvanced&&['primary','rig','belt','backpack','utility','tactical'].includes(active)){
   const carry=action(studio?'Carry equipment':'ARRANGE MAGAZINES & TOOLS',options.onAdvanced,
    'fw-outfitter-context-action fw-outfitter-carry-action');
   carry.disabled=options.locked;context.append(carry);
  }
 };
 const selectChoice=(choice:Choice,fromClick:boolean)=>{
  if(!choice.issued)return;
  remembered.set(active,choice.id);
  for(const card of rail.querySelectorAll<HTMLElement>('.fw-outfitter-option')){
   const selected=card.dataset.itemId===choice.id;
   card.dataset.selected=String(selected);
   card.setAttribute('aria-pressed',String(selected));
  }
  if(fromClick&&studio&&choice.equipped&&removal?.issued&&!studioOptionalEmpty(active,choice.id)&&!options.locked){options.onEquip(active,removal.id);return;}
  if(fromClick&&choice.issued&&!choice.equipped){
   options.onEquip(active,choice.id);return;
  }
  if(choice.equipped)options.onInspect?.(active,choice.id);
  else options.onInspect?.(active,'');
  showDetail(choice);
 };
 let renderedSlot:LoadoutSlot|null=null;
 const show=(slot:LoadoutSlot)=>{
  if(disposed)return;
  // The source/kit are a snapshot of this gallery's creation. Repeated
  // taps on the same category must not discard visible cards, reset scroll
  // or enqueue another round of procedural thumbnail GPU readbacks.
  // A committed equipment change recreates the gallery through its owner.
  if(renderedSlot===slot)return;
  renderedSlot=slot;
  active=slot;root.dataset.slot=slot;
  name.textContent=(SLOT_LABEL[slot]??slot).toUpperCase();
  heading.replaceChildren(name);
  heading.hidden=studio;
  if(!studio&&['top','legs','hands','feet'].includes(slot)){
   const clothing=el('div','fw-outfitter-clothing-nav');
   for(const [key,label] of [
    ['top','TOP'],['legs','LEGS'],['hands','HANDS'],['feet','FEET']
   ] as const){
    const control=action(label,()=>options.onSelectCategory?.(key));
    control.setAttribute('aria-label','Inspect '+label.toLowerCase()+' clothing');
    control.setAttribute('aria-current',String(slot===key));
    clothing.append(control);
   }
   heading.append(clothing);
  }else heading.append(detail);
  context.replaceChildren();
  // Equipment options only. Ammunition and consumables use the existing
  // validated carry editor, reached via the contextual ARRANGE action.
  const projected=equipmentChoices(slot);
  const prior=root.querySelector('.fw-catalog-future');prior?.remove();
  const future=futureAuthorizationList(root.ownerDocument,[...projected.filter(c=>c.availability==='future').map(c=>({name:c.label,reason:c.reason??'Future authorization'})),...(options.extraFuture?.(slot)??[])]);
  if(future)root.append(future);
  const allChoices=projected.filter(c=>c.availability!=='future');
  removal=studio&&slot!=='backpack'?allChoices.find(c=>studioOptionalEmpty(slot,c.id)):undefined;
  choices=removal?allChoices.filter(c=>c!==removal):allChoices;
  root.dataset.optionalEmpty=removal?'true':'false';
  thumbnailGeneration++;
  observer?.disconnect();queued.length=0;
  thumbTargets.clear();
  rail.replaceChildren();
  for(const choice of choices){
   const tile=action(choice.label,()=>selectChoice(choice,true),
    'fw-outfitter-option');
   tile.dataset.itemId=choice.id;
   tile.dataset.kind=choice.kind;
   tile.dataset.equipped=String(choice.equipped);
   tile.dataset.available=String(choice.issued);
   tile.disabled=!choice.issued;
   tile.setAttribute('aria-label',choice.label+
    (!choice.issued?' · '+choice.reason:choice.equipped?' · equipped':' · equip'));
   const copy=el('div','fw-outfitter-option-copy');
   copy.append(el('strong','',choice.label));
   if(choice.reason==='Newly authorized')copy.append(el('small','fw-catalog-new','NEW'));
   if(!studio||!choice.issued||choice.availability==='purchase')copy.append(el('small','',choice.availability==='purchase'?choice.reason??'Purchase required':choice.issued?choice.mass:choice.reason??'UNAVAILABLE'));
   tile.replaceChildren(copy);
   addImage(tile,choice,slot);
   const favored=studio&&slot==='primary'?options.favorite?.read(choice.id):undefined;
   if(favored===undefined){rail.append(tile);continue;}
   const wrap=el('div','fw-studio-weapon-card');
   const star=action(favored?'★':'☆',()=>{if(disposed||!star.isConnected)return;options.favorite?.toggle(choice.id);syncStar();},'fw-studio-card-favorite');
   function syncStar(){const value=!!options.favorite?.read(choice.id);star.textContent=value?'★':'☆';star.setAttribute('aria-pressed',String(value));star.setAttribute('aria-label',(value?'Remove favorite: ':'Favorite: ')+choice.label);}
   syncStar();wrap.append(tile,star);rail.append(wrap);
  }
  if(!choices.length)context.append(el('p','fw-outfitter-gallery-note','Nothing issued.'));
  else if(!choices.some(choice=>choice.issued))
   context.append(el('p','fw-outfitter-gallery-note','No available options.'));
  const selected=removal?.equipped?removal:choices.find(c=>c.issued&&c.id===remembered.get(slot))??choices.find(c=>c.issued&&c.equipped)??choices.find(c=>c.issued);
  if(selected)selectChoice(selected,false);
  if(scrollFrame)cancelAnimationFrame(scrollFrame);
  scrollFrame=requestAnimationFrame(()=>{
   scrollFrame=0;
   if(disposed||!root.isConnected)return;
   const saved=positions.get(slot);
   if(options.expandedCatalog&&studio){viewport.scrollTop=0;return;}
   if(saved!==undefined||!studio){viewport.scrollLeft=saved??0;return;}
   const current=rail.querySelector<HTMLElement>('[data-selected="true"]');
   if(current){const card=current.getBoundingClientRect(),view=viewport.getBoundingClientRect();
    viewport.scrollLeft+=card.left-view.left-(view.width-card.width)/2;
   }
  });
 };
 viewport.addEventListener('scroll',()=>{
  if(!disposed&&!options.expandedCatalog)positions.set(active,viewport.scrollLeft);
 },{passive:true});
 /** Retire detached gallery jobs and invalidate any in-flight async image. */
 const dispose=()=>{
  if(disposed)return;
  disposed=true;
  thumbnailGeneration++;
  observer?.disconnect();
  thumbTargets.clear();queued.length=0;
  if(thumbnailFrame)cancelAnimationFrame(thumbnailFrame);
  if(scrollFrame)cancelAnimationFrame(scrollFrame);
  thumbnailFrame=0;scrollFrame=0;
  root.remove();
 };
 return {root,show,getActive:()=>active,dispose};
}
