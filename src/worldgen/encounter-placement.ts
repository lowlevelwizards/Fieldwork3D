import {roomContainsPoint,roomContainsRectangle} from './room-footprint.ts';
import {structureOf,PRIMARY_STRUCTURE} from './property-topology.ts';
/** Physically grounded encounter placement. Functional rooms are evaluated
 * after furnishing, rather than cloning the same few compiler anchors until
 * a crowd forms. Route checks are deferred to selected rooms (bounded on mobile).
 */
import type {Site,Room} from '../breach-site.ts';
import type {OperationKind} from '../breach-operations.ts';
import {withTemporarySiteGeometry,passable,route,pointToSegment,type Pt}
 from '../breach-core.ts';
import type {EncounterActorSpec,EncounterGroup,EncounterProfile}
  from './encounter-types.ts';
import {encounterRng} from './encounter-rng.ts';
import {clearOfInsertion,roomOccupancyCapacity} from './encounter-spawn-safety.ts';
import {tacticalDefenderRoomScore} from './tactical-room-suitability.ts';
import {rankPreparedPositions,preparedWatchHeading} from './defender-cover-positions.ts';

const dist=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
const roomOf=(site:Site,p:Pt)=>site.rooms.find(r=>r.kind==='room'&&
 roomContainsPoint(r,p));
const inside=(p:Pt,r:Room,margin=20)=>p.x>=r.x+margin&&
 p.x<=r.x+r.w-margin&&p.y>=r.y+margin&&p.y<=r.y+r.h-margin&&
 (!r.polygon||roomContainsRectangle(r,{x:p.x,y:p.y,w:0,h:0},margin));

export type PlacementResult={actors:EncounterActorSpec[];
 groups:EncounterGroup[];rejected:number;fallbacks:number};
type Anchor={room:Room;p:Pt;capacity:number;choices:Pt[]};

