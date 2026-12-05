/** Read-only catalog and action census. Explicitly not a semantic coverage verdict. */
import {readFileSync} from 'node:fs';
import {EQUIPMENT_CATALOG} from '../../src/equipment-catalog.ts';
import {FIELD_ITEMS} from '../../src/equipment-field-inventory.ts';
import {equipmentUtilityPolicy,fieldEquipmentPolicy} from '../../src/equipment-utility-policy.ts';
import {MEDICAL_SUPPLY_DEFINITIONS} from '../../src/equipment-medical-supplies.ts';
import {SHIELD_PROFILES} from '../../src/equipment-shields.ts';
import {EQUIPMENT_ROLE_RECIPES} from '../../src/equipment-role-recipes.ts';
import {OPERATION_KINDS} from '../../src/breach-operations.ts';
import {CAMPAIGN_TEMPLATE_IDS} from '../../src/campaign-rules.ts';
import {declaredActionTypes,declaredMethodTypes,observedContextActions,R60_ORDER_OWNERS,R60_INTERACTIONS} from './r6-0-tactical-action-audit.mjs';
const source=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
export function featureCensus(){
 const plan=source('src/breach-plan.ts');
 const declarations=declaredActionTypes(plan);
 const methods=declaredMethodTypes(plan,source('src/breach-entry-tools.ts'));
 const contextFiles=['src/ui/context-actions.ts','src/ui/tactical-palette-controller.ts','src/breach-tactical-context-command.ts','src/ui/tactical-hud-controller.ts'];
 const commands=[...new Set(contextFiles.flatMap(path=>observedContextActions(source(path))))].sort();
 return {catalog:Object.values(EQUIPMENT_CATALOG).map(item=>({id:item.id,slot:item.slot,name:item.name,...equipmentUtilityPolicy(item.id)})),
  fields:Object.values(FIELD_ITEMS).map(item=>({id:item.id,usable:item.usable,...fieldEquipmentPolicy(item.id)})),
  independent:{shields:Object.keys(SHIELD_PROFILES),medical:Object.keys(MEDICAL_SUPPLY_DEFINITIONS),roles:Object.keys(EQUIPMENT_ROLE_RECIPES),
   abilities:['restrain','voice'],devices:['night-vision','fitted-weapon-light'],outOfBand:['optional-intel','handover','withdrawal','individual-extraction','automatic-door-traversal','replay','render-recovery']},
  orders:declarations.kinds.map(id=>({id,owner:R60_ORDER_OWNERS[id]??null})),
  interactions:declarations.interactions.map(id=>({id,owner:R60_INTERACTIONS[id]??null})),
  methods,commands,contextFiles,missions:[...OPERATION_KINDS],campaignTemplates:[...CAMPAIGN_TEMPLATE_IDS],
  limitations:['Context lexemes include dynamic prefixes, not all parameter combinations.','Independent devices and out-of-band paths require separate runtime witnesses.','Source census is not an executed action inventory.']};
}
