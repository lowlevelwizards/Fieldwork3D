/** L1.3: shared, render-only fixture state and physically clipped footprints.
 * This computes NO observations, fog, or illumination authority. Both Canvas
 * and Three consume the same source topology, power revision and obstacles.
 */
import type {Pt} from './breach-core.ts';
import type {Session} from './breach-game.ts';
import {resolvedStaticLighting} from './equipment-lighting-program-cache.ts';
import {siteLightingTopology,
 type SiteLightTopology} from './equipment-site-lighting.ts';
import {lightRayDistance} from './equipment-weapon-light-beam.ts';
import {DAYLIGHT_SOURCE_CAP} from './equipment-room-daylight.ts';

export const FIXTURE_POOL_RAYS=16;
export const FIXTURE_VISUAL_CAP=32;
export const LIGHT_VISUAL_CAP=FIXTURE_VISUAL_CAP+DAYLIGHT_SOURCE_CAP;
export type FixtureVisualStatus='mains'|'backup'|'off'|'failed';
export type FixtureVisual={
 id:string;roomId:string;p:Pt;kind:SiteLightTopology['kind']|'daylight';
 status:FixtureVisualStatus;intensity:number;range:number;height?:number;kelvin?:number;propertyExterior?:boolean;
 /** A physically stopped, counterclockwise radial fan; index 0 = origin. */
 footprint:readonly Pt[];
};
export type FixtureLightingVisuals={
 fixtures:readonly FixtureVisual[];
 activeCount:number;revision:number;
 /** Stable room-level render projection, shared by both fallback views. */
 poweredRooms:ReadonlyMap<string,number>;
 roomFill:ReadonlyMap<string,number>;
};
const snapshots=new WeakMap<Session,{source:NonNullable<ReturnType<typeof resolvedStaticLighting>>;visuals:FixtureLightingVisuals}>();
const EMPTY_VISUALS:FixtureLightingVisuals={fixtures:[],activeCount:0,revision:-1,poweredRooms:new Map(),roomFill:new Map()};
/** Cosmetic tint is a shared choice; light power and reach come from Session. */
export function fixtureVisualColor(f:FixtureVisual):number{
 if(f.kind==='daylight')return 0xf1e3bd;
 if(f.status==='failed')return 0x65534b;
 if(f.status==='off')return 0x4a5552;
 if(f.status==='backup')return 0xe35d4d;
 if(f.kelvin!==undefined)return f.kelvin<3000?0xffd5a4:f.kelvin<3500?0xffe4c4:f.kelvin<4200?0xfff0dc:0xe6f0ff;
 if(f.kind==='fluorescent')return 0xe1e7d4;
 if(f.kind==='worklight'||f.kind==='street')return 0xe7c48e;
 return 0xe4d5b5;
}
export function fixtureLightingVisuals(s:Session):FixtureLightingVisuals{
 const site=s.site;
 if(!site)return EMPTY_VISUALS;
 const source=resolvedStaticLighting(s)!;
 const old=snapshots.get(s);
 if(old?.source===source)return old.visuals;
 const {program,revision:powerRevision}=source.electrical;
 const active=new Map(program.fixtures.map(f=>[f.id,f]));
 const {blockers}=source.geometry;
 const fixtures:FixtureVisual[]=[];
 let activeCount=0;
 const topology=siteLightingTopology(site);
 for(const authored of site.electricalLayout?topology:topology.slice(0,FIXTURE_VISUAL_CAP)){
  const lit=active.get(authored.id);
  const status:FixtureVisualStatus=lit?
    lit.power==='backup'?'backup':'mains':
    authored.failed?'failed':'off';
  if(lit)activeCount++;
  let footprint:Pt[]|undefined;
  const resolveFootprint=()=>{
   if(footprint)return footprint;
   footprint=[{...authored.p}];
   if(lit)for(let i=0;i<FIXTURE_POOL_RAYS;i++){
    const angle=i*Math.PI*2/FIXTURE_POOL_RAYS;
    const distance=lightRayDistance(authored.p,angle,lit.range,blockers);
    footprint.push({x:authored.p.x+Math.cos(angle)*distance,y:authored.p.y+Math.sin(angle)*distance});
   }
   return footprint;
  };
  fixtures.push({id:authored.id,roomId:authored.roomId,p:authored.p,
   kind:authored.kind,status,height:authored.height,propertyExterior:authored.propertyExterior,kelvin:lit?.kelvin,intensity:lit?.intensity??0,
   range:lit?.range??authored.range,get footprint(){return resolveFootprint();}});
 }
 // Window daylight shares the bounded pool and actual optical blockers.
 // It has no physical lamp head or electrical control.
 for(const aperture of source.daylight){
  const footprint:Pt[]=[{...aperture.p}];
  for(let i=0;i<FIXTURE_POOL_RAYS;i++){
   const angle=i*Math.PI*2/FIXTURE_POOL_RAYS;
   const delta=Math.atan2(Math.sin(angle-(aperture.heading??0)),Math.cos(angle-(aperture.heading??0)));
   const distance=Math.abs(delta)<=(aperture.halfAngle??Math.PI)?
     lightRayDistance(aperture.p,angle,aperture.range,blockers):0;
   footprint.push({x:aperture.p.x+Math.cos(angle)*distance,y:aperture.p.y+Math.sin(angle)*distance});
  }
  fixtures.push({id:aperture.id,roomId:aperture.roomId,p:aperture.p,kind:'daylight',
   status:'mains',intensity:aperture.intensity,range:aperture.range,footprint});
 }
 const poweredRooms=new Map<string,number>();
 for(const f of fixtures)if(f.intensity>0&&f.kind!=='street'&&f.kind!=='daylight')
  poweredRooms.set(f.roomId,site.electricalLayout?Math.max(poweredRooms.get(f.roomId)??0,f.intensity):f.intensity);
 const visuals={fixtures,activeCount,revision:powerRevision,poweredRooms,roomFill:source.roomFill};
 snapshots.set(s,{source,visuals});
 return visuals;
}
