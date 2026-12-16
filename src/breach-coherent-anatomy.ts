/** C5 anatomical frames. All coordinates are in the legacy rig frame (+X forward).
 * Functions modify caller-owned scratch only. They have no render clock or history.
 */
import {LEG_ANKLE_HEIGHT} from './breach-leg-geometry.ts';
type Point={x:number;y:number;z:number};
const clamp=(x:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,x));
/** Parallel-transport a neutral knee pole from down to the current leg axis.
 * This avoids projecting a forward vector through its own singularity when
 * the leg points forward. Upward legs are outside ordinary locomotion.
 */
export function transportKneePole(pole:Point,hip:Point,ankle:Point):boolean{
 const x=ankle.x-hip.x,y=ankle.y-hip.y,z=ankle.z-hip.z;
 const length=Math.hypot(x,y,z);
 if(length<1e-8)return false;
 const dx=x/length,dy=y/length,dz=z/length,denom=1-dy;
 if(denom<1e-5)return false;
 const factor=(pole.x*dx+pole.z*dz-pole.y*dy)/denom;
 pole.x-=factor*dx;pole.y-=factor*(dy-1);pole.z-=factor*dz;
 return true;
}
/** Preserve the lowest sole edge at its unrotated ground point.
 * All authored footwear shares these bottom extents. The yaw conversion
 * matches the legacy shoe Euler Y/Z order. A rejected correction leaves
 * the requested ankle untouched so the existing reach diagnostics remain honest.
 */
export function rollContactAnkle(ankle:Point,hip:Point,pitch:number,yaw:number,
 minReach:number,maxReach:number,footwear='combat-boots'):number{
 if(!Number.isFinite(pitch)||!Number.isFinite(yaw)||Math.abs(pitch)<1e-8)return 0;
 // Select the lowest rotated sole vertex. Leather and bare feet have
 // a raised toe, so their contact edge can change during the roll.
 const bottom=-LEG_ANKLE_HEIGHT;
 let px=footwear==='bare-feet'?-2.1:-2.4,py=bottom;
 const toeX=footwear==='leather-boots'?.15:footwear==='bare-feet'?4.85:5.6;
 const toeY=bottom;
 const c=Math.cos(pitch),s=Math.sin(pitch);
 if(s*toeX+c*toeY<s*px+c*py){px=toeX;py=toeY;}
 const tipX=footwear==='bare-feet'?5.1:5.6;
 const tipY=footwear==='leather-boots'?-1.15:footwear==='bare-feet'?-.65:bottom;
 if(s*tipX+c*tipY<s*px+c*py){px=tipX;py=tipY;}
 const forward=px-(c*px-s*py),vertical=py-(s*px+c*py);
 const dx=Math.cos(yaw)*forward,dy=vertical,dz=-Math.sin(yaw)*forward;
 const x=ankle.x-hip.x,y=ankle.y-hip.y,z=ankle.z-hip.z;
 const initial=Math.hypot(x,y,z),full=Math.hypot(x+dx,y+dy,z+dz);
 if(!Number.isFinite(initial)||!Number.isFinite(full)||initial<minReach||initial>maxReach)return 0;
 let fraction=1;
 if(full<minReach||full>maxReach){
  let lo=0,hi=1;
  for(let i=0;i<32;i++){
   const mid=(lo+hi)/2,reach=Math.hypot(x+dx*mid,y+dy*mid,z+dz*mid);
   if(reach>=minReach&&reach<=maxReach)lo=mid;else hi=mid;
  }
  fraction=lo;
 }
 ankle.x+=dx*fraction;ankle.y+=dy*fraction;ankle.z+=dz*fraction;
 return fraction;
}
/** Passive chest requests share the existing turn hierarchy's yaw budget,
 * with a small allowance for stance expression. Action owners bypass this.
 */
export function boundPassiveChestYaw(yaw:number):number{
 return clamp(yaw,-.85,.85);
}
