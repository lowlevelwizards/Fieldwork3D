/** HA17 continuous pre-IK feasibility shared by HA3, HA5 and Workbench.
 * Intersect the two anatomical reach annuli along the requested displacement.
 * No discrete full/half/quarter switches, no contact edits. */
import {LEG_HIP_SIDE,LEG_UPPER_LENGTH,LEG_LOWER_LENGTH,legMaximumLength} from './breach-leg-geometry.ts';
import {LEG_LIMITS} from './breach-ik.ts';
type Point=Readonly<{x:number;y:number;z:number}>;
const min2=LEG_UPPER_LENGTH**2+LEG_LOWER_LENGTH**2+2*LEG_UPPER_LENGTH*LEG_LOWER_LENGTH*Math.cos(LEG_LIMITS.maxBend);
const max2=legMaximumLength()**2;
const finite=(p:Point)=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z);
export function feasiblePelvisFraction(hip:Point,ankles:readonly [Point,Point],offset:Point):number{
 if(!finite(hip)||!finite(offset)||!finite(ankles[0])||!finite(ankles[1]))return 0;
 const a=offset.x**2+offset.y**2+offset.z**2;
 if(a===0)return 1;
 if(!Number.isFinite(a))return 0;
 let limit=1;
 for(let i=0;i<2;i++){
  const ankle=ankles[i];
  const x=hip.x-ankle.x,y=hip.y-ankle.y,z=hip.z+(i===0?-1:1)*LEG_HIP_SIDE-ankle.z;
  const initial=x*x+y*y+z*z,dot=x*offset.x+y*offset.y+z*offset.z;
  if(!Number.isFinite(initial)||!Number.isFinite(dot))return 0;
  // Already unreachable? Existing distance is the limit: never worsen it.
  const outer=Math.max(max2,initial),inner=Math.min(min2,initial);
  if(initial+2*dot*limit+a*limit*limit>outer){
   const distance=outer-initial,root=Math.sqrt(Math.max(0,dot*dot+a*distance));
   const edge=dot>=0?(dot+root>0?distance/(dot+root):0):(-dot+root)/a;
   limit=Math.max(0,Math.min(limit,edge));
  }
  // Stop at the first inward crossing, not a feasible but disconnected endpoint.
  const nearest=Math.max(0,Math.min(limit,-dot/a));
  if(nearest>0&&initial+2*dot*nearest+a*nearest*nearest<inner){
   const distance=initial-inner,root=Math.sqrt(Math.max(0,dot*dot-a*distance));
   const edge=-dot+root>0?distance/(-dot+root):0;
   limit=Math.max(0,Math.min(limit,edge));
  }
 }
 return limit===1?1:Math.max(0,limit-1e-10);
}

/** C4 final ordinary contact constraint. All offsets are in the exact
 * legacy body frame used by leg IK. No mutation of root or ankles.
 * At a given lateral shift the standing/crouched branch of each annulus
 * is one vertical interval; intersect both before choosing the nearest Y.
 * Bounded lateral search is deterministic; zero shift returns immediately.
 * If the intersection is empty, keep the best non-worsening bounded pose,
 * prioritizing actual support, then swing, then expressive displacement. */
