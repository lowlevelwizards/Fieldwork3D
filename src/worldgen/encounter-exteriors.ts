import {overlapsSharedAccess} from './shared-property-exterior.ts';
/** Optional physically valid exterior occupancy: no free teleport, no
 * automatic front-door ambush, and no off-map spawn. */
import type {Site,ExteriorZone} from '../breach-site.ts';
import {withTemporarySiteGeometry,passable,route,segmentsCross,type Pt} from '../breach-core.ts';
import {exteriorSpawnAllowed} from './encounter-spawn-safety.ts';
import type {EncounterActorSpec,EncounterPremise} from './encounter-types.ts';
import {encounterRng} from './encounter-rng.ts';
const distance=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
export function assignExteriorOccupants(site:Site,actors:EncounterActorSpec[],
 premise:EncounterPremise,seed:number,pressure=false):EncounterActorSpec[]{
 const zones=site.exteriorZones??[];
 if(!zones.length||actors.length<(pressure?1:3)||premise==='vacant')return actors;
 const rng=encounterRng(seed,9);
 const industrial=['garage','warehouse','utility'].includes(site.archetype??'house');
 const chance=premise==='guarded'||premise==='defensive'? .66 :
   industrial? .38 :premise==='after-hours'? .27 : .15;
 if(rng()>chance)return actors;
 const exterior:EncounterActorSpec[]=actors.map(a=>({...a}));
 const preferred=zones.filter(z=>z.id!=='arrival-forecourt'&&
  ['service','yard','patio','parking','driveway'].includes(z.kind))
  .filter(z=>!z.id.startsWith('ad8-access-'))
  .map(z=>({z,k:rng()+((industrial&&z.kind==='service')? .4 : 0)}))
  .sort((a,b)=>b.k-a.k).slice(0,3);
 const maxExterior=Math.min(2,Math.max(1,Math.floor(actors.length/4)));
 const candidates=(z:ExteriorZone):Pt[]=>[
  {x:z.x,y:z.y},{x:z.x+z.w*.22,y:z.y},
  {x:z.x-z.w*.22,y:z.y},{x:z.x,y:z.y+z.h*.22},
  {x:z.x,y:z.y-z.h*.22}
 ];
 withTemporarySiteGeometry(site,()=>{
  let count=0,attempts=0;
  for(const {z} of preferred){
   if(count>=maxExterior||attempts>=7)break;
   for(const p of candidates(z)){
    if(++attempts>7)break;
    if(overlapsSharedAccess(zones,{...p,w:16,h:16})||!exteriorSpawnAllowed(site,z,p)||!passable(p)||
       // An insertion must never start looking directly at a nearby lookout.
       (site.spawn.some(operator=>distance(operator,p)<275&&
        !site.walls.some(w=>segmentsCross({a:operator,b:p},w))))||
       site.rooms.some(r=>p.x>=r.x&&p.x<=r.x+r.w&&
        p.y>=r.y&&p.y<=r.y+r.h)||
       exterior.some(a=>distance(a.position,p)<32))continue;
    if(!route(site.spawn[0],p).length)continue;
    const index=exterior.findIndex(a=>a.role!=='target'&&a.roomId&&
      a.role!=='leader'&&a.role!=='reserve');
    if(index<0)break;
    exterior[index]={...exterior[index],position:p,roomId:undefined,
      zoneId:'exterior:'+z.id,role:'lookout',activity:'watching',
      readiness:premise==='guarded'||premise==='defensive'?'prepared':'attentive'};
    count++;break;
   }
  }
 });
 return exterior;
}
