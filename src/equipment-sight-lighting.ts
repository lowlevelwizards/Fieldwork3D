/** Build 26.03: bounded, fixed-step light-sensitive visual acquisition.
 * Illumination can only scale acquisition once physical sight is already valid.
 * It NEVER creates a contact, shares enemy truth, or reveals fog by itself.
 */
import type {Pt} from './breach-core.ts';
import type {NightVisionModel} from './equipment-loadouts.ts';
import type {Session} from './breach-game.ts';
import type {LightingMode} from './equipment-site-lighting.ts';
import {resolvedStaticLighting} from './equipment-lighting-program-cache.ts';
import {illuminationAt,FULL_LIGHT_LEVEL,NVG_SIGNAL_LEVEL,type IlluminationSource} from './equipment-light-field.ts';
import {OPERATOR_LIGHT_WARMTH} from './equipment-weapon-light-beam.ts';
import {handheldLightPhase} from './breach-handheld-light-gesture.ts';
import {activeWeaponLightSources,activeInfraredSources} from './equipment-portable-light-sources.ts';
import {roomAmbientAt,enclosedAmbient} from './equipment-room-daylight.ts';

/** Always permits slow visual acquisition at close range in ambient darkness.
 * Midday brightness exactly preserves the pre-lighting sight timings.
 */
export function lightVisibilityGain(illumination:number):number{
 const level=Number.isFinite(illumination)?Math.max(0,Math.min(1,illumination)):0;
 return .30+.70*Math.min(1,level/FULL_LIGHT_LEVEL);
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
 const darkGain=model==='dual-tube'?.84:.64;
 const brightPenalty=model==='dual-tube'?.08:.14;
 const bright=Number.isFinite(level)?Math.max(0,Math.min(1,(level-FULL_LIGHT_LEVEL)/(1-FULL_LIGHT_LEVEL))):0;
 return Math.max(.3,Math.min(1,base+(1-base)*darkGain-bright*brightPenalty));
}

/** Modern room-aware gameplay. Zero photons offer no passive NVG bonus;
 * a small residual signal can still aid close-range recognition. All values
 * are fictional balancing scalars, independent of geometrical sight. */
export function roomAwarePerception(illumination:number,optic:boolean|NightVisionModel,distance:number){
 const level=Number.isFinite(illumination)?Math.max(0,Math.min(1,illumination)):0;
 const low=Math.min(1,level/FULL_LIGHT_LEVEL);
 const available=Math.min(1,level/NVG_SIGNAL_LEVEL);
 const assisted=optic?(optic==='dual-tube'?.84:.62)*available:0;
 const quality=low+(1-low)*assisted;
 const gain=(.12+.88*quality)/(1+Math.max(0,distance)/340*(1-quality)*2.5);
 const recognition=.40+.60*quality;
 const bright=optic?Math.min(1,Math.max(0,(level-FULL_LIGHT_LEVEL)/(1-FULL_LIGHT_LEVEL)))*(optic==='dual-tube'?.08:.14):0;
 return {gain:gain*(1-bright),recognition};
}

export type LocalIlluminationField={key:string;staticKey:string;portableKey:string;
 sample:(p:Pt)=>number;sampleInfrared:(p:Pt)=>number;sampleStatic:(p:Pt)=>number;
 samplePortable:(p:Pt,tint?:{weighted:number;total:number})=>number;
 samplePortableWith:(sources:readonly IlluminationSource[],p:Pt,tint?:{weighted:number;total:number})=>number;
 /** Immutable-by-convention source snapshots for bounded presentation work. */
 portableSources:readonly IlluminationSource[];infraredSources:readonly IlluminationSource[];
 visibleKey:string;infraredKey:string;ambient:number;roomTemperature:ReadonlyMap<string,number>;roomFill:ReadonlyMap<string,number>;enclosedFloor:number};
type Snapshot={field:LocalIlluminationField;bucket:number;revision:number;mode:LightingMode;
 site:NonNullable<Session['site']>;powerIdentity:Session['sitePower'];powerRevision:number;illuminationRevision:number;
 levels:ReadonlyMap<string,number>;infrared:ReadonlyMap<string,number>;readyLights:string;minute?:number};
const snapshots=new WeakMap<Session,Snapshot>();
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
 const readyLights=session.operators.filter(a=>a.weaponLightOn&&a.handheldLightTransition?.to===1&&handheldLightPhase(a.handheldLightTransition,true,session.seconds)>=1).map(a=>a.id).join('|');
 const cached=snapshots.get(session);
 if(cached&&cached.site===site&&cached.bucket===bucket&&
   cached.revision===session.objectRevision&&cached.mode===session.lightingMode&&
   cached.powerIdentity===power&&cached.powerRevision===powerRevision&&
   cached.illuminationRevision===illuminationRevision&&cached.readyLights===readyLights&&
   cached.minute===session.deploymentMinute)return cached.levels;
 const staticLighting=resolvedStaticLighting(session)!;
 const {program,temperature:roomTemperature}=staticLighting.electrical;
 const {roomFill}=staticLighting;
 const {blockers}=staticLighting.geometry;
 const portable=activeWeaponLightSources(session.operators,session.doors,
   {cover:session.coverState,walls:site.walls},staticLighting.roomAware,session.seconds);
 const ambient=program.ambient,roomAware=staticLighting.roomAware;
 const sampleStatic=(p:Pt)=>illuminationAt(p,staticLighting.nearSources(p),blockers,roomAware?roomAmbientAt(site,p,ambient,roomFill):ambient);
 const samplePortableWith=(sources:readonly IlluminationSource[],p:Pt,tint?:{weighted:number;total:number})=>{
  if(tint){tint.weighted=0;tint.total=0;}
  return sources.length?illuminationAt(p,sources,blockers,0,tint?(source,level)=>{
   tint.weighted+=(source.kind?OPERATOR_LIGHT_WARMTH[source.kind]:0)*level;
   tint.total+=level;
  }:undefined):0;
 };
 const samplePortable=(p:Pt,tint?:{weighted:number;total:number})=>samplePortableWith(portable,p,tint);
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
 let portableKey:string|undefined,visibleKey:string|undefined,infraredKey:string|undefined;
 const field:LocalIlluminationField={
  get staticKey(){return staticLighting.key;},
  portableSources:portable,infraredSources:irSources,
  get visibleKey(){return visibleKey??=JSON.stringify(portable);},
  get infraredKey(){return infraredKey??=JSON.stringify(irSources);},
  get portableKey(){return portableKey??='['+this.visibleKey+','+this.infraredKey+']';},
  get key(){return this.staticKey+'/'+this.portableKey;},
  sample,sampleStatic,samplePortable,samplePortableWith,ambient,roomTemperature,roomFill,enclosedFloor:enclosedAmbient(ambient),
  sampleInfrared:p=>irSources.length?illuminationAt(p,irSources,blockers,0):0
 };
 snapshots.set(session,{field,site,powerIdentity:power,bucket,revision:session.objectRevision,
  mode:session.lightingMode,powerRevision,illuminationRevision,levels,infrared,readyLights,minute:session.deploymentMinute});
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
