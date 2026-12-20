import {packTextile,PACK_TEXTILES} from './operator-backpack-textiles.ts';
import {OPERATOR_SOLID_FAMILIES} from './operator-solid-color-families.ts';
/** Authored solid fabric and cuff colors. No runtime sampling of printed
 * camouflage pixels: folds are chosen deliberately for each fabric family.
 * Stored material IDs are cosmetic and never alter equipment eligibility. */
import type {HeadwearCamoId} from './operator-headwear-camo.ts';
import {fabricCamoCompatible,type CamoOutfit,type FabricCamoChannel} from './operator-fabric-camo-policy.ts';
import {isHeadwearCamoId} from './operator-headwear-camo.ts';
import {resolvedTopColorway} from './operator-upper-colorways.ts';
export const GARMENT_SOLID_COLORS={
 'olive-drab':{label:'Olive Drab',hex:OPERATOR_SOLID_FAMILIES['olive-drab']},
 'ranger-green':{label:'Ranger Green',hex:OPERATOR_SOLID_FAMILIES['ranger-green']},
 'forest-green':{label:'Forest Green',hex:OPERATOR_SOLID_FAMILIES['forest-green']},
 'field-green':{label:'Field Green',hex:OPERATOR_SOLID_FAMILIES['field-green']},
 'sage':{label:'Sage',hex:OPERATOR_SOLID_FAMILIES.sage},
 'foliage':{label:'Foliage Gray',hex:OPERATOR_SOLID_FAMILIES.foliage},
 'khaki':{label:'Khaki',hex:OPERATOR_SOLID_FAMILIES.khaki},
 'sand':{label:'Sand',hex:OPERATOR_SOLID_FAMILIES.sand},
 'tan':{label:'Tan',hex:OPERATOR_SOLID_FAMILIES.tan},
 'coyote':{label:'Coyote Brown',hex:OPERATOR_SOLID_FAMILIES.coyote},
 'brown':{label:'Earth Brown',hex:OPERATOR_SOLID_FAMILIES.brown},
 'nutria-brown':{label:'Nutria Brown',hex:OPERATOR_SOLID_FAMILIES['nutria-brown']},
 'slate':{label:'Slate',hex:OPERATOR_SOLID_FAMILIES.slate},
 'charcoal':{label:'Charcoal',hex:OPERATOR_SOLID_FAMILIES.charcoal},
 'black':{label:'Black',hex:OPERATOR_SOLID_FAMILIES.black},
 'off-white':{label:'Off-white',hex:OPERATOR_SOLID_FAMILIES['off-white']},
 'navy':{label:'Deep Navy',hex:0x344654},
 'muted-blue':{label:'Dusty Blue',hex:0x61798a},
 'rust':{label:'Rust Red',hex:0x874e41},
 'burnt-orange':{label:'Burnt Orange',hex:0x9b6847},
 'medical-red':{label:'Medical Red',hex:0xa63e36}
} as const;
export type GarmentSolidId=keyof typeof GARMENT_SOLID_COLORS;
const all:readonly GarmentSolidId[]=[
 'olive-drab','ranger-green','forest-green','field-green','sage',
 'foliage','khaki','sand','tan','coyote','brown','slate',
 'charcoal','black','off-white','nutria-brown',
 'navy','muted-blue','rust','burnt-orange'];
export const CIVILIAN_PACK_SOLIDS=['navy','muted-blue','rust','forest-green','burnt-orange','charcoal','khaki','slate','black'] as const satisfies readonly GarmentSolidId[];
const kit:readonly GarmentSolidId[]=[
 'olive-drab','ranger-green','forest-green','foliage','khaki',
 'sand','tan','coyote','brown','nutria-brown','slate','charcoal','black'];
export const FABRIC_SOLID_CHOICES:Readonly<Record<FabricCamoChannel,readonly GarmentSolidId[]>>={
 top:all,trousers:all,armor:kit,gear:kit,pack:[...new Set([...kit,...CIVILIAN_PACK_SOLIDS,...Object.values(PACK_TEXTILES).flatMap(p=>p.solids)])]
};
/** Independent glove dye palette: never reads shirt print, top solid or
 * auto-matched equipment colors. Existing gloves default to ranger green. */