export function placeEncounterActors(site:Site,planned:EncounterActorSpec[],
 groups:EncounterGroup[],seed:number,
 profile:EncounterProfile='scattered',mission?:OperationKind,spread=false):PlacementResult{
 const rng=encounterRng(seed,5);
 const bounds=site.bounds??{minX:0,minY:0,maxX:640,maxY:740};
 let rejected=0,fallbacks=0;
 const staticLegal=(p:Pt,r:Room):boolean=>{
  if(!inside(p,r)||p.x<bounds.minX+18||p.y<bounds.minY+18||
    p.x>bounds.maxX-18||p.y>bounds.maxY-18||
    !clearOfInsertion(site,p))return false;
  if(site.walls.some(w=>pointToSegment(p,w)<15))return false;
  if(site.cover.some(c=>Math.abs(p.x-c.x)<c.w/2+13&&
    Math.abs(p.y-c.y)<c.h/2+13))return false;
  if(site.doors.some(d=>dist(p,{x:(d.a.x+d.b.x)/2,
    y:(d.a.y+d.b.y)/2})<38))return false;
  if(dist(p,site.objective)<38)return false;
  return true;
 };
 const localClear=(a:Pt,b:Pt,r:Room):boolean=>{
  const steps=Math.max(1,Math.ceil(dist(a,b)/8));
  for(let i=1;i<=steps;i++){
   const t=i/steps,p={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
   if(!inside(p,r,14)||
     site.walls.some(w=>pointToSegment(p,w)<13)||
     site.cover.some(c=>Math.abs(p.x-c.x)<c.w/2+12&&
       Math.abs(p.y-c.y)<c.h/2+12))return false;
  }
  return true;
 };
 const sample=(r:Room):Pt[]=>{
  const fractions=[.19,.32,.45,.55,.68,.81];
  const points=fractions.flatMap(y=>fractions.map(x=>({
   x:r.x+r.w*x,y:r.y+r.h*y,k:rng()
  })));
  const originals=site.enemies.filter(p=>roomOf(site,p)?.id===r.id)
   .map(p=>({x:p.x,y:p.y,k:-1}));
  return [...originals,...points.sort((a,b)=>a.k-b.k)]
   .map(p=>({x:p.x,y:p.y}));
 };
 // Most sites have far more usable rooms than initial architectural anchors.
 // The cap bounds room-level route checks on large mobile maps.
 const rooms=site.rooms.filter(r=>r.kind==='room')
  .map(r=>({r,k:rng()})).sort((a,b)=>a.k-b.k)
  .slice(0,22).map(x=>x.r);
 const anchors:Anchor[]=[];
 withTemporarySiteGeometry(site,()=>{
  for(const room of rooms){
   // Only the prepared encounter profile ranks cover-bearing positions.
   // All other profiles retain ordinary everyday activity placement.
   const points=profile==='prepared'?
     rankPreparedPositions(site,room,sample(room)):sample(room);
   let anchor:Pt|undefined;
   for(const p of points){
    if(!staticLegal(p,room))continue;
    if(!passable(p)){rejected++;continue;}
    // Sample all valid rooms cheaply. A* runs only for selected group homes.
    anchor=p;break;
   }
   if(!anchor)continue;
   const confirmed=anchor;
   const choices=[confirmed,...points.filter(p=>dist(p,confirmed)>18&&
     staticLegal(p,room)&&passable(p)&&localClear(confirmed,p,room))];
   anchors.push({room,p:anchor,capacity:roomOccupancyCapacity(room,site.cover),
     choices});
  }
 });
 const verified=new Map<string,boolean>();
 const routeLimit=Math.min(14,Math.max(5,Math.ceil(planned.length*1.5)));
 let routeChecks=0;
 const roomReachable=(anchor:Anchor):boolean=>{
  const known=verified.get(anchor.room.id);
  if(known!==undefined)return known;
  if(routeChecks>=routeLimit)return false;
  routeChecks++;
  const ok=withTemporarySiteGeometry(site,()=>
    !!route(site.spawn[0],anchor.p).length);
  verified.set(anchor.room.id,ok);
  return ok;
 };
 // These properties depend only on the authored room and immutable site,
 // not on which NPC group is being assigned. The original scoring recalculated
 // doorway midpoints, activity props and 2.5D defender suitability for
 // every anchor × group. Compute them once at map-build time.
 const immutableScore=new Map<string,{
   entryDist:number;nearestDoor:number;nearActivity:boolean;tactical:number
 }>();
 for(const anchor of anchors){
  let nearestDoor=Infinity;
  for(const door of site.doors){
   const dx=anchor.p.x-(door.a.x+door.b.x)/2;
   const dy=anchor.p.y-(door.a.y+door.b.y)/2;
   const range=Math.hypot(dx,dy);
   if(range<nearestDoor)nearestDoor=range;
  }
  let nearActivity=false;
  if(profile==='active')for(const o of site.cover){
   if(o.fixture&&Math.hypot(anchor.p.x-o.x,anchor.p.y-o.y)<85){
     nearActivity=true;break;
   }
  }
  immutableScore.set(anchor.room.id,{
    entryDist:dist(anchor.p,site.entrance),nearestDoor,nearActivity,
    tactical:tacticalDefenderRoomScore(anchor.room,site.cover,
      site.doors,profile,site)
  });
 }
 const placed=new Map<string,EncounterActorSpec>();
 const used=new Map<string,number>();
 const occupiedZones=new Set<string>();
 // C2 shares the existing bounded anchor and route pass. No extra grid,
 // second spawn solver or patrol/AI updates once the Session starts.
 const zoneOf=(a:Anchor)=>a.room.zoneId??a.room.id;
 const pairedProfile=profile==='clustered'||profile==='prepared';
 let keptPair=false;
 const occupiedStructures=new Set<string>();
 const multipleStructures=site.rooms.some(r=>r.structureId);
 const actorById=new Map(planned.map(actor=>[actor.id,actor]));
 const occupied:{p:Pt;roomId:string;groupId:string}[]=[];
 const eligible=(p:Pt,anchor:Anchor,groupId:string)=>{
  if(!staticLegal(p,anchor.room))return false;
  const conflicts=occupied.some(o=>{
   const separation=o.roomId!==anchor.room.id?29:
     o.groupId===groupId?43:65;
   return dist(p,o.p)<separation;
  });
  return !conflicts;
 };
 // Distribute distinct groups across different functional rooms first.
 // Members prefer their shared room but can spill to nearby free rooms.
 for(const group of groups){
  const members=group.members.map(id=>actorById.get(id))
   .filter((a):a is EncounterActorSpec=>!!a);
  if(!members.length)continue;
  const ranked=anchors.map(anchor=>{
   const count=used.get(anchor.room.id)??0;
   const roomCenter={x:anchor.room.x+anchor.room.w/2,
     y:anchor.room.y+anchor.room.h/2};
   const originalDist=dist(roomCenter,members[0].position);
   // Empty rooms win over repeated group stacks; location still varies by seed.
   // Distinct encounter shapes, but capacity, route checks, safe insertion
   // and physical body clearance below remain completely authoritative.
   const zone=zoneOf(anchor);
   const zoneOccupied=occupiedZones.has(zone);
   const {entryDist,nearestDoor,nearActivity,tactical}=
     immutableScore.get(anchor.room.id)!;
   const profileBonus=
     profile==='quiet-approach'?Math.min(90,entryDist*.24)-40:
     profile==='clustered'?(zoneOccupied?90:-20):
     profile==='active'?(nearActivity?35:-10):
     profile==='prepared'?(nearestDoor>48&&nearestDoor<130?42:0):0;
   // EQA2: existing PREPARED non-clear mission defenders should have a
   // *chance* to occupy real rooms controlling the mission objective.
   // Reward only verified, furnished and reachable candidate anchors.
   // Never shift a body, invent a guard, force a population, or weaken
   // the physical insertion, route and capacity checks below.
   // HOLD benefits most from a nearby reserve; a quiet INTEL/RESCUE
   // mission can still choose a distant watch post or have zero hostiles.
   const objectiveDist=dist(anchor.p,site.objective);
   const defendObjective=profile==='prepared'&&
     (mission==='hold'||mission==='intel'||mission==='rescue')?
     objectiveDist<=160?
       (mission==='hold'?125:95)*(1-objectiveDist/450):
       objectiveDist<=240?25:0:0;
   // A small contextual preference, never a forced minimum or new actor.
   // Keep the first group in the main building when equally suitable;
   // subsequent non-clustered groups may choose a different structure.
   const structure=structureOf(anchor.room);
   const distribution=multipleStructures?
    occupiedStructures.size===0?(structure===PRIMARY_STRUCTURE?30:0):
    profile!=='clustered'&&!occupiedStructures.has(structure)?26:0:0;
   const headroom=spread&&!zoneOccupied?70:0;
   const score=(count===0?110:-90)+headroom+distribution+
     (anchor.capacity-count)*12-Math.min(32,originalDist*.065)+
     profileBonus+defendObjective+
     tactical+
     rng()*32;
   return {anchor,score};
  }).filter(x=>(used.get(x.anchor.room.id)??0)<x.anchor.capacity)
   .sort((a,b)=>b.score-a.score);
  const home=ranked.find(item=>roomReachable(item.anchor))?.anchor;
  if(!home)break;
  const preferred=anchors.slice().sort((a,b)=>{
   if(a===home)return -1;if(b===home)return 1;
   const d1=dist(a.p,home.p),d2=dist(b.p,home.p);
   const empty1=(used.get(a.room.id)??0)===0;
   const empty2=(used.get(b.room.id)??0)===0;
   return Number(empty2)-Number(empty1)||d1-d2||
     a.room.id.localeCompare(b.room.id);
  });
  let atHome=0;
  for(const member of members){
   // Keep one authored pair on clustered/prepared maps. Other members take
   // a nearby unoccupied functional zone before sharing a home, if it fits.
   // This is a preference: physical access and actor capacity can override it.
   const pairAtHome=pairedProfile&&!keptPair&&atHome===1;
   const choices=spread&&atHome>0&&!pairAtHome?
    [...preferred.filter(a=>!occupiedZones.has(zoneOf(a))),...preferred.filter(a=>occupiedZones.has(zoneOf(a)))]:preferred;
   let accepted=false;
   for(const anchor of choices){
    if((used.get(anchor.room.id)??0)>=anchor.capacity||
       !roomReachable(anchor))continue;
    for(const p of anchor.choices){
     if(!eligible(p,anchor,group.id)){rejected++;continue;}
     placed.set(member.id,{...member,position:{...p},
       heading:profile==='prepared'?
         preparedWatchHeading(site,anchor.room,p,member.heading):
         member.heading,
       roomId:anchor.room.id,zoneId:anchor.room.zoneId??anchor.room.id});
     occupied.push({p,roomId:anchor.room.id,groupId:group.id});
     used.set(anchor.room.id,(used.get(anchor.room.id)??0)+1);
     occupiedZones.add(zoneOf(anchor));
     if(anchor===home){
      if(spread&&pairAtHome)keptPair=true;
      atHome++;
     }
     if(multipleStructures)occupiedStructures.add(structureOf(anchor.room));
     if(anchor!==home)fallbacks++;
     accepted=true;break;
    }
    if(accepted)break;
   }
   if(!accepted)fallbacks++;
  }
 }
 const actors=planned.flatMap(a=>placed.has(a.id)?[placed.get(a.id)!]:[]);
 const surviving=new Set(actors.map(a=>a.id));
 const retainedGroups=groups.map(g=>({...g,
   members:g.members.filter(id=>surviving.has(id))}))
  .filter(g=>g.members.length>0).map(g=>({...g,
   zoneId:placed.get(g.members[0])?.zoneId}));
 return {actors,groups:retainedGroups,rejected,fallbacks};
}
