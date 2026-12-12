import {CAREER_STARTING_FUNDS} from './dispatch-career-economy.ts';
import {initialAuthorizations} from './dispatch-career-authorizations.ts';
import {reconcileDispatchCaseBoard} from './dispatch-response-calendar.ts';
import {enableCampaignGearEconomy} from './campaign-gear-economy.ts';
import {DISPATCH_PATROL_PROFILE} from './dispatch-career-profile.ts';
/** D3/D4 narrow pilot: the one authored 2015 SWAT appearance.
 * Uses normal Campaign career and ownership, no new incident mechanics. */
import {createDispatchSetup,effectiveDispatchSetup,
 dispatchSetupCustomized,dispatchSetupDisplayLabel,
 type DispatchCampaignDraft} from './dispatch-campaign-setup.ts';
import {newCampaign,type CampaignState} from './campaign-state.ts';
import {createCampaignRules} from './campaign-rules.ts';
import {graphOpeningOffers} from './dispatch-campaign-graph.ts';
import {issueDispatchPilotOperator} from './dispatch-pilot-operator.ts';
import {reconcileCampaignWeaponOwnership,projectCatalogInventory,nextCatalogWeaponSerial} from './equipment-weapon-ownership.ts';
import {FAMILY_PRESETS,initialWeaponFamilyBuild} from './equipment-weapon-families.ts';
import {MAX_OWNED_WEAPONS,newSerializedWeapon} from './equipment-weapon-identity.ts';

export function newDispatchPilotCampaign(seed:number,draft?:DispatchCampaignDraft):CampaignState{
 const setup=createDispatchSetup(draft??{
  preset:'career',referenceId:'us-swat-2015',timeMode:'fixed',
  equipmentScope:'department',unlockMode:'career',
  economy:'standard',startingInventory:'issued'
 });
 const base=newCampaign(seed,createCampaignRules('dispatch'),
  dispatchSetupCustomized(setup)?'Dispatch '+dispatchSetupDisplayLabel(setup):
  setup.preset==='historical'?'Dispatch Historical':
  setup.preset==='decades'?'Dispatch Through the Decades':
  setup.preset==='open'?'Dispatch Open Department':
  setup.preset==='creative'?'Dispatch Creative':'Dispatch Department Career');
 const active=effectiveDispatchSetup({dispatchSetup:setup});
 const operators=base.operators.map(o=>issueDispatchPilotOperator(o,active.referenceId));
 let campaign=reconcileCampaignWeaponOwnership({...base,dispatchSetup:setup,operators,
  inventory:{...base.inventory,catalogVersion:undefined,serializedWeapons:undefined},
  ...(setup.economy==='unlimited'?{
   funds:1000000,supplies:{medical:999,ammo:9999,flash:999,
    wedges:999,cuffs:999}
  }:{})
 });
 // Creative global stock means actual named references, not pooled classes.
 if(setup.startingInventory==='all')for(const preset of FAMILY_PRESETS){
  const owned=campaign.inventory.serializedWeapons??[];
  if(owned.length>=MAX_OWNED_WEAPONS)break;
  const body=initialWeaponFamilyBuild(preset.id);
  if(!body)continue;
  const serial=newSerializedWeapon(nextCatalogWeaponSerial(campaign),preset.weapon,campaign.day,body);
  campaign={...campaign,inventory:{...campaign.inventory,serializedWeapons:[...owned,serial]}};
 }
 return projectCatalogInventory(campaign);
}

/** CG1: every initial Department Career choice is a compact authored opening.
 * Never reroll an existing save; creation calls this once before persistence. */
export function prepareDispatchOpening(campaign:CampaignState):CampaignState{
 if(campaign.rules?.template!=='dispatch'||campaign.dispatchSetup?.preset!=='career'||
    campaign.day!==1||campaign.history.length||campaign.activeContractId)return campaign;
 return reconcileDispatchCaseBoard(graphOpeningOffers(campaign));
}

/** Explicit saved patrol profile. Legacy creator calls remain compatible. */
export function newDispatchPatrolCareer(seed:number,legacy=true):CampaignState{
 const setup=createDispatchSetup({preset:'career',referenceId:'us-swat-2015',
  timeMode:'fixed',equipmentScope:'department',unlockMode:'career',economy:'standard',startingInventory:'issued'});
 return enableCampaignGearEconomy(prepareDispatchOpening({...newCampaign(seed,createCampaignRules('dispatch'),'Dispatch Department Career',DISPATCH_PATROL_PROFILE),dispatchSetup:setup,...(!legacy?{dispatchAuthorizations:initialAuthorizations(),funds:CAREER_STARTING_FUNDS}:{})}));
}

/** The creator chooses this one entry point. Draft-only intent is not saved;
 * the explicit versioned profile owns persistence and progression. */
export function createDispatchCareerFromDraft(seed:number,draft:DispatchCampaignDraft):CampaignState{
 createDispatchSetup(draft);
 return draft.patrolCareer?newDispatchPatrolCareer(seed,false):enableCampaignGearEconomy(prepareDispatchOpening(newDispatchPilotCampaign(seed,draft)));
}
