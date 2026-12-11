import {windowCoveringSightSegments} from './breach-window-covering-optics.ts';
/** Build 26.03: bounded, fixed-step light-sensitive visual acquisition.
 * Illumination can only scale acquisition once physical sight is already valid.
 * It NEVER creates a contact, shares enemy truth, or reveals fog by itself.
 */
import type {Pt} from './breach-core.ts';
import type {NightVisionModel} from './equipment-loadouts.ts';
import type {Session} from './breach-game.ts';
import {planSiteLighting,emergencyLightPhase,type LightingMode,
 type SiteLightingProgram} from './equipment-site-lighting.ts';
import {buildIlluminationBlockers,illuminationAt}
 from './equipment-light-field.ts';
import {activeWeaponLightSources,activeInfraredSources} from './equipment-portable-light-sources.ts';
import {ambientForPoint,daylightSources,roomAwareLighting,roomFixtureAmbient} from './equipment-room-daylight.ts';

/** Always permits slow visual acquisition at close range in ambient darkness.
 * Midday brightness exactly preserves the pre-lighting sight timings.
 */
export function lightVisibilityGain(illumination:number):number{
 const level=Number.isFinite(illumination)?Math.max(0,Math.min(1,illumination)):0;
 return .30+.70*Math.min(1,level/.67);
}

/** An issued and deployed optic improves existing dark-scene acquisition,
 * not range, geometry, FOV, target identity or the shared light field. */
export function observerLightVisibilityGain(level:number,activeNvg:boolean|NightVisionModel):number{
 const base=lightVisibilityGain(level);
 if(!activeNvg)return base;
 // Retain legacy boolean callers; explicit issued models own optical tradeoffs.
 if(activeNvg===true)return Math.min(1,base+(1-base)*.66);
 const model=activeNvg==='dual-tube'?'dual-tube':'monocular';
 // Pure game balance: stronger recognition in the dark, no extra
 // geometric sight or range. Bright scenes retain a mild optical cost.
 const darkGain=model==='dual-tube'?.78:.66;
 const brightPenalty=model==='dual-tube'?.08:.14;
 const bright=Number.isFinite(level)?Math.max(0,Math.min(1,(level-.67)/.33)):0;
 return Math.max(.3,Math.min(1,base+(1-base)*darkGain-bright*brightPenalty));
}

/** Modern room-aware gameplay. Zero photons offer no passive NVG bonus;
 * a small residual signal can still aid close-range recognition. All values
 * are fictional balancing scalars, independent of geometrical sight. */
export function roomAwarePerception(illumination:number,optic:boolean|NightVisionModel,distance:number){
 const level=Number.isFinite(illumination)?Math.max(0,Math.min(1,illumination)):0;
 const low=Math.min(1,level/.67);
 const available=Math.min(1,level/.08);
 const assisted=optic?(optic==='dual-tube'?.78:.64)*available:0;
 const quality=low+(1-low)*assisted;
 const gain=(.12+.88*quality)/(1+Math.max(0,distance)/340*(1-quality)*2.5);
 const recognition=.40+.60*quality;
 const bright=optic?Math.min(1,Math.max(0,(level-.67)/.33))*(optic==='dual-tube'?.08:.14):0;
 return {gain:gain*(1-bright),recognition};
}

export type LocalIlluminationField={key:string;staticKey:string;portableKey:string;
 sample:(p:Pt)=>number;sampleInfrared:(p:Pt)=>number;sampleStatic:(p:Pt)=>number;
 samplePortable:(p:Pt)=>number;ambient:number;roomTemperature:ReadonlyMap<string,number>};
type Snapshot={field:LocalIlluminationField;bucket:number;revision:number;mode:LightingMode;
 site:NonNullable<Session['site']>;powerIdentity:Session['sitePower'];powerRevision:number;illuminationRevision:number;
 levels:ReadonlyMap<string,number>;infrared:ReadonlyMap<string,number>};
const snapshots=new WeakMap<Session,Snapshot>();
const fixtures=new WeakMap<NonNullable<Session['site']>,
 Map<LightingMode,SiteLightingProgram>>();
const poweredPrograms=new WeakMap<Session,{site:NonNullable<Session['site']>;
 mode:LightingMode;revision:number;phase:number;power:Session['sitePower'];program:SiteLightingProgram}>();
