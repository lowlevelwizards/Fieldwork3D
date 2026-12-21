import {alignPhysicalFacing} from './breach-facing-authority.ts';
import {sessionWorldGeometry} from './breach-world-context.ts';
/** Stage 7: all attempted/active traversal follows the same fixed-tick
 * geometry and landing reservations. Never grants physical pass-through.
 */
import {OPERATOR_RADIUS,type Pt,type Obstacle} from './breach-core.ts';
import type {Session,TeamActor} from './breach-game.ts';
import {routeWithSqueezeIntel,routeWithSqueezeWorld} from './breach-squeeze-route.ts';
import {probeWindowPortalRoute,canOpenWindowForClimb,canClimbWindow,
 crossingInterval,traversalKind,probeObstacleCrossing,preferTraversal,
 traversalRouteLength,sampleTraversal,traversalStepClear} from './breach-mantle.ts';
import {manipulateWindow,type WindowState} from './breach-windows.ts';
import {d,clone,angle,type ActorMotorHooks} from './breach-motor-contract.ts';

export function motorTraversalWorld(s:Session,a:TeamActor){
 // Only materialize this small occupancy list for an ACTIVE or contemplated
 // crossing, never as a background 60 Hz environment simulation.
 const actors:Pt[]=[];
 for(const other of s.operators){
  if(other===a||other.health<=0)continue;
  actors.push(other.p);
  if(other.traversal)actors.push(other.traversal.landing);
  else if(other.traversalPending)
   actors.push(other.traversalPending.landing);
 }
 const geometry=sessionWorldGeometry(s);
 return {cover:s.coverState,walls:geometry.walls,
   doors:s.doors,windows:s.windows,actors,canStand:geometry.passable};
}
const traversalFitness=(a:TeamActor)=>({
 pace:a.pace,injury:Math.min(3,Math.max(0,a.injuryStage)) as 0|1|2|3,
 loadFactor:1/Math.max(.55,a.loadMovementScale??1)
});
/** Exact-safe prerequisite for the costly ordinary A* + possible portal
 * A* searches. A physically eligible *known* obstacle must intersect the
 * same 170-unit probe used by probeObstacleCrossing, or a climbable window
 * must separate the actor and goal. This only rejects impossibilities:
 * all actual crossing and route tests still run unchanged afterward.
 */
export function plausibleMotorTraversal(from:Pt,goal:Pt,
 knownCover:ReadonlySet<number>,cover:readonly Obstacle[],
 windows:readonly WindowState[]):boolean{
 const span=d(from,goal);
 if(span>=20){
  const probe=span>170?{x:from.x+(goal.x-from.x)*170/span,
   y:from.y+(goal.y-from.y)*170/span}:goal;
  const minX=Math.min(from.x,probe.x),maxX=Math.max(from.x,probe.x);
  const minY=Math.min(from.y,probe.y),maxY=Math.max(from.y,probe.y);
  for(const index of knownCover){
   const obstacle=cover[index];
   if(!obstacle||
      obstacle.x-obstacle.w/2>maxX||
      obstacle.x+obstacle.w/2<minX||
      obstacle.y-obstacle.h/2>maxY||
      obstacle.y+obstacle.h/2<minY)continue;
   // Exact-safe AABB rejection before the material/geometry classifier;
   // full crossingInterval still validates every potentially intersecting
   // candidate, including all locally visible cover.
   const kind=traversalKind(obstacle);
   if(kind&&kind!=='step'&&crossingInterval(from,probe,obstacle))
    return true;
  }
 }
 for(const pane of windows){
  if(!canClimbWindow(pane)&&!canOpenWindowForClimb(pane))continue;
  const fromSide=pane.vertical?from.x-pane.x:from.y-pane.y;
  const toSide=pane.vertical?goal.x-pane.x:goal.y-pane.y;
  if(fromSide*toSide<0&&Math.abs(fromSide)>=1&&
     Math.abs(toSide)>=1)return true;
 }
 return false;
}
/** This is a transient motor decision; it does not alter an authored order.
 * Only a known, individually climbable obstacle can win over a longer walk.
 */
