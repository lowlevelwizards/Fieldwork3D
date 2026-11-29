/** Human-readable projection only: never treat UI labels as carry identity. */
import {FIELD_ITEMS,FIELD_ITEM_IDS} from '../equipment-field-inventory.ts';
import type {Carrier,CarryKind} from '../equipment-fixed-carrier-slots.ts';
import type {CarryInput,PlacementManifest} from '../equipment-unified-placement.ts';
export const CARRIER_LABELS:Readonly<Record<Carrier,string>>={rig:'Chest rig',armor:'Armor',belt:'Belt',pocket:'Pockets',backpack:'Backpack'};
const KIND_LABELS:Readonly<Record<CarryKind,string>>={sidearm:'Sidearm','primary-mag':'Primary magazine','secondary-mag':'Sidearm magazine',shell:'Shotgun shell',flash:'Grenade',wedge:'Door wedge',medical:'First aid kit',trauma:'Trauma pack',radio:'Radio',light:'Flashlight',tool:'Tool',misc:'Equipment',dump:'Dump pouch',cosmetic:'Empty holder'};
export function carryItemLabel(id:string,input:CarryInput,labels:Readonly<Record<string,string>>={}):string{
 if(Object.hasOwn(labels,id))return labels[id];
 const field=FIELD_ITEM_IDS.find(key=>id.startsWith('field:'+key+':'));
 if(field)return FIELD_ITEMS[field].name;
 const item=input.items.find(x=>x.id===id);
 return item?KIND_LABELS[item.kind]:'Equipment item';
}
export function carryContentSummary(input:CarryInput,manifest:PlacementManifest,labels:Readonly<Record<string,string>>={}){
 const groups=new Map<Carrier,Map<string,number>>();
 for(const p of manifest.placements){
  let group=groups.get(p.carrier);if(!group){group=new Map();groups.set(p.carrier,group);}
  for(const id of p.itemIds){const name=carryItemLabel(id,input,labels);group.set(name,(group.get(name)??0)+1);}
 }
 return [...groups].map(([carrier,items])=>({carrier,items:[...items].map(([name,quantity])=>({name,quantity}))}));
}
