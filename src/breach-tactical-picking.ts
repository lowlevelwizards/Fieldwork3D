/** Tactical picking is presentation-aware, but read-only; plan commits
 * cross an explicit semantic boundary rather than living in DOM handlers. */
import {doorCenter,doorLeafSegment,type Pt} from './breach-core.ts';
import {team,liveVisibility,insertPlanNode,type Session,type TeamActor}
 from './breach-game.ts';
import {presentActor,presentCivilian} from './rendering/breach-3d-disclosure-presenter.ts';
import {doorKnown} from './breach-intel.ts';
import {plannedAimHandle} from './breach-plan.ts';
import {interactionTargets,interactionMarkerPoint} from './ui/interaction-targets.ts';
import {casualtyStatusHitPoint,casualtyStatusSelection} from './ui/tactical-person-status.ts';
import type {CivilianActor} from './breach-civilian-types.ts';
import {watchPresentation} from './ui/watch-presentation.ts';
import {resolveTacticalPick,screenSegmentDistance,
 type TacticalPick} from './ui/tactical-target-resolver.ts';
import {tacticalHitProfile} from './ui/touch-hit-targets.ts';
import {routeLineHit} from './breach-route-edit.ts';
import type {DisplayRouteCache} from './breach-route-cache.ts';
const distance=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
export type TacticalPickInput={
 screen:Pt;pointerKind:string;state:Session;replaying:boolean;
 selected:string;selectedNode:number|null;selectedActiveWatch?:boolean;doorFocusId:string|null;personFocusId?:string|null;
 viewMode:'iso'|'top'|'plan2d';
 worldToScreen:(point:Pt,height:number)=>Pt;
 executionProblemStatus:(actor:TeamActor)=>{orderId:number|null}|null;
 executionMarkerPoint:(actor:TeamActor,projected:boolean)=>Pt;
 displayRouteCache:DisplayRouteCache;
};
/** One shared screen-space picker for the visible planning surface.
 * Routes, doors and order handles compete by explicit geometry, never by
 * separate first-match handlers or unseen world information. */
