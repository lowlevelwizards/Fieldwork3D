/** Read-only audit of actual catalog IDs and standard issue. Run with Node 22+. */
import {operationsContentAudit,operationsUnknownPolicyIds} from '../src/operations-content-foundation.ts';
import {newOperationsCampaign,campaignCatalogWeaponPrice} from '../src/campaign-state.ts';
import {FAMILY_PRESETS} from '../src/equipment-weapon-families.ts';
import {EQUIPMENT_CATALOG} from '../src/equipment-catalog.ts';
import {WEAPON_ATTACHMENTS} from '../src/equipment-weapon-assemblies.ts';
import {attachmentPrice} from '../src/equipment-weapon-inventory.ts';
import {gearPrice} from '../src/campaign-gear-economy.ts';
import {WARDROBE_ITEMS} from '../src/operator-wardrobe-data.ts';
import {FACTION_REFERENCES} from '../src/faction-reference-catalog.ts';
import {GLOCK_APPEARANCE_REFERENCES} from '../src/weapons/geometry/glock-family-silhouettes.ts';
import {FIELD_ITEMS} from '../src/equipment-field-inventory.ts';
import {GARMENT_SOLID_COLORS} from '../src/operator-garment-color-policy.ts';
import {IDENTITY_MARKINGS} from '../src/operator-identity-markings.ts';
import {matchingFamilyPreset} from '../src/equipment-weapon-families.ts';
import {quoteUnifiedPreparation} from '../src/equipment-unified-preparation.ts';
const entries={
 'weapon-preset':FAMILY_PRESETS,'equipment':Object.values(EQUIPMENT_CATALOG),
 'attachment':Object.values(WEAPON_ATTACHMENTS),'wardrobe-style':WARDROBE_ITEMS,
 'reference':FACTION_REFERENCES,'secondary-model':GLOCK_APPEARANCE_REFERENCES,
 field:Object.values(FIELD_ITEMS),'identity-marking':IDENTITY_MARKINGS,
 'solid-color':Object.entries(GARMENT_SOLID_COLORS).map(([id,x])=>({id,name:x.label}))
};
const campaigns=Object.fromEntries(['western','eastern'].map(force=>[force,newOperationsCampaign(12345,force)]));
const starters=Object.fromEntries(['western','eastern'].map(force=>{
 const c=campaigns[force];
 return [force,c.operators.map(o=>({id:o.id,role:o.background,preset:matchingFamilyPreset(o.weaponConfiguration.build)?.id,slots:o.loadout.slots,wardrobe:o.wardrobe.styles,carryFit:quoteUnifiedPreparation(o,{kind:'refit'}).ok}))];
}));
const rows=operationsContentAudit().map(row=>{
 const {kind,id}=row,record=entries[kind]?.find(x=>x.id===id);
 const price=kind==='weapon-preset'&&record?Object.fromEntries(['western','eastern'].map(force=>[force,row[force]===null?null:campaignCatalogWeaponPrice(campaigns[force],id)])):
  kind==='equipment'?gearPrice(id):kind==='attachment'?attachmentPrice(id):
  kind==='secondary-model'?gearPrice('sidearm:'+id):kind==='night-vision'?gearPrice('nvg:'+id):null;
 const startingIssue=Object.keys(starters).filter(force=>starters[force].some(o=>kind==='weapon-preset'?o.preset===id:kind==='equipment'?Object.values(o.slots).includes(id):kind==='wardrobe-style'?Object.values(o.wardrobe).includes(id):false));
 return {...row,name:record?.name??record?.label??id,startingIssue,basePrice:price,
  compatibility:record?.compatible??record?.onlyWith??record?.slot??null,
  description:record?.description??null,
  status:row.western===null&&row.eastern===null?'excluded or unclassified':'curated'};
});
const unknown=operationsUnknownPolicyIds();
console.log(JSON.stringify({rows,starters,unknown},null,2));
if(unknown.length||Object.values(starters).flat().some(o=>!o.carryFit))process.exitCode=1;
