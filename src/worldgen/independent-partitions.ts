/** AD2: local partition movement without changing the building envelope.
 * All rooms remain rectangles. Partial shared wall contacts are resolved by
 * the compiler before any door, fixture, collision or fog data is emitted.
 */
import type {Room} from '../breach-site.ts';
import {roomCapacityTarget} from './functional-bay-sizing.ts';
type PartitionCell={row:number;col:number;role:string;room:Room};
type Side='north'|'west'|'east'|'south';
export type Contact={lo:number;hi:number;neighbor?:number};
const protectedRoles=new Set(['hallway','aisle','guest','bathroom','restroom',
 'bedroom','exam','treatment','bay','loading','equipment']);
/** Split a complete side into ordered, nonoverlapping exterior and shared spans. */
export function roomSideContacts(rooms:readonly Room[],index:number,side:Side):Contact[]{
 const a=rooms[index],horizontal=side==='north'||side==='south';
 const lo=horizontal?a.x:a.y,hi=lo+(horizontal?a.w:a.h);
 const coordinate=side==='north'?a.y:side==='south'?a.y+a.h:side==='west'?a.x:a.x+a.w;
 const shared:Contact[]=[];
 for(let i=0;i<rooms.length;i++){
  if(i===index)continue;
  const b=rooms[i];
  const opposing=side==='north'?b.y+b.h:side==='south'?b.y:side==='west'?b.x+b.w:b.x;
  if(opposing!==coordinate)continue;
  const start=Math.max(lo,horizontal?b.x:b.y);
  const end=Math.min(hi,horizontal?b.x+b.w:b.y+b.h);
  if(end>start)shared.push({lo:start,hi:end,neighbor:i});
 }
 const result:Contact[]=[];let cursor=lo;
 for(const contact of shared.sort((a,b)=>a.lo-b.lo||a.hi-b.hi)){
  if(contact.lo>cursor)result.push({lo:cursor,hi:contact.lo});
  result.push(contact);cursor=contact.hi;
 }
 if(cursor<hi)result.push({lo:cursor,hi});
 return result;
}
const pairs=(rooms:readonly Room[])=>{
 const contacts=new Map<string,number>();
 for(let i=0;i<rooms.length;i++)for(const side of ['east','south'] as const)
  for(const c of roomSideContacts(rooms,i,side))if(c.neighbor!==undefined)
   contacts.set([i,c.neighbor].sort((a,b)=>a-b).join(':'),c.hi-c.lo);
 return contacts;
};
/** Shift one partition per selected seed, excluding frontage and courtyards.
 * Do not introduce a tiny free opening between formerly diagonal same-role
 * pieces, or shorten any previously door-capable shared wall below clearance.
 */
export function staggerRoomPartition(cells:readonly PartitionCell[],
 frontage:{row:number;col:number},seed:number):Room[]|null{
 const original=cells.map(c=>c.room),before=pairs(original);
 const lookup=new Map(cells.map((c,i)=>[c.row+':'+c.col,i]));
 const maxRow=Math.max(...cells.map(c=>c.row));
 let best:{rooms:Room[];score:number}|undefined;
 for(let i=0;i<cells.length;i++){
  const a=cells[i],j=lookup.get(a.row+':'+(a.col+1));
  if(j===undefined)continue;
  const b=cells[j];
  if(a.row===frontage.row||a.role===b.role||a.room.unitId||b.room.unitId||
    protectedRoles.has(a.role)||protectedRoles.has(b.role))continue;
  // Both rooms need an occupied strip on each interior row. At the outer
  //most north/south edge the facade may be resegmented but never moved.
  if([-1,1].some(dr=>a.row+dr>=0&&a.row+dr<=maxRow&&
    (!lookup.has((a.row+dr)+':'+a.col)||
     !lookup.has((a.row+dr)+':'+b.col))))continue;
  for(const delta of [-28,-20,20,28]){
   const aw=a.room.w+delta,bw=b.room.w-delta;
   if(aw<Math.max(100,roomCapacityTarget(a.role).w)||
      bw<Math.max(100,roomCapacityTarget(b.role).w)||
      Math.abs(delta)>Math.min(a.room.w,b.room.w)*.24)continue;
   const rooms=original.map(r=>({...r}));
   rooms[i].w=aw;rooms[j].x+=delta;rooms[j].w=bw;
   const after=pairs(rooms);
   if([...before].some(([key,length])=>!after.has(key)||
     (length>=68&&(after.get(key)??0)<68)))continue;
   if([...after].some(([key,length])=>{
    if(before.has(key)||length>=68)return false;
    const [x,y]=key.split(':').map(Number);
    const roles=[cells[x].role,cells[y].role].sort().join('|');
    return cells[x].role===cells[y].role||roles==='checkout|sales';
   }))continue;
   const score=(Math.imul(seed^0x42c7219,(i+1)*131+(delta+32)*179)>>>0)%97;
   if(!best||score<best.score)best={rooms,score};
  }
 }
 return best?.rooms??null;
}
