import {factoryGlockRecipe,readGlockRecipe} from '../../arsenal/glock-saved-builds.ts';
import {isGlockAppearanceId} from '../../weapons/geometry/glock-family-silhouettes.ts';
import {hasIssuedPrimary} from '../../equipment-loadouts.ts';
import type {CampaignOperator} from '../../campaign-state.ts';
import type {OperatorThumbnailTarget,EquipmentThumbnailTarget} from '../../equipment-preview.ts';
import {FIELD_ITEMS,type FieldItemId} from '../../equipment-field-inventory.ts';
import {itemDefinition} from '../../equipment-catalog.ts';
import {familyPreset} from '../../equipment-weapon-families.ts';
import {initialWeaponConfiguration,readWeaponConfiguration,WEAPON_ATTACHMENTS,setWeaponAttachment} from '../../equipment-weapon-assemblies.ts';

export const targetFor=(p:CampaignOperator,full:boolean):OperatorThumbnailTarget=>({kind:'operator',...(full?{campaignFull:true as const}:{portrait:true as const}),
 weapon:p.weapon,appearanceSeed:p.appearanceSeed,equipment:p.loadout,
 weaponConfiguration:p.weaponConfiguration,wardrobe:p.wardrobe,magazines:p.magazines??[]});

/** Pure resolution; unknown assets cannot masquerade as operator portraits. */
export function resolveCampaignPortraitTarget(person:CampaignOperator,request:{campaignAsset?:string;campaignSecondaryRecipe?:string;campaignPortraitFrame?:string}):EquipmentThumbnailTarget|null{
 const asset=request.campaignAsset;
   let target:EquipmentThumbnailTarget;
   if(asset==='ammo')target={kind:'magazine'};
   else if(asset==='medical')target={kind:'medical'};
   else if(asset==='flash')target={kind:'field',id:'flashbang'};
   else if(asset==='wedges')target={kind:'gear',slot:'utility',itemId:'utility-wedge'};
   else if(asset?.startsWith('field:')){const id=asset.slice(6) as FieldItemId;if(!FIELD_ITEMS[id])return null;target={kind:'field',id};}
   else if(asset?.startsWith('gear:')){
    const item=itemDefinition(asset.slice(5));if(!item||item.slot==='secondary')return null;
    target={kind:'gear',slot:item.slot,itemId:item.id};
   }else if(asset?.startsWith('sidearm:')){
    const id=asset.slice(8);if(!isGlockAppearanceId(id))return null;
    let recipe=factoryGlockRecipe(id);
    if(request.campaignSecondaryRecipe){try{const candidate=readGlockRecipe(JSON.parse(request.campaignSecondaryRecipe));if(candidate?.model===id)recipe=candidate;}catch{/* fallback to factory preview */}}
    target={kind:'gear',slot:'primary',itemId:'primary-none',secondaryPreview:recipe};
   }else if(asset?.startsWith('attachment:')){
    const part=WEAPON_ATTACHMENTS[asset.slice(11)];if(!part||!hasIssuedPrimary(person.loadout))return null;
    target={kind:'gear',slot:'primary',itemId:'primary-'+person.weapon,weaponConfiguration:setWeaponAttachment(person.weaponConfiguration,part.slot,part.id)};
   }else if(asset==='issued-primary'){
    if(!hasIssuedPrimary(person.loadout))return null;
    target={kind:'gear',slot:'primary',itemId:'primary-'+person.weapon,weaponConfiguration:person.weaponConfiguration};
   }else if(asset?.startsWith('weapon:')){
    const preset=familyPreset(asset.slice(7));if(!preset)return null;
    target={kind:'gear',slot:'primary',itemId:'primary-'+preset.weapon,
     weaponConfiguration:readWeaponConfiguration({...initialWeaponConfiguration(preset.weapon),
      build:{family:preset.family,parts:preset.parts}},preset.weapon)};
   }else if(!asset)target=targetFor(person,request.campaignPortraitFrame==='full');else return null;

 return target;
}
