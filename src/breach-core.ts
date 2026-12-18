/**
 * Fieldwork / Breach — original tactical geometry and Session seed contracts.
 * Preserves the static training site's map, route, door, and actor seed APIs.
 * Live tactics run only through breach-game.ts / stepSession and simulation phases.
 */
import {type Site} from './breach-site.ts';
import {DOOR_PANEL_END_RECESS} from './breach-door-proportions.ts';
import {isFootstepObstacle} from './breach-traversal-surfaces.ts';
import {RouteOpenHeap} from './breach-route-heap.ts';
import {TacticalGeometryIndex,pointBounds,rayBounds} from './breach-spatial-index.ts';
export type Pt={x:number;y:number};
export type Segment={a:Pt;b:Pt};
export type DoorStyle='wood'|'steel'|'reinforced'|'exit'|'glazed'|'mesh-gate'|'french'|'louvered'|'screen'|'barn'|'pocket'|'fire';
export type Door={id:string;a:Pt;b:Pt;open:boolean;openedAt:number;
  /** EIC generated device ownership; archived doors retain legacy mains. */
  powerCircuit?:import('./equipment-site-power.ts').SitePowerCircuit;
  style?:DoorStyle;
  /** Mechanical closure with vertical lift; routes and shots respect shutter state. */
  kind?:'hinged'|'shutter'|'sliding';
  slideDirection?:-1|1;
  pairedWith?:string;
  /** Pair geometry is independent unless the mechanism explicitly links it. */
  operatingMode?:'independent'|'coupled'|'automatic';
  /** Fixed simulation clock of the last sensor occupancy. */
  sensorOccupiedAt?:number;
  hinge?:'a'|'b';swing?:-1|1;openFraction?:number;
  angularVelocity?:number;resistance?:number;kickImpulse?:number;heldBy?:string|null;latchIntegrity?:number;frameIntegrity?:number;
  kicks?:number;lastKickAt?:number;forced?:boolean;locked?:boolean;jammed?:boolean;
  /** Permanent forced latch failure; leaf remains hinged but cannot close/relatch. */
  latchBroken?:boolean;
  /** Simulation timestamp of the real impact that detached the hardware. */
  hardwareDetachedAt?:number;
  /** Exact hinge fraction at the latch-breaking kick, for deterministic debris. */
  hardwareDetachedFraction?:number;
  /** Frame-relative locked face, independent of swing and hinge orientation. */
  lockSide?:'positive'|'negative'|'both';
  /** Missing kind retains legacy two-sided mechanical lock semantics. */
  securityKind?:'privacy'|'security'|'restricted';
  /** Pressure may request a wider-than-normal door swing. */
  pushTarget?:number;
  /** A glass leaf keeps its frame after the glazing has shattered. */
  glassShattered?:boolean;
  glassIntegrity?:number;glassShatteredAt?:number;
  // Scalar fracture pose at the committed break; remains fixed when the leaf moves.
  glassBreakX?:number;glassBreakY?:number;glassBreakWidth?:number;glassBreakYaw?:number;
  wedged?:boolean;wedgeOwnerId?:string;
  /** Fictional game utility token attached to this object. */
  chargePrepared?:boolean;}
export type Obstacle={x:number;y:number;w:number;h:number;low?:boolean;
  /** Stable seed-authored identity; old replay/site records may omit it. */
  id?:string;
  fixture?:string;material?:import('./breach-materials.ts').MaterialId;
  /** Authoritative cover top in world units (e.g. a service counter or sill). */
  topHeight?:number;
  /** Render-only deterministic trim selection; ignored by collision and AI. */
  artVariant?:number;
  /** New generated vehicles use a versioned coarse body/cabin cover profile. */
  vehicleProfile?:{version:1|2|3;configuration:string};
  /** Cardinal local-facing turn, with w/h already representing rotated tactical bounds. */
  orientation?:0|1|2|3;
  /** Preview-only finish overrides; never used by tactical logic. */
  artCondition?:'clean'|'used'|'neglected'|'vacant';
  artSurface?:import('./rendering/pixel-recipes.ts').PixelSurface;
  integrity?:number;destroyed?:boolean;
  destroyedAt?:number;collapseX?:number;collapseY?:number;collapseW?:number;collapseD?:number;collapseHeight?:number;
  /** Runtime topple state shared across collision, visuals and replay. */
  toppled?:boolean;};
