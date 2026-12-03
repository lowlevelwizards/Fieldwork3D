/** Partition each motel guest room into a private bathroom and sleep zone.
 * All boundaries are authoritative tactical walls; bathrooms have real hinged
 * doors and never connect through neighboring guest units.
 */
import type {Site,Room} from '../breach-site.ts';
import type {Segment,Door,Pt} from '../breach-core.ts';
import {overlappingBoundary} from './architectural-boundaries.ts';
import {roomBoundarySegments} from './room-footprint.ts';
import {INTERIOR_DOOR_OPENING_WIDTH} from '../breach-door-proportions.ts';
const point=(x:number,y:number):Pt=>({x,y});
const wall=(x:number,y:number,xx:number,yy:number):Segment=>({a:point(x,y),b:point(xx,yy)});
export function partitionMotelGuestUnits(site:Site):Site{
 if(site.archetype!=='motel')return site;
 if(site.publicDesign===1)return partitionUsableSuites(site);
 const rooms:Room[]=[],walls=[...site.walls],doors:Door[]=[...site.doors];
 const units:NonNullable<Site['units']>=[];
 const relocate=(p:Pt,room:Room,newRoom:Room):Pt=>
  p.x>room.x&&p.x<room.x+room.w&&p.y>room.y&&p.y<room.y+room.h?
    {x:newRoom.x+newRoom.w/2,y:newRoom.y+newRoom.h/2}:p;
 let objective=site.objective;
 const enemies=site.enemies.map(p=>({...p}));
 for(const room of site.rooms){
  if(room.purpose!=='guest'||room.w<100||room.h<115){rooms.push(room);continue;}
  const compact=room.w<132;
  const bathWidth=compact?room.w:Math.min(74,Math.max(61,Math.floor(room.w*.48)));
  const bathDepth=Math.min(82,room.h-65);
  const unitId='SUITE-'+room.id;
  const bathId=room.id+'-BATH';
  const sleepId=room.id+'-SLEEP';
  const sleep:Room={...room,id:sleepId,unitId,
   x:room.x,y:room.y+bathDepth,w:room.w,h:room.h-bathDepth};
  const bath:Room={...room,id:bathId,unitId,zoneId:bathId,
   x:room.x,y:room.y,w:bathWidth,h:bathDepth,purpose:'bathroom'};
  rooms.push(sleep);
  const ids=[sleepId,bathId];
  if(!compact){
   // A shallow side bay belongs to the sleeping room's L-shaped floor.
   // It is not a second, independently occupiable guest bedroom.
   const side:Room={...room,id:room.id+'-SIDE',unitId,
    zoneId:sleep.zoneId??sleep.id,kind:'hall',purpose:'closet',
    x:room.x+bathWidth,y:room.y,w:room.w-bathWidth,h:bathDepth};
   rooms.push(side);
   ids.push(side.id);
   walls.push(wall(room.x+bathWidth,room.y,room.x+bathWidth,room.y+bathDepth));
  }
  rooms.push(bath);
  const doorWidth=INTERIOR_DOOR_OPENING_WIDTH,half=doorWidth/2,cx=room.x+bathWidth/2,y=room.y+bathDepth;
  const l=cx-half,r=cx+half;
  if(l>room.x+1)walls.push(wall(room.x,y,l,y));
  if(r<room.x+bathWidth-1)walls.push(wall(r,y,room.x+bathWidth,y));
  doors.push({id:'BATH-'+room.id,a:point(l,y),b:point(r,y),
   kind:'hinged',open:false,openedAt:-1});
  objective=relocate(objective,room,sleep);
  for(let i=0;i<enemies.length;i++)enemies[i]=relocate(enemies[i],room,sleep);
  units.push({id:unitId,kind:'motel',roomIds:ids});
 }
 return {...site,rooms,walls,doors,units,objective,enemies,
  roomCount:rooms.filter(r=>r.kind==='room').length};
}

/** Carve a full wet room away from actual entry apertures. The remaining
 * floor stays one owned sleeping zone even if it needs an L-shaped cell.
 * Existing exterior and gallery doors are never moved or walled over. */
