/** Seven player-facing ratings on one fixed scale. These are projections of
 * the game's values; they never feed the combat simulation. */
import {BALLISTICS,type BallisticProfile} from '../breach-ballistics.ts';
import {WEAPONS,type Weapon} from '../breach-combat.ts';
import {reloadDuration} from '../breach-magazines.ts';
import {GAMEPLAY_WEAPON_ROLES} from '../equipment-gameplay-role.ts';
import {resolveWeaponAssembly,type WeaponConfiguration} from '../equipment-weapon-assemblies.ts';
import {FAMILY_PARTS} from '../equipment-weapon-families.ts';
import {sightAcquisitionScale,sightSpreadScale,weaponHandlingModifiers} from '../equipment-weapon-handling.ts';
import {SECONDARY_CAPACITY} from '../secondary-equipment.ts';
import {GLOCK_9MM_BALLISTICS,GLOCK_9MM_WEAPON} from '../secondary-ballistics.ts';
import type {GlockAppearanceId} from '../weapons/geometry/glock-family-silhouettes.ts';
import {arsenalRecipeToLegacy,type ArsenalRecipeV2} from './recipes.ts';
import {liveMagazineCapacity} from './live-magazine-capacity.ts';

export const WEAPON_RATING_LABELS={
 damage:'Damage',recoil:'Recoil Control',handling:'Handling',range:'Range',
 mobility:'Maneuverability',tempo:'Fire Rate',reload:'Reload Speed'
} as const;
export type WeaponRatingId=keyof typeof WEAPON_RATING_LABELS;
export type WeaponRating=Readonly<{id:WeaponRatingId;label:string;pips:number;hint:string}>;
export type WeaponRatings=Readonly<{rows:readonly WeaponRating[];ammo:string;capacity:string;
 role:string;tradeoff:string;shotNoise:string;penetration:string}>;
const unit=(n:number)=>Math.max(0,Math.min(1,n));
const normalized=(v:number,low:number,high:number)=>unit((v-low)/(high-low));
const rating=(id:WeaponRatingId,v:number,hint:string):WeaponRating=>
 ({id,label:WEAPON_RATING_LABELS[id],pips:1+Math.round(unit(v)*4),hint});

function project(w:Weapon,b:BallisticProfile,m:ReturnType<typeof weaponHandlingModifiers>,
 length:number,capacity:number,ammo:string,role:string,tradeoff:string,pistol=false):WeaponRatings{
 const shell=w.id==='shotgun';
 const recoil=b.recover*m.recovery/(b.recoilKick*m.recoilKick);
 const reach=.7*normalized(w.optimalRange,55,260)+
   .3*(1-normalized(b.adsSpread*sightSpreadScale(m,'ads',220),.021,.085));
 const swing=.55*normalized(b.turnSpeed*m.turn,4.6,9.2)+.45*(1-normalized(length,13,43));
 const reload=reloadDuration(w.reload,1,shell?'shells':'emergency',1)*m.manipulation;
 const noise=w.noise*m.noise;
 return {role,tradeoff,ammo,capacity:capacity+(shell?' shells':' rounds'),
  shotNoise:noise<310?'Quiet':noise<425?'Moderate':'Loud',
  penetration:w.penetration<.12?'Low':w.penetration<.40?'Medium':'High',
  rows:[
   rating('damage',normalized(w.damage,.65,2.10),'Relative impact on an unarmored target at close range.'),
   rating('recoil',normalized(recoil,2,8.5),'Ability to stay on target through successive shots.'),
   rating('handling',1-normalized(w.acquisition*sightAcquisitionScale(m,75),.17,.57),'How quickly this build comes onto a nearby target.'),
   rating('range',reach,'Effective sighted reach, not a hard maximum distance.'),
   rating('mobility',swing,'Swing speed and space needed around the weapon.'),
   rating('tempo',1-normalized(w.interval,.20,.72),'Base firing cadence. Skill, conditions and group rhythm change the actual rate.'),
   rating('reload',1-normalized(reload,.8,2.45),shell?
    'Per shell: neutral timing for inserting one shell; full top-up takes longer.':
    (pistol?'Neutral magazine swap; carry position can change the time.':
      'Neutral empty-magazine reload; skill, injuries and gear access change the timing.'))
  ]};
}

/** Label from the authored receiver feed, not the mounted magazine artwork. */
const AMMO={
 stanag:'5.56 mm',ak762:'7.62×39 mm',ak545:'5.45 mm',hk762:'7.62×51 mm',
 hk556:'5.56 mm',hk9:'9 mm',fal762:'7.62×51 mm',fnc556:'5.56 mm',
 g36poly556:'5.56 mm',tube12:'12 gauge'
} as const;
const roleNames={carbine:'Versatile',smg:'Close-range',rifle:'Long-range',shotgun:'Close-range specialist'};
export function weaponRatingsForConfiguration(config:WeaponConfiguration):WeaponRatings{
 const a=resolveWeaponAssembly(config);
 const build=a.configuration.build;
 const feed=build?FAMILY_PARTS[build.parts.receiver]?.feed:undefined;
 const w=a.weapon;
 return project(WEAPONS[w],BALLISTICS[w],weaponHandlingModifiers(config),
  (a.muzzleX-a.stockX)*a.lengthScale,liveMagazineCapacity(w,config),
  feed?AMMO[feed]:w==='shotgun'?'12 gauge':'Standard issue',
  roleNames[w],GAMEPLAY_WEAPON_ROLES[w].tradeoff);
}
export function weaponRatingsForRecipe(recipe:ArsenalRecipeV2){
 const config=arsenalRecipeToLegacy(recipe);
 return config?weaponRatingsForConfiguration(config):null;
}
export function sidearmWeaponRatings(model:GlockAppearanceId):WeaponRatings{
 // Sidearm appearances share one simulation profile; issued capacity is model-specific.
 return project(GLOCK_9MM_WEAPON,GLOCK_9MM_BALLISTICS,weaponHandlingModifiers(),13,
  SECONDARY_CAPACITY[model],'9 mm','Sidearm','Fast to bring up, limited sighted reach',true);
}
