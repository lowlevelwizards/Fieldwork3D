/** Build 26.00: deterministic world illumination independent of renderer.
 * This is LIGHT REACH only. It never grants target detection, enemy intel,
 * fog of war visibility or aiming privileges. Consumers must still perform
 * the authoritative line-of-sight and sight-confirmation checks.
 */
import type {Pt,Segment,Door,Obstacle} from './breach-core.ts';
import type {OperatorLightKind} from './equipment-weapon-light-operations.ts';
import {lightBeamBlockers,lightRayDistance} from './equipment-weapon-light-beam.ts';
export type LightProfile='daylight'|'fixture'|'street'|'portable'|'mounted'|'helmet';
export type IlluminationSource={
 id:string;p:Pt;range:number;intensity:number;
 heading?:number;halfAngle?:number;enabled?:boolean;profile?:LightProfile;kind?:OperatorLightKind;
};
export const FULL_LIGHT_LEVEL=.67;
export const NVG_SIGNAL_LEVEL=.08;
export const MATERIAL_FULL_LIGHT=.62;
export const MATERIAL_DARK_FLOOR=.035;
/** Visual response only; never a recognition or disclosure permit. */
export function materialLightGain(level:number):number{
 const t=clamp(level/MATERIAL_FULL_LIGHT);
 return MATERIAL_DARK_FLOOR+(1-MATERIAL_DARK_FLOOR)*(.38*t+.62*t*t*(3-2*t));
}
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const headingDifference=(a:number,b:number)=>
 Math.atan2(Math.sin(a-b),Math.cos(a-b));
/** Shared normalized radial profiles; unspecified legacy sources keep their exact curve. */
export function lightRadialGain(fraction:number,profile?:LightProfile):number{
 const t=clamp(fraction),remaining=1-t;
 if(profile==='mounted'||profile==='portable'||profile==='helmet')return remaining*remaining*(1+2*t)+.6*t*t*remaining;
 if(profile==='daylight'||profile==='fixture')return remaining*(1-.35*t);
 if(profile==='street')return remaining*(1-.65*t);
 return remaining*remaining;
}
export function illuminationAt(point:Pt,
 sources:readonly IlluminationSource[],blockers:readonly Segment[],
 ambient=.25,onContribution?:(source:IlluminationSource,level:number)=>void):number{
 let light=clamp(ambient);
 for(const source of sources){
  if(source.enabled===false||source.intensity<=0||source.range<=0)continue;
  const dx=point.x-source.p.x,dy=point.y-source.p.y;
  const distance=Math.hypot(dx,dy);
  if(distance>=source.range)continue;
  const angle=Math.atan2(dy,dx);
  let angularGain=1;
  if(distance>.01&&source.heading!==undefined&&source.halfAngle!==undefined){
   const delta=Math.abs(headingDifference(angle,source.heading));
   if(delta>source.halfAngle)continue;
   if(source.profile==='mounted'||source.profile==='portable'||source.profile==='helmet'){
    const edge=clamp((1-delta/Math.max(.001,source.halfAngle))/.36);
    angularGain=edge*edge*(3-2*edge);
   }
  }
  if(distance>.01&&lightRayDistance(source.p,angle,distance+.1,blockers)<distance-.01)
    continue;
  const contribution=clamp(source.intensity)*lightRadialGain(distance/source.range,source.profile)*angularGain;
  light+=contribution;onContribution?.(source,contribution);
 }
 return clamp(light);
}
/** Conservative sector AABB, for the presentation broadphase only.
 * Include the emitter, cone edge endpoints and every contained cardinal. */
export function lightSourceBounds(source:IlluminationSource){
 const {p,range:r,heading,halfAngle}=source;
 if(heading===undefined||halfAngle===undefined||halfAngle>=Math.PI)return {minX:p.x-r,minY:p.y-r,maxX:p.x+r,maxY:p.y+r};
 let minX=p.x,maxX=p.x,minY=p.y,maxY=p.y;
 const add=(angle:number)=>{
  const x=p.x+Math.cos(angle)*r,y=p.y+Math.sin(angle)*r;
  minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
 };
 add(heading-halfAngle);add(heading+halfAngle);
 for(const a of [0,Math.PI/2,Math.PI,-Math.PI/2])if(Math.abs(headingDifference(a,heading))<=halfAngle)add(a);
 return {minX,minY,maxX,maxY};
}
/** Pre-build blockers when door/cover geometry changes, never per target. */
export const buildIlluminationBlockers=(walls:readonly Segment[],
 doors:readonly Door[],cover:readonly Obstacle[],coveringSegments:readonly Segment[]=[])=>
 lightBeamBlockers(walls,doors,cover,coveringSegments);
/** A bounded, spatially local sampling field for deterministic gameplay. */
export function sampleIlluminationGrid(input:{
 origin:Pt;columns:number;rows:number;step:number;
 sources:readonly IlluminationSource[];blockers:readonly Segment[];
 ambient?:number}):Float32Array{
 const columns=Math.max(0,Math.min(96,Math.floor(input.columns)));
 const rows=Math.max(0,Math.min(96,Math.floor(input.rows)));
 const step=Math.max(.1,input.step);
 const result=new Float32Array(columns*rows);
 for(let y=0;y<rows;y++)for(let x=0;x<columns;x++)
  result[y*columns+x]=illuminationAt({x:input.origin.x+x*step,
   y:input.origin.y+y*step},input.sources,input.blockers,input.ambient);
 return result;
}

/** EIC: immutable uniform-grid index for the static source list. Each source
 * appears once in each overlapping cell, in original order. Exact radial and
 * blocker tests still run in illuminationAt, so the result is unchanged. */
export function indexIlluminationSources(sources:readonly IlluminationSource[],cell=128){
 const cells=new Map<string,IlluminationSource[]>();
 const key=(x:number,y:number)=>x+','+y;
 for(const source of sources){
  if(source.enabled===false||source.intensity<=0||source.range<=0)continue;
  const {x,y}=source.p,r=source.range;
  for(let iy=Math.floor((y-r)/cell);iy<=Math.floor((y+r)/cell);iy++)
   for(let ix=Math.floor((x-r)/cell);ix<=Math.floor((x+r)/cell);ix++){
    const k=key(ix,iy),list=cells.get(k);
    if(list)list.push(source);else cells.set(k,[source]);
   }
 }
 const empty:readonly IlluminationSource[]=[];
 return (point:Pt):readonly IlluminationSource[]=>cells.get(key(Math.floor(point.x/cell),Math.floor(point.y/cell)))??empty;
}
