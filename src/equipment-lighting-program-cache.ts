/** EIE9: one resolved electrical program per Session and power revision.
 * Pure fixture authoring remains available for editors, tests and previews.
 * Weak session ownership prevents cross-operation or replay contamination. */
import type {Session} from './breach-game.ts';
import {planSiteLighting,emergencyLightPhase,type SiteLightingProgram,type LightingMode} from './equipment-site-lighting.ts';
import {roomFixtureAmbient,daylightSources,connectedRoomAmbient,DAYLIGHT_SOURCE_CAP} from './equipment-room-daylight.ts';
import {buildIlluminationBlockers,indexIlluminationSources} from './equipment-light-field.ts';
import {windowCoveringSightSegments} from './breach-window-covering-optics.ts';
import {doorYaw} from './breach-core.ts';
type Program={
 site:NonNullable<Session['site']>;mode:LightingMode;power:Session['sitePower'];
 revision:number;phase:number;minute?:number;program:SiteLightingProgram;
 indirect:ReadonlyMap<string,number>;temperature:ReadonlyMap<string,number>;
};
const cache=new WeakMap<Session,Program>();
export function resolvedLightingProgram(s:Session):Program|null{
 const site=s.site;if(!site)return null;
 const mode=s.lightingMode,power=s.sitePower?.mode===mode?s.sitePower:undefined;
 const revision=power?.revision??-1,phase=emergencyLightPhase(power,s.seconds);
 const previous=cache.get(s);
 if(previous&&previous.site===site&&previous.mode===mode&&previous.power===power&&
  previous.revision===revision&&previous.phase===phase&&previous.minute===s.deploymentMinute)return previous;
 const program=planSiteLighting(site,mode,power,s.seconds,s.deploymentMinute);
 const temperature=new Map<string,number>();
 for(const f of program.fixtures)if(f.kelvin!==undefined)temperature.set(f.roomId,f.kelvin);
 const next={site,mode,power,revision,phase,minute:s.deploymentMinute,program,indirect:roomFixtureAmbient(program),temperature};
 cache.set(s,next);return next;
}

type Geometry={
 site:NonNullable<Session['site']>;cover:Session['coverState'];windows:Session['windows'];
 revision:number;doorKey:string;windowKey:string;blockers:ReturnType<typeof buildIlluminationBlockers>;
};
const geometryCache=new WeakMap<Session,Geometry>();
/** Historical seeks can change cover at the same recorded revision while
 * retaining the Session's cover array identity. Explicitly retire blockers. */
export function invalidateLightingGeometry(s:Session):void{
 geometryCache.delete(s);
}
/** Exact apertures, including replay interpolation: no rounding aliases.
 * World edits already advance objectRevision; array identity catches replacement. */
export function lightingApertureKey(s:Session):string{
 return s.doors.map(d=>[d.id,d.a.x,d.a.y,d.b.x,d.b.y,d.kind,d.style,d.hinge,
  d.slideDirection,d.openFraction??(d.open?1:0),doorYaw(d),d.glassShattered?1:0].join(':')).join('|');
}
export function resolvedLightingGeometry(s:Session,doorKey=lightingApertureKey(s)):Geometry|null{
 const site=s.site;if(!site)return null;
 const previous=geometryCache.get(s),revision=s.objectRevision;
 const windowKey=(s.windows??[]).map(w=>{
  const c=w.covering;
  return [w.id,w.x,w.y,w.width,w.vertical,w.interior,w.treatment,c?.family,c?.side,c?.opening,c?.tilted,c?.integrity].join(':');
 }).join('|');
 if(previous&&previous.site===site&&previous.cover===s.coverState&&previous.windows===s.windows&&
  previous.revision===revision&&previous.doorKey===doorKey&&previous.windowKey===windowKey)return previous;
 const next={site,cover:s.coverState,windows:s.windows,revision,doorKey,windowKey,
  blockers:buildIlluminationBlockers(site.walls,s.doors,s.coverState,windowCoveringSightSegments(s))};
 geometryCache.set(s,next);return next;
}
type StaticProjection={
 electrical:Program;geometry:Geometry;daylight:ReturnType<typeof daylightSources>;
 sources:SiteLightingProgram['sources'];nearSources:(p:import('./breach-core.ts').Pt)=>readonly SiteLightingProgram['sources'][number][];key:string;roomAware:boolean;
 roomFill:ReadonlyMap<string,number>;
};
const staticCache=new WeakMap<Session,StaticProjection>();
export function resolvedStaticLighting(s:Session,doorKey?:string):StaticProjection|null{
 const electrical=resolvedLightingProgram(s),geometry=resolvedLightingGeometry(s,doorKey);
 if(!electrical||!geometry)return null;
 const previous=staticCache.get(s),roomAware=s.sitePower?.ambientModel==='room-aware';
 if(previous?.electrical===electrical&&previous.geometry===geometry&&previous.roomAware===roomAware)return previous;
 const {program,indirect,temperature}=electrical;
 const apertures=daylightSources(s,program.ambient,Infinity);
 const daylight=apertures.slice(0,DAYLIGHT_SOURCE_CAP);
 const sources:SiteLightingProgram['sources']=[...program.sources.map((source,i)=>roomAware?{...source,profile:program.fixtures[i]?.kind==='street'?'street' as const:'fixture' as const}:source),...daylight];
 const roomFill=roomAware?connectedRoomAmbient(s,indirect,apertures):indirect;
 let key:string|undefined;
 const nearSources=electrical.site.electricalLayout?indexIlluminationSources(sources):()=>sources;
 const next={electrical,geometry,daylight,sources,nearSources,roomAware,roomFill,
  get key(){return key??=JSON.stringify([program.ambient,roomAware,sources,
   [...roomFill],[...temperature],geometry.blockers]);}};
 staticCache.set(s,next);return next;
}