function desiredTraverse(s:Session,a:TeamActor,goal:Pt){
 // Most moves cross no vaultable objects or window portal. Avoid a full
 // known-world A* route solely to discover that nothing can be traversed.
 if(!plausibleMotorTraversal(a.p,goal,s.intel.cover,
    s.coverState,s.windows))return null;
 const world=motorTraversalWorld(s,a);
 const fit=traversalFitness(a);
 const ordinary=routeWithSqueezeIntel(s.intel,a.p,goal);
 // Maps without a real pane must never pay for a portal-route probe.
 // The ordinary motor and obstacle crossing remain exactly authoritative.
 const portal=world.windows.length?probeWindowPortalRoute(a.p,goal,{
   ...world,
   windows:world.windows.map(w=>
     canOpenWindowForClimb(w)?{...w,open:true}:w)
 },(from,to)=>routeWithSqueezeWorld(from,to,s.doors,sessionWorldGeometry(s)),fit):null;
 if(portal&&s.intel.cover.has(portal.crossing.obstacleIndex)&&
     (!ordinary.length||portal.duration+.12<
      traversalRouteLength(a.p,ordinary)/53))
   return {op:portal.crossing,approachPath:portal.approachPath};
 // A distant waypoint is not an invalid vault intention. Probe the first
 // nearby obstacle on the authored direction, then keep the original goal.
 const span=d(a.p,goal);
 const probe=span>170?{x:a.p.x+(goal.x-a.p.x)*170/span,
   y:a.p.y+(goal.y-a.p.y)*170/span}:goal;
 const candidate=probeObstacleCrossing(a.p,probe,world,fit);
 const op=candidate?{...candidate,destination:clone(goal)}:null;
 if(!op||!s.intel.cover.has(op.obstacleIndex)||
    !preferTraversal(a.p,goal,op,ordinary))return null;
 const approachPath=routeWithSqueezeWorld(a.p,op.approach,s.doors,sessionWorldGeometry(s));
 return approachPath.length?{op,approachPath}:
   d(a.p,op.approach)<3?{op,approachPath:[op.approach]}:null;
}
export function advanceMotorTraversal(a:TeamActor,s:Session,dt:number,hooks:ActorMotorHooks):boolean{
 const op=a.traversal;
 if(!op)return false;
 if(a.traversalRetreating&&a.traversalElapsed<=0){
   // Back on verified ground: keep the original MOVE order, then replan.
   a.traversal=null;a.traversalRetreating=false;
   a.traversalElevation=0;a.nav=[];a.velocity=0;
   a.lastTraversalAt=s.seconds;
   a.retryRouteAt=s.seconds+.65;
   a.blockedTime=0;
   if(a.side==='blue')hooks.notify(s,a.name+' TRAVERSAL BLOCKED · REPLANNING');
   return true;
 }
 if(!a.traversalRetreating&&a.traversalElapsed>=op.duration){
   if(op.windowId)hooks.battleEvent(s,'interaction',a,a.p,
     a.name+' TRAVERSED WINDOW',{action:'window-traverse',objectId:op.windowId});
   // The final full-body landing was committed on the preceding tick.
   a.traversal=null;a.traversalElevation=0;a.nav=[];
   a.traversalRetreating=false;
   a.retryRouteAt=0;a.blockedTime=0;return true;
 }
 // An occupied landing or a changed door/obstacle stops the climb. After
 // half a second without forward progress, retrace the *same continuous
 // trajectory* instead of hanging in place or teleporting to the floor.
 if(a.blockedTime>.48)a.traversalRetreating=true;
 // Maintain the verified crossing axis; never snap the body at takeoff.
 if(!alignPhysicalFacing(a,angle(op.approach,op.landing),dt)){a.velocity=0;return true;}
 const nextElapsed=a.traversalRetreating?
   Math.max(0,a.traversalElapsed-dt*1.15):
   Math.min(op.duration,a.traversalElapsed+dt);
 const frame=sampleTraversal(op,nextElapsed);
 if(!traversalStepClear(a.p,frame.p,op,motorTraversalWorld(s,a))){
   a.velocity=0;a.blockedTime+=dt;
   a.lastBlocker='furniture';
   return true;
 }
 const old=clone(a.p);a.priorP=old;
 a.p=clone(frame.p);a.traversalElapsed=nextElapsed;
 a.traversalElevation=frame.elevation;
 a.velocity=d(old,a.p)/Math.max(dt,.0001);
 a.blockedTime=0;a.lastBlocker='clear';a.squeeze=false;
 return true;
}

