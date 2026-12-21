import type {SessionWorldGeometry} from './breach-world-context.ts';
/** Normal routes win when available. Narrow fallback remains constrained
 * by the known map: never reveal hidden walls or furniture while planning. */
import {type Pt,route,routeExtendedPortalRecovery,routeColdFineGrid,
 passable,type Door,OPERATOR_RADIUS,
  pointToSegment,doorLeafSegment} from './breach-core.ts';
import {canAutoOpenEnRoute} from './breach-door.ts';
import {type IntelState,intelPassable,routeWithIntel} from './breach-intel.ts';
import {profileSamples,squeezeFacing,sweptProfileClear,sweptBodyClear,SQUEEZE_RADIUS}
  from './breach-navigation.ts';
import {localDetour} from './breach-cooperation.ts';
import {fullBodyMotorRouteClear} from './breach-recovery-route-validation.ts';

const narrowPassable=(at:Pt,canStand:(p:Pt,r:number)=>boolean)=>
  canStand(at,SQUEEZE_RADIUS);
/** Preview a real, oriented continuous squeeze through a visible gap.
 * A shorter squeeze can beat a long normal detour; it isn't only a fallback
 * after every other path has failed. Still checks every torso sample.
 */
function directSqueeze(from:Pt,to:Pt,
  canStand:(p:Pt,r:number)=>boolean):boolean{
 const length=Math.hypot(to.x-from.x,to.y-from.y);
 if(length<20||length>310||!canStand(to,SQUEEZE_RADIUS))return false;
 const angle=squeezeFacing(Math.atan2(to.y-from.y,to.x-from.x));
 const steps=Math.max(1,Math.ceil(length/2.4));
 for(let i=0;i<=steps;i++){
   const t=i/steps,at={x:from.x+(to.x-from.x)*t,
     y:from.y+(to.y-from.y)*t};
   if(!profileSamples(at,angle,'squeeze').every(sample=>
     canStand(sample.position,sample.radius)))return false;
 }
 return true;
}
const courseLength=(from:Pt,points:readonly Pt[])=>{
 let length=0,prev=from;
 for(const p of points){length+=Math.hypot(p.x-prev.x,p.y-prev.y);prev=p;}
 return length;
};

/** Extra breathing room is a preference, NEVER extra collision clearance.
 * It keeps the operator off furniture edges, where the body may technically
 * fit but the shoulders and gun would scrape or short-stock. */
export const COMFORT_RADIUS=OPERATOR_RADIUS+5;
const routeSwept=(from:Pt,path:readonly Pt[],
 canTraverse:(a:Pt,b:Pt)=>boolean):boolean=>{
 let previous=from;
 for(const point of path){
   if(!canTraverse(previous,point))return false;
   previous=point;
 }
 return true;
};
/** No extra A* for a clear normal route. Only search a roomier lane when
 * the ordinary route brushes known geometry; reject gross detours. */
function preferRoomyPath(from:Pt,to:Pt,ordinary:readonly Pt[],
 canStand:(p:Pt,r:number)=>boolean,
 canSweep:(a:Pt,b:Pt,r:number)=>boolean):Pt[]{
 const normal=smoothTraversalRoute(from,ordinary,
   (a,b)=>canSweep(a,b,OPERATOR_RADIUS));
 if(!canStand(from,COMFORT_RADIUS)||!canStand(to,COMFORT_RADIUS)||
    routeSwept(from,normal,(a,b)=>canSweep(a,b,COMFORT_RADIUS)))
   return normal;
 const roomy=route(from,to,p=>canStand(p,COMFORT_RADIUS));
 if(!roomy.length||courseLength(from,roomy)>
    courseLength(from,ordinary)*1.20+14)return normal;
 const smoothed=smoothTraversalRoute(from,roomy,
   (a,b)=>canSweep(a,b,COMFORT_RADIUS));
 return routeSwept(from,smoothed,
   (a,b)=>canSweep(a,b,COMFORT_RADIUS))?smoothed:normal;
}
/** Eliminate short grid zigzags only when the entire skipped body sweep
 * is lawful. Keep a tiny lookahead: this is motor smoothing, not a shortcut
 * through hidden geometry, a new authored waypoint, or a search expansion.
 */
