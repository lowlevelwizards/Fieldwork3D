import type {SessionWorldGeometry} from './breach-world-context.ts';
/** Deterministic actor body clearance and swept collision.
 * An OPENING door is a pushable obstacle, not a rigid wall. A closed leaf
 * still blocks entry, but an actor already inside its capsule may escape.
 * Static walls and cover remain unconditionally solid. */
import {passable,pointToSegment,doorLeafSegment,WALLS,COVER,segmentsCross,
  OPERATOR_RADIUS,type Door,type Pt,type Segment,type Obstacle} from './breach-core.ts';
import {isFootstepObstacle} from './breach-traversal-surfaces.ts';
import {BOOT_LENGTH,BOOT_WIDTH,BOOT_FOREFOOT_OFFSET} from './breach-gait-geometry.ts';
import {angleDifference} from './breach-foot-yaw.ts';
const distance=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
const leafGap=(p:Pt,d:Door)=>pointToSegment(p,doorLeafSegment(d));
/** Exact swept collision still decides every contact. This conservative
 * broadphase skips only leaf segments entirely outside the sweep's expanded
 * axis-aligned bounds. The leaf is sampled once per query; no persistent door
 * cache can survive a hinge change or a replay seek. */
type SweptLeaf={door:Door;leaf:ReturnType<typeof doorLeafSegment>};
function doorsNearSweep(from:Pt,to:Pt,doors:readonly Door[],reach:number):SweptLeaf[]{
 const minX=Math.min(from.x,to.x)-reach,maxX=Math.max(from.x,to.x)+reach;
 const minY=Math.min(from.y,to.y)-reach,maxY=Math.max(from.y,to.y)+reach;
 const candidates:SweptLeaf[]=[];
 for(const door of doors){
  const leaf=doorLeafSegment(door);
  if(Math.max(leaf.a.x,leaf.b.x)>=minX&&
     Math.min(leaf.a.x,leaf.b.x)<=maxX&&
     Math.max(leaf.a.y,leaf.b.y)>=minY&&
     Math.min(leaf.a.y,leaf.b.y)<=maxY)candidates.push({door,leaf});
 }
 return candidates;
}
/** Open leaves are still solid. The door motor can swing them out of the
 * way, but a body cannot ghost through a panel at an intermediate angle. */
export function bodyClear(p:Pt,doors:Door[],radius=OPERATOR_RADIUS,world?:SessionWorldGeometry){
  if(!(world?world.passable(p,radius):passable(p,radius)))return false;
  return !doors.some(door=>leafGap(p,door)<radius+1);
}
export function sweptBodyClear(from:Pt,to:Pt,doors:readonly Door[],
  radius=OPERATOR_RADIUS,world?:SessionWorldGeometry){
  const length=distance(from,to);
  const steps=Math.max(1,Math.ceil(length/4));
  const candidates=doorsNearSweep(from,to,doors,radius+1);
  // D3.12A: only the moving leaf position matters, sampled once per
  // query. Cache the start-to-leaf gap on that transient candidate,
  // rather than recalculating it for every overlapping sweep sample
  // and searching a second trapped-doors array. Never persist between
  // ticks: actual door angles and replay states remain authoritative.
  const initialGaps=candidates.map(item=>pointToSegment(from,item.leaf));
  const releaseProgress=Math.min(.04,length*.04);
  for(let i=1;i<=steps;i++){
    const f=i/steps;
    const at={x:from.x+(to.x-from.x)*f,
      y:from.y+(to.y-from.y)*f};
    if(!(world?world.passable(at,radius):passable(at,radius)))return false;
    for(let j=0;j<candidates.length;j++){
      const gap=pointToSegment(at,candidates[j].leaf);
      if(gap>=radius+1)continue;
      const initial=initialGaps[j];
      // A leaf can close into an actor. Permit movement away from it;
      // never allow a new intrusion or movement deeper into overlap.
      if(initial>=radius+1||gap+1e-5<initial)return false;
      // An embedded body must actually move OUT of the leaf, not travel
      // parallel through its interior at the same penetration depth.
      if(i===steps&&gap<initial+releaseProgress)return false;
    }
  }
  return true;
}

/** Slowly free a body if a hinged leaf left it intersecting the
 * panel, including after it has CLOSED. Search only short, physically swept
 * movements *away* from the overlap. No teleportation, new wall
 * penetration, or opposing-actor push. Authored orders remain intact.
 */
