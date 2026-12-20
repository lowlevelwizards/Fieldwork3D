import type {SessionWorldGeometry} from './breach-world-context.ts';
/** Build 098: room defense positions, spacing and threat-oriented watches. */
import {COVER,WALLS,activeSite,passable,route,doorCenter,segmentsCross,type Door,type Pt} from './breach-core.ts';
import {assessFireLane} from './breach-fire-safety.ts';
import {safetyBodyFor} from './breach-friendly-safety-volume.ts';
import {directionalCoverFrom} from './breach-cover-direction.ts';
import {coverScore} from './breach-defense-scoring.ts';
import {sweptBodyClear} from './breach-navigation.ts';
import {aiSiteIndex,buildAiSiteIndex} from './breach-ai-site-index.ts';
const dist=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
export type Defender={id:string;p:Pt;health:number;defense:Pt|null;
 posture?:'stand'|'crouch'};
export function defenseCandidates(origin:Pt,threat:Pt,doors:Door[],world?:SessionWorldGeometry):Pt[]{
  void threat;
  const options:Pt[]=[];
  const candidates=new Set<string>();
  const consider=(p:Pt,max=220)=>{
    const key=Math.round(p.x)+','+Math.round(p.y);
    if(candidates.has(key)||dist(origin,p)>max||!(world?world.passable(p):passable(p)))return;
    // Defense is an immediate local maneuver, not a full-building mission.
    // A full A* route for EVERY corner/cover candidate caused >5 second
    // pauses when all defenders chose their first position on unpause.
    // Require a valid swept physical corridor instead. Pursuit/search still
    // use authoritative routed navigation when moving across rooms.
    if(!sweptBodyClear(origin,p,doors,8,world))return;
    candidates.add(key);options.push({...p});
  };
  const index=world?aiSiteIndex(world,doors):buildAiSiteIndex(activeSite()??null,COVER,doors);
  for(const anchor of index.anchors)consider(anchor.p,anchor.radius);
  if(world?world.passable(origin):passable(origin))consider(origin);
  return options;
}
export type DefenseOptions={requireFiringLane?:boolean;requireCover?:boolean;targetHeight?:number;purpose?:'observe'|'shelter'};
export function chooseDefense(origin:Pt,threat:Pt,doors:Door[],
  others:Defender[],selfId:string,policy:DefenseOptions={},
 world?:SessionWorldGeometry):Pt|null{
  const options=defenseCandidates(origin,threat,doors,world);
  let best:Pt|null=null,score=-Infinity;
  // The roster and origin cover are unchanged during this pure selection.
  // Prepare once rather than allocating and rescanning per candidate.
  const peers=others.filter(a=>a.id!==selfId&&a.health>0);
  const bodies=peers.map(safetyBodyFor);
  const fixtures=world?.cover??COVER,walls=world?.walls??WALLS;
  const originProtected=directionalCoverFrom(threat,origin,fixtures).crouched;
  for(const p of options){
    const occupancy=peers.some(a=>dist(p,a.defense??a.p)<35);
    const structureProtected=policy.purpose==='shelter'&&(world?
      world.staticWallBlocksRay({a:threat,b:p}):walls.some(w=>segmentsCross({a:threat,b:p},w)));
    const protectedSpot=structureProtected||directionalCoverFrom(threat,p,fixtures).crouched;
    if(policy.requireCover&&(!protectedSpot||occupancy))continue;
    const span=peers.reduce((n,a)=>{
      const separation=dist(p,a.p);
      return n+(separation>55&&separation<160?15:0);
    },0);
    const doorHazard=doors.reduce((penalty,door)=>{
      const distance=dist(p,doorCenter(door));
      return penalty+(distance<24?45:distance<45?10:0);
    },0);
    const travel=dist(origin,p),range=dist(p,threat),facing=range>15?8:0;
    const facts={protected:protectedSpot,shotClear:true,travel,range,
      allyConflict:occupancy,nearDoor:doorHazard>25,approachExposed:!originProtected&&travel>85};
    // A clear lane is an upper bound for either scoring purpose. A candidate
    // which cannot beat the current winner cannot benefit from a costly ray.
    // Reward a distinct line of fire alongside a nearby ally. Retain
    // the existing cover, friendly-fire, sweep and travel constraints.
    const flank=policy.requireFiringLane&&!occupancy&&range>30&&travel>12&&
      peers.some(peer=>{
        const q=peer.defense??peer.p,otherRange=dist(q,threat);
        return otherRange>30&&dist(origin,q)<150&&
          Math.abs((p.x-threat.x)*(q.y-threat.y)-(p.y-threat.y)*(q.x-threat.x))>
          .42*range*otherRange;
      })?34:0;
    const upper=coverScore(facts,policy.purpose)+span+facing+flank;
    if(upper<=score)continue;
    const lane=assessFireLane(p,26,threat,policy.targetHeight??32,fixtures,walls,doors,bodies);
    const firingValue=lane.blocker==='clear';
    if(policy.requireFiringLane&&!firingValue)continue;
    const value=firingValue?upper:coverScore({...facts,shotClear:false},policy.purpose)+span+facing;
    if(value>score){score=value;best=p;}
  }
  return best;
}
/** A defender relocating to fire must have a physically legal shot
 * from the selected position, otherwise retain the present stance and
 * retry after the existing cooldown instead of pacing between blind spots.
 */
