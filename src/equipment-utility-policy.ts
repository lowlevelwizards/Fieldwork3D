import {FIELD_ITEMS,type FieldItemId} from './equipment-field-inventory.ts';
import {EQUIPMENT_CATALOG} from './equipment-catalog.ts';
/** Read-only metadata: never issues inventory, grants abilities or changes a save. */
export type EquipmentLifecycle='ability'|'consumable'|'recoverable'|'reusable'|'condition'|'storage'|'cosmetic'|'legacy'|'none';
export type EquipmentPolicy={lifecycle:EquipmentLifecycle;stock:'none'|'shared-reservation'|'issued-stock'|'pack'|'owned'|'configuration';description:string};
const fieldPolicy:Record<FieldItemId,EquipmentPolicy>={
 flashbang:{lifecycle:'consumable',stock:'shared-reservation',description:'Requested issue, bounded by shared supply; charged on use.'},
 wedge:{lifecycle:'recoverable',stock:'issued-stock',description:'Issued physical piece; can be recovered.'},
 'zip-tie':{lifecycle:'legacy',stock:'none',description:'Legacy identifier; restraint is an ability.'},
 smoke:{lifecycle:'consumable',stock:'issued-stock',description:'Finite field item.'},
 frag:{lifecycle:'consumable',stock:'issued-stock',description:'Finite field item; consequences apply.'},
 'door-charge':{lifecycle:'consumable',stock:'issued-stock',description:'Finite field item.'},
 'chem-light':{lifecycle:'consumable',stock:'issued-stock',description:'Persistent annotation; not proof of safety.'}
};
export const fieldEquipmentPolicy=(id:FieldItemId):EquipmentPolicy=>fieldPolicy[id];
export function equipmentUtilityPolicy(id:string):EquipmentPolicy{
 if(id==='restrain'||id==='voice')return {lifecycle:'ability',stock:'none',description:'Operator ability; no consumable required.'};
 if(id==='shield')return {lifecycle:'condition',stock:'owned',description:'Reusable issue, condition and recovery.'};
 if(id==='night-vision')return {lifecycle:'reusable',stock:'configuration',description:'Mounted compatible equipment; no battery inventory.'};
 if(Object.hasOwn(FIELD_ITEMS,id))return fieldEquipmentPolicy(id as FieldItemId);
 const item=EQUIPMENT_CATALOG[id];
 if(!item)return {lifecycle:'none',stock:'none',description:'Unknown equipment.'};
 const policy=(lifecycle:EquipmentLifecycle,stock:EquipmentPolicy['stock'])=>({lifecycle,stock,description:item.description});
 if(id.endsWith('-none'))return policy('none','none');
 if(id==='utility-radio'||id==='tactical-smoke')return policy('cosmetic','configuration');
 if(id==='tactical-flash'||id==='utility-wedge')return policy('legacy','configuration');
 if(item.slot==='medical')return policy('reusable','pack');
 if(item.slot==='armor'||item.slot==='head'&&item.category==='protection')return policy('condition','configuration');
 if(['rig','belt','backpack'].includes(item.slot))return policy(item.capacity?'storage':'cosmetic','configuration');
 if(item.slot==='utility')return policy('reusable','configuration');
 if(item.slot==='primary'||item.slot==='secondary')return policy('reusable','owned');
 return policy('cosmetic','configuration');
}