export type Side='blue'|'red';
export type Operator={id:string;name:string;side:Side;p:Pt;heading:number;
  path:Pt[];health:number;shots:number;fireCd:number;aimLock:boolean;
  contacted:boolean;lastSpotted:Pt|null;};
export type Spark={p:Pt;age:number;side:Side};
export type Phase='planning'|'running'|'won'|'lost';
export type TacticalState={phase:Phase;seconds:number;operators:Operator[];
  doors:Door[];sparks:Spark[];spotted:Set<string>;events:string[];
  rng:number;};
export const W=640,H=740,GRID=16;
/** Single authoritative playable envelope for all movement and cameras. */
export const activeWorldBounds=()=>site?.bounds??
  {minX:0,minY:0,maxX:W,maxY:H};
const wall=(x:number,y:number,u:number,v:number):Segment=>
  ({a:{x,y},b:{x:u,y:v}});
export const WALLS:Segment[]=[
  wall(112,100,590,100),wall(112,100,112,532),
  wall(590,100,590,532),
  wall(112,532,282,532),wall(324,532,590,532),
  wall(382,100,382,307),wall(382,343,382,532),
];
export const COVER:Obstacle[]=[
  {x:159,y:189,w:86,h:39,low:true},
  {x:260,y:392,w:78,h:28,low:true},
  {x:448,y:164,w:94,h:40,low:false},
  {x:493,y:390,w:55,h:71,low:false},
  {x:23,y:573,w:94,h:42,low:true},
  {x:505,y:594,w:82,h:46,low:true},
];
// Mutable live cover and legacy geometry test fixtures edit these arrays in
// place. Track all structural array mutators; rebuild lazily on the next query.
// Non-enumerable own methods preserve array iteration and serialization.
let geometryDirty=false;
let geometryRevision=0;
/** Mutation epoch for site and live-cover route/LOS caches. */
export const activeGeometryRevision=()=>geometryRevision;
function watchGeometryMutations<T>(items:T[]){
  for(const method of ['splice','push','pop','shift','unshift','sort',
                       'reverse','copyWithin','fill'] as const){
    const original=Array.prototype[method];
    Object.defineProperty(items,method,{configurable:true,writable:true,
      value:(...args:unknown[])=>{
        const result=Reflect.apply(original,items,args);
        geometryDirty=true;
        geometryRevision++;
        return result;
      }});
  }
}
watchGeometryMutations(WALLS);
watchGeometryMutations(COVER);
let tacticalGeometry=new TacticalGeometryIndex(WALLS,COVER);
const indexedGeometry=()=>{
  if(geometryDirty){
    tacticalGeometry=new TacticalGeometryIndex(WALLS,COVER);
    geometryDirty=false;
  }
  return tacticalGeometry;
}
const distance=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
export const doorCenter=(d:Door):Pt=>({
  x:(d.a.x+d.b.x)/2,y:(d.a.y+d.b.y)/2});
const BASE_WALLS=WALLS.map(w=>({a:{...w.a},b:{...w.b}}));
const BASE_COVER=COVER.map(o=>({...o}));
/** Immutable-by-contract training defaults, independent of active presentation.
 * Session callers clone these values before storing mutable cover or walls.
 * Legacy single-site tools continue to use WALLS/COVER below.
 */
export const initialWorldWalls=(owner:Site|null):readonly Segment[]=>
  owner?.walls??BASE_WALLS;
export const initialWorldCover=(owner:Site|null):readonly Obstacle[]=>
  owner?.cover??BASE_COVER;
let site:Site|null=null;
/** A single geometry source drives collision, LOS, routefinding and renderers. */
export function activateSite(next:Site|null){
  site=next;
  WALLS.splice(0,WALLS.length,...(next?.walls??BASE_WALLS));
  COVER.splice(0,COVER.length,...(next?.cover??BASE_COVER).map(o=>({...o})));
  tacticalGeometry=new TacticalGeometryIndex(WALLS,COVER);
  geometryDirty=false;
  // Runtime displacements never mutate the seed-derived site data.
}
export const activeSite=()=>site;
/** Synchronous temporary geometry scope for offline audits / tools.
 * Restore the EXACT previous live walls and displaced cover, not merely
 * the seed-derived site layout. A prior mission may have moved furniture.
 * Never cross an await boundary: simulation geometry remains module-global
 * until the longer-term session context migration.
 */