export function escapeOpenDoorOverlap(from:Pt,goal:Pt,doors:Door[],
  maxStep=1.5,world?:SessionWorldGeometry):Pt|null{
  const trapped=doors.filter(door=>
    door.kind!=='sliding'&&door.kind!=='shutter'&&
    leafGap(from,door)<OPERATOR_RADIUS+1-.01);
  if(!trapped.length)return null;
  const goalDirection=Math.atan2(goal.y-from.y,goal.x-from.x);
  // Prefer moving toward the authored goal if it can also CLEAR the panel.
  // Fall back to either normal, an edgeward slide, or a backward step when
  // the direct move would deepen the overlap.
  const angles=[goalDirection,...Array.from({length:16},(_,i)=>i*Math.PI/8)];
  let best:Pt|null=null,bestScore=-Infinity;
  const step=Math.max(.1,Math.min(1.5,maxStep));
  for(const heading of angles){
    const candidate={x:from.x+Math.cos(heading)*step,
      y:from.y+Math.sin(heading)*step};
    if(!sweptBodyClear(from,candidate,doors,OPERATOR_RADIUS,world))continue;
    const gains=trapped.map(door=>leafGap(candidate,door)-leafGap(from,door));
    if(gains.some(gain=>gain<-.001))continue;
    const gain=Math.min(...gains);
    if(gain<.04)continue;
    const towardGoal=(goal.x-from.x)*(candidate.x-from.x)+
      (goal.y-from.y)*(candidate.y-from.y);
    const score=gain*10+
      towardGoal/(Math.max(1,distance(from,goal))*step)*.85;
    if(score>bestScore){bestScore=score;best=candidate;}
  }
  return best;
}

/** Foot contacts have independent geometry from actor capsule traffic.
 * Even a pushable open door cannot accept a planted foot inside its leaf.
 * This is presentation only; it never changes the authoritative route. */
export function footAnchorClear(p:Pt,doors:readonly Door[],world?:SessionWorldGeometry):boolean{
  return (world?world.passable(p,2.25):passable(p,2.25))&&!doors.some(door=>
    pointToSegment(p,doorLeafSegment(door))<3.3);
}
/** A foot cannot stay planted across a wall or swing through a door
 * just because its endpoint is on valid floor. */
export function footAnchorReachable(from:Pt,p:Pt,
  doors:readonly Door[],world?:SessionWorldGeometry):boolean{
  if(!footAnchorClear(p,doors,world))return false;
  const link={a:from,b:p};
  return !(world?.walls??WALLS).some(w=>segmentsCross(link,w))&&
    !doors.some(door=>segmentsCross(link,doorLeafSegment(door)));
}

/** Closed segment versus an oriented boot rectangle, in its local frame. */
function bootSegmentOverlap(center:Pt,c:number,s:number,hx:number,hy:number,wall:Segment){
 const ax=(wall.a.x-center.x)*c+(wall.a.y-center.y)*s;
 const ay=-(wall.a.x-center.x)*s+(wall.a.y-center.y)*c;
 const bx=(wall.b.x-center.x)*c+(wall.b.y-center.y)*s;
 const by=-(wall.b.x-center.x)*s+(wall.b.y-center.y)*c;
 let low=0,high=1;
 for(const [a,b,h] of [[ax,bx,hx],[ay,by,hy]]){
  const d=b-a;
  if(Math.abs(d)<1e-9){if(Math.abs(a)>h)return false;continue;}
  const enter=(-h-a)/d,exit=(h-a)/d;
  low=Math.max(low,Math.min(enter,exit));high=Math.min(high,Math.max(enter,exit));
  if(low>high)return false;
 }
 return true;
}
/** Shared boot dimensions against existing wall and furniture broadphases.
 * Conservative ground-plane outline (airborne pitch can reduce its length).
 * No additional spatial index. Current leaf positions are supplied by caller. */
