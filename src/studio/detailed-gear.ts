import {backpackRemovalFitHint} from '../equipment-unified-preparation.ts';
/** SU6.2: detailed gear cards project existing physical equipment and wardrobe IDs. */
import {equipRosterGear,equipRosterCarryGear,setRosterWardrobe,type RosterState} from '../breach-roster.ts';
import type {LoadoutSlot} from '../equipment-loadouts.ts';
import type {EquipmentThumbnailTarget} from '../equipment-preview.ts';
import {catalogOutfitterSources,catalogOutfitterThumbnailTarget,type OutfitterChoiceOption} from '../ui/outfitter-choice-sources.ts';
import {initialWardrobe,resolvedWardrobe,setWardrobeStyle,wardrobeItemsForSlot,type WardrobeSlot} from '../operator-wardrobe-data.ts';
import {equipmentSlotForAppearance} from '../operator-wardrobe-unified.ts';
import {ballisticHelmetCut} from '../operator-ballistic-helmet-cut.ts';
import {lazyStudioChoices} from './lazy-choices.ts';
import type {CatalogDisposition} from '../dispatch-campaign-selection.ts';
import {quoteCatalogDisposition} from '../dispatch-campaign-selection.ts';
import {orderStudioBackpacks} from './backpack-order.ts';

