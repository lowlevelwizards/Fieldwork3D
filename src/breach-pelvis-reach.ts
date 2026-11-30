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