function bootOutlineClearanceAt(anchor:Pt,yaw:number,leaves:readonly SweptLeaf[],world:SessionWorldGeometry):boolean{
 const c=Math.cos(-yaw),s=Math.sin(-yaw);
 const center={x:anchor.x+c*BOOT_FOREFOOT_OFFSET,y:anchor.y+s*BOOT_FOREFOOT_OFFSET};
 const hx=BOOT_LENGTH/2+.25,hy=BOOT_WIDTH/2+.25;
 const ex=Math.abs(c)*hx+Math.abs(s)*hy,ey=Math.abs(s)*hx+Math.abs(c)*hy;
 const radius=Math.hypot(hx,hy);
 if(center.x-ex<world.bounds.minX||center.x+ex>world.bounds.maxX||
    center.y-ey<world.bounds.minY||center.y+ey>world.bounds.maxY)return false;
 if(world.someWallNearPoint(center,radius,w=>bootSegmentOverlap(center,c,s,hx,hy,w)))return false;
 for(const {leaf} of leaves)if(bootSegmentOverlap(center,c,s,hx,hy,leaf))return false;
 // Four-axis SAT for the oriented boot and the existing axis-aligned cover.
 return !world.someCoverNearPoint(center,radius,o=>{
   if(!isFootstepObstacle(o))return false;
   const dx=o.x-center.x,dy=o.y-center.y,w=o.w*.5,h=o.h*.5;
   return Math.abs(dx)<ex+w&&Math.abs(dy)<ey+h&&
     Math.abs(dx*c+dy*s)<hx+w*Math.abs(c)+h*Math.abs(s)&&
     Math.abs(-dx*s+dy*c)<hy+w*Math.abs(s)+h*Math.abs(c);
 });
}
/** Bounded straight ankle sweep plus sampled rotating boot outline when
 * the session and validated yaws are supplied. Existing obstruction may
 * be escaped once, but never re-entered. Retains the strict endpoint and
 * wall/door link checks. Sample count includes rotational corner travel. */
export function footSwingClear(from:Pt,to:Pt,doors:readonly Door[],world?:SessionWorldGeometry,
 fromYaw?:number,toYaw?:number):boolean{
 const length=Math.hypot(to.x-from.x,to.y-from.y);
 if(!Number.isFinite(length)||length>64||!footAnchorReachable(from,to,doors,world))return false;
 const footprint=world!==undefined&&fromYaw!==undefined&&toYaw!==undefined&&Number.isFinite(fromYaw)&&Number.isFinite(toYaw);
 const turn=footprint?angleDifference(fromYaw!,toYaw!):0;
 const count=Math.max(1,Math.ceil((length+Math.abs(turn)*6.5)/(footprint?1:2)));
 const leaves=footprint?doorsNearSweep(from,to,doors,7):[];
 let clear=footAnchorClear(from,doors,world);
 let outlineClear=footprint?bootOutlineClearanceAt(from,fromYaw!,leaves,world!):true;
 for(let i=1;i<=count;i++){
  const t=i/count;
  const point={x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t};
  const next=footAnchorClear(point,doors,world);
  if(clear&&!next)return false;
  clear=next;
  if(footprint){
   const nextOutline=bootOutlineClearanceAt(point,fromYaw!+turn*t,leaves,world!);
   if(outlineClear&&!nextOutline)return false;
   outlineClear=nextOutline;
  }
 }
 return clear&&outlineClear;
}

/** Build 189: physically rotated shallow torso/shoulder capsule.
 * In narrow mode the operator's shoulders extend along the passage while
 * the torso presents its shorter depth across the passage. */
export type BodyProfile='normal'|'squeeze';
// A deliberate sideways profile remains a real three-point body sweep,
// with just enough give for the clearance of a jacket/soft gear.
export const SQUEEZE_RADIUS=3.8;
export const squeezeFacing=(travelYaw:number)=>travelYaw-Math.PI/2;
/** Genuine tight gaps press from BOTH sides. A single table corner or wall
 * graze should trigger wall glide / corner slide / route repair, not make
 * the operator randomly turn their shoulders sideways. */
export function twoSidedSqueezePressure(from:Pt,to:Pt,doors:Door[],world?:SessionWorldGeometry):boolean{
 const dx=to.x-from.x,dy=to.y-from.y;
 const len=Math.hypot(dx,dy);
 if(len<.05)return false;
 const nx=-dy/len,ny=dx/len;
 const mid={x:(from.x+to.x)/2,y:(from.y+to.y)/2};
 const lateral=OPERATOR_RADIUS+2;
 const left={x:mid.x+nx*lateral,y:mid.y+ny*lateral};
 const right={x:mid.x-nx*lateral,y:mid.y-ny*lateral};
 return !bodyClear(left,doors,OPERATOR_RADIUS,world)&&!bodyClear(right,doors,OPERATOR_RADIUS,world);
}
/** Once shoulders are turned, remain narrow until there is real full-body
 * space both here and immediately ahead. Without a lookahead, the model
 * flickers between normal and squeeze at consecutive narrow grid cells.
 * This never grants movement: the next tick still checks its own sweep. */
