/** Integrated seed audit for procedural encounters. No renderer required.
 * Runs in deterministic world space; a CLI can exercise thousands of maps
 * without incurring browser startup on every CI run. */
import {withTemporarySiteGeometry,passable,route,type Pt} from './breach-core.ts';
import {generateSite,type SiteScale,type Site} from './breach-site.ts';
import {ordinaryDoorOpeningWidth} from './breach-door-proportions.ts';
import {assessArchitecture} from './worldgen/architecture-quality.ts';
import {auditRoomRelationships,type SpatialRelationshipDiagnostic} from './worldgen/room-relationships.ts';
import {describeBoundaries,type ArchitecturalBoundary} from './worldgen/architectural-boundaries.ts';
import {inspectCounterInterfaces,type CounterInterface} from './worldgen/service-counter-boundaries.ts';
import {inspectSiteProgram,type ProgramIssue} from './worldgen/functional-program.ts';
import {describeSpatialDesign,type SpatialDesign} from './worldgen/spatial-design.ts';
import {missingPhysicalWorkflowLinks,type MissingWorkflowLink} from './worldgen/workflow-door-audit.ts';
import {assessRoomContracts,type RoomContractResult} from './worldgen/room-contracts.ts';
import {assessUnitContracts,type UnitContractResult} from './worldgen/unit-contracts.ts';
import {auditFixtureService,type ServiceIssue} from './worldgen/fixture-service-clearance.ts';
import {inspectOperationalRoutes,straightWorkApproach,type OperationalRouteIssue} from './worldgen/operational-route-audit.ts';
import {measureSiteCompleteness,type CompletenessScore} from './worldgen/site-completeness.ts';
import {assessSpaceQuality,type SpaceQuality} from './worldgen/space-quality.ts';
import {auditTacticalMobility,type MobilityAudit} from './worldgen/tactical-mobility-audit.ts';
import {assessAccessibilityClearance,type AccessibilityQuality} from './worldgen/accessibility-clearance.ts';
import {inspectSpecializedInstallations} from './worldgen/specialized-installations.ts';
import {wholeZonePlan,inspectWholeZoneFurnishing} from './worldgen/whole-zone-furnishing.ts';
import {inspectIndustrialArchitecture} from './worldgen/industrial-architecture-audit.ts';
import {inspectPublicArchitecture} from './worldgen/public-architecture-audit.ts';
import {inspectResidential} from './worldgen/residential-audit.ts';
import {inspectScopedJourneys,type ScopedJourneyAudit} from './worldgen/scoped-human-journeys.ts';
import {walkingNetwork,type WalkingNetwork} from './worldgen/circulation-network.ts';
import {inspectCirculationTopology,inspectWalkingPassages,type CirculationTopology} from './worldgen/circulation-quality.ts';
import {inspectHumanJourneys,type JourneyAudit} from './worldgen/human-journeys.ts';
import {measureRouteFriction,type RouteFriction} from './worldgen/route-friction.ts';
import {auditEncounter,type EncounterSpatialAudit} from './worldgen/encounter-diagnostics.ts';
import {hostileMinimumForContract} from './worldgen/encounter-population-contract.ts';
import {verifiedDeploymentChoices,type DeploymentChoice} from './breach-deployment.ts';
import {auditTacticalOpportunities,type TacticalOpportunityAudit}
  from './worldgen/tactical-opportunity-audit.ts';
import {assessRoomSightlines,type RoomSightlineQuality} from './worldgen/room-sightline-audit.ts';
import {assessRoomBallisticCover,type RoomBallisticQuality} from './worldgen/room-cover-audit.ts';
import {scoreCompositeQuality,type CompositeQuality} from './worldgen/composite-quality.ts';
const dist=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
export type SiteAudit={seed:number;archetype:string;layout:string;
  planFamily?:string;entrySide?:string;
  rooms:number;doors:number;enemies:number;windows:number;
  archOpenings:number;exteriorZones:number;dressing:number;
  condition:string;typedProps:number;functionalRooms:number;
  roomFill:{id:string;role:string;fixtures:number;areaM2:number}[];emptyRooms:string[];
  roomContracts:RoomContractResult[];incompleteZones:string[];
  functionalProgramIssues?:ProgramIssue[];
  architecturalBoundaries?:ArchitecturalBoundary[];counterInterfaces?:CounterInterface[];
  spatialDesign?:SpatialDesign;legacyIncompleteZones?:string[];legacyMissingWorkflowLinks?:MissingWorkflowLink[];
  furnishingIssues:{roomId:string;fixture:string;reason:string}[];
  undesirableDoorways:SpatialRelationshipDiagnostic[];
  missingWorkflowLinks:MissingWorkflowLink[];
  unitContracts:UnitContractResult[];serviceIssues:ServiceIssue[];
  operationalRouteIssues:OperationalRouteIssue[];
  designQuality:CompletenessScore;spaceQuality:SpaceQuality;
  mobilityQuality:MobilityAudit;
  accessibilityQuality:AccessibilityQuality;humanJourneys:JourneyAudit;
  residentialQuality?:ReturnType<typeof inspectResidential>;
  publicQuality?:ReturnType<typeof inspectPublicArchitecture>;
  industrialQuality?:ReturnType<typeof inspectIndustrialArchitecture>;
  wholeZoneQuality?:ReturnType<typeof inspectWholeZoneFurnishing>;
  installationQuality?:ReturnType<typeof inspectSpecializedInstallations>;
  scopedJourneys?:ScopedJourneyAudit;walkingNetwork?:WalkingNetwork;circulationTopology?:CirculationTopology;
  walkingPassages?:ReturnType<typeof inspectWalkingPassages>;
  routeFriction:RouteFriction;encounterAudit:EncounterSpatialAudit;
  tacticalOpportunities:TacticalOpportunityAudit;
  sightlineQuality:RoomSightlineQuality[];
  ballisticQuality:RoomBallisticQuality[];errors:string[];
  compositeQuality:CompositeQuality};
