/** HA5: deterministic visual posture transitions. No new gameplay stance,
 * timer, hit volume, clearance, root displacement or contact authority. */
import {compileBodyChoreography,sampleBodyPose,type BodyPose}
 from './breach-body-choreography.ts';
import {feasiblePelvisFraction} from './breach-pelvis-reach.ts';
export type Posture='stand'|'crouch';
export type PostureEvidence=Readonly<{t:number;actors:readonly Readonly<{id:string;posture:Posture}>[]}>;
export const POSTURE_BLEND_SECONDS=.42;
const unit=(n:number)=>Number.isFinite(n)?Math.min(1,Math.max(0,n)):0;
const smooth=(n:number)=>{const t=unit(n);return t*t*(3-2*t);};
/** Causal finite-window smoothing of recorded discrete posture. An
 * uninterrupted step has a smoothstep response; interruption/reversal is
 * continuous without storing renderer history. Reads only past frames. */
export function postureWeights(frames:readonly PostureEvidence[],ids:readonly string[],
 time:number):Record<string,number>{
 const result:Record<string,number>=Object.create(null);
 if(!frames.length||!ids.length||!Number.isFinite(time)||time<frames[0].t)return {};
 let lo=0,hi=frames.length-1;
 while(lo<hi){const mid=Math.ceil((lo+hi)/2);
  if(frames[mid].t<=time)lo=mid;else hi=mid-1;}
 // One binary search and one pass per evidence frame for all actors,
 // rather than a separate linear actor lookup for every actor at every tick.
 const active=new Set(ids);
 let end=time,covered=0;
 for(let i=lo;i>=0&&active.size;i--){
  const f=frames[i],age=(time-f.t)/POSTURE_BLEND_SECONDS;
  const span=smooth(age)-smooth((time-end)/POSTURE_BLEND_SECONDS);
  const terminal=age>=1||i===0;
  const contribution=i===0?span+Math.max(0,1-covered-span):span;
  const seen=new Set<string>();
  for(const actor of f.actors){
   if(!active.has(actor.id)||seen.has(actor.id))continue;
   seen.add(actor.id);
   result[actor.id]=(result[actor.id]??0)+
    contribution*(actor.posture==='crouch'?1:0);
  }
  for(const id of active)if(!seen.has(id)){active.delete(id);delete result[id];}
  covered+=span;end=f.t;
  if(terminal)break;
 }
 for(const id of active)result[id]=unit(result[id]??0);
 return {...result};
}
export function samplePostureWeight(frames:readonly PostureEvidence[],
 id:string,time:number):number|undefined{
 return postureWeights(frames,[id],time)[id];
}
const channels=['pelvisY','torsoForward','headPitchCounter'] as const;
const pose=(y:number,lean:number,head:number):BodyPose=>({
 pelvisY:y,torsoForward:lean,headPitchCounter:head});
function curve(id:string,mid:BodyPose){
 return compileBodyChoreography({version:1,format:'fieldwork-body-choreography',
  id:'ha5-'+id,duration:1,mode:'additive',timing:{kind:'event'},mask:channels,
  keys:[{at:0,value:pose(0,0,0),ease:'smooth'},
   {at:.48,value:mid,ease:'smooth'},{at:1,value:pose(0,0,0)}]});
}
const descend=curve('descend',pose(-.24,-.035,.018));
const rise=curve('rise',pose(-.12,.025,-.014));
const kneel=curve('kneel',pose(-.28,-.025,.015));
const escort=curve('escort-rise',pose(-.18,.022,-.012));
const interact=curve('interaction',pose(-.22,-.024,.012));
const cover=curve('cover',pose(-.15,-.018,.009));
export type PostureInput=Readonly<{
 posture:Posture;weight?:number;restRise:number;aim?:number;moving?:number;
 down?:boolean;surrender?:boolean;kneel?:number;custody?:number;
 interaction?:number;coverDrop?:number;exclusiveAction?:boolean;
}>;
export type PostureRequest=Readonly<{hipY:number;coupled:boolean;chestForward:number;torsoLean:number;headPitch:number}>;
const neutral:PostureRequest=Object.freeze({hipY:0,coupled:false,chestForward:0,torsoLean:0,headPitch:0});
/** Baseline stance is already authoritative. Free transitions request a
 * coupled correction to the calibrated endpoint. Contact actions retain
 * their existing chest/hand solution and get only a small hip accent. */
export function samplePostureTransition(p:PostureInput):PostureRequest{
 if(p.down)return neutral;
 const aim=1-unit(p.aim??0);
 const k=unit(p.kneel??0),custody=unit(p.custody??0),interaction=unit(p.interaction??0);
 const drop=Number.isFinite(p.coverDrop)?p.coverDrop!:0;
 if(p.surrender||interaction>0||Math.abs(drop)>1e-6){
  const sample=p.surrender?
   (custody>0?sampleBodyPose(escort,custody):sampleBodyPose(kneel,k)):
   interaction>0?sampleBodyPose(interact,interaction):
   sampleBodyPose(cover,unit(Math.abs(drop)/5));
  return {hipY:(sample.pelvisY??0)*aim,coupled:false,chestForward:0,torsoLean:0,headPitch:0};
 }
 if(p.exclusiveAction||aim===0||typeof p.weight!=='number'||!Number.isFinite(p.weight))
  return neutral;
 const target=p.posture==='crouch'?1:0,w=unit(p.weight);
 const progress=target?w:1-w;
 if(Math.abs(target-w)<1e-8)return neutral;
 const accents=sampleBodyPose(target?descend:rise,progress);
 const rest=Number.isFinite(p.restRise)?Math.max(0,p.restRise):0;
 const accentGain=aim*(1-.35*unit(p.moving??0));
 return {hipY:(target-w)*(8+rest)*aim+(accents.pelvisY??0)*accentGain,
  coupled:true,chestForward:(w-target)*1.15*aim,
  torsoLean:(target-w)*.075*aim+(accents.torsoForward??0)*accentGain,
  headPitch:(accents.headPitchCounter??0)*accentGain};
}
type Point=Readonly<{x:number;y:number;z:number}>;
/** Continuous signed vertical correction, with shared ankle constraints. */
export function feasiblePostureOffset(hip:Point,ankles:readonly [Point,Point],dy:number):number{
 const scale=feasiblePelvisFraction(hip,ankles,{x:0,y:dy,z:0});
 return scale===0?0:dy*scale;
}
/** Editor-only three-axis request; no contact displacement. */
export function feasibleWorkbenchHipOffset(hip:Point,ankles:readonly [Point,Point],offset:Point):Point{
 const scale=feasiblePelvisFraction(hip,ankles,offset);
 return scale===0?{x:0,y:0,z:0}:{x:offset.x*scale,y:offset.y*scale,z:offset.z*scale};
}
