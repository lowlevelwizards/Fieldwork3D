import {BELT_PROFILES} from './operator-belt-profile.ts';
import {PACK_PROFILES} from './operator-backpack-catalog.ts';
/** Equipment 01: declarative equipment identities. Combat numbers remain
 * authoritative in breach-combat; these are carrying/visual metadata only. */
import type {WeaponId} from './breach-combat.ts';

export type EquipmentSlot='primary'|'secondary'|'head'|'armor'|'rig'|
 'belt'|'backpack'|'top'|'legs'|'hands'|'feet'|'medical'|'tactical'|'utility';
export const isAppearanceEquipment=(id:string)=>EQUIPMENT_CATALOG[id]?.category==='clothing'||['head-bump','utility-radio','backpack-hydration'].includes(id);
export type EquipmentCategory='weapon'|'protection'|'load-bearing'|
 'clothing'|'ammunition'|'medical'|'tactical'|'utility'|'accessory'|'personal';
export type EquipmentDefinition={
 id:string;name:string;category:EquipmentCategory;slot:EquipmentSlot;
 massKg:number;bulk:number;description:string;
 weapon?:WeaponId;capacity?:number;compatibility?:readonly WeaponId[];
 coverage?:readonly ('head'|'torso'|'side'|'limbs')[];
 visual?:'helmet'|'cap'|'vest'|'carrier'|'chest-rig'|'backpack'|'belt'|'pouch';
 capability?:'medical'|'flash'|'smoke'|'light'|'radio'|'breach'|'observation';
};
/** Design-time catalog. Slots are intentionally broad: later builds attach
 * physical pouches, ownership instances, armor regions and real tool actions. */