export function smoothTraversalRoute(from:Pt,path:readonly Pt[],
 canTraverse:(a:Pt,b:Pt)=>boolean,maxSkip=4):Pt[]{
 if(path.length<2)return path.map(p=>({...p}));
 const result:Pt[]=[];
 let current=from;
 for(let i=0;i<path.length;){
  let chosen=i;
  for(let j=Math.min(path.length-1,i+Math.max(0,maxSkip));j>i;j--){
   if(canTraverse(current,path[j])){chosen=j;break;}
  }
  result.push({...path[chosen]});
  current=path[chosen];
  i=chosen+1;
 }
 return result;
}
/** The briefed path may use only its own known collision geometry. */
function intelSweep(from:Pt,to:Pt,
 canStand:(p:Pt,r:number)=>boolean,radius=OPERATOR_RADIUS){
 const length=Math.hypot(to.x-from.x,to.y-from.y);
 const steps=Math.max(1,Math.ceil(length/2.5));
 for(let i=1;i<=steps;i++){
  const t=i/steps;
  if(!canStand({x:from.x+(to.x-from.x)*t,
    y:from.y+(to.y-from.y)*t},radius))return false;
 }
 return true;
}

function narrowRoute(from:Pt,to:Pt,
  canStand:(p:Pt,r:number)=>boolean):Pt[]{
  if(!narrowPassable(to,canStand))return [];
  const course=route(from,to,p=>narrowPassable(p,canStand));
  let prior=from;
  for(const point of course){
    const direction=Math.atan2(point.y-prior.y,point.x-prior.x);
    const angle=squeezeFacing(direction);
    const length=Math.hypot(point.x-prior.x,point.y-prior.y);
    const samples=Math.max(1,Math.ceil(length/2.5));
    for(let step=1;step<=samples;step++){
      const t=step/samples;
      const at={x:prior.x+(point.x-prior.x)*t,
        y:prior.y+(point.y-prior.y)*t};
      if(!profileSamples(at,angle,'squeeze').every(sample=>
        canStand(sample.position,sample.radius)))return [];
    }
    prior=point;
  }
  return course;
}
/** Planning preview can pass its already-computed normal result. This
 * avoids a second identical normal A* when only the narrow fallback is
 * needed; the authoritative motor keeps the established normal-first rule.
 */
export function routeWithSqueezeIntel(intel:IntelState,from:Pt,to:Pt,
 knownNormal?:readonly Pt[]):Pt[]{
 const canStand=(p:Pt,r:number)=>intelPassable(p,intel,r);
 const standard=knownNormal??routeWithIntel(intel,from,to);
 // A normal-body path always wins, even when the narrow shortcut is
 // shorter. Favor a few units of breathing room when it costs little.
 if(standard.length)return preferRoomyPath(from,to,standard,canStand,
   (a,b,r)=>intelSweep(a,b,canStand,r));
 // Only a genuinely inaccessible normal route may ask for narrow shoulders.
 return directSqueeze(from,to,canStand)?[{...to}]:
   narrowRoute(from,to,canStand);
}
/** Collision-truth replan after contact or a known obstruction.
 * Open door leaves use the same rule as the ordinary motor. */
/** Precompute the *current* physical leaf segments for one synchronous
 * world-route search. A route never advances a hinge or simulation tick;
 * the next route constructs a fresh snapshot. Broadphase rejection is only
 * AABB: every possible contact still gets exact pointToSegment clearance. */
const worldCanStand=(doors:Door[],world?:SessionWorldGeometry,
  portalMode=false)=>{
  // Build only one route-local leaf snapshot; the former filter+map
  // allocated a second door array for every A* recovery query.
  const leaves:{
    leaf:ReturnType<typeof doorLeafSegment>;
    minX:number;maxX:number;minY:number;maxY:number
  }[]=[];
  for(const d of doors){
    if(!(d.open&&(d.openFraction??0)>=.72||
      portalMode&&(d.locked||d.jammed||d.wedged||!!d.heldBy)))continue;
    const leaf=doorLeafSegment(d);
    leaves.push({leaf,minX:Math.min(leaf.a.x,leaf.b.x),
      maxX:Math.max(leaf.a.x,leaf.b.x),
      minY:Math.min(leaf.a.y,leaf.b.y),
      maxY:Math.max(leaf.a.y,leaf.b.y)});
  }
  return (p:Pt,r:number):boolean=>{
    if(!(world?world.passable(p,r):passable(p,r)))return false;
    const reach=r+1;
    for(const {leaf,minX,maxX,minY,maxY} of leaves){
      if(p.x<minX-reach||p.x>maxX+reach||
         p.y<minY-reach||p.y>maxY+reach)continue;
      if(pointToSegment(p,leaf)<reach)return false;
    }
    return true;
  };
};
/** E3.A1: exact per-query passability memo for physically identical probes.
 * No actor, world or door state is retained after the synchronous call.
 * Key contains the precise coordinates AND profile radius; a narrow fit
 * never becomes evidence that the full operator body can pass. */
