/** AD9a: wall-supported placement candidates from actual room geometry.
 * Do not treat a missing polygon corner or open-plan seam as a wall.
 * No arbitrary furniture rotations: collision and rendering use cardinal
 * footprints. This bounded pass supplies candidates, not placement approval.
 */
import type {Room,Site} from '../breach-site.ts';
import type {Pt,Segment} from '../breach-core.ts';
import {roomContainsRectangle,roomBoundarySegments} from './room-footprint.ts';
export type WallAnchor={position:Pt;span:number;side:'north'|'south'|'west'|'east'};
export function actualWallAnchors(room:Room,w:number,h:number,walls:readonly Segment[]):WallAnchor[]{
 if(w<=0||h<=0)return [];
 const result:WallAnchor[]=[];
 const edges=roomBoundarySegments(room);
 for(const edge of edges){
  const horizontal=edge.a.y===edge.b.y,vertical=edge.a.x===edge.b.x;
  if(!horizontal&&!vertical)continue;
  const along=horizontal?'x':'y',cross=horizontal?'y':'x';
  const coord=edge.a[cross],lo=Math.min(edge.a[along],edge.b[along]),hi=Math.max(edge.a[along],edge.b[along]);
  const center=horizontal?room.y+room.h/2:room.x+room.w/2;
  const inward=center>coord?1:-1;
  const side=horizontal?(inward===1?'north':'south'):(inward===1?'west':'east');
  const half=(horizontal?w:h)/2,depth=(horizontal?h:w)/2;
  for(const wall of walls){
   if(Math.abs(wall.a[cross]-coord)>.01||Math.abs(wall.b[cross]-coord)>.01)continue;
   const start=Math.max(lo,Math.min(wall.a[along],wall.b[along]));
   const end=Math.min(hi,Math.max(wall.a[along],wall.b[along]));
   if(end-start<2*half+18)continue;
   const first=start+half+9,last=end-half-9;
   const count=Math.min(4,Math.max(1,Math.ceil((last-first)/28)));
   for(let i=0;i<=count;i++){
    const q=first+(last-first)*i/count,offset=coord+inward*(depth+13);
    const position=horizontal?{x:q,y:offset}:{x:offset,y:q};
    if(!roomContainsRectangle(room,{x:position.x-w/2,y:position.y-h/2,w,h},9))continue;
    if(result.some(a=>Math.hypot(a.position.x-position.x,a.position.y-position.y)<.1))continue;
    result.push({position,span:end-start,side});
   }
  }
 }
 return result.sort((a,b)=>b.span-a.span||a.position.y-b.position.y||a.position.x-b.position.x).slice(0,40);
}
export const geometryAwareRoom=(site:Pick<Site,'rooms'|'planFamily'>,room:Room)=>
 !!room.polygon||!!room.structureId||
 !!site.planFamily?.includes('compound alcove')||
 !!site.planFamily?.includes('staggered partitions');
/** Only furniture normally placed against a wall; central tables and
 * equipment islands keep their activity/relationship-based candidates. */
const wallFixtures=new Set(['shelf','rack','bookcase','wall-shelf','wardrobe','dresser',
 'filing-cabinet','storage-shelf','cabinet','workbench','counter','tv-stand',
 'fridge','stove','sink','toilet','tool-chest','locker','control-panel']);
export const prefersWallAnchor=(fixture:string)=>wallFixtures.has(fixture);
