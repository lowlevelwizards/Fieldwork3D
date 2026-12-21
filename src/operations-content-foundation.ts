/** Broad fictional conventional force equipment, not national issue or historical claims.
 * IDs resolve through the existing catalogs. Tier 0 means excluded/unclassified.
 * Keep this independent of campaign-state and Dispatch progression. */
import {FAMILY_PRESETS} from './equipment-weapon-families.ts';
import {EQUIPMENT_CATALOG} from './equipment-catalog.ts';
import {WEAPON_ATTACHMENTS} from './equipment-weapon-assemblies.ts';
import {WARDROBE_ITEMS} from './operator-wardrobe-data.ts';
import {HEADWEAR_CAMO_IDS} from './operator-headwear-camo.ts';
import {FACTION_REFERENCES} from './faction-reference-catalog.ts';
import {GLOCK_APPEARANCE_REFERENCES} from './weapons/geometry/glock-family-silhouettes.ts';
import {FIELD_ITEMS} from './equipment-field-inventory.ts';
import {GARMENT_SOLID_COLORS} from './operator-garment-color-policy.ts';
import {IDENTITY_MARKINGS} from './operator-identity-markings.ts';
export type OperationsForce='western'|'eastern';
export type OperationsAffiliation=OperationsForce|'shared';
export type OperationsTier=1|2|3|4|5|6;
export type OperationsContentRow={kind:string;id:string;affiliation:OperationsAffiliation;tier:OperationsTier;note?:string};
const rows:OperationsContentRow[]=[];
function add(kind:string,affiliation:OperationsAffiliation,tier:OperationsTier,ids:readonly string[],note?:string){
 for(const id of ids)rows.push({kind,id,affiliation,tier,...(note?{note}:{})});
}
add('weapon-preset','western',1,['ar-m16a1','ar-m16a2','fal-5000-classic']);
add('weapon-preset','western',2,['fnc-service','hk-g3','hk-g3a3','hk-g3a4','ar-car15','fal-5000','hk-hk33a2','hk-hk33a3']);
add('weapon-preset','western',3,['ar-m4a1','ar-m16a4','ar-c7a2-proxy','g36-service','fal-5061','fal-5063'],'C7A2 is a catalog core approximation');
add('weapon-preset','western',4,['g36-k-dual','g36-c-classic','hk-mp5a2','hk-mp5a3','hk-hk53a3','ar-colt733']);
add('weapon-preset','western',5,['ar-mk18','ar-mk12mod0','g36-ka4','hk-mp5sd2','hk-mp5sd3','hk-mp5k','hk-mp5k-pdw']);
add('weapon-preset','eastern',1,['ak-ak74','ak-akm','ak-akms']);
add('weapon-preset','eastern',2,['ak-aks74','ak-aks74u','ak-rpk74'],'RPK is an existing rifle configuration, not a new support mechanic');
add('weapon-preset','eastern',3,['ak-ak74m','ak-ak103']);
add('weapon-preset','eastern',4,['ak-ak105']);
add('weapon-preset','shared',4,['r870-police-wood','r870-police-synthetic','r870-police-extended'],'Shared imported specialist shotgun');
add('weapon-preset','shared',5,['r870-tactical-magpul','r870-mcs-cqb','r870-mcs-breacher','r870-tac14','hk-mp5a2','hk-mp5a3'],'Shared imported specialist options; actual model names retained');
add('equipment','shared',1,['primary-none','primary-rifle','head-none','head-cap','head-helmet','armor-none','armor-soft','rig-none','rig-light','rig-full','belt-none','belt-light','belt-standard','backpack-none','backpack-field','top-uniform','top-light','legs-field','hands-none','hands-gloves','feet-boots','feet-leather','feet-hiking-boots','medical-none','medical-basic','medical-trauma','backpack-medical','utility-radio','tactical-none','utility-none','utility-light']);
add('equipment','shared',2,['utility-web-light']);
add('equipment','shared',2,['primary-carbine','belt-battle','belt-padded','backpack-day','backpack-expedition','backpack-comms','tactical-smoke']);
add('equipment','shared',3,['armor-carrier','backpack-assault','backpack-hydration','tactical-flash','utility-wedge']);
add('equipment','shared',4,['primary-smg','primary-shotgun','backpack-panel','utility-breach','utility-pry','utility-cutter','utility-camera']);
add('equipment','shared',5,['utility-nvg','utility-ir']);
add('secondary-model','shared',2,['glock-g19-gen3','glock-g26'],'Imported shared sidearm; no PM model in live secondary catalog');
add('secondary-model','shared',4,['glock-g19x']);
add('secondary-model','shared',5,['glock-g19-gen5-mos']);
add('attachment','shared',1,['optic-irons','optic-mount-none','muzzle-bare','foregrip-none','stock-standard','light-none','laser-none','sling-none','sling-traditional','muzzle-hider']);
add('attachment','shared',3,['optic-reflex','light-compact','sling-two-point','sling-single-point','foregrip-handstop','foregrip-vertical','stock-compact','muzzle-brake']);
add('attachment','western',3,['optic-g36-integrated','optic-g36-single','optic-hk-claw']);
add('attachment','eastern',3,['optic-kashtan-ak','optic-ak-side-picatinny']);
add('attachment','eastern',4,['optic-kashtan-p']);
add('attachment','shared',4,['optic-magnified','stock-extended','laser-red','laser-green']);
add('attachment','shared',5,['muzzle-suppressor']);
add('attachment','shared',6,['laser-ir']);
add('field','shared',1,['zip-tie'],'Legacy inventory identifier; not a purchasable capability');
add('field','shared',2,['smoke']);
add('field','shared',3,['flashbang','wedge','frag']);
add('field','shared',4,['door-charge']);
add('field','shared',5,['chem-light']);
add('night-vision','shared',5,['monocular']);
add('night-vision','shared',6,['dual-tube']);
add('shield','shared',5,['shield']);
add('wardrobe-style','shared',1,['bare','patrol-cap','beanie','boonie','beret','face-none','balaclava-one','balaclava-three','balaclava-open','gaiter','shemagh','bandana','eyes-none','glasses-standard','glasses-aviator','goggles-field','goggles-retro','comms-none','bdu-shirt','bdu-trousers','armor-bare','soft-flak','no-rig','field-webbing','no-belt','plain-belt','duty-belt','no-pack','field-pack','medic-pack','gloves-none','gloves-field','knee-none','wrist-none','watch']);
add('wardrobe-style','western',1,['pasgt','m1-steel','alice-lc2','m1956-lce','smock-jacket']);
add('wardrobe-style','eastern',1,['soviet-steel','ddr-m56','chicom-rig','gorka-jacket','gorka-trousers','pasgt']);
add('wardrobe-style','shared',2,['soft-slick','soft-vest','light-rig','lbv','day-pack','rucksack','comms-pack','battle-belt','padded-belt','radio-hook','glasses-wrap','glasses-shield','half-mask']);
add('wardrobe-style','shared',3,['ach','acu-shirt','acu-trousers','plate-legacy','plate-standard','full-chest','split-front','chest-placard','assault-pack','hydration','passive-defenders','knee-hard']);
add('wardrobe-style','shared',4,['mich-2002','plate-heavy','plate-slick','combat-shirt','goggles-low','active-comms','respirator-half','gas-gp5','gas-m17','gas-m40','admin-pack']);
add('wardrobe-style','shared',5,['mich-2001','plate-jpc','micro-rig','gas-m50','wrist-nav']);
add('reference','western',1,['us-army-m81-1990','us-desert-1991','british-dpm-1995','bundeswehr-flecktarn-2000','belgian-jigsaw-1995','greek-lizard-1990','norwegian-m98-2005','swedish-m90-2000','french-cce-2005','us-army-erdl-1970']);
add('reference','eastern',1,['nva-strichtarn-1980','russian-flora-2000','russian-gorka-leto-2010','polish-pantera-2010']);
add('reference','western',3,['us-army-ocp-2019','us-army-ucp-2010','us-army-dcu-2003','usmc-woodland-2005','usmc-desert-2010','british-mtp-2015','bundeswehr-tropentarn-2010','canada-cadpat-tw-2012','finnish-m05-2015','italian-vegetato-2015']);
add('reference','eastern',3,['russian-emr-2015','ukraine-mm14-2022','pla-xingkong-2021']);
add('reference','western',5,['us-navy-aor1-2014']);
add('camouflage','eastern',1,['russian-flora','russian-emr','east-german-strichtarn','ukrainian-mm14','pla-xingkong','polish-pantera','ss-leto','berezka','spectre-skwo','russian-izlom','urban-kamysh','russian-vsr93']);
add('camouflage','western',1,['m81-woodland','three-color-desert','six-color-desert','erdl-lowland','woodland-dpm','flecktarn','desert-tropentarn','woodland-marpat','desert-marpat','ucp','scorpion-w2','british-mtp','swedish-m90','belgian-jigsaw','french-cce','cadpat-tw','australian-dpcu','italian-vegetato','finnish-m05','norwegian-m98','greek-lizard','swiss-taz90','british-desert-dpm','cadpat-ar','usaf-abu','aor1','aor2']);
for(const id of HEADWEAR_CAMO_IDS)if(!rows.some(r=>r.kind==='camouflage'&&r.id===id))add('camouflage','shared',1,[id],'Unrestricted cosmetic print');
for(const item of WARDROBE_ITEMS)if(item.slot==='footwear')add('wardrobe-style','shared',1,[item.id]);
add('solid-color','shared',1,Object.keys(GARMENT_SOLID_COLORS),'Cosmetic; compatibility remains with the wardrobe resolver');
add('identity-marking','shared',1,IDENTITY_MARKINGS.filter(m=>m.kind==='field-band').map(m=>m.id));
export const OPERATIONS_CONTENT:readonly OperationsContentRow[]=Object.freeze(rows);
const catalogGroups:readonly (readonly [string,readonly string[]])[]=[
 ['weapon-preset',FAMILY_PRESETS.map(x=>x.id)],['equipment',Object.keys(EQUIPMENT_CATALOG)],
 ['attachment',Object.keys(WEAPON_ATTACHMENTS)],['wardrobe-style',WARDROBE_ITEMS.map(x=>x.id)],
 ['reference',FACTION_REFERENCES.map(x=>x.id)],['camouflage',HEADWEAR_CAMO_IDS],
 ['secondary-model',GLOCK_APPEARANCE_REFERENCES.map(x=>x.id)],['field',Object.keys(FIELD_ITEMS)],
 ['solid-color',Object.keys(GARMENT_SOLID_COLORS)],['identity-marking',IDENTITY_MARKINGS.map(x=>x.id)],
 ['night-vision',['monocular','dual-tube']],['shield',['shield']]
];
const known=new Map(catalogGroups.map(([kind,ids])=>[kind,new Set(ids)]));
const tierIndex:Record<OperationsForce,Map<string,OperationsTier>>={western:new Map(),eastern:new Map()};
for(const row of rows){
 if(!known.get(row.kind)?.has(row.id))continue;
 const key=row.kind+':'+row.id;
 for(const force of ['western','eastern'] as const){
  if(row.affiliation!==force&&row.affiliation!=='shared')continue;
  const map=tierIndex[force],prior=map.get(key);
  if(prior===undefined||row.tier<prior)map.set(key,row.tier);
 }
}
export function operationsContentTier(force:OperationsForce,kind:string,id:string):OperationsTier|undefined{
 return tierIndex[force].get(kind+':'+id);
}
/** Classify the entire actual catalog, including unassessed rows; never silently authorize unknown assets. */
export function operationsContentAudit(){
 return catalogGroups.flatMap(([kind,ids])=>[...new Set(ids)].map(id=>({kind,id,western:operationsContentTier('western',kind,id)??null,eastern:operationsContentTier('eastern',kind,id)??null,notes:[...new Set(rows.filter(r=>r.kind===kind&&r.id===id&&r.note).map(r=>r.note!))]})));
}
export function operationsUnknownPolicyIds(){return rows.filter(r=>!known.get(r.kind)?.has(r.id));
}
