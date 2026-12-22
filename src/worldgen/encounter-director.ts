/** Scenario director: context determines population, functional anchors establish
 * a believable grouping, and the physical solver commits safe spawn points. */
import type {Site} from '../breach-site.ts';
import {chooseLatePhase} from './encounter-late-phase.ts';
import {chooseRescuePersona,chooseCapturePersona} from './encounter-objective-character.ts';
import {missionForSeed} from '../breach-operations.ts';
import {resolveGenerationIncidentIntent} from '../briefing/incident-intent.ts';
import type {EncounterContext,EncounterPlan,EncounterPremise,EncounterActorSpec} from './encounter-types.ts';
import {chooseEncounterPremise} from './encounter-premises.ts';
import {chooseEncounterProfile} from './encounter-profiles.ts';
import {chooseHostileBudget} from './encounter-population.ts';
import {planCivilians,civilianBudget,type CivilianPlacementDiagnostics} from './encounter-civilians.ts';
import {hostileMinimumForContract} from './encounter-population-contract.ts';
import {attachGroupProfiles} from './encounter-group-identity.ts';
import {composeEncounterGroups} from './encounter-groups.ts';
import {placeEncounterActors} from './encounter-placement.ts';
import {assignEncounterActivities,varyQuietActivities} from './encounter-activities.ts';
import {assignEncounterRoutines} from './encounter-routines.ts';
import {applyIncidentActorDoctrine} from './encounter-incident-doctrine.ts';
import {assignEncounterRoles,assignObjectiveSecurity}
 from './encounter-roles.ts';