export function withTemporarySiteGeometry<T>(next:Site|null,action:()=>T):T{
 const previousSite=site;
 const previousWalls=[...WALLS],previousCover=[...COVER];
 activateSite(next);
 try{return action();}
 finally{
  activateSite(previousSite);
  WALLS.splice(0,WALLS.length,...previousWalls);
  COVER.splice(0,COVER.length,...previousCover);
 }
}

/** A provided site (including explicit null) is authoritative.
 * Omitted site retains the original single-active-site tool contract.
 */
export const initialDoors=(owner?:Site|null):Door[]=>
  ((owner===undefined?site:owner)?.doors??[
    {id:'FRONT',a:{x:282,y:532},b:{x:324,y:532},open:false,openedAt:-1},
    {id:'INNER',a:{x:382,y:307},b:{x:382,y:343},open:false,openedAt:-1},
  ]).map(d=>({...d,a:{...d.a},b:{...d.b}}));
export const pointToSegment=(p:Pt,s:Segment):number=>{
  const dx=s.b.x-s.a.x,dy=s.b.y-s.a.y;
  const t=Math.max(0,Math.min(1,((p.x-s.a.x)*dx+(p.y-s.a.y)*dy)/
    Math.max(.0001,dx*dx+dy*dy)));
  return Math.hypot(p.x-s.a.x-dx*t,p.y-s.a.y-dy*t);
};
const orient=(a:Pt,b:Pt,c:Pt)=>
  (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
export function segmentsCross(a:Segment,b:Segment):boolean{
  const ab1=orient(a.a,a.b,b.a),ab2=orient(a.a,a.b,b.b);
  const ba1=orient(b.a,b.b,a.a),ba2=orient(b.a,b.b,a.b);
  return ab1*ab2<0&&ba1*ba2<0;
}
const pointInCover=(p:Pt,o:Obstacle,r=0)=>
  Math.abs(p.x-o.x)<o.w/2+r&&Math.abs(p.y-o.y)<o.h/2+r;
export const OPERATOR_RADIUS=8;
/** Broadphase queries never replace exact geometry or intel checks. */
export const someWallNearPoint=(p:Pt,r:number,
  matches:(wall:Segment,index:number)=>boolean)=>
  indexedGeometry().someWall(pointBounds(p,r),matches);
export const someCoverNearPoint=(p:Pt,r:number,
  matches:(o:Obstacle,index:number)=>boolean)=>
  indexedGeometry().someCover(pointBounds(p,r),matches);
export const someCoverAlongRay=(a:Pt,b:Pt,
  matches:(o:Obstacle,index:number)=>boolean)=>
  indexedGeometry().someCover(rayBounds(a,b),matches);
export const staticWallBlocksRay=(ray:Segment)=>
  indexedGeometry().someWall(rayBounds(ray.a,ray.b),wall=>segmentsCross(ray,wall));
export function passable(p:Pt,clearance=OPERATOR_RADIUS):boolean{
  const bounds=activeWorldBounds();
  if(p.x<bounds.minX+13||p.y<bounds.minY+20||
    p.x>bounds.maxX-13||p.y>bounds.maxY-13)return false;
  if(someWallNearPoint(p,clearance+1,s=>
      pointToSegment(p,s)<clearance+1))return false;
  if(someCoverNearPoint(p,clearance,o=>
      isFootstepObstacle(o)&&pointInCover(p,o,clearance)))return false;
  return true;
}
/** The rotated leaf is the single collision/sightline surface. A hinge on
 * endpoint B reverses the closed direction. Tactical (x,y) rotates opposite
 * THREE's Y-axis door yaw so the 2D and 3D leaves overlap. */
export const doorYaw=(d:Door)=>d.kind==='sliding'?0:(d.swing??-1)*
  (d.openFraction??(d.open?1:0))*1.54;
export function doorLeafSegment(d:Door):Segment{
 // Vertical shutters obstruct their full width until the panel is
 // sufficiently high for an operator to pass underneath.
 if(d.kind==='shutter')return (d.openFraction??(d.open?1:0))>=.72?
   {a:{...d.a},b:{...d.a}}:{a:{...d.a},b:{...d.b}};
 if(d.kind==='sliding'){
   const fraction=d.openFraction??(d.open?1:0),sign=d.slideDirection??1;
   const dx=(d.b.x-d.a.x)*fraction*sign,dy=(d.b.y-d.a.y)*fraction*sign;
   return {a:{x:d.a.x+dx,y:d.a.y+dy},b:{x:d.b.x+dx,y:d.b.y+dy}};
 }
 const hinge=d.hinge==='b'?d.b:d.a;
 const end=d.hinge==='b'?d.a:d.b;
 // The physical leaf stops just shy of the latch jamb instead of
 // mathematically occupying the entire structural opening. The rendered
 // panel already has an equivalent inset; keeping both aligned prevents
 // the last few units of open door from trapping an operator at the tip.
 const rawX=end.x-hinge.x,rawY=end.y-hinge.y;
 const reach=Math.hypot(rawX,rawY);
 const scale=reach?Math.max(0,reach-DOOR_PANEL_END_RECESS)/reach:0;
 const x=rawX*scale,y=rawY*scale;
 const angle=-doorYaw(d),cos=Math.cos(angle),sin=Math.sin(angle);
 return {a:{...hinge},b:{x:hinge.x+x*cos-y*sin,
   y:hinge.y+x*sin+y*cos}};
}
export function doorBlocksSegment(door:Door,line:Segment):boolean{
 const leaf=doorLeafSegment(door);
 return segmentsCross(line,leaf);
}
export function doorBlocksRay(doors:Door[],line:Segment):boolean{
 return doors.some(door=>door.style!=='mesh-gate'&&door.style!=='screen'&&doorBlocksSegment(door,line));
}
/** Optical transparency is shared by sight, fog and portable light rays. */
export const doorTransmitsSightAndLight=(d:Door):boolean=>
 d.style==='glazed'||d.style==='mesh-gate'||d.style==='screen'||d.style==='french';
/** Closed leaves optically meet both jambs even though the collision panel
 * retains a short latch-end recess to avoid snagging moving operators. */
const sealsOpening=(d:Door)=>d.kind!=='sliding'&&(d.openFraction??(d.open?1:0))<=.035;
export function doorOpticalSegment(d:Door):Segment{
 return sealsOpening(d)?{a:{...d.a},b:{...d.b}}:doorLeafSegment(d);
}
export function doorBlocksSightRay(doors:Door[],ray:Segment):boolean{
 // Closed doors already carry the full jamb segment. Borrow it only for
 // this immediate test; exported optical geometry remains detached.
 for(const door of doors){
  if(doorTransmitsSightAndLight(door))continue;
  if(segmentsCross(ray,sealsOpening(door)?door:doorLeafSegment(door)))return true;
 }
 return false;
}
export function isClear(a:Pt,b:Pt,doors:Door[],ignoreDoors=false):boolean{
  const shot={a,b};
  if(staticWallBlocksRay(shot))return false;
  if(!ignoreDoors&&doorBlocksRay(doors,shot))
    return false;
  // Furniture blocks bullets/visibility but can be bypassed through doors.
  const n=Math.max(1,Math.ceil(distance(a,b)/8));
  for(let i=1;i<n;i++){
    const t=i/n,p={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
    if(COVER.some(o=>!['chain-link-fence','iron-fence'].includes(o.fixture??'')&&pointInCover(p,o,0)))return false;
  }
  return true;
}
const key=(col:number,row:number)=>col+','+row;
const sweepPassable=(from:Pt,to:Pt,canStand:(p:Pt)=>boolean)=>{
  const count=Math.max(1,Math.ceil(distance(from,to)/4));
  for(let i=1;i<=count;i++){
    const t=i/count;
    if(!canStand({x:from.x+(to.x-from.x)*t,
      y:from.y+(to.y-from.y)*t}))return false;
  }
  return true;
};
/** Exact endpoints inside the same snapped grid cell can straddle thin
 * known walls. Test the chord, then at most 32 units of deterministic
 * single-bend sidesteps. No hidden world queries or runtime motor changes.
 * Also used before the fine-grid early route in route(), since the fine
 * snap may be a different cell even when the ordinary coarse snap matches. */
function boundedShortRoute(from:Pt,to:Pt,
 canStand:(p:Pt)=>boolean,grid:number):Pt[]{
 if(!canStand(to))return [];
 if(sweepPassable(from,to,canStand))return [{...to}];
 const offsets=[[0,1],[0,-1],[1,0],[-1,0],
   [1,1],[1,-1],[-1,1],[-1,-1]] as const;
 for(const radius of [grid/2,grid,grid*1.5,grid*2]){
   for(const [dx,dy] of offsets){
     const length=Math.hypot(dx,dy);
     const mid={x:from.x+dx/length*radius,
       y:from.y+dy/length*radius};
     if(!canStand(mid)||!sweepPassable(from,mid,canStand)||
        !sweepPassable(mid,to,canStand))continue;
     return [mid,{...to}];
   }
 }
 return [];
}
/** D3.11A: OFFLINE-only A* observer. Disabled by default; never records
 * or emits data in a game frame unless a deterministic audit opts in.
 * No geometry, authored order or A* tie-breaking is changed.
 */
export type RouteGridAudit={from:Pt;to:Pt;grid:number;expanded:number;
 elapsedMs:number;found:boolean};
let routeGridAuditObserver:((event:RouteGridAudit)=>void)|null=null;
export function setRouteGridAuditObserver(
 observer:((event:RouteGridAudit)=>void)|null):void{
 routeGridAuditObserver=observer;
}
/** Broad pathfinding remains 16-unit A*, with bounded local 8-unit rescue
 * for a physically valid narrow route missed by the coarse grid. */
export function route(from:Pt,to:Pt,
  canStand:(p:Pt)=>boolean=passable,repairBlockedStart=false):Pt[]{
  // The coarse cell may match while a blocked snapped target causes
  // route() to switch to a finer grid. Catch that case before grid
  // selection, without relaxing or changing the exact destination.
  if(Math.round(from.x/GRID)===Math.round(to.x/GRID)&&
     Math.round(from.y/GRID)===Math.round(to.y/GRID)){
    const local=boundedShortRoute(from,to,canStand,GRID);
    if(local.length)return local;
  }
  // Most routes have a legal snapped endpoint. Preserve the single cheap
  // A* path in that overwhelmingly common case. A disconnected map must not
  // pay for another full search on every attempted door or actor route.
  const snap={x:Math.round(to.x/GRID)*GRID,
    y:Math.round(to.y/GRID)*GRID};
  const needsAlternate=canStand(to)&&
    (!canStand(snap)||!sweepPassable(snap,to,canStand));
  if(needsAlternate){
    // Bypass the guaranteed failed first pass when the snapped target is
    // physically invalid. A nearby swept legal grid anchor is enough.
    return distance(from,to)>245?
      routeGrid(from,to,canStand,GRID,5000,Infinity,true,repairBlockedStart):
      routeGrid(from,to,canStand,GRID/2,3800,76,true,repairBlockedStart);
  }
  const broad=routeGrid(from,to,canStand,GRID,6000,Infinity,false,repairBlockedStart);
  if(broad.length||distance(from,to)>245)return broad;
  return routeGrid(from,to,canStand,GRID/2,3800,76,true,repairBlockedStart);
}
/** Cold D3 portal recovery only. The normal 16-unit A* deliberately
 * bounds its 8-unit fallback to a nearby corridor; that can miss a legal
 * long walk to an alternate door outside the local padding. This ONE
 * bounded 8-unit search is never used for routine route acquisition or
 * inside a frame loop. The caller must still sweep every live step.
 */
export function routeExtendedPortalRecovery(from:Pt,to:Pt,
 canStand:(p:Pt)=>boolean):Pt[]{
 return routeGrid(from,to,canStand,GRID/2,8000,Infinity,true,true);
}
/** D3.26E/F: strictly COLD final-obstruction analysis. A 4-unit grid may
 * identify a genuinely connected corridor hidden by the ordinary 16/8
 * grid's snapped corners. This produces navigation candidates ONLY;
 * caller must certify every leg with real motor-stride body collision.
 * Never invoked by routine path planning or a live movement tick.
 */
export function routeColdFineGrid(from:Pt,to:Pt,
 canStand:(p:Pt)=>boolean):Pt[]{
 return routeGrid(from,to,canStand,GRID/4,14000,Infinity,true,true);
}
// Fixed order is part of deterministic A* tie-breaking. Precompute the
// eight constant edge costs rather than allocating directions per search
// and calculating their hypot for every accepted neighbor.
const ROUTE_DIRECTIONS=[
 [-1,0,1],[1,0,1],[0,-1,1],[0,1,1],
 [-1,-1,Math.hypot(-1,-1)],[-1,1,Math.hypot(-1,1)],
 [1,-1,Math.hypot(1,-1)],[1,1,Math.hypot(1,1)]
] as const;
function routeGrid(from:Pt,to:Pt,canStand:(p:Pt)=>boolean,
  grid:number,budget:number,padding=Infinity,
  alternateGoal=false,repairBlockedStart=false):Pt[]{
  const observer=routeGridAuditObserver;
  const started=observer?performance.now():0;
  let expanded=0,found=false;
  try{
  const cellAt=(p:Pt)=>({col:Math.round(p.x/grid),
    row:Math.round(p.y/grid)});
  const cellPoint=(col:number,row:number):Pt=>({x:col*grid,
    y:row*grid});
  // A* visits nearby cells through many edges. Geometry does not change
  // synchronously during one search, so test each grid vertex once.
  const cellClear=new Map<string,boolean>();
  const walkableCell=(col:number,row:number)=>{
    const k=key(col,row),cached=cellClear.get(k);
    if(cached!==undefined)return cached;
    const clear=canStand(cellPoint(col,row));
    cellClear.set(k,clear);
    return clear;
  };
  if(!canStand(to))return [];
  const st=cellAt(from),goal=cellAt(to);
  const startKey=key(st.col,st.row),goalKey=key(goal.col,goal.row);
  // A sub-grid destination never authorizes an unswept chord.
  if(startKey===goalKey)return boundedShortRoute(from,to,canStand,grid);
  // Endpoint rescue: an exact walkable location can snap to an illegal
  // grid vertex. Find a nearby legal vertex with a swept final connector.
  // Do this only after the inexpensive ordinary A* has failed.
  const targets=new Set<string>();
  if(alternateGoal){
    for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
      const col=goal.col+dx,row=goal.row+dy,p=cellPoint(col,row);
      if(walkableCell(col,row)&&sweepPassable(p,to,canStand))
        targets.add(key(col,row));
    }
    if(!targets.size)return [];
  }else targets.add(goalKey);
  const open=new RouteOpenHeap();
  const best=new Map<string,number>();
  const parents=new Map<string,string>();
  // D3.2.10: world-truth recovery can start at a legal *subgrid* position
  // whose nearest grid center is INSIDE a sill or furniture clearance.
  // The old A* seeded that illegal center, then rejected every route
  // because its initial physical connector crossed the obstacle.
  // Seed a few NEARBY, fully swept legal grid starts into this SAME A*;
  // no second global search, actor movement or collision exemption.
  const snapped=cellPoint(st.col,st.row);
  const displacedStart=repairBlockedStart&&
    (!walkableCell(st.col,st.row)||
     !sweepPassable(from,snapped,canStand));
  if(!displacedStart){
    best.set(startKey,0);
    open.push({col:st.col,row:st.row,g:0,f:0});
  }else{
    if(!canStand(from))return [];
    for(let ring=1;ring<=2;ring++)
      for(let dy=-ring;dy<=ring;dy++)
        for(let dx=-ring;dx<=ring;dx++){
          if(Math.max(Math.abs(dx),Math.abs(dy))!==ring)continue;
          const col=st.col+dx,row=st.row+dy;
          if(!walkableCell(col,row))continue;
          const point=cellPoint(col,row);
          // This entry is the only bridge from the actor's exact real
          // position to the rescued grid. Use finer checks than the
          // ordinary grid sweep, so a grazing furniture edge cannot be
          // accepted merely because a 4-unit sample skipped it.
          const span=distance(from,point);
          let connectorSafe=true;
          for(let sample=1,n=Math.max(1,Math.ceil(span/1.25));
              sample<=n;sample++){
            const t=sample/n;
            if(!canStand({x:from.x+(point.x-from.x)*t,
              y:from.y+(point.y-from.y)*t})){
              connectorSafe=false;break;
            }
          }
          if(!connectorSafe)continue;
          const k=key(col,row);
          const g=distance(from,point)/grid;
          if(g>=(best.get(k)??Infinity))continue;
          best.set(k,g);parents.set(k,startKey);
          open.push({col,row,g,
            f:g+Math.hypot(col-goal.col,row-goal.row)});
        }
    if(!open.length)return [];
  }
  const visited=new Set<string>();
  let reachedKey:string|null=null;
  const minX=Math.min(from.x,to.x)-padding,maxX=Math.max(from.x,to.x)+padding;
  const minY=Math.min(from.y,to.y)-padding,maxY=Math.max(from.y,to.y)+padding;
  for(let iter=0;open.length&&iter<budget;iter++){
    const at=open.pop()!,k=key(at.col,at.row);
    if(visited.has(k))continue;visited.add(k);expanded++;
    if(targets.has(k)){reachedKey=k;found=true;break;}
    const atPoint=cellPoint(at.col,at.row);
    for(const [dx,dy,edgeCost] of ROUTE_DIRECTIONS){
      const col=at.col+dx,row=at.row+dy,p=cellPoint(col,row);
      if(padding!==Infinity&&
        (p.x<minX||p.x>maxX||p.y<minY||p.y>maxY))continue;
      if(!walkableCell(col,row))continue;
      // Grid centres alone can lie clear while the straight diagonal
      // between them clips a door-frame corner. Sample the actual travel
      // segment before accepting a nav edge; motor collision uses the
      // same solid-world clearance policy.
      if(!sweepPassable(atPoint,p,canStand))continue;
      if(dx!==0&&dy!==0&&
        (!walkableCell(at.col+dx,at.row)||
         !walkableCell(at.col,at.row+dy)))continue;
      const next=key(col,row),cost=at.g+edgeCost;
      if(cost>=(best.get(next)??Infinity))continue;
      best.set(next,cost);parents.set(next,k);
      open.push({col,row,g:cost,
        f:cost+Math.hypot(col-goal.col,row-goal.row)});
    }
  }
  if(!reachedKey)return [];
  const path:Pt[]=[];
  let cursor=reachedKey;
  while(cursor!==startKey){
    const [col,row]=cursor.split(',').map(Number);
    path.push(cellPoint(col,row));
    const parent=parents.get(cursor);if(!parent)return [];
    cursor=parent;
  }
  path.reverse();
  if(path.length&&!sweepPassable(from,path[0],canStand))return [];
  // Remove collinear small grid legs; retain all corners.
  const compact:Pt[]=[];
  for(let i=0;i<path.length;i++){
    const a=compact.at(-1)??from,b=path[i],c=path[i+1];
    // A repaired start anchor is physically proven from the actor's
    // actual position. Keep that connector: collinearity alone does not
    // prove it safe to skip the anchor beside a solid obstacle.
    if(displacedStart&&i===0){compact.push(b);continue;}
    if(c){
      const cross=(b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x);
      if(Math.abs(cross)<1e-6)continue;
    }
    compact.push(b);
  }
  // The final connector is also collision-tested, not just the grid.
  if(!sweepPassable(compact.at(-1)??from,to,canStand))return [];
  // If close enough use the exact requested endpoint.
  if(distance(compact.at(-1)??from,to)>2)compact.push({...to});
  else compact[compact.length-1]={...to};
  return compact;
  }finally{
    if(observer)observer({from:{...from},to:{...to},grid,expanded,found,
      elapsedMs:performance.now()-started});
  }
}
const actor=(id:string,name:string,side:Side,x:number,y:number,
  heading=-Math.PI/2):Operator=>({
  id,name,side,p:{x,y},heading,path:[],health:side==='blue'?2:1,
  shots:0,fireCd:0,aimLock:false,contacted:false,lastSpotted:null,
});
export const newTacticalState=(owner?:Site|null):TacticalState=>({
  phase:'planning',seconds:0,doors:initialDoors(owner),sparks:[],
  spotted:new Set(),events:['PLAN THE ENTRY'],
  rng:10361,operators:[
    actor('rook','ROOK','blue',282,628,-Math.PI/2),
    actor('moss','MOSS','blue',346,642,-Math.PI/2),
    actor('sentry','SENTRY','red',242,301,Math.PI/2),
    actor('guard','GUARD','red',523,254,Math.PI*.79),
  ],
});