export function squeezeExitClear(from:Pt,to:Pt,doors:Door[],lead=12,world?:SessionWorldGeometry){
 const dx=to.x-from.x,dy=to.y-from.y;
 const length=Math.hypot(dx,dy);
 if(length<.04)return false;
 const ahead={x:to.x+dx/length*lead,y:to.y+dy/length*lead};
 return bodyClear(from,doors,OPERATOR_RADIUS,world)&&bodyClear(to,doors,OPERATOR_RADIUS,world)&&
   sweptBodyClear(from,ahead,doors,OPERATOR_RADIUS,world);
}
export function profileSamples(p:Pt,heading:number,
  profile:BodyProfile){
  if(profile==='normal')return [{position:{...p},radius:OPERATOR_RADIUS}];
  const sx=-Math.sin(heading)*3.25,sy=Math.cos(heading)*3.25;
  return [
    {position:{x:p.x-sx,y:p.y-sy},radius:SQUEEZE_RADIUS},
    {position:{...p},radius:SQUEEZE_RADIUS},
    {position:{x:p.x+sx,y:p.y+sy},radius:SQUEEZE_RADIUS}
  ];
}
export function profileClear(p:Pt,doors:Door[],heading:number,
  profile:BodyProfile='normal',world?:SessionWorldGeometry){
  return profileSamples(p,heading,profile).every(sample=>
    bodyClear(sample.position,doors,sample.radius,world));
}
export function sweptProfileClear(from:Pt,to:Pt,doors:Door[],
  heading:number,profile:BodyProfile='normal',world?:SessionWorldGeometry){
  if(profile==='normal')return sweptBodyClear(from,to,doors,OPERATOR_RADIUS,world);
  const length=distance(from,to);
  const steps=Math.max(1,Math.ceil(length/2.5));
  // Every oriented shoulder sample is within 3.25 units of the centerline.
  // Keep the exact narrow-profile test; skip only leaves impossible to hit.
  const candidates=doorsNearSweep(from,to,doors,SQUEEZE_RADIUS+1+3.25);
  const start=profileSamples(from,heading,'squeeze');
  // D3.12B: cache the three shoulder start gaps for this ONE frozen
  // leaf snapshot. Previously each swept sample calculated its own
  // current and start gap for every candidate, including far-clear
  // samples. Real end-point contact, shoulder radii and all world sweeps
  // remain identical. No cache can outlive a hinge update or replay seek.
  const initialGaps=candidates.map(item=>
    start.map(sample=>pointToSegment(sample.position,item.leaf)));
  const finalOverlapProgress=Math.min(.04,length*.04);
  for(let i=1;i<=steps;i++){
    const t=i/steps,at={x:from.x+(to.x-from.x)*t,
      y:from.y+(to.y-from.y)*t};
    // When a swinging leaf has already brushed the operator, permit
    // a narrow body to ESCAPE that overlap. Never deepen it, and never
    // relax static wall/furniture clearance.
    const current=profileSamples(at,heading,'squeeze');
    for(let j=0;j<current.length;j++){
      const sample=current[j];
      if(!(world?world.passable(sample.position,sample.radius):passable(sample.position,sample.radius)))return false;
      for(let k=0;k<candidates.length;k++){
        const gap=pointToSegment(sample.position,candidates[k].leaf);
        if(gap>=sample.radius+1)continue;
        const before=initialGaps[k][j];
        if(before>=sample.radius+1||gap+1e-5<before||
           i===steps&&gap<before+finalOverlapProgress)
          return false;
      }
    }
  }
  return true;
}


/** Safe micro-steering at a furniture corner. A straight diagonal into a
 * rectangular table can fail even while one tangent is open. Try a small
 * real swept step along that tangent before declaring a stuck waypoint.
 * No route nodes are edited and no collision radius is relaxed.
 */
