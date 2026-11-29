/** Disposable visual fixture transport. No live owner IDs, rounds, careers or stock. */
import {LOADOUT_SLOTS,validEquipmentChoice} from './equipment-catalog.ts';
import {readEquipmentLoadout,type EquipmentLoadout} from './equipment-loadouts.ts';
import {initialWardrobe,readWardrobe,type WardrobeOptions} from './operator-wardrobe-data.ts';
import {arsenalRecipeFromLegacy,readArsenalRecipe,type ArsenalRecipeV2} from './arsenal/recipes.ts';
import {readGlockRecipe,type GlockRecipe} from './arsenal/glock-saved-builds.ts';
import {initialSecondaryEquipment} from './secondary-equipment.ts';
import {normalizeGlockCustomization} from './weapons/geometry/glock-customization.ts';
import {inspectionPose,type InspectionPoseId} from './operator-inspection-poses.ts';
import type {WeaponId} from './breach-combat.ts';
import type {WeaponConfiguration} from './equipment-weapon-assemblies.ts';
import type {MagazineItem} from './breach-magazines.ts';
export type StudioLabFixture=Readonly<{version:1;weapon:WeaponId;slots:EquipmentLoadout['slots'];wardrobe:WardrobeOptions;
 seed:number;spares:number;held:boolean;pose:InspectionPoseId;primary?:ArsenalRecipeV2;secondary?:GlockRecipe}>;
type Member={weapon:WeaponId;loadout:EquipmentLoadout;wardrobe?:WardrobeOptions;appearanceSeed:number;weaponConfiguration?:WeaponConfiguration;magazines?:readonly MagazineItem[]};
const validWeapon=(w:unknown):w is WeaponId=>w==='carbine'||w==='smg'||w==='rifle'||w==='shotgun';
export function captureStudioLabFixture(m:Member,held:boolean,pose:InspectionPoseId):StudioLabFixture{
 const secondary=m.loadout.secondary;
 const recipe=secondary?.weapon?readGlockRecipe({version:1,model:secondary.weapon,holster:secondary.holster,
  spares:secondary.spareMagazines.map(()=> 'belt'),customization:normalizeGlockCustomization(secondary.weapon,secondary.customization)}):null;
 return {version:1,weapon:m.weapon,slots:{...m.loadout.slots},wardrobe:readWardrobe(m.wardrobe??initialWardrobe()),
  seed:m.appearanceSeed>>>0,spares:Math.min(6,m.magazines?.length??0),held,pose,
  primary:m.weaponConfiguration?arsenalRecipeFromLegacy(m.weaponConfiguration):undefined,secondary:recipe??undefined};
}
export function readStudioLabFixture(raw:unknown):StudioLabFixture|null{
 if(typeof raw==='string'){if(raw.length>24000)return null;try{raw=JSON.parse(raw);}catch{return null;}}
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const f=raw as Partial<StudioLabFixture>,pose=inspectionPose(f.pose);
 if(f.version!==1||!validWeapon(f.weapon)||!f.slots||!f.wardrobe||f.wardrobe.version!==1||!pose||
  !Number.isInteger(f.seed)||f.seed!<0||f.seed!>0xffffffff||!Number.isInteger(f.spares)||f.spares!<0||f.spares!>6||typeof f.held!=='boolean')return null;
 if(LOADOUT_SLOTS.some(slot=>typeof f.slots![slot]!=='string'||!validEquipmentChoice(slot,f.slots![slot]))||f.slots.primary!=='primary-'+f.weapon)return null;
 const primary=f.primary===undefined?undefined:readArsenalRecipe(f.primary);
 if(f.primary!==undefined&&(!primary||primary.weapon!==f.weapon))return null;
 const secondary=f.secondary===undefined?undefined:readGlockRecipe(f.secondary);
 if(f.secondary!==undefined&&!secondary)return null;
 const slots=Object.fromEntries(LOADOUT_SLOTS.map(slot=>[slot,f.slots![slot]])) as EquipmentLoadout['slots'];
 return {version:1,weapon:f.weapon,slots,wardrobe:readWardrobe(f.wardrobe),seed:f.seed!,spares:f.spares!,held:f.held,pose:pose.id,primary,secondary:secondary??undefined};
}
export function studioLabFixtureKit(f:StudioLabFixture):EquipmentLoadout{
 const kit=readEquipmentLoadout({version:1,slots:f.slots},f.weapon,'studio-fixture','unified');
 const s=f.secondary;if(!s)return kit;
 const issued=initialSecondaryEquipment('studio-fixture',s.model,s.holster);
 // Synthetic sample identities are deliberately independent of all real operators.
 return {...kit,secondary:{...issued,loadedRounds:0,customization:s.customization,
  spareMagazines:s.spares.map((_,i)=>({id:'studio-fixture/secondary/'+s.model+'/spare-'+i,rounds:0,location:'belt'}))}};
}
export function studioLabFixtureUrl(f:StudioLabFixture,base:string):URL{
 const url=new URL('./operator-lab.html',base);url.searchParams.set('diagnostics','1');
 url.hash='fixture='+encodeURIComponent(JSON.stringify(f));return url;
}
