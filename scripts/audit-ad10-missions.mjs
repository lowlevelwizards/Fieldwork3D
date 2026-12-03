/** AD10c offline mission compatibility corpus. Real generation, real
 * session assembly and runtime route predicates; no combat simulation or
 * fabricated actor placements. Preserve all failures as diagnostic rows. */
import {writeFileSync} from 'node:fs';
import {generateSite} from '../src/breach-site.ts';
import {newSession,enemies} from '../src/breach-game.ts';
import {auditMissionScenario,captureTargetIndex} from '../src/breach-mission-semantics.ts';
import {auditSitePhysicalIntegrity} from '../src/worldgen/site-physical-integrity.ts';
import {auditPropertyPopulation,describeProperty} from '../src/worldgen/property-topology.ts';
import {roomContainsPoint} from '../src/worldgen/room-footprint.ts';
import {withTemporarySiteGeometry,activateSite,passable,route} from '../src/breach-core.ts';
import {ARCHITECTURAL_FAMILIES} from '../src/worldgen/architectural-program.ts';
import {OPERATION_KINDS} from '../src/breach-operations.ts';
const [mode='default',dest]=process.argv.slice(2);
if(!['default','properties'].includes(mode))throw Error('unknown mode');
const cases=mode==='default'?ARCHITECTURAL_FAMILIES.flatMap((archetype,i)=>
 OPERATION_KINDS.flatMap((mission,j)=>['small','medium'].map(scale=>({
  archetype,mission,scale,seed:i*7+j*13+6,property:'default'})))):
 ['house','office','warehouse'].flatMap(archetype=>OPERATION_KINDS.flatMap(mission=>
 ['detached','connected'].map(property=>({archetype,mission,scale:'medium',
 seed:property==='connected'?12:11,property}))));
const rows=[];
const equal=(a,b)=>!!a&&!!b&&Math.hypot(a.x-b.x,a.y-b.y)<.001;
for(const c of cases){
 const issues=[],warnings=[];let family=null,actualProperty='ordinary',hostiles=0,civilians=0,checkedRooms=0;
 const issue=(code,subject,detail)=>issues.push({code,subject,detail});
 try{
  const opts={archetype:c.archetype,...(c.property==='default'?{}:{
   detachedStructures:c.property==='detached',connectedAnnexes:c.property==='connected'})};
  const site=generateSite(c.seed,c.scale,undefined,{mission:c.mission,premise:'routine',
   civilianPolicy:'on'},opts);
  family=site.planFamily;const p=describeProperty(site);
  actualProperty=p.structures.length===1?'ordinary':p.connected?'connected':'detached';
  if(!site.encounter)issue('missing-encounter','site','no generated encounter');
  for(const x of auditMissionScenario(site,{mission:c.mission}))
   (x.severity==='error'?issues:warnings).push({code:x.code,subject:x.subject,detail:x.message});
  const physical=auditSitePhysicalIntegrity(site);checkedRooms=physical.checkedRooms;
  for(const x of physical.blocking)issue(x.code,x.entity,x.detail);
  for(const x of physical.warnings)warnings.push({code:x.code,subject:x.entity,detail:x.detail});
  for(const x of auditPropertyPopulation(site))issue('property-population','site',x);
  const s=newSession(0,c.seed,'floor-plan',c.scale,c.mission,structuredClone(site),{enableCivilians:true});
  const alive=enemies(s);hostiles=alive.length;civilians=s.civilians.length;
  if(s.missionType!==c.mission)issue('session-mission','session','wrong mission');
  if(hostiles!==site.encounter?.actors.length)issue('session-population','hostiles','spawn count mismatch');
  for(const [i,a] of (site.encounter?.actors??[]).entries()){
   if(!equal(a.position,alive[i]?.p))issue('session-position',a.id,'instantiated hostile position mismatch');
  }
  if(c.mission==='capture'){
   const ix=captureTargetIndex(site,c.mission,alive.length);
   if(ix<0||s.captureTarget!==alive[ix]?.id||!equal(s.scenario.objective,alive[ix]?.p))
    issue('capture-binding','session','capture target does not match authored actor');
  }
  const rescue=s.civilians.filter(x=>x.rescueTarget);
  if(c.mission==='rescue'&&(rescue.length!==1||!s.rescue||!equal(rescue[0]?.p,s.rescue?.p)))
   issue('rescue-binding','session','expected one physically instantiated rescue target');
  if(c.mission!=='rescue'&&rescue.length)issue('orphan-rescue','session','non-rescue target');
  withTemporarySiteGeometry(site,()=>{
   const origin=site.spawn[0];
   const reachable=q=>q&&passable(q)&&(equal(origin,q)||route(origin,q).length>0);
   for(const [name,q] of [['session-objective',s.scenario.objective],['session-extract',s.scenario.extract]]){
    if(!reachable(q))issue('session-unreachable',name,'runtime objective or extraction lacks route');
   }
   for(const a of s.civilians){
    if(!reachable(a.p))issue('civilian-unreachable',a.id,'runtime neutral lacks route');
    if(!site.rooms.some(r=>r.kind==='room'&&roomContainsPoint(r,a.p)))
     issue('civilian-outside-room',a.id,'runtime neutral outside interior footprint');
    if(a.rescueTarget&&(!passable(s.scenario.extract)||!route(a.p,s.scenario.extract).length))
     issue('rescue-extraction-route',a.id,'no route from target to extraction');
   }
  });
 }catch(error){issue('exception','site',String(error));}
 finally{activateSite(null);}
 rows.push({...c,family,actualProperty,hostiles,civilians,checkedRooms,issues,warnings});
}
const invalid=rows.filter(r=>r.issues.length);
const summary={mode,expected:cases.length,completed:rows.length,invalid:invalid.length,
 missionCounts:Object.fromEntries(OPERATION_KINDS.map(m=>[m,rows.filter(r=>r.mission===m).length])),
 propertyCounts:Object.fromEntries(['ordinary','detached','connected'].map(p=>[p,rows.filter(r=>r.actualProperty===p).length])),
 totalWarnings:rows.reduce((n,r)=>n+r.warnings.length,0)};
if(dest)writeFileSync(dest,JSON.stringify({summary,rows},null,2)+'\n');
console.log('AD10c mission compatibility',JSON.stringify(summary));
for(const r of invalid)console.error('AD10c failure',JSON.stringify({...r,warnings:undefined}));
if(invalid.length||rows.length!==cases.length||
 (mode==='properties'&&(!summary.propertyCounts.detached||!summary.propertyCounts.connected)))process.exitCode=1;
