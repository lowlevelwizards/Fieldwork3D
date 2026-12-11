/** A local fixture can justify quiet visual inspection, not a fictional
 * seated/tool-handling animation. Use the actor's own room and real objects.
 * Called at initialization or on arrival, never every render frame. */
import type {Pt} from './breach-core.ts';
import {roomContainsPoint,type RoomFootprint} from './worldgen/room-footprint.ts';
type Fixture={x:number;y:number;fixture?:string};
type RoomBounds=RoomFootprint&{kind?:string};
const inspectable=new Set(['shelf','rack','gondola-shelf',
 'bookcase','filing-cabinet','storage-shelf','display-rack',
 'control-panel','workbench','packing-station','tool-chest']);
export const isInspectableFixture=(fixture:string|undefined):boolean=>inspectable.has(fixture??'');
export function localFixtureObservation(from:Pt,
 fixtures:readonly Fixture[],rooms:readonly RoomBounds[]):Pt|null{
 const room=rooms.find(r=>(!r.kind||r.kind==='room')&&roomContainsPoint(r,from));
 if(!room)return null;
 let best:Fixture|null=null,bestDist=105*105;
 for(const f of fixtures){
  if(!isInspectableFixture(f.fixture)||
     !roomContainsPoint(room,f))continue;
  const distanceSq=(f.x-from.x)**2+(f.y-from.y)**2;
  if(distanceSq<18*18||distanceSq>=bestDist)continue;
  best=f;bestDist=distanceSq;
 }
 return best?{x:best.x,y:best.y}:null;
}
