import type {CareerPressure} from '../dispatch-career-pressure.ts';
import type {CareerCaseBand} from '../dispatch-career-case-band.ts';
/** Authoritative seed-derived scenario metadata. Actors are instantiated by Breach,
 * not by the architectural compiler. Optional on Site during migration. */
import type {Pt} from '../breach-core.ts';
import type {BuildingArchetype,SiteScale} from '../breach-site.ts';
import type {OperationKind} from '../breach-operations.ts';
export type EncounterPremise =
  'routine'|'after-hours'|'hideout'|'guarded'|'disturbance'|'defensive'|'vacant'|'incident';
/** Seeded encounter distribution, independent of architectural identity. */
export type EncounterProfile='quiet-approach'|'scattered'|'clustered'|
  'active'|'prepared';
export type EncounterRole =
  'occupant'|'sentry'|'lookout'|'patrol'|'investigator'|'reserve'|'leader'|'target';
export type EncounterActivity =
  'idle'|'talking'|'seated'|'working'|'inspecting'|'watching'|'resting'|'patrolling';
export type EncounterReadiness = 'unaware'|'relaxed'|'attentive'|'suspicious'|'alerted'|'prepared';
export type OperationsPacing='opening'|'established'|'veteran';
export type EncounterContext = {
  /** Generation policy for newly authored independent Operations contracts. */
  operationsPacing?:OperationsPacing;
  /** Explicit versioned late-mission variation for newly generated sites. */
  latePhaseVariety?:1;
  /** New rescue characters use an independently seeded neutral persona. */
  objectiveCharacterVariety?:1;
  /** Explicit live scenario policy; absent on legacy generation and saved sites. */
  livingNpc?:true;
  /** Explicit reusable quiet-life refinement, independent of affiliation. */
  ambientPersonality?:1;
  /** Independent from the architectural seed. Defaults to the site's own seed. */
  seed?:number;
  mission?:OperationKind;
  /** Only Campaign supplies a contract risk. */
  risk?:1|2|3;
  /** CG10: bounded campaign-only distribution bias, not additional population. */
  campaignPressure?:'heightened';
  /** Quick Play adjusts population only, not AI intelligence or accuracy. */
  presence?:'light'|'typical'|'heavy';
  /** Explicit generated-case constraint; absent preserves existing encounters. */
  propertyPlanV1?:import('./property-plan.ts').PropertyPlanV1;
  hostileLimit?:number;
  careerBand?:CareerCaseBand;
  pressure?:CareerPressure;
  /** Ambient bystanders are separate from mandatory rescue objectives. */
  civilianPolicy?:'scenario'|'on'|'off';
  /** Future inspector override; the default always derives from identity. */
  premise?:EncounterPremise;
  /** EB5: optional scenario profile; ordinary generation resolves identity from context. */
  groupProfile?:import('../breach-ai-group-profiles.ts').AiGroupKind;
  /** Military profiles are only sampled in a military context; explicit scenario overrides remain available. */
  forceContext?:'civilian'|'military'|'survival';
  /** Fictional conventional equipment identity, never a real nationality. */
  operationsOpposition?:'western'|'eastern';
  /** Explicit campaign lineage seed for organization identity only. */
  oppositionScope?:string;
  /** Developer opt-in until B5–B8 are physically and visually integrated. */
  enableCivilians?:boolean;
  /** Experimental B5: only set by the Briefing Lab. */
  enableIncidentIntent?:boolean;
  incidentId?:string;
  /** D8: only a saved Dispatch contract requests a hard incident match. */
  strictIncident?:boolean;
  /** D8: architectural selection is fixed at contract-creation time. */
  archetype?:BuildingArchetype;
  /** Explicit EIC pilot; never inferred from encounter RNG. */
  electricalInfrastructure?:boolean;
};
export type EncounterActorSpec = {
  id:string;groupId:string;role:EncounterRole;activity:EncounterActivity;
  readiness:EncounterReadiness;zoneId?:string;roomId?:string;
  position:Pt;heading:number;routine?:Pt[];weaponProfile?:'ordinary'|'security'|'prepared';
};
/** Separate from EncounterActorSpec: an 'occupant' hostile remains armed.
 * Neutrals have no weapon profile, AI firing authority or faction role. */
export type CivilianSpec={
  id:string;role:'resident'|'visitor'|'employee'|'customer'|'patient'|'guest'|'rescue';
  persona:'cautious'|'steady'|'startled';
  activity:'idle'|'working'|'inspecting'|'seated'|'waiting';
  position:Pt;heading:number;roomId:string;zoneId?:string;
  routine?:Pt[];appearanceSeed:number;isRescueTarget?:boolean;
};
export type EncounterGroup = {
  id:string;purpose:'occupants'|'security'|'organised'|'response'|'target';
  zoneId?:string;members:string[];
  /** Resolved group identity; absent on legacy saved plans. */
  behaviorProfile?:import('../breach-ai-identity.ts').AiGroupKind;
  competenceOverride?:import('../breach-ai-identity.ts').AiCompetence;
  organizationId?:import('../opposition-organizations.ts').OppositionOrganizationId;
};
export type EncounterDiagnostics = {
  targetHostiles:number;placedHostiles:number;rejected:number;
  fallbacks:number;occupiedZones:number;emptyZones:number;
  notes:string[];
};
export type EncounterPlan = {
  version:1;seed:number;building:BuildingArchetype;scale:SiteScale;
  premise:EncounterPremise;profile?:EncounterProfile;
  latePhase?:import('./encounter-late-phase.ts').LatePhasePlan;
  rescuePersona?:CivilianSpec['persona'];
  capturePersona?:import('./encounter-objective-character.ts').CapturePersona;
  mission:OperationKind;risk:1|2|3;
  careerBand?:CareerCaseBand;
  pressure?:CareerPressure;
  livingNpc?:true;
  operationsOpposition?:'western'|'eastern';
  /** Versioned ambient presentation/routine refinement; absent preserves legacy sites. */
  ambientPersonality?:1;
  /** The selected intent may still be rejected by post-generation eligibility. */
  incidentIntentId?:string;
  expectedOccupancy:number;hostileBudget:number;
  groups:EncounterGroup[];actors:EncounterActorSpec[];
  /** Additive version-one extension. Absent on legacy saved encounters. */
  neutrals?:CivilianSpec[];
  diagnostics:EncounterDiagnostics;
};