export const EQUIPMENT_CATALOG:Readonly<Record<string,EquipmentDefinition>>={
 // Internal explicit absence; legacy primary pickers do not offer it yet.
 'primary-none':{id:'primary-none',name:'No Long Gun',category:'weapon',slot:'primary',massKg:0,bulk:0,description:'No primary firearm issued.'},
 'primary-carbine':{id:'primary-carbine',name:'Service Carbine',category:'weapon',slot:'primary',
  massKg:3.15,bulk:3,weapon:'carbine',description:'Versatile general-purpose primary.'},
 'primary-smg':{id:'primary-smg',name:'Compact SMG',category:'weapon',slot:'primary',
  massKg:2.7,bulk:2,weapon:'smg',description:'Short and easy to maneuver.'},
 'primary-rifle':{id:'primary-rifle',name:'Full-Length Rifle',category:'weapon',slot:'primary',
  massKg:4.1,bulk:4,weapon:'rifle',description:'Long-range specialist primary.'},
 'primary-shotgun':{id:'primary-shotgun',name:'Pump Shotgun',category:'weapon',slot:'primary',
  massKg:3.6,bulk:4,weapon:'shotgun',description:'Close-range primary with individually loaded shells.'},
 'head-none':{id:'head-none',name:'Unprotected',category:'protection',slot:'head',
  massKg:0,bulk:0,description:'No head protection.'},
 'head-cap':{id:'head-cap',name:'Patrol Cap',category:'clothing',slot:'head',
  massKg:.12,bulk:0,visual:'cap',description:'Soft headwear without ballistic protection.'},
 'head-bump':{id:'head-bump',name:'Bump / Skate Helmet',category:'protection',slot:'head',
  massKg:.82,bulk:1,visual:'helmet',
  description:'Appearance-oriented helmet; no simulated ballistic or impact protection.'},
 'head-helmet':{id:'head-helmet',name:'Protective Helmet',category:'protection',slot:'head',
  massKg:1.35,bulk:1,coverage:['head'],visual:'helmet',description:'In-game protection for covered head hits; adds equipment burden.'},
 'armor-none':{id:'armor-none',name:'Unarmored',category:'protection',slot:'armor',
  massKg:0,bulk:0,description:'No protective vest.'},
 'armor-soft':{id:'armor-soft',name:'Soft Armor Vest',category:'protection',slot:'armor',
  massKg:2.5,bulk:2,coverage:['torso'],visual:'vest',description:'Broad torso coverage with lighter equipment burden.'},
 'armor-carrier':{id:'armor-carrier',name:'Plate Carrier',category:'protection',slot:'armor',
  massKg:6.8,bulk:3,coverage:['torso'],visual:'carrier',description:'Stronger in-game front and rear protection with greater equipment burden.'},
 'rig-none':{id:'rig-none',name:'No Chest Rig',category:'load-bearing',slot:'rig',
  massKg:0,bulk:0,description:'Minimal carrying equipment.'},
 'rig-light':{id:'rig-light',name:'Light Chest Rig',category:'load-bearing',slot:'rig',
  massKg:1.1,bulk:1,capacity:4,visual:'chest-rig',description:'Four accessible carrying spaces.'},
 'rig-full':{id:'rig-full',name:'Field Webbing',category:'load-bearing',slot:'rig',
  massKg:1.9,bulk:2,capacity:7,visual:'chest-rig',description:'Expanded load-bearing webbing.'},
 'belt-none':{id:'belt-none',name:BELT_PROFILES['no-belt'].name,category:'load-bearing',slot:'belt',massKg:0,bulk:0,capacity:0,description:'No belt or carried equipment.'},
 'belt-light':{id:'belt-light',name:BELT_PROFILES['plain-belt'].name,category:'load-bearing',slot:'belt',
  massKg:.15,bulk:0,capacity:1,visual:'belt',description:'Simple clothing belt with one small equipment space.'},
 'belt-standard':{id:'belt-standard',name:BELT_PROFILES['duty-belt'].name,category:'load-bearing',slot:'belt',
  massKg:.5,bulk:1,capacity:4,visual:'belt',description:'Rigid general-purpose service belt.'},
 'belt-battle':{id:'belt-battle',name:BELT_PROFILES['battle-belt'].name,category:'load-bearing',slot:'belt',
  massKg:.55,bulk:2,capacity:5,visual:'belt',description:'Structured modular equipment belt.'},
 'belt-padded':{id:'belt-padded',name:BELT_PROFILES['padded-belt'].name,category:'load-bearing',slot:'belt',
  massKg:.9,bulk:3,capacity:6,visual:'belt',description:'Broad padded load-bearing platform.'},
 ...Object.fromEntries(Object.values(PACK_PROFILES).map(p=>[p.id,{
  id:p.id,name:p.label,category:'load-bearing',slot:'backpack',
  massKg:p.massKg,bulk:p.bulk,capacity:p.capacity,visual:p.capacity||p.role==='hydration'?'backpack':undefined,
  description:p.role==='none'?'Travel light.':p.role==='hydration'?'Appearance-oriented hydration carrier; no simulated hydration benefit or general storage.':p.capacity+' magazine-equivalent spaces. No automatic specialist capability.'
 } satisfies EquipmentDefinition])),
 'top-none':{id:'top-none',name:'Base Underlayer',category:'clothing',slot:'top',massKg:0,bulk:0,description:'Minimal neutral underlayer for wardrobe inspection.'},
 'top-uniform':{id:'top-uniform',name:'Field Jacket',category:'clothing',slot:'top',
  massKg:.85,bulk:1,description:'Standard field uniform.'},
 'top-light':{id:'top-light',name:'Light Shirt',category:'clothing',slot:'top',
  massKg:.36,bulk:0,description:'Lightweight shirt with rolled-sleeve style.'},
 'legs-none':{id:'legs-none',name:'Base Shorts',category:'clothing',slot:'legs',massKg:0,bulk:0,description:'Minimal underlayer, no outer trousers.'},
 'legs-field':{id:'legs-field',name:'Field Trousers',category:'clothing',slot:'legs',
  massKg:.65,bulk:0,description:'Hardwearing field trousers.'},
 'legs-light':{id:'legs-light',name:'Light Trousers',category:'clothing',slot:'legs',
  massKg:.42,bulk:0,description:'Less bulky field trousers.'},
 'hands-none':{id:'hands-none',name:'Bare Hands',category:'clothing',slot:'hands',
  massKg:0,bulk:0,description:'No gloves.'},
 'hands-gloves':{id:'hands-gloves',name:'Field Gloves',category:'clothing',slot:'hands',
  massKg:.14,bulk:0,description:'Practical protective gloves.'},
 'feet-none':{id:'feet-none',name:'Bare Feet',category:'clothing',slot:'feet',massKg:0,bulk:0,description:'No footwear.'},
 'feet-boots':{id:'feet-boots',name:'Combat Boots',category:'clothing',slot:'feet',
  massKg:1.25,bulk:1,description:'Durable combat boots.'},
 'feet-light':{id:'feet-light',name:'Sneakers',category:'clothing',slot:'feet',
  massKg:.8,bulk:0,description:'Casual low footwear.'},
 'feet-leather':{id:'feet-leather',name:'Leather Boots',category:'clothing',slot:'feet',massKg:1.25,bulk:1,description:'Traditional leather boots.'},
 'feet-hiking-boots':{id:'feet-hiking-boots',name:'Hiking Boots',category:'clothing',slot:'feet',massKg:1.25,bulk:1,description:'Mid-height outdoor footwear.'},
 'feet-hiking-shoes':{id:'feet-hiking-shoes',name:'Hiking Shoes',category:'clothing',slot:'feet',massKg:.8,bulk:0,description:'Low-cut outdoor footwear.'},
 'medical-none':{id:'medical-none',name:'No Medical Kit',category:'medical',slot:'medical',
  massKg:0,bulk:0,description:'No dedicated medical kit.'},
 'medical-basic':{id:'medical-basic',name:'First Aid Kit',category:'medical',slot:'medical',
  massKg:.7,bulk:1,capability:'medical',description:'Personal treatment supplies; use the medical action to review patients and available supplies.'},
 'medical-trauma':{id:'medical-trauma',name:'Trauma Pack',category:'medical',slot:'medical',
  massKg:2.1,bulk:2,capability:'medical',description:'Expanded treatment supplies; use the medical action to review patients and available supplies.'},
 'tactical-none':{id:'tactical-none',name:'No Tactical Tool',category:'tactical',slot:'tactical',
  massKg:0,bulk:0,description:'No tactical consumable assigned.'},
 'tactical-flash':{id:'tactical-flash',name:'Flashbang',category:'tactical',slot:'tactical',
  massKg:.38,bulk:1,capability:'flash',description:'Physical flash inventory is issued separately; this legacy selection does not set the remaining quantity.'},
 'tactical-smoke':{id:'tactical-smoke',name:'Smoke Device',category:'tactical',slot:'tactical',
  massKg:.45,bulk:1,capability:'smoke',description:'Legacy selection only; actual smoke issue uses physical field inventory.'},
 'utility-none':{id:'utility-none',name:'No Utility Tool',category:'utility',slot:'utility',
  massKg:0,bulk:0,description:'No dedicated utility tool.'},
 'utility-nvg':{id:'utility-nvg',name:'Helmet-Mounted Night Vision',
  category:'utility',slot:'utility',massKg:.64,bulk:1,capability:'observation',
  description:'Improves low-light recognition when deployed; requires a protective helmet and fitted shroud. Legacy utility issue; use dedicated night vision selection where available. No daylight bonus.'},
 'utility-light':{id:'utility-light',name:'Flashlight',category:'utility',slot:'utility',
  massKg:.22,bulk:0,capability:'light',description:'Handheld light for empty hands or an equipped sidearm; stows for long guns and actions requiring both hands. Compatible fitted helmet rail supports hands-free mounting.'},
 'utility-web-light':{id:'utility-web-light',name:'Webbing Flashlight',category:'utility',slot:'utility',
  massKg:.32,bulk:1,capability:'light',description:'Right-angle flashlight carried on chest webbing. Hands-free illumination follows body facing.'},
 'utility-ir':{id:'utility-ir',name:'IR Illuminator',category:'utility',slot:'utility',massKg:.28,bulk:1,capability:'light',description:'Game-only infrared illumination: improves compatible active night vision; no visible light for unaided observers. Occupies the utility slot.'},
 'utility-radio':{id:'utility-radio',name:'Team Radio',category:'utility',slot:'utility',
  massKg:.48,bulk:1,capability:'radio',description:'Equipment representation only; no distinct radio gameplay capability is established.'},
 'utility-camera':{id:'utility-camera',name:'Inspection Camera',category:'utility',slot:'utility',
  massKg:.5,bulk:1,capability:'observation',description:'Reusable game inspection tool; records a limited authored space clue, not live sight.'},
 'utility-breach':{id:'utility-breach',name:'Breaching Ram',category:'utility',slot:'utility',
  massKg:2.2,bulk:3,capability:'breach',description:'Heavy mechanical interaction with compatible game doors; leaves persistent latch damage.'},
 'utility-pry':{id:'utility-pry',name:'Pry Bar',category:'utility',slot:'utility',
  massKg:1.6,bulk:2,capability:'breach',description:'Alternative mechanical entry interaction; damage accumulates until the game latch fails.'},
 'utility-cutter':{id:'utility-cutter',name:'Bolt Cutters',category:'utility',slot:'utility',
  massKg:1.9,bulk:2,capability:'breach',description:'Specialized interaction for compatible gate and mesh objects.'},
 'utility-wedge':{id:'utility-wedge',name:'Door Wedges',category:'utility',slot:'utility',
  massKg:.28,bulk:1,capability:'breach',description:'Reusable wedges for suitable hinged doors.'},
};
export const LOADOUT_SLOTS:readonly Exclude<EquipmentSlot,'secondary'>[]=[
 'primary','head','armor','rig','belt','backpack','top','legs','hands','feet','medical','tactical','utility'
];
export const DEFAULT_EQUIPMENT:Readonly<Record<Exclude<EquipmentSlot,'secondary'>,string>>={
 primary:'primary-carbine',head:'head-helmet',armor:'armor-soft',rig:'rig-light',
 belt:'belt-standard',backpack:'backpack-day',top:'top-uniform',
 legs:'legs-field',hands:'hands-gloves',feet:'feet-boots',
 medical:'medical-basic',tactical:'tactical-flash',utility:'utility-radio'
};
export const itemDefinition=(id:string):EquipmentDefinition|undefined=>EQUIPMENT_CATALOG[id];
export const itemsForSlot=(slot:EquipmentSlot):EquipmentDefinition[]=>
 Object.values(EQUIPMENT_CATALOG).filter(item=>item.slot===slot&&item.id!=='primary-none');
export const validEquipmentChoice=(slot:EquipmentSlot,id:string)=>
 EQUIPMENT_CATALOG[id]?.slot===slot;
export const equipmentMass=(ids:readonly string[]):number=>ids.reduce((sum,id)=>
 sum+(EQUIPMENT_CATALOG[id]?.massKg??0),0);
