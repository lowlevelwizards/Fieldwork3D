import {startCommandCatalog} from './operations-command-rewards.ts';
import {freshOfferMapIntel} from './campaign-map-intel-policy.ts';
import {sameCommandCatalog} from './career-command-policy.ts';
import {legacyMapSize,normalizeMapSize,type MapSize,type LegacyMapSize} from './map-size.ts';
import {issuePacklessCampaignCarry} from './campaign-starter-carry.ts';
import {advanceOperationalContinuity,actualContinuationReceipt,operationalArchive,validOperationalBoard,validContinuationReceipt,type OperationLink,type ContinuationReceipt} from './operations-continuity.ts';
import {compactPersonnelForRecruit,nextRecruitIndex,validPersonnelArchive,type ArchivedPersonnel} from './campaign-personnel-archive.ts';
import {initialLogistics,validLogistics,validRoutineAllocation,advanceCampaignDeliveries,settleCampaignLogistics,type LogisticsState,type RoutineAllocation} from './campaign-logistics.ts';
import {initialCommandState,settleCommand,validCommandState,validCommandReceipt,validCommandEvidence,commandCapacity,type CommandState,type CommandReceipt,type CommandEvidence} from './career-command-policy.ts';
import {assignAuthoredCampaignContract,assignmentBand,validCampaignAssignment,type CampaignAssignmentV1} from './campaign-assignment-policy.ts';
import {operationsTier,operationsSuccessful} from './operations-content-policy.ts';
import {operationsContentTier} from './operations-content-foundation.ts';
import {operationsWardrobeAllowed} from './operations-wardrobe-policy.ts';
import {FAMILY_PRESETS} from './equipment-weapon-families.ts';
import {enableCampaignGearEconomy} from './campaign-gear-economy.ts';
import type {OperationsForce} from './operations-content-foundation.ts';
import {gradedOperation,GRADE_CONSEQUENCES,validOperationScoreBreakdown} from './breach-operation-grade.ts';
import {careerPressureFor,pressureCaseShape} from './dispatch-career-pressure.ts';
import {assessCareerFunding,validFundingReceipt,careerWeaponPrice,campaignShieldPrices,type FundingReceipt} from './dispatch-career-economy.ts';
import {careerStandingDelta,advanceAuthorizations,authorizationReceiptIds,migrateAuthorizations,validAuthorizationState,validAuthorizationReceipt,authorizedChapter,type AuthorizationState,type AuthorizationReceipt} from './dispatch-career-authorizations.ts';
import {assessDispatchConduct,validConductEvidence,validConductReceipt,type ConductEvidence,type ConductReceipt} from './dispatch-operational-assessment.ts';
import {careerCaseBandForSuccess} from './dispatch-career-case-band.ts';
import {careerOfferBand,shapeIndependentCareerOffer,withCareerCaseBand} from './dispatch-career-case-policy.ts';
import {careerEquipmentAllowed,careerFieldAllowed,careerUnlockThreshold,validCareerEquipmentInventory} from './dispatch-career-equipment.ts';
import {applyCareerMilestoneGrants,validCareerGrantReceipt,type CareerGrant} from './dispatch-career-grants.ts';
import {contextualResponseWindow,validResponseSchedule,validResponseCalendar,responseIsActionable,responseIsQueued,reconcileDispatchCaseBoard,expireDispatchResponses,type ResponseCalendarEvent} from './dispatch-response-calendar.ts';
import {campaignDutyPolicy,canDeployPersonnel,validPersonnelAftercare,updatedAftercare,advancePersonnelRecovery,dutyTransitionEvents,followUpAvailable,rosterCapacity,campaignDeploymentCapacity,progressionRecruitCost,type PersonnelAftercare} from './campaign-personnel-readiness.ts';
import {settleGearExchange,validGearEconomy,type CampaignGearEconomy} from './campaign-gear-economy.ts';
import {issueDispatchPatrolOperator} from './dispatch-patrol-kit.ts';
import {DISPATCH_PATROL_START,DISPATCH_PATROL_PROFILE,dispatchCareerProgress,dispatchProgressionReceipt,validDispatchPatrolProfile,validDispatchProgressionReceipt,type DispatchPatrolProfile,type DispatchProgressionReceipt} from './dispatch-career-profile.ts';
import {DEPLOYMENT_SLOTS,MAX_DEPLOYMENT_SIZE} from './breach-deployment-slots.ts';
import {reconcileMedicalReceipts} from './equipment-medical-supplies.ts';
import {roleRecipe,type EquipmentRoleRecipe} from './equipment-role-recipes.ts';
import {carriedEquipmentSummary} from './equipment-carried-burden.ts';
import {supplyOfferQuote,type SupplyOfferKey} from './equipment-supply-offers.ts';
import {readShieldStock,quoteShieldExchange,settledShieldIssue,SHIELD_STOCK_LIMIT,shieldServiceCost,newShieldIssue,type ShieldIssue,type ShieldModel} from './equipment-shields.ts';
import {serviceIdentity,persistentIdentityLook} from './campaign-operator-identity.ts';
import {advanceServiceLinks,campaignServiceLinks,validServiceLinks,personnelBackgroundSkills,medicalServiceCredit,MAX_MEDICAL_SERVICE,type ServiceLink} from './campaign-personnel.ts';
import {issuedPackStyle} from './operator-backpack-catalog.ts';
import {rearCarrierMount} from './operator-equipment-assembly.ts';
import {resolvedWardrobe,setWardrobeStyle,wardrobeAfterIssuedGearChange} from './operator-wardrobe-data.ts';
import {refillCampaignPrimaryRounds,refillCampaignSecondaryRounds,secondaryAmmoTarget} from './equipment-campaign-quick-prep.ts';
import {quoteUnifiedPreparation,quoteUnifiedFieldCopy} from './equipment-unified-preparation.ts';
/** Campaign domain. Nothing here advances in the render/simulation loop. */
import type {ReportQuality} from './briefing/briefing-types.ts';
import {validRecoveredIntelReceipt,type RecoveredIntelReceipt} from './breach-optional-intel.ts';
import {investigationScope,retainInvestigationEvidence,validEvidenceDate,validOperationsIntelArchive,restoreOperationsIntel,snapshotAcceptedIntel,validAcceptedIntel,type AcceptedIntelSnapshot} from './campaign-intelligence.ts';
export {investigationScope} from './campaign-intelligence.ts';
import type {OperationKind,OperationScoreComponent} from './breach-operations.ts';
import {validOpeningReadinessSelection,type OpeningReadinessSelection} from './deployment-weapon-readiness.ts';
import type {ObjectiveIntelLevel} from './breach-objective-intel.ts';
import {currentDispatchReference,effectiveDispatchSetup,validDispatchSetup,type DispatchCampaignSetupV1} from './dispatch-campaign-setup.ts';
import {validDispatchCase,type DispatchCaseV1} from './dispatch-case-contract.ts';
import {assignDispatchCase} from './dispatch-case-selection.ts';
import {advanceDispatchGraph,validDispatchGraphCase,validInvestigationLineage,refreshDispatchInvestigations,MAX_GRAPH_ROOTS,MAX_GRAPH_NODES,type DispatchGraphCaseV1} from './dispatch-campaign-graph.ts';
import {advanceDispatchDepartment,initialDispatchDepartment,
 validDispatchDepartment,validDispatchCareerReceipt,
 type DispatchDepartmentV1,type DispatchCareerReceiptV1}
 from './dispatch-department.ts';
import {validDispatchForceHistory,type DispatchForceHistoryV1}
 from './dispatch-force-review.ts';
import {isOperationsCareer,validOperationsProfile,OPERATIONS_PROFILE,OPERATIONS_START,OPERATIONS_FORCES,newOperationsProfile,operationsForce,type OperationsCampaignProfile} from './operations-campaign-profile.ts';
import {createCampaignRules,readCampaignRules,type CampaignRules} from './campaign-rules.ts';
import {mayChooseCampaignContent,dispatchPilotUnclassifiedEditingEnabled}
 from './dispatch-campaign-eligibility.ts';
import {issueDispatchPilotOperator} from './dispatch-pilot-operator.ts';
import {dispatchPilotAppearanceAllowed,careerWardrobeAppearanceAllowed} from './dispatch-pilot-appearance.ts';
import {isDispatchPilot as isDispatchPilotCampaign} from './dispatch-campaign-eligibility.ts';
import type {ShootingSkills} from './breach-skills.ts';
import {SKILL_NAMES,type SkillName} from './campaign-skill-schema.ts';
export {SKILL_NAMES};
export type {SkillName};
import type {RosterState} from './breach-roster.ts';
import {initialWardrobe,readWardrobe,type WardrobeOptions} from './operator-wardrobe-data.ts';
import type {MagazineItem} from './breach-magazines.ts';
import {liveMagazineCapacity,standardReserveRounds,freshMagazineIssue,
 fitMagazineInventory} from './arsenal/live-magazine-capacity.ts';
import {readPersistentMagazines,readLoadedMagazineId,addReserveRounds}
 from './equipment-magazine-persistence.ts';
import {quoteOneMagazineMove} from './equipment-magazine-transfer.ts';
import {quoteCarryGearChange,type CarryGearSlot} from './equipment-carry-gear-change.ts';
import {captureCarryUndo,quoteCarryUndo,type CarryUndoSnapshot} from './equipment-carry-undo.ts';
import {quoteCarryLayoutCopy} from './equipment-carry-layout-copy.ts';
import {stageMagazines,magazineSpace,type MagazineLocation}
 from './equipment-magazine-placement.ts';
import {isFieldHelmet,readHelmetField} from './operator-helmet-field-policy.ts';
import {nvgMounted} from './equipment-night-vision.ts';
import {initialEquipmentLoadout,readEquipmentLoadout,hasIssuedPrimary,setEquipmentChoice,syncPrimaryWeapon,setNightVision,type NightVisionModel,
 type EquipmentLoadout,type LoadoutSlot} from './equipment-loadouts.ts';
import {progressOperator,type OperatorPerformance,type SkillGains} from './campaign-progression.ts';
import {assessCampaignAftercare,assessPressureAftercare,aftercareDescription} from './campaign-casualty-aftercare.ts';
import {readKitPresets,nextPresetId,MAX_KIT_PRESETS,type EquipmentPreset} from './equipment-presets.ts';
import {initialArmorIntegrity,type ArmorIntegrity} from './equipment-armor.ts';
import {clampFlashUse} from './equipment-supply.ts';
import {fieldQuantity,initialFieldInventory,readFieldInventory,fieldCarryReport,
 quoteFieldInventoryCopy,type FieldInventory} from './equipment-field-inventory.ts';
import {reconcileCampaignFieldInventory,reconcileSquadFieldTransfers}
 from './equipment-mission-field-reconciliation.ts';
import {quoteCampaignFieldStockChange,fieldRestockPreference,
 sanitizedFieldRestockPreference,FIELD_STOCK_LIMIT,replenishCampaignFieldPieces}
 from './equipment-campaign-field-stock.ts';
import {readWeaponConfiguration,initialWeaponConfiguration,changeWeaponPlatform,
 setWeaponAttachment,
 selectWeaponFamilyPreset,setConfiguredFamilyPart,sameWeaponConfiguration,
 type WeaponConfiguration,type WeaponAttachmentSlot}
 from './equipment-weapon-assemblies.ts';
import {defaultCatalogReference,familyPreset,matchingFamilyPreset,type FamilyPartSlot} from './equipment-weapon-families.ts';
import {issueWeaponPreset,starterWeaponPreset,resolveCatalogConfiguration} from './breach-weapon-issue.ts';
import {campaignAttachmentPrice,readAttachmentStock,returnAttachments}
 from './equipment-weapon-inventory.ts';
import {resolveMountedAccessoryLayout}
 from './weapons/geometry/mounted-accessory-layout.ts';
import {quoteAttachmentTransfer}
 from './equipment-weapon-transactions.ts';
import {settleRecoveredPrimaryStock,type RecoveredPrimaryReceipt} from './equipment-recovered-primary-stock.ts';
import {MAX_OWNED_WEAPONS,recordWeaponRounds,serviceSerializedWeapon,newSerializedWeapon,type SerializedWeapon} from './equipment-weapon-identity.ts';
import {reconcileCampaignWeaponOwnership,synchronizeIssuedCatalogBodies,catalogOwnedStock,nextCatalogWeaponSerial,projectCatalogInventory} from './equipment-weapon-ownership.ts';
import {readSecondaryEquipment,secondaryRoundTotal,type SecondaryEquipment} from './secondary-equipment.ts';
import {kitMedicalSupplies,normalizedMedicalSupplies,medicalSupplyCount,
 type FieldMedicalSupplies} from './equipment-medical-supplies.ts';

export type CareerEvent={id:string;day:number;operatorId:string;operationId?:string;kind:string;detail:string;otherOperatorId?:string};
/** Operator ID tint: independent of uniform appearance and owned gear. */
import {SQUAD_IDENTIFICATION_COLORS,readSquadColor} from './operator-squad-color.ts';
export {SQUAD_IDENTIFICATION_COLORS} from './operator-squad-color.ts';
export type CampaignOperator={
 id:string;callsign:string;background:string;appearanceSeed:number;
 serviceName?:string;
 squadColor?:string;
 wardrobe?:WardrobeOptions;
 skills:ShootingSkills;experience:ShootingSkills;aptitudes:ShootingSkills;
 trait:string;distinctions:string[];
 /** Completed field-care episodes credited at the exact-once settlement. */
 medicalService?:number;
 missions:number;successful:number;injuries:number;recoveryDays:number;
 aftercare?:PersonnelAftercare;
 status:'available'|'reserve'|'lost'|'retired';
 /** Unrecovered casualty; unconfirmed fate, not a confirmed death. */
 missingSinceOperationId?:string;
 /** Explicit simulator-confirmed death, never inferred from zero health. */
 confirmedDeathOperationId?:string;
 confirmedDeathDay?:number;
 weapon:'carbine'|'smg'|'rifle'|'shotgun';
 magazine:number;reserve:number;shotsFired:number;joinedDay:number;
 loadout:EquipmentLoadout;armorCondition:ArmorIntegrity;
 medicalSupplies:FieldMedicalSupplies;
 weaponConfiguration:WeaponConfiguration;
 weaponSerialId?:string|null;
 magazines:MagazineItem[];loadedMagazineId:string;
 /** Preferred future issue/placement, never actual stock. */
 fieldRestockLayout?:FieldInventory;
};
import {retainDispatchNarrative,validDispatchNarrative,snapshotDispatchNarrative,validDispatchNarrativeSnapshot,type DispatchNarrative,type DispatchNarrativeSnapshot} from './briefing/dispatch-narrative.ts';

export type Contract={
 id:string;seed:number;kind:OperationKind;scale:MapSize;
 /** Imported saves only: preserve actual legacy geometry when relaunched. */
 legacyMapScale?:LegacyMapSize;
 region:string;title:string;description:string;risk:1|2|3;
 intel:'floor-plan'|'unknown'|'scouted';reward:number;deadline:number;
 status:'available'|'accepted'|'completed'|'failed'|'expired';followUpOf?:string;
 /** Optional scheduling classification for new Dispatch arrivals only. */
 responseTiming?:'immediate'|'urgent'|'planned';
 offeredDay?:number;deferredUntil?:number;acceptedDay?:number;
 /** Unassigned lead: response window starts when assigned. */
 dispatchQueueDays?:number;
 responseClosure?:'transferred'|'missed';rescheduled?:true;
 /** Explicit mission to physically recover a named missing veteran. */
 recoveryOperatorId?:string;
 /** A single urgent Operations recovery window for a critical missing operator. */
 recoveryWindow?:'urgent';
 /** Optional recon outcome, independent of floor-plan intelligence. */
 objectiveIntel?:ObjectiveIntelLevel;
 /** Purchased threat research, independent of map and objective reconnaissance. */
 threatIntel?:ReportQuality;
 /** Frozen public historical intelligence only for the active Operations assignment. */
 acceptedIntel?:AcceptedIntelSnapshot;
 /** D8: optional authored incident; missing on all pre-D8 contracts. */
 dispatchCase?:DispatchCaseV1;
 /** Immutable authored assignment; old contracts keep their legacy generator. */
 assignment?:CampaignAssignmentV1;
 /** Causal, bounded authored continuation, absent on independent orders. */
 continuity?:OperationLink;
 /** Optional continuation declined without advancing time or penalties. */
 continuityDeclined?:true;
 /** Versioned public narrative identity, independent of simulation state. */
 narrative?:DispatchNarrative;
 /** Case-local deployment preference, recorded on acceptance. */
 openingReadiness?:OpeningReadinessSelection;
 /** CG: revealed investigation node, absent on older and independent calls. */
 graph?:DispatchGraphCaseV1;
};
export type OperationContextSnapshot=Readonly<{
 version:1;title:string;region:string;kind:OperationKind;scale:'small'|'medium'|'large'|'standard'|'expanded';site?:string;
}>;
const validReportText=(raw:unknown,max:number)=>typeof raw==='string'&&raw.trim().length>0&&raw.length<=max;
function validOperationContextSnapshot(raw:unknown):raw is OperationContextSnapshot{
 if(!raw||typeof raw!=='object')return false;
 const value=raw as OperationContextSnapshot;
 return value.version===1&&validReportText(value.title,160)&&validReportText(value.region,96)&&
  ['clear','intel','rescue','hold','capture'].includes(value.kind)&&
  ['small','medium','large','standard','expanded'].includes(value.scale)&&
  (value.site===undefined||validReportText(value.site,64));
}
export type CampaignReport={
 operationContext?:OperationContextSnapshot;
 narrativeSnapshot?:DispatchNarrativeSnapshot;
 id:string;contractId:string;day:number;outcome:'success'|'failure';
 grade:string;elapsed:number;participatingIds:string[];casualties:string[];
 /** Authoritative debrief score; absent on historical reports. */
 operationScore?:number;
 /** Frozen v3 point ledger; absent on prior reports, never reconstructed. */
 operationScoreBreakdown?:readonly OperationScoreComponent[];
 commandEvidence?:CommandEvidence;
 commandReceipt?:CommandReceipt;
 routineAllocation?:RoutineAllocation;
 /** Actual order created by this settlement; immutable historical receipt. */
 continuationOrder?:ContinuationReceipt;
 objective:boolean;events:CareerEvent[];
 /** Optional OC outcome metadata. Legacy results remain unchanged. */
 disposition?:import('./breach-operation-outcomes.ts').OperationDisposition;
 objectiveSecured?:boolean;
 missingRecoveredId?:string;missingRecoveredBy?:string;
 extractedIds?:string[];leftBehindIds?:string[];
 /** On-site Dispatch medical/support custody, distinct from physical extraction. */
 handedOverIds?:string[];
 handoverCare?:import('./dispatch-handover-care.ts').HandoverCareReceipt[];
 handoverUnresolvedThreats?:number;
 deceasedIds?:string[];
 /** Local replay archive reference; film is stored separately in IndexedDB. */
 replayId?:string;
 /** Actual optional evidence physically recovered, not merely discovered. */
 intelRecovered?:number;
 /** Physical evidence receipt, absent on old reports. No hostile truth or map coordinates. */
 recoveredEvidence?:RecoveredIntelReceipt[];
 /** Only the couriers who physically extracted with verified optional evidence. */
 intelRecoveryBy?:Record<string,number>;
 performance?:OperatorPerformance[];gains?:SkillGains[];
 flashUsed?:number;
 /** D10: optional evidence-only incident closeout; no extra score rule. */
 dispatchForce?:DispatchForceHistoryV1;
 /** D11: Dispatch-only standing and operating-support receipt. */
 dispatchCareer?:DispatchCareerReceiptV1;
 dispatchAuthorization?:AuthorizationReceipt;
 dispatchFunding?:FundingReceipt;
 dispatchConductEvidence?:ConductEvidence;
 dispatchConduct?:ConductReceipt;
 dispatchProgression?:DispatchProgressionReceipt;
 dispatchGrants?:CareerGrant[];
 stabilizedIds?:string[];criticalIds?:string[];evacuatedIds?:string[];
 medicalRemaining?:Record<string,FieldMedicalSupplies>;
 secondaryRemaining?:Record<string,SecondaryEquipment>;
 shieldRemaining?:Record<string,ShieldIssue|null>;
 /** Exact deliberate ground-placement receipts; absent on older reports. */
 primaryReceipts?:Record<string,{serialId:string;disposition:'returned'|'lost';rounds:number;carriedRounds?:number}>;
 /** Supported recovered bodies, settled once under explicit mode rules. */
 recoveredPrimaries?:RecoveredPrimaryReceipt[];
 /** F3: actual remaining physical non-HQ consumables, by career operator ID.
  * Absent on legacy reports; ignored on duplicate applied operation IDs. */
 fieldRemaining?:Record<string,FieldInventory>;
};
export type InvestigationEvidence={sourceCaseId:string;scopeId:string;receipt:RecoveredIntelReceipt;analyzedFor?:string;recordedDay?:number};
export type CampaignState={
 version:1;id:string;seed:number;day:number;funds:number;
 /** Reusable case intelligence earned in completed missions; absent in legacy saves. */
 intelligence?:number;
 investigationEvidence?:InvestigationEvidence[];
 /** Cosmetic label; absent on unchanged legacy saves. */
 name?:string;
 operators:CampaignOperator[];squadIds:string[];contracts:Contract[];activeContractId:string|null;
 history:CampaignReport[];journal:CareerEvent[];appliedResults:string[];
 /** Cumulative, symmetric career links survive the bounded report archive. */
 serviceLinks?:ServiceLink[];
 supplies:{medical:number;ammo:number;flash:number;wedges:number;cuffs:number;smoke?:number;frag?:number;'door-charge'?:number;'chem-light'?:number};regionalPressure:Record<string,number>;
 inventory:{attachments:Record<string,number>;serializedWeapons?:SerializedWeapon[];catalogVersion?:1;shields?:ShieldIssue[]};
 kitPresets:EquipmentPreset[];
 equipmentEconomy?:CampaignGearEconomy;
 responseCalendar?:ResponseCalendarEvent[];
 /** Optional v0.1 rules; absent on legacy saves, preserving their semantics. */
 rules?:CampaignRules;
 /** D11: optional standing ledger; missing on pre-D11 Dispatch saves. */
 dispatchDepartment?:DispatchDepartmentV1;
 /** D12: optional independent experience settings; missing preserves the original pilot. */
 dispatchSetup?:DispatchCampaignSetupV1;
 /** Explicit versioned patrol career; existing saves without it stay legacy. */
 dispatchCareerProfile?:DispatchPatrolProfile;
 dispatchAuthorizations?:AuthorizationState;
 operationsProfile?:OperationsCampaignProfile;
 /** Lifetime successful operations, independent of the bounded report archive. */
 operationsSuccessfulCount?:number;
 /** Shared command profile, absent on legacy conventional saves. */
 command?:CommandState;
 logistics?:LogisticsState;
 personnelArchive?:ArchivedPersonnel[];
 nextRecruitIndex?:number;
};
/** Site/architectural intel is distinct from actionable objective location intel.
 * Previous successful cases contribute leads, not a guaranteed room. */
