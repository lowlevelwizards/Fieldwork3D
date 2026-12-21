/** Campaign Foundation v0.1: small, pure campaign-rule contracts.
 * Campaign templates are identities and design defaults, NOT promises that
 * future economies, survival systems, or military mission types exist.
 * Quick Play never reads this module or inherits these rules.
 */
import type {IntelMode} from './breach-intel.ts';
import {legacyMapSize,normalizeMapSize,type MapSize,type LegacyMapSize} from './map-size.ts';

export const CAMPAIGN_TEMPLATE_IDS=['dispatch','operations','wasteland','custom'] as const;
export type CampaignTemplateId=typeof CAMPAIGN_TEMPLATE_IDS[number];
export type CampaignIntelRule='contract'|'floor-plan'|'exterior-known'|'true-blind';
export type CampaignScaleRule='contract'|MapSize;
export type CampaignMissionRules={
 intel:CampaignIntelRule;scale:CampaignScaleRule;
 /** Retains the old generator only for imported rules. */
 legacyMapScale?:LegacyMapSize;
};
export type CampaignAmbientRule='standard'|'refined';
/** Independent of the existing CampaignState.version=1 save envelope.
 * Version 2 is currently limited to the one proven Sandbox encounter option. */
export type CampaignRules={version:1;template:CampaignTemplateId;mission:CampaignMissionRules}|
 {version:2;template:'custom';mission:CampaignMissionRules;encounter:{ambient:CampaignAmbientRule}};
type CampaignPreset={
 label:string;intent:string;
 /** These are only design profiles, not selectable finished game modes. */
 phase:'defined'|'foundation';
 defaults:Readonly<CampaignMissionRules>;
};
const currentMissionDefaults:Readonly<CampaignMissionRules>=Object.freeze({
 intel:'contract',scale:'contract'
});
/** Campaign template identities configure mission defaults; Dispatch's
 * separately owned D11 post-operation service ledger is opt-in by template.
 * Other presets preserve their shared economy and gameplay. */
export const CAMPAIGN_PRESETS:Readonly<Record<CampaignTemplateId,CampaignPreset>>=
 Object.freeze({
  dispatch:Object.freeze({label:'Dispatch',intent:'Law enforcement and accountable incident response',
   phase:'defined',defaults:currentMissionDefaults}),
  operations:Object.freeze({label:'Operations',intent:'Organized military campaigns and logistics',
   phase:'defined',defaults:currentMissionDefaults}),
  wasteland:Object.freeze({label:'Wasteland',intent:'Scavenging, risk and survival',
   phase:'defined',defaults:currentMissionDefaults}),
  custom:Object.freeze({label:'Custom',intent:'Player-authored campaign rules',
   phase:'foundation',defaults:currentMissionDefaults})
 });

/** A single registry for capability status and future dependencies.
 * "fixed" means implemented by the existing campaign, NOT configurable.
 * "planned" means neither configurable nor activated by any preset.
 */
export const CAMPAIGN_FEATURES={
 missionIntel:{status:'configurable',requires:[]},
 missionScale:{status:'configurable',requires:[]},
 ambientVariety:{status:'configurable',requires:[]},
 organizationHistory:{status:'fixed',requires:[]},
 operatorContinuity:{status:'fixed',requires:[]},
 equipmentOwnership:{status:'fixed',requires:[]},
 weaponService:{status:'fixed',requires:['equipmentOwnership']},
 looting:{status:'planned',requires:['equipmentOwnership']},
 gasAndFilters:{status:'planned',requires:[]},
 batterySupplies:{status:'planned',requires:[]},
 safehouseUpgrades:{status:'planned',requires:['looting']},
 militaryLogistics:{status:'planned',requires:['equipmentOwnership']},
 factionReputation:{status:'planned',requires:[]}
} as const;
export type CampaignFeatureId=keyof typeof CAMPAIGN_FEATURES;

const intelRules:readonly CampaignIntelRule[]=[
 'contract','floor-plan','exterior-known','true-blind'
];
const record=(value:unknown):value is Record<string,unknown> =>
 typeof value==='object'&&value!==null&&!Array.isArray(value);
const exactKeys=(value:Record<string,unknown>,keys:readonly string[]) =>
 Object.keys(value).every(key=>keys.includes(key))&&
 keys.every(key=>Object.hasOwn(value,key));