export function memoizeExactRoutePassability(
 actual:(point:Pt,radius:number)=>boolean
):(point:Pt,radius:number)=>boolean{
 const passes=new Map<number,Map<string,boolean>>();
 return (point:Pt,radius:number):boolean=>{
  let atRadius=passes.get(radius);
  if(!atRadius){atRadius=new Map();passes.set(radius,atRadius);}
  const key=point.x+','+point.y;
  const saved=atRadius.get(key);
  if(saved!==undefined)return saved;
  const result=actual(point,radius);
  atRadius.set(key,result);
  return result;
 };
}

/** For motor recovery: a true full-body detour, never a narrow fallback.
 * Its result is transient navigation, not an authored path change. */
export function routeWithNormalWorld(from:Pt,to:Pt,doors:Door[],
 world?:SessionWorldGeometry,
 sharedCanStand?:(point:Pt,radius:number)=>boolean):Pt[]{
 const canStand=sharedCanStand??memoizeExactRoutePassability(
  worldCanStand(doors,world));
 if(!canStand(to,OPERATOR_RADIUS))return [];
 const physical=(a:Pt,b:Pt)=>sweptProfileClear(a,b,doors,0,'normal',world);
 const standard=route(from,to,p=>canStand(p,OPERATOR_RADIUS));
 if(standard.length&&routeSwept(from,standard,physical))
   return preferRoomyPath(from,to,standard,canStand,
     (a,b,r)=>intelSweep(a,b,canStand,r)&&physical(a,b));
 // An 8-unit grid may legally visit each cell but cut a solid corner
 // between cells. Do not mistake that coarse-grid miss for a genuinely
 // narrow corridor: first try a padded route, then one safe lateral step.
 const padded=route(from,to,p=>canStand(p,COMFORT_RADIUS));
 if(padded.length&&routeSwept(from,padded,physical))
   return smoothTraversalRoute(from,padded,physical);
 // At a furniture corner a diagonal micro-step may be unsafe even when
 // coarse 4-unit collision samples pass. Favor a short SIDE step before
 // moving ahead: it lets the full shoulders clear the prop without an
 // artificial short-stock / squeeze transition. Fine sweep only the small
 // number of local proposals, not the whole A* grid each tick.
 const fineSweep=(a:Pt,b:Pt)=>{
   if(!physical(a,b))return false;
   const steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/1.25));
   for(let i=1;i<=steps;i++){
     const t=i/steps;
     if(!canStand({x:a.x+(b.x-a.x)*t,
       y:a.y+(b.y-a.y)*t},OPERATOR_RADIUS))return false;
   }
   return true;
 };
 const travel=Math.atan2(to.y-from.y,to.x-from.x);
 const side={x:-Math.sin(travel),y:Math.cos(travel)};
 for(const offset of [8,12,18,26]){
   for(const sign of [1,-1]){
     const lateral={x:from.x+side.x*offset*sign,
       y:from.y+side.y*offset*sign};
     if(canStand(lateral,OPERATOR_RADIUS)&&
        fineSweep(from,lateral)&&fineSweep(lateral,to))
       return [lateral,{...to}];
   }
 }
 const relief=localDetour(from,to,doors,[],8,world);
 if(!relief||!fineSweep(from,relief))return [];
 if(fineSweep(relief,to))return [relief,{...to}];
 const tail=route(relief,to,p=>canStand(p,OPERATOR_RADIUS));
 if(!tail.length||!routeSwept(relief,tail,fineSweep))return [];
 return [relief,...smoothTraversalRoute(relief,tail,physical)];
}
/** D3.4: locally reconnect a displaced body to the SAME existing
 * transient waypoint. This is called only on the motor's already
 * rate-limited sustained WALL/FURNITURE replan, never during a normal tick.
 * A legal full-body connector can be added in front of the remaining
 * transient route; the authored PlanNode and intended door sequence stay.
 * No world-state change, independent movement rule, or collision override.
 */
