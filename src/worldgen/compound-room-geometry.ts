/** AD3: borrow a bounded end of an adjacent service room to form an
 * actual L-shaped functional zone. Rectangular pieces tile the original
 * floor exactly; the existing compiler emits the boundary and open seam.
 */
import type {Room} from '../breach-site.ts';
import {roomCapacityTarget} from './functional-bay-sizing.ts';
import {roomSideContacts} from './independent-partitions.ts';
import {describeGeometry} from './geometry-diversity.ts';
type Cell={row:number;col:number;role:string;room:Room};
const recipients=new Set(['living','dining','sales','waiting','reception','lobby','cubicles','storage','stockroom']);
const donors=new Set(['storage','stockroom','office','break','meeting','pantry','service','parts','supply','staff','mudroom','utility','maintenance']);
const openRoles=new Set(['living','kitchen','dining','sales','stockroom','loading',
 'storage','waiting','reception','lobby','hallway','aisle','cubicles','bay','equipment']);
const sides=['north','west','east','south'] as const;
function contacts(cells:readonly Cell[],alias?:number){
 const map=new Map<string,number>();
 const rooms=cells.map(c=>c.room);
 const logical=(i:number)=>i===cells.length-1&&alias!==undefined?alias:i;
 for(let i=0;i<rooms.length;i++)for(const side of ['east','south'] as const)
  for(const span of roomSideContacts(rooms,i,side)){
   if(span.neighbor===undefined)continue;
   const a=logical(i),b=logical(span.neighbor);
   if(a===b)continue;
   const key=[a,b].sort((x,y)=>x-y).join(':');
   map.set(key,Math.max(map.get(key)??0,span.hi-span.lo));
  }
 return map;
}
function groupGeometry(cells:readonly Cell[],start:number){
 const rooms=cells.map(c=>c.room),role=cells[start].role,seen=new Set<number>();
 const pending=[start];
 while(pending.length){
  const i=pending.pop()!;
  if(seen.has(i))continue;
  seen.add(i);
  for(const side of sides)for(const span of roomSideContacts(rooms,i,side))
   if(span.neighbor!==undefined&&cells[span.neighbor].role===role&&!seen.has(span.neighbor))
    pending.push(span.neighbor);
 }
 return describeGeometry([...seen].map(i=>rooms[i]));
}
export function compoundRoomCells(cells:readonly Cell[],
 frontage:{row:number;col:number},seed:number):Cell[]|null{
 if(cells.some(c=>c.room.unitId))return null;
 const original=cells.map(c=>c.room),before=contacts(cells);
 let best:{cells:Cell[];rank:number}|undefined;
 for(let i=0;i<cells.length;i++){
  const a=cells[i];if(!recipients.has(a.role)||a.row===frontage.row)continue;
  for(let j=0;j<cells.length;j++){
   const b=cells[j];
   if(i===j||!donors.has(b.role)||a.role===b.role||b.row===frontage.row)continue;
   const ar=a.room,br=b.room;
   const horizontal=ar.y===br.y&&ar.h===br.h&&
    (ar.x+ar.w===br.x||br.x+br.w===ar.x);
   const vertical=ar.x===br.x&&ar.w===br.w&&
    (ar.y+ar.h===br.y||br.y+br.h===ar.y);
   if(!horizontal&&!vertical)continue;
   const capacity=roomCapacityTarget(b.role);
   for(const size of [72,84,96])for(const far of [false,true]){
    if(horizontal&&(br.h-size<Math.max(84,capacity.d)||br.w<capacity.w))continue;
    if(vertical&&(br.w-size<Math.max(84,capacity.w)||br.h<capacity.d))continue;
    if((horizontal?br.w:br.h)<84)continue;
    const reduced={...br},annex={...ar,id:'R'+(cells.length+1),
      x:br.x,y:br.y,w:br.w,h:br.h};
    if(horizontal){
     annex.h=size;reduced.h-=size;
     if(far)annex.y+=reduced.h;else reduced.y+=size;
    }else{
     annex.w=size;reduced.w-=size;
     if(far)annex.x+=reduced.w;else reduced.x+=size;
    }
    // Only create a concave union, not a longer rectangular room.
    if(describeGeometry([ar,annex]).concaveCorners!==1)continue;
    const next=cells.map((c,k)=>({...c,room:k===j?reduced:{...c.room}}));
    next.push({row:-1,col:-1,role:a.role,room:annex});
    // Check the entire connected zone, not only the two local rectangles.
    // An already-adjacent same-role room could otherwise fill the new recess.
    const oldZone=groupGeometry(cells,i),newZone=groupGeometry(next,i);
    if(newZone.concaveCorners<=oldZone.concaveCorners)continue;
    const after=contacts(next,i);
    if([...before].some(([key,length])=>{
     const [x,y]=key.split(':').map(Number);
     const free=cells[x].role===cells[y].role&&openRoles.has(cells[x].role);
     return !after.has(key)||((length>=68||free)&&(after.get(key)??0)<Math.min(length,68));
    }))continue;
    // Never create a narrow new un-walled connection. The frontage row
    // was excluded above so its authored primary entrance stays intact.
    const rooms=next.map(c=>c.room);
    if(sides.some(side=>roomSideContacts(rooms,rooms.length-1,side).some(s=>{
     if(s.neighbor===undefined||s.hi-s.lo>=68)return false;
     const role=next[s.neighbor].role;
     return role===a.role||[role,a.role].sort().join('|')==='checkout|sales';
    })))continue;
    const rank=(Math.imul(seed^0x71ad3c9,(i+1)*137+(j+1)*191+size*43+(far?11:0))>>>0)%101;
    if(!best||rank<best.rank)best={cells:next,rank};
   }
  }
 }
 return best?.cells??null;
}
