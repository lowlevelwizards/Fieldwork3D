import {legacyMapSize,type MapSize,type LegacyMapSize} from './map-size.ts';
/**
 * Build 085–088: one seeded architectural description for rules and renderers.
 * Every wall is explicitly cut around a real Door; no visual-only shortcuts.
 */
import {type Pt,type Segment,type Door,type Obstacle} from './breach-core.ts';
import {attachElectricalHardware} from './worldgen/electrical-hardware.ts';
import {applyArchetype} from './breach-archetypes.ts';
import {withSitePropIds} from './worldgen/site-object-identity.ts';
import {attachPlannedVehicles} from './worldgen/vehicle-site-integration.ts';
import {attachStreetInfrastructure} from './worldgen/street-site-integration.ts';
import {compileArchitecturalSite} from './worldgen/architectural-compiler.ts';
import {partitionMotelGuestUnits} from './worldgen/motel-suites.ts';
import {orientArchitecturalSite,type EntrySide} from './worldgen/site-orientation.ts';
import {buildingIdentity} from './worldgen/building-identity.ts';
import {isIndustrialArchitecture} from './worldgen/industrial-program.ts';
import {isPublicArchitecture} from './worldgen/public-program.ts';
import {isResidential} from './worldgen/residential-program.ts';
import {walkingNetwork} from './worldgen/circulation-network.ts';
import {inspectCirculationTopology,inspectWalkingPassages} from './worldgen/circulation-quality.ts';
import {inspectSiteProgram} from './worldgen/functional-program.ts';
import {measureSiteCompleteness,shouldTryAnotherLayout,preferCompleteCandidate,preferNavigableCandidate} from './worldgen/site-completeness.ts';
import {repairDoorwayClutter} from './worldgen/doorway-clutter-repair.ts';
import {reconcileFurnishingFlow} from './worldgen/furnishing-flow-reconciliation.ts';
import {unreachablePartitionRooms} from './worldgen/site-physical-integrity.ts';
import {addAngledInteriorPartition} from './worldgen/angled-interior-partitions.ts';
import {selectChamferPrototype,chamferPlacementValid} from './worldgen/prototype-chamfer-room.ts';
import {propertyPlans,type PropertyPlanV1} from './worldgen/property-plan.ts';
import {addDetachedStructure,detachedStructuresReachable} from './worldgen/detached-structures.ts';
import {addConnectedAnnex} from './worldgen/connected-annexes.ts';
import {auditPropertyPopulation} from './worldgen/property-topology.ts';
import {attachEncounterPlan} from './worldgen/encounter-director.ts';
import {missionForSeed} from './breach-operations.ts';
import {chooseGenerationIncidentIntent} from './briefing/incident-intent.ts';
import {shouldSampleTopologyAlternative} from './worldgen/topology-diversity.ts';
import {preferTacticalLayoutCandidate} from './worldgen/tactical-layout-selection.ts';
import type {EncounterContext,EncounterPlan} from './worldgen/encounter-types.ts';
export type Room={id:string;zoneId?:string;unitId?:string;x:number;y:number;w:number;h:number;
  kind:'room'|'hall';tone:number;purpose?:string;
  /** Optional convex world-space floor boundary; rectangles remain default.
   * Reserved for authored geometry until all consumers pass AD7b gates. */
  polygon?:Pt[];
  /** AD8: secondary structure identity; absent on the primary building. */
  structureId?:string};
export type BuildingArchetype='house'|'townhouse'|'apartment'|'retail'|'office'|'garage'|'warehouse'|'restaurant'|'motel'|'utility'|'clinic';
export type ExteriorZone={id:string;kind:'yard'|'patio'|'driveway'|'service'|'garden'|'parking';x:number;y:number;w:number;h:number;
  /** Optional new-site vehicle row, serialized with the site. Older sites retain their original markings. */
  vehicleParking?:import('./worldgen/vehicle-parking-layout.ts').VehicleParkingLayout;};