export function slideAroundStaticCorner(from:Pt,intended:Pt,toward:Pt,
  doors:Door[],world?:SessionWorldGeometry):Pt|null{
 const speed=distance(from,intended);
 if(speed<.05)return null;
 const aim=Math.atan2(intended.y-from.y,intended.x-from.x);
 const goalBefore=distance(from,toward);
 let best:Pt|null=null,bestScore=-Infinity;
 for(const turn of [-Math.PI/4,Math.PI/4,-Math.PI/2,Math.PI/2,
                    -Math.PI*3/4,Math.PI*3/4]){
   const theta=aim+turn;
   const candidate={x:from.x+Math.cos(theta)*speed,
     y:from.y+Math.sin(theta)*speed};
   const gain=goalBefore-distance(candidate,toward);
   // Never choose an arbitrary away-then-back oscillation. The ordinary
   // world-truth replan still handles paths requiring a larger detour.
   if(gain<=.07||!sweptBodyClear(from,candidate,doors,OPERATOR_RADIUS,world))continue;
   const score=gain-Math.abs(turn)*.015;
   if(score>bestScore){best=candidate;bestScore=score;}
 }
 return best;
}

/** Retain the *tangential* part of an attempted step when the shoulder
 * grazes an ordinary wall. Without this, a route almost parallel to a wall
 * may reject every step (and get stuck in the recovery loop). All candidates
 * are swept with the unchanged full-size collision radius.
 *
 * Wall direction is irrelevant to actor facing: walking back along the wall
 * does not require first rotating the shoulders INTO the wall.
 */
export function glideAlongStaticWall(from:Pt,intended:Pt,
  doors:Door[],world?:SessionWorldGeometry):Pt|null{
 const dx=intended.x-from.x,dy=intended.y-from.y;
 const step=Math.hypot(dx,dy);
 if(step<.04)return null;
 let best:Pt|null=null,bestMovement=-Infinity;
 // C6: only nearby walls can touch the failed full-radius stride.
 // Reuse the already present spatial index, preserving source tie order.
 const localWalls:typeof WALLS=world?[]:WALLS;
 if(world){
   const candidates:{wall:typeof WALLS[number];index:number}[]=[];
   world.someWallNearPoint(from,OPERATOR_RADIUS+6,(wall,index)=>{
     candidates.push({wall,index});return false;
   });
   if(candidates.length>1)candidates.sort((a,b)=>a.index-b.index);
   for(const candidate of candidates)localWalls.push(candidate.wall);
 }
 for(const wall of localWalls){
   const vx=wall.b.x-wall.a.x,vy=wall.b.y-wall.a.y;
   const len=Math.hypot(vx,vy);
   if(len<.001)continue;
   const tx=vx/len,ty=vy/len;
   const near=pointToSegment(from,wall);
   if(near>OPERATOR_RADIUS+6||
      pointToSegment(intended,wall)>OPERATOR_RADIUS+6)continue;
   // Only attempt a gliding correction if this wall is actually in
   // contact with the attempted motion; distant parallel walls do nothing.
   const normalX=-ty,normalY=tx;
   const signed=(from.x-wall.a.x)*normalX+
     (from.y-wall.a.y)*normalY;
   const sign=signed>=0?1:-1;
   const outwardX=normalX*sign,outwardY=normalY*sign;
   // A nearby wall alone does not justify a slide: if only furniture
   // blocks the requested step, preserve furniture/replan recovery.
   const midpoint={x:(from.x+intended.x)/2,y:(from.y+intended.y)/2};
   const clearance=OPERATOR_RADIUS+1;
   if(pointToSegment(intended,wall)>=clearance&&
      pointToSegment(midpoint,wall)>=clearance)continue;
   const tangent=dx*tx+dy*ty;
   const outward=dx*outwardX+dy*outwardY;
   if(outward>0&&near>=OPERATOR_RADIUS+1)continue;
   const correction=Math.min(step,
     Math.max(0,OPERATOR_RADIUS+1.2-near));
   const allowedTangent=Math.sqrt(Math.max(0,step*step-
     correction*correction));
   const glide=Math.max(-allowedTangent,
     Math.min(allowedTangent,tangent));
   // Never creep sideways without an intended tangential component. A
   // nearly embedded shoulder may still take a small outward recovery step.
   // A near-perpendicular move into a doorjamb must NOT be counted as
   // successful wall gliding just because a tiny outward adjustment exists.
   // That produces a seconds-long apparent walk with almost no progress and
   // prevents the motor from invoking its real route repair. True wall-parallel
   // travel (including reverse) has a substantial tangential component.
   // Genuine embedded-wall escapes are handled by releaseStaticWallOverlap.
   if(Math.abs(glide)<Math.max(.035,step*.32))continue;
   const candidate={
     x:from.x+tx*glide+outwardX*correction,
     y:from.y+ty*glide+outwardY*correction
   };
   if(!sweptBodyClear(from,candidate,doors,OPERATOR_RADIUS,world))continue;
   // The chosen tangent must still make meaningful progress in the
   // direction of the CURRENT navigation step. At a corner, a long but
   // nearly perpendicular slide can otherwise appear as successful
   // movement forever and suppress route recovery.
   const progress=((candidate.x-from.x)*dx+
     (candidate.y-from.y)*dy)/step;
   if(progress<Math.max(.04,step*.18))continue;
   const score=progress+Math.abs(glide)*.15-correction*.08;
   if(score>bestMovement){bestMovement=score;best=candidate;}
 }
 return best;
}