/** Runs before route construction. Return true only when this tick was
 * consumed by a pending launch, window interaction or rejected landing. */
export function prepareMotorTraversal(
 a:TeamActor,p:Pt,dt:number,s:Session,hooks:ActorMotorHooks):boolean{
  if(a.traversalPending&&d(a.p,a.traversalPending.approach)<3.3){
    const planned=a.traversalPending;
    if(planned.windowId){
      const pane=s.windows.find(w=>w.id===planned.windowId);
      if(!pane){a.traversalPending=null;a.nav=[];return true;}
      if(canOpenWindowForClimb(pane)){
        // A closed standard sash is an interaction, not an impossible
        // crossing. Pause at full-body clearance before opening it.
        a.velocity=0;a.actionTimer+=dt;
        if(a.actionTimer<.36)return true;
        a.actionTimer=0;
        if(manipulateWindow(pane,'open')){
          s.objectRevision++;
          hooks.hear(s,{x:pane.x,y:pane.y},85,'window');
          hooks.notify(s,a.name+' OPENED WINDOW',{action:'window-open',p:{x:pane.x,y:pane.y}});
          hooks.battleEvent(s,'interaction',a,{x:pane.x,y:pane.y},a.name+' OPENED WINDOW',
            {action:'window-open',objectId:pane.id});
        }
        return true;
      }
      if(!pane.open&&!pane.shattered){
        a.traversalPending=null;a.nav=[];a.actionTimer=0;
        a.lastTraversalAt=s.seconds;return true;
      }
    }
    const world=motorTraversalWorld(s,a);
    // Validate the LOCAL aperture, not the distant waypoint.
    // Window probes intentionally reject spans greater than 180 units.
    // The initial probe already selected an eligible obstacle and landing.
    // At takeoff, revalidate that exact crossing against CURRENT geometry,
    // pane state and all landing occupants. Re-probing from the approach
    // toward the distant authored goal can fail solely due to a changed
    // ray length and lose otherwise reliable vaults.
    const landingClear=!world.actors.some(position=>
      d(position,planned.landing)<OPERATOR_RADIUS*2+3);
    const verified=d(planned.approach,a.p)<4&&landingClear&&
      traversalStepClear(a.p,planned.landing,planned,world);
    if(verified){
      if(!alignPhysicalFacing(a,angle(a.p,planned.landing),dt)){a.velocity=0;return true;}
      a.traversal={...planned,approach:clone(a.p)};
      a.traversalElapsed=0;a.traversalElevation=0;
      a.traversalRetreating=false;
      a.traversalPending=null;a.nav=[];a.velocity=0;
      a.blockedTime=0;a.lastTraversalAt=s.seconds;
      return true;
    }
    a.traversalPending=null;a.nav=[];a.lastTraversalAt=s.seconds;
    a.retryRouteAt=s.seconds+.30;
    return true;
  }
  if(!a.nav.length&&!a.traversalPending&&a.side==='blue'&&
     a.plan[0]?.kind==='move'&&
     s.seconds-a.lastTraversalAt>.55){
    const candidate=desiredTraverse(s,a,p);
    if(candidate){
      a.traversalPending=candidate.op;
      a.nav=candidate.approachPath;
      a.retryRouteAt=0;a.recoveryAttempts=0;
    }
  }

 return false;
}