function partitionUsableSuites(site:Site):Site{
 const rooms:Room[]=[],walls=[...site.walls],doors=[...site.doors],units:NonNullable<Site['units']>=[];
 let objective=site.objective;const enemies=site.enemies.map(p=>({...p}));
 const inside=(r:Room,p:Pt)=>p.x>r.x&&p.x<r.x+r.w&&p.y>r.y&&p.y<r.y+r.h;
 const portals=[...site.doors,...(site.openings??[])];
 for(const room of site.rooms){
  if(room.purpose!=='guest'){rooms.push(room);continue;}
  const unitId='SUITE-'+room.id,zoneId=room.id+'-SLEEP';
  const make=(id:string,x:number,y:number,w:number,h:number,purpose:string):Room=>({...room,id,unitId,zoneId:purpose==='bathroom'?id:zoneId,x,y,w,h,purpose});
  const bathId=room.id+'-BATH',sleepId=room.id+'-SLEEP';
  const options:{bath:Room;sleep:Room[];partition:Segment;extra:Segment[]}[]=[];
  const addBand=(north:boolean)=>{
   const depth=112;if(room.h-depth<105||room.w<110)return;
   const bath=make(bathId,room.x,north?room.y:room.y+room.h-depth,room.w,depth,'bathroom');
   const sleep=make(sleepId,room.x,north?room.y+depth:room.y,room.w,room.h-depth,'guest');
   const y=north?room.y+depth:room.y+room.h-depth;
   options.push({bath,sleep:[sleep],partition:wall(room.x,y,room.x+room.w,y),extra:[]});
  };
  addBand(true);addBand(false);
  // A wide room may prefer a side wet-room band.
  for(const west of [true,false]){
   const width=112;if(room.w-width<105||room.h<112)continue;
   const bath=make(bathId,west?room.x:room.x+room.w-width,room.y,width,room.h,'bathroom');
   const sleep=make(sleepId,west?room.x+width:room.x,room.y,room.w-width,room.h,'guest');
   const x=west?room.x+width:room.x+room.w-width;
   options.push({bath,sleep:[sleep],partition:wall(x,room.y,x,room.y+room.h),extra:[]});
  }
  // Corner wet room leaves an L-shaped sleeping/entry zone when a
  // gallery and exterior entrance occupy opposite walls.
  for(const north of [true,false])for(const west of [true,false]){
   const bw=112,bh=112;
   if(room.w-bw<38||room.h-bh<105)continue;
   const bx=west?room.x:room.x+room.w-bw,by=north?room.y:room.y+room.h-bh;
   const bath=make(bathId,bx,by,bw,bh,'bathroom');
   const main=make(sleepId,room.x,north?room.y+bh:room.y,room.w,room.h-bh,'guest');
   const side=make(room.id+'-SIDE',west?room.x+bw:room.x,by,room.w-bw,bh,'guest');
   const y=north?by+bh:by,x=west?bx+bw:bx;
   options.push({bath,sleep:[main,side],partition:wall(bx,y,bx+bw,y),extra:[wall(x,by,x,by+bh)]});
  }
  const viable=options.filter(o=>!portals.some(p=>roomBoundarySegments(o.bath).some(edge=>!!overlappingBoundary(edge,p))));
  const chosen=viable[0];
  if(!chosen)throw Error('SD6 suite has no private wet-room layout: '+room.id);
  const {bath,sleep,partition,extra}=chosen;
  const len=Math.hypot(partition.b.x-partition.a.x,partition.b.y-partition.a.y),half=INTERIOR_DOOR_OPENING_WIDTH/2;
  const ux=(partition.b.x-partition.a.x)/len,uy=(partition.b.y-partition.a.y)/len;
  // Offset the door away from the corner to provide one continuous wet wall.
  const middle={x:partition.a.x+ux*(len*.65),y:partition.a.y+uy*(len*.65)};
  const a={x:middle.x-ux*half,y:middle.y-uy*half},b={x:middle.x+ux*half,y:middle.y+uy*half};
  walls.push(...extra,{a:partition.a,b:a},{a:b,b:partition.b});
  doors.push({id:'BATH-'+room.id,a,b,kind:'hinged',open:false,openedAt:-1});
  rooms.push(...sleep,bath);
  // Provisional occupant/mission anchors belong in an accessible entry
  // lane, not at the center of the only feasible bed footprint.
  const entry=portals.find(p=>roomBoundarySegments(sleep[0]).some(edge=>!!overlappingBoundary(edge,p)));
  const center={x:sleep[0].x+sleep[0].w/2,y:sleep[0].y+sleep[0].h/2};
  let anchor=center;
  if(entry){
   const mid={x:(entry.a.x+entry.b.x)/2,y:(entry.a.y+entry.b.y)/2};
   const len=Math.hypot(entry.b.x-entry.a.x,entry.b.y-entry.a.y)||1;
   const nx=-(entry.b.y-entry.a.y)/len,ny=(entry.b.x-entry.a.x)/len;
   const choices=[1,-1].map(sign=>({x:mid.x+nx*sign*34,y:mid.y+ny*sign*34}));
   anchor=choices.find(p=>inside(sleep[0],p))??center;
  }
  const relocate=(p:Pt)=>inside(room,p)?{...anchor}:p;
  objective=relocate(objective);for(let i=0;i<enemies.length;i++)enemies[i]=relocate(enemies[i]);
  units.push({id:unitId,kind:'motel',roomIds:[...sleep.map(r=>r.id),bath.id]});
 }
 return {...site,rooms,walls,doors,units,objective,enemies,roomCount:rooms.filter(r=>r.kind==='room').length};
}