/** A generated corner, small numerical drift or a previous body resolution
 * can leave an operator a fraction INSIDE static wall clearance. Ordinary
 * swept checks then reject even an outward step forever. Search one tiny
 * physical release along wall normals (with swept samples), never deeper
 * through the wall, a door leaf, or a solid prop.
 */
export function releaseStaticWallOverlap(from:Pt,goal:Pt,
 doors:Door[],maxStep=1.3,world?:SessionWorldGeometry):Pt|null{
 const r=OPERATOR_RADIUS+1;
 // This test runs before every live motor route step, not only when stuck.
 // Use the existing session wall index for local candidates instead of
 // scanning the entire level. Restore source order for rescue-angle ties.
 let overlaps:Segment[];
 if(world){
  const hits:{wall:Segment;index:number}[]=[];
  world.someWallNearPoint(from,r,(wall,index)=>{
   if(pointToSegment(from,wall)<r-.01)hits.push({wall,index});
   return false;
  });
  if(hits.length>1)hits.sort((a,b)=>a.index-b.index);
  overlaps=hits.map(hit=>hit.wall);
 }else overlaps=WALLS.filter(w=>pointToSegment(from,w)<r-.01);
 if(!overlaps.length)return null;
 const step=Math.max(.15,Math.min(1.4,maxStep));
 const aim=Math.atan2(goal.y-from.y,goal.x-from.x);
 const headings=[aim,...overlaps.flatMap(w=>{
   const dx=w.b.x-w.a.x,dy=w.b.y-w.a.y;
   return [Math.atan2(dx,-dy),Math.atan2(-dx,dy)];
 }),...Array.from({length:12},(_,i)=>i*Math.PI/6)];
 let best:Pt|null=null,bestScore=-Infinity;
 for(const heading of headings){
   const candidate={x:from.x+Math.cos(heading)*step,
     y:from.y+Math.sin(heading)*step};
   let valid=true;
   for(let i=1;i<=4;i++){
     const t=i/4,at={x:from.x+(candidate.x-from.x)*t,
       y:from.y+(candidate.y-from.y)*t};
     // Near-zero-radius check maintains bounds and furniture identity.
     if(!(world?world.passable(at,0):passable(at,0))){valid=false;break;}
     // Check furniture at the same full operator radius.
     // A temporarily overlapping wall must never grant cover ghosting.
     const wallTest=(w:Segment)=>
       !overlaps.includes(w)&&pointToSegment(at,w)<r-.001;
     const coverTest=(o:Obstacle)=>isFootstepObstacle(o)&&
       Math.abs(at.x-o.x)<o.w/2+OPERATOR_RADIUS&&
       Math.abs(at.y-o.y)<o.h/2+OPERATOR_RADIUS;
     const wallBlocked=world?
       world.someWallNearPoint(at,r,wallTest):WALLS.some(wallTest);
     const coverBlocked=world?
       world.someCoverNearPoint(at,OPERATOR_RADIUS,coverTest):
       COVER.some(coverTest);
     if(wallBlocked||coverBlocked){valid=false;break;}
     for(const wall of overlaps){
       const before=pointToSegment(from,wall);
       if(pointToSegment(at,wall)<before+.02*t){valid=false;break;}
     }
     if(!valid)break;
     if(doors.some(door=>leafGap(at,door)<r)){valid=false;break;}
   }
   if(!valid)continue;
   const gains=overlaps.map(w=>
     pointToSegment(candidate,w)-pointToSegment(from,w));
   if(gains.some(g=>g<.08))continue;
   const toward=(candidate.x-from.x)*(goal.x-from.x)+
     (candidate.y-from.y)*(goal.y-from.y);
   const score=Math.min(...gains)*10+
     toward/(Math.max(1,distance(from,goal))*step);
   if(score>bestScore){bestScore=score;best=candidate;}
 }
 return best;
}