export function pickTacticalTarget(input:TacticalPickInput):TacticalPick|null{
  const {screen,pointerKind,state,replaying,selected,selectedNode,
    doorFocusId,viewMode,worldToScreen,executionProblemStatus,
    executionMarkerPoint,displayRouteCache}=input;
  const uid=(id:string)=>state.operators.find(a=>a.id===id);

  if(replaying)return null;
  const touch=pointerKind==='touch',pen=pointerKind==='pen';
  const people:TacticalPick[]=[];
  const selectedActor=uid(selected);
  const chosen=casualtyStatusSelection(state,input.personFocusId??null,selected);
  const addPerson=(person:TeamActor|CivilianActor,standingHeight:number)=>{
    const down=person.health<=0;
    const body=worldToScreen(person.p,viewMode==='plan2d'?0:down?4:standingHeight);
    const near=down&&!!selectedActor&&selectedActor.health>0&&selectedActor.side==='blue'&&
      distance(person.p,selectedActor.p)<=45;
    people.push({kind:'person',personId:person.id,distancePx:distance(body,screen),
      corePx:touch?20:pen?17:14,
      // Wider fallback for near casualties without letting a large invisible
      // circle beat a precise tap on another marker or door.
      haloPx:near?(touch?32:pen?25:19):undefined});
    if(!down)return;
    const cue=casualtyStatusHitPoint(person,chosen(person),body);
    if(cue)people.push({kind:'person',personId:person.id,distancePx:distance(cue,screen),
      corePx:near?(touch?22:pen?18:12):(touch?15:pen?12:9),interactionDot:true});
  };
  for(const a of state.operators){
    if((a.side!=='red'&&a.health>0)||!presentActor(state,a,false,null))continue;
    addPerson(a,24);
  }
  for(const c of state.civilians){
    if(!presentCivilian(state,c,false,null))continue;
    addPerson(c,18);
  }
  for(const t of interactionTargets(state,selected,state.phase!=='planning')){
    const p=interactionMarkerPoint(t,worldToScreen,viewMode==='plan2d');
    people.push({kind:t.kind,personId:t.kind==='person'?t.id:undefined,electricalId:t.kind==='electrical'?t.id:undefined,objectId:t.kind==='object'?t.id:undefined,
      distancePx:distance(p,screen),corePx:t.glyph==='switch-hint'?(touch?12:pen?9:6):t.kind==='electrical'||t.glyph==='covering'?(touch?22:pen?18:12):touch?15:pen?12:9,interactionDot:true});
  }
  // GO/PAUSE still permit direct operator selection. The rest of the
  // planning surface is deliberately non-interactive while executing.
  if(state.phase!=='planning'){
    return resolveTacticalPick([...people,...team(state).filter(a=>a.health>0).map(a=>({
      kind:'operator' as const,owner:a.id,
      distancePx:distance(worldToScreen(a.p,viewMode==='plan2d'?0:24),screen),
      corePx:touch?24:pen?18:14,haloPx:touch?34:pen?26:21
    }))],selected,input.personFocusId);
  }
  const hits:TacticalPick[]=[...people];
  const actor=uid(selected);
  for(const unit of team(state)){
    if(unit.health<=0)continue;
    const here=worldToScreen(unit.p,viewMode==='plan2d'?0:24);
    // Other squad members have a larger finger target. The selected HERE
    // marker stays precise so nearby floor taps can make micro-adjustments.
    hits.push({kind:'operator',owner:unit.id,distancePx:distance(here,screen),
      corePx:touch?(unit.id===selected?14:26):pen?18:15});
    const problem=executionProblemStatus(unit);
    if(problem?.orderId!=null){
      const marker=executionMarkerPoint(unit,viewMode!=='plan2d');
      const point=viewMode==='plan2d'?worldToScreen(marker,0):marker;
      hits.push({kind:'problem',owner:unit.id,nodeId:problem.orderId,
        distancePx:distance(point,screen),corePx:touch?15:12,haloPx:19});
    }
    for(const node of unit.plan){
      const here=worldToScreen(node.p,8);
      const selectedHandle=unit.id===selected&&node.id===selectedNode;
      // A LOOK/WATCH origin at HERE cannot be dragged into movement.
      if(!(node.kind==='look'&&distance(node.p,unit.p)<5))
        hits.push({kind:'node',owner:unit.id,nodeId:node.id,
          watchOrigin:node.aimMode==='track',
          distancePx:distance(here,screen),
          corePx:touch?(unit.id===selected?19:17):pen?16:13,
          haloPx:selectedHandle&&touch?24:undefined});
      const aimHandle=plannedAimHandle(node);
      if(aimHandle&&node.aimMode!=='track')
        hits.push({kind:'watch',owner:unit.id,nodeId:node.id,
          distancePx:distance(worldToScreen(aimHandle,12),screen),
          corePx:touch?17:pen?15:12,
          haloPx:selectedHandle&&touch?23:undefined});
      if(node.aimPoint&&node.kind==='flash')
        hits.push({kind:'flash',owner:unit.id,nodeId:node.id,
          distancePx:distance(worldToScreen(node.aimPoint,12),screen),
          corePx:touch?17:pen?15:12});
    }
    const hit=routeLineHit(unit.p,unit.plan,screen,
      point=>worldToScreen(point,4),
      unit.id===selected?(touch?14:pen?12:10):(touch?8:pen?7:6),
      (from,to)=>displayRouteCache.get(from,to,state.intel,true).points);
    if(hit)hits.push({kind:'route',owner:unit.id,
      routeIndex:hit.index,routePoint:hit.point,
      distancePx:hit.distancePx,corePx:unit.id===selected?
        (touch?14:pen?12:10):(touch?8:pen?7:6)});
  }
  for(const group of watchPresentation({state,selected,selectedNode,selectedActiveWatch:input.selectedActiveWatch??false,project:worldToScreen})){
    const push=(member:typeof group.next,p:Pt,tab:boolean)=>{
      const kind=member.nodeId===null?'activeWatch' as const:'watch' as const;
      hits.push({kind,owner:member.owner,nodeId:member.nodeId??undefined,watchTab:tab,watchGroupKey:group.key,
        distancePx:tab?Math.hypot(Math.max(0,Math.abs(screen.x-p.x)-group.tabHalfWidth),Math.max(0,Math.abs(screen.y-p.y)-9)):distance(p,screen),
        corePx:tab?(touch?6:3):(touch?15:11)});
    };
    if(group.members.length>1&&!group.expanded)push(group.next,group.tab,true);
    for(const handle of group.handles)push(handle.member,handle.screen,false);
  }
  // Known doors only. The painted leaf and visible door selector own the
  // tap, not a cluster of broad, overlapping circles around the threshold.
  // Interaction reach is checked at commit using the selected command origin.
  if(actor)for(const door of state.doors){
    if(!doorKnown(state.intel,door.id))continue;
    const fraction=liveVisibility(state,doorCenter(door))?
      (door.openFraction??(door.open?1:0)):
      (state.intel.doorMemory.get(door.id)??0);
    const leaf=doorLeafSegment({...door,openFraction:fraction});
    const a=worldToScreen(leaf.a,10),b=worldToScreen(leaf.b,10);
    const center=worldToScreen(doorCenter(door),12);
    const gap=Math.min(screenSegmentDistance(screen,a,b),
      Math.max(0,distance(screen,center)-4));
    hits.push({kind:'door',doorId:door.id,distancePx:gap,
      corePx:touch?(door.id===doorFocusId?15:12):pen?11:9});
  }
  // A directly hit door wins over any Watch annotation; offset handles
  // retain their own interaction space without invisible threshold hitboxes.
  const doorHit=hits.some(h=>h.kind==='door'&&h.distancePx<=h.corePx);
  return resolveTacticalPick(doorHit?hits.filter(h=>h.kind!=='activeWatch'&&h.kind!=='watch'):hits,selected,input.personFocusId);
}

/** Authoritative plan insertion, without HUD or pointer event side effects. */
export type RouteWaypointInsertion=
 | {status:'miss'}
 | {status:'blocked';index:number;point:Pt}
 | {status:'inserted';index:number;point:Pt;nodeId:number};
export function insertTacticalRouteWaypoint(input:{
 state:Session;selected:string;screen:Pt;pointerKind:string;
 worldToScreen:(p:Pt,height:number)=>Pt;
 displayRouteCache:DisplayRouteCache;
}):RouteWaypointInsertion{
 const {state,selected,screen,pointerKind,worldToScreen,displayRouteCache}=input;
 const actor=state.operators.find(a=>a.id===selected);
 if(!actor||state.phase!=='planning')return {status:'miss'};
 const hit=routeLineHit(actor.p,actor.plan,screen,
   point=>worldToScreen(point,4),tacticalHitProfile(pointerKind).route,
   (from,to)=>displayRouteCache.get(from,to,state.intel,true).points);
 if(!hit)return {status:'miss'};
 const nodeId=state.nextId;
 if(!insertPlanNode(state,selected,hit.index,hit.point))
   return {status:'blocked',index:hit.index,point:hit.point};
 return {status:'inserted',index:hit.index,point:hit.point,nodeId};
}