export type WideOpening={id:string;a:Pt;b:Pt;kind:'arch'|'wide'|'serving'};
export type EnvironmentCondition='occupied'|'busy'|'neglected'|'vacant'|'renovation'|'disturbed';
export type WindowStyle='standard'|'tall'|'picture'|'bay'|'industrial'|
  'clerestory'|'awning'|'wire'|'storefront';
import type {WindowCovering} from './breach-window-coverings.ts';
export type WindowTreatment='none'|'open-curtains'|'bars'|'boarded';
export type WindowOpening={
 id:string;x:number;y:number;width:number;vertical:boolean;
 /** Decorative family, never a substitute for the physical pane or sill. */
 style?:WindowStyle;
 interior?:boolean;sillHeight?:number;headHeight?:number;
 treatment?:WindowTreatment;
 /** WC1 independent immutable covering; replace rather than mutate. */
 covering?:WindowCovering;
};
export type WorldBounds={minX:number;minY:number;maxX:number;maxY:number};
/** Legacy profile IDs are internal to old seeds/sites, not public map options. */
export type SiteScale=MapSize|LegacyMapSize;
export type Site={
  /** EIC: new generated hardware; absent retains archived electrical topology. */
  electricalLayout?:1;
  /** SD1 semantic and furnishing policy for newly generated sites only. */
  spatialDesign?:1;
  /** SD2 functional program policy, only for new sites. */
  functionalProgram?:1;
  /** SD3 transition policy. Old serialized sites remain authoritative. */
  architecturalTransitions?:1;
  /** SD4 human circulation generation policy. */
  circulationDesign?:1;
  /** SD5 household planning and furnishing. */
  residentialDesign?:1;
  /** SD6 public/commercial architectural policy. */
  publicDesign?:1;
  /** SD7 industrial and service architectural policy. */
  industrialDesign?:1;
  /** SD8 unified whole-zone furnishing policy. */
  wholeZoneFurnishing?:1;
  /** SD9 specialized installation authoring. */
  specializedInstallations?:1;
  /** Nonpersistent authored practice map; ordinary missions never set this. */
  training?:boolean;
  /** Distinguishes scored training from open-ended practice. */
  trainingTrial?:{id:import('./training/training-trials.ts').TrialId;version:1};
  /** Seed-derived population plan; site.enemies remains the compatibility view. */
  encounter?:EncounterPlan;
  /** Authored semantic programs bypass index-based purpose assignment. */
  programLocked?:boolean;
  identity?:import('./worldgen/building-identity.ts').BuildingIdentity;
  planFamily?:string;
  entrySide?:EntrySide;
  circulationStyle?:import('./worldgen/circulation-grammar.ts').CirculationStyle;
  scale?:SiteScale;
  /** Explicit playable world envelope; legacy maps default to 640 × 740. */
  bounds?:WorldBounds;
  seed:number;name:string;rooms:Room[];walls:Segment[];doors:Door[];
  /** Open hall-to-hall transitions need no obstructing door leaf. */
  openHallLinks?:number;
  archetype?:BuildingArchetype;
  windows?:WindowOpening[];
  enemyHeadings?:number[];
  scenarioStyle?:'routine'|'guarded'|'disrupted';
  condition?:EnvironmentCondition;
  /** Continuous appearance aging 0 (pristine) to 100 (decrepit); render-only. */
  conditionLevel?:number;
  dressing?:import('./worldgen/environment-dresser.ts').DecorativeDetail[];
  furnishingIssues?:{roomId:string;fixture:string;reason:string}[];
  wallDetails?:import('./worldgen/wall-dresser.ts').WallDetail[];
  openings?:WideOpening[];
  exteriorZones?:ExteriorZone[];
  /** EI large-site doorway grammar. Absent preserves historical layouts. */
  expandedDoorFamilies?:true;
  /** ST versioned public frontage; absent means historical street geometry. */
  streetInfrastructure?:import('./worldgen/street-infrastructure.ts').StreetInfrastructure;
  structures?:{id:string;kind:string;x:number;y:number;w:number;h:number}[];
  cover:Obstacle[];entrance:Pt;spawn:Pt[];enemies:Pt[];
  objective:Pt;extract:Pt;roomCount:number;
  units?:{id:string;kind:'motel'|'apartment';roomIds:string[]}[];
  layout:'office'|'workshop'|'corridor'|'courtyard';
};
export {seeded} from './worldgen/seeded-rng.ts';
/** Every live map now uses the building-specific architectural compiler,
 * regardless of scale. Older square-grid layouts are not in active rotation.
 */