export function repairBlockedTransientWorldLeg(from:Pt,next:Pt,
 remaining:readonly Pt[],doors:Door[],world?:SessionWorldGeometry):Pt[]{
 const span=Math.hypot(from.x-next.x,from.y-next.y);
 if(span<4||span>64||sweptBodyClear(from,next,doors,OPERATOR_RADIUS,world))
   return [];
 const connector=routeWithNormalWorld(from,next,doors,world);
 if(!connector.length||courseLength(from,connector)>span*2.5+20||
    !fullBodyMotorRouteClear(from,connector,
      (a,b)=>sweptBodyClear(a,b,doors,OPERATOR_RADIUS,world),
      span*2.5+20))
   return [];
 return [...connector,...remaining.map(p=>({...p}))];
}
/** At a grazing prop edge, the coarse A* start cell can be blocked even
 * though the actor itself has a perfectly legal full-size sidestep. Search a
 * few short, swept local escapes before authorizing a squeeze. Each recovery
 * then rejoins a real normal-body route; no waypoint/goal is modified.
 * Bounded to avoid route-search spikes in genuine narrow corridors. */

/** D3.3: after an *actual physical collision* defeats world-truth routing,
 * a closed but operable door is a future portal, never current free space.
 * Search the SAME bounded 8-unit A* once with only those portals hypothesized,
 * then retain the collision-clear prefix and at most ONE door-contact leg.
 * Existing handle, hinge, queue and swept-body motor decide if it opens.
 * This function never moves an actor, learns hidden intel, or rewrites plans.
 */
export function routeToNextOperableDoor(
 from:Pt,to:Pt,doors:Door[],world?:SessionWorldGeometry,
 allowColdFineFallback=false
):Pt[]{
 if(!doors.some(d=>!d.locked&&!d.jammed&&!d.wedged&&!d.heldBy&&
    (d.openFraction??(d.open?1:0))<.72))return [];
 const canStand=memoizeExactRoutePassability(worldCanStand(doors,world,true));
 if(!canStand(from,OPERATOR_RADIUS)||!canStand(to,OPERATOR_RADIUS))
   return [];
 // Unlike a blind local shimmy, this candidate must have an actual
 // connected world route under the hypothetical future door states.
 // A distant alternate portal can lie outside the ordinary local
 // 8-unit fallback corridor; this cold, bounded search has no padding.
 // Start-anchor repair is scoped to this cold recovery request.
 const canStandNormally=(p:Pt)=>canStand(p,OPERATOR_RADIUS);
 const proposal=routeExtendedPortalRecovery(from,to,canStandNormally);
 // Only the existing backed-off, route-empty recovery may request
 // a fine fallback. The same first-contact swept certificate below
 // still decides whether any proposal can be used.
 if(!proposal.length&&allowColdFineFallback){
   proposal.push(...routeColdFineGrid(from,to,canStandNormally));
 }
 if(!proposal.length)return [];
 const prefix:Pt[]=[];
 let previous=from;
 for(const next of proposal){
   if(sweptBodyClear(previous,next,doors,OPERATOR_RADIUS,world)){
     prefix.push({...next});previous=next;continue;
   }
   // Locate FIRST actual leaf contact along the proposed segment.
   // A distant door must be reached by ordinary, physically swept motor
   // footsteps; it is not opened or declared clear from here.
   const span=Math.hypot(next.x-previous.x,next.y-previous.y);
   const count=Math.max(1,Math.ceil(span/2));
   for(let sample=1;sample<=count;sample++){
     const t=sample/count;
     const p={x:previous.x+(next.x-previous.x)*t,
       y:previous.y+(next.y-previous.y)*t};
     if(!(world?world.passable(p,OPERATOR_RADIUS):passable(p,OPERATOR_RADIUS)))
       return [];
     for(const door of doors){
       if(pointToSegment(p,doorLeafSegment(door))>=OPERATOR_RADIUS+1)
         continue;
       if(door.locked||door.jammed||door.wedged||door.heldBy||
         !canAutoOpenEnRoute({kind:'move'},door.id))return [];
       if((door.openFraction??(door.open?1:0))>=.72)return [];
       // The coarse A* may compress several closed portals into one
       // long segment. Stop just BEYOND the FIRST contact, not at the
       // remote goal or the second door. The ordinary motor will approach
       // this local contact, operate the real leaf and replan later.
       const beyond=Math.min(1,t+(OPERATOR_RADIUS*2+4)/Math.max(1,span));
       const stage={x:previous.x+(next.x-previous.x)*beyond,
         y:previous.y+(next.y-previous.y)*beyond};
       if(!sweptBodyClear(previous,stage,
          doors.filter(other=>other!==door),OPERATOR_RADIUS,world))
         return [];
       return [...prefix,stage];
     }
   }
   return [];
 }
 // A hypothetical door-free path that contains no actual portal contact
 // is not a reason to replace the regular world route.
 return [];
}