const SLOTS={head:'headwear',armor:'armorStyle',rig:'rigStyle',belt:'beltStyle',backpack:'packStyle',top:'top',legs:'trousers',feet:'footwear',hands:'gloves'} as const;
type DetailedSlot=keyof typeof SLOTS;
const wardrobeSlot=(slot:LoadoutSlot):WardrobeSlot|undefined=>SLOTS[slot as DetailedSlot];
type Member=RosterState['members'][number];
const cardId=(id:string)=>'look:'+id;
export function decodeStudioDetailedGear(slot:LoadoutSlot,id:string){
 const style=wardrobeSlot(slot);
 if(!style||!id.startsWith('look:'))return null;
 const itemId=id.slice(5);
 if(style==='headwear'&&ballisticHelmetCut(itemId)&&itemId!=='ach')return null;
 const item=wardrobeItemsForSlot(style).find(x=>x.id===itemId);
 const physical=item&&equipmentSlotForAppearance(style,itemId);
 return item&&physical?.slot===slot&&physical.id?{style,itemId,physicalId:physical.id}:null;
}
/** Commit both changes together, or preserve the exact original roster. */
export function equipStudioDetailedGear(roster:RosterState,id:string,slot:LoadoutSlot,choice:string):RosterState{
 const target=decodeStudioDetailedGear(slot,choice),member=roster.members.find(m=>m.id===id);
 if(!target||!member)return roster;
 const before=member.wardrobe??initialWardrobe();
 const current=resolvedWardrobe(before,member.loadout)[target.style];
 if(member.loadout.slots[slot]===target.physicalId&&(current===target.itemId||
  target.style==='headwear'&&target.itemId==='ach'&&ballisticHelmetCut(current)))return roster;
 const next=member.loadout.slots[slot]===target.physicalId?roster:
  slot==='rig'||slot==='belt'||slot==='backpack'?equipRosterCarryGear(roster,id,slot,target.physicalId,'unified'):
  equipRosterGear(roster,id,slot,target.physicalId,'unified');
 const issued=next.members.find(m=>m.id===id);
 if(!issued||issued.loadout.slots[slot]!==target.physicalId)return roster;
 const wardrobe=setWardrobeStyle(issued.wardrobe??before,target.style,target.itemId);
 const result=setRosterWardrobe(next,id,wardrobe);
 const selected=result.members.find(m=>m.id===id);
 if(!selected||resolvedWardrobe(selected.wardrobe,selected.loadout)[target.style]!==target.itemId)return roster;
 return result;
}
export function studioDetailedSources(roster:RosterState,member:Member,available?:(slot:LoadoutSlot,id:string)=>boolean|{ok:boolean;reason?:string;cost?:number},catalog?:(slot:LoadoutSlot,id:string,current:boolean)=>CatalogDisposition){
 const sources=catalogOutfitterSources(member.loadout,member.weaponConfiguration);
 const looks=resolvedWardrobe(member.wardrobe,member.loadout);
 const project=(slot:LoadoutSlot,option:OutfitterChoiceOption,selected:boolean):OutfitterChoiceOption[]=>{
  if(!catalog){
   const q=selected?true:available?.(slot,option.value);
   const ok=typeof q==='boolean'?q:q?.ok??(!option.disabled&&(!option.value.startsWith('look:')||equipStudioDetailedGear(roster,member.id,slot,option.value)!==roster));
   const reason=(typeof q==='object'?q.reason:undefined)??(!ok&&option.value==='look:no-pack'?backpackRemovalFitHint(member):undefined);
   return [{...option,disabled:!ok,...(reason?{dataset:{...option.dataset,catalogDetail:reason}}:{})}];
  }
  const d=catalog(slot,option.value,selected);if(d.state==='excluded')return [];
  const q=quoteCatalogDisposition(d,selected,()=>{const v=available?.(slot,option.value);return typeof v==='boolean'?{ok:v}:v??{ok:!option.disabled};});
  return [{...option,disabled:!selected&&q.state!=='available'&&q.state!=='purchase',dataset:{...option.dataset,availability:q.state,catalogDetail:q.reason}}];
 };
 for(const slot of Object.keys(SLOTS) as DetailedSlot[]){
  const source=sources.get(slot);if(!source)continue;
  const style=SLOTS[slot],cards:{option:OutfitterChoiceOption;selected:boolean}[]=[];
  const existing=[...source.options];
  const represented=new Set<string>();
  let current=source.value;
  for(const item of wardrobeItemsForSlot(style)){
   const id=cardId(item.id),target=decodeStudioDetailedGear(slot,id);
   if(!target)continue;
   const physical=existing.find(o=>o.value===target.physicalId);
   if(!physical)continue;
   const selected=member.loadout.slots[slot]===target.physicalId&&
    (looks[style]===item.id||style==='headwear'&&item.id==='ach'&&!!ballisticHelmetCut(looks[style]));
   if(!selected&&catalog?.(slot,id,false).state==='excluded')continue;
   represented.add(target.physicalId);
   if(selected)current=id;
   cards.push({option:{value:id,disabled:physical.disabled,dataset:{catalogName:item.name,physicalId:target.physicalId}},selected});
  }
  // Preserve physical choices with no approved wardrobe counterpart.
  for(const item of existing)if(!represented.has(item.value)||item.value===current)cards.push({option:item,selected:item.value===current});
  const ordered=slot==='backpack'?orderStudioBackpacks(cards,current):slot==='feet'?cards.filter(c=>c.selected||!['feet-none','look:bare-feet'].includes(c.option.value)):slot==='legs'?cards.filter(c=>c.selected||c.option.value!=='legs-none'):cards;
  sources.set(slot,{value:current,options:lazyStudioChoices(()=>ordered.flatMap(({option,selected})=>project(slot,option,selected)))});
 }
 if(available)for(const [slot,source] of sources)if(!wardrobeSlot(slot))sources.set(slot,{value:source.value,options:lazyStudioChoices(()=>Array.from(source.options).flatMap(o=>project(slot,o,o.value===source.value)))});
 return sources;
}
export function studioDetailedThumbnail(member:Member,slot:LoadoutSlot,id:string):EquipmentThumbnailTarget{
 const target=decodeStudioDetailedGear(slot,id);
 const current=target?resolvedWardrobe(member.wardrobe,member.loadout)[target.style]:null;
 const appearanceId=target?.style==='headwear'&&target.itemId==='ach'&&ballisticHelmetCut(current)?current!:target?.itemId;
 return target&&appearanceId?{kind:'gear',slot,itemId:target.physicalId,appearance:{slot:target.style,id:appearanceId}}:
  catalogOutfitterThumbnailTarget(member.loadout,member.weaponConfiguration,slot,id);
}
