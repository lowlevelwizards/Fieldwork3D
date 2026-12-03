/** AD0: geometry signatures independent of family labels, translation, and
 * mirror/rotation. Use actual rectangular floor pieces, not building bounds.
 * Adjacent identical strips collapse so a subdivided rectangle is not a new
 * silhouette. Aspect buckets are deliberately coarse (not seed-scale noise).
 */
import type {Room} from '../breach-site.ts';
import {roomFloorArea,roomBoundarySegments} from './room-footprint.ts';
import type {Blueprint} from './architectural-program.ts';
type Rect=Pick<Room,'x'|'y'|'w'|'h'>;
type Grid=boolean[][];
const transpose=(g:Grid):Grid=>g[0].map((_,c)=>g.map(row=>row[c]));
const collapse=(g:Grid):Grid=>{
 const rows=g.filter((r,i)=>i===0||r.some((v,j)=>v!==g[i-1][j]));
 return transpose(transpose(rows).filter((r,i,a)=>i===0||r.some((v,j)=>v!==a[i-1][j])));
};
const encode=(g:Grid)=>g.map(row=>row.map(v=>v?'1':'0').join('')).join('/');
function canonical(grid:Grid):string{
 let g=collapse(grid);
 const choices:string[]=[];
 for(let i=0;i<4;i++){
  choices.push(encode(g),encode(g.map(row=>[...row].reverse())));
  g=transpose(g).map(row=>row.reverse());
 }
 return choices.sort()[0];
}
export type GeometryProfile={signature:string;shape:string;aspect:string;
 area:number;fill:number;pieces:number;concaveCorners:number;courtyards:number};
export function describeGeometry(rects:readonly Rect[]):GeometryProfile{
 const valid=rects.filter(r=>r.w>0&&r.h>0);
 if(!valid.length)return {signature:'empty',shape:'empty',aspect:'empty',area:0,
  fill:0,pieces:0,concaveCorners:0,courtyards:0};
 const xs=[...new Set(valid.flatMap(r=>[r.x,r.x+r.w]))].sort((a,b)=>a-b);
 const ys=[...new Set(valid.flatMap(r=>[r.y,r.y+r.h]))].sort((a,b)=>a-b);
 const grid=ys.slice(0,-1).map((y,j)=>xs.slice(0,-1).map((x,i)=>{
  const cx=(x+xs[i+1])/2,cy=(y+ys[j+1])/2;
  return valid.some(r=>cx>=r.x&&cx<r.x+r.w&&cy>=r.y&&cy<r.y+r.h);
 }));
 let area=0,concaveCorners=0,courtyards=0;
 const h=grid.length,w=grid[0].length;
 const at=(r:number,c:number)=>grid[r]?.[c]??false;
 for(let r=0;r<h;r++)for(let c=0;c<w;c++)
  if(at(r,c))area+=(xs[c+1]-xs[c])*(ys[r+1]-ys[r]);
 for(let r=0;r<=h;r++)for(let c=0;c<=w;c++)
  if([at(r-1,c-1),at(r-1,c),at(r,c-1),at(r,c)].filter(Boolean).length===3)
   concaveCorners++;
 const seen=new Set<string>();
 for(let r=0;r<h;r++)for(let c=0;c<w;c++){
  if(at(r,c)||seen.has(r+':'+c))continue;
  const pending=[[r,c]];let exterior=false;
  while(pending.length){
   const [y,x]=pending.pop()!,k=y+':'+x;
   if(y<0||y>=h||x<0||x>=w){exterior=true;continue;}
   if(at(y,x)||seen.has(k))continue;
   seen.add(k);pending.push([y-1,x],[y+1,x],[y,x-1],[y,x+1]);
  }
  if(!exterior)courtyards++;
 }
 const width=xs[xs.length-1]-xs[0],height=ys[ys.length-1]-ys[0];
 const ratio=Math.max(width,height)/Math.min(width,height);
 const aspect=ratio<1.25?'compact':ratio<1.85?'oblong':ratio<3?'elongated':'strip';
 const shape=canonical(grid);
 return {shape,signature:shape+':'+aspect,aspect,area,
  fill:Math.round(100*area/(width*height)),pieces:valid.length,concaveCorners,courtyards};
}
export function describeBlueprintGeometry(b:Blueprint):GeometryProfile{
 const xs=[0],ys=[0];
 for(const w of b.widths)xs.push(xs[xs.length-1]+w);
 for(const h of b.depths)ys.push(ys[ys.length-1]+h);
 return describeGeometry(b.cells.flatMap((row,r)=>row.flatMap((role,c)=>
  role?[{x:xs[c],y:ys[r],w:b.widths[c],h:b.depths[r]}]:[])));
}
export function describeRoomGeometry(rooms:readonly Room[]){
 const zones=new Map<string,Room[]>();
 for(const r of rooms){
  const key=(r.unitId??'')+':'+(r.zoneId??r.id);
  zones.set(key,[...(zones.get(key)??[]),r]);
 }
 const profiles=[...zones.values()].map(parts=>describeGeometry(parts));
 // Polygon rooms in the current pilot replace nonoverlapping rectangular
 // modules. Preserve historical orthogonal signatures, and report exact
 // removed floor area and diagonal edge counts separately instead of
 // pretending the rectangular occupancy grid resolves diagonal boundaries.
 const polygonRooms=rooms.filter(r=>r.polygon);
 const clippedArea=polygonRooms.reduce((sum,r)=>sum+r.w*r.h-roomFloorArea(r),0);
 const diagonalEdges=polygonRooms.reduce((sum,r)=>sum+roomBoundarySegments(r)
  .filter(s=>s.a.x!==s.b.x&&s.a.y!==s.b.y).length,0);
 const footprint=describeGeometry(rooms);
 return {footprint,roomCount:profiles.length,
  polygonRooms:polygonRooms.length,diagonalEdges,clippedArea,
  actualFloorArea:footprint.area-clippedArea,
  irregularRooms:profiles.filter(p=>p.concaveCorners>0).length,
  distinctRoomShapes:new Set(profiles.map(p=>p.signature)).size,
  roomSignature:profiles.map(p=>p.signature).sort().join('|')};
}
