import {paintUtilityAreaPreview,utilityAreaPreview} from './ui/utility-area-preview.ts';
/** 2D authored-order route and marker presentation. No movement authority. */
import {W,H,type Pt} from './breach-core.ts';

import {type Session,type TeamActor,team,plannedFlashTrajectory} from './breach-game.ts';
import type {MissionRecorder} from './breach-replay.ts';
import type {DisplayRouteCache} from './breach-route-cache.ts';
import {plannedAimHandle} from './breach-plan.ts';
import {paintWatchPresentation} from './ui/watch-presentation.ts';
import {activeWatchTarget} from './ui/active-watch-marker.ts';
import {orderVisualScopes} from './ui/order-visual-state.ts';
import {paintPassageRanks} from './ui/passage-rank-badges.ts';
import {selectedActionTarget} from './breach-action-target-marker.ts';
export type Route2DFrame={
 state:Session;replaying:boolean;selected:string;selectedNode:number|null;
 selectedActiveWatch:boolean;draggingNode:Pt|null;draggingWatchTarget:boolean;
 trace:Pt[]|null;cursor:Pt|null;looking:boolean;
 replayPlanVersion:'active'|'original';replayPlanScope:'all'|'selected'|'none';
 recorder:MissionRecorder;
};
export function createBreach2DRouteOverlays(config:{
 draw:CanvasRenderingContext2D;
 line:(a:Pt,b:Pt,color:string,width:number)=>void;
 circle:(x:number,y:number,r:number,color:string)=>void;
 getFrame:()=>Route2DFrame;
 uid:(id:string)=>TeamActor|undefined;
 colorFor:(id:string)=>string;
 displayRouteCache:DisplayRouteCache;
}){
 const {draw,line,circle,getFrame,uid,colorFor,displayRouteCache}=config;
function draftRouteNeighbors(){
  const {selected,selectedNode,draggingNode,draggingWatchTarget}=getFrame();
  const actor=uid(selected);
  if(!actor||selectedNode===null||!draggingNode||draggingWatchTarget)return null;
  const index=actor.plan.findIndex(n=>n.id===selectedNode);
  if(index<0||!['move','door'].includes(actor.plan[index].kind))return null;
  const prior=actor.plan.slice(0,index).reverse().find(n=>
    n.kind==='move'||n.kind==='door')?.p??actor.p;
  const next=actor.plan.slice(index+1).find(n=>
    n.kind==='move'||n.kind==='door')?.p??null;
  return {prior,point:draggingNode,next};
}
/** Persistent active WATCH cue, independent of consumed route nodes.
 * Both Floor Plan and 3D overlay call this with coordinates in their own
 * projection. Every teammate's active target is visible, selected is bright.
 */
function drawActiveWatchMarker(from:Pt,to:Pt,color:string,highlight:boolean,
  callsign:string){
  draw.save();
  draw.globalAlpha=highlight?.94:.67;
  draw.strokeStyle=color;draw.fillStyle=color;
  draw.lineWidth=highlight?2.4:1.6;
  draw.setLineDash([4,6]);draw.beginPath();
  draw.moveTo(from.x,from.y);draw.lineTo(to.x,to.y);draw.stroke();
  draw.setLineDash([]);
  const radius=highlight?12:10;
  draw.beginPath();draw.arc(to.x,to.y,radius,0,Math.PI*2);draw.stroke();
  draw.beginPath();draw.moveTo(to.x-radius-5,to.y);
  draw.lineTo(to.x-radius+2,to.y);draw.moveTo(to.x+radius-2,to.y);
  draw.lineTo(to.x+radius+5,to.y);
  draw.moveTo(to.x,to.y-radius-5);draw.lineTo(to.x,to.y-radius+2);
  draw.moveTo(to.x,to.y+radius-2);draw.lineTo(to.x,to.y+radius+5);
  draw.stroke();
  draw.beginPath();draw.arc(to.x,to.y,2.8,0,Math.PI*2);draw.fill();
  draw.font='700 12px "Saira Condensed",sans-serif';
  draw.textAlign='left';
  draw.fillText(highlight?'WATCH · '+callsign:'WATCH',
    to.x+radius+8,to.y-radius-4);
  draw.restore();
}

/** Authored historical orders, not recomputed motor navigation. */
function replayPlanFor(a:TeamActor){
  const {replaying,replayPlanVersion,recorder}=getFrame();
  const initial=replaying&&replayPlanVersion==='original'?
    recorder.plans.initial(a.id):null;
  return {nodes:initial?.nodes??a.plan,
    origin:initial?.origin??a.p};
}
function paths(){
  const {state,replaying,selected,selectedNode,selectedActiveWatch,draggingNode,draggingWatchTarget,trace,cursor,looking,replayPlanVersion,replayPlanScope}=getFrame();
  for(const a of team(state)){
    if(a.health<=0&&(!replaying||replayPlanVersion!=='original'))continue;
    if(replaying&&(replayPlanScope==='none'||
      replayPlanScope==='selected'&&a.id!==selected))continue;
    const c=colorFor(a.id);
    const {nodes:plan,origin}=replayPlanFor(a);
    const muted=!replaying&&a.id!==selected;
    const activeTarget=activeWatchTarget(a);
    if(activeTarget&&(!replaying||replayPlanVersion==='active')&&replaying){
      draw.save();draw.globalAlpha=muted?.30:1;
      drawActiveWatchMarker(a.p,
        a.id===selected&&selectedActiveWatch&&draggingNode?
          draggingNode:activeTarget,c,a.id===selected,a.name);
      draw.restore();
    }
    const visual=orderVisualScopes(plan,{
      watch:a.aimInstruction?.mode==='track',pace:a.pace,
      posture:a.posture,fire:a.firePolicy
    });
    if(plan.length){
      draw.beginPath();draw.moveTo(origin.x,origin.y);
      let from=origin;
      for(const node of plan){
        if(node.kind==='move'||node.kind==='door'){
          const course=displayRouteCache.get(from,node.p,state.intel,state.phase==='planning').points;
          for(const p of course)draw.lineTo(p.x,p.y);
          from=node.p;
        }else if(node.kind==='evacuate'){
          const patient=state.operators.find(p=>p.id===node.patientId)??
            state.civilians.find(p=>p.id===node.patientId);
          for(const stop of [patient?.p,...(node.transportPath??[]),node.p]){
            if(!stop)continue;
            const course=displayRouteCache.get(from,stop,state.intel,
              state.phase==='planning').points;
            for(const p of course)draw.lineTo(p.x,p.y);
            from=stop;
          }
        }else if(node.kind==='pie'&&node.arc?.length){
          for(const p of node.arc)draw.lineTo(p.x,p.y);
          from=node.p;
        }
      }
      draw.strokeStyle=c;draw.globalAlpha=a.id===selected?.94:muted?.18:.40;
      draw.lineWidth=a.id===selected?2.6:1.6;
      draw.setLineDash([8,4]);draw.stroke();draw.setLineDash([]);
      draw.globalAlpha=1;
    }
    if(a.id===selected){
      let previous=a.p;
      for(let i=0;i<plan.length;i++){
        const node=plan[i];
        if(node.kind==='move'||node.kind==='door'){
          // A longer, amber dash reads as RUN without needing another label.
          const previewCourse=displayRouteCache.get(previous,node.p,state.intel,
            state.phase==='planning');
          if(previewCourse.narrowOnly){
            // Same route knowledge as 3D. An amber fine dash warns of a
            // likely narrow passage, without promising an actual squeeze.
            draw.save();draw.strokeStyle='#e7b980';draw.globalAlpha=.88;
            draw.lineWidth=2.7;draw.setLineDash([2,4]);draw.beginPath();
            draw.moveTo(previous.x,previous.y);
            for(const point of previewCourse.points)draw.lineTo(point.x,point.y);
            draw.stroke();draw.restore();
            draw.save();draw.fillStyle='#e7b980';
            draw.font='700 11px "Saira Condensed",sans-serif';
            draw.textAlign='left';
            draw.fillText('NARROW',node.p.x+12,node.p.y+20);
            draw.restore();
          }
          if(visual[i].before.pace==='run'){
            const steps=previewCourse.points;
            draw.save();draw.strokeStyle='#f0ce8e';draw.globalAlpha=.68;
            draw.lineWidth=2.2;draw.setLineDash([11,3]);draw.beginPath();
            draw.moveTo(previous.x,previous.y);
            for(const p of steps)draw.lineTo(p.x,p.y);
            draw.stroke();draw.restore();
          }
          previous=node.p;
        }else if(node.kind==='pie')previous=node.p;
      }
    }
    // Selected WATCH instructions remain readable throughout the route they
    // govern, without cluttering unselected operators' plans.
    if(a.id===selected){
      let previous=a.p;
      for(let i=0;i<plan.length;i++){
        const node=plan[i];
        if((node.kind==='move'||node.kind==='door')&&visual[i].before.watch){
          const course=displayRouteCache.get(previous,node.p,state.intel,
            state.phase==='planning').points;
          draw.save();draw.strokeStyle='#e6c990';draw.globalAlpha=.73;
          draw.lineWidth=3.2;draw.setLineDash([3,6]);draw.beginPath();
          draw.moveTo(previous.x,previous.y);
          for(const point of course)draw.lineTo(point.x,point.y);
          draw.stroke();draw.restore();
        }
        if(node.kind==='move'||node.kind==='door'||node.kind==='pie')
          previous=node.p;
      }
    }
    draw.save();draw.globalAlpha=muted?.32:1;
    for(let i=0;i<plan.length;i++){
      const n=plan[i],selectedNow=a.id===selected&&selectedNode===n.id;
      const semantics=visual[i];
      const point=selectedNow&&draggingNode&&!draggingWatchTarget&&n.kind!=='flash'?
        draggingNode:n.p;
      // Waypoints remain clickable, but ordinary route dots do not compete
      // with the Q3 threshold-order numbers or operator labels.
      circle(point.x,point.y,selectedNow?10:
        n.kind==='door'?7:a.id===selected?6:4,
        selectedNow?'#ecd29f':n.kind==='move'?c:'#c8ae7f');
      if(selectedNow)circle(point.x,point.y,3,'#263836');
      if(n.kind==='evacuate'&&a.id===selected){
        for(const bend of n.transportPath??[])
          circle(bend.x,bend.y,4.6,'#e3b989');
        draw.save();draw.fillStyle='#e9c79e';
        draw.font='700 11px "Saira Condensed",sans-serif';
        draw.fillText(n.transportMode==='carry'?'CARRY ROUTE':'DRAG ROUTE',
          point.x+12,point.y-14);draw.restore();
      }
      const aimHandle=plannedAimHandle(n);
      if(n.facing!==undefined&&!aimHandle){
        const end={x:point.x+Math.cos(n.facing)*40,
          y:point.y+Math.sin(n.facing)*40};
        line(point,end,c,2.1);circle(end.x,end.y,2.2,c);
      }
      if(aimHandle&&(replaying||n.aimMode!=='track')){
        const watched=selectedNow&&draggingWatchTarget&&draggingNode?
          draggingNode:aimHandle;
        line(point,watched,c,1.8);
        circle(watched.x,watched.y,selectedNow?9:7,c);
        circle(watched.x,watched.y,3,'#203732');
        draw.textAlign='left';draw.font='700 12px "Saira Condensed",sans-serif';
        draw.fillStyle=n.aimMode==='track'?'#e8cba2':'#d5e8de';
        draw.fillText(n.aimMode==='track'?'WATCH':'LOOK',point.x+12,point.y-12);
      }else if(n.aimMode==='fixed'||(n.aimMode==='free'&&n.facing!==undefined)){
        draw.textAlign='left';draw.font='700 12px "Saira Condensed",sans-serif';
        draw.fillStyle='#d5e8de';
        draw.fillText(n.aimLabel==='strafe'?'HOLD DIR':'LOOK',
          point.x+12,point.y-12);
      }
      if(semantics.watchEnds&&n.facing===undefined){
        draw.textAlign='left';draw.font='bold 11px "Saira Condensed",sans-serif';
        draw.fillStyle='#ead5ad';
        draw.fillText('AUTO',point.x+12,point.y-12);
      }
      if(semantics.suppressionPoint){
        const target=semantics.suppressionPoint;
        draw.save();draw.strokeStyle='#e9a883';draw.lineWidth=1.8;
        draw.setLineDash([4,4]);draw.beginPath();
        draw.moveTo(point.x,point.y);draw.lineTo(target.x,target.y);draw.stroke();
        draw.setLineDash([]);draw.beginPath();
        draw.arc(target.x,target.y,20,0,Math.PI*2);draw.stroke();
        draw.restore();
      }
      if(n.kind==='flash'&&n.aimPoint){
        const path=plannedFlashTrajectory(state,a,n);
        const landing=selectedNow&&draggingNode?draggingNode:n.aimPoint;
        const points=path?.points??[n.p,landing];
        const utilityColor=n.utilityItem==='smoke'?'#a6bdc5':n.utilityItem==='frag'?'#d49b83':'#f3c67e';
        draw.strokeStyle=utilityColor;draw.lineWidth=2.5;
        draw.setLineDash([5,5]);draw.beginPath();
        draw.moveTo(points[0].x,points[0].y);
        for(const p of points.slice(1))draw.lineTo(p.x,p.y);
        draw.stroke();draw.setLineDash([]);
        if(!replaying&&a.id===selected){
          const item=n.utilityItem??'flashbang';
          paintUtilityAreaPreview(draw,utilityAreaPreview(state,landing,item),p=>p,item);
        }
        circle(landing.x,landing.y,selectedNow?11:9,utilityColor);
        draw.fillStyle='#1d2624';draw.font='600 12px "Work Sans",sans-serif';
        draw.textAlign='center';draw.fillText(n.utilityItem==='smoke'?'S':n.utilityItem==='frag'?'G':'F',landing.x,landing.y+4);
      }
      // Per-node state persists into subsequent legs, not the leg arriving
      // at this node. This matches the shared orderVisualScopes contract.
      if(a.id===selected&&(n.postureState||n.paceState||n.firePolicyState)){
        draw.save();draw.fillStyle='#a2d7c9';
        draw.font='600 11px "Work Sans",sans-serif';
        draw.textAlign='left';
        draw.fillText([n.postureState?.toUpperCase(),
          n.paceState?.toUpperCase(),n.firePolicyState?.toUpperCase()]
          .filter(Boolean).join(' · '),point.x+12,point.y+26);
        draw.restore();
      }
      if(n.kind==='move'&&n.moveMode==='strafe'){
        draw.textAlign='left';draw.font='700 12px "Saira Condensed",sans-serif';
        draw.fillStyle='#b8e7dd';
        draw.fillText('HOLD DIR',point.x+12,point.y-11);
      }
      if(n.kind==='pie'&&n.pivot&&n.arc?.length){
        draw.save();
        draw.strokeStyle=c;draw.lineWidth=3.2;
        draw.setLineDash([4,3]);draw.beginPath();
        const first=plan[i-1]?.p??origin;
        draw.moveTo(first.x,first.y);
        for(const step of n.arc)draw.lineTo(step.x,step.y);
        draw.stroke();draw.setLineDash([]);
        line(point,n.pivot,'#d6b18b83',1.1);
        draw.fillStyle='#eacda0';draw.font='700 12px "Saira Condensed",sans-serif';
        draw.fillText(n.pieSide==='cw'?'PIE ↷':'PIE ↶',point.x+12,point.y-11);
        draw.restore();
      }
      if(n.kind==='door'||n.kind==='wait'||n.kind==='holdClear'||n.kind==='sync'){
        draw.textAlign='left';draw.font='700 12px "Saira Condensed",sans-serif';
        draw.fillStyle='#e7c797';
        draw.fillText(n.kind==='door'?(n.method??'open').toUpperCase():
          n.kind==='wait'||n.kind==='holdClear'?'◷ WAIT':n.kind.toUpperCase(),
          point.x+11,point.y-9);
      }
    }
    draw.restore();
    // A suppression order issued HERE belongs to the operator, not a node.
    if(a.id===selected&&a.firePolicy==='suppress'&&a.suppressPoint){
      draw.save();draw.strokeStyle='#e9a883';draw.lineWidth=1.8;
      draw.setLineDash([4,4]);draw.beginPath();
      draw.moveTo(a.p.x,a.p.y);
      draw.lineTo(a.suppressPoint.x,a.suppressPoint.y);draw.stroke();
      draw.setLineDash([]);draw.beginPath();
      draw.arc(a.suppressPoint.x,a.suppressPoint.y,20,0,Math.PI*2);
      draw.stroke();draw.restore();
    }
  }
  // Q3: only actual threshold-crossing plans get muted entry order.
  // The tiny per-session preview is cached and never runs a new route
  // search until the player changes a plan.
  paintPassageRanks(state,draw,p=>p,colorFor,selected,replaying);
  if(!replaying){
    const a=uid(selected),target=a?
      selectedActionTarget(state,a,selectedNode):null;
    if(target){
      // White dot, dark backing; never a giant target ring or extra label.
      draw.save();
      draw.fillStyle='#152b2b';draw.strokeStyle='#f5f4e8';
      draw.lineWidth=2.5;
      draw.beginPath();draw.arc(target.p.x,target.p.y-13,5.8,0,
        Math.PI*2);draw.fill();draw.stroke();
      draw.beginPath();draw.arc(target.p.x,target.p.y-13,2.3,0,
        Math.PI*2);draw.fillStyle='#f5f4e8';draw.fill();
      draw.restore();
    }
  }
const draft=draftRouteNeighbors();
  if(draft){
    draw.save();draw.strokeStyle='#d5cb9d';draw.globalAlpha=.75;
    draw.lineWidth=2;draw.setLineDash([5,5]);
    draw.beginPath();draw.moveTo(draft.prior.x,draft.prior.y);
    draw.lineTo(draft.point.x,draft.point.y);
    if(draft.next)draw.lineTo(draft.next.x,draft.next.y);
    draw.stroke();draw.setLineDash([]);draw.fillStyle='#d5cb9d';
    draw.font='700 11px "Saira Condensed",sans-serif';
    draw.fillText('DRAFT',draft.point.x+13,draft.point.y-14);
    draw.restore();
  }
  if(trace&&trace.length>=1&&cursor){
    draw.beginPath();draw.moveTo(trace[0].x,trace[0].y);
    [...trace.slice(1),cursor].forEach(p=>draw.lineTo(p.x,p.y));
    draw.strokeStyle='#e4c998';draw.lineWidth=3;draw.stroke();
  }else if(cursor&&state.phase==='planning'){
    const a=uid(selected);
    if(a&&a.health>0&&cursor.x>=0&&cursor.x<W&&cursor.y>=0&&cursor.y<H){
      const start=a.plan.at(-1)?.p??a.p;
      draw.setLineDash([3,7]);line(start,cursor,
        looking?'#d8ad79':'rgba(193,219,213,.30)',1.4);
      draw.setLineDash([]);
    }
  }
}

 function drawLiveWatchMarkers(project:(p:Pt,height:number)=>Pt){
  const frame=getFrame();if(frame.replaying)return;
  paintWatchPresentation(draw,{...frame,project},colorFor);
 }
 return {paths,draftRouteNeighbors,drawActiveWatchMarker,replayPlanFor,drawLiveWatchMarkers};
}
