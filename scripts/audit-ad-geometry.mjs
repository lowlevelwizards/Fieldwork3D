/** AD0/AD1 offline geometry audit. Measures compiled floor geometry rather
 * than family labels, and reports failures instead of dropping them silently.
 * Usage: node --experimental-strip-types scripts/audit-ad-geometry.mjs [samples-per-kind]
 */
import {ARCHITECTURAL_FAMILIES} from '../src/worldgen/architectural-program.ts';
import {compileArchitecturalSite} from '../src/worldgen/architectural-compiler.ts';
import {describeRoomGeometry} from '../src/worldgen/geometry-diversity.ts';
const n=Number(process.argv[2]??12);
if(!Number.isInteger(n)||n<1||n>100)throw Error('samples per kind must be 1–100');
const results=[],failures=[];
for(const kind of ARCHITECTURAL_FAMILIES){
 const profiles=[];
 for(let seed=0;seed<n;seed++){
  try{
   const site=compileArchitecturalSite(kind,seed,'medium');
   profiles.push({...describeRoomGeometry(site.rooms),wing:site.planFamily?.includes('outer wing')??false,
    compound:site.planFamily?.includes('compound alcove')??false,
    staggered:site.planFamily?.includes('staggered partitions')??false,
    circulation:site.planFamily?.match(/^circulation (offset|branch|hub) /)?.[1]??null});
  }catch(e){failures.push({kind,seed,error:String(e)});}
 }
 const count=profiles.length;
 const freq=new Map();
 for(const p of profiles)freq.set(p.footprint.shape,(freq.get(p.footprint.shape)??0)+1);
 results.push({kind,compiled:count,distinctFootprints:freq.size,
  dominantFootprintPct:count?Math.round(100*Math.max(...freq.values())/count):0,
  distinctRoomMixes:new Set(profiles.map(p=>p.roomSignature)).size,
  irregularRoomCount:profiles.reduce((a,p)=>a+p.irregularRooms,0),
  courtyardCount:profiles.filter(p=>p.footprint.courtyards>0).length,
  outerWingCount:profiles.filter(p=>p.wing).length,
  staggeredCount:profiles.filter(p=>p.staggered).length,
  compoundCount:profiles.filter(p=>p.compound).length,
  circulationPatterns:Object.fromEntries(['offset','branch','hub'].map(pattern=>
   [pattern,profiles.filter(p=>p.circulation===pattern).length]))});
}
console.log(JSON.stringify({samplesPerKind:n,results,failures},null,2));
if(failures.length)process.exitCode=1;
