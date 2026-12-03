/** AD10b paired diversity matrix. Same seed, archetype, scale and engine;
 * architecture-only control is NOT an old production engine. Compiled and
 * accepted maps are measured independently. No label-only diversity credit.
 * Usage: node --experimental-strip-types scripts/audit-ad10-diversity.mjs 20 medium generated output.json
 */
import {writeFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {ARCHITECTURAL_FAMILIES} from '../src/worldgen/architectural-program.ts';
import {compileArchitecturalSite} from '../src/worldgen/architectural-compiler.ts';
import {generateSite} from '../src/breach-site.ts';
import {describeRoomGeometry} from '../src/worldgen/geometry-diversity.ts';
import {describeProperty} from '../src/worldgen/property-topology.ts';
import {describeSiteTopology} from '../src/worldgen/topology-diversity.ts';
import {roomContainsPoint} from '../src/worldgen/room-footprint.ts';
import {assessRoomContracts} from '../src/worldgen/room-contracts.ts';
import {auditTacticalMobility} from '../src/worldgen/tactical-mobility-audit.ts';
const [sampleArg='20',scaleArg='medium',mode='generated',dest]=process.argv.slice(2);
const n=Number(sampleArg),supported=['small','standard','medium','expanded','large'];
if(!Number.isInteger(n)||n<1||n>100)throw Error('samples must be 1–100');
if(!supported.includes(scaleArg)&&scaleArg!=='all')throw Error('invalid scale');
if(!['compiled','generated'].includes(mode))throw Error('invalid mode');
const scales=scaleArg==='all'?supported:[scaleArg],rows=[],failures=[];
const round=x=>Math.round(x*100)/100;
const median=a=>{const sorted=[...a].sort((x,y)=>x-y);return sorted.length?round(sorted[Math.floor(sorted.length/2)]):null;};
function profile(site,elapsed,attempts){
 const g=describeRoomGeometry(site.rooms),p=describeProperty(site),t=describeSiteTopology(site);
 const fixtures=site.rooms.map(r=>[(r.purpose??'unknown'),site.cover.filter(o=>o.fixture&&roomContainsPoint(r,o)).map(o=>o.fixture).sort().join(',')].join(':')).sort().join('|');
 const contracts=mode==='generated'?assessRoomContracts(site):[];
 const mobility=mode==='generated'?auditTacticalMobility(site):null;
 return {family:site.planFamily??site.layout,footprint:g.footprint.shape,footprintAspect:g.footprint.signature,
  roomMix:g.roomSignature,actualFloorArea:g.actualFloorArea,irregularRooms:g.irregularRooms,
  courtyards:g.footprint.courtyards,polygonRooms:g.polygonRooms,diagonalEdges:g.diagonalEdges,
  structures:p.structures.length,links:p.links.length,sharedYards:p.sharedYards,
  annexOccupied:p.structures.some(s=>s.id!=='PRIMARY'&&s.occupants>0),
  // Portal graph summary is deliberately coarse and excludes family labels;
  // unrepresented open seams are not counted as doors.
  portalProfile:[t.roomCount,t.connections,t.branchRooms,t.deadEnds,t.circulationCycles,t.hallwayShare].join(':'),
  fixtures:mode==='generated'?fixtures:null,missingEssentials:mode==='generated'?contracts.reduce((a,c)=>a+c.missing.length,0):null,
  blockedRoutes:mobility?mobility.blockedApproaches+mobility.blockedFlow:null,
  generationMs:round(elapsed),attempts:mode==='generated'?attempts:null};
}
for(const scale of scales)for(const archetype of ARCHITECTURAL_FAMILIES)for(let seed=0;seed<n;seed++){
 const pair={scale,archetype,seed};
 for(const [label,enabled] of [['control',false],['diverse',true]]){
  try{
   let attempts=0;
   const start=performance.now();
   const site=mode==='compiled'?compileArchitecturalSite(archetype,seed,scale,'',undefined,scale==='large',enabled):
    generateSite(seed,scale,phase=>{if(phase==='layout')attempts++;},{},{archetype,architecturalDiversity:enabled});
   pair[label]=profile(site,performance.now()-start,attempts);
  }catch(error){failures.push({scale,archetype,seed,label,error:String(error)});}
 }
 rows.push(pair);
}
function summarize(profiles){
 const counts=new Map();
 for(const p of profiles)counts.set(p.footprint,(counts.get(p.footprint)??0)+1);
 const total=profiles.length,distinct=key=>new Set(profiles.map(p=>p[key])).size;
 return {count:total,footprints:distinct('footprint'),footprintAspects:distinct('footprintAspect'),
  roomMixes:distinct('roomMix'),portalProfiles:distinct('portalProfile'),
  dominantFootprintPct:total?round(100*Math.max(...counts.values())/total):null,
  irregularRooms:profiles.reduce((a,p)=>a+p.irregularRooms,0),courtyardSites:profiles.filter(p=>p.courtyards>0).length,
  secondaryProperties:profiles.filter(p=>p.structures>1).length,connectedProperties:profiles.filter(p=>p.links>0).length,
  occupiedAnnexes:profiles.filter(p=>p.annexOccupied).length,polygonSites:profiles.filter(p=>p.polygonRooms>0).length,
  fixtureMixes:mode==='generated'?distinct('fixtures'):null,
  blockedRoutes:mode==='generated'?profiles.reduce((a,p)=>a+p.blockedRoutes,0):null,
  missingEssentials:mode==='generated'?profiles.reduce((a,p)=>a+p.missingEssentials,0):null,
  medianGenerationMs:median(profiles.map(p=>p.generationMs))};
}
const groups=[];
for(const scale of scales)for(const archetype of ARCHITECTURAL_FAMILIES){
 const pair=rows.filter(r=>r.scale===scale&&r.archetype===archetype&&r.control&&r.diverse);
 const control=summarize(pair.map(r=>r.control)),diverse=summarize(pair.map(r=>r.diverse));
 groups.push({scale,archetype,control,diverse,
  changedFootprints:pair.filter(r=>r.control.footprint!==r.diverse.footprint).length,
  changedRoomMixes:pair.filter(r=>r.control.roomMix!==r.diverse.roomMix).length,
  changedPortalProfiles:pair.filter(r=>r.control.portalProfile!==r.diverse.portalProfile).length});
}
const complete=rows.filter(r=>r.control&&r.diverse);
const report={mode,samplesPerArchetype:n,scales,expectedPairs:rows.length,completePairs:complete.length,
 control:summarize(complete.map(r=>r.control)),diverse:summarize(complete.map(r=>r.diverse)),
 groups,failures,rows};
if(dest)writeFileSync(dest,JSON.stringify(report,null,2)+'\n');
console.log('AD10b paired diversity',JSON.stringify({...report,rows:undefined},null,2));
if(failures.length||complete.length!==n*scales.length*ARCHITECTURAL_FAMILIES.length)process.exitCode=1;