const NO_LEVELS:ReadonlyMap<string,number>=new Map();
/** Shares one eight-Hz field sample across every observer/subject pairing. */
export function actorLightingLevels(session:Session):ReadonlyMap<string,number>{
 const site=session.site;
 if(!site)return NO_LEVELS;
 const bucket=Math.floor(session.seconds*8);
 const power=session.sitePower?.mode===session.lightingMode?
  session.sitePower:undefined;
 const powerRevision=power?.revision??-1;
 const illuminationRevision=session.illuminationRevision??0;
 const cached=snapshots.get(session);
 if(cached&&cached.site===site&&cached.bucket===bucket&&
   cached.revision===session.objectRevision&&cached.mode===session.lightingMode&&
   cached.powerIdentity===power&&cached.powerRevision===powerRevision&&
   cached.illuminationRevision===illuminationRevision)return cached.levels;
 let program:SiteLightingProgram;
 if(power){
  const dynamic=poweredPrograms.get(session);
  const phase=emergencyLightPhase(power,session.seconds);
  if(dynamic&&dynamic.site===site&&dynamic.mode===session.lightingMode&&
   dynamic.revision===powerRevision&&dynamic.phase===phase&&dynamic.power===power)program=dynamic.program;
  else{
   program=planSiteLighting(site,session.lightingMode,power,session.seconds);
   poweredPrograms.set(session,{site,mode:session.lightingMode,
    revision:powerRevision,phase,power,program});
  }
 }else{
  let modes=fixtures.get(site);
  if(!modes){modes=new Map();fixtures.set(site,modes);}
  const existing=modes.get(session.lightingMode);
  program=existing??planSiteLighting(site,session.lightingMode);
  if(!existing)modes.set(session.lightingMode,program);
 }
 // Doors and movable tall cover block a light just as they block the beam.
 const blockers=buildIlluminationBlockers(site.walls,session.doors,
  session.coverState,windowCoveringSightSegments(session));
 const staticSources=[...program.sources,...daylightSources(session,program.ambient)];
 const portable=activeWeaponLightSources(session.operators,session.doors,
   {cover:session.coverState,walls:site.walls});
 const indirect=roomFixtureAmbient(program);
 const roomTemperature=new Map(program.fixtures.filter(f=>f.kelvin!==undefined).map(f=>[f.roomId,f.kelvin!]));
 const ambient=program.ambient;
 const sampleStatic=(p:Pt)=>illuminationAt(p,staticSources,blockers,ambientForPoint(session,p,ambient,indirect));
 const samplePortable=(p:Pt)=>portable.length?illuminationAt(p,portable,blockers,0):0;
 const sample=(p:Pt)=>Math.min(1,sampleStatic(p)+samplePortable(p));
 const levels=new Map<string,number>();
 const infrared=new Map<string,number>();
 const irSources=power?.ambientModel==='room-aware'?activeInfraredSources(session.operators):[];
 for(const actor of session.operators){
  if(actor.health<=0)continue;
  const visible=sample(actor.p);
  levels.set(actor.id,visible);
  if(irSources.length)infrared.set(actor.id,illuminationAt(actor.p,irSources,blockers,0));
 }
 let staticKey:string|undefined,portableKey:string|undefined;
 const field:LocalIlluminationField={
  get staticKey(){return staticKey??=JSON.stringify([ambient,roomAwareLighting(session),staticSources,[...indirect],[...roomTemperature],blockers]);},
  get portableKey(){return portableKey??=JSON.stringify([portable,irSources,portable.length||irSources.length?blockers:[]]);},
  get key(){return this.staticKey+'/'+this.portableKey;},
  sample,sampleStatic,samplePortable,ambient,roomTemperature,
  sampleInfrared:p=>irSources.length?illuminationAt(p,irSources,blockers,0):0
 };
 snapshots.set(session,{field,site,powerIdentity:power,bucket,revision:session.objectRevision,
  mode:session.lightingMode,powerRevision,illuminationRevision,levels,infrared});
 return levels;
}

/** Arbitrary point sampler uses the exact cached sources and blockers used
 * by actor perception. No additional authoritative lighting program. */
export function localIlluminationField(s:Session):LocalIlluminationField|null{
 if(!s.site)return null;
 actorLightingLevels(s);
 return snapshots.get(s)?.field??null;
}

/** Fictional game dispersion scaling; no extra random draws or sight permission. */
export function lowLightDispersion(level:number,optic:boolean|NightVisionModel,distance:number):number{
 const {gain}=roomAwarePerception(level,optic,distance);
 const range=Math.min(1,Math.max(0,distance)/280);
 return 1+(1-Math.min(1,gain))*(.18+range*.82);
}

/** IR contributes only when a caller already validated a deployed optic. */
export function nightVisionLightingLevel(s:Session,id:string,optic:boolean|NightVisionModel,visibleSample?:number):number{
 const visible=visibleSample??actorLightingLevels(s).get(id)??1;
 return optic?Math.min(1,visible+(snapshots.get(s)?.infrared.get(id)??0)):visible;
}