export function contractObjectiveIntel(c:Contract):ObjectiveIntelLevel{
 return c.objectiveIntel??(c.followUpOf?'approximate':'unknown');
}
export const campaignIntelBalance=(c:CampaignState,caseId?:string):number=>{
 if(c.rules?.template!=='dispatch')return Math.max(0,c.intelligence??0);
 const job=caseId?c.contracts.find(k=>k.id===caseId):undefined;
 if(caseId&&!job)return 0;
 const scope=job?investigationScope(c,job):undefined;
 return (c.investigationEvidence??[]).filter(e=>!e.analyzedFor&&(!scope||e.scopeId===scope)).length;
};
function spendInvestigationIntel(c:CampaignState,job:Contract,cost:number):Pick<CampaignState,'intelligence'|'investigationEvidence'>{
 if(c.rules?.template!=='dispatch')return {intelligence:campaignIntelBalance(c)-cost};
 let remaining=cost;
 const scope=investigationScope(c,job);
 return {investigationEvidence:(c.investigationEvidence??[]).map(e=>{
   if(remaining<=0||e.analyzedFor||e.scopeId!==scope)return e;
   remaining--;return {...e,analyzedFor:job.id};
 })};
}
/** MIA personnel are not secretly deployable after medical recovery time passes. */
export function campaignSquadPresent(c:Pick<CampaignState,'operators'|'squadIds'>&Partial<Pick<CampaignState,'rules'|'dispatchCareerProfile'|'dispatchDepartment'|'dispatchAuthorizations'|'operationsProfile'|'command'>>):boolean{
 const size=c.squadIds.length;
 return ((c.rules?.template==='dispatch'||isOperationsCareer(c))?size>=1&&size<=campaignDeploymentCapacity(c):size===4)&&new Set(c.squadIds).size===size&&
  c.squadIds.every(id=>{
   const o=c.operators.find(member=>member.id===id);
   return !!o&&canDeployPersonnel(o,campaignDutyPolicy(c));
  });
}
export function reconContract(c:CampaignState,id:string):CampaignState{
 const job=c.contracts.find(k=>k.id===id);
 if(!job||job.status!=='available'||responseIsQueued(job)||c.activeContractId)return c;
 const level=contractObjectiveIntel(job);
 if(level==='confirmed')return c;
 const cost=level==='unknown'?1:2;
 if(campaignIntelBalance(c,id)<cost)return c;
 const next:ObjectiveIntelLevel=level==='unknown'?'approximate':'confirmed';
 return {...c,...spendInvestigationIntel(c,job,cost),
  contracts:c.contracts.map(k=>k.id===id?{...k,objectiveIntel:next}:k)};
}
export const contractThreatIntel=(job:Contract):ReportQuality=>job.threatIntel??'low';
export function researchContractThreat(c:CampaignState,id:string):CampaignState{
 const job=c.contracts.find(k=>k.id===id);
 if(!job||job.status!=='available'||responseIsQueued(job)||c.activeContractId)return c;
 const level=contractThreatIntel(job);
 if(level==='high')return c;
 const cost=level==='low'?1:2;
 if(campaignIntelBalance(c,id)<cost)return c;
 const next:ReportQuality=level==='low'?'medium':'high';
 return {...c,...spendInvestigationIntel(c,job,cost),
  contracts:c.contracts.map(k=>k.id===id?{...k,threatIntel:next}:k)};
}
const WEAPONS=['carbine','smg','rifle','shotgun'] as const;
const REGIONS=['Cutwoods','Breadlands','Flooded Belt','Verdigris City','Timberline'] as const;
const CONTRACTS:{kind:OperationKind;title:string;description:string}[]=[
 {kind:'clear',title:'Secure the Site',description:'Clear hostile opposition and secure the objective.'},
 {kind:'intel',title:'Recover Documents',description:'Secure the intelligence package and extract.'},
 {kind:'rescue',title:'Missing Personnel',description:'Find and escort a civilian to extraction.'},
 {kind:'hold',title:'Defensive Action',description:'Secure and hold the designated location.'},
 {kind:'capture',title:'Target Recovery',description:'Secure the designated hostile target.'}
];
const hash=(n:number)=>{n=(n^n>>>16)>>>0;n=Math.imul(n,0x7feb352d);n=(n^n>>>15)>>>0;n=Math.imul(n,0x846ca68b);return (n^n>>>16)>>>0;};
const values=(seed:number,kind:'skill'|'aptitude'):ShootingSkills=>{
 const nums=SKILL_NAMES.map((_,i)=>{const n=hash(seed+i*7127+(kind==='skill'?0:98711))/0xffffffff;
 return kind==='skill'?.35+n*.30:.8+n*.4;});
 return Object.fromEntries(SKILL_NAMES.map((key,i)=>[key,nums[i]])) as ShootingSkills;
};
export function startingOperator(id:string,i:number,seed:number):CampaignOperator{
 const aptitude=values(hash(seed+i*733),'aptitude');
 const strongest=SKILL_NAMES.reduce((best,key)=>aptitude[key]>aptitude[best]?key:best);
 const traitNames:Record<SkillName,string>={
  pointShooting:'Close Quarters Instinct',longRange:'Patient Marksman',
  precision:'Careful Aim',recoilControl:'Steady Hands',
  composure:'Calm Under Pressure',handling:'Fast Hands'};
 const issue=issueWeaponPreset(['ar-m4a1','ak-ak105','ar-m16a4','ak-ak74m'][i%4]);
 const weapon=issue.weapon;
 const ammo=freshMagazineIssue(id,weapon,issue.weaponConfiguration);
 const loadout=initialEquipmentLoadout(weapon);
 return issuePacklessCampaignCarry({id,callsign:id.toUpperCase(),background:['Patrol','Reconnaissance','Security','Emergency Response'][i%4],
  appearanceSeed:hash(seed+i+83),squadColor:SQUAD_IDENTIFICATION_COLORS[i%SQUAD_IDENTIFICATION_COLORS.length],wardrobe:initialWardrobe(),
  skills:values(hash(seed+i*313),'skill'),
  experience:Object.fromEntries(SKILL_NAMES.map(k=>[k,0])) as ShootingSkills,
  aptitudes:aptitude,trait:traitNames[strongest],distinctions:[],
  missions:0,successful:0,injuries:0,recoveryDays:0,status:'available',
  weapon,...ammo,shotsFired:0,joinedDay:1,
   loadout,medicalSupplies:kitMedicalSupplies(loadout),
   weaponConfiguration:issue.weaponConfiguration,armorCondition:initialArmorIntegrity(loadout)});
}
export function createContracts(seed:number,day:number,existing:readonly Contract[]=[],pressure:Record<string,number>={},dispatch=false,career?:CampaignState):Contract[]{
 // Preserve recovery and linked orders, while replacing surplus ordinary
 // offers from older saves with a smaller board. Accepted orders are sacred.
 const conventional=!!career&&!!operationsForce(career);
 const successes=conventional?operationsSuccessful(career!):0;
 const target=conventional?(successes<4?2:3):3;
 if(conventional){
  const special=existing.filter(k=>(k.status==='accepted'||k.status==='available'&&k.deadline>=day)&&(k.recoveryOperatorId||k.continuity));
  const capacity=Math.max(1,target-special.length);
  const ordinary=existing.filter(k=>k.status==='available'&&k.deadline>=day&&!k.recoveryOperatorId&&!k.continuity)
   .sort((a,b)=>(a.risk===1&&!a.followUpOf&&a.scale!=='large'&&a.assignment?.environment.power==='supplied'&&(a.assignment.environment.mode==='day'||a.assignment.environment.mode==='evening')?0:1)-(b.risk===1&&!b.followUpOf&&b.scale!=='large'&&b.assignment?.environment.power==='supplied'&&(b.assignment.environment.mode==='day'||b.assignment.environment.mode==='evening')?0:1)||a.deadline-b.deadline||a.id.localeCompare(b.id));
  const keep=new Set(ordinary.filter(k=>successes>=2||k.risk===1).slice(0,capacity).map(k=>k.id));
  existing=existing.map(k=>k.status==='available'&&(k.deadline<day||!k.recoveryOperatorId&&!k.continuity&&!keep.has(k.id))?{...k,status:'expired' as const}:k);
 }
 const settled=existing.filter(c=>c.status!=='available'&&c.status!=='accepted');
 // Keep the bounded revealed graph records even after ordinary history rotates.
 const operational=career&&operationsForce(career)?operationalArchive(existing,day):null;
 const archive=[...settled.filter(c=>c.graph||operational?.retain.has(c.id)),...settled.filter(c=>!c.graph&&!operational?.members.has(c.id)).slice(-80)];
 const active=existing.filter(c=>c.status==='available'||c.status==='accepted');
 const offers:Contract[]=[...active];
 // A missed recovery window must not erase the unresolved veteran. Re-offer
 // the recorded physical recovery objective, never fabricate a new person.
 if(conventional&&career)for(const person of career.operators){
  if(person.status!=='lost'||person.confirmedDeathOperationId||!person.missingSinceOperationId||offers.some(k=>k.recoveryOperatorId===person.id&&(k.status==='accepted'||k.deadline>=day)))continue;
  const prior=existing.filter(k=>k.recoveryOperatorId===person.id&&k.status==='expired').at(-1);
  if(!prior||prior.recoveryWindow==='urgent')continue;
  const id='mia-'+person.id+'-'+day+'-'+hash(prior.seed^day).toString(16);
  if(existing.some(k=>k.id===id))continue;
  offers.push({...prior,id,seed:hash(prior.seed^day^0x72a5)||1,status:'available',deadline:day+6,followUpOf:prior.id,
   title:'Recovery follow-up: '+person.callsign,description:'The previous recovery window closed. The operator remains missing; verify physical evacuation.',
   openingReadiness:undefined});
 }
 const hasAccessible=()=>offers.some(k=>k.status==='available'&&k.deadline>=day&&!k.followUpOf&&k.risk===1&&k.scale!=='large'&&!!k.assignment&&k.assignment.environment.power==='supplied'&&(k.assignment.environment.mode==='day'||k.assignment.environment.mode==='evening'));
 const needsIndependent=dispatch&&existing.some(k=>k.graph);
 const needsRoutine=!!career?.dispatchCareerProfile;
 const hasRoutine=()=>offers.some(k=>k.dispatchCase?.careerBand===0&&k.status==='available'&&(responseIsQueued(k)?k.dispatchQueueDays!>0:k.deadline>day)&&(k.responseTiming??'planned')==='planned');
 const countOpen=()=>offers.filter(k=>k.status==='available').length;
 // Quiet duty days need not refill the board immediately. Routine work remains available.
 const encounterPressure=careerPressureFor(career);
 const dispatchTarget=2;
 const hasVaried=()=>offers.some(k=>k.status==='available'&&!responseIsQueued(k)&&k.deadline>=day&&(k.dispatchCase?.careerBand??0)>0&&!k.recoveryOperatorId);
 const needsVariety=!!encounterPressure&&!!career?.dispatchAuthorizations&&career.dispatchDepartment!.standing>=35;
 for(let i=0;i<20&&(needsRoutine?(countOpen()<dispatchTarget||!hasRoutine()||needsVariety&&!hasVaried()&&!offers.some(k=>responseIsQueued(k)&&(k.dispatchCase?.careerBand??0)>0)):
  (countOpen()<(conventional?target:3)||conventional&&!hasAccessible()||(needsIndependent&&!offers.some(k=>!k.graph&&!k.followUpOf&&k.status==='available'&&k.deadline>=day))));i++){
  const s=hash(seed^Math.imul(day+i,0x9e3779b9))||1;
  const id='ct-'+day+'-'+i+'-'+s.toString(16);
  if(existing.some(c=>c.id===id)||offers.some(c=>c.id===id))continue;
  const kindIndex=(i+day+seed%5)%CONTRACTS.length;
  const independent=conventional?offers.filter(k=>k.status==='available'&&!k.followUpOf&&!k.recoveryOperatorId&&!k.continuity):[];
  const first=independent.length===1?independent[0]:undefined;
  // Only the next new independent offer takes the contrast preference.
  // The accepted and previously generated offers remain their own snapshots.
  const rolledKind=CONTRACTS[kindIndex];
  const kind=first?.kind===rolledKind.kind?CONTRACTS[(kindIndex+1)%CONTRACTS.length]:rolledKind;
  const region=REGIONS[(s>>>5)%REGIONS.length];
  const intensity=(pressure[region]??0)>1?1:0;
  const risk=Math.max(1,Math.min(3,1+(s%3)+intensity)) as 1|2|3;
  const military=isOperationsCareer(career);
  const titles:Record<OperationKind,string>={clear:'Secure contested facility',intel:'Recover intelligence package',rescue:'Recover isolated personnel',hold:'Establish defensive position',capture:'Apprehend designated target'};
  const offer:Contract={id,seed:s,kind:kind.kind,scale:s%4===0?'large':s%4===1?'small':'medium',
   region,title:military?titles[kind.kind]:kind.title,
   description:kind.description,risk,intel:'scouted',
   reward:240+risk*230,deadline:day+2+(s%3),status:'available'};
  const band=needsRoutine&&!hasRoutine()?0:careerOfferBand(career,s,false,needsVariety&&!hasVaried());
  const authored=dispatch?assignDispatchCase(offer,[...archive,...offers].map(k=>k.dispatchCase?.incidentId).filter((id):id is string=>!!id)):conventional&&career?assignAuthoredCampaignContract(offer,'operations',assignmentBand(operationsTier(career)),[...archive,...offers],day,successes<2||!hasAccessible(),undefined,first?.assignment?.archetype):offer;
  const shaped=shapeIndependentCareerOffer(authored,band,encounterPressure);
  if(dispatch&&day>1&&shaped.dispatchCase)shaped.dispatchCase={...shaped.dispatchCase,environmentPolicy:2};
  if(dispatch&&day>1){
   const timing=contextualResponseWindow(shaped,{protectedRoutine:needsRoutine&&band===0&&!hasRoutine(),emergencyAlreadyOpen:offers.some(k=>k.status==='available'&&k.deadline>=day&&k.responseTiming==='immediate')});
   shaped.responseTiming=timing.responseTiming;shaped.offeredDay=day;shaped.deadline=day+timing.days;
  }
  // Offer-time disclosure uses the final authored mission/risk/timing.
  shaped.intel=freshOfferMapIntel(shaped,dispatch,offers,day);
  offers.push(dispatch?retainDispatchNarrative(shaped,[...archive,...offers].slice(-12).map(k=>k.narrative?.title??k.title)):shaped);
 }
 return [...archive,...offers];
}
export function newCampaign(seed:number,rules?:CampaignRules,name?:string,profile?:DispatchPatrolProfile):CampaignState{
 if(name!==undefined&&(!name.trim()||name.trim().length>40||/[\x00-\x1f\x7f]/.test(name)))
  throw Error('Invalid campaign name');
 const parsedRules=rules===undefined?undefined:readCampaignRules(rules);
 if(rules!==undefined&&!parsedRules)throw Error('Unsupported campaign rules');
 if(profile!==undefined&&(parsedRules?.template!=='dispatch'||!validDispatchPatrolProfile(profile)))throw Error('Unsupported career profile');
 const normalized=(seed>>>0)||1;
 const operators=(profile?['rook','moss']:['rook','moss','ash','vale']).map((id,i)=>startingOperator(id,i,normalized));
 if(parsedRules){
  const used:string[]=[];
  for(const [i,op] of operators.entries()){
   const identity=serviceIdentity(normalized,i,used);used.push(identity.callsign);
   const background=careerBackground(normalized,i,parsedRules.template);
   operators[i]={...op,...identity,background,skills:personnelBackgroundSkills(op,background),wardrobe:persistentIdentityLook(op.appearanceSeed,op.wardrobe??initialWardrobe())};
  }
 }
 if(profile)for(let i=0;i<operators.length;i++)operators[i]=issueDispatchPatrolOperator(operators[i]);
 return reconcileCampaignWeaponOwnership({version:1,id:'campaign-'+normalized.toString(16),seed:normalized,day:1,funds:profile?DISPATCH_PATROL_START.funds:1200,
  ...(profile?{dispatchCareerProfile:DISPATCH_PATROL_PROFILE}:{}),
  intelligence:rules?.template==='dispatch'?0:1,
  ...(name!==undefined?{name:name.trim()}:{}),
  operators,
  squadIds:operators.map(o=>o.id),
  contracts:createContracts(normalized,1,[],{},parsedRules?.template==='dispatch'),activeContractId:null,
  history:[],journal:[],appliedResults:[],serviceLinks:[],supplies:profile?{...DISPATCH_PATROL_START.supplies}:{medical:3,ammo:240,flash:4,wedges:8,cuffs:12},
  regionalPressure:Object.fromEntries(REGIONS.map(r=>[r,0])),
  inventory:{attachments:readAttachmentStock(null)},kitPresets:[],
  ...(parsedRules?{rules:parsedRules}:{}),
  ...(parsedRules?.template==='dispatch'?{
   dispatchDepartment:initialDispatchDepartment()}: {})});
}
/** Coherent service issue using the existing validated appearance/weapon issue path. */
function issueOperationsOperator(person:CampaignOperator,force?:OperationsForce):CampaignOperator{
 if(!force)return issueDispatchPilotOperator(person,OPERATIONS_START.reference);
 const profile=OPERATIONS_FORCES[force];
 const issued=issueDispatchPilotOperator(person,profile.reference,false);
 const {weapon,weaponConfiguration:baseConfiguration}=issueWeaponPreset(profile.weapon);
 const weaponConfiguration=setWeaponAttachment(baseConfiguration,'sling','sling-traditional');
 const medic=person.background==='Field Medical Support',leader=person.background==='Infantry Team Leader';
 const loadout=readEquipmentLoadout({version:1,slots:{...issued.loadout.slots,primary:'primary-'+weapon,
  head:'head-helmet',armor:'armor-soft',rig:'rig-full',belt:'belt-standard',backpack:medic?'backpack-medical':'backpack-field',
  medical:medic?'medical-trauma':'medical-basic',tactical:'tactical-none',utility:leader?'utility-radio':'utility-light'}},weapon,person.id);
 const wardrobe=readWardrobe({...issued.wardrobe,markings:undefined,helmetSetup:undefined,helmetField:undefined,
  ...(force==='eastern'?{headwearCamo:undefined,headwearColor:'postwar-green'}:{}),
  styles:{...issued.wardrobe?.styles,headwear:force==='western'?'pasgt':'soviet-steel',armorStyle:'soft-flak',
   rigStyle:force==='western'?'alice-lc2':'field-webbing',beltStyle:'duty-belt',packStyle:medic?'medic-pack':'field-pack'}});
 const candidate={...issued,weapon,weaponConfiguration,wardrobe,loadout,weaponSerialId:null,
  ...freshMagazineIssue(person.id,weapon,weaponConfiguration),armorCondition:initialArmorIntegrity(loadout),medicalSupplies:kitMedicalSupplies(loadout)};
 return issuePacklessCampaignCarry(candidate);
}
export function newOperationsCampaign(seed:number,force?:OperationsForce,name?:string):CampaignState{
 if(force!==undefined&&force!=='western'&&force!=='eastern')throw Error('Unknown conventional force');
 const base=newCampaign(seed,createCampaignRules('operations'),name??(force?OPERATIONS_FORCES[force].name:OPERATIONS_START.name));
 const operators=base.operators.map((o,i)=>{
  const background=i===3?'Field Medical Support':i===0&&force?'Infantry Team Leader':'Infantry';
  return issueOperationsOperator({...o,background,skills:personnelBackgroundSkills(o,background)},force);
 });
 const career:CampaignState={...base,operationsProfile:force?newOperationsProfile(force):OPERATIONS_PROFILE,
  funds:OPERATIONS_START.funds,operators,inventory:{attachments:readAttachmentStock(null)},contracts:[],
  ...(force?{command:{...initialCommandState(),catalog:startCommandCatalog(force)},logistics:initialLogistics(),operationsSuccessfulCount:0,supplies:{...base.supplies,flash:0,wedges:0}}:{})};
 const next=reconcileCampaignWeaponOwnership({...career,contracts:createContracts(career.seed,1,[],career.regionalPressure,false,career)});
 return force?enableCampaignGearEconomy(next):next;
}
export function migrateLegacyRoster(campaign:CampaignState,legacy:RosterState):CampaignState{
 if(!legacy||legacy.version!==1||!Array.isArray(legacy.members))return campaign;
 return reconcileCampaignWeaponOwnership({...campaign,operators:campaign.operators.map(operator=>{
  const old=legacy.members.find(m=>m.id===operator.id);
  if(!old)return operator;
  return {...operator,callsign:old.callsign.slice(0,24),
   missions:old.missions,successful:old.successful,injuries:old.injuries,
   recoveryDays:old.recovery,weapon:old.weapon,
    loadout:initialEquipmentLoadout(old.weapon),
    medicalSupplies:kitMedicalSupplies(initialEquipmentLoadout(old.weapon)),
    weaponConfiguration:resolveCatalogConfiguration(
      readWeaponConfiguration(old.weaponConfiguration,old.weapon),old.weapon,
      starterWeaponPreset(operator.id)),
    magazine:old.magazine,
   reserve:old.reserve,shotsFired:old.fired,
   magazines:readPersistentMagazines(operator.id,old.weapon,old.reserve,
    (old as {magazines?:unknown}).magazines),
   loadedMagazineId:readLoadedMagazineId(operator.id,old.weapon,
    (old as {loadedMagazineId?:unknown}).loadedMagazineId,
    readPersistentMagazines(operator.id,old.weapon,old.reserve,
     (old as {magazines?:unknown}).magazines))};
 })});
}
export function readCampaign(raw:string|null):CampaignState|null{
 if(!raw)return null;
 try{
  const x:unknown=JSON.parse(raw);
  if(!x||typeof x!=='object')return null;
  const c=x as CampaignState;
  if(c.equipmentEconomy!==undefined&&!validGearEconomy(c.equipmentEconomy))return null;
  const savedRules=(c as {rules?:unknown}).rules;
  const parsedRules=savedRules===undefined?undefined:readCampaignRules(savedRules);
  if(savedRules!==undefined&&!parsedRules)return null;
  if(c.operationsProfile!==undefined&&(!validOperationsProfile(c.operationsProfile)||parsedRules?.template!=='operations'))return null;
  if(c.responseCalendar!==undefined&&(parsedRules?.template!=='dispatch'||!validResponseCalendar(c.responseCalendar,c.day)))return null;
  if(c.name!==undefined&&(typeof c.name!=='string'||!c.name.trim()||
   c.name.length>40||/[\x00-\x1f\x7f]/.test(c.name)))return null;
  if(c.intelligence!==undefined&&(!Number.isInteger(c.intelligence)||
     c.intelligence<0||c.intelligence>9))return null;
  if(c.version!==1||!Number.isInteger(c.seed)||!Number.isInteger(c.day)||
     c.day<1||c.day>1000000||!Number.isFinite(c.funds)||
     !Array.isArray(c.operators)||c.operators.length>32||!Array.isArray(c.contracts)||
     c.contracts.length>300||!Array.isArray(c.history)||!Array.isArray(c.journal)||
     !Array.isArray(c.appliedResults)||!c.supplies||!Number.isFinite(c.supplies.ammo)||
     !Number.isFinite(c.supplies.medical))return null;
  for(const o of c.operators){
   if(!o||typeof o.id!=='string'||typeof o.callsign!=='string'||
    (o.aftercare!==undefined&&!validPersonnelAftercare(o.aftercare))||
    (o.medicalService!==undefined&&(!Number.isInteger(o.medicalService)||o.medicalService<0||o.medicalService>MAX_MEDICAL_SERVICE))||
     (o.serviceName!==undefined&&(typeof o.serviceName!=='string'||!o.serviceName.trim()||o.serviceName.length>80))||
    (o.confirmedDeathOperationId!==undefined&&(typeof o.confirmedDeathOperationId!=='string'||o.status!=='lost'||!!o.missingSinceOperationId||!Number.isInteger(o.confirmedDeathDay)))||
     !SKILL_NAMES.every(k=>Number.isFinite(o.skills?.[k])&&Number.isFinite(o.experience?.[k])&&Number.isFinite(o.aptitudes?.[k])))return null;
  }
  if((c.personnelArchive!==undefined||c.nextRecruitIndex!==undefined)&&(!operationsForce(c)||!validPersonnelArchive(c)))return null;
  if(new Set(c.operators.map(o=>o.id)).size!==c.operators.length||
    (c.serviceLinks!==undefined&&!validServiceLinks(c.serviceLinks,[...c.operators,...(c.personnelArchive??[])].map(o=>o.id))))return null;
   if(c.dispatchSetup!==undefined&&
    (parsedRules?.template!=='dispatch'||!validDispatchSetup(c.dispatchSetup)))return null;
  if(c.dispatchDepartment!==undefined&&
    (parsedRules?.template!=='dispatch'||
     !validDispatchDepartment(c.dispatchDepartment)))return null;
  if(c.dispatchCareerProfile!==undefined&&(parsedRules?.template!=='dispatch'||!validDispatchPatrolProfile(c.dispatchCareerProfile)||!c.dispatchDepartment))return null;
  if(c.dispatchAuthorizations!==undefined&&(!c.dispatchCareerProfile||!validAuthorizationState(c.dispatchAuthorizations)||c.dispatchAuthorizations.legacySuccessful>(c.dispatchDepartment?.successful??0)))return null;
  if(c.investigationEvidence!==undefined&&(!Array.isArray(c.investigationEvidence)||
    c.investigationEvidence.length>10000||!c.investigationEvidence.every(e=>e&&typeof e.sourceCaseId==='string'&&
    typeof e.scopeId==='string'&&validRecoveredIntelReceipt(e.receipt)&&
    (e.analyzedFor===undefined||typeof e.analyzedFor==='string')&&validEvidenceDate(e,c.day))||
    new Set(c.investigationEvidence.map(e=>e.sourceCaseId+'|'+e.receipt.id)).size!==c.investigationEvidence.length))return null;
  if(c.command!==undefined&&(!operationsForce(c)||!validCommandState(c.command)))return null;
  if(c.logistics!==undefined&&(!operationsForce(c)||!validLogistics(c.logistics,c.day)))return null;
  const commandReports=c.history.filter(r=>r?.commandReceipt!==undefined);
  if(commandReports.length&&!c.command)return null;
  if(c.command&&(operationsSuccessful(c)<commandCapacity(c.command).successful||c.operators.filter(o=>o.status!=='lost'&&o.status!=='retired').length>commandCapacity(c.command).roster))return null;
  for(const report of c.history){
   if(!report||typeof report!=='object')return null;
   const teamLimit=parsedRules?.template==='dispatch'||c.command?MAX_DEPLOYMENT_SIZE:4;
   const performance=gradedOperation(report);
   if(report.operationScore!==undefined&&!performance)return null;
   if(report.operationScoreBreakdown!==undefined&&!validOperationScoreBreakdown(report.operationScoreBreakdown,report.operationScore))return null;
   if(report.continuationOrder!==undefined&&(!operationsForce(c)||!validContinuationReceipt(report.continuationOrder,report)))return null;
   if(report.routineAllocation!==undefined&&(!operationsForce(c)||!validRoutineAllocation(report.routineAllocation)))return null;
   if(report.commandEvidence!==undefined&&(!operationsForce(c)||!validCommandEvidence(report.commandEvidence)))return null;
   if(report.commandReceipt!==undefined&&(!c.command||!validCommandReceipt(report.commandReceipt,report)||report.commandReceipt.after.tier>c.command.tier||report.commandReceipt.successfulAfter>operationsSuccessful(c)))return null;
   if(c.command&&(!Array.isArray(report.participatingIds)||report.participatingIds.length>MAX_DEPLOYMENT_SIZE))return null;
   if(report.dispatchFunding?.version===2&&(!performance||report.dispatchFunding.conductSupport!==(!report.dispatchConduct||report.dispatchConduct.seriousHarm?0:GRADE_CONSEQUENCES[performance.grade].bonus)))return null;
   if(report.dispatchFunding!==undefined&&(!c.dispatchAuthorizations||!validFundingReceipt(report.dispatchFunding)||report.dispatchCareer?.operatingSupport!==report.dispatchFunding.conductSupport))return null;
   if(report.dispatchAuthorization!==undefined&&(!c.dispatchAuthorizations||!validAuthorizationReceipt(report.dispatchAuthorization)||authorizationReceiptIds(report.dispatchAuthorization).some(id=>!c.dispatchAuthorizations!.earned.includes(id))))return null;
   if(report.dispatchGrants!==undefined&&(!c.dispatchCareerProfile||!validCareerGrantReceipt(report.dispatchGrants,report.dispatchProgression)))return null;
   if(report.dispatchProgression!==undefined&&(!c.dispatchCareerProfile||!validDispatchProgressionReceipt(report.dispatchProgression)||report.dispatchProgression.successfulAfter>(c.dispatchDepartment?.successful??0)||(report.outcome!=='success'&&report.dispatchProgression.successfulAfter!==report.dispatchProgression.successfulBefore)))return null;
   if(report.recoveredEvidence!==undefined&&(!Array.isArray(report.recoveredEvidence)||
    report.recoveredEvidence.length>7||!report.recoveredEvidence.every(validRecoveredIntelReceipt)||
    new Set(report.recoveredEvidence.map(i=>i.id)).size!==report.recoveredEvidence.length))return null;
   if(report.dispatchConductEvidence!==undefined&&(parsedRules?.template!=='dispatch'||!validConductEvidence(report.dispatchConductEvidence)))return null;
   if(report.dispatchConduct!==undefined&&(parsedRules?.template!=='dispatch'||!validConductEvidence(report.dispatchConductEvidence)||!validConductReceipt(report.dispatchConduct)))return null;
   if(report.dispatchCareer!==undefined&&
     (parsedRules?.template!=='dispatch'||
      !validDispatchCareerReceipt(report.dispatchCareer)))return null;
   if(report.deceasedIds!==undefined&&(!Array.isArray(report.deceasedIds)||report.deceasedIds.length>teamLimit||
    new Set(report.deceasedIds).size!==report.deceasedIds.length||
    !report.deceasedIds.every(id=>typeof id==='string'&&report.participatingIds.includes(id)&&report.casualties.includes(id))))return null;
   if(report.replayId!==undefined&&(typeof report.replayId!=='string'||report.replayId.length>512))return null;
   if(report.handedOverIds!==undefined&&(!Array.isArray(report.handedOverIds)||
    parsedRules?.template!=='dispatch'||report.handedOverIds.length>teamLimit||
    new Set(report.handedOverIds).size!==report.handedOverIds.length||
    !report.handedOverIds.every(id=>typeof id==='string'&&report.participatingIds.includes(id))))return null;
   if(report.missingRecoveredId!==undefined&&
     typeof report.missingRecoveredId!=='string')return null;
   if(report?.dispatchForce!==undefined&&

     (parsedRules?.template!=='dispatch'||
      !validDispatchForceHistory(report.dispatchForce)))return null;
  }
  for(const contract of c.contracts){
   if(!contract||!normalizeMapSize(contract.scale))return null;
   const before=contract.scale,canonical=normalizeMapSize(before)!;
   const alias=legacyMapSize(before),recorded=legacyMapSize(contract.legacyMapScale);
   if(Object.hasOwn(contract,'legacyMapScale')&&(!recorded||alias||normalizeMapSize(recorded)!==canonical))return null;
   if(alias){contract.scale=canonical;contract.legacyMapScale=alias;}
   if(typeof contract.id!=='string'||!Number.isInteger(contract.seed)||
     !CONTRACTS.some(k=>k.kind===contract.kind)||
     !validResponseSchedule(contract,parsedRules?.template==='dispatch')||
     (contract.responseTiming!==undefined&&(parsedRules?.template!=='dispatch'||!['immediate','urgent','planned'].includes(contract.responseTiming)))||
     (contract.recoveryOperatorId!==undefined&&
       (typeof contract.recoveryOperatorId!=='string'||
        !c.operators.some(o=>o.id===contract.recoveryOperatorId)))||
     (contract.recoveryWindow!==undefined&&(contract.recoveryWindow!=='urgent'||
       parsedRules?.template!=='operations'||!contract.recoveryOperatorId))||
     (contract.openingReadiness!==undefined&&!validOpeningReadinessSelection(contract.openingReadiness))||
     (contract.threatIntel!==undefined&&!['low','medium','high'].includes(contract.threatIntel))||
     (contract.objectiveIntel!==undefined&&
       !(['unknown','approximate','confirmed'] as string[]).includes(contract.objectiveIntel))||
     (contract.graph!==undefined&&(parsedRules?.template!=='dispatch'||
      !validDispatchGraphCase(contract.graph,contract)))||
     (contract.dispatchCase!==undefined&&
       (parsedRules?.template!=='dispatch'||
        (!validDispatchCase(contract.dispatchCase,contract.kind)||
         ((contract.dispatchCase.hostileLimit!==undefined||contract.dispatchCase.careerBand!==undefined)&&!c.dispatchCareerProfile)))))return null;
   if(contract.continuityDeclined!==undefined&&(contract.continuityDeclined!==true||!contract.continuity||contract.status!=='expired'))return null;
   if(contract.assignment!==undefined&&(!operationsForce(c)||!validCampaignAssignment(contract.assignment,contract.kind)))return null;
   if(contract.narrative!==undefined&&(parsedRules?.template!=='dispatch'||!validDispatchNarrative(contract.narrative,contract)))return null;
   const band=contract.dispatchCase?.careerBand;
   if(band!==undefined){
     const p=contract.dispatchCase?.pressure;
     const shape=pressureCaseShape(contract.seed,band,p);
     if(p?(p.version===2?(!c.dispatchAuthorizations||!c.dispatchCareerProfile||!contract.graph||!contract.followUpOf||!!contract.recoveryOperatorId||!validInvestigationLineage(c.contracts,contract)):
       (!careerPressureFor(c)||p.tier>careerPressureFor(c)!.tier||!!contract.followUpOf||!!contract.recoveryOperatorId)):
       band>(c.dispatchAuthorizations?authorizedChapter(c.dispatchAuthorizations):careerCaseBandForSuccess(c.dispatchDepartment?.successful??0)))return null;
     if(contract.scale!==shape.scale||contract.risk!==shape.risk)return null;
    }
  }
  if(!validOperationalBoard(c))return null;
  if(operationsForce(c)&&!validOperationsIntelArchive(c))return null;
  if(c.contracts.some(k=>k.acceptedIntel!==undefined&&(!operationsForce(c)||!validAcceptedIntel(c,k))))return null;
  const graphRows=c.contracts.filter(k=>k.graph);
  if(graphRows.length>MAX_GRAPH_NODES||new Set(graphRows.map(k=>k.id)).size!==graphRows.length||
    new Set(graphRows.map(k=>k.graph!.rootId)).size>MAX_GRAPH_ROOTS||graphRows.some(k=>{
     const g=k.graph!;
     const root=graphRows.find(row=>row.id===g.rootId);
     return !root||root.graph?.templateId!==g.templateId||
      g.sources.some(s=>{
       const source=graphRows.find(row=>row.id===s.contractId&&row.graph?.rootId===g.rootId);
       if(!source||(source.status!=='completed'&&source.status!=='failed'))return true;
       const report=c.history.find(r=>r.contractId===s.contractId);
       if(!report)return false; // bounded report archive may rotate before graph records
       if(s.trigger==='objective')return report.outcome!=='success'||!report.objective;
       if(!s.receiptId)return false; // original v1 source records had no receipt identity
       return !report.recoveredEvidence?.some(r=>r.id===s.receiptId&&
        (s.trigger==='records'?(r.kind==='documents'||r.kind==='digital'):r.kind==='communications'));
      });
    }))return null;
  const deploymentLimit=campaignDeploymentCapacity({...c,rules:parsedRules??undefined});
  if((c.dispatchCareerProfile||isOperationsCareer(c))&&(!Array.isArray(c.squadIds)||c.squadIds.length>deploymentLimit))return null;
  const fallback=c.operators.slice(0,Math.min(4,deploymentLimit)).map(o=>o.id);
  const chosen=Array.isArray(c.squadIds)&&(parsedRules?.template==='dispatch'||isOperationsCareer(c)?c.squadIds.length<=deploymentLimit:c.squadIds.length===4)&&
   new Set(c.squadIds).size===c.squadIds.length&&
   c.squadIds.every(id=>c.operators.some(o=>o.id===id))?
   [...c.squadIds]:fallback;
  if(isOperationsCareer(c)&&(!Array.isArray(c.squadIds)||new Set(c.squadIds).size!==c.squadIds.length||c.squadIds.some(id=>!c.operators.some(o=>o.id===id))))return null;
  // Repair impossible retired assignments in imported saves, but never silently
  // replace a missing/deceased or recovering career. Keep an unavailable slot
  // if there is no ready unassigned replacement.
  for(let slot=0;slot<chosen.length;slot++){
   if(c.operators.find(o=>o.id===chosen[slot])?.status!=='retired')continue;
   const replacement=c.operators.find(o=>o.status!=='retired'&&o.status!=='lost'&&
    canDeployPersonnel(o,campaignDutyPolicy({...c,rules:parsedRules??undefined}))&&!chosen.includes(o.id));
   if(replacement)chosen[slot]=replacement.id;
  }
  const legacyStock=(c.inventory as unknown as {weapons?:Record<string,unknown>}|undefined)?.weapons;
  // Explicit absence is valid in every mode; never normalize it into an issued
  // catalog gun or accept hidden primary ammo/serial claims.
  if(c.operators.some(o=>!hasIssuedPrimary(o.loadout)&&(o.weaponSerialId!=null||o.magazine!==0||o.reserve!==0||o.loadedMagazineId!==''||!Array.isArray(o.magazines)||o.magazines.length!==0)))return null;
  const operators=c.operators.map((o,i)=>{
   const absent=!hasIssuedPrimary(o.loadout);
   const config=absent?initialWeaponConfiguration(o.weapon):resolveCatalogConfiguration(readWeaponConfiguration(
    (o as {weaponConfiguration?:unknown}).weaponConfiguration,o.weapon),o.weapon,
    starterWeaponPreset(o.id));
   const reserve=Number.isFinite(o.reserve)?Math.max(0,Math.floor(o.reserve)):0;
   const parsed=readPersistentMagazines(o.id,o.weapon,reserve,
    (o as {magazines?:unknown}).magazines,
    300);
   const fitted=absent?{magazine:0,reserve:0,magazines:[]}:fitMagazineInventory(o.id,o.weapon,config,o.magazine,reserve,parsed);
   return {...o,...(parsedRules?.template==='dispatch'&&!o.serviceName?{serviceName:serviceIdentity(c.seed,i).serviceName}:{}),...fitted,
    loadedMagazineId:absent?'':readLoadedMagazineId(o.id,o.weapon,
     (o as {loadedMagazineId?:unknown}).loadedMagazineId,fitted.magazines),
   loadout:readEquipmentLoadout((o as {loadout?:unknown}).loadout,absent?null:o.weapon,o.id),
   wardrobe:readWardrobe((o as {wardrobe?:unknown}).wardrobe),
   squadColor:readSquadColor((o as {squadColor?:unknown}).squadColor)??SQUAD_IDENTIFICATION_COLORS[
    Math.max(0,c.operators.indexOf(o))%SQUAD_IDENTIFICATION_COLORS.length],
   medicalSupplies:normalizedMedicalSupplies((o as {medicalSupplies?:unknown}).medicalSupplies,
    kitMedicalSupplies(readEquipmentLoadout((o as {loadout?:unknown}).loadout,absent?null:o.weapon,o.id))),
    weaponConfiguration:config,
   armorCondition:normalizedArmorCondition((o as {armorCondition?:unknown}).armorCondition,
    readEquipmentLoadout((o as {loadout?:unknown}).loadout,absent?null:o.weapon,o.id)),
   ...((o as {fieldRestockLayout?:unknown}).fieldRestockLayout!==undefined?
    {fieldRestockLayout:sanitizedFieldRestockPreference(
      (o as {fieldRestockLayout?:unknown}).fieldRestockLayout,
      readEquipmentLoadout((o as {loadout?:unknown}).loadout,absent?null:o.weapon,o.id))}:{ }),
   trait:typeof o.trait==='string'?o.trait:'Experienced Operator',
   distinctions:Array.isArray(o.distinctions)?
    o.distinctions.filter((x):x is string=>typeof x==='string').slice(0,32):[]
  };});
  // Repair only a verified historical contradiction. Never infer survival
  // from a grade, victory, name, or absence of a death record.
  const repairedCustody=new Set<string>();
  if(parsedRules?.template==='dispatch'&&!c.activeContractId)for(let i=0;i<operators.length;i++){
   const o=operators[i]!;
   if(o.status!=='lost'||o.confirmedDeathOperationId||!o.missingSinceOperationId)continue;
   const report=c.history.find(h=>h.id===o.missingSinceOperationId);
   if(!report||!report.participatingIds.includes(o.id)||report.deceasedIds?.includes(o.id))continue;
   const custody=report.evacuatedIds?.includes(o.id)||report.extractedIds?.includes(o.id)||
    (report.outcome==='success'&&report.handedOverIds?.includes(o.id));
   if(!custody)continue;
   const performance=report.performance?.find(p=>p.id===o.id);
   const evidence={downed:report.casualties.includes(o.id),evacuated:true,leftBehind:false,
    stabilized:!!report.stabilizedIds?.includes(o.id),critical:!!report.criticalIds?.includes(o.id),
    structured:report.stabilizedIds!==undefined||report.criticalIds!==undefined,
    injuryStage:performance?.newInjuryStage??performance?.injuryStage??0};
   const pressure=!!c.dispatchAuthorizations&&!!c.contracts.find(k=>k.id===report.contractId)?.dispatchCase?.pressure;
   const assessment=(pressure?assessPressureAftercare:assessCampaignAftercare)(evidence);
   const recoveryDays=Math.max(0,assessment.recoveryDays-Math.max(0,c.day-report.day-1));
   // Keep accrued experience and all recorded inventory. No new grants or
   // refund, and no retrospective payout or operation-score rewrite.
   const aftercare=updatedAftercare(o.aftercare,assessment,report.id,false);
   operators[i]={...o,status:'reserve',missingSinceOperationId:undefined,recoveryDays,
    injuries:recoveryDays?o.injuries:0,aftercare};
   repairedCustody.add(o.id);
  }
  // Legacy saves have no separate HQ field stock; don't invent reserves.
  const rawStock=c.supplies as CampaignState['supplies']&
   {wedges?:unknown;cuffs?:unknown;smoke?:unknown;frag?:unknown;'door-charge'?:unknown;'chem-light'?:unknown};
  const validStock=(x:unknown):number|null=>
   x===undefined?0:typeof x==='number'&&Number.isInteger(x)&&
   x>=0&&x<=FIELD_STOCK_LIMIT?x:null;
  const wedges=validStock(rawStock.wedges),cuffs=validStock(rawStock.cuffs);
  const smoke=validStock(rawStock.smoke),frag=validStock(rawStock.frag),chargeStock=validStock(rawStock['door-charge']),markerStock=validStock(rawStock['chem-light']);
  if(wedges===null||cuffs===null||smoke===null||frag===null||chargeStock===null||markerStock===null)return null;
  if(c.dispatchCareerProfile&&!validCareerEquipmentInventory({...c,operators}))return null;
  if(c.command?.catalog&&c.command.catalog.force!==operationsForce(c))return null;
  if(commandReports.some(report=>[report.commandReceipt!.before.catalog,report.commandReceipt!.after.catalog].some(catalog=>catalog&&catalog.force!==operationsForce(c))))return null;
  if(c.operationsSuccessfulCount!==undefined&&(!operationsForce(c)||!Number.isSafeInteger(c.operationsSuccessfulCount)||c.operationsSuccessfulCount<0||c.operationsSuccessfulCount>=c.day||c.operationsSuccessfulCount<new Set(c.history.filter(r=>r.outcome==='success').map(r=>r.id)).size))return null;
  if(commandReports.length){
   const same=(a:CommandState,b:CommandState)=>a.confidence===b.confidence&&a.merit===b.merit&&a.tier===b.tier;
   const contractIndex=new Map(c.contracts.map(k=>[k.id,k]));
   for(let i=0;i<commandReports.length;i++){
    const report=commandReports[i],receipt=report.commandReceipt!,prior=commandReports[i-1]?.commandReceipt;
    const retained=contractIndex.get(report.contractId);
    if(retained&&retained.reward!==receipt.allocation||prior&&(!same(prior.after,receipt.before)||prior.successfulAfter!==receipt.successfulBefore||
     (!sameCommandCatalog(prior.after.catalog,receipt.before.catalog)&&
      !(prior.after.catalog===undefined&&receipt.before.catalog?.baseline===prior.after.tier&&!receipt.before.catalog.earned.length))))return null;
   }
   const last=commandReports.at(-1)!.commandReceipt!;
   if(!c.command||!same(last.after,c.command)||!sameCommandCatalog(last.after.catalog,c.command.catalog)||last.successfulAfter!==operationsSuccessful(c))return null;
  }
  if(c.history.some(report=>report.operationContext!==undefined&&(!isOperationsCareer(c)||!validOperationContextSnapshot(report.operationContext))))return null;
  if(c.history.some(report=>report.narrativeSnapshot!==undefined&&(parsedRules?.template!=='dispatch'||!validDispatchNarrativeSnapshot(report.narrativeSnapshot,report.contractId))))return null;
  if(c.contracts.some(k=>responseIsQueued(k))&&!c.dispatchCareerProfile)return null;
   const normalizedBoard=reconcileDispatchCaseBoard({...c,rules:parsedRules??undefined});
   const contracts=parsedRules?.template==='dispatch'?normalizedBoard.contracts.map(k=>k.status==='available'&&k.recoveryOperatorId&&repairedCustody.has(k.recoveryOperatorId)?{...k,status:'expired' as const}:k.status==='available'?retainDispatchNarrative(k):k):operationsForce(c)&&!c.activeContractId?createContracts(c.seed,c.day,c.contracts,c.regionalPressure,false,c):c.contracts;
  const restoredIntel=operationsForce(c)&&!c.contracts.some(k=>k.acceptedIntel!==undefined)?restoreOperationsIntel(c):undefined;
  return reconcileCampaignWeaponOwnership({...c,...(restoredIntel!==undefined?{investigationEvidence:restoredIntel}:{}),...(operationsForce(c)?{operationsSuccessfulCount:operationsSuccessful(c),command:c.command??initialCommandState(operationsTier(c)),logistics:c.logistics??initialLogistics()}:{}),contracts,squadIds:(parsedRules?.template==='dispatch'||isOperationsCareer(c))&&!c.activeContractId?chosen.filter(id=>!repairedCustody.has(id)&&operators.some(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired')):chosen,operators,
    journal:[...c.journal,...[...repairedCustody].map(id=>({id:'custody-repair-'+id+'-'+c.day,day:c.day,operatorId:id,kind:'casualty-aftercare',detail:'Verified recovery receipt reconciled; restored to reserve without reissuing equipment'}))].slice(-1000),inventory:{
      serializedWeapons:(c.inventory as {serializedWeapons?:unknown})?.serializedWeapons as SerializedWeapon[]|undefined,
       ...(c.inventory?.catalogVersion===1?{catalogVersion:1 as const}:{}),
     ...(c.inventory?.shields!==undefined?{shields:readShieldStock(c.inventory.shields)}:{}),
     attachments:readAttachmentStock((c.inventory as {attachments?:unknown})?.attachments)},
    supplies:{...c.supplies,wedges,cuffs,
     ...(rawStock.smoke!==undefined?{smoke}:{}),...(rawStock.frag!==undefined?{frag}:{}),...(rawStock['door-charge']!==undefined?{'door-charge':chargeStock}:{}),...(rawStock['chem-light']!==undefined?{'chem-light':markerStock}:{}),
     flash:Number.isFinite(c.supplies.flash)?
     Math.max(0,Math.min(1000,Math.floor(c.supplies.flash))):4},
    kitPresets:readKitPresets((c as {kitPresets?:unknown}).kitPresets),
    ...(parsedRules?{rules:parsedRules}:{}),
   regionalPressure:Object.fromEntries(REGIONS.map(region=>
   [region,Math.max(-3,Math.min(3,Number.isFinite(c.regionalPressure?.[region])?
    c.regionalPressure[region]:0))]))},legacyStock);
 }catch{return null;}
}
/** Declining optional military work closes that offer only. No calendar,
 * progression, pressure, funding, or resource mutation. */
export function declineOperationalContinuation(c:CampaignState,id:string):CampaignState{
 if(c.activeContractId||!operationsForce(c))return c;
 const k=c.contracts.find(x=>x.id===id&&x.continuity&&x.status==='available'&&x.deadline>=c.day);
 if(!k)return c;
 const contracts=c.contracts.map(x=>x.id===id?{...x,status:'expired' as const,continuityDeclined:true as const}:x);
 return {...c,contracts:createContracts(c.seed,c.day,contracts,c.regionalPressure,false,c)};
}
export function acceptContract(c:CampaignState,id:string,openingReadiness?:OpeningReadinessSelection):CampaignState{
 if(c.activeContractId||operationsForce(c)&&!campaignSquadPresent(c))return c;
 const found=c.contracts.find(k=>k.id===id&&responseIsActionable(k,c.day));
 if(!found)return c;
 if(found.recoveryOperatorId&&!c.operators.some(o=>
   o.id===found.recoveryOperatorId&&o.status==='lost'&&!o.confirmedDeathOperationId&&
   !!o.missingSinceOperationId))return c;
 c=restoreDispatchReadiness(c);
 return {...c,activeContractId:id,contracts:c.contracts.map(k=>{
  if(k.id!==id)return k;
  const {deferredUntil:_,...rest}=k;
  return {...(c.rules?.template==='dispatch'?retainDispatchNarrative(rest):rest),status:'accepted' as const,...(c.rules?.template==='dispatch'?{acceptedDay:c.day}:{}),
   ...(operationsForce(c)?{acceptedIntel:snapshotAcceptedIntel(c,k)}:{}),
   ...(openingReadiness&&validOpeningReadinessSelection(openingReadiness)?{openingReadiness:structuredClone(openingReadiness)}:{})};
 })};
}
export function resolveOperation(c:CampaignState,r:CampaignReport):CampaignState{
 if(c.appliedResults.includes(r.id)||c.activeContractId!==r.contractId)return c;
 const contract=c.contracts.find(k=>k.id===r.contractId&&k.status==='accepted');
 if(!contract)return c;
 const performance=gradedOperation(r);
 if(r.operationScore!==undefined&&!performance)return c;
 if(r.operationScoreBreakdown!==undefined&&!validOperationScoreBreakdown(r.operationScoreBreakdown,r.operationScore))return c;
 if(r.commandEvidence!==undefined&&(!operationsForce(c)||!validCommandEvidence(r.commandEvidence)))return c;
 if(operationsForce(c)&&r.recoveredEvidence!==undefined&&(!Array.isArray(r.recoveredEvidence)||r.recoveredEvidence.length>7||!r.recoveredEvidence.every(validRecoveredIntelReceipt)||new Set(r.recoveredEvidence.map(e=>e.id)).size!==r.recoveredEvidence.length))return c;
 const force=operationsForce(c);
 const commandBefore=c.command??initialCommandState(operationsTier(c));
 const commandCycle=force?settleCommand(commandBefore.catalog?commandBefore:{...commandBefore,catalog:startCommandCatalog(force,commandBefore.tier)},operationsSuccessful(c),contract,r):null;
 const gained=commandCycle?commandCycle.receipt.net:r.outcome==='success'?contract.reward:0;
 // Dispatch service settlement is pure and opt-in. Unreviewed historical
 // evidence never becomes a fictitious clean-force finding.
 const conduct=c.rules?.template==='dispatch'?assessDispatchConduct(r,contract):null;
 const authorizationBase=c.dispatchCareerProfile?(c.dispatchAuthorizations??(conduct?migrateAuthorizations(c.dispatchDepartment?.successful??0,(kind,id)=>{const threshold=careerUnlockThreshold(kind,id);return threshold!==null&&threshold<=(c.dispatchDepartment?.successful??0);}):undefined)):undefined;
 const funding=c.dispatchAuthorizations?assessCareerFunding(c,contract,conduct,performance):null;
 const departmentCycle=c.rules?.template==='dispatch'?
  (funding?advanceDispatchDepartment(c.dispatchDepartment,r,careerStandingDelta(conduct,performance),funding.conductSupport):c.dispatchCareerProfile&&conduct?advanceDispatchDepartment(c.dispatchDepartment,r,performance?careerStandingDelta(conduct,performance):conduct.requestedDelta):advanceDispatchDepartment(c.dispatchDepartment,r)):null;

 const progression=!authorizationBase&&departmentCycle&&dispatchCareerProgress(c)?dispatchProgressionReceipt(c.dispatchDepartment!.successful,departmentCycle.state.successful):undefined;
 const participants=new Set(r.participatingIds);
 const casualties=new Set(r.casualties);
 const deceased=new Set((r.deceasedIds??[]).filter(id=>participants.has(id)&&casualties.has(id)));
 const stabilized=new Set(r.stabilizedIds??[]);
 const critical=new Set(r.criticalIds??[]);
 const evacuated=new Set([...(r.evacuatedIds??[]),...(c.rules?.template==='dispatch'&&r.outcome==='success'?r.handedOverIds??[]:[])]);
 const recovered=new Set([...evacuated,...(r.extractedIds??[])]);
 const missing=new Set((r.leftBehindIds??[]).filter(id=>participants.has(id)&&!deceased.has(id)&&!recovered.has(id)));
 const gainedSkills:SkillGains[]=[];
 const careerEvents:CareerEvent[]=[];
 // Withdrawal is not an automatic fatality. Record custody and recovery
 // facts separately from the existing combat medical authority.
 if(r.disposition==='withdrawn')for(const id of new Set([
   ...(r.extractedIds??[]),...(r.evacuatedIds??[])]))if(participants.has(id))
  careerEvents.push({id:r.id+'-'+id+'-withdrawal',day:c.day,
   operatorId:id,operationId:r.id,kind:'withdrawal',
   detail:'Withdrew from '+contract.title});
 for(const id of r.evacuatedIds??[])if(participants.has(id))
  careerEvents.push({id:r.id+'-'+id+'-evacuated',day:c.day,
   operatorId:id,operationId:r.id,kind:'casualty-evacuated',
   detail:'Physically evacuated from '+contract.title});
 // Successful extraction, not a desk pickup, confers service credit.
 for(const [id,raw] of Object.entries(r.intelRecoveryBy??{})){
  if(!participants.has(id)||typeof raw!=='number'||!Number.isFinite(raw)||raw<=0)continue;
  const count=Math.min(6,Math.floor(raw));
  if(count===0)continue;
  careerEvents.push({id:r.id+'-'+id+'-intel-extracted',day:c.day,
   operatorId:id,operationId:r.id,kind:'intel-recovered',
   detail:'Carried '+count+' verified intelligence item'+(count===1?'':'s')+
     ' out of '+contract.title});
 }
 for(const id of missing)if(participants.has(id))
  careerEvents.push({id:r.id+'-'+id+'-unrecovered',day:c.day,
   operatorId:id,operationId:r.id,
   kind:casualties.has(id)?'operator-missing':'unrecovered',
   detail:casualties.has(id)?
     'Missing after '+contract.title+'; fate unconfirmed':
     'Not recovered at extraction during '+contract.title});
 const issuedParticipants=c.operators.filter(o=>participants.has(o.id)&&o.status!=='lost'&&o.status!=='retired');
 const medicalReceipts=reconcileMedicalReceipts(issuedParticipants.map(o=>({id:o.id,before:o.medicalSupplies,capacity:kitMedicalSupplies(o.loadout),raw:r.medicalRemaining?.[o.id]})));
 let recoveredShields:ShieldIssue[]|undefined;
 const operators=c.operators.map(o=>{
  if(o.status==='lost'||o.status==='retired')return o;
  if(!participants.has(o.id)){
   return advancePersonnelRecovery(o);
  }
  if(o.missions===0)careerEvents.push({id:r.id+'-'+o.id+'-first',day:c.day,operatorId:o.id,
   operationId:r.id,kind:'first-deployment',detail:'First field operation'});
  if(r.outcome==='success'&&o.successful===0)careerEvents.push({
   id:r.id+'-'+o.id+'-success',day:c.day,operatorId:o.id,operationId:r.id,
   kind:'first-success',detail:'First successful operation'});
  const performance=r.performance?.find(p=>p.id===o.id);
  const newInjury=performance?.newInjuryStage??performance?.injuryStage??0;
  if(newInjury)careerEvents.push({id:r.id+'-'+o.id+'-wound',
   day:c.day,operatorId:o.id,operationId:r.id,kind:'wounded',
   detail:'Wounded during '+contract.title});
  if(deceased.has(o.id)){
   careerEvents.push({id:r.id+'-'+o.id+'-death',day:c.day,operatorId:o.id,operationId:r.id,
    kind:'operator-deceased',detail:'Confirmed deceased during '+contract.title});
   let loadout=o.loadout;
   // Explicit settlement can recover an issued object from a deceased member;
   // a legacy report never invents a recovered item. Keep bounded stock.
   if(o.loadout.shield&&r.shieldRemaining&&Object.prototype.hasOwnProperty.call(r.shieldRemaining,o.id)){
    const remaining=settledShieldIssue(o.loadout.shield,r.shieldRemaining[o.id]);
    if(!remaining||(recoveredShields??c.inventory.shields??[]).length<SHIELD_STOCK_LIMIT){
     if(remaining){recoveredShields??=readShieldStock(c.inventory.shields);recoveredShields.push(remaining);}
     loadout={...o.loadout};delete loadout.shield;
    }
   }
   const field=reconcileCampaignFieldInventory(loadout,o.magazines,r.fieldRemaining?.[o.id]);
   if(field)loadout={...loadout,fieldInventory:field};
   return {...o,loadout,medicalSupplies:medicalReceipts.get(o.id)??o.medicalSupplies,status:'lost' as const,missingSinceOperationId:undefined,
    confirmedDeathOperationId:r.id,confirmedDeathDay:c.day,recoveryDays:0,injuries:3,
    missions:o.missions+1,successful:o.successful+(r.outcome==='success'?1:0)};
  }
  const unrecoveredCasualty=missing.has(o.id)&&casualties.has(o.id);
  const unavailable=unrecoveredCasualty||(isOperationsCareer(c)&&missing.has(o.id));
  const aftercare=(c.dispatchAuthorizations&&contract.dispatchCase?.pressure?assessPressureAftercare:assessCampaignAftercare)({
   downed:casualties.has(o.id),evacuated:recovered.has(o.id),
   leftBehind:unrecoveredCasualty,stabilized:stabilized.has(o.id),
   critical:critical.has(o.id),
   structured:r.stabilizedIds!==undefined||r.criticalIds!==undefined,
   injuryStage:newInjury
  });
  if(casualties.has(o.id)&&recovered.has(o.id))careerEvents.push({
    id:r.id+'-'+o.id+'-aftercare',day:c.day,operatorId:o.id,
    operationId:r.id,kind:'casualty-aftercare',
    detail:r.handedOverIds?.includes(o.id)?'Transferred to medical support on scene · '+aftercareDescription(aftercare).replace('physically evacuated','received into medical care'):aftercareDescription(aftercare)});
  const aftercareRecord=c.rules?.template==='dispatch'?
   (aftercare.recoveryDays<Math.max(0,o.recoveryDays-1)?o.aftercare:updatedAftercare(o.aftercare,aftercare,r.id,
   (newInjury>=3||critical.has(o.id))&&recovered.has(o.id)&&!unrecoveredCasualty&&r.criticalIds!==undefined)):undefined;
  const base={...o,
   ...(aftercareRecord?{aftercare:aftercareRecord}:{}),
   medicalService:medicalServiceCredit(o,r),
   // Missing is not recovered, discharged or confirmed dead. Preserve the
   // veteran until a future verified recovery pathway exists.
   ...(unavailable?{
      status:'lost' as const,missingSinceOperationId:r.id}:{}),
   medicalSupplies:medicalReceipts.get(o.id)??o.medicalSupplies,missions:o.missions+1,
   successful:o.successful+(r.outcome==='success'?1:0),
   // Exactly one day passes at settlement; severity comes from physical
   // custody and real end-state triage, never narrative-only reports.
   recoveryDays:Math.max(0,o.recoveryDays-1,aftercare.recoveryDays)};
  const progressed=performance?
   progressOperator(base,performance,r.outcome==='success'):null;
  if(progressed)gainedSkills.push(progressed.gains);
  // Progression owns skills/ammo; verified aftercare is the only recovery
  // authority at settlement. Do not reapply its legacy stage-times-two fallback.
  const current={...(progressed?.operator??base),recoveryDays:base.recoveryDays,
   injuries:base.recoveryDays===0?0:Math.max(o.injuries,newInjury,casualties.has(o.id)?2:0)};
  // The reporter's actual surviving magazines are already restored above,
  // before physical carrier validation. Legacy reports leave the kit alone.
  const settled=r.fieldRemaining?.[o.id]===undefined?null:
   reconcileCampaignFieldInventory(current.loadout,current.magazines,
    r.fieldRemaining[o.id]);
  const withField=settled?{...current,
   fieldRestockLayout:current.fieldRestockLayout??
    fieldRestockPreference(o.loadout),
   loadout:{...current.loadout,fieldInventory:settled}}:current;
  const before=o.loadout.secondary;
  const raw=r.secondaryRemaining?.[o.id];
  const secondary=raw&&before?.weapon?readSecondaryEquipment(raw,o.id):undefined;
  const issuedIds=new Set([before?.loadedMagazineId,...(before?.spareMagazines??[]).map(m=>m.id)]);
  const validSecondary=!!secondary&&!!before&&secondary.weapon===before.weapon&&
   secondaryRoundTotal(secondary)<=secondaryRoundTotal(before)&&
    (!c.dispatchCareerProfile||JSON.stringify(secondary.customization)===JSON.stringify(before.customization))&&
   issuedIds.has(secondary.loadedMagazineId)&&secondary.spareMagazines.every(m=>issuedIds.has(m.id));
  let withKit=validSecondary?{...withField,loadout:{...withField.loadout,secondary}}:withField;
  if(o.loadout.shield&&r.shieldRemaining&&Object.prototype.hasOwnProperty.call(r.shieldRemaining,o.id)){
   const shield=settledShieldIssue(o.loadout.shield,r.shieldRemaining[o.id]);
   const loadout={...withKit.loadout};if(shield)loadout.shield=shield;else delete loadout.shield;
   withKit={...withKit,loadout};
  }
  return performance?{...withKit,armorCondition:missionArmorCondition(
   o.armorCondition,performance,initialArmorIntegrity(o.loadout))}:withKit;
 });
 const settledParticipants=operators.filter(o=>issuedParticipants.some(before=>before.id===o.id));
 const transferBatch=reconcileSquadFieldTransfers(settledParticipants.map(o=>({id:o.id,saved:c.operators.find(old=>old.id===o.id)!.loadout,magazines:o.magazines,raw:r.fieldRemaining?.[o.id]})));
 const milestones=[
  {key:'5-operations',label:'Five Operations',test:(o:CampaignOperator)=>o.missions>=5},
  {key:'10-operations',label:'Ten Operations',test:(o:CampaignOperator)=>o.missions>=10},
  {key:'5-successes',label:'Five Successful Operations',test:(o:CampaignOperator)=>o.successful>=5},
  {key:'precision-specialist',label:'Precision Specialist',test:(o:CampaignOperator)=>o.skills.precision>=.7},
  {key:'recoil-specialist',label:'Weapon Control Specialist',test:(o:CampaignOperator)=>o.skills.recoilControl>=.7}
 ];
 // Even a won mission cannot recover an unrelated veteran. Only the
 // accepted rescue contract and the mission's custody-certified ID qualify.
 const rescuedId=r.outcome==='success'&&contract.recoveryOperatorId&&
   r.missingRecoveredId===contract.recoveryOperatorId&&
   c.operators.some(o=>o.id===r.missingRecoveredId&&o.status==='lost'&&!o.confirmedDeathOperationId&&
    !!o.missingSinceOperationId)?r.missingRecoveredId:null;
 if(rescuedId)careerEvents.push({id:r.id+'-'+rescuedId+'-recovered',
   day:c.day,operatorId:rescuedId,operationId:r.id,kind:'operator-recovered',
   ...(r.missingRecoveredBy&&participants.has(r.missingRecoveredBy)?
      {otherOperatorId:r.missingRecoveredBy}:{}),
   detail:'Physically evacuated during '+contract.title+'; critical care required'});
 const developed=operators.map(o=>{
  if(!participants.has(o.id))return o;
  const transferred=transferBatch?.get(o.id);
  if(transferred)o={...o,fieldRestockLayout:o.fieldRestockLayout??fieldRestockPreference(c.operators.find(old=>old.id===o.id)!.loadout),loadout:{...o.loadout,fieldInventory:transferred}};
  const distinctions=[...o.distinctions];
  for(const milestone of milestones){
   if(!milestone.test(o)||distinctions.includes(milestone.label))continue;
   distinctions.push(milestone.label);
   careerEvents.push({id:r.id+'-'+o.id+'-'+milestone.key,
    day:c.day,operatorId:o.id,operationId:r.id,kind:'distinction',
    detail:'Earned distinction: '+milestone.label});
  }
  // D11 service awards require the operator to participate in actual
  // successful Dispatch settlements; no purely cosmetic auto-promotion.
  if(departmentCycle&&r.outcome==='success'){
   for(const award of [
    {key:'dispatch-response',label:'Dispatch Response Citation',at:3},
    {key:'dispatch-senior',label:'Dispatch Senior Service',at:8}
   ]){
    if(o.successful<award.at||distinctions.includes(award.label))continue;
    distinctions.push(award.label);
    careerEvents.push({id:r.id+'-'+o.id+'-'+award.key,day:c.day,
     operatorId:o.id,operationId:r.id,kind:'distinction',
     detail:'Earned distinction: '+award.label});
   }
  }
  return {...o,distinctions};
 });
 const recoveredOperators=rescuedId?developed.map(o=>o.id===rescuedId?
   {...o,status:'reserve' as const,missingSinceOperationId:undefined,
    recoveryDays:Math.max(o.recoveryDays,6),injuries:Math.max(o.injuries,2),
    ...(c.rules?.template==='dispatch'?{aftercare:updatedAftercare(o.aftercare,{category:'unverified-evacuation',recoveryDays:6},r.id,false)}:{})}:o):developed;
 // Settle deliberate primary placements only from exact issued serial receipts.
 const lostSerials=new Set<string>();
 let returnedPrimaryAmmo=0,returnedPrimaryAttachments=c.inventory.attachments;
 const settledOperators=recoveredOperators.map(o=>{
  const before=c.operators.find(m=>m.id===o.id);
  const receipt=r.primaryReceipts?.[o.id];
  if(!before||!receipt||!participants.has(o.id)||!before.weaponSerialId||
     receipt.serialId!==before.weaponSerialId||!hasIssuedPrimary(before.loadout)||
     !c.inventory.serializedWeapons?.some(w=>w.id===receipt.serialId&&w.platform===before.weapon)||
     (receipt.disposition!=='lost'&&receipt.disposition!=='returned'))return o;
  // Spare rounds recovered on the carrier remain recoverable even if the body was lost.
  const recoveredSpares=Number.isFinite(receipt.carriedRounds)?Math.max(0,Math.min(before.reserve,Math.floor(receipt.carriedRounds!))):0;
  returnedPrimaryAmmo+=recoveredSpares;
  if(receipt.disposition==='lost')lostSerials.add(receipt.serialId);
  else{
   returnedPrimaryAttachments=returnAttachments(returnedPrimaryAttachments,before.weaponConfiguration);
   if(Number.isFinite(receipt.rounds))returnedPrimaryAmmo+=Math.max(0,Math.min(before.magazine+before.reserve-recoveredSpares,Math.floor(receipt.rounds)));
  }
  return {...o,loadout:setEquipmentChoice(o.loadout,'primary','primary-none'),
   weaponSerialId:null,weaponConfiguration:initialWeaponConfiguration(o.weapon),
   magazine:0,reserve:0,magazines:[],loadedMagazineId:''};
 });
 const day=c.day+1;
 careerEvents.push(...dutyTransitionEvents(c,settledOperators,day,r.id));
 const expiredCalendar=expireDispatchResponses({...c,...(departmentCycle?{dispatchDepartment:departmentCycle.state}:{})},day);
 const authorization=authorizationBase&&departmentCycle?advanceAuthorizations(authorizationBase,conduct,expiredCalendar.dispatchDepartment!,Math.max(0,departmentCycle.state.standing-expiredCalendar.dispatchDepartment!.standing),performance):null;
 const calendar=authorization?{...expiredCalendar,dispatchAuthorizations:authorization.state}:expiredCalendar;
 let contracts:Contract[]=calendar.contracts.map(k=>{
  if(k.id===r.contractId){const {acceptedIntel:_,...rest}=k;return {...rest,status:r.outcome==='success'?'completed' as const:'failed' as const};}
  return k.status==='available'&&!responseIsQueued(k)&&k.deadline<day?{...k,status:'expired' as const}:k;
 });
 const pressure={...c.regionalPressure};
 pressure[contract.region]=Math.max(-3,Math.min(3,
  (pressure[contract.region]??0)+(c.rules?.template==='dispatch'&&(r.handoverUnresolvedThreats??0)>0?1:r.outcome==='success'?-1:1)));
 const followupKind:Partial<Record<OperationKind,OperationKind>>={
  intel:'capture',capture:'hold',clear:'rescue',rescue:'hold'};
 // Actionable evidence can expose a response opportunity despite a failed
 // primary objective. Never invent a lead from merely discovered/abandoned
 // material: only the reconciled physically recovered count qualifies.
 const leadRecovered=typeof r.intelRecovered==='number'&&
   Number.isFinite(r.intelRecovered)&&r.intelRecovered>=2;
 const nextKind=r.outcome==='success'?followupKind[contract.kind]:
   leadRecovered?(contract.kind==='intel'?'capture':'intel'):undefined;
 if(contract.graph){
  contracts=advanceDispatchGraph(contracts,contract,r,day,{...calendar,operators:settledOperators});
 }else if(operationsForce(c)){
  contracts=advanceOperationalContinuity(contracts,contract,r,day,{...calendar,operators:settledOperators,...(commandCycle?{command:commandCycle.state,operationsSuccessfulCount:commandCycle.receipt.successfulAfter}:{})});
 }else if(nextKind){
  const template=CONTRACTS.find(k=>k.kind===nextKind)!;
  const followup:Contract={id:contract.id+'-followup-'+nextKind,
   followUpOf:contract.id,seed:hash(contract.seed^day^0x69e433a1)||1,
   kind:nextKind,scale:contract.scale,region:contract.region,
   title:leadRecovered&&r.outcome==='failure'?
     'Recovered Lead: '+template.title:template.title,
   description:leadRecovered&&r.outcome==='failure'?
     'A prior operation ended without its primary objective, but physically recovered '+
     'intelligence identified this follow-up opportunity. '+template.description:
     template.description,
   risk:Math.min(3,contract.risk+1) as 1|2|3,
   intel:'scouted',objectiveIntel:'approximate',
   ...(leadRecovered?{threatIntel:'medium' as const}:{}),
   reward:contract.reward+180,deadline:day+3,status:'available',
   ...(c.rules?.template==='dispatch'?{responseTiming:'planned' as const,offeredDay:day}:{})};
  contracts.push(c.rules?.template==='dispatch'?withCareerCaseBand(assignDispatchCase(followup,
   contracts.map(k=>k.dispatchCase?.incidentId).filter((id):id is string=>!!id)),careerOfferBand({...calendar,operators:settledOperators},followup.seed,true)):operationsForce(c)?assignAuthoredCampaignContract(followup,'operations',assignmentBand(operationsTier({...c,command:commandCycle?.state,operationsSuccessfulCount:commandCycle?.receipt.successfulAfter??operationsSuccessful(c)})),contracts,day):followup);
 }
 // Recovery is physical. Critical Operations casualties have one urgent
 // window rather than indefinitely renewable recovery offers.
 for(const id of [...missing].sort()){
  if(!casualties.has(id)||!participants.has(id))continue;
  const person=c.operators.find(o=>o.id===id);
  if(!person||person.status==='lost'||person.status==='retired')continue;
  const urgent=isOperationsCareer(c)&&critical.has(id);
  const days=urgent?(stabilized.has(id)?2:1):6;
  const recovery:Contract={
   id:contract.id+'-mia-'+id,followUpOf:contract.id,
   recoveryOperatorId:id,
   seed:hash(contract.seed^day^person.appearanceSeed)||1,
   kind:'rescue',scale:contract.scale,region:contract.region,
   title:'Recover '+person.callsign,
   description:'Operator '+person.callsign+' is missing and incapacitated. '+
     'Locate and physically carry or drag them to extraction. '+
     (urgent?'One urgent recovery window. If it closes without evacuation, they remain MIA.':
       'Their medical outcome is unresolved until the body is recovered.'),
   risk:contract.risk,intel:'scouted',objectiveIntel:'approximate',
   reward:Math.max(150,Math.floor(contract.reward*.65)),
   ...(urgent?{recoveryWindow:'urgent' as const}:{}),
   deadline:day+(urgent?days-1:days),status:'available'};
  contracts.push(c.rules?.template==='dispatch'?withCareerCaseBand(assignDispatchCase(recovery,
   contracts.map(k=>k.dispatchCase?.incidentId).filter((x):x is string=>!!x)),careerOfferBand({...calendar,operators:settledOperators},recovery.seed,true)):
   recovery);
 }
 // A failed attempt leaves the MIA unresolved; preserve another chance
 // without allowing unlimited duplicate contracts from debrief retries.
 if(contract.recoveryOperatorId&&!rescuedId&&contract.recoveryWindow!=='urgent'){
  const missingOperator=c.operators.find(o=>o.id===contract.recoveryOperatorId&&
    o.status==='lost'&&!o.confirmedDeathOperationId&&!!o.missingSinceOperationId);
  if(missingOperator){
   const retry:Contract={...contract,narrative:undefined,
    id:contract.id+'-retry-'+day,followUpOf:contract.id,
    seed:hash(contract.seed^day^0x72a5)||1,
    title:'Recovery Follow-up: '+missingOperator.callsign,
    description:'Previous recovery attempt did not verify evacuation. '+
      'Re-establish physical custody and extract the missing operator.',
    deadline:day+6,status:'available'};
   contracts.push(c.rules?.template==='dispatch'?assignDispatchCase(retry,
    contracts.map(k=>k.dispatchCase?.incidentId).filter((x):x is string=>!!x)):
    retry);
  }
 }
 // The appliedResults gate above prevents replay/debrief double charging.
 const serials=c.inventory.serializedWeapons?.filter(w=>!lostSerials.has(w.id)).map(w=>{
  const owner=c.operators.find(o=>o.weaponSerialId===w.id&&participants.has(o.id));
  if(!owner)return w;
  const actual=r.performance?.find(p=>p.id===owner.id)?.shots??0;
  return recordWeaponRounds(w,actual,c.day,r.id);
 });
 const recoveredStock=settleRecoveredPrimaryStock(c,r,serials);
 const persistedReport={...r};
 delete persistedReport.continuationOrder;
 delete persistedReport.operationContext;
 if(isOperationsCareer(c)){
  const context:OperationContextSnapshot={
   version:1,title:contract.title.trim().slice(0,160),region:contract.region.trim().slice(0,96),
   kind:contract.kind,scale:contract.scale,
   ...(contract.assignment?{site:contract.assignment.archetype}:{})
  };
  if(validOperationContextSnapshot(context))persistedReport.operationContext=context;
 }
 const continuationOrder=operationsForce(c)?actualContinuationReceipt(contracts,contract):undefined;
 if(r.leftBehindIds)persistedReport.leftBehindIds=[...missing];
 delete persistedReport.routineAllocation;delete persistedReport.commandReceipt;delete persistedReport.dispatchGrants;delete persistedReport.narrativeSnapshot;delete persistedReport.dispatchConduct;delete persistedReport.dispatchAuthorization;delete persistedReport.dispatchFunding;delete persistedReport.dispatchProgression;
 if(!conduct)delete persistedReport.dispatchConductEvidence;
 if(r.recoveredPrimaries)persistedReport.recoveredPrimaries=recoveredStock.accepted;
 if(c.rules?.template==='dispatch'){
  const narrativeSnapshot=snapshotDispatchNarrative(contract);
  if(narrativeSnapshot)persistedReport.narrativeSnapshot=narrativeSnapshot;
 }
 const settled:CampaignState={...calendar,day,
  ...(commandCycle?{command:commandCycle.state,operationsSuccessfulCount:commandCycle.receipt.successfulAfter}:{}),
  // Primary mission rewards retain their established contract; additional
  // recovered evidence is awarded even after an organized withdrawal.
  // This settlement is protected by the existing appliedResults ID gate.
  ...(c.rules?.template==='dispatch'?{intelligence:0,investigationEvidence:retainInvestigationEvidence(c,contract,r)}:{intelligence:Math.min(9,campaignIntelBalance(c)+
   (r.outcome==='success'?(contract.kind==='intel'?2:1):0)+
   (typeof r.intelRecovered==='number'&&Number.isFinite(r.intelRecovered)?Math.max(0,Math.min(6,
     Math.floor(r.intelRecovered??0))):0)),
    ...(operationsForce(c)&&((r.recoveredEvidence?.length??0)>0||c.investigationEvidence!==undefined)?{investigationEvidence:retainInvestigationEvidence(c,contract,r,true)}:{})}),
  funds:c.funds+(funding?funding.net:gained+(departmentCycle?.receipt.operatingSupport??0)),
  operators:settledOperators,regionalPressure:pressure,
  // Assignments and roster ownership are separate. Keep eligible Restricted
  // personnel in their slots, and leave vacancies for the player to manage.
  ...(c.rules?.template==='dispatch'||isOperationsCareer(c)?{squadIds:c.squadIds.filter(id=>
   settledOperators.some(o=>o.id===id&&canDeployPersonnel(o,campaignDutyPolicy(c))))}:{}),
   serviceLinks:advanceServiceLinks(campaignServiceLinks(c),r,c.operators.map(o=>o.id),rescuedId),
  inventory:{...c.inventory,attachments:returnedPrimaryAttachments,serializedWeapons:serials?[...serials,...recoveredStock.additions]:serials,...(recoveredShields?{shields:recoveredShields}:{})},
  supplies:{...c.supplies,ammo:c.supplies.ammo+returnedPrimaryAmmo+recoveredStock.rounds,flash:Math.max(0,(c.supplies.flash??4)-clampFlashUse(r.flashUsed))},
  activeContractId:null,
  history:[...c.history,{...persistedReport,gains:gainedSkills,
   ...(continuationOrder?{continuationOrder}:{}),
   ...(commandCycle?{commandReceipt:commandCycle.receipt}:{}),
   ...(departmentCycle?{dispatchCareer:departmentCycle.receipt}:{}),
   ...(conduct?{dispatchConduct:conduct}:{}),
   ...(authorization?{dispatchAuthorization:authorization.receipt}:{}),
   ...(funding?{dispatchFunding:funding}:{}),
   ...(progression?{dispatchProgression:progression}:{})}].slice(-200),
  journal:[...c.journal,...r.events,...careerEvents].slice(-1000),
  appliedResults:[...c.appliedResults,r.id].slice(-500),
  contracts:refreshDispatchInvestigations({...calendar,operators:settledOperators},createContracts(c.seed,day,contracts,pressure,
    c.rules?.template==='dispatch',{...calendar,operators:settledOperators,...(commandCycle?{command:commandCycle.state,operationsSuccessfulCount:commandCycle.receipt.successfulAfter}:{})}),day).map(k=>c.rules?.template==='dispatch'&&k.status==='available'?retainDispatchNarrative(k):k)};
 return settleCampaignLogistics(c,reconcileDispatchCaseBoard(restoreDispatchReadiness(applyCareerMilestoneGrants(r.primaryReceipts||recoveredStock.additions.length?projectCatalogInventory(settled):settled,progression))),r);
}

/** Department covers standard issue and workshop service; no changes to
 * non-Dispatch campaigns, active deployments, gear selection or recovery time. */
export function restoreDispatchReadiness(c:CampaignState):CampaignState{
 if(c.rules?.template!=='dispatch'||c.activeContractId)return c;
 if(c.dispatchCareerProfile&&c.equipmentEconomy){
  // Department covers a basic service pistol and first aid, not advanced weapons,
  // specialist consumables, premium protection or the whole optional stockpile.
  const eligible=c.operators.filter(o=>o.status!=='lost'&&o.status!=='retired');
  const baseline=eligible.filter(o=>o.loadout.secondary?.weapon===DISPATCH_PATROL_START.sidearm);
  const rounds=baseline.reduce((n,o)=>n+Math.max(0,secondaryAmmoTarget(o)-secondaryRoundTotal(o.loadout.secondary!)),0);
  let next={...c,supplies:{...c.supplies,ammo:Math.max(c.supplies.ammo,rounds),medical:Math.max(c.supplies.medical,eligible.filter(o=>o.loadout.slots.medical==='medical-basic').length)}};
  for(const op of baseline)next=refillCampaignSecondaryRounds(next,op.id);
  for(const op of eligible)if(op.loadout.slots.medical==='medical-basic')next=resupplyMedicalOperator(next,op.id);
  return next;
 }
 if(c.equipmentEconomy&&!unlimitedDispatch(c))return c;
 const eligible=c.operators.filter(o=>o.status!=='lost'&&o.status!=='retired');
 const needed=eligible.reduce((n,o)=>n+(hasIssuedPrimary(o.loadout)?Math.max(0,liveMagazineCapacity(o.weapon,o.weaponConfiguration)-o.magazine)+
  Math.max(0,standardReserveRounds(o.weapon,o.weaponConfiguration)-o.reserve):o.loadout.secondary?.weapon?Math.max(0,secondaryAmmoTarget(o)-secondaryRoundTotal(o.loadout.secondary)):0),0);
 let next:CampaignState={...c,supplies:{...c.supplies,
  ammo:Math.max(c.supplies.ammo,needed),medical:Math.max(c.supplies.medical,eligible.length),
  flash:c.dispatchCareerProfile?c.supplies.flash:Math.max(c.supplies.flash,32),wedges:c.dispatchCareerProfile?c.supplies.wedges:Math.max(c.supplies.wedges,64)}};
 for(const op of eligible){
  next=resupplyOperator(next,op.id);
  next=resupplyMedicalOperator(next,op.id);
  next=replenishCampaignFieldPieces(next,op.id).result;
 }
 const ids=new Set(eligible.map(o=>o.id));
 const issued=new Set(eligible.map(o=>o.weaponSerialId));
 return {...next,operators:next.operators.map(o=>ids.has(o.id)?
  {...o,armorCondition:initialArmorIntegrity(o.loadout)}:o),
  inventory:{...next.inventory,serializedWeapons:next.inventory.serializedWeapons?.map(w=>
   issued.has(w.id)&&w.condition<100?serviceSerializedWeapon(w,c.day,100-w.condition):w)}};
}

/** Supplies are counted in actual rounds; no infinite free resupply. */
export function quoteCampaignSupplyPurchase(c:CampaignState,key:SupplyOfferKey){
 return supplyOfferQuote(c,key,unlimitedDispatch(c));
}
function purchaseSupply(c:CampaignState,key:SupplyOfferKey):CampaignState{
 const q=quoteCampaignSupplyPurchase(c,key);
 if(!q.ok)return c;
 return {...c,funds:c.funds-q.cost,supplies:{...c.supplies,[key]:q.current+q.quantity}};
}
export function purchaseAmmo(c:CampaignState):CampaignState{return purchaseSupply(c,'ammo');}
export function purchaseMedical(c:CampaignState):CampaignState{return purchaseSupply(c,'medical');}
export function purchaseUtilityStock(c:CampaignState,key:'smoke'|'frag'|'door-charge'|'chem-light'):CampaignState{return purchaseSupply(c,key);}
export function purchaseFieldStock(c:CampaignState,key:'wedges'|'cuffs'):CampaignState{
 return key==='wedges'?purchaseSupply(c,key):c;
}
/** Explicit recovery day: calls can expire, no free success/reward or replay is fabricated. */
export function standDownCampaignDay(c:CampaignState):CampaignState{
 if(c.activeContractId||c.day>=1000000)return c;
 if(isOperationsCareer(c)){
  const day=c.day+1,operators=c.operators.map(advancePersonnelRecovery);
  const contracts=c.contracts.map(k=>k.status==='available'&&k.deadline<day?{...k,status:'expired' as const}:k);
  return advanceCampaignDeliveries({...c,day,operators,contracts:createContracts(c.seed,day,contracts,c.regionalPressure,false,c)});
 }
 if(c.rules?.template!=='dispatch')return c;
 const day=c.day+1;
 const operators=c.operators.map(advancePersonnelRecovery);
 const calendar=expireDispatchResponses(c,day);
 return reconcileDispatchCaseBoard({...calendar,day,operators,journal:[...c.journal,...dutyTransitionEvents(c,operators,day,'recovery-day-'+day)].slice(-1000),contracts:refreshDispatchInvestigations({...calendar,operators},createContracts(c.seed,day,calendar.contracts,c.regionalPressure,true,{...calendar,operators}),day)});
}
/** Bounded recovery-only skip: every elapsed day runs the original calendar,
 * recovery, investigation and offer logic. No synthetic response or reward. */
export function quoteCareerRecoveryBreak(c:CampaignState,maxDays=7){
 let result=c,days=0;
 const available=(state:CampaignState)=>state.operators.some(o=>canDeployPersonnel(o,true));
 if(!c.dispatchCareerProfile||c.activeContractId||available(c)||!c.operators.some(o=>o.status!=='lost'&&o.status!=='retired'&&o.recoveryDays>0))
  return {result,days,missed:0,standingLost:0,ready:available(c)};
 const limit=Math.max(0,Math.min(7,Math.floor(Number.isFinite(maxDays)?maxDays:0)));
 let missed=0;
 while(days<limit&&!available(result)){
  const count=result.contracts.filter(k=>k.status==='available'&&!responseIsQueued(k)&&k.deadline<result.day+1).length;
  const next=standDownCampaignDay(result);if(next===result)break;
  result=next;days++;missed+=count;
 }
 return {result,days,missed,standingLost:Math.max(0,(c.dispatchDepartment?.standing??0)-(result.dispatchDepartment?.standing??0)),ready:available(result)};
}
export function treatOperator(c:CampaignState,id:string):CampaignState{
 if(c.rules?.template==='dispatch'){
  const o=c.operators.find(m=>m.id===id);
  if(!o||!followUpAvailable(o)||c.activeContractId||!canSpend(c,90))return c;
  const recoveryDays=Math.max(1,o.recoveryDays-1);
  const operators=c.operators.map(m=>m.id===id?{...m,recoveryDays,aftercare:{...m.aftercare!,followUpUsed:true}}:m);
  const event:CareerEvent={id:o.aftercare!.operationId+'-'+id+'-followup',day:c.day,operatorId:id,kind:'medical-follow-up',detail:'Follow-up rehabilitation · one recovery day reduced'};
  return {...c,funds:charge(c,90),operators,journal:[...c.journal,event,...dutyTransitionEvents(c,operators,c.day,event.id)].slice(-1000)};
 }
 const o=c.operators.find(m=>m.id===id&&m.recoveryDays>0&&m.status!=='lost'&&m.status!=='retired');
 if(!o||c.supplies.medical<=0||c.activeContractId)return c;
 return {...c,supplies:{...c.supplies,medical:c.supplies.medical-1},
  operators:c.operators.map(m=>{
   if(m.id!==id)return m;
   const recoveryDays=Math.max(0,m.recoveryDays-2);
   return {...m,recoveryDays,injuries:recoveryDays===0?0:m.injuries};
  })};
}
/** A purchased HQ medical pack replenishes one operator; no free refill. */
export function resupplyMedicalOperator(c:CampaignState,id:string):CampaignState{
 if(c.activeContractId||c.supplies.medical<=0)return c;
 const o=c.operators.find(m=>m.id===id&&m.status!=='lost'&&m.status!=='retired');
 if(!o)return c;
 const capacity=kitMedicalSupplies(o.loadout);
 if(medicalSupplyCount(capacity)===0||
    medicalSupplyCount(o.medicalSupplies)>=medicalSupplyCount(capacity))return c;
 return {...c,supplies:{...c.supplies,medical:c.supplies.medical-1},
  operators:c.operators.map(m=>m.id===id?{...m,medicalSupplies:capacity}:m)};
}
export function resupplyOperator(c:CampaignState,id:string,carryMode?:'unified'):CampaignState{
 if(c.activeContractId)return c;
 const o=c.operators.find(m=>m.id===id&&m.status!=='lost'&&m.status!=='retired');
 if(!o)return c;
 if(!hasIssuedPrimary(o.loadout))return refillCampaignSecondaryRounds(c,id,carryMode);
 if(carryMode==='unified')return refillCampaignPrimaryRounds(c,id,carryMode);
 const capacity=liveMagazineCapacity(o.weapon,o.weaponConfiguration);
 const target=standardReserveRounds(o.weapon,o.weaponConfiguration);
 const needed=Math.max(0,capacity-o.magazine)+Math.max(0,target-o.reserve);
 const rounds=Math.min(c.supplies.ammo,needed);
 if(rounds<=0)return c;
 const toMag=Math.min(rounds,Math.max(0,capacity-o.magazine));
 return {...c,supplies:{...c.supplies,ammo:c.supplies.ammo-rounds},
  operators:c.operators.map(m=>m.id===id?{...m,
   magazine:m.magazine+toMag,reserve:m.reserve+rounds-toMag,
    magazines:addReserveRounds(m.id,m.weapon,m.magazines,rounds-toMag,capacity)}:m)};
}

export const TACTICAL_SLOTS=DEPLOYMENT_SLOTS;
export function tacticalSlotOperator(c:CampaignState,slotId:string):CampaignOperator|undefined{
 const index=TACTICAL_SLOTS.indexOf(slotId as typeof TACTICAL_SLOTS[number]);
 return index<0?undefined:c.operators.find(o=>o.id===c.squadIds[index]);
}
export function assignOperatorToSlot(c:CampaignState,slot:number,id:string):CampaignState{
 const variable=c.rules?.template==='dispatch'||isOperationsCareer(c);
 if(c.activeContractId||!Number.isInteger(slot)||slot<0||slot>c.squadIds.length||slot>=campaignDeploymentCapacity(c)||!variable&&slot>=c.squadIds.length)return c;
 if(!c.operators.some(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired'&&(!variable||canDeployPersonnel(o,campaignDutyPolicy(c)))))return c;
 const squads=[...c.squadIds],oldIndex=squads.indexOf(id);
 if(oldIndex===slot||slot===squads.length&&oldIndex>=0)return c;
 if(oldIndex>=0)squads[oldIndex]=squads[slot];
 squads[slot]=id;
 const reserved=squads.reduce((sum,memberId)=>{
  const member=c.operators.find(o=>o.id===memberId);
  return sum+(member?fieldQuantity(member.loadout.fieldInventory??
   initialFieldInventory(member.loadout),'flashbang'):0);
 },0);
 // Dispatch allocates actual consumables at launch; a stock shortage must
 // never prevent assigning a ready person. Legacy campaigns retain their
 // fixed-squad reservation policy.
 if(!variable&&reserved>c.supplies.flash)return c;
 return {...c,squadIds:squads};
}
/** A smaller deployment leaves the operator and all issued equipment in HQ. */
export function removeDeploymentMember(c:CampaignState,id:string):CampaignState{
 if((c.rules?.template!=='dispatch'&&!isOperationsCareer(c))||c.activeContractId||!c.squadIds.includes(id))return c;
 if(c.squadIds.length<=1&&c.operators.some(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired'))return c;
 return {...c,squadIds:c.squadIds.filter(member=>member!==id)};
}
const RECRUIT_NAMES=['KITE','PIPER','JUNO','EMBER','DOVE','LIN','BRAM','SABLE'];
const CAREER_BACKGROUNDS:Record<CampaignRules['template'],readonly string[]>={
 dispatch:['Patrol','Emergency Medical Services','Investigations','Transit Policing','Community Policing','Protective Services','Search and Rescue','Rural Policing'],
 operations:['Infantry','Reconnaissance','Field Medical Support','Engineering','Signals','Military Police','Logistics','Protective Services'],
 wasteland:['Security','Emergency Response','Field Medical Support','Search and Rescue','Transport','Maintenance','Reconnaissance','Civil Defence'],
 custom:['Patrol','Reconnaissance','Security','Emergency Response','Field Medical Support','Engineering','Signals','Search and Rescue']
};
function careerBackground(seed:number,index:number,template:CampaignRules['template']):string{
 const pool=CAREER_BACKGROUNDS[template];
 return pool[hash(seed^Math.imul(index+1,0x59a119))%pool.length]!;
}
export function campaignRecruitCost(c:CampaignState):number{
 if(isOperationsCareer(c)&&!c.operators.some(o=>canDeployPersonnel(o,false)&&o.status!=='lost'&&o.status!=='retired')&&!c.operators.some(o=>o.status!=='lost'&&o.status!=='retired'))return 0;
 return progressionRecruitCost(c)??(c.rules?.template==='dispatch'&&c.operators.filter(o=>o.status!=='lost'&&o.status!=='retired').length<4?0:450);
}
/** One candidate and one authorization path; previews do not issue equipment. */
export function campaignRecruitBlock(c:CampaignState):string|null{
 if(c.activeContractId)return 'Deployment committed';
 if(compactPersonnelForRecruit(c).operators.length>=32)return 'Career archive capacity reached · retained records still referenced';
 if(c.operators.filter(o=>o.status!=='lost'&&o.status!=='retired').length>=rosterCapacity(c)){
  const next=dispatchCareerProgress(c)?.next;
  return c.command||c.dispatchAuthorizations?'Roster full · earn the next personnel authorization':next?'Roster full · '+next.label+' at '+next.successful+' successful operations':'Active roster full';
 }
 if(!dispatchCareerProgress(c)&&campaignCatalogStockAtCapacity(c)&&!recruitStandardSpare(c))return 'Weapon inventory at capacity · issue or cancel pending requisition first';
 if(!canSpend(c,campaignRecruitCost(c)))return 'Insufficient funds';
 return null;
}
/** Reserve issue first when a matching standard service body already exists.
 * Its serial and condition survive recruitment; no new duplicate body. */
function recruitStandardSpare(c:CampaignState){
 const force=operationsForce(c);if(!c.logistics||!force)return undefined;
 return catalogOwnedStock(c).find(w=>w.condition>0&&matchingFamilyPreset(w.catalogBody)?.id===OPERATIONS_FORCES[force].weapon);
}
function buildRecruitCandidate(c:CampaignState,choice:number,used:readonly string[]):CampaignOperator{
 const i=c.logistics?nextRecruitIndex(c):c.operators.length;
 const progressive=!!dispatchCareerProgress(c)||!!c.logistics;
 const identityIndex=progressive?i*3+choice:i;
 const id='recruit-'+i;
 const base=startingOperator(id,identityIndex,hash(c.seed+identityIndex*733+Math.imul(progressive?1:c.day,31)));
 const available=RECRUIT_NAMES.filter(name=>!c.operators.some(o=>o.callsign===name));
 const identity=c.rules?serviceIdentity(c.seed,identityIndex,used):
  {callsign:available[(hash(c.seed+i*59)>>>4)%available.length]??('RECRUIT '+i)};
 const background=c.rules?careerBackground(c.seed,identityIndex,c.rules.template):base.background;
 const fresh={...base,...identity,
  ...(c.rules?{background,skills:personnelBackgroundSkills(base,background),wardrobe:persistentIdentityLook(base.appearanceSeed,base.wardrobe??initialWardrobe())}:{}),
  joinedDay:c.day,status:'reserve' as const};
 return isOperationsCareer(c)?issueOperationsOperator(fresh,operationsForce(c)):dispatchCareerProgress(c)?issueDispatchPatrolOperator(fresh):isDispatchPilotCampaign(c)?issueDispatchPilotOperator(fresh,currentDispatchReference(c)):fresh;
}
/** Stable shortlist: no day-based reroll, no stock creation on preview. */
export function campaignRecruitCandidates(c:CampaignState):CampaignOperator[]{
 const used=[...c.operators,...(c.personnelArchive??[])].map(o=>o.callsign),pool:CampaignOperator[]=[];
 for(let i=0;i<(dispatchCareerProgress(c)||c.logistics?3:1);i++){
  const candidate=buildRecruitCandidate(c,i,used);
  pool.push(candidate);used.push(candidate.callsign);
 }
 return pool;
}
export function campaignRecruitCandidate(c:CampaignState):CampaignOperator{
 return campaignRecruitCandidates(c)[0]!;
}
export function hireRecruit(c:CampaignState,choice=0):CampaignState{
 if(campaignRecruitBlock(c)||!Number.isInteger(choice)||choice<0)return c;
 const member=campaignRecruitCandidates(c)[choice];
 if(!member)return c;
 const cost=campaignRecruitCost(c),id=member.id;
 c=compactPersonnelForRecruit(c);
 if(c.logistics)c={...c,nextRecruitIndex:nextRecruitIndex(c)+1};
 const event:CareerEvent={id:'join-'+id+'-'+c.day,day:c.day,operatorId:id,
  kind:'joined',detail:'Joined the unit'};
 if(!hasIssuedPrimary(member.loadout))return projectCatalogInventory({...c,funds:charge(c,cost),operators:[...c.operators,member],journal:[...c.journal,event].slice(-1000)});
 const spare=recruitStandardSpare(c);
 const serial=spare??newSerializedWeapon(nextCatalogWeaponSerial(c),member.weapon,c.day,member.weaponConfiguration.build);
 return projectCatalogInventory({...c,funds:charge(c,cost),operators:[...c.operators,{...member,weaponSerialId:serial.id}],
  inventory:{...c.inventory,serializedWeapons:spare?c.inventory.serializedWeapons:[...(c.inventory.serializedWeapons??[]),serial]},
  journal:[...c.journal,event].slice(-1000)});
}

/** Economy is independent of eligible catalog and unlocked equipment. */
const unlimitedDispatch=(c:CampaignState)=>
 c.rules?.template==='dispatch'&&effectiveDispatchSetup(c).economy==='unlimited';
export const canAffordCampaignPurchase=(c:CampaignState,cost:number)=>
 unlimitedDispatch(c)||c.funds>=cost;
const canSpend=canAffordCampaignPurchase;
/** Prevent deductions when reconciliation would discard a newly purchased gun. */
export const campaignCatalogStockAtCapacity=(c:CampaignState):boolean=>
 !c.inventory.serializedWeapons||c.inventory.serializedWeapons.length+(c.logistics?.pending.filter(o=>o.kind==='weapon').reduce((n,o)=>n+o.quantity,0)??0)>=MAX_OWNED_WEAPONS;
/** Historical API alias; no separate class-capacity ledger. */
export const campaignWeaponStockAtCapacity=campaignCatalogStockAtCapacity;
const charge=(c:CampaignState,cost:number)=>unlimitedDispatch(c)?c.funds:c.funds-cost;
export const WEAPON_PRICES:Record<CampaignOperator['weapon'],number>={
 carbine:300,smg:260,rifle:420,shotgun:330
};
export const campaignWeaponPrice=(c:CampaignState,weapon:CampaignOperator['weapon'])=>careerWeaponPrice(c,weapon,WEAPON_PRICES[weapon]);
/** Named conventional issue prices preserve existing class costs as a base.
 * Provisional credit premiums reflect access/logistics, not new ballistic stats.
 * Other modes retain their existing pricing. */
export function campaignCatalogWeaponPrice(c:CampaignState,presetId:string):number{
 const preset=familyPreset(presetId);if(!preset)return 0;
 const base=campaignWeaponPrice(c,preset.weapon),force=operationsForce(c);
 if(!force)return base;
 const tier=operationsContentTier(force,'weapon-preset',presetId);
 return tier===undefined?base:Math.round(base*([.85,1,1.15,1.3,1.5,1.65][tier-1]??1)/5)*5;
}
export function buyWeapon(c:CampaignState,weapon:CampaignOperator['weapon']):CampaignState{
 if(operationsForce(c)){
  const preset=FAMILY_PRESETS.find(p=>p.weapon===weapon&&mayChooseCampaignContent(c,'weapon-preset',p.id));
  return preset?buyCatalogWeapon(c,preset.id):c;
 }
 if(!mayChooseCampaignContent(c,'equipment','primary-'+weapon,'primary'))return c;
 const price=campaignWeaponPrice(c,weapon);
 if(!price||c.activeContractId||!canSpend(c,price)||
  campaignWeaponStockAtCapacity(c))return c;
 const preset=defaultCatalogReference(weapon);
 if(!preset||c.dispatchCareerProfile&&!mayChooseCampaignContent(c,'weapon-preset',preset.id))return c;
 const body=issueWeaponPreset(preset.id).weaponConfiguration.build;
 if(!body||campaignCatalogStockAtCapacity(c))return c;
 const acquired=newSerializedWeapon(nextCatalogWeaponSerial(c),weapon,c.day,body);
 return projectCatalogInventory({...c,funds:charge(c,price),inventory:{...c.inventory,
  serializedWeapons:[...(c.inventory.serializedWeapons??[]),acquired]}});
}
/** Purchase an actual catalog reference. Transitional prices/authorization use
 * the existing campaign policy; the new owned object retains its own body. */
export function buyCatalogWeapon(c:CampaignState,presetId:string):CampaignState{
 const preset=familyPreset(presetId);
 if(!preset||!mayChooseCampaignContent(c,'weapon-preset',presetId)||
  !mayChooseCampaignContent(c,'equipment','primary-'+preset.weapon,'primary'))return c;
 const price=campaignCatalogWeaponPrice(c,presetId);
 if(!price||c.activeContractId||!canSpend(c,price)||campaignCatalogStockAtCapacity(c)||
  !c.inventory.serializedWeapons)return c;
 const body=issueWeaponPreset(presetId).weaponConfiguration.build;
 if(!body)return c;
 const acquired=newSerializedWeapon(nextCatalogWeaponSerial(c),preset.weapon,c.day,body);
 return projectCatalogInventory({...c,funds:charge(c,price),inventory:{...c.inventory,
  serializedWeapons:[...c.inventory.serializedWeapons,acquired]}});
}
/** Buying an attachment adds one stock item without silently equipping it. */
export function buyWeaponAttachment(c:CampaignState,partId:string):CampaignState{
 if(c.dispatchCareerProfile||operationsForce(c)?!careerEquipmentAllowed(c,'attachment',partId):!dispatchPilotUnclassifiedEditingEnabled(c))return c;
 const price=campaignAttachmentPrice(c,partId);
 if(c.activeContractId||price<=0||!canSpend(c,price)||
  (c.inventory.attachments[partId]??0)>=999)return c;
 return {...c,funds:charge(c,price),inventory:{...c.inventory,
  attachments:{...c.inventory.attachments,
   [partId]:(c.inventory.attachments[partId]??0)+1}}};
}
/** Shared M2.6 physical guard for direct Armory and saved kit routes.
 * Class-only legacy weapons still use their existing abstract equipment.
 */
const hasValidPhysicalLayout=(c:WeaponConfiguration):boolean=>
 !c.build||resolveMountedAccessoryLayout(c).unresolved.length===0;
/** Only the explicitly authorized illumination category bypasses the general
 * restricted-catalog attachment editing lock. Physical fit and stock still apply. */
function campaignAttachmentAllowed(c:CampaignState,slot:WeaponAttachmentSlot,partId:string){
 if(c.dispatchCareerProfile||operationsForce(c))return careerEquipmentAllowed(c,'attachment',partId);
 return dispatchPilotUnclassifiedEditingEnabled(c)||(slot==='light'&&
  (partId==='light-none'||partId==='light-compact'&&mayChooseCampaignContent(c,'equipment','utility-light','utility')));
}
/** Explicit independent head-mounted issue. Existing wardrobe is preserved
 * except for the required functional bracket on a compatible shell. */
/** Reusable issue uses existing Campaign funds and stock authority. */
export function equipCampaignShield(c:CampaignState,id:string,model:ShieldModel|null,carryMode?:'unified'):CampaignState{
 if(c.activeContractId||model&&!careerEquipmentAllowed(c,'shield','shield'))return c;
 const o=c.operators.find(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired');
 if(!o||(o.loadout.shield?.model??null)===model)return c;
 const exchange=quoteShieldExchange(o.loadout.shield,model,c.inventory.shields??[],campaignShieldPrices(c));
 if(!exchange||!canSpend(c,exchange.cost))return c;
 const kit={...o.loadout};if(exchange.issue)kit.shield=exchange.issue;else delete kit.shield;
 const q=carryMode==='unified'?quoteUnifiedPreparation({...o,loadout:kit},{kind:'refit'}):undefined;
 if(q&&!q.ok)return c;
 return {...c,funds:charge(c,exchange.cost),inventory:{...c.inventory,shields:exchange.stock},
  operators:c.operators.map(m=>m.id===id?{...m,loadout:q?.ok?q.kit:kit,
   magazines:q?.ok?q.magazines:stageMagazines(m.magazines,kit)}:m)};
}
/** Explicit service of the currently issued object; no new stock or free exchange. */
export function serviceCampaignShield(c:CampaignState,id:string):CampaignState{
 if(c.activeContractId)return c;
 const member=c.operators.find(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired');
 const issue=member?.loadout.shield,cost=shieldServiceCost(issue);
 if(!issue||!cost||!canSpend(c,cost))return c;
 return {...c,funds:charge(c,cost),operators:c.operators.map(o=>o.id===id?
  {...o,loadout:{...o.loadout,shield:newShieldIssue(issue.model)}}:o)};
}
export function equipCampaignNightVision(c:CampaignState,id:string,model:NightVisionModel|null,carryMode?:'unified'):CampaignState{
 if(c.activeContractId)return c;
 const o=c.operators.find(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired');
 if(!o||model!==null&&model!=='monocular'&&model!=='dual-tube')return c;
 if(model&&!mayChooseCampaignContent(c,'equipment','utility-nvg','utility'))return c;
 if(model&&(c.dispatchCareerProfile||operationsForce(c)?!careerEquipmentAllowed(c,'night-vision',model):model==='dual-tube'&&!dispatchPilotUnclassifiedEditingEnabled(c)))return c;
 let wardrobe=o.wardrobe??initialWardrobe();
 if(model){
  if(o.loadout.slots.head!=='head-helmet'||!isFieldHelmet(wardrobe.styles.headwear??'ach'))return c;
  wardrobe={...wardrobe,helmetField:{...readHelmetField(wardrobe.helmetField),shroud:true}};
 }
 const kit=setNightVision(o.loadout,model);
 if(kit===o.loadout&&(!model||nvgMounted({equipment:kit,wardrobe:o.wardrobe})))return c;
 if(model&&!nvgMounted({equipment:kit,wardrobe}))return c;
 const q=carryMode==='unified'?quoteUnifiedPreparation({...o,loadout:kit,wardrobe},{kind:'refit'}):undefined;
 if(q&&!q.ok)return c;
 return settleGearExchange(c,{...c,operators:c.operators.map(m=>m.id===id?{...m,wardrobe,
  loadout:q?.ok?q.kit:kit,magazines:q?.ok?q.magazines:stageMagazines(m.magazines,kit)}:m)},id);
}
/** Single-slot atomic stock transfer; no duplicate equipped copies. */
export function equipCampaignWeaponAttachment(c:CampaignState,id:string,
 slot:WeaponAttachmentSlot,partId:string):CampaignState{
 if(c.activeContractId||!campaignAttachmentAllowed(c,slot,partId))return c;
 const o=c.operators.find(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired');
 if(!o||!hasIssuedPrimary(o.loadout))return c;
 const next=setWeaponAttachment(o.weaponConfiguration,slot,partId);
 if(next===o.weaponConfiguration||!hasValidPhysicalLayout(next))return c;
 const quote=quoteAttachmentTransfer(c.inventory.attachments,
  o.weaponConfiguration,next,Math.max(0,c.funds),false);
 if(!quote.canCommit||!quote.stockAfter)return c;
 return {...c,inventory:{...c.inventory,attachments:quote.stockAfter},
  operators:c.operators.map(m=>m.id===id?{...m,weaponConfiguration:next}:m)};
}
/** Family builds are an appearance-only prototype on owned gameplay classes.
 * No fabricated magazines, ammunition, serialized guns or attachment stock.
 * Named physical weapon ownership will be a separate campaign migration.
 */
export function equipCampaignWeaponPreset(c:CampaignState,id:string,presetId:string):CampaignState{
 if(c.activeContractId||!mayChooseCampaignContent(c,'weapon-preset',presetId))return c;
 const o=c.operators.find(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired');
 if(!o||!hasIssuedPrimary(o.loadout)||c.dispatchCareerProfile||operationsForce(c))return c;
 const next=selectWeaponFamilyPreset(o.weaponConfiguration,presetId);
 if(sameWeaponConfiguration(next,o.weaponConfiguration)||
  !hasValidPhysicalLayout(next))return c;
 const transfer=quoteAttachmentTransfer(c.inventory.attachments,
  o.weaponConfiguration,next,Math.max(0,c.funds),false);
 if(!transfer.canCommit||!transfer.stockAfter)return c;
 return synchronizeIssuedCatalogBodies({...c,inventory:{...c.inventory,attachments:transfer.stockAfter},
  operators:c.operators.map(m=>m.id===id?{...m,weaponConfiguration:next,
   ...fitMagazineInventory(m.id,m.weapon,next,m.magazine,m.reserve,m.magazines)}:m)});
}
export function equipCampaignWeaponFamilyPart(c:CampaignState,id:string,
 slot:FamilyPartSlot,partId:string):CampaignState{
 if(c.activeContractId||!dispatchPilotUnclassifiedEditingEnabled(c))return c;
 const o=c.operators.find(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired');
 if(!o)return c;
 const next=setConfiguredFamilyPart(o.weaponConfiguration,slot,partId);
 if(sameWeaponConfiguration(next,o.weaponConfiguration)||
  !hasValidPhysicalLayout(next))return c;
 const transfer=quoteAttachmentTransfer(c.inventory.attachments,
  o.weaponConfiguration,next,Math.max(0,c.funds),false);
 if(!transfer.canCommit||!transfer.stockAfter)return c;
 return synchronizeIssuedCatalogBodies({...c,inventory:{...c.inventory,attachments:transfer.stockAfter},
  operators:c.operators.map(m=>m.id===id?{...m,weaponConfiguration:next,
   ...fitMagazineInventory(m.id,m.weapon,next,m.magazine,m.reserve,m.magazines)}:m)});
}
/** Player-authorized buy-and-equip is all-or-nothing. */
export function purchaseAndEquipWeaponAttachment(c:CampaignState,id:string,
 slot:WeaponAttachmentSlot,partId:string):CampaignState{
 if(c.activeContractId||!campaignAttachmentAllowed(c,slot,partId))return c;
 const o=c.operators.find(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired');
 if(!o||!hasIssuedPrimary(o.loadout))return c;
 const next=setWeaponAttachment(o.weaponConfiguration,slot,partId);
 if(next===o.weaponConfiguration||!hasValidPhysicalLayout(next))return c;
 const quote=quoteAttachmentTransfer(c.inventory.attachments,
  o.weaponConfiguration,next,
  unlimitedDispatch(c)?Number.MAX_SAFE_INTEGER:c.funds,true,id=>campaignAttachmentPrice(c,id));
 if(!quote.canCommit||!quote.stockAfter||!canSpend(c,quote.cost))return c;
 // Creative's unlimited spending never creates infinite physical stock.
 return {...c,funds:charge(c,quote.cost),
  inventory:{...c.inventory,attachments:quote.stockAfter},
  operators:c.operators.map(m=>m.id===id?{...m,weaponConfiguration:next}:m)};
}
/** Transitional API for historical callers only; exact serial exchange. */
export function equipCampaignWeapon(c:CampaignState,id:string,
 weapon:CampaignOperator['weapon']):CampaignState{
 if(c.activeContractId||!WEAPONS.includes(weapon)||
  !mayChooseCampaignContent(c,'equipment','primary-'+weapon,'primary'))return c;
 const member=c.operators.find(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired');
 if(!member||hasIssuedPrimary(member.loadout)&&member.weapon===weapon)return c;
 const spare=catalogOwnedStock(c).find(w=>w.platform===weapon&&preflightCatalogIssue(c,id,w.id,true));
 return spare?commitCatalogIssue(c,id,spare.id,true):c;
}

/** Issue one exact unassigned owned catalog object, including same-category
 * exchanges. No appearance substitution, new asset or hidden purchase. */
function preflightCatalogIssue(c:CampaignState,id:string,serialId:string,legacyClassPolicy=false){
 if(c.activeContractId)return undefined;
 const m=c.operators.find(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired');
 if(!m)return undefined;
 const incoming=catalogOwnedStock(c).find(w=>w.id===serialId);
 if(!incoming||!incoming.catalogBody)return undefined;
 const weapon=incoming.platform;
 if(!mayChooseCampaignContent(c,'equipment','primary-'+weapon,'primary'))return undefined;
 const preset=matchingFamilyPreset(incoming.catalogBody);
 // The existing settlement owner generates this reserved serial namespace only
 // for extracted hostile primary receipts. It never grants procurement access.
 const recovered=!!operationsForce(c)&&incoming.id.startsWith(c.id.slice(0,42)+':recovered:');
 if(!recovered&&(!legacyClassPolicy||c.dispatchCareerProfile||operationsForce(c))&&(preset?!mayChooseCampaignContent(c,'weapon-preset',preset.id):
  !dispatchPilotUnclassifiedEditingEnabled(c)))return undefined;
 const base=preset&&(!hasIssuedPrimary(m.loadout)||operationsForce(c))?issueWeaponPreset(preset.id).weaponConfiguration:changeWeaponPlatform(m.weaponConfiguration,weapon);
 const target=readWeaponConfiguration({...base,build:incoming.catalogBody,
  mountSelections:undefined,stockPosition:undefined},weapon);
 if(!target.build||JSON.stringify(target.build)!==JSON.stringify(incoming.catalogBody)||
  !hasValidPhysicalLayout(target))return undefined;
 if((c.dispatchCareerProfile||operationsForce(c))&&Object.values(target.slots).some(part=>!careerEquipmentAllowed(c,'attachment',part))&&!recovered)return undefined;
 if(!hasIssuedPrimary(m.loadout))return {m,weapon,target,stockAfter:c.inventory.attachments};
 const transfer=quoteAttachmentTransfer(c.inventory.attachments,m.weaponConfiguration,target,
  Math.max(0,c.funds),false);
 if(!transfer.canCommit||!transfer.stockAfter)return undefined;
 return {m,weapon,target,stockAfter:transfer.stockAfter};
}
/** Return the exact serialized body, non-default accessory stock and primary
 * ammunition. The legacy platform discriminator remains, but owns no gun. */
export function unequipCampaignPrimary(c:CampaignState,id:string):CampaignState{
 if(c.activeContractId)return c;
 const o=c.operators.find(m=>m.id===id&&m.status!=='lost'&&m.status!=='retired');
 if(!o||!hasIssuedPrimary(o.loadout)||!o.weaponSerialId)return c;
 const normalized=synchronizeIssuedCatalogBodies(c);
 const serials=normalized.inventory.serializedWeapons;
 if(!serials?.some(w=>w.id===o.weaponSerialId&&w.platform===o.weapon))return c;
 const loadout=setEquipmentChoice(o.loadout,'primary','primary-none');
 const next=projectCatalogInventory({...normalized,
  supplies:{...normalized.supplies,ammo:normalized.supplies.ammo+o.magazine+o.reserve},
  inventory:{...normalized.inventory,attachments:returnAttachments(normalized.inventory.attachments,o.weaponConfiguration)},
  operators:normalized.operators.map(m=>m.id===id?{...m,loadout,weaponSerialId:null,
   weaponConfiguration:initialWeaponConfiguration(m.weapon),magazine:0,reserve:0,magazines:[],loadedMagazineId:''}:m)});
 return next.inventory.serializedWeapons?.length===serials.length&&
  catalogOwnedStock(next).some(w=>w.id===o.weaponSerialId)?next:c;
}
export function canEquipCampaignCatalogWeapon(c:CampaignState,id:string,serialId:string):boolean{
 return serialId==='primary-none'?unequipCampaignPrimary(c,id)!==c:!!preflightCatalogIssue(c,id,serialId);
}
export function equipCampaignCatalogWeapon(c:CampaignState,id:string,serialId:string):CampaignState{
 return serialId==='primary-none'?unequipCampaignPrimary(c,id):commitCatalogIssue(c,id,serialId);
}
/** Purchase and issue a single serialized body atomically. An incompatible issue never charges funds. */
export function purchaseAndEquipCatalogWeapon(c:CampaignState,id:string,presetId:string):CampaignState{
 const serialId=nextCatalogWeaponSerial(c);
 const purchased=buyCatalogWeapon(c,presetId);
 if(purchased===c)return c;
 const equipped=equipCampaignCatalogWeapon(purchased,id,serialId);
 return equipped===purchased?c:equipped;
}
function commitCatalogIssue(c:CampaignState,id:string,serialId:string,legacyClassPolicy=false):CampaignState{
 const plan=preflightCatalogIssue(c,id,serialId,legacyClassPolicy);
 if(!plan)return c;
 const {weapon,target,stockAfter}=plan;
 const normalized=synchronizeIssuedCatalogBodies(c);
 const next=projectCatalogInventory({...normalized,inventory:{...normalized.inventory,
  attachments:stockAfter},operators:normalized.operators.map(o=>o.id===id?
   {...o,weapon,weaponSerialId:serialId,magazine:0,reserve:0,magazines:[],
    loadedMagazineId:o.id+'/'+weapon+'/loaded',loadout:syncPrimaryWeapon(o.loadout,weapon),
    weaponConfiguration:target}:o)});
 // Fail closed if projection cannot preserve this exchange.
 if(next.operators.find(o=>o.id===id)?.weaponSerialId!==serialId||
  next.inventory.serializedWeapons?.length!==normalized.inventory.serializedWeapons?.length)return c;
 return next;
}

/** Selecting a named factory weapon is issue, not a free rebody of a different serial. */
export function campaignCatalogPresetIssueChoices(c:CampaignState,id:string):Map<string,string>{
 const choices=new Map<string,string>();
 for(const w of catalogOwnedStock(c)){
  const preset=matchingFamilyPreset(w.catalogBody);
  if(!preset||choices.has(preset.id)||!canEquipCampaignCatalogWeapon(c,id,w.id))continue;
  choices.set(preset.id,w.id);
 }
 return choices;
}
export function equipCampaignOwnedPreset(c:CampaignState,id:string,presetId:string):CampaignState{
 const o=c.operators.find(m=>m.id===id&&m.status!=='lost'&&m.status!=='retired');
 if(!o||c.activeContractId)return c;
 if(presetId==='primary-none')return unequipCampaignPrimary(c,id);
 if(!familyPreset(presetId))return c;
 if(hasIssuedPrimary(o.loadout)&&o.weaponConfiguration.build&&matchingFamilyPreset(o.weaponConfiguration.build)?.id===presetId)return c;
 const serial=campaignCatalogPresetIssueChoices(c,id).get(presetId);
 return serial?equipCampaignCatalogWeapon(c,id,serial):c;
}
/** Retirement is player-directed, never inferred from an ambiguous downed state. */
export function retireOperator(c:CampaignState,id:string):CampaignState{
 if(c.activeContractId||c.squadIds.includes(id))return c;
 const available=c.operators.filter(o=>o.status==='available'||o.status==='reserve');
 if(available.length<=(c.rules?.template==='dispatch'||isOperationsCareer(c)?1:4))return c;
 const o=available.find(m=>m.id===id);
 if(!o)return c;
 const normalized=synchronizeIssuedCatalogBodies(c);
 const returned=o.loadout.shield?quoteShieldExchange(o.loadout.shield,null,normalized.inventory.shields??[]):null;
 if(o.loadout.shield&&!returned)return c;
 const retiredKit={...o.loadout};delete retiredKit.shield;
 const event:CareerEvent={id:'retired-'+id+'-'+c.day,day:c.day,operatorId:id,
  kind:'retirement',detail:'Retired from active field service'};
 return settleGearExchange(c,projectCatalogInventory({...normalized,inventory:{...normalized.inventory,
  attachments:returnAttachments(c.inventory.attachments,o.weaponConfiguration),...(returned?{shields:returned.stock}:{})},
  operators:normalized.operators.map(m=>
  m.id===id?{...m,loadout:o.loadout.shield?retiredKit:m.loadout,status:'retired' as const,weaponSerialId:null}:m),
  journal:[...c.journal,event].slice(-1000)}),id);
}

/** Non-weapon issued kit customization. Weapon swaps must go through the
 * stock-aware equipCampaignWeapon path, never through this editor. */
export function equipCampaignGear(c:CampaignState,id:string,slot:LoadoutSlot,
 itemId:string,carryMode?:'unified'):CampaignState{
 if(c.activeContractId||slot==='primary'||
  !mayChooseCampaignContent(c,'equipment',itemId,slot))return c;
 if(slot==='backpack')return equipCampaignCarryGear(c,id,slot,itemId,carryMode);
 const o=c.operators.find(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired');
 if(!o)return c;
 if(slot==='armor'&&itemId!=='armor-carrier'&&o.loadout.slots.backpack==='backpack-panel')return c;
 const fit=carryMode==='unified'?quoteUnifiedPreparation(o,{kind:'gear',slot,id:itemId}):undefined;
 if(fit&&!fit.ok)return c;
 const next=fit?.ok?fit.kit:setEquipmentChoice(o.loadout,slot,itemId);
 if(next===o.loadout)return c;
 const flashBefore=fieldQuantity(o.loadout.fieldInventory??initialFieldInventory(o.loadout),'flashbang');
 const flashAfter=fieldQuantity(next.fieldInventory??initialFieldInventory(next),'flashbang');
 if(flashAfter>flashBefore&&c.squadIds.includes(id)&&c.operators.filter(m=>m.id!==id&&c.squadIds.includes(m.id))
  .reduce((n,m)=>n+fieldQuantity(m.loadout.fieldInventory??initialFieldInventory(m.loadout),'flashbang'),flashAfter)>c.supplies.flash)return c;
 const stock=quoteCampaignFieldStockChange(c,o.loadout,next);
 if(!stock.ok||(!fit&&!fieldCarryReport(next,stageMagazines(o.magazines,next),
  next.fieldInventory??initialFieldInventory(next)).valid))return c;
 return settleGearExchange(c,{...c,supplies:stock.stock,operators:c.operators.map(m=>m.id===id?{...m,loadout:next,
  wardrobe:wardrobeAfterIssuedGearChange(m.wardrobe,m.loadout,next),
  fieldRestockLayout:fieldRestockPreference(next),
  medicalSupplies:normalizedMedicalSupplies(m.medicalSupplies,kitMedicalSupplies(next)),
  magazines:fit?.ok?fit.magazines:stageMagazines(m.magazines,next),
  armorCondition:clampArmorToKit(m.armorCondition,next)}:m)},id);
}

/** Campaign carry gear change is a single validated kit + magazine update.
 * Existing inventory, content eligibility and contract locks remain final.
 */
export function equipCampaignCarryGear(c:CampaignState,id:string,
 slot:CarryGearSlot,itemId:string,carryMode?:'unified'):CampaignState{
 if(c.activeContractId||!mayChooseCampaignContent(c,'equipment',itemId,slot))return c;
 const member=c.operators.find(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired');
 if(!member)return c;
 if(slot==='backpack'&&itemId==='backpack-panel'&&!rearCarrierMount(resolvedWardrobe(member.wardrobe,member.loadout).armorStyle))return c;
 const quote=carryMode==='unified'?quoteUnifiedPreparation(member,{kind:'gear',slot,id:itemId}):quoteCarryGearChange(member.loadout,member.magazines,slot,itemId);
 if(!quote.ok)return c;
 return settleGearExchange(c,{...c,operators:c.operators.map(o=>o.id===id?
  {...o,loadout:quote.kit,magazines:quote.magazines,wardrobe:slot==='backpack'?setWardrobeStyle(o.wardrobe??initialWardrobe(),'packStyle',issuedPackStyle(itemId)):o.wardrobe}:o)},id);
}
/** Reapply a previous physical carry snapshot, atomically, only if this
 * Campaign's current operator kit still matches the recorded transaction.
 * No magazines, ammunition, field supply, or unrelated gear are issued.
 */
export function undoCampaignCarryGear(c:CampaignState,id:string,
 expected:CarryUndoSnapshot,before:CarryUndoSnapshot,carryMode?:'unified'):CampaignState{
 if(c.activeContractId)return c;
 const operator=c.operators.find(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired');
 if(!operator)return c;
 const current=captureCarryUndo(operator.loadout,operator.magazines);
 if(JSON.stringify(current)!==JSON.stringify(expected))return c;
 const quote=quoteCarryUndo(current,before,carryMode==='unified'?operator:undefined);
 if(!quote.ok)return c;
 for(const slot of ['rig','belt','backpack'] as const){
  if(operator.loadout.slots[slot]===quote.restore.loadout.slots[slot])continue;
  if(!mayChooseCampaignContent(c,'equipment',quote.restore.loadout.slots[slot],slot))
   return c;
 }
 return settleGearExchange(c,{...c,operators:c.operators.map(o=>o.id===id?
  {...o,loadout:quote.restore.loadout,magazines:quote.restore.magazines}:o)},id);
}
/** A placement-only Campaign copy: cannot mint magazines, gadgets or stock.
 * The owning Campaign state enforces operator status and contract phase.
 */
export function copyCampaignCarryLayout(c:CampaignState,
 sourceId:string,targetId:string,carryMode?:'unified'):CampaignState{
 if(carryMode==='unified'||c.activeContractId||sourceId===targetId)return c;
 const valid=(o:CampaignOperator)=>o.status!=='lost'&&o.status!=='retired';
 const source=c.operators.find(o=>o.id===sourceId&&valid(o));
 const target=c.operators.find(o=>o.id===targetId&&valid(o));
 if(!source||!target)return c;
 const quote=quoteCarryLayoutCopy(source.loadout,source.magazines,
  target.loadout,target.magazines);
 if(!quote.ok||!quote.changed)return c;
 return {...c,operators:c.operators.map(o=>o.id===targetId?
  {...o,loadout:quote.loadout,magazines:quote.magazines}:o)};
}
/** L2.3: stock- and capacity-aware pre-mission field item issuance.
 * Prepared kit allocations are a reservation, not a purchase or stock debit.
 */
export function equipCampaignFieldInventory(c:CampaignState,id:string,
 inventory:FieldInventory,carryMode?:'unified'):CampaignState{
 if(c.activeContractId)return c;
 return issueCampaignFieldInventory(c,id,inventory,carryMode);
}
/** Accepted contracts can only adjust the assigned squad's countable field kit
 * before GO. The tactical phase gate is enforced by Campaign Flow; this
 * function never touches weapon ownership, medical supplies, or currencies.
 */
export function equipCampaignPreGoFieldInventory(c:CampaignState,id:string,
 inventory:FieldInventory,carryMode?:'unified'):CampaignState{
 if(!c.activeContractId||!c.squadIds.includes(id))return c;
 return issueCampaignFieldInventory(c,id,inventory,carryMode);
}
function issueCampaignFieldInventory(c:CampaignState,id:string,
 inventory:FieldInventory,carryMode?:'unified'):CampaignState{
 const member=c.operators.find(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired');
 if(!member)return c;
 const next=readFieldInventory(inventory,member.loadout);
 if(next.stacks.some(row=>row.quantity>0&&!careerFieldAllowed(c,row.itemId)))return c;
 // A malformed issue must not be normalized into free, hidden equipment.
 for(const item of ['flashbang','wedge','zip-tie','smoke','frag','door-charge','chem-light'] as const)
  if(fieldQuantity(next,item)!==fieldQuantity(inventory,item))return c;
 const fit=carryMode==='unified'?quoteUnifiedPreparation(member,{kind:'field',inventory:next}):undefined;
 if(fit?!fit.ok:!fieldCarryReport(member.loadout,member.magazines,next).valid)return c;
 const fittedKit=fit?.ok?fit.kit:{...member.loadout,fieldInventory:next};
 const stock=quoteCampaignFieldStockChange(c,member.loadout,fittedKit);
 if(!stock.ok)return c;
 const otherFlash=c.operators.filter(o=>o.id!==id&&
  c.squadIds.includes(o.id)).reduce((sum,o)=>sum+fieldQuantity(
  o.loadout.fieldInventory??initialFieldInventory(o.loadout),'flashbang'),0);
 if(c.squadIds.includes(id)&&
  otherFlash+fieldQuantity(next,'flashbang')>c.supplies.flash)return c;
 return {...c,supplies:stock.stock,operators:c.operators.map(o=>o.id===id?
  {...o,fieldRestockLayout:fieldRestockPreference(fittedKit),
   loadout:fittedKit,...(fit?.ok?{magazines:fit.magazines}:{})}:o)};
}

/** Copy carried gadgets only. The destination retains its own magazines,
 * weapon, armor and medical kit; campaign stock is re-quoted atomically.
 */
export function copyCampaignFieldInventory(c:CampaignState,sourceId:string,
 targetId:string,carryMode?:'unified'):CampaignState{
 if(sourceId===targetId||c.activeContractId)return c;
 const source=c.operators.find(o=>o.id===sourceId);
 const target=c.operators.find(o=>o.id===targetId);
 if(!source||!target||target.status==='lost'||target.status==='retired')return c;
 const inventory=source.loadout.fieldInventory??initialFieldInventory(source.loadout);
 if(carryMode==='unified'){
  const fit=quoteUnifiedFieldCopy(source.loadout,target);
  if(!fit.ok||!fit.kit.fieldInventory)return c;
  return equipCampaignFieldInventory(c,target.id,fit.kit.fieldInventory,'unified');
 }
 const quote=quoteFieldInventoryCopy(inventory,target.loadout,target.magazines);
 if(!quote.ok)return c;
 return equipCampaignFieldInventory(c,target.id,quote.inventory);
}

/** Named equipment recipes are lightweight shared records, not physical stock. */
export function saveCampaignKitPreset(c:CampaignState,id:string,name:string):CampaignState{
 if(c.activeContractId||c.kitPresets.length>=MAX_KIT_PRESETS||
    !name.trim())return c;
 const member=c.operators.find(o=>o.id===id&&o.status!=='retired'&&o.status!=='lost');
 if(!member)return c;
 const presetId=nextPresetId(c.kitPresets);
 if(!presetId)return c;
 return {...c,kitPresets:[...c.kitPresets,{
   id:presetId,name:name.trim().slice(0,32),weapon:member.weapon,
   kit:readEquipmentLoadout(member.loadout,hasIssuedPrimary(member.loadout)?member.weapon:null),shieldIntent:member.loadout.shield?.model??null,
   weaponConfiguration:readWeaponConfiguration(member.weaponConfiguration,member.weapon)}]};
}
/** D4.1 validates a complete saved kit before any Campaign mutation.
 * Equipment slots and weapon build must remain within the authored pilot.
 * Legacy/Sandbox campaigns retain existing preset semantics.
 */
/** Find an exact matching spare body for a cross-category recipe. A class
 * count is not evidence that the named weapon is owned. */
export function campaignKitWeaponAvailable(c:CampaignState,id:string,presetId:string):boolean{
 const member=c.operators.find(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired');
 const preset=c.kitPresets.find(p=>p.id===presetId);
 return !!member&&!!preset&&(!hasIssuedPrimary(preset.kit)?!hasIssuedPrimary(member.loadout)||unequipCampaignPrimary(c,id)!==c:(hasIssuedPrimary(member.loadout)&&sameKitBody(member.weaponConfiguration,preset.weaponConfiguration))||!!matchingKitSpare(c,id,preset.weaponConfiguration));
}
function sameKitBody(current:WeaponConfiguration,desired:WeaponConfiguration){
 const a=current.build,b=desired.build;
 return !!a&&!!b&&a.family===b.family&&Object.keys(a.parts).length===Object.keys(b.parts).length&&
  Object.keys(a.parts).every(k=>a.parts[k as FamilyPartSlot]===b.parts[k as FamilyPartSlot]);
}
function matchingKitSpare(c:CampaignState,id:string,desired:WeaponConfiguration){
 if(!desired.build)return undefined;
 return catalogOwnedStock(c).find(w=>w.platform===desired.weapon&&
  w.catalogBody.family===desired.build!.family&&
  Object.keys(w.catalogBody.parts).every(k=>
   w.catalogBody.parts[k as FamilyPartSlot]===desired.build!.parts[k as FamilyPartSlot])&&
  Object.keys(w.catalogBody.parts).length===Object.keys(desired.build!.parts).length&&
  canEquipCampaignCatalogWeapon(c,id,w.id));
}
export function canApplyCampaignKitPreset(c:CampaignState,id:string,presetId:string,carryMode?:'unified'):boolean{
 const preset=c.kitPresets.find(p=>p.id===presetId);
 return !!preset&&canApplyCampaignKitRecipe(c,id,preset,carryMode);
}
export function canApplyCampaignKitRecipe(c:CampaignState,id:string,preset:EquipmentPreset,carryMode?:'unified'):boolean{
 if(c.activeContractId)return false;
 const member=c.operators.find(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired');
 if(!member)return false;
 if(!hasIssuedPrimary(preset.kit))return applyPatrolKitRecipe(c,member,preset,carryMode)!==c;
 if(!hasIssuedPrimary(member.loadout)){
  const spare=matchingKitSpare(c,id,preset.weaponConfiguration);
  const staged=spare?equipCampaignCatalogWeapon(c,id,spare.id):c;
  return staged!==c&&canApplyCampaignKitRecipe(staged,id,preset,carryMode);
 }
 if(!(sameKitBody(member.weaponConfiguration,preset.weaponConfiguration)||matchingKitSpare(c,id,preset.weaponConfiguration)))return false;
 const proposed=readEquipmentLoadout(preset.kit,preset.weapon,member.id,carryMode);
 if(c.dispatchCareerProfile||operationsForce(c)){
  if(!hasIssuedPrimary(member.loadout)||!hasIssuedPrimary(preset.kit))return false;
  if(Object.entries(proposed.slots).some(([slot,item])=>!mayChooseCampaignContent(c,'equipment',item,slot as LoadoutSlot))||Object.values(preset.weaponConfiguration.slots).some(part=>!careerEquipmentAllowed(c,'attachment',part))||((preset.shieldIntent??proposed.shield?.model)&&!careerEquipmentAllowed(c,'shield','shield'))||(proposed.nightVision&&!careerEquipmentAllowed(c,'night-vision',proposed.nightVision)))return false;
 }
 if(preset.shieldIntent!==undefined||preset.kit.shield!==undefined){
  const exchange=quoteShieldExchange(member.loadout.shield,preset.shieldIntent!==undefined?preset.shieldIntent:proposed.shield?.model??null,c.inventory.shields??[],campaignShieldPrices(c));
  if(!exchange||!canSpend(c,exchange.cost))return false;
 }
 const incoming=proposed.fieldInventory??initialFieldInventory(proposed);
 if(operationsForce(c)&&incoming.stacks.some(row=>row.quantity>0&&!careerFieldAllowed(c,row.itemId)))return false;
 // Unified fit is evaluated after the candidate weapon transfer below.
 if(carryMode!=='unified'&&!fieldCarryReport(proposed,member.magazines,incoming).valid)return false;
 if(!quoteCampaignFieldStockChange(c,member.loadout,proposed).ok)return false;
 if(c.squadIds.includes(id)){
  const reserved=c.operators.filter(o=>o.id!==id&&c.squadIds.includes(o.id))
   .reduce((sum,o)=>sum+fieldQuantity(o.loadout.fieldInventory??
    initialFieldInventory(o.loadout),'flashbang'),0);
  if(reserved+fieldQuantity(incoming,'flashbang')>c.supplies.flash)return false;
 }
 if(c.dispatchCareerProfile||operationsForce(c)){
  const model=preset.weaponConfiguration.build?matchingFamilyPreset(preset.weaponConfiguration.build):undefined;
  return !!model&&mayChooseCampaignContent(c,'weapon-preset',model.id);
 }
 if(!isDispatchPilotCampaign(c)||
  effectiveDispatchSetup(c).equipmentScope==='global')return true;
 if(member.weapon!==preset.weapon||
  !sameWeaponConfiguration(readWeaponConfiguration(preset.weaponConfiguration,preset.weapon),
   member.weaponConfiguration))return false;
 return Object.entries(preset.kit.slots).every(([slot,itemId])=>
  mayChooseCampaignContent(c,'equipment',itemId,slot as LoadoutSlot));
}
export function applyCampaignKitPreset(c:CampaignState,id:string,presetId:string,carryMode?:'unified'):CampaignState{
 const preset=c.kitPresets.find(p=>p.id===presetId);
 return preset?applyCampaignKitRecipe(c,id,preset,carryMode):c;
}
/** A detached recipe shares the same owned-serial and stock transaction.
 * It is not inserted into the campaign's saved-kit library. */
export function applyCampaignKitRecipe(c:CampaignState,id:string,preset:EquipmentPreset,carryMode?:'unified'):CampaignState{
 if(!hasIssuedPrimary(preset.kit)){
  const member=c.operators.find(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired');
  return member?applyPatrolKitRecipe(c,member,preset,carryMode):c;
 }
 if(!canApplyCampaignKitRecipe(c,id,preset,carryMode))return c;
 const member=c.operators.find(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired');
 if(!member)return c;
 if(!hasIssuedPrimary(member.loadout)){
  const spare=matchingKitSpare(c,id,preset.weaponConfiguration);
  const staged=spare?equipCampaignCatalogWeapon(c,id,spare.id):c;
  if(staged===c)return c;
  const next=applyCampaignKitRecipe(staged,id,preset,carryMode);
  return next===staged?c:next;
 }
 // Entire recipe is atomic. Never silently skip a missing primary weapon.
 const desired=resolveCatalogConfiguration(readWeaponConfiguration(preset.weaponConfiguration,preset.weapon),preset.weapon);
 if(!hasValidPhysicalLayout(desired))return c;
 // Apply one return-before-acquire transaction, independent of UI entry.
 const transfer=quoteAttachmentTransfer(c.inventory.attachments,
  member.weaponConfiguration,desired,Math.max(0,c.funds),false);
 if(!transfer.canCommit||!transfer.stockAfter)return c;
 const attachments=transfer.stockAfter;
 const matching=sameKitBody(member.weaponConfiguration,desired);
 const spare=matching?undefined:matchingKitSpare(c,id,desired);
 const swapped=matching?c:spare?equipCampaignCatalogWeapon(c,id,spare.id):c;
 if(swapped===c&&!matching)return c;
 const issueModel=preset.shieldIntent!==undefined?preset.shieldIntent:preset.kit.shield?.model??member.loadout.shield?.model??null;
 const exchange=quoteShieldExchange(member.loadout.shield,issueModel,swapped.inventory.shields??[],campaignShieldPrices(c));
 if(!exchange||!canSpend(swapped,exchange.cost))return c;
 let targetKit:EquipmentLoadout={...readEquipmentLoadout(preset.kit,preset.weapon,member.id,carryMode),secondary:member.loadout.secondary};
 if(exchange.issue)targetKit.shield=exchange.issue;else delete targetKit.shield;
 let unifiedMagazines:MagazineItem[]|undefined;
 if(carryMode==='unified'){
  const o=swapped.operators.find(x=>x.id===id);if(!o)return c;
  // Presets are recipes, not sidearm/ammunition ownership. Preserve the
  // recipient's existing secondary issue (even when the donor differed).
  targetKit={...targetKit,secondary:o.loadout.secondary};
  const fitted=fitMagazineInventory(o.id,o.weapon,desired,o.magazine,o.reserve,o.magazines);
  const q=quoteUnifiedPreparation({...o,...fitted,weaponConfiguration:desired,loadout:targetKit},{kind:'refit'});
  if(!q.ok)return c;
  targetKit=q.kit;unifiedMagazines=q.magazines;
 }
 const fieldStock=quoteCampaignFieldStockChange(swapped,member.loadout,targetKit);
 if(!fieldStock.ok)return c;
 return settleGearExchange(c,synchronizeIssuedCatalogBodies({...swapped,supplies:fieldStock.stock,
  funds:charge(swapped,exchange.cost),
  inventory:{...swapped.inventory,attachments,...(exchange.issue||member.loadout.shield||swapped.inventory.shields?{shields:exchange.stock}:{})},
  operators:swapped.operators.map(o=>o.id===id?{
   ...o,weaponConfiguration:desired,
   ...fitMagazineInventory(o.id,o.weapon,desired,o.magazine,o.reserve,o.magazines),
   loadout:targetKit,
   fieldRestockLayout:fieldRestockPreference(targetKit),
   medicalSupplies:normalizedMedicalSupplies(o.medicalSupplies,
    kitMedicalSupplies(readEquipmentLoadout(preset.kit,preset.weapon))),
   magazines:unifiedMagazines??stageMagazines(fitMagazineInventory(o.id,o.weapon,desired,
    o.magazine,o.reserve,o.magazines).magazines,preset.kit),
   armorCondition:clampArmorToKit(o.armorCondition,preset.kit)}:o)}),id);
}
/** Preview the same actual recipe transaction that commit uses, including
 * recipient ownership, packing, condition, stock and paid equipment changes. */
export function quoteCampaignKitApplication(c:CampaignState,id:string,preset:EquipmentPreset,carryMode?:'unified'){
 const old=c.operators.find(o=>o.id===id);
 if(!old||c.activeContractId)return {ok:false as const,reason:'Equipment locked or operator unavailable'};
 const next=applyCampaignKitRecipe(c,id,preset,carryMode);
 if(next===c)return {ok:false as const,reason:'Unavailable equipment, stock, or physical carrying capacity'};
 const member=next.operators.find(o=>o.id===id)!;
 const burden=carriedEquipmentSummary(member.loadout,member.weaponConfiguration,{magazine:member.magazine,reserve:member.reserve,insertedMagazineId:member.loadedMagazineId,spareMagazines:member.magazines,medicalSupplies:member.medicalSupplies});
 const stockDelta=Object.fromEntries((['wedges','flash','smoke','frag','door-charge','chem-light'] as const).map(k=>[k,(c.supplies[k]??0)-(next.supplies[k]??0)]).filter(([,n])=>n!==0));
 return {ok:true as const,credits:c.funds-next.funds,stockDelta,burden,member,result:next};
}
export function quoteCampaignRoleRecipe(c:CampaignState,id:string,role:EquipmentRoleRecipe,carryMode?:'unified'){
 const member=c.operators.find(o=>o.id===id);
 const recipe=member?roleRecipe(member,role):null;
 return recipe?quoteCampaignKitApplication(c,id,recipe,carryMode):{ok:false as const,reason:'Recipe unavailable'};
}
export function applyCampaignRoleRecipe(c:CampaignState,id:string,role:EquipmentRoleRecipe,carryMode?:'unified'):CampaignState{
 const q=quoteCampaignRoleRecipe(c,id,role,carryMode);return q.ok?q.result:c;
}
export function deleteCampaignKitPreset(c:CampaignState,presetId:string):CampaignState{
 if(c.activeContractId||!c.kitPresets.some(p=>p.id===presetId))return c;
 return {...c,kitPresets:c.kitPresets.filter(p=>p.id!==presetId)};
}
/** Allow cosmetic identity edits without changing personnel service history. */
export function renameCampaignOperator(c:CampaignState,id:string,callsign:string):CampaignState{
 const next=callsign.trim().slice(0,24);
 if(!next||c.activeContractId||c.operators.some(o=>o.id!==id&&o.callsign.toLowerCase()===next.toLowerCase()))
  return c;
 return {...c,operators:c.operators.map(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired'?
  {...o,callsign:next}:o)};
}
/** Persist actual identification color without altering cloth/armor dyes. */
export function setCampaignOperatorColor(c:CampaignState,id:string,color:string):CampaignState{
 const valid=readSquadColor(color);
 if(!valid||c.activeContractId)return c;
 return {...c,operators:c.operators.map(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired'?
  {...o,squadColor:valid}:o)};
}
export function cycleCampaignAppearance(c:CampaignState,id:string):CampaignState{
 if(c.activeContractId)return c;
 return {...c,operators:c.operators.map(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired'?
  {...o,appearanceSeed:(o.appearanceSeed+1)>>>0}:o)};
}

/** Campaign equipment persists as condition, not a fresh disposable vest.
 * Swapping gear cannot restore previously depleted protection. */
const validArmor=(x:unknown,maximum:number,fallback:number)=>
 typeof x==='number'&&Number.isFinite(x)?
  Math.min(maximum,Math.max(0,Math.floor(x))):fallback;
export function normalizedArmorCondition(raw:unknown,kit:EquipmentLoadout):ArmorIntegrity{
 const max=initialArmorIntegrity(kit);
 if(!raw||typeof raw!=='object')return max;
 const value=raw as Partial<ArmorIntegrity>;
 return {torso:validArmor(value.torso,max.torso,max.torso),
  head:validArmor(value.head,max.head,max.head)};
}
export function clampArmorToKit(condition:ArmorIntegrity,kit:EquipmentLoadout):ArmorIntegrity{
 const max=initialArmorIntegrity(kit);
 return {torso:Math.min(max.torso,Math.max(0,condition.torso)),
  head:Math.min(max.head,Math.max(0,condition.head))};
}
export function missionArmorCondition(
 previous:ArmorIntegrity,performance:OperatorPerformance,maximum:ArmorIntegrity
):ArmorIntegrity{
 return {
  torso:validArmor(performance.armorIntegrity,maximum.torso,previous.torso),
  head:validArmor(performance.helmetIntegrity,maximum.head,previous.head)
 };
}
/** Repairs are explicit, paid and unavailable during an active contract. */
export function armorRepairCost(o:CampaignOperator):number{
 const max=initialArmorIntegrity(o.loadout);
 return Math.max(0,max.torso-o.armorCondition.torso)*30+
  Math.max(0,max.head-o.armorCondition.head)*24;
}
/** Explicit workshop-only paid firearm service; inventory identity is preserved. */
export function weaponServiceCost(w?:SerializedWeapon):number{
 if(!w||w.condition>=100)return 0;
 return 40+(100-w.condition)*4;
}
export function serviceCampaignWeapon(c:CampaignState,id:string):CampaignState{
 if(c.activeContractId)return c;
 const operator=c.operators.find(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired');
 if(!operator)return c;
 const weapon=c.inventory.serializedWeapons?.find(w=>w.id===operator.weaponSerialId);
 const cost=weaponServiceCost(weapon);
 if(!weapon||cost===0||!canSpend(c,cost))return c;
 return {...c,funds:charge(c,cost),inventory:{...c.inventory,
  serializedWeapons:c.inventory.serializedWeapons?.map(w=>w.id===weapon.id?
   serviceSerializedWeapon(w,c.day,100-w.condition):w)}};
}
export function repairCampaignArmor(c:CampaignState,id:string):CampaignState{
 if(c.activeContractId)return c;
 const member=c.operators.find(o=>o.id===id&&o.status!=='retired'&&o.status!=='lost');
 if(!member)return c;
 const cost=armorRepairCost(member);
 if(cost===0||!canSpend(c,cost))return c;
 return {...c,funds:charge(c,cost),operators:c.operators.map(o=>o.id===id?
  {...o,armorCondition:initialArmorIntegrity(o.loadout)}:o)};
}

/** Flashbang resupply is a paid transaction, never hidden kit duplication. */
export function purchaseFlash(c:CampaignState):CampaignState{
 return purchaseSupply(c,'flash');
}

/** Manual pouch assignment changes one owned instance, not ammunition.
 * Removing gear that held magazines repacks them into remaining storage.
 */
export function moveCampaignMagazine(
 c:CampaignState,operatorId:string,magazineId:string,to:MagazineLocation
):CampaignState{
 if(c.activeContractId||!['rig','belt','pocket','backpack','overflow'].includes(to))
  return c;
 const soldier=c.operators.find(o=>o.id===operatorId&&o.status!=='lost'&&o.status!=='retired');
 if(!soldier||soldier.weapon==='shotgun')return c;
 const placed=stageMagazines(soldier.magazines,soldier.loadout);
 const item=placed.find(m=>m.id===magazineId);
 if(!item||item.location===to)return c;
 const spaces=magazineSpace(soldier.loadout);
 if(to!=='overflow'&&placed.filter(m=>m.location===to).length>=spaces[to])return c;
 let moved:MagazineItem[];
 if(to==='overflow'){
  moved=stageMagazines(placed.map(m=>m.id===magazineId?
   {...m,location:to}:m),soldier.loadout);
 }else{
  // Campaign is the commit authority: a visual quote cannot substitute
  // for an atomic physical capacity and displaced-gear revalidation.
  const quote=quoteOneMagazineMove(soldier.loadout,soldier.magazines,
   magazineId,to,soldier.loadout.fieldInventory??
    initialFieldInventory(soldier.loadout));
  if(!quote.ok||!quote.changed)return c;
  moved=quote.magazines;
 }
 return {...c,operators:c.operators.map(o=>o.id===operatorId?
  {...o,magazines:moved}:o)};
}

/** Appearance-only customization: never issues stock or alters carried gear.
 * An active operation freezes personnel appearance with their deployed kit.
 */
export function setCampaignWardrobe(c:CampaignState,id:string,
 raw:unknown):CampaignState{
 if(c.activeContractId)return c;
 const member=c.operators.find(x=>x.id===id&&
  x.status!=='retired'&&x.status!=='lost');
 if(!member)return c;
 const wardrobe=readWardrobe(raw);
 if(operationsForce(c)&&!operationsWardrobeAllowed(c,member.wardrobe??initialWardrobe(),wardrobe,member.loadout))return c;
 if(member.loadout.slots.backpack==='backpack-panel'&&!rearCarrierMount(resolvedWardrobe(wardrobe,member.loadout).armorStyle))return c;
 if(isDispatchPilotCampaign(c)&&
  effectiveDispatchSetup(c).equipmentScope!=='global'&&
  !(c.dispatchCareerProfile?careerWardrobeAppearanceAllowed(member.wardrobe??initialWardrobe(),wardrobe,member.loadout,
   (slot,item)=>mayChooseCampaignContent(c,'equipment',item,slot)):
   dispatchPilotAppearanceAllowed(member.wardrobe??initialWardrobe(),wardrobe,member.loadout,currentDispatchReference(c))))return c;
 return {...c,operators:c.operators.map(x=>x.id===id?{...x,wardrobe}:x)};
}

/** Recruit and assign as one transaction. A failed assignment never charges
 * funds, creates an orphaned recruit or mutates the original roster. */
export function recruitAndAssignDeploymentMember(c:CampaignState,choice=0):CampaignState{
 if((c.rules?.template!=='dispatch'&&!isOperationsCareer(c))||c.activeContractId||c.squadIds.length>=campaignDeploymentCapacity(c))return c;
 const hired=hireRecruit(c,choice);
 if(hired===c)return c;
 const member=hired.operators.at(-1);
 if(!member)return c;
 const assigned=assignOperatorToSlot(hired,c.squadIds.length,member.id);
 return assigned===hired?c:assigned;
}

/** Gear-only patrol recipe: existing paid mutation routes, all-or-nothing.
 * The donor never transfers a firearm, pistol model, or ammunition. */
function applyPatrolKitRecipe(c:CampaignState,member:CampaignOperator,preset:EquipmentPreset,carryMode?:'unified'):CampaignState{
 if(c.activeContractId)return c;
 const kit=readEquipmentLoadout(preset.kit,null,member.id,carryMode);
 const id=member.id;let next=hasIssuedPrimary(member.loadout)?unequipCampaignPrimary(c,id):c;
 if(hasIssuedPrimary(member.loadout)&&next===c)return c;
 for(const [slot,item] of Object.entries(kit.slots)){
  if(slot==='primary'||next.operators.find(o=>o.id===id)!.loadout.slots[slot as LoadoutSlot]===item)continue;
  const changed=equipCampaignGear(next,id,slot as LoadoutSlot,item,carryMode);if(changed===next)return c;next=changed;
 }
 const desired=kit.fieldInventory??initialFieldInventory(kit);
 const before=next.operators.find(o=>o.id===id)!.loadout;
 if(JSON.stringify(before.fieldInventory)!==JSON.stringify(desired)){
  const changed=equipCampaignFieldInventory(next,id,desired,carryMode);if(changed===next)return c;next=changed;
 }
 const shield=preset.shieldIntent!==undefined?preset.shieldIntent:kit.shield?.model??null;
 if((before.shield?.model??null)!==shield){const changed=equipCampaignShield(next,id,shield,carryMode);if(changed===next)return c;next=changed;}
 if((before.nightVision??null)!==(kit.nightVision??null)){const changed=equipCampaignNightVision(next,id,kit.nightVision??null,carryMode);if(changed===next)return c;next=changed;}
 return next;
}
