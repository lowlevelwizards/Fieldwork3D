/** EB13. Fictional game equipment pools, independent of experience rank.
 * Uses authored Arsenal assets and existing physical inventory slots. */
import type {AiGroupKind} from './breach-ai-group-profiles.ts';
import {solidChoicesFor,type GarmentSolidId} from './operator-garment-color-policy.ts';
import {validOrganizationMembership,type OppositionOrganizationId} from './opposition-organizations.ts';
import type {HeadwearCamoId} from './operator-headwear-camo.ts';
export type EnemyOutfitProfile={
 weapons:readonly string[]; tops:readonly string[]; trousers:readonly string[];
 headwear:readonly string[]; armorStyle:string;rigStyle:string;
 belt:string;pack:string;topColors:readonly GarmentSolidId[];
 trouserColors:readonly GarmentSolidId[]; coherent:boolean;
};
export const ENEMY_OUTFIT_PROFILES:Readonly<Record<AiGroupKind,EnemyOutfitProfile>>={
 opportunists:{weapons:['r870-police-wood','ak-akm','fal-5000-classic'],tops:['t-shirt','button-up-shirt','tank-top','hoodie'],trousers:['jeans','civilian-cargo','track-pants'],headwear:['bare','beanie'],armorStyle:'armor-bare',rigStyle:'no-rig',belt:'plain-belt',pack:'no-pack',topColors:['muted-blue','rust','off-white','charcoal'],trouserColors:['navy','charcoal','khaki'],coherent:false},
 'organised-criminals':{weapons:['hk-mp5a3','ak-akms','r870-police-synthetic','ar-car15'],tops:['button-up-shirt','t-shirt','hoodie','casual-jacket'],trousers:['jeans','civilian-cargo','track-pants'],headwear:['bare','beanie'],armorStyle:'soft-slick',rigStyle:'micro-rig',belt:'plain-belt',pack:'no-pack',topColors:['charcoal','black','navy','slate'],trouserColors:['navy','charcoal','khaki'],coherent:false},
 'armed-irregulars':{weapons:['ak-akm','ak-ak74','fal-5000','fnc-service'],tops:['bdu-shirt','button-up-shirt','gorka-jacket'],trousers:['bdu-trousers','gorka-trousers','civilian-cargo'],headwear:['bare','patrol-cap','soviet-steel'],armorStyle:'soft-flak',rigStyle:'chicom-rig',belt:'plain-belt',pack:'no-pack',topColors:['olive-drab','khaki','brown','forest-green'],trouserColors:['olive-drab','khaki','brown'],coherent:false},
 security:{weapons:['hk-mp5a2','r870-police-synthetic','ar-car15'],tops:['polo-shirt'],trousers:['civilian-cargo'],headwear:['bare','patrol-cap'],armorStyle:'soft-vest',rigStyle:'no-rig',belt:'duty-belt',pack:'no-pack',topColors:['navy','charcoal'],trouserColors:['charcoal','navy'],coherent:true},
 'regular-force':{weapons:['ak-ak74m','ar-m16a4','g36-service','fnc-service'],tops:['acu-shirt'],trousers:['acu-trousers'],headwear:['ach'],armorStyle:'plate-standard',rigStyle:'field-webbing',belt:'battle-belt',pack:'day-pack',topColors:['olive-drab','ranger-green','khaki'],trouserColors:['olive-drab','ranger-green','khaki'],coherent:true},
 specialists:{weapons:['ar-m4a1','g36-k-dual','hk-mp5a3'],tops:['combat-shirt'],trousers:['acu-trousers'],headwear:['mich-2001'],armorStyle:'plate-jpc',rigStyle:'chest-placard',belt:'battle-belt',pack:'no-pack',topColors:['ranger-green','charcoal','khaki'],trouserColors:['ranger-green','charcoal','khaki'],coherent:true},
 fugitives:{weapons:['r870-police-wood','ak-aks74u','hk-mp5k'],tops:['t-shirt','hoodie','casual-jacket'],trousers:['jeans','track-pants','civilian-cargo'],headwear:['bare','beanie'],armorStyle:'armor-bare',rigStyle:'no-rig',belt:'plain-belt',pack:'day-pack',topColors:['charcoal','muted-blue','brown','navy'],trouserColors:['navy','charcoal','khaki'],coherent:false}
};
/** Career art options retain the existing equipment family and group identity.
 * These are existing wardrobe items, not a new gear catalog. */
