/** Fictional match-balance values. Distances are Fieldwork map units; no
 * physical measurements, load data or real-world predictions are used. */
import type {Weapon} from './breach-combat.ts';
import type {WeaponConfiguration} from './equipment-weapon-assemblies.ts';
import {FAMILY_PARTS,type FamilyLength,type WeaponFamilyPart} from './equipment-weapon-families.ts';

type ImpactProfile=Readonly<{severeChance:number;fadeFrom:number;fadeTo:number}>;
type AmmoProfile=ImpactProfile&Readonly<{label:string}>;
const AMMO={
 'sidearm':{label:'9×19 mm',severeChance:.035,fadeFrom:42,fadeTo:105},
 'light':{label:'5.45×39 mm',severeChance:.15,fadeFrom:85,fadeTo:215},
 'standard':{label:'5.56×45 mm',severeChance:.17,fadeFrom:90,fadeTo:225},
 'intermediate':{label:'7.62×39 mm',severeChance:.25,fadeFrom:78,fadeTo:190},
 'heavy':{label:'7.62×51 mm',severeChance:.35,fadeFrom:115,fadeTo:285},
 'shell':{label:'12 gauge',severeChance:.55,fadeFrom:32,fadeTo:61}
} as const satisfies Record<string,AmmoProfile>;
const FEED_AMMO={
 hk9:'sidearm',ak545:'light',stanag:'standard',hk556:'standard',
 fnc556:'standard',g36poly556:'standard',ak762:'intermediate',
 hk762:'heavy',fal762:'heavy',tube12:'shell'
} as const satisfies Record<NonNullable<WeaponFamilyPart['feed']>,keyof typeof AMMO>;
const BARREL_FALLOFF_SHIFT:Record<FamilyLength,number>={short:-.06,mid:0,long:.06};

function ammoForReceiver(receiver?:string,sidearm=false):AmmoProfile|undefined{
 if(sidearm)return AMMO.sidearm;
 const feed=receiver?FAMILY_PARTS[receiver]?.feed:undefined;
 return feed?AMMO[FEED_AMMO[feed]]:undefined;
}

/** Replay passes the receiver snapshotted at ignition, never current gear. */
export function weaponAmmoLabel(receiver?:string,sidearm=false):string|undefined{
 return ammoForReceiver(receiver,sidearm)?.label;
}

export function weaponImpactProfile(weapon:Weapon,config?:WeaponConfiguration,sidearm=false):ImpactProfile{
 const build=config?.weapon===weapon.id?config.build:undefined;
 const ammo=ammoForReceiver(build?.parts.receiver,sidearm);
 if(!ammo){
  // Keep the old outcomes for class-only actors and unconfigured scenarios.
  const cutoff=weapon.optimalRange*.85;
  return {severeChance:weapon.damage===2 ? .55 : 0,fadeFrom:cutoff,fadeTo:cutoff};
 }
 const length=!sidearm&&build?FAMILY_PARTS[build.parts.barrel]?.length:undefined;
 const shift=length?BARREL_FALLOFF_SHIFT[length]:0;
 if(!shift)return ammo;
 // Same ammo, same close-range outcome. Length only nudges the falloff band.
 return {severeChance:ammo.severeChance,fadeFrom:ammo.fadeFrom*(1+shift),fadeTo:ammo.fadeTo*(1+shift)};
}

export function severeWoundChance(profile:ImpactProfile,range:number):number{
 if(range>=profile.fadeTo)return 0;
 if(range<=profile.fadeFrom)return profile.severeChance;
 return profile.severeChance*(profile.fadeTo-range)/(profile.fadeTo-profile.fadeFrom);
}

/** Fixed rating scale, measured on a close, unarmored combatant. */
export function closeImpactRating(profile:ImpactProfile):number{
 return severeWoundChance(profile,20)/AMMO.shell.severeChance;
}
