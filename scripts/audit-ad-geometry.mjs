/** AD0–AD8d offline geometry audit. Measures compiled floor geometry rather
 * than family labels, and reports failures instead of dropping them silently.
 * Usage: node --experimental-strip-types scripts/audit-ad-geometry.mjs [samples-per-kind] [scale|all] [compiled|generated|chamfer]
 */
import {ARCHITECTURAL_FAMILIES} from '../src/worldgen/architectural-program.ts';
import {generateSite} from '../src/breach-site.ts';
import {compileArchitecturalSite} from '../src/worldgen/architectural-compiler.ts';
import {describeRoomGeometry} from '../src/worldgen/geometry-diversity.ts';
import {describeProperty} from '../src/worldgen/property-topology.ts';
const n=Number(process.argv[2]??12);
if(!Number.isInteger(n)||n<1||n>100)throw Error('samples per kind must be 1–100');
const scale=process.argv[3]??'medium';
const supported=['small','standard','expanded','medium','large'];
if(scale!=='all'&&!supported.includes(scale))throw Error('unsupported scale');
const scales=scale==='all'?supported:[scale];
const mode=process.argv[4]??'compiled';
if(!['compiled','generated','chamfer'].includes(mode))throw Error('unsupported audit mode');
const results=[],failures=[];
for(const tier of scales)for(const kind of ARCHITECTURAL_FAMILIES){
 const profiles=[];
 for(let seed=0;seed<n;seed++){
  try{
   const site=mode!=='compiled'?generateSite(seed,tier,undefined,{}, {archetype:kind,vehiclePlacement:false,chamferPilot:mode==='chamfer'}):compileArchitecturalSite(kind,seed,tier);
   const property=describeProperty(site);
   profiles.push({...describeRoomGeometry(site.rooms),
    annexOccupied:property.structures.some(s=>s.id!=='PRIMARY'&&s.occupants>0),
    interStructureLinks:property.links.length,wing:site.planFamily?.includes('outer wing')??false,
    compound:site.planFamily?.includes('compound alcove')??false,
    staggered:site.planFamily?.includes('staggered partitions')??false,
    compact:site.planFamily?.startsWith('AD5 compact')??false,
    detached:site.rooms.some(r=>r.structureId)&&!site.rooms.some(r=>r.id==='AD8-LINK-R1'),
    connected:site.rooms.some(r=>r.id==='AD8-LINK-R1'),
    sharedYards:(site.exteriorZones??[]).filter(z=>z.id.startsWith('ad8-shared-')).length,
    accessStrips:(site.exteriorZones??[]).filter(z=>z.id.startsWith('ad8-access-')).length,
    angled:site.planFamily?.includes('angled divider')??false,
    history:site.planFamily?.match(/ \/ historic (addition|conversion) /)?.[1]??null,
    circulation:site.planFamily?.match(/^circulation (offset|branch|hub) /)?.[1]??null});
  }catch(e){failures.push({kind,scale:tier,seed,error:String(e)});}
 }
 const count=profiles.length;
 const freq=new Map();
 for(const p of profiles)freq.set(p.footprint.shape,(freq.get(p.footprint.shape)??0)+1);
 results.push({kind,scale:tier,compiled:count,distinctFootprints:freq.size,
  dominantFootprintPct:count?Math.round(100*Math.max(...freq.values())/count):0,
  distinctRoomMixes:new Set(profiles.map(p=>p.roomSignature)).size,
  irregularRoomCount:profiles.reduce((a,p)=>a+p.irregularRooms,0),
  courtyardCount:profiles.filter(p=>p.footprint.courtyards>0).length,
  outerWingCount:profiles.filter(p=>p.wing).length,
  staggeredCount:profiles.filter(p=>p.staggered).length,
  compoundCount:profiles.filter(p=>p.compound).length,
  compactCount:profiles.filter(p=>p.compact).length,
  historicAdditions:profiles.filter(p=>p.history==='addition').length,
  historicConversions:profiles.filter(p=>p.history==='conversion').length,
  angledDividers:mode!=='compiled'?profiles.filter(p=>p.angled).length:null,
  chamferSites:profiles.filter(p=>p.polygonRooms>0).length,
  detachedProperties:mode!=='compiled'?profiles.filter(p=>p.detached).length:null,
  connectedProperties:mode!=='compiled'?profiles.filter(p=>p.connected).length:null,
  sharedYards:profiles.reduce((a,p)=>a+p.sharedYards,0),
  secondaryAccessStrips:profiles.reduce((a,p)=>a+p.accessStrips,0),
  occupiedAnnexes:profiles.filter(p=>p.annexOccupied).length,
  interStructureLinks:profiles.reduce((a,p)=>a+p.interStructureLinks,0),
  diagonalEdges:profiles.reduce((a,p)=>a+p.diagonalEdges,0),
  clippedFloorArea:profiles.reduce((a,p)=>a+p.clippedArea,0),
  circulationPatterns:Object.fromEntries(['offset','branch','hub'].map(pattern=>
   [pattern,profiles.filter(p=>p.circulation===pattern).length]))});
}
console.log(JSON.stringify({samplesPerKind:n,scales,mode,results,failures},null,2));
if(failures.length)process.exitCode=1;