export const GLOVE_SOLIDS=[
 'black','charcoal','ranger-green','olive-drab','coyote',
 'tan','khaki','brown','navy','slate'
] as const satisfies readonly GarmentSolidId[];
export type GloveSolidId=typeof GLOVE_SOLIDS[number];
export const isGloveSolid=(value:unknown):value is GloveSolidId=>
 typeof value==='string'&&(GLOVE_SOLIDS as readonly string[]).includes(value);
export function isGarmentSolidId(value:unknown):value is GarmentSolidId{
 return typeof value==='string'&&Object.prototype.hasOwnProperty.call(GARMENT_SOLID_COLORS,value);
}
/** Curated civilian shirt colors; no new neon or synthetic military palettes. */
export const CASUAL_SHIRT_SOLIDS:Readonly<Record<string,readonly GarmentSolidId[]>>={
 'hoodie':['charcoal','black','navy','muted-blue','olive-drab','rust','off-white'],
 'casual-jacket':['charcoal','black','navy','slate','khaki','brown','olive-drab'],
 't-shirt':['off-white','black','charcoal','slate','navy','muted-blue',
  'olive-drab','ranger-green','khaki','tan','coyote','rust'],
 'button-up-shirt':['off-white','khaki','sand','nutria-brown','olive-drab','forest-green',
  'ranger-green','brown','slate','navy','muted-blue','rust','burnt-orange'],
 'polo-shirt':['off-white','black','charcoal','navy','muted-blue',
  'ranger-green','forest-green','khaki','tan','rust'],
 'tank-top':['off-white','black','charcoal','slate','olive-drab',
  'ranger-green','tan','coyote','navy']
};
/** Cut-specific solid choices keep civil denim and field textiles distinct. */
export const FIELD_GARMENT_SOLIDS=['olive-drab','ranger-green','forest-green','field-green','sage','foliage','khaki','sand','tan','coyote','brown','nutria-brown','slate','charcoal','black','off-white'] as const satisfies readonly GarmentSolidId[];
export const GORKA_SOLIDS=['khaki','olive-drab','field-green','forest-green','sand','nutria-brown','brown','charcoal'] as const satisfies readonly GarmentSolidId[];
export const TROUSER_SOLIDS:Readonly<Record<string,readonly GarmentSolidId[]>>={
 'bdu-trousers':[...FIELD_GARMENT_SOLIDS,'navy'],'acu-trousers':[...FIELD_GARMENT_SOLIDS,'navy'],'gorka-trousers':GORKA_SOLIDS,
 jeans:['muted-blue','navy','charcoal','black','slate','off-white'],
 'base-shorts':['charcoal','black','navy','khaki','olive-drab'],
 'civilian-cargo':['khaki','sand','tan','olive-drab','ranger-green','brown','slate','charcoal','black','navy'],
 'cargo-shorts':['khaki','sand','tan','olive-drab','ranger-green','brown','slate','charcoal','black','navy'],
 'track-pants':['black','charcoal','slate','navy','muted-blue','forest-green','rust']
};
export function solidChoicesFor(channel:FabricCamoChannel,
 outfit?:{top:string;trousers?:string;packStyle?:string}):readonly GarmentSolidId[]{
 if(channel==='pack'&&outfit?.packStyle)return packTextile(outfit.packStyle).solids;
 if(channel==='trousers'&&outfit?.trousers&&TROUSER_SOLIDS[outfit.trousers])return TROUSER_SOLIDS[outfit.trousers];
 if(channel==='top'&&outfit){if(outfit.top==='gorka-jacket')return GORKA_SOLIDS;if(outfit.top==='base-layer')return ['charcoal','black','navy','olive-drab','off-white'];if(CASUAL_SHIRT_SOLIDS[outfit.top])return CASUAL_SHIRT_SOLIDS[outfit.top];if(outfit.top==='bdu-shirt')return [...FIELD_GARMENT_SOLIDS,'navy'];if(['acu-shirt','combat-shirt','smock-jacket'].includes(outfit.top))return FIELD_GARMENT_SOLIDS;}
 return FABRIC_SOLID_CHOICES[channel];
}
export type ClothingChannel='top'|'trousers';
type ClothingSelection={fabricSolids?:Partial<Record<FabricCamoChannel,GarmentSolidId>>;
 fabricCamo?:Partial<Record<FabricCamoChannel,HeadwearCamoId>>;topColorway?:string};
