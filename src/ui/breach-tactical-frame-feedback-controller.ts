import {informationAge,informationVisible} from '../breach-information.ts';
/** Roadmap 2 Stage 4: tactical command feedback and preview presentation.
 * The live simulation owns blocking, order feasibility and all mutations.
 */
import {type Pt} from '../breach-core.ts';
import {sessionWorldGeometry} from '../breach-world-context.ts';
import {insideTacticalBounds} from './aim-target.ts';
import {team,finalPoint,type Session,type TeamActor} from '../breach-game.ts';
import {canRelocateCover,coverPushDistance} from '../breach-movable-cover.ts';
import {angleDifference} from '../breach-plan.ts';
import type {TacticalPointer} from '../breach-canvas-gesture-controller.ts';
import type {createTacticalHudController} from './tactical-hud-controller.ts';
import type {TacticalFeedback,TacticalOrderPreview} from './tactical-feedback.ts';
import {KnownRoutePreviewSampler} from './known-route-preview.ts';
import {utilityAreaPreview} from './utility-area-preview.ts';
export type FrameFeedbackState={
 state:Session;replaying:boolean;selected:string;
 feedbackDraw:CanvasRenderingContext2D|null;
 dpr:number;cssW:number;cssH:number;
 activePointers:ReadonlyMap<number,TacticalPointer>;
 cursor:Pt|null;previewHover:boolean;
 hudController:ReturnType<typeof createTacticalHudController>;
 flashMode:boolean;throwableItem:'flashbang'|'smoke'|'frag';firePlacement:'suppress'|null;
 evacMode:{patientId:string;mode:'drag'|'carry'}|null;pushMode:boolean;
 uid:(id:string)=>TeamActor|undefined;
 selectedPlanNode:()=>TeamActor['plan'][number]|undefined;
 tacticalFeedback:TacticalFeedback;
 worldToScreen:(p:Pt,height?:number)=>Pt;
 reducedMotion:boolean;
};
const distance=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
export function createBreachTacticalFrameFeedbackController(config:{
 snapshot:()=>FrameFeedbackState;
 warn:()=>void;
}){
 const blockedEpisode=new Map<string,string>();
 const routePreview=new KnownRoutePreviewSampler();
 let feedbackSession:Session|null=null;
 let previousSelection:string|null=null;
 let wasReplaying=false;
 function rejectAt(pt:Pt,reason:string):void{
  const {state,hudController}=config.snapshot();
  state.events.push(reason);
  hudController.rejectAttempt(pt,reason,config.warn);
 }
 function draw(studioOccludesTactical:boolean):void{
 const {state,replaying,selected,feedbackDraw,dpr,cssW,cssH,
   activePointers,cursor,previewHover,hudController,flashMode,throwableItem,firePlacement,
   evacMode,pushMode,uid,selectedPlanNode,tacticalFeedback,worldToScreen,
   reducedMotion}=config.snapshot();
  if(feedbackSession!==state||wasReplaying!==replaying){
    if(feedbackSession!==null)tacticalFeedback.clear?.();
    blockedEpisode.clear();routePreview.reset();
    feedbackSession=state;wasReplaying=replaying;
  }
  if(previousSelection!==selected){routePreview.reset();previousSelection=selected;}
  // Replay frames must not consume live blocked-episode identity.
  // One local, intelligible pulse per distinct blocked episode.
  if(!replaying)for(const actor of team(state)){
    const old=blockedEpisode.get(actor.id);
    if(actor.blockedTime<.3||actor.lastBlocker==='clear'){
      blockedEpisode.delete(actor.id);continue;
    }
    if(actor.blockedTime>=.95&&(old!==actor.lastBlocker)){
      blockedEpisode.set(actor.id,actor.lastBlocker);
      tacticalFeedback.emit('error',actor.p,
        actor.lastBlocker==='furniture'?'OBSTRUCTED':actor.lastBlocker);
    }
  }
  if(feedbackDraw&&!studioOccludesTactical){
    feedbackDraw.setTransform(dpr,0,0,dpr,0,0);
    feedbackDraw.clearRect(0,0,cssW,cssH);
    const actor=uid(selected);
    const authoringPointer=activePointers.size===1?
      [...activePointers.values()][0]:null;
    const canPreview=state.phase==='planning'&&!replaying&&
      !!cursor&&(previewHover||!!authoringPointer)&&
      (!authoringPointer||!['cameraMulti','cameraOrbit','cameraPan'].includes(
        authoringPointer.mode))&&
      insideTacticalBounds(cursor,sessionWorldGeometry(state).bounds);
    const orderMode=hudController.facing.looking?hudController.facing.lookMode:flashMode?(throwableItem==='flashbang'?'flash':throwableItem):
      firePlacement??evacMode?.mode;
    const origin=hudController.facing.looking?
      (selectedPlanNode()?.p??(hudController.facing.armedOrigin==='here'?actor?.p:
        actor?finalPoint(actor):undefined)):
      actor?finalPoint(actor):undefined;
    const preview:TacticalOrderPreview|undefined=canPreview&&actor&&origin&&
      orderMode?{origin,direction:cursor!,mode:orderMode,
        ...(flashMode?{utilityArea:utilityAreaPreview(state,cursor!,throwableItem)}:{})}:undefined;
    // Only briefing intel participates: preview is not a promise of a
    // traversable physical route once undiscovered obstacles are revealed.
    const showingMove=canPreview&&actor&&!orderMode&&!pushMode&&
      (!authoringPointer||
       authoringPointer.mode==='route'||authoringPointer.mode==='undecided');
    const proposal=showingMove?
      routePreview.sample(finalPoint(actor),cursor!,state.intel,
        performance.now(),state.objectRevision):null;
    if(showingMove&&!proposal&&cursor){
      const target=worldToScreen(cursor,7);
      if(Number.isFinite(target.x+target.y)){
        feedbackDraw.save();feedbackDraw.strokeStyle='#d7d5aa';feedbackDraw.globalAlpha=.6;
        feedbackDraw.setLineDash([3,4]);feedbackDraw.lineWidth=1.5;
        feedbackDraw.beginPath();feedbackDraw.arc(target.x,target.y,8,0,Math.PI*2);feedbackDraw.stroke();
        feedbackDraw.restore();
      }
    }
    if(proposal){
      const target=worldToScreen(proposal.to,7);
      feedbackDraw.save();
      const reachable=proposal.kind!=='unavailable';
      feedbackDraw.strokeStyle=proposal.kind==='narrow'?'#e8b97c':
        reachable?'#a6d4c4':'#d68e83';
      feedbackDraw.fillStyle=feedbackDraw.strokeStyle;
      feedbackDraw.lineWidth=2;
      feedbackDraw.globalAlpha=.75;
      feedbackDraw.setLineDash(reachable?[5,5]:[2,5]);
      if(reachable){
        const start=worldToScreen(proposal.from,7);
        feedbackDraw.beginPath();feedbackDraw.moveTo(start.x,start.y);
        for(const step of proposal.points){
          const point=worldToScreen(step,7);
          feedbackDraw.lineTo(point.x,point.y);
        }
        feedbackDraw.stroke();
      }
      feedbackDraw.setLineDash([]);
      feedbackDraw.beginPath();
      feedbackDraw.arc(target.x,target.y,reachable?8:11,0,Math.PI*2);
      feedbackDraw.stroke();
      feedbackDraw.globalAlpha=.91;
      feedbackDraw.font='600 10px "Work Sans",sans-serif';
      feedbackDraw.textAlign='center';
      feedbackDraw.fillText(proposal.kind==='normal'?'KNOWN PATH':
        proposal.kind==='narrow'?'NARROW PASSAGE':'NO KNOWN ROUTE',
        target.x,target.y-19);
      feedbackDraw.restore();
    }
    if(!replaying)tacticalFeedback.draw(feedbackDraw,p=>worldToScreen(p,7),
      performance.now(),preview,reducedMotion,{width:cssW,height:cssH});
    // Keep world markers intact; text is a bounded, non-overlapping live HUD layer.
    // Newest visible report per door wins, never replay or future knowledge.
    if(!replaying){
      const labels:{x:number;y:number;w:number;h:number}[]=[];
      const seenDoors=new Set<string>();
      const reports=state.intel.information?.reports??[];
      feedbackDraw.save();feedbackDraw.font='600 10px sans-serif';feedbackDraw.textAlign='center';
      for(let i=reports.length-1;i>=0&&labels.length<8;i--){
        const report=reports[i];
        if(!informationVisible(report,state.seconds)||seenDoors.has(report.doorId))continue;
        seenDoors.add(report.doorId);
        const at=worldToScreen(report.p,24);
        const label=report.clue+' · '+informationAge(report.at,state.seconds);
        const w=feedbackDraw.measureText(label).width+12;
        const box={x:at.x-w/2,y:at.y-21,w,h:16};
        if(box.x<4||box.y<4||box.x+w>cssW-4||box.y+box.h>cssH-4)continue;
        if(labels.some(b=>box.x<b.x+b.w+4&&box.x+box.w+4>b.x&&box.y<b.y+b.h+4&&box.y+box.h+4>b.y))continue;
        labels.push(box);
        feedbackDraw.fillStyle='rgba(27,30,30,.82)';feedbackDraw.fillRect(box.x,box.y,w,box.h);
        feedbackDraw.fillStyle='#a1c9da';feedbackDraw.fillText(label,at.x,at.y-9);
      }
      feedbackDraw.restore();
    }
    // Door badges use only player-known state. Personal replay has a separate
    // historical renderer and must never receive this live HUD annotation.
    if(!replaying)for(const door of state.doors){
      if(!state.intel.doors.has(door.id))continue;
      const known=state.intel.mode==='full-view'?door:state.intel.doorToolMemory?.get(door.id);
      const label=known?.wedged?'WEDGED':known?.chargePrepared?'UTILITY READY':null;
      if(!label)continue;
      const at=worldToScreen({x:(door.a.x+door.b.x)/2,y:(door.a.y+door.b.y)/2},18);
      if(at.x<0||at.y<0||at.x>cssW||at.y>cssH)continue;
      feedbackDraw.save();feedbackDraw.font='600 10px sans-serif';feedbackDraw.textAlign='center';
      const width=feedbackDraw.measureText(label).width+12;
      feedbackDraw.fillStyle='rgba(27,30,30,.88)';feedbackDraw.fillRect(at.x-width/2,at.y-21,width,16);
      feedbackDraw.fillStyle='#e8c38d';feedbackDraw.fillText(label,at.x,at.y-9);
      feedbackDraw.restore();
    }
    // The flash itself is known (our own thrown device), even when a room
    // is fogged or a wall is between the camera and the detonation. The
    // over-fog ring reveals no enemies, occupants or hidden architecture.
    if(!replaying)for(const burst of state.flashBursts){
      const strength=Math.max(0,1-burst.age/.7);
      if(strength<=0)continue;
      const at=worldToScreen(burst.p,17);
      if(!Number.isFinite(at.x+at.y))continue;
      feedbackDraw.save();
      feedbackDraw.globalAlpha=.84*strength;
      feedbackDraw.strokeStyle=burst.utilityItem==='frag'?'#d39b70':'#fff5c7';
      feedbackDraw.fillStyle='#fff9e6';
      feedbackDraw.lineWidth=3+strength*2;
      feedbackDraw.beginPath();
      feedbackDraw.arc(at.x,at.y,reducedMotion?30:10+(1-strength)*57,0,Math.PI*2);
      feedbackDraw.stroke();
      feedbackDraw.globalAlpha=.78*strength*strength;
      feedbackDraw.beginPath();
      feedbackDraw.arc(at.x,at.y,reducedMotion?12:8+strength*14,0,Math.PI*2);
      feedbackDraw.fill();
      feedbackDraw.restore();
    }
    // Direction-only preview of an authored furniture push. The authoritative
    // simulation still decides how far the real object can move on contact;
    // this never mutates cover, reveals unknown obstacles, or guarantees travel.
    if(pushMode&&state.phase==='planning'&&!replaying&&actor){
      const from=selectedPlanNode()?.p??finalPoint(actor);
      // Find the nearest known movable cover in one pass. Sorting and
      // allocating a candidate array every RAF is unnecessary here.
      let candidate:{object:(typeof state.coverState)[number];index:number;range:number}|undefined;
      for(let index=0;index<state.coverState.length;index++){
        const object=state.coverState[index];
        if(!state.intel.cover.has(index)||!canRelocateCover(object))continue;
        const range=distance(from,{x:object.x,y:object.y});
        if(range>=Math.max(object.w,object.h)/2+43)continue;
        if(!candidate||range<candidate.range){
          candidate={object,index,range};
        }
      }
      if(candidate){
        const obj=candidate.object,center={x:obj.x,y:obj.y};
        const base=Math.atan2(obj.y-from.y,obj.x-from.x);
        const aimed=canPreview&&cursor&&distance(cursor,center)>4?
          Math.atan2(cursor.y-center.y,cursor.x-center.x):base;
        const yaw=base+Math.max(-Math.PI*4/9,Math.min(Math.PI*4/9,
          angleDifference(base,aimed)));
        const dist=Math.max(7,coverPushDistance(obj));
        const end={x:obj.x+Math.cos(yaw)*dist,
          y:obj.y+Math.sin(yaw)*dist};
        const startPx=worldToScreen(center,13),endPx=worldToScreen(end,13);
        feedbackDraw.save();
        // This is the exact currently chosen prop, not a free-floating
        // direction marker. The same white dot persists on queued PUSH.
        feedbackDraw.fillStyle='#f5f4e8';
        feedbackDraw.beginPath();
        feedbackDraw.arc(startPx.x,startPx.y-17,4.5,0,Math.PI*2);
        feedbackDraw.fill();
        feedbackDraw.strokeStyle='#e4c998';feedbackDraw.fillStyle='#e4c998';
        feedbackDraw.lineWidth=2.4;feedbackDraw.setLineDash([5,4]);
        feedbackDraw.beginPath();feedbackDraw.arc(startPx.x,startPx.y,15,
          0,Math.PI*2);feedbackDraw.stroke();
        feedbackDraw.setLineDash([]);
        feedbackDraw.beginPath();feedbackDraw.moveTo(startPx.x,startPx.y);
        feedbackDraw.lineTo(endPx.x,endPx.y);feedbackDraw.stroke();
        const direction=Math.atan2(endPx.y-startPx.y,endPx.x-startPx.x);
        feedbackDraw.beginPath();feedbackDraw.moveTo(endPx.x,endPx.y);
        for(const side of [-1,1])
          feedbackDraw.lineTo(endPx.x-Math.cos(direction+side*.48)*13,
            endPx.y-Math.sin(direction+side*.48)*13);
        feedbackDraw.closePath();feedbackDraw.fill();
        feedbackDraw.restore();
      }
    }
  }

}



 return {draw,rejectAt,reset:()=>{blockedEpisode.clear();routePreview.reset();feedbackSession=null;previousSelection=null;wasReplaying=false;}};
}
