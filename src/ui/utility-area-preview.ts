/** Read-only game-space area preview. Only already briefed/observed wall
 * segments can affect the shape. Unseen doors, fixtures, actors and real
 * damage/LOS calculations never enter this display. */
import type {Pt} from '../breach-core.ts';
import type {Session} from '../breach-game.ts';
import {sessionWorldGeometry} from '../breach-world-context.ts';
import {utilityGameRadius} from '../breach-utility-game-effects.ts';
import type {ThrowableItem} from '../breach-utility-kind.ts';
import {fillTransientLightReach,TRANSIENT_LIGHT_SECTORS} from '../rendering/breach-transient-light-geometry.ts';

const STEP=Math.PI*2/TRANSIENT_LIGHT_SECTORS;
export const utilityAreaColor=(item:ThrowableItem)=>
 item==='smoke'?'#a6bdc5':item==='frag'?'#d49b83':'#f3c67e';

export function utilityAreaPreview(s:Session,center:Pt,item:ThrowableItem):Pt[]{
 const radius=utilityGameRadius(item);
 if(!Number.isFinite(center.x+center.y))return [];
 const reach=new Float32Array(TRANSIENT_LIGHT_SECTORS);
 reach.fill(radius);
 if(item!=='smoke'){
  const world=sessionWorldGeometry(s);
  // Reuse the existing bounded presentation mask, with a deliberately
  // knowledge-restricted adapter. Smoke is the game's circular plume.
  const ok=fillTransientLightReach({
   someWallNearPoint:(p,r,matches)=>world.someWallNearPoint(p,r,(wall,index)=>
    s.intel.walls.has(index)&&matches(wall,index)),
   someCoverNearPoint:()=>false
  },[],center,radius,reach);
  // At a known wall boundary the conservative light mask can decline to
  // solve; a simple estimated circle is an honest fallback, not a promise.
  if(!ok)reach.fill(radius);
 }
 return Array.from({length:TRANSIENT_LIGHT_SECTORS},(_,i)=>{
  const angle=i*STEP;
  const r=Math.min(reach[i],reach[(i+TRANSIENT_LIGHT_SECTORS-1)%TRANSIENT_LIGHT_SECTORS]);
  return {x:center.x+Math.cos(angle)*r,y:center.y+Math.sin(angle)*r};
 });
}
export function paintUtilityAreaPreview(draw:CanvasRenderingContext2D,points:readonly Pt[],
 project:(p:Pt)=>Pt,item:ThrowableItem):void{
 if(points.length<3)return;
 const first=project(points[0]);if(!Number.isFinite(first.x+first.y))return;
 draw.save();
 const alpha=draw.globalAlpha;
 draw.strokeStyle=draw.fillStyle=utilityAreaColor(item);
 draw.lineWidth=1.6;
 draw.beginPath();draw.moveTo(first.x,first.y);
 for(let i=1;i<points.length;i++){
  const p=project(points[i]);if(!Number.isFinite(p.x+p.y)){draw.restore();return;}
  draw.lineTo(p.x,p.y);
 }
 draw.closePath();draw.globalAlpha=alpha*.12;draw.fill();
 draw.globalAlpha=alpha*.85;draw.setLineDash([5,4]);draw.stroke();draw.restore();
}
