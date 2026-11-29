/** Shared uniform silhouette pairing. Does not change fabric or issue gear. */
import type {EquipmentLoadout} from './equipment-loadouts.ts';
import {resolvedWardrobe,type WardrobeOptions,type WardrobeSlot} from './operator-wardrobe-data.ts';
const TOP_TO_LEGS:Readonly<Record<string,string>>={
 'bdu-shirt':'bdu-trousers','acu-shirt':'acu-trousers','combat-shirt':'acu-trousers',
 'smock-jacket':'bdu-trousers','gorka-jacket':'gorka-trousers'
};
const LEGS_TO_TOP:Readonly<Record<string,string>>={
 'bdu-trousers':'bdu-shirt','acu-trousers':'acu-shirt','gorka-trousers':'gorka-jacket'
};
export function pairedUniformFor(slot:WardrobeSlot,look:WardrobeOptions,kit:EquipmentLoadout):
 {slot:'top'|'trousers';id:string}|null{
 const outfit=resolvedWardrobe(look,kit);
 if(slot==='top'){
  const id=TOP_TO_LEGS[outfit.top];return id?{slot:'trousers',id}:null;
 }
 if(slot==='trousers'){
  const id=LEGS_TO_TOP[outfit.trousers];return id?{slot:'top',id}:null;
 }
 return null;
}
