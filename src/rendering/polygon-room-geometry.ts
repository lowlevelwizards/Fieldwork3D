/** AD7c: exact convex floor and roof meshes from the shared room boundary.
 * Local x/z are centered on the room AABB, as for the legacy box. Top and
 * bottom face winding is explicit; side faces use outward normals.
 */
import * as THREE from 'three';
import type {RoomFootprint} from '../worldgen/room-footprint.ts';
import {roomBoundary,polygonSignedArea,validRoomPolygon} from '../worldgen/room-footprint.ts';
import {TILE_WORLD_SIZE} from './pixel-materials.ts';
import type {Pt} from '../breach-core.ts';
export function polygonRoomGeometry(room:RoomFootprint,thickness:number,uvMode:'metric'|'normalized'='metric'){
 if(!room.polygon||!validRoomPolygon(room)||!Number.isFinite(thickness)||thickness<0)
  throw Error('Invalid polygon room mesh');
 const raw=roomBoundary(room);
 const points=polygonSignedArea(raw)>0?raw:[...raw].reverse();
 const positions:number[]=[],uv:number[]=[];
 const cx=room.x+room.w/2,cz=room.y+room.h/2;
 const vertex=(p:Pt,y:number,u:number,v:number)=>{
  positions.push(p.x-cx,y,p.y-cz);uv.push(u,v);
 };
 const flat=(p:Pt,y:number)=>vertex(p,y,
  uvMode==='normalized'?(p.x-room.x)/room.w:(p.x-room.x)/TILE_WORLD_SIZE,
  uvMode==='normalized'?1-(p.y-room.y)/room.h:(room.y+room.h-p.y)/TILE_WORLD_SIZE);
 const top=thickness/2,bottom=-top;
 for(let i=1;i<points.length-1;i++){
  flat(points[0],top);flat(points[i+1],top);flat(points[i],top);
  if(thickness>0){flat(points[0],bottom);flat(points[i],bottom);flat(points[i+1],bottom);}
 }
 if(thickness>0)for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length];
  const u=Math.hypot(a.x-b.x,a.y-b.y)/TILE_WORLD_SIZE,v=thickness/TILE_WORLD_SIZE;
  vertex(a,bottom,0,0);vertex(b,top,u,v);vertex(b,bottom,u,0);
  vertex(a,bottom,0,0);vertex(a,top,0,v);vertex(b,top,u,v);
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
 return geometry;
}