const garmentDefaults:Readonly<Record<string,GarmentSolidId>>={
 'bdu-shirt':'olive-drab','acu-shirt':'foliage','combat-shirt':'ranger-green',
 'smock-jacket':'olive-drab','base-layer':'charcoal',
 't-shirt':'charcoal','button-up-shirt':'khaki','polo-shirt':'navy',
 'tank-top':'olive-drab','hoodie':'charcoal','casual-jacket':'slate',
 'bdu-trousers':'olive-drab','acu-trousers':'foliage','base-shorts':'charcoal',
 jeans:'muted-blue','civilian-cargo':'khaki','cargo-shorts':'khaki','track-pants':'black'
};
/** Resolve against the current cut, not whatever used this channel last.
 * Invalid save choices are ignored, not destroyed; a compatible cut can still use them. */
export function resolveClothingMaterial(channel:ClothingChannel,outfit:CamoOutfit,w?:ClothingSelection){
 const cut=channel==='top'?outfit.top:outfit.trousers;
 const options=solidChoicesFor(channel,outfit),raw=w?.fabricSolids?.[channel],camo=w?.fabricCamo?.[channel];
 const manual=raw&&options.includes(raw)?raw:null;
 const print=isHeadwearCamoId(camo)&&fabricCamoCompatible(camo,channel,outfit)?camo:null;
 const colorway=!manual&&!print&&(cut==='gorka-jacket'||cut==='button-up-shirt')?
  resolvedTopColorway(cut,w?.topColorway??'standard'):'standard';
 const specialty=!manual&&!print&&(cut==='gorka-jacket'||cut==='gorka-trousers'||colorway!=='standard');
 const preferred=garmentDefaults[cut];
 return {print,manual,colorway,specialty,
  solid:print||specialty?null:manual??(options.includes(preferred)?preferred:options[0]??'olive-drab')};
}
export const sleeveCuffChoices=(outfit:{top:string}):readonly GarmentSolidId[]=>solidChoicesFor('top',outfit).filter(id=>id!=='off-white');
/** Artist-selected functional trim tones, not the average sampled map RGB.
 * Special cases can depart from terrain grouping where real fabric does. */
