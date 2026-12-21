import {commandCatalogAllows,commandRewardRank,commandRewardRequirement} from './operations-command-rewards.ts';
import {commandProgress,COMMAND_PROFILES,commandConfidenceLabel} from './career-command-policy.ts';
/** Shared command entitlements; count-only thresholds retained for legacy migration. */
import type {CampaignState} from './campaign-state.ts';
import {operationsForce} from './operations-campaign-profile.ts';
import {operationsContentTier,type OperationsTier} from './operations-content-foundation.ts';
import {isGarmentSolidId} from './operator-garment-color-policy.ts';
import {identityMarking} from './operator-identity-markings.ts';
import {WARDROBE_ITEMS} from './operator-wardrobe-data.ts';
import {EQUIPMENT_CATALOG,type EquipmentSlot} from './equipment-catalog.ts';
export const OPERATIONS_TIER_THRESHOLDS=[0,4,9,17,27,39] as const;
export const OPERATIONS_TIER_LABELS=['Standard issue','Expanded service','Modernized infantry','Specialized equipment','Advanced equipment','Veteran detachment'] as const;
type ProgressSource=Pick<CampaignState,'history'|'operationsSuccessfulCount'|'command'>;
export function operationsSuccessful(c:ProgressSource):number{
 const retained=new Set(c.history.filter(r=>r.outcome==='success').map(r=>r.id)).size;
 // Older version-2 saves derive a minimum from retained receipts. New saves
 // retain lifetime advancement even when the bounded history rotates.
 return Math.max(retained,c.operationsSuccessfulCount??0);
}
export function operationsTier(c:ProgressSource):OperationsTier{
 if(c.command)return c.command.tier;
 const n=operationsSuccessful(c);
 return OPERATIONS_TIER_THRESHOLDS.filter(t=>n>=t).length as OperationsTier;
}
export function operationsAuthorization(c:CampaignState,kind:string,id:string,slot?:EquipmentSlot){
 const force=operationsForce(c);if(!force)return null;
 const cosmetic=kind==='solid-color'&&isGarmentSolidId(id)||kind==='identity-marking'&&identityMarking(id)?.kind==='field-band'||kind==='wardrobe-style'&&WARDROBE_ITEMS.some(x=>x.slot==='footwear'&&x.id===id);
 const tier=cosmetic?1:kind==='equipment'&&(!EQUIPMENT_CATALOG[id]||slot&&EQUIPMENT_CATALOG[id].slot!==slot)?undefined:operationsContentTier(force,kind,id);
 if(tier===undefined)return {allowed:false,required:null,reason:'Outside '+force+' conventional equipment pool'};
 const gate=COMMAND_PROFILES.operations.gates[tier-1];
 const required=c.command?gate.successful:OPERATIONS_TIER_THRESHOLDS[tier-1];
 const allowed=c.command?.catalog?commandCatalogAllows(c.command.catalog,kind,id,tier):operationsTier(c)>=tier;
 if(c.command?.catalog){
  const next=commandRewardRequirement(c.command.catalog);
  const upcoming=next?.items.some(([k,i])=>k===kind&&i===id);
  return {allowed,required:commandRewardRank(c.command.catalog,kind,id)??0,reason:allowed?'AUTHORIZED':upcoming?
   'Next authorization · '+next!.merit+' merit / '+next!.successful+' successes':'Upcoming command authorization'};
 }
 return {allowed,required,reason:allowed?'AUTHORIZED · '+OPERATIONS_TIER_LABELS[tier-1]:c.command?'Requires '+gate.label+' · '+gate.merit+' merit / '+gate.successful+' successes / '+gate.standing+' confidence':'Unlock '+OPERATIONS_TIER_LABELS[tier-1]+' · '+required+' successful operations'};
}
export function operationsProgressLabel(c:CampaignState):string{
 const tier=operationsTier(c);
 if(c.command){const p=commandProgress(c.command,operationsSuccessful(c));return 'TIER '+tier+' · '+p.current.label+' · COMMAND '+p.confidence+'/100 ('+commandConfidenceLabel(p.confidence)+')'+(p.next?' · NEXT '+p.next.label+' · MERIT '+p.merit+'/'+p.next.merit+' · SUCCESS '+p.successful+'/'+p.next.successful+' · CONFIDENCE '+p.next.standing:' · ALL TIERS AUTHORIZED');}
 return 'TIER '+tier+' · '+OPERATIONS_TIER_LABELS[tier-1]+' · '+operationsSuccessful(c)+(tier<6?' / '+(OPERATIONS_TIER_THRESHOLDS as readonly number[])[tier]:'')+' SUCCESSFUL OPERATIONS';
}