/** Reject unknown/unsupported rule versions rather than silently changing play. */
export function readCampaignRules(value:unknown):CampaignRules|null{
 if(!record(value)||(value.version!==1&&value.version!==2)||
  !exactKeys(value,value.version===1?['version','template','mission']:['version','template','mission','encounter'])||
  !CAMPAIGN_TEMPLATE_IDS.includes(value.template as CampaignTemplateId)||
  !record(value.mission)||!exactKeys(value.mission,Object.hasOwn(value.mission,'legacyMapScale')?['intel','scale','legacyMapScale']:['intel','scale'])||
  !intelRules.includes(value.mission.intel as CampaignIntelRule))return null;
 const raw=value.mission.scale,scale=raw==='contract'?'contract':normalizeMapSize(raw);
 if(!scale)return null;
 const prior=legacyMapSize(raw),recorded=legacyMapSize(value.mission.legacyMapScale);
 if(Object.hasOwn(value.mission,'legacyMapScale')&&(!recorded||prior||normalizeMapSize(recorded)!==scale))return null;
 const legacyMapScale=prior??recorded;
 const mission:CampaignMissionRules={intel:value.mission.intel as CampaignIntelRule,scale,...(legacyMapScale?{legacyMapScale}:{})};
 if(value.version===1)return {version:1,template:value.template as CampaignTemplateId,mission};
 if(value.template!=='custom'||!record(value.encounter)||!exactKeys(value.encounter,['ambient'])||
  (value.encounter.ambient!=='standard'&&value.encounter.ambient!=='refined'))return null;
 return {version:2,template:'custom',mission,encounter:{ambient:value.encounter.ambient}};
}
export function createCampaignRules(template:CampaignTemplateId,
 overrides:Partial<CampaignMissionRules>={},ambient?:CampaignAmbientRule):CampaignRules{
 if(!CAMPAIGN_TEMPLATE_IDS.includes(template))throw Error('Unknown campaign template');
 const rules=readCampaignRules({
  version:ambient===undefined?1:2,template,mission:{...CAMPAIGN_PRESETS[template].defaults,...overrides},
  ...(ambient===undefined?{}:{encounter:{ambient}})
 });
 if(!rules)throw Error('Unsupported campaign rules');
 return rules;
}
/** Missing rules mean a genuine legacy save. No save migration or mutation. */
export function effectiveCampaignRules(campaign:{rules?:CampaignRules}|null):CampaignRules{
 return campaign?.rules??createCampaignRules('custom');
}
export type CampaignContractMission={
 intel:'floor-plan'|'unknown'|'scouted';
 scale:MapSize;legacyMapScale?:LegacyMapSize;
};
export type CampaignDeploymentSettings={intel:IntelMode;scale:MapSize;legacyMapScale?:LegacyMapSize};
/** The first real sandbox rule bridge; it does not alter contract identity,
 * rewards, enemy population, loadouts, or Quick Play generation.
 */
export function campaignDeploymentSettings(
 campaign:{rules?:CampaignRules}|null,contract:CampaignContractMission
):CampaignDeploymentSettings{
 const rules=effectiveCampaignRules(campaign).mission;
 const intel:IntelMode=rules.intel==='contract'?
  contract.intel==='unknown'?'true-blind':
  contract.intel==='scouted'?'exterior-known':'floor-plan':
  rules.intel;
 const source=rules.scale==='contract'?contract:rules;
 const scale=normalizeMapSize(source.scale)??'medium';
 const legacyMapScale=source.legacyMapScale??legacyMapSize(source.scale);
 return {intel,scale,...(legacyMapScale?{legacyMapScale}:{})};
}

/** EB20: explicit campaign-context bridge; a retained campaign must never
 * affect Quick Play, training, or a restored resolved site. */
export function campaignEnemyContext(mode:string,campaign:{rules?:CampaignRules}|null):
 import('./worldgen/encounter-types.ts').EncounterContext['forceContext']{
 if(mode!=='mission'||!campaign)return undefined;
 const template=effectiveCampaignRules(campaign).template;
 return template==='operations'?'military':template==='wasteland'?'survival':'civilian';
}

/** Explicit fresh-mission Sandbox option; resolved sites own replay/restart
 * behavior. No campaign setting can leak into Quick Play or Training. */
export function campaignAmbientPersonality(mode:string,campaign:{rules?:CampaignRules}|null,restored=false):1|undefined{
 const rules=campaign?.rules;
 return mode==='mission'&&!restored&&rules?.version===2&&rules.encounter.ambient==='refined'?1:undefined;
}