export const ENEMY_CAREER_HEADWEAR:Readonly<Record<AiGroupKind,readonly string[]>>={
 opportunists:['bare','beanie','patrol-cap'],
 'organised-criminals':['bare','beanie','patrol-cap'],
 'armed-irregulars':['bare','patrol-cap','boonie','soviet-steel','ddr-m56'],
 security:['bare','patrol-cap','beret'],
 'regular-force':['ach','pasgt'],
 specialists:['mich-2001','mich-2002'],
 fugitives:['bare','beanie','patrol-cap']
};
export const ENEMY_FACEWEAR:Readonly<Record<AiGroupKind,readonly string[]>>={
 opportunists:['face-none','face-none','face-none','bandana','gaiter'],
 'organised-criminals':['face-none','face-none','balaclava-one','balaclava-three','gaiter','bandana'],
 'armed-irregulars':['face-none','face-none','shemagh','shemagh','bandana','balaclava-open'],
 security:['face-none','face-none','face-none','gaiter'],
 'regular-force':['face-none','face-none','face-none','gaiter','shemagh'],
 specialists:['face-none','face-none','balaclava-one','gaiter','half-mask'],
 fugitives:['face-none','face-none','bandana','gaiter','balaclava-open']
};
export const ENEMY_CAREER_ARMOR:Readonly<Partial<Record<AiGroupKind,readonly string[]>>>={
 'organised-criminals':['soft-slick','soft-vest'],
 'armed-irregulars':['soft-flak','soft-vest'],
 'regular-force':['plate-standard','plate-legacy'],
 specialists:['plate-jpc','plate-slick','plate-standard']
};
export const ENEMY_CAREER_RIG:Readonly<Partial<Record<AiGroupKind,readonly string[]>>>={
 'organised-criminals':['micro-rig','light-rig'],
 'armed-irregulars':['chicom-rig','light-rig','bandolier'],
 'regular-force':['field-webbing','alice-lc2','lbv','full-chest'],
 specialists:['chest-placard','micro-rig']
};
export function outfitRoll(seed:number,key:string,channel:string):number{
 let h=(seed^2166136261)>>>0;
 for(const ch of key+'/'+channel)h=Math.imul(h^ch.charCodeAt(0),16777619)>>>0;
 h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;
 return (h>>>0)/4294967296;
}
export function outfitPick<T>(items:readonly T[],seed:number,key:string,channel:string):T{
 return items[Math.floor(outfitRoll(seed,key,channel)*items.length)]!;
}

/** Generated-career wardrobe detail, independent of experience and behavior. */
export function enemySlingForProfile(kind:AiGroupKind,seed:number,person:string){
 const probability:Record<AiGroupKind,number>={opportunists:0,fugitives:0,'organised-criminals':.25,'armed-irregulars':.35,security:.5,'regular-force':.85,specialists:.85};
 return outfitRoll(seed,person,'sling')<probability[kind]?'sling-two-point':'sling-none';
}

/** H5 art direction only: shared textile preferences reference existing
 * swatches. No gear stats, visibility, damage, or AI behavior are modified. */
type OrganizationPalette={uniform?:HeadwearCamoId;top:readonly GarmentSolidId[];trousers:readonly GarmentSolidId[]};
export const ORGANIZATION_PALETTES:Readonly<Record<OppositionOrganizationId,OrganizationPalette>>={
 'ops-west-meridian':{uniform:'scorpion-w2',top:['olive-drab','forest-green'],trousers:['olive-drab','khaki']},
 'ops-west-cobalt':{uniform:'british-mtp',top:['khaki','coyote'],trousers:['khaki','sand']},
 'ops-east-ironwood':{uniform:'polish-pantera',top:['olive-drab','field-green'],trousers:['olive-drab','brown']},
 'ops-east-slate':{uniform:'russian-emr',top:['slate','forest-green'],trousers:['slate','forest-green']},
 'ops-irregular-harbor':{top:['navy','slate','olive-drab'],trousers:['charcoal','navy','olive-drab']},
 'ops-irregular-crosswind':{top:['brown','khaki','forest-green'],trousers:['khaki','brown','olive-drab']},
 'dispatch-ash':{top:['charcoal','slate'],trousers:['charcoal','slate']},
 'dispatch-cinder':{top:['navy','rust','brown'],trousers:['navy','khaki']},
 'survival-cedar':{top:['forest-green','olive-drab'],trousers:['olive-drab','brown']},
 'survival-flint':{top:['charcoal','khaki','slate'],trousers:['slate','khaki']}
};
export function organizationPalette(id:unknown,kind:AiGroupKind):OrganizationPalette|undefined{
 return validOrganizationMembership(id,kind)?ORGANIZATION_PALETTES[id]:undefined;
}
/** Compatible preferred colors only; a missing match preserves the existing
 * group issue rather than coercing a garment or overriding physical kit. */
export function organizationSolid(palette:OrganizationPalette|undefined,channel:'top'|'trousers',
 outfit:{top:string;trousers:string},seed:number,person:string):GarmentSolidId|undefined{
 if(!palette)return undefined;
 const choices=palette[channel].filter(c=>solidChoicesFor(channel,outfit).includes(c));
 return choices.length?outfitPick(choices,seed,person,'organization-'+channel):undefined;
}