export function recoverNormalLane(from:Pt,to:Pt,doors:Door[],world?:SessionWorldGeometry):Pt[]{
 // A single blocked collision can try up to thirteen full-grid A* routes.
 // Adjacent escape probes repeat many identical geometry/door tests.
 // Share only exact point+radius answers for THIS synchronous search;
 // nothing survives a door swing, cover mutation, simulation tick or replay.
 // This is an exact predicate memo, not a relaxed body/collision shortcut.
 const sharedCanStand=memoizeExactRoutePassability(worldCanStand(doors,world));
 // Every normal-world route begins with the identical full-radius goal
 // predicate. When the goal itself is blocked, *all* twelve escape-route
 // attempts must fail too. Preserve that result without launching A*.
 if(!sharedCanStand(to,OPERATOR_RADIUS))return [];
 const direct=routeWithNormalWorld(from,to,doors,world,sharedCanStand);
 if(direct.length)return direct;
 const dist=Math.hypot(to.x-from.x,to.y-from.y);
 if(dist<12)return [];
 const fx=(to.x-from.x)/dist,fy=(to.y-from.y)/dist;
 const sx=-fy,sy=fx;
 // Sideways first, then a modest retreat if the shoulder is at a corner.
 // Maximum twelve route probes; direct sweep gates reject most immediately.
 for(const lateral of [16,28,40]){
   for(const back of [0,12]){
     for(const sign of [1,-1]){
       const escape={x:from.x+sx*lateral*sign-fx*back,
         y:from.y+sy*lateral*sign-fy*back};
       if(!sweptProfileClear(from,escape,doors,0,'normal',world))continue;
       const onward=routeWithNormalWorld(escape,to,doors,world,sharedCanStand);
       if(!onward.length)continue;
       if(Math.hypot(escape.x-from.x,escape.y-from.y)+
          courseLength(escape,onward)>dist*1.75+40)continue;
       return [escape,...onward];
     }
   }
 }
 return [];
}
export function routeWithSqueezeWorld(from:Pt,to:Pt,doors:Door[],world?:SessionWorldGeometry):Pt[]{
 // Open hinged leaves are pushable; ordinary motion must remain eligible.
 // Reuse one immutable synchronous leaf/passability snapshot for both
 // normal and narrow passes. No cross-tick caching of moving hinges.
 const canStand=memoizeExactRoutePassability(worldCanStand(doors,world));
 const normal=routeWithNormalWorld(from,to,doors,world,canStand);
 if(normal.length)return normal;
 const narrow=narrowRoute(from,to,canStand);
 let previous=from;
 for(const point of narrow){
   const heading=squeezeFacing(Math.atan2(
     point.y-previous.y,point.x-previous.x));
   if(!sweptProfileClear(previous,point,doors,heading,'squeeze',world))
     return [];
   previous=point;
 }
 return narrow;
}

/** D3.26E/F: COLD-only finer world-route feasibility. The fine grid
 * itself is not physical authority; each leg, including the START and
 * the final exact authored GO, must pass full-body 0.3-unit motor sweeps.
 * Split long straight edges into ordinary transient motor waypoints.
 * Offline audits inspect it; D3.26F allows only a rate-limited failed\n * motor to adopt the fully verified transient route without moving the actor. 
 */
export function coldFineMotorWorldRoute(from:Pt,to:Pt,doors:Door[],
 world?:SessionWorldGeometry):Pt[]{
 const canStand=memoizeExactRoutePassability(worldCanStand(doors,world));
 if(!canStand(from,OPERATOR_RADIUS)||!canStand(to,OPERATOR_RADIUS))
   return [];
 const coarse=routeColdFineGrid(from,to,
   point=>canStand(point,OPERATOR_RADIUS));
 if(!coarse.length||Math.hypot(
   coarse.at(-1)!.x-to.x,coarse.at(-1)!.y-to.y)>.05)return [];
 const broken:Pt[]=[];
 let at=from;
 for(const point of coarse){
  const length=Math.hypot(point.x-at.x,point.y-at.y);
  const steps=Math.max(1,Math.ceil(length/96));
  for(let i=1;i<=steps;i++){
   const t=i/steps;
   broken.push({x:at.x+(point.x-at.x)*t,
     y:at.y+(point.y-at.y)*t});
  }
  at=point;
  if(broken.length>80)return [];
 }
 const sweep=(a:Pt,b:Pt)=>
  sweptBodyClear(a,b,doors,OPERATOR_RADIUS,world);
 const maxTravel=Math.hypot(from.x-to.x,from.y-to.y)*3+150;
 return fullBodyMotorRouteClear(from,broken,sweep,maxTravel)?broken:[];
}