export const CAMO_CUFF_DEFAULTS:Readonly<Record<HeadwearCamoId,GarmentSolidId>>={
 'm81-woodland':'olive-drab',
 'three-color-desert':'sand',
 'tiger-stripe':'olive-drab',
 ucp:'foliage',
 multicam:'coyote',
 flecktarn:'field-green',
 'woodland-dpm':'olive-drab',
 'swedish-m90':'olive-drab',
 'six-color-desert':'tan',
 'woodland-marpat':'forest-green',
 alpenflage:'field-green',
 'desert-marpat':'coyote',
 'erdl-lowland':'olive-drab',
 'finnish-m05':'forest-green',
 'polish-pantera':'olive-drab',
 'russian-flora':'olive-drab',
 'rhodesian-brushstroke':'khaki',
 'desert-tropentarn':'sand',
 'belgian-jigsaw':'field-green',
 'east-german-strichtarn':'field-green',
 'mitchell-leaf':'olive-drab',
 'splittertarn-31':'field-green',
 'australian-dpcu':'khaki',
 'italian-vegetato':'olive-drab',
 'scorpion-w2':'coyote',
 'russian-emr':'forest-green',
 'pla-xingkong':'field-green',
 'cadpat-tw':'forest-green',
 'british-mtp':'khaki',
 'indian-digital-2022':'khaki',
 'atacs-fg':'ranger-green',
 'ukrainian-mm14':'khaki',
 aor2:'ranger-green',
 'multicam-tropic':'forest-green',
 'atacs-au':'khaki',
 'ss-leto':'olive-drab',
 aor1:'coyote',
 'multicam-arid':'sand',
 'multicam-black':'charcoal','multicam-alpine':'off-white',
 'pencott-greenzone':'forest-green','pencott-badlands':'khaki',
 'desert-night':'sage','kryptek-highlander':'coyote',
 berezka:'olive-drab','spectre-skwo':'ranger-green',
 'russian-izlom':'forest-green','greek-lizard':'olive-drab','urban-kamysh':'slate',
 'jgsdf-type2':'field-green','pencott-metropolis':'charcoal',
 'south-african-s2000':'nutria-brown','kryptek-typhon':'charcoal','norwegian-m98':'olive-drab',
 'french-cce':'olive-drab','russian-vsr93':'olive-drab','swiss-taz90':'field-green',
 'british-desert-dpm':'khaki','south-korean-granite-b':'ranger-green',
 'indonesian-kopassus-flowing-blood':'field-green','cadpat-ar':'coyote','usaf-abu':'sage'
};
export function garmentSolidHex(id:GarmentSolidId):number{
 return GARMENT_SOLID_COLORS[id].hex;
}
export function resolvedCuffSolid(options:{
 print?:HeadwearCamoId|null;solid?:GarmentSolidId|null;
 override?:GarmentSolidId|null;fallback?:GarmentSolidId
}):GarmentSolidId{
 return options.override??(options.print?CAMO_CUFF_DEFAULTS[options.print]:null)??
  options.solid??options.fallback??'olive-drab';
}

/** Automatically selected knit undershirt color for combat shirts.
 * Reference-driven family pairing: woodland -> muted olive, arid -> khaki
 * or coyote, transitional -> neutral tan, urban -> foliage/slate.
 * No random sampling of the preserved camouflage masters. */
export const CAMO_COMBAT_KNIT_DEFAULTS:Readonly<Record<HeadwearCamoId,GarmentSolidId>>={
 ...CAMO_CUFF_DEFAULTS,
 multicam:'khaki',
 'scorpion-w2':'khaki',
 'british-mtp':'khaki',
 'three-color-desert':'khaki',
 'six-color-desert':'tan',
 'desert-marpat':'coyote',
 'desert-tropentarn':'sand',
 'australian-dpcu':'khaki',
 'indian-digital-2022':'khaki',
 'rhodesian-brushstroke':'khaki',
 'woodland-marpat':'olive-drab',
 'russian-emr':'olive-drab',
 'cadpat-tw':'olive-drab',
 'polish-pantera':'ranger-green',
 'pla-xingkong':'sage'
};
export const SOLID_COMBAT_KNIT_DEFAULTS:Readonly<Record<GarmentSolidId,GarmentSolidId>>={
 'olive-drab':'olive-drab','ranger-green':'ranger-green',
 'forest-green':'ranger-green','field-green':'olive-drab',
 sage:'foliage',foliage:'foliage',khaki:'khaki',sand:'sand',tan:'khaki',
 coyote:'coyote',brown:'coyote','nutria-brown':'khaki',slate:'slate',
 charcoal:'charcoal',black:'black','off-white':'off-white',
 navy:'navy','muted-blue':'slate',rust:'brown','burnt-orange':'brown','medical-red':'brown'
};
export function resolvedCombatKnitSolid(options:{
 print?:HeadwearCamoId|null;solid?:GarmentSolidId|null;
 override?:GarmentSolidId|null;fallback?:GarmentSolidId
}):GarmentSolidId{
 return options.override??(options.print?CAMO_COMBAT_KNIT_DEFAULTS[options.print]:null)??
  (options.solid?SOLID_COMBAT_KNIT_DEFAULTS[options.solid]:null)??
  options.fallback??'khaki';
}