export function generateSite(seed:number,scale:SiteScale='medium',
 onProgress?:(phase:'layout'|'furnishing'|'scoring',attempt:number)=>void,
 encounterContext:EncounterContext={},
 generationOptions:{archetype?:BuildingArchetype;vehiclePlacement?:boolean;streetInfrastructure?:boolean;expandedDoorFamilies?:boolean;
  /** Saved campaign plan. Absent preserves the original seed policy. */
  propertyPlanV1?:PropertyPlanV1;
  /** AD7: default bounded polygon cohort; false disables it explicitly. */
  chamferPilot?:boolean;
  /** Explicit AD8 pilot override; default is a bounded seed cohort. */
  detachedStructures?:boolean;
  /** Explicit connected property pilot override. */
  connectedAnnexes?:boolean;
  /** Disable new AD architectural grammars, not a frozen historical engine. */
  architecturalDiversity?:boolean;
  /** False retains the pre-SD1 generation and furnishing policy. */
  spatialDesign?:boolean;
  /** False retains the SD1-only functional policy. */
  functionalProgram?:boolean;
  /** False retains SD2 boundary and furnishing policy. */
  architecturalTransitions?:boolean;
  /** False retains SD3 circulation generation. */
  circulationDesign?:boolean;
  /** False retains SD4 residential policy. */
  residentialDesign?:boolean;
  /** False retains SD5 public-building policy. */
  publicDesign?:boolean;
  /** False retains SD6 industrial policy. */
  industrialDesign?:boolean;
  /** False retains SD7 furnishing. */
  wholeZoneFurnishing?:boolean;
  specializedInstallations?:boolean;electricalInfrastructure?:boolean}={}):Site{
 const kind=generationOptions.archetype??
   (['house','townhouse','apartment','retail','office',
  'garage','warehouse','restaurant','motel','utility','clinic'] as const)
  [(seed>>>0)%11];
 const campaignLarge=scale==='large'&&encounterContext.forceContext!==undefined;
 const architectureCohort=scale==='medium'||scale==='expanded'||campaignLarge;
 // Explicit opt-ins can try the fit on any current size; only automatic
 // sample frequency is size-dependent. Old geometry profiles stay exact.
 const explicitArchitecture=!legacyMapSize(scale) &&
  (generationOptions.connectedAnnexes===true||generationOptions.detachedStructures===true);
 const explicitChamfer=!legacyMapSize(scale)&&generationOptions.chamferPilot===true;
 const requestedPlan=generationOptions.propertyPlanV1;
 const plan=requestedPlan&&propertyPlans(kind).includes(requestedPlan)&&
  !(requestedPlan==='side-outbuilding'&&generationOptions.detachedStructures===false)&&
  !(requestedPlan==='angled-wing'&&generationOptions.chamferPilot===false)?requestedPlan:undefined;
 // Keep one semantic building identity and a reproducible sequence of
 // massing variants when a furniture arrangement blocks the critical route.
 const subtype=buildingIdentity(kind,seed,scale,0).subtype;
 // An optional intent stays fixed across all geometry retries.
 const mission=encounterContext.mission??missionForSeed(seed);
 const contextWithIntent:EncounterContext=encounterContext.enableIncidentIntent?
   {...encounterContext,incidentId:chooseGenerationIncidentIntent(
     seed,kind,mission,encounterContext.incidentId)??undefined}:
   {...encounterContext,incidentId:undefined};
 if(encounterContext.strictIncident&&
    contextWithIntent.incidentId!==encounterContext.incidentId)
  throw new Error('Dispatch incident incompatible with selected building');
 let failures:string[]=[];
 let best:Site|undefined;
 let bestGrade:ReturnType<typeof measureSiteCompleteness>|undefined;
 let firstSuccess=-1;
 let bestUsesNewGeometry=false;
 let firstLayoutSeed=seed;
 let fallbackForHardFlow=false;
 const sampleDiversity=shouldSampleTopologyAlternative(seed,scale);
 const spatialDesign=generationOptions.spatialDesign??(generationOptions.architecturalDiversity!==false);
 const functionalProgram=spatialDesign&&generationOptions.functionalProgram!==false;
 const architecturalTransitions=functionalProgram&&generationOptions.architecturalTransitions!==false;
 const circulationDesign=architecturalTransitions&&generationOptions.circulationDesign!==false;
 const residentialDesign=circulationDesign&&isResidential(kind)&&generationOptions.residentialDesign!==false;
 const publicDesign=circulationDesign&&isPublicArchitecture(kind)&&generationOptions.publicDesign!==false;
 const industrialDesign=circulationDesign&&isIndustrialArchitecture(kind)&&generationOptions.industrialDesign!==false;
 const wholeZoneFurnishing=(residentialDesign||publicDesign||industrialDesign)&&generationOptions.wholeZoneFurnishing!==false;
 const specializedInstallations=wholeZoneFurnishing&&generationOptions.specializedInstallations!==false;
 // Select the same canonical architecture and encounter as the existing
 // generator, then retrofit its finished frontage. Parking may not change
 // mission selection, room programs, enemy/civilian positions or retries.
 // ST is the normal new-site generation path. Explicit historical/no-vehicle
 // witnesses keep the old path unless streetInfrastructure is requested.
 const useStreet=generationOptions.streetInfrastructure??generationOptions.vehiclePlacement!==false;
 const prepared=new WeakMap<Site,Site>();
 const finish=(site:Site)=>prepared.get(site)??withSitePropIds(useStreet?
   attachStreetInfrastructure(site,generationOptions.vehiclePlacement!==false):generationOptions.vehiclePlacement!==false?attachPlannedVehicles(site):site);
 const finishElectrical=(site:Site)=>{const built=finish(site);return generationOptions.electricalInfrastructure===true?attachElectricalHardware(built):built;};
 for(let attempt=0;attempt<6;attempt++){
  // One optional alternate after the first navigable map; do not multiply
  // full scene generation on every mobile load.
  if(firstSuccess>=0&&attempt>firstSuccess+1&&
    !(fallbackForHardFlow&&attempt===firstSuccess+2&&(bestGrade?.hardMobilityIssues??0)>0))break;
  try{
   onProgress?.('layout',attempt);
   // Keep the usual alternate before spending one emergency comparison
   // on the established grammar at the first successful layout seed.
   const ordinaryFallback=fallbackForHardFlow&&attempt===firstSuccess+2;
   const allowDiversity=generationOptions.architecturalDiversity!==false&&!ordinaryFallback;
   const layoutSeed=ordinaryFallback?firstLayoutSeed:seed+attempt*9973;
   const propertyPlan=allowDiversity&&attempt<5?plan:undefined;
   const compiled=partitionMotelGuestUnits(
     compileArchitecturalSite(kind,layoutSeed,scale,subtype,
       mission,generationOptions.expandedDoorFamilies??scale==='large',allowDiversity,spatialDesign,functionalProgram,architecturalTransitions,circulationDesign,residentialDesign,publicDesign,industrialDesign,wholeZoneFurnishing,specializedInstallations,propertyPlan));
   const pilot=propertyPlan?propertyPlan==='angled-wing':
    allowDiversity&&(generationOptions.chamferPilot??((seed>>>0)%23===13))&&
     (architectureCohort||explicitChamfer)&&attempt<5;
   const chamfered=pilot?(selectChamferPrototype(compiled,seed+attempt*9973,propertyPlan==='angled-wing')??compiled):compiled;
   // Separate property grammar from polygon pilots and preserve a final
   // ordinary-layout retry. Keep the historical cohort off compact maps.
   const propertyCohort=!propertyPlan&&allowDiversity&&!pilot&&(architectureCohort||explicitArchitecture)&&attempt<5;
   const connected=propertyCohort&&(generationOptions.connectedAnnexes??
    (generationOptions.detachedStructures===undefined&&(seed>>>0)%19===12));
   const detached=propertyPlan==='side-outbuilding'||propertyCohort&&(generationOptions.detachedStructures??((seed>>>0)%19===11));
   const propertySeed=seed+attempt*9973;
   const geometry=(connected?addConnectedAnnex(chamfered,propertySeed):null)??
    (detached?addDetachedStructure(chamfered,propertySeed,propertyPlan==='side-outbuilding'&&(scale==='standard'||scale==='medium'||scale==='small')):null)??chamfered;
   if((propertyPlan==='angled-wing'&&!geometry.rooms.some(r=>r.polygon))||
      (propertyPlan==='side-outbuilding'&&!geometry.rooms.some(r=>r.structureId)))
    throw Error('Requested property feature did not fit');
   geometry.seed=seed;
   geometry.identity=buildingIdentity(kind,seed,scale,geometry.roomCount);
   onProgress?.('furnishing',attempt);
   // Unintentional loose furniture must not block the approach to a real
   // door. Keep this deterministic, conservative and pre-spawn: essential
   // fixtures are never deleted to manufacture a route.
   const furnished=applyArchetype(orientArchitecturalSite(geometry,seed),seed,false,campaignLarge);
   const tidied=repairDoorwayClutter(furnished).site;
   // Only new architectural cohorts receive the bounded corrective pass.
   const newGeometry=tidied.rooms.some(r=>r.polygon||r.structureId)||
     /circulation |compound alcove|staggered partitions|outer wing|historic (addition|conversion)/.test(tidied.planFamily??'');
   const accessible=newGeometry||circulationDesign?reconcileFurnishingFlow(tidied).site:tidied;
   // AD7a: use actual furnished geometry, never insert a wall through a
   // fixture or change the rectangular floor/roof disclosure contract.
   const partitioned=!propertyPlan&&allowDiversity&&architectureCohort&&(seed>>>0)%17===7?
     addAngledInteriorPartition(accessible,seed):accessible;
   // New independent partitions must preserve access to every room, not
   // merely the current objective. Reject before encounter placement.
   if(circulationDesign||allowDiversity&&partitioned.planFamily?.includes('staggered partitions')){
    const inaccessible=unreachablePartitionRooms(partitioned);
    if(inaccessible.length)throw Error('Physical room access failed: '+inaccessible.join(','));
   }
   const candidate=attachEncounterPlan(partitioned,contextWithIntent);
   if(geometry.rooms.some(r=>r.polygon)){
    if(!chamferPlacementValid(candidate))throw Error('AD7e polygon rejected out-of-footprint placement');
    const finished=finish(candidate);
    if(!chamferPlacementValid(finished))throw Error('AD7e final polygon geometry rejected');
    prepared.set(candidate,finished);
   }
   if(candidate.rooms.some(r=>r.structureId)){
    const finished=finish(candidate);
    if(!detachedStructuresReachable(finished))
      throw Error('AD8 detached structure has no reachable interior');
    const populationIssues=auditPropertyPopulation(finished);
    if(populationIssues.length)throw Error('AD8 property population: '+populationIssues[0]);
    prepared.set(candidate,finished);
   }
   onProgress?.('scoring',attempt);
   const grade=measureSiteCompleteness(candidate);
   if(functionalProgram){
    const issues=inspectSiteProgram(candidate);
    // Modest structural penalty; hard physical mobility remains authoritative.
    grade.score+=issues.reduce((n,i)=>n+(i.code==='missing-core'?3:i.code==='fragmented-role'?(i.role==='kitchen'?8:2):1),0);
   }
   if(circulationDesign){
    const topology=inspectCirculationTopology(walkingNetwork(candidate));
    const passages=inspectWalkingPassages(candidate,12);
    const blocked=passages.issues.filter(i=>i.kind==='blocked-flow'||i.kind==='blocked-approach'||i.kind==='pinched-threshold').length;
    grade.score+=topology.nonPrivateIslands.length*4+topology.privateThroughRooms.length*6+blocked*5;
   }
   const prioritizeFlow=functionalProgram||newGeometry||bestUsesNewGeometry;
   if(!bestGrade||(prioritizeFlow?preferNavigableCandidate(grade,bestGrade):preferCompleteCandidate(grade,bestGrade))||
     (sampleDiversity&&best&&grade.score===bestGrade.score&&
       (!prioritizeFlow||grade.hardMobilityIssues===bestGrade.hardMobilityIssues)&&
       preferTacticalLayoutCandidate(candidate,best,seed,mission))){
    best=candidate;bestGrade=grade;bestUsesNewGeometry=newGeometry;
   }
   if(firstSuccess<0){
    firstSuccess=attempt;
    firstLayoutSeed=layoutSeed;
    fallbackForHardFlow=(newGeometry||circulationDesign)&&(grade.hardMobilityIssues??0)>0;
    if(!sampleDiversity&&!shouldTryAnotherLayout(grade,scale)&&
      !((newGeometry||circulationDesign)&&(grade.hardMobilityIssues??0)>0))
      return finishElectrical(candidate);
   }
   // Only the first eligible complete site earns ONE extra comparison.
   // Once selected, never run an unbounded search for a desired shape.
   if(grade.score===0&&!sampleDiversity)return finishElectrical(candidate);
   if(sampleDiversity&&firstSuccess>=0&&attempt===firstSuccess+1&&
      !(fallbackForHardFlow&&(bestGrade?.hardMobilityIssues??0)>0))
     {if(!circulationDesign||!(bestGrade?.hardMobilityIssues??0))return finishElectrical(best!);break;}
  }catch(error){
   // Preserve useful failure evidence for offline diagnosis. Retry decisions
   // remain unchanged; do not silently hide why all variants failed.
   failures.push(error instanceof Error?error.message:String(error));
  }
 }
 if(best){
  const result=finishElectrical(best);
  // A complete room-access check alone cannot prove every usable doorway
  // remains clear. When modern candidates still have hard local failures,
  // compare one real previous-policy site rather than ship a regression.
  if(circulationDesign&&measureSiteCompleteness(result).hardMobilityIssues){
   try{
    const previous=generateSite(seed,scale,undefined,encounterContext,specializedInstallations?{...generationOptions,specializedInstallations:false}:wholeZoneFurnishing?{...generationOptions,wholeZoneFurnishing:false}:industrialDesign?{...generationOptions,industrialDesign:false}:publicDesign?{...generationOptions,publicDesign:false}:{...generationOptions,circulationDesign:false,residentialDesign:false,publicDesign:false});
    if((measureSiteCompleteness(previous).hardMobilityIssues??0)<(measureSiteCompleteness(result).hardMobilityIssues??0))return previous;
   }catch{/* retain the valid modern candidate if the previous policy cannot generate */}
  }
  return result;
 }
 if(specializedInstallations)return generateSite(seed,scale,undefined,encounterContext,{...generationOptions,specializedInstallations:false});
 if(wholeZoneFurnishing)return generateSite(seed,scale,undefined,encounterContext,{...generationOptions,wholeZoneFurnishing:false});
 if(industrialDesign)return generateSite(seed,scale,undefined,encounterContext,{...generationOptions,industrialDesign:false,wholeZoneFurnishing:false});
 if(publicDesign){
  // No modern candidate passed physical access. Keep the exact prior
  // policy available; the SD6 corpus counts these explicitly as fallbacks.
  return generateSite(seed,scale,undefined,encounterContext,{...generationOptions,publicDesign:false});
 }
 throw new Error('Cannot generate connected '+kind+' site for seed '+seed+
  (failures.length?' (last: '+failures.at(-1)+')':''));
}