export type PelvisConstraintResult={y:number;z:number;supportResidual:number;swingResidual:number;feasible:boolean;tested:number};
export const createPelvisConstraintResult=():PelvisConstraintResult=>({
 y:0,z:0,supportResidual:0,swingResidual:0,feasible:true,tested:0
});
const EPSILON=1e-7;
const minReach=Math.sqrt(min2),maxReach=Math.sqrt(max2);
const residual=(distance:number)=>Math.max(0,minReach-distance,distance-maxReach);
export function constrainFinalPelvis(hip:Point,ankles:readonly [Point,Point],
 leftContact:boolean,rightContact:boolean,minHeight:number,maxDrop:number,maxSide:number,
 out:PelvisConstraintResult):PelvisConstraintResult{
 out.y=0;out.z=0;out.supportResidual=0;out.swingResidual=0;out.feasible=true;out.tested=0;
 if(!finite(hip)||!finite(ankles[0])||!finite(ankles[1])||
    !Number.isFinite(minHeight+maxDrop+maxSide)){
  out.feasible=false;return out;
 }
 const a=ankles[0],b=ankles[1],ax=hip.x-a.x,bx=hip.x-b.x;
 const az=hip.z-LEG_HIP_SIDE-a.z,bz=hip.z+LEG_HIP_SIDE-b.z;
 const ay=hip.y-a.y,by=hip.y-b.y;
 const initialA=residual(Math.hypot(ax,ay,az)),initialB=residual(Math.hypot(bx,by,bz));
 let bestSupport=(leftContact?initialA:0)+(rightContact?initialB:0);
 let bestSwing=(leftContact?0:initialA)+(rightContact?0:initialB);
 let bestDistance=0;
 out.supportResidual=bestSupport;out.swingResidual=bestSwing;
 out.feasible=bestSupport+bestSwing<=EPSILON;
 if(out.feasible)return out;
 const low=Math.min(hip.y,Math.max(minHeight,hip.y-Math.max(0,maxDrop)));
 const side=Math.max(0,maxSide);
 // Coarse deterministic offsets, then three increasingly fine pairs
 // around the best current result. This limits lateral quantization
 // without extra pose history or unbounded search.
 let refineCenter=0;
 for(let k=0;k<15;k++){
  if(k>=9&&(k-9)%2===0)refineCenter=out.z;
  const dz=k<9?(k===0?0:Math.ceil(k/2)*side/4*(k%2===1?-1:1)):
    Math.max(-side,Math.min(side,refineCenter+side/(8*2**Math.floor((k-9)/2))*((k-9)%2===0?-1:1)));
  const ha=ax*ax+(az+dz)**2,hb=bx*bx+(bz+dz)**2;
  const lowerA=a.y+Math.sqrt(Math.max(0,min2-ha));
  const lowerB=b.y+Math.sqrt(Math.max(0,min2-hb));
  const upperA=a.y+Math.sqrt(Math.max(0,max2-ha));
  const upperB=b.y+Math.sqrt(Math.max(0,max2-hb));
  const lower=Math.max(low,lowerA,lowerB),upper=Math.min(hip.y,upperA,upperB);
  // Test full intersection first; when infeasible test supporting interval
  // and bounded drop. Do not push a previously valid leg beyond its reach.
  for(let j=0;j<3;j++){
   let y=upper;
   if(j===1)y=Math.min(hip.y,leftContact?upperA:hip.y,rightContact?upperB:hip.y);
   if(j===2)y=lower<=hip.y?Math.min(hip.y,lower):low;
   y=Math.max(low,Math.min(hip.y,y));
   if(j===0&&lower<=upper)y=upper;
   const ra=residual(Math.hypot(ax,y-a.y,az+dz)),rb=residual(Math.hypot(bx,y-b.y,bz+dz));
   out.tested++;
   if(ra>initialA+EPSILON||rb>initialB+EPSILON)continue;
   const support=(leftContact?ra:0)+(rightContact?rb:0);
   const swing=(leftContact?0:ra)+(rightContact?0:rb);
   const distance=(y-hip.y)**2+dz*dz;
   if(support<bestSupport-EPSILON||
     Math.abs(support-bestSupport)<=EPSILON&&(swing<bestSwing-EPSILON||
       Math.abs(swing-bestSwing)<=EPSILON&&distance<bestDistance-EPSILON)){
    bestSupport=support;bestSwing=swing;bestDistance=distance;
    out.y=y-hip.y;out.z=dz;
   }
  }
 }
 out.supportResidual=bestSupport;out.swingResidual=bestSwing;
 out.feasible=bestSupport+bestSwing<=EPSILON;
 return out;
}