export function chooseFiringDefense(origin:Pt,threat:Pt,doors:Door[],
 others:Defender[],selfId:string,targetHeight=32,
 world?:SessionWorldGeometry):Pt|null{
 return chooseDefense(origin,threat,doors,others,selfId,
  {requireFiringLane:true,targetHeight},world);
}
export function watchPoint(p:Pt,doors:Door[],world?:SessionWorldGeometry):Pt|null{
  const room=(world?world.site:activeSite())?.rooms.find(r=>
    p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h);
  const adjacent=room?doors.filter(door=>{
    const center=doorCenter(door);
    return center.x>=room.x-3&&center.x<=room.x+room.w+3&&
      center.y>=room.y-3&&center.y<=room.y+room.h+3;
  }):[];
  const choices=adjacent.length?adjacent:doors;
  let best:Pt|null=null,nearest=Infinity;
  for(const door of choices){const q=doorCenter(door),distance=dist(p,q);
    if(distance<nearest){nearest=distance;best=q;}}
  return best;
}
/** Prefer an observable doorway in the direction of a local estimate.
 * Sample just short of the leaf: an actor can watch a closed door without
 * seeing through it. No route or roster lookup is needed here. */
export function suspectedApproach(origin:Pt,estimate:Pt,doors:Door[],
 world:SessionWorldGeometry):Pt{
 const remaining=dist(origin,estimate);
 const dx=estimate.x-origin.x,dy=estimate.y-origin.y;
 let best=estimate,score=Infinity;
 for(const door of doors){
  const center=doorCenter(door),distance=dist(origin,center);
  if(distance<15||distance>Math.min(220,remaining+18)||
     (dx*(center.x-origin.x)+dy*(center.y-origin.y))<distance*remaining*.75||
     dist(center,estimate)>=remaining)continue;
  const point={x:center.x+(origin.x-center.x)*8/distance,
    y:center.y+(origin.y-center.y)*8/distance};
  const cost=dist(center,estimate)+distance*.25;
  if(cost>=score||assessFireLane(origin,26,point,30,world.cover,
     world.walls,doors).blocker!=='clear')continue;
  best=point;score=cost;
 }
 return {...best};
}
/** Search a few legal points around a noisy estimate, never omniscient
 * access to the hidden source. Avoid pursuing a location inside cover. */
export type InvestigationProbeResult=
  {kind:'pending';cursor:number}|{kind:'exhausted'}|
  {kind:'found';point:Pt;route:Pt[]};
/** Deterministic resumable candidate enumeration with a route-call budget. */
export function probeInvestigationRoute(origin:Pt,target:Pt,cursor:number,
  routeBudget:number,routeFor:(from:Pt,to:Pt)=>Pt[],
  canStand:(p:Pt)=>boolean):InvestigationProbeResult{
  let calls=0;
  for(let i=Math.max(0,Math.floor(cursor));i<25;i++){
    let point=target;
    if(i>0){
      const n=i-1,distance=[17,35,55][Math.floor(n/8)];
      const angle=(n%8)*Math.PI/4;
      point={x:target.x+Math.cos(angle)*distance,
        y:target.y+Math.sin(angle)*distance};
    }
    if(!canStand(point))continue;
    if(calls>=routeBudget)return {kind:'pending',cursor:i};
    calls++;
    const result=routeFor(origin,point);
    if(result.length)return {kind:'found',point:{...point},route:result};
  }
  return {kind:'exhausted'};
}
/** Compatibility for existing synchronous callers. */
export function reachableInvestigation(origin:Pt,target:Pt,
  routeFor:(from:Pt,to:Pt)=>Pt[]=route,
  canStand:(p:Pt)=>boolean=passable):Pt|null{
  const result=probeInvestigationRoute(origin,target,0,25,routeFor,canStand);
  return result.kind==='found'?result.point:null;
}