import {assignExteriorOccupants} from './encounter-exteriors.ts';
import {stabilizeEncounterReachability} from './encounter-reachability.ts';
export function attachEncounterPlan(site:Site,context:EncounterContext={}):Site{
 if(site.training)return site;
 const seed=context.seed??site.seed;
 // Default Quick Play and Map Lab use the same seed-selected mission as
 // newSession; explicit Campaign contracts still override that mission.
 const mission=context.mission??missionForSeed(site.seed);
 const resolved={...context,mission};
 const premise:EncounterPremise=chooseEncounterPremise(site,resolved);
 const incidentIntentId=context.enableIncidentIntent?
   resolveGenerationIncidentIntent(seed,site.archetype??'house',mission,
     premise,context.incidentId):null;
 if(context.strictIncident&&incidentIntentId!==context.incidentId)
  throw new Error('Dispatch incident incompatible with resolved encounter');
 const profile=chooseEncounterProfile(premise,seed,mission,
   incidentIntentId??undefined,resolved.pressure?.version===2?(resolved.pressure.unresolved?'heightened':undefined):resolved.campaignPressure);
 const target=chooseHostileBudget(site,resolved,premise);
 const anchors=site.enemies;
 // All anchors were checked by the architectural circulation audit.
 // Repeated provisional positions are expanded around them by the solver.
 const provisional:EncounterActorSpec[]=Array.from({length:target},(_,i)=>({
  id:'hostile-'+i,groupId:'hostile-'+i,role:'sentry',
  activity:'watching',readiness:'attentive',
  position:{...anchors[i%anchors.length]},
  heading:site.enemyHeadings?.[i%anchors.length]??0,
  weaponProfile:'ordinary'
 }));
 const composition=composeEncounterGroups(site,provisional,premise,seed);
 const placement=placeEncounterActors(site,composition.actors,composition.groups,
   seed,profile,mission,context.operationsPacing!==undefined);
 const spatial=stabilizeEncounterReachability(site,
   assignExteriorOccupants(site,assignEncounterRoles(site,
     placement.actors,placement.groups,premise,mission,seed,false),premise,seed,!!context.pressure));
 // Unsafe spawn fallback is worse than rejecting a seed. The outer
 // architectural generator can retry a different layout if necessary.
 if(spatial.actors.length<hostileMinimumForContract({
    mission,premise,risk:context.risk??1,careerBand:context.careerBand,pressure:context.pressure
   })||
   (mission==='capture'&&!spatial.actors.some(a=>a.role==='target')))
  throw new Error('no safe, mission-complete encounter population');
 const ambientPersonality=context.livingNpc===true&&(context.ambientPersonality===1||!!context.oppositionScope&&context.forceContext==='military'&&!!context.operationsOpposition);
 const initialActivities=assignEncounterActivities(site,
   assignObjectiveSecurity(site,spatial.actors,mission),premise,seed);
 const routineActors=assignEncounterRoutines(site,
   applyIncidentActorDoctrine(site,initialActivities,mission,incidentIntentId),seed,
   {ambientVariety:context.careerBand!==undefined||context.livingNpc===true,livingNpc:context.livingNpc===true});
 const ambientActors=ambientPersonality?varyQuietActivities(routineActors,seed):routineActors;
 const actors=context.careerBand===0&&!context.pressure?ambientActors.map(a=>({...a,weaponProfile:'ordinary' as const})):ambientActors;
 // Neutral placement is separate from armed encounter groups and never
 // increases the hostileBudget or creates a red actor.
 const neutralBudget=civilianBudget(site,seed,premise,mission,
   context.civilianPolicy,context.careerBand,context.pressure);
 const civilianPlacement: CivilianPlacementDiagnostics={
   desired:0,placed:0,roomsTried:0,capacityRejected:0,
   invalidCandidates:0,routeAttempts:0,routeRejected:0,routeLimit:0};
 const neutrals=planCivilians(site,actors,seed,premise,mission,
   context.civilianPolicy??'scenario',civilianPlacement,context.careerBand,context.pressure);
 const rooms=site.rooms.filter(r=>r.kind==='room');
 const occupiedZones=new Set(actors.map(a=>a.zoneId).filter(Boolean)).size;
 const zones=new Set(rooms.map(r=>r.zoneId??r.id));
 const latePhase=chooseLatePhase(seed,context.latePhaseVariety===1,context.operationsPacing==='opening'||context.careerBand===0);
 const rescuePersona=chooseRescuePersona(seed,mission,context);
 const capturePersona=chooseCapturePersona(seed,mission,context);
 const plan:EncounterPlan={
  version:1,seed,building:site.archetype??'house',
  scale:site.scale??'standard',premise,profile,mission,
  incidentIntentId:incidentIntentId??undefined,
  risk:context.risk??1,
  ...(latePhase?{latePhase}:{}),
  ...(rescuePersona?{rescuePersona}:{}),
  ...(capturePersona?{capturePersona}:{}),
  ...(context.livingNpc===true?{livingNpc:true as const}:{}),
  ...(ambientPersonality?{ambientPersonality:1 as const}:{}),
  ...(context.forceContext==='military'&&(context.operationsOpposition==='western'||context.operationsOpposition==='eastern')?{operationsOpposition:context.operationsOpposition}:{}),
  ...(context.careerBand!==undefined?{careerBand:context.careerBand}:{}),
  ...(context.pressure?{pressure:context.pressure}:{}),
  expectedOccupancy:site.identity?.capacity??actors.length,hostileBudget:target,
  groups:attachGroupProfiles(placement.groups.map(g=>({...g,
    members:g.members.filter(id=>actors.some(a=>a.id===id))}))
    .filter(g=>g.members.length>0),actors,premise,seed,resolved,incidentIntentId),actors,neutrals,
  diagnostics:{targetHostiles:target,placedHostiles:actors.length,
   rejected:placement.rejected,fallbacks:placement.fallbacks+spatial.rehomed,
   occupiedZones,emptyZones:Math.max(0,zones.size-occupiedZones),
   notes:['encounter profile: '+profile,
     'civilian population: requested '+neutralBudget+', placed '+neutrals.length,
     ...(neutralBudget>neutrals.length?[
       'civilian placement shortfall: '+(neutralBudget-neutrals.length)+
       ' | rooms tried '+civilianPlacement.roomsTried+
       ' | at capacity '+civilianPlacement.capacityRejected+
       ' | invalid floor '+civilianPlacement.invalidCandidates+
       ' | routes '+civilianPlacement.routeAttempts+
       ' | unreachable '+civilianPlacement.routeRejected,
       ...(neutrals.length===0?[
         'no civilian placement met physical clearance and route constraints']:[])
      ]:[]),
     ...(actors.length<target?['physical capacity reduced hostile count']:[]),
     ...(spatial.rehomed?['repositioned unreachable hostile positions']:[])]}
 };
 return {...site,enemies:actors.map(a=>({...a.position})),
  enemyHeadings:actors.map(a=>a.heading),encounter:plan};
}