export function auditGeneratedSite(seed:number,scale:SiteScale='standard'):SiteAudit{
  return auditSite(generateSite(seed,scale));
}
/** Audit an already-generated site without constructing the entire map twice. */
export function auditSite(site:Site):SiteAudit{
 return withTemporarySiteGeometry(site,()=>{
  const seed=site.seed;
  const errors:string[]=[];
  const operationalRouteIssues:OperationalRouteIssue[]=[];
  let humanJourneys:JourneyAudit={checkedLegs:0,issues:[],inspected:[]};
  let verifiedEntries:DeploymentChoice[]=[];
  let routeFriction:RouteFriction=measureRouteFriction(site.spawn[0]??{x:0,y:0},
    site.objective,[],()=>false);
  {
    if(site.spawn.length!==4)errors.push('expected four operator spawns');
    const minHostiles=site.encounter?hostileMinimumForContract({
      mission:site.encounter.mission,premise:site.encounter.premise,
      risk:site.encounter.risk,careerBand:site.encounter.careerBand,pressure:site.encounter.pressure
    }):2;
    if(site.enemies.length<minHostiles)errors.push('insufficient enemies');
    if(site.rooms.length<3)errors.push('site has too few rooms');
    for(const [label,p] of [
      ...site.spawn.map((p,i)=>['operator '+i,p] as const),
      ...site.enemies.map((p,i)=>['enemy '+i,p] as const),
      ['objective',site.objective] as const,
      ['extraction',site.extract] as const]){
      if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||
        !passable(p))errors.push(label+' is invalid');
    }
    const from=site.spawn[0];
    if(from)verifiedEntries=verifiedDeploymentChoices(site);
    let objectivePath:Pt[]=[];
    for(const [label,p] of [
      ['objective',site.objective] as const,
      ...site.enemies.map((p,i)=>['enemy '+i,p] as const)]){
      if(passable(p)){
        const path=route(from,p);
        if(label==='objective')objectivePath=path;
        if(!path.length)errors.push(label+' unreachable');
      }
    }
    routeFriction=measureRouteFriction(from,site.objective,objectivePath,
      p=>passable(p,13));
    // The existing mission A* is authoritative for reachability. Workstation
    // warnings are diagnostics, never a reason to discard a playable map.
    if(site.spawn.length)operationalRouteIssues.push(...inspectOperationalRoutes(
      site,p=>passable(p)&&(straightWorkApproach(site.spawn[0],p,passable)||
       route(site.spawn[0],p).length>0)));
    // A handful of physical customer/staff journeys, never a whole-building
    // per-object path flood. Straight paths use the same standing predicate.
    if(site.spawn.length)humanJourneys=inspectHumanJourneys(site,passable,
      (a,b)=>straightWorkApproach(a,b,passable)||route(a,b).length>0,4);
    const ids=new Set<string>();
    for(const door of site.doors){
      if(ids.has(door.id))errors.push('duplicate door '+door.id);
      ids.add(door.id);
      const width=dist(door.a,door.b);
      if(door.kind==='shutter'?
         width<80||width>114:
         Math.abs(width-(door.pairedWith?48:ordinaryDoorOpeningWidth(door.id)))>1e-5)
        errors.push('door width '+door.id);
    }
    for(const w of site.windows??[]){
      const expected=w.sillHeight===0?'glass-barrier':'window-sill';
      const sill=site.cover.find(c=>c.fixture===expected&&
        dist({x:c.x,y:c.y},{x:w.x,y:w.y})<1);
      if(!sill)errors.push('window lacks '+expected+' '+w.id);
    }
    if(site.archetype===undefined)errors.push('archetype not assigned');
    errors.push(...assessArchitecture(site).errors);
    if(site.rooms.some(r=>!r.purpose))errors.push('untyped room');
    const roomIds=new Set<string>();
    for(const room of site.rooms){
      if(roomIds.has(room.id))errors.push('duplicate room '+room.id);
      roomIds.add(room.id);
      if(!Number.isFinite(room.x)||!Number.isFinite(room.y)||
         !Number.isFinite(room.w)||!Number.isFinite(room.h)||
         room.w<=0||room.h<=0)errors.push('invalid room '+room.id);
    }
    for(const opening of site.openings??[]){
      if(!Number.isFinite(dist(opening.a,opening.b))||
        dist(opening.a,opening.b)<=48)errors.push('invalid open passage '+opening.id);
    }
    for(const detail of site.dressing??[]){
      if(!roomIds.has(detail.roomId))errors.push('orphan detail '+detail.id);
      if(!Number.isFinite(detail.x)||!Number.isFinite(detail.y)||
        !Number.isFinite(detail.elevation))errors.push('invalid detail '+detail.id);
    }
    if(site.enemyHeadings && (site.enemyHeadings.length!==site.enemies.length||
      site.enemyHeadings.some(h=>!Number.isFinite(h))))
      errors.push('invalid enemy orientations');
  }
  const roomFill=site.rooms.filter(r=>r.kind==='room').map(room=>({
    id:room.id,role:room.purpose??'untyped',
    areaM2:Math.round(room.w*room.h/400*10)/10,
    fixtures:site.cover.filter(o=>o.fixture&&o.fixture!=='window-sill'&&o.fixture!=='glass-barrier'&&o.fixture!=='glass-barrier'&&
      o.x>room.x&&o.x<room.x+room.w&&o.y>room.y&&o.y<room.y+room.h).length
  }));
  const roomContracts=assessRoomContracts(site);
  const base={seed,archetype:site.archetype??'untyped',
    layout:site.layout,planFamily:site.planFamily,entrySide:site.entrySide,
    rooms:site.rooms.length,
    doors:site.doors.length,enemies:site.enemies.length,
    windows:site.windows?.length??0,
    archOpenings:site.openings?.length??0,
    exteriorZones:site.exteriorZones?.length??0,
    dressing:site.dressing?.length??0,
    condition:site.condition??'unknown',
    typedProps:site.cover.filter(c=>!!c.fixture).length,
    functionalRooms:roomFill.length,roomFill,
    emptyRooms:roomFill.filter(r=>r.fixtures===0).map(r=>r.id),
    roomContracts,incompleteZones:roomContracts.filter(r=>!r.complete).map(r=>r.zoneId),
    ...(site.functionalProgram===1?{functionalProgramIssues:inspectSiteProgram(site)}:{}),
    ...(site.architecturalTransitions===1?{architecturalBoundaries:describeBoundaries(site),counterInterfaces:inspectCounterInterfaces(site)}:{}),
    ...(site.spatialDesign===1?{spatialDesign:describeSpatialDesign(site),
      legacyIncompleteZones:assessRoomContracts({...site,spatialDesign:undefined}).filter(r=>!r.complete).map(r=>r.zoneId),
      legacyMissingWorkflowLinks:missingPhysicalWorkflowLinks({...site,spatialDesign:undefined})}:{}),
    furnishingIssues:site.furnishingIssues??[],
    undesirableDoorways:auditRoomRelationships(site),
    missingWorkflowLinks:missingPhysicalWorkflowLinks(site),
    unitContracts:assessUnitContracts(site),
    serviceIssues:auditFixtureService(site),operationalRouteIssues,
    designQuality:measureSiteCompleteness(site),
    spaceQuality:assessSpaceQuality(site),
    mobilityQuality:auditTacticalMobility(site),
    accessibilityQuality:assessAccessibilityClearance(site),humanJourneys,
    ...(site.residentialDesign===1?{residentialQuality:inspectResidential(site)}:{}),
    ...(site.publicDesign===1?{publicQuality:inspectPublicArchitecture(site)}:{}),
    ...(site.industrialDesign===1?{industrialQuality:inspectIndustrialArchitecture(site)}:{}),
    ...(site.wholeZoneFurnishing===1?{wholeZoneQuality:inspectWholeZoneFurnishing(site)}:{}),
    ...(site.specializedInstallations===1?{installationQuality:inspectSpecializedInstallations(site,wholeZonePlan(site))}:{}),
    ...(site.circulationDesign===1?{scopedJourneys:inspectScopedJourneys(site,passable,(a,b)=>straightWorkApproach(a,b,passable)?[b]:route(a,b)),
      walkingNetwork:walkingNetwork(site),circulationTopology:inspectCirculationTopology(walkingNetwork(site)),walkingPassages:inspectWalkingPassages(site)}:{}),
    routeFriction,encounterAudit:auditEncounter(site),
    tacticalOpportunities:auditTacticalOpportunities(site,verifiedEntries),
    sightlineQuality:site.rooms.filter(r=>r.kind==='room').map(r=>assessRoomSightlines(site,r)),
    ballisticQuality:site.rooms.filter(r=>r.kind==='room').map(r=>assessRoomBallisticCover(site,r)),errors};
  return {...base,compositeQuality:scoreCompositeQuality(base)};
 });
}
