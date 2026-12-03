/** AD7b shared geometry primitives. Polygon vertices are world-space
 * coordinates on the rectangular room's bounding box, in cyclic order.
 * Rectangles remain the default, with no new fields in historic snapshots.
 * Only simple strictly convex polygons are supported in this first contract.
 */
import type {Pt,Segment} from '../breach-core.ts';
export type RoomFootprint={x:number;y:number;w:number;h:number;polygon?:readonly Pt[]};
const EPS=1e-7;
const cross=(a:Pt,b:Pt,c:Pt)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
export function roomBoundary(room:RoomFootprint):readonly Pt[]{
 return room.polygon??[{x:room.x,y:room.y},{x:room.x+room.w,y:room.y},
  {x:room.x+room.w,y:room.y+room.h},{x:room.x,y:room.y+room.h}];
}
export function polygonSignedArea(points:readonly Pt[]):number{
 return points.reduce((sum,a,i)=>{
  const b=points[(i+1)%points.length];return sum+a.x*b.y-b.x*a.y;
 },0)/2;
}
/** For a convex polygon the vertex mean lies inside its actual floor. */
export function roomFloorPoint(room:RoomFootprint):Pt{
 const p=room.polygon;
 if(!p?.length)return {x:room.x+room.w/2,y:room.y+room.h/2};
 return {x:p.reduce((sum,v)=>sum+v.x,0)/p.length,
  y:p.reduce((sum,v)=>sum+v.y,0)/p.length};
}
export function roomFloorArea(room:RoomFootprint):number{
 return room.polygon?Math.abs(polygonSignedArea(room.polygon)):room.w*room.h;
}
export function polygonBounds(points:readonly Pt[]){
 const x=Math.min(...points.map(p=>p.x)),y=Math.min(...points.map(p=>p.y));
 return {x,y,w:Math.max(...points.map(p=>p.x))-x,h:Math.max(...points.map(p=>p.y))-y};
}
export function validRoomPolygon(room:RoomFootprint):boolean{
 if(![room.x,room.y,room.w,room.h].every(Number.isFinite)||room.w<=0||room.h<=0)return false;
 const p=room.polygon;if(!p)return true;
 if(p.length<3||p.length>8||p.some(v=>!Number.isFinite(v.x)||!Number.isFinite(v.y)))return false;
 const b=polygonBounds(p);
 if((['x','y','w','h'] as const).some(k=>Math.abs(b[k]-room[k])>EPS))return false;
 const direction=Math.sign(polygonSignedArea(p));
 if(!direction)return false;
 // Every vertex must lie strictly to the interior side of each directed
 // edge except its endpoints. This rejects self-intersections, duplicates,
 // concavity, and collinear redundant points in either winding.
 return p.every((a,i)=>{
  const j=(i+1)%p.length,b=p[j];
  return p.every((v,k)=>k===i||k===j||direction*cross(a,b,v)>EPS);
 });
}
export function roomContainsPoint(room:RoomFootprint,p:Pt):boolean{
 if(p.x<room.x||p.x>room.x+room.w||p.y<room.y||p.y>room.y+room.h)return false;
 if(!room.polygon)return true;
 const vertices=room.polygon;
 const direction=Math.sign(polygonSignedArea(vertices));
 return direction!==0&&vertices.every((a,i)=>direction*cross(a,vertices[(i+1)%vertices.length],p)>=-EPS);
}
/** A convex polygon contains the whole fixture rectangle exactly when
 * it contains all four corners. Optional positive padding reserves clearance. */
export function roomContainsRectangle(room:RoomFootprint,rect:{x:number;y:number;w:number;h:number},padding=0):boolean{
 const x=rect.x-padding,y=rect.y-padding,w=rect.w+2*padding,h=rect.h+2*padding;
 return [{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}].every(p=>roomContainsPoint(room,p));
}
export function roomBoundarySegments(room:RoomFootprint):Segment[]{
 const points=roomBoundary(room);
 return points.map((a,i)=>({a:{...a},b:{...points[(i+1)%points.length]}}));
}
/** Fan triangles for convex footprints, with winding retained. Geometry
 * consumers can use the same world-space triangles for floors and roofs. */
export function roomFloorTriangles(room:RoomFootprint):[Pt,Pt,Pt][]{
 const p=roomBoundary(room);
 return p.slice(1,-1).map((v,i)=>[{...p[0]},{...v},{...p[i+2]}]);
}
export function transformRoomFootprint<T extends RoomFootprint>(room:T,transform:(p:Pt)=>Pt):T{
 const p=roomBoundary(room).map(transform),bounds=polygonBounds(p);
 return {...room,...bounds,...(room.polygon?{polygon:p}:{})};
}
