import {playerAimInstruction} from './breach-order-lifecycle.ts';
/** Build 121: replay pose facts recorded at fixed simulation time.
 * A bounded step-event stream reconstructs contacts from *time*, not render dt.
 * No frame-by-frame bone transforms or duplicate gait implementation.
 */
import type {TeamActor} from './breach-game.ts';
import {OPERATOR_RADIUS,type Door} from './breach-core.ts';
import type {SessionWorldGeometry} from './breach-world-context.ts';
import {approachingNarrowThreshold} from './breach-passage.ts';
import {footAnchorReachable,footSwingClear,sweptBodyClear} from './breach-navigation.ts';
import {sampleContactPhase} from './breach-hybrid-contact.ts';
import {headingToRigYaw} from './breach-foot-yaw.ts';
import {classifyContactAnchor,type FootTarget,type FootstepInput,type StepReason,type ContactValidity} from './breach-footsteps.ts';
import {indexMovementImpulses,sampleMovementImpulses,sampleMomentumChoreography,
 type MotionEvent,type MomentumEnvelope,type MomentumChoreography} from './breach-motion-transitions.ts';
import {createLiveGait,advanceLiveGait,type LiveGaitState}
  from './breach-live-gait.ts';

export type ReplayFeet=[FootTarget,FootTarget];
type FootEvent={
  at:number;from:{x:number;y:number};to:{x:number;y:number};
  fromYaw:number;toYaw:number;unload:number;swing:number;lift:number;
  landing:number;recovery:number;
  reason?:StepReason;
};
type ActorTrack={
  gait:LiveGaitState;lastVelocity:number;
  accelEvents:{at:number;acceleration:number}[];
  driveEvents:MotionEvent[];brakeEvents:MotionEvent[];
  events:[FootEvent[],FootEvent[]];last:{x:number;y:number;t:number};
  /** Replay-only interval lookup. False for old/out-of-order foot history. */
  orderedTouchdowns:[boolean,boolean];
  travelYaw:number;lastStepAt:number;cornerSupportUntil?:number;
  travelYawEvents:{at:number;yaw:number}[];
  pelvisYawEvents:{at:number;yaw:number}[];
};
/** Persist pose and sound contact facts, not mutable live gait internals. */
export type ReplayMotionArchiveV1={
  schemaVersion:1;
  actors:{
    id:string;feet:[FootEvent[],FootEvent[]];
    travelYaw:number;travelYawEvents:{at:number;yaw:number}[];
    pelvisYawEvents:{at:number;yaw:number}[];
    accelEvents:{at:number;acceleration:number}[];
  }[];
  doors:{id:string;events:{at:number;fraction:number}[]}[];
};
export type ReplayPresentation={
  /** Already-known friendly muzzle cues recorded between world snapshots.
   * Never apply these to the Session's historical outcomes or disclosure. */
  friendlyShotCues?:readonly import('./breach-game.ts').ShotEvent[];
  feet:Record<string,ReplayFeet>;
  travelYaw:Record<string,number>;
  pelvisYaw:Record<string,number>;
  acceleration:Record<string,number>;
  momentum:Record<string,MomentumEnvelope>;
  momentumChoreography?:Record<string,MomentumChoreography>;
  postureWeights?:Record<string,number>;
  /** Render-only continuous scalar cues, never part of the archived facts. */
  visualAcceleration?:Record<string,number>;
  visualTravelYaw?:Record<string,number>;
  doors:Record<string,number>;
};
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const angular=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const footMark=(t:number,point:{x:number;y:number},yaw:number):FootEvent=>({
  at:t,from:{...point},to:{...point},fromYaw:yaw,toYaw:yaw,
  unload:0,swing:0,lift:0,landing:0,recovery:0
});
/** Touchdown occurs after unloading and swinging, not at the event start. */
const touchdownAt=(event:FootEvent):number=>
  event.at+event.unload+event.swing;
/** Keep the fast seek path only when it has the same stopping semantics as
 * the original reverse scan, including duplicate contact timestamps. */
const orderedTouchdowns=(events:readonly FootEvent[]):boolean=>{
  let last=-Infinity;
  for(const event of events){
    const at=touchdownAt(event);
    if(!Number.isFinite(at)||at<last)return false;
    last=at;
  }
  return true;
};
const appendFootEvent=(track:ActorTrack,index:0|1,event:FootEvent):void=>{
  const events=track.events[index];
  const at=touchdownAt(event);
  if(!Number.isFinite(at)||
     (events.length&&at<touchdownAt(events[events.length-1])))
    track.orderedTouchdowns[index]=false;
  events.push(event);
};
/** First chronological contact strictly later than limit. */
const firstTouchdownAfter=(events:readonly FootEvent[],limit:number):number=>{
  let lo=0,hi=events.length;
  while(lo<hi){
    const mid=Math.floor((lo+hi)/2);
    if(touchdownAt(events[mid])<=limit)lo=mid+1;
    else hi=mid;
  }
  return lo;
};
export function sampleFootEvents(events:readonly FootEvent[],time:number,
  selectedIndex?:number):FootTarget{
  if(!events.length)throw Error('Replay foot has no initial contact');
  let lo=selectedIndex??0,hi=events.length-1;
  if(selectedIndex===undefined)while(lo<hi){
    const mid=Math.ceil((lo+hi)/2);
    if(events[mid].at<=time)lo=mid;else hi=mid-1;
  }
  const e=events[lo];
  if(e.swing===0)return {position:{...e.to},height:0,
    worldYaw:e.toYaw,phase:'planted',contact:true,progress:0,pitch:0};
  const elapsed=Math.max(0,time-e.at);
  if(elapsed<e.unload)return sampleContactPhase('unloading',
    e.unload>0?elapsed/e.unload:1,e.from,e.to,e.fromYaw,e.toYaw,e.lift,e.reason);
  const progress=(elapsed-e.unload)/e.swing;
  if(progress<1)return sampleContactPhase('swinging',progress,
    e.from,e.to,e.fromYaw,e.toYaw,e.lift,e.reason);
  const after=elapsed-e.unload-e.swing;
  const phase=after<e.landing?'landing':
    after<e.landing+e.recovery?'recovering':'planted';
  const p=phase==='landing'?clamp(after/e.landing,0,1):
    phase==='recovering'?clamp((after-e.landing)/e.recovery,0,1):1;
  return sampleContactPhase(phase,p,e.from,e.to,e.fromYaw,e.toYaw,e.lift,e.reason);
}
/** Sparse facts are sample-and-hold until the final fixed tick before
 * the next recorded change. Avoid smearing isolated changes over seconds.
 * Preserve malformed/old archive sampling semantics on the raw channel. */
export function visualCueBlend(a:{at:number}|undefined,b:{at:number}|undefined,time:number):number{
 if(!a||!b||!Number.isFinite(time)||!Number.isFinite(a.at)||!Number.isFinite(b.at)||b.at<=a.at)return 0;
 const duration=Math.min(1/60,b.at-a.at);
 return clamp((time-(b.at-duration))/duration,0,1);
}
type SamplingCursor={index:number;length:number;ordered:boolean};
/** Cached lookup positions, never rendered poses or replay knowledge. */
export class ReplayMotionRecorder{
  private actors=new Map<string,ActorTrack>();
  private doors=new Map<string,{at:number;fraction:number}[]>();
  private samplingCursors=new WeakMap<object,SamplingCursor>();
  /** Use a previous index only when a locally proven chronological interval
   * still brackets time. On jumps, rewinds or malformed V1 timelines,
   * the original right-biased binary seek remains authoritative. */
  private seekIndex(events:readonly {at:number}[],time:number):number{
    const length=events.length;
    let cursor=this.samplingCursors.get(events);
    if(!cursor){
      let ordered=true;
      for(let i=1;i<length;i++)
        if(!(events[i-1].at<=events[i].at)){ordered=false;break;}
      cursor={index:0,length,ordered};
      this.samplingCursors.set(events,cursor);
    }else if(cursor.length!==length){
      // Fixed-step recording only appends. A shortened or malformed series
      // must never reuse the old index; it falls back to the original seek.
      if(length<cursor.length)cursor.ordered=false;
      else if(cursor.ordered)for(let i=Math.max(1,cursor.length);i<length;i++)
        if(!(events[i-1].at<=events[i].at)){cursor.ordered=false;break;}
      cursor.length=length;
      cursor.index=Math.min(cursor.index,Math.max(0,length-1));
    }
    if(cursor.ordered&&length&&Number.isFinite(time)){
      const i=cursor.index;
      // The original seek chooses index zero even before the first event.
      if(i===0&&!(events[0].at<=time))return 0;
      if(events[i].at<=time&&
         (i===length-1||!(events[i+1].at<=time)))return i;
      if(i>0&&events[i-1].at<=time&&!(events[i].at<=time))
        return cursor.index=i-1;
      if(i+1<length&&events[i+1].at<=time&&
         (i+2===length||!(events[i+2].at<=time)))
        return cursor.index=i+1;
    }
    // Binary fallback preserves duplicate timestamp (last <= time)
    // semantics and the historical behavior of unordered archives.
    let lo=0,hi=length-1;
    while(lo<hi){
      const mid=Math.ceil((lo+hi)/2);
      if(events[mid].at<=time)lo=mid;else hi=mid-1;
    }
    cursor.index=lo;
    return lo;
  }
  /** Attach a single actor-scoped QA sink. No archive or playback state. */
  private gaitDiagnostic?:{actorId:string;sink:import('./breach-gait-diagnostics.ts').GaitDiagnosticSink};
  setGaitDiagnosticObserver(actorId:string,sink?:import('./breach-gait-diagnostics.ts').GaitDiagnosticSink):void{
    this.gaitDiagnostic=sink?{actorId,sink}:undefined;
  }
  /** Production callers supply session geometry; omitted only by historical standalone tools. */
  record(time:number,actors:readonly TeamActor[],doors:readonly Door[],world?:SessionWorldGeometry):void{
    // The foot planner invokes clearance synchronously. Bind its current
    // actor before every advance, instead of allocating one callback per
    // actor/tick. Doors remain the live argument to this record() call:
    // never cache a hinge position or a previous replay seek.
    let clearanceActor:TeamActor;
    const footAllowed=(point:{x:number;y:number})=>
      footAnchorReachable(clearanceActor.p,point,doors,world);
    const clearanceRevision=world?.revision;
    const footSwingAllowed=(from:{x:number;y:number},to:{x:number;y:number},fromYaw:number,toYaw:number)=>
      footSwingClear(from,to,doors,world,fromYaw,toYaw);
    for(const actor of actors){
      // Footstep schedulers read the current point and copy any retained
      // anchors. They do not mutate the source actor's authoritative pose.
      const position=actor.p;
      let track=this.actors.get(actor.id);
      // A production mission may capture its current snapshot repeatedly
      // (pause, forced final sample, UI). That is not another physics tick.
      // Initial GO may replace the planning insertion at t=0; rebuild only
      // this pre-execution track, before any elapsed motion exists.
      if(world&&track?.gait.initialized&&time===track.last.t){
        if(time!==0)continue;
        track=undefined;
      }
      if(!track){
        track={gait:createLiveGait(),events:[[],[]],
          orderedTouchdowns:[true,true],
          last:{...position,t:time},travelYaw:actor.heading,
          lastStepAt:-100,pelvisYawEvents:[],travelYawEvents:[],
          lastVelocity:actor.velocity,accelEvents:[],
          driveEvents:[],brakeEvents:[]};
        this.actors.set(actor.id,track);
      }
      const distance=Math.hypot(position.x-track.last.x,
        position.y-track.last.y);
      if(distance>1e-4&&time>track.last.t){
        track.travelYaw=Math.atan2(position.y-track.last.y,
          position.x-track.last.x);
      }
      const travelEvents=track.travelYawEvents;
      const lastTravel=travelEvents.at(-1);
      if(!lastTravel||Math.abs(angular(lastTravel.yaw,
        track.travelYaw))>.002)
        travelEvents.push({at:time,yaw:track.travelYaw});
      // Track the true motor direction, not the displacement between
      // unrelated rendered frames (often identical in the 20Hz film).
      const moving=actor.velocity/72;
      // Use the authoritative body heading for boot and pelvis targets;
      // travel direction is already provided independently to the planner.
      const rootYaw=headingToRigYaw(actor.heading);
      const actuallyMoving=track.last.t<time?
        distance/Math.max(1e-3,time-track.last.t):0;
      const watchTravel=!!world&&actor.side==='blue'&&playerAimInstruction(actor.aimInstruction)&&!actor.traversal&&!actor.traversalPending&&
        !actor.carryingId&&actor.pace!=='run'&&
        (actor.plan[0]?.kind==='move'&&actor.plan[0].moveMode!=='sprint'||!!actor.fireRetreatTarget);
      const nextOrder=actor.plan[0],followingOrder=actor.plan[1];
      // The last travel segment can end before a full gait horizon. Only
      // use the waypoint when the actual motion is directly toward it.
      // MOVE completes within five units of the goal in order movement.
      let remainingTravel:number|undefined;
      // Read one proven next leg for the landing forecast; this never
      // shortcuts a route or substitutes a doorway traversal.
      let travelCorner:FootstepInput['travelCorner'];
      if(world&&actor.side==='blue'&&nextOrder?.kind==='move'&&
         actuallyMoving>9&&!actor.squeeze&&!actor.traversal&&!actor.traversalPending&&
         !actor.fireRetreatTarget&&!actor.autoSidestep&&!actor.carryingId&&
         !actor.doorTraversal&&!nextOrder.entryDoorId&&actor.blockedTime<.12){
        const bend=actor.nav[0]??nextOrder.p;
        const end=actor.nav[1]??(bend!==nextOrder.p&&Math.hypot(bend.x-nextOrder.p.x,bend.y-nextOrder.p.y)>.25?
          nextOrder.p:followingOrder?.kind==='move'&&!followingOrder.entryDoorId?followingOrder.p:undefined);
        const dx=bend.x-position.x,dy=bend.y-position.y;
        const length=Math.hypot(dx,dy);
        if(end&&length>1&&length<16&&
           (dx*Math.cos(track.travelYaw)+dy*Math.sin(track.travelYaw))/length>.985){
          const x=end.x-bend.x,y=end.y-bend.y,d=Math.hypot(x,y);
          if(d>5){
            const yaw=Math.atan2(y,x),dot=Math.cos(yaw-track.travelYaw);
            const preview={x:bend.x+x/d*Math.min(d,12),y:bend.y+y/d*Math.min(d,12)};
            if(dot>-.30&&dot<.92&&
               !approachingNarrowThreshold(position,bend,doors)&&
               !approachingNarrowThreshold(bend,preview,doors)&&
               sweptBodyClear(position,bend,doors,OPERATOR_RADIUS,world)&&
               sweptBodyClear(bend,preview,doors,OPERATOR_RADIUS,world))
              travelCorner={distance:length,yaw};
            if(travelCorner&&!watchTravel)track.cornerSupportUntil=time+.58;
          }
        }
      }
      if(!travelCorner&&nextOrder?.kind==='move'&&(!followingOrder||followingOrder.kind==='wait')){
        const dx=nextOrder.p.x-position.x,dy=nextOrder.p.y-position.y;
        const remaining=Math.hypot(dx,dy);
        if(remaining<16&&remaining>0&&
           (dx*Math.cos(track.travelYaw)+dy*Math.sin(track.travelYaw))/remaining>.97)
          remainingTravel=Math.max(0,remaining-5);
      }
      // The evacuation voice order stops the motor and uses the normal
      // committed turn to face the civilian. Let the same stationary
      // contact planner follow that pivot before MOVE/WATCH takes over,
      // rather than starting the next stride from the old support frame.
      const evacuationTurn=nextOrder?.kind==='interact'&&nextOrder.interaction==='evacuate-civilian';
      const stationaryTurn=!!world&&actuallyMoving<1&&!actor.traversal&&
        !actor.traversalPending&&!actor.squeeze&&!actor.fireRetreatTarget&&
        (nextOrder?.kind==='look'||evacuationTurn||(!nextOrder||nextOrder.kind==='wait')&&
          playerAimInstruction(actor.aimInstruction));
      const input:FootstepInput={time,position,rootYaw,watchTravel,remainingTravel,travelCorner,
        startTransferAllowed:nextOrder?.kind==='move'&&!actor.traversal&&!actor.traversalPending&&
          !actor.doorTraversal&&!nextOrder.entryDoorId&&!actor.carryingId&&
          (actuallyMoving>=13||!approachingNarrowThreshold(position,nextOrder.p,doors)),
        cornerSupport:!watchTravel&&!actor.doorTraversal&&!actor.squeeze&&!actor.traversal&&
          !actor.traversalPending&&nextOrder?.kind==='move'&&time<=(track.cornerSupportUntil??-1),
        stationaryTurn,pivotGoalYaw:actor.pivotEpisode&&stationaryTurn?
          headingToRigYaw(actor.pivotEpisode.goal):undefined,
        facingYaw:actor.heading,
        turnSide:actor.pivotEpisode?.side===1?-1:actor.pivotEpisode?.side===-1?1:undefined,
        travelYaw:track.travelYaw,speed:Math.min(actor.velocity,actuallyMoving),
        travelPending:!!world&&actor.velocity>12&&actor.blockedTime<.14&&
          (actor.plan[0]?.kind==='move'||actor.plan[0]?.kind==='pie'),
        turning:actor.turning,posture:actor.posture,
        injury:actor.injuryStage,down:actor.health<=0,
        cautious:actor.aim>.20&&moving<.35,
        gait:actor.squeeze?'squeeze':
          actor.plan[0]?.kind==='pie'?'pie':
          actor.pace==='run'||actor.plan[0]?.moveMode==='sprint'?
          'run':'walk',
        blocked:actor.blockedTime>.14&&
          (actor.nav.length>0||actor.plan.some(n=>
            n.kind==='move'||n.kind==='door'||n.kind==='pie')),
        // Teammates are transient traffic, not static blocked ground.
        // One source of foothold validity serves live and replay.
        footAllowed,footSwingAllowed:world?footSwingAllowed:undefined,clearanceRevision};
      if(this.gaitDiagnostic?.actorId===actor.id)input.diagnostic=this.gaitDiagnostic.sink;
      const velocityDt=time-track.last.t;
      const acceleration=velocityDt>1e-5?clamp(
        (actor.velocity-track.lastVelocity)/velocityDt,-230,230):0;
      const acc=track.accelEvents;
      if(!acc.length||Math.abs(acc[acc.length-1].acceleration-
        acceleration)>2){
        acc.push({at:time,acceleration});
        const strength=clamp(acceleration/230,-1,1);
        if(strength>.14)track.driveEvents.push({at:time,strength});
        else if(strength<-.14)
          track.brakeEvents.push({at:time,strength:-strength});
      }
      track.lastVelocity=actor.velocity;
      const previousResets=track.gait.resets;
      const previousStep=track.gait.lastStepAt;
      clearanceActor=actor;
      advanceLiveGait(track.gait,input);
      const yawEvents=track.pelvisYawEvents;
      const lastYaw=yawEvents.at(-1);
      if(!lastYaw||Math.abs(angular(lastYaw.yaw,
        track.gait.pelvisYaw))>.002){
        yawEvents.push({at:time,yaw:track.gait.pelvisYaw});
      }
      if(track.gait.resets!==previousResets){
        for(let i=0;i<2;i++){
          const foot=track.gait.feet[i];
          appendFootEvent(track,i as 0|1,
            footMark(time,foot.plantedAt,foot.worldYaw));
        }
      }
      if(track.gait.lastStepAt!==previousStep&&
        track.gait.lastStepAt===time){
        const i=track.gait.lastStepFoot;
        const foot=track.gait.feet[i];
        appendFootEvent(track,i as 0|1,
          {at:time,from:{...foot.swingFrom},
          to:{...foot.swingTo},fromYaw:foot.fromYaw,
          toYaw:foot.targetYaw,unload:foot.phaseDuration,
          swing:foot.swingDuration,landing:foot.landingDuration,
          recovery:foot.recoveryDuration,lift:foot.swingLift??(input.cautious?2.1:3.4),reason:foot.reason});
      }
      // Reuse the track-owned last sample; it must never alias actor.p.
      track.last.x=position.x;track.last.y=position.y;track.last.t=time;
    }
    for(const door of doors){
      let events=this.doors.get(door.id);
      if(!events){events=[];this.doors.set(door.id,events);}
      const fraction=door.openFraction??(door.open?1:0);
      if(!events.length||Math.abs(events[events.length-1].fraction-fraction)>1e-5)
        events.push({at:time,fraction});
    }
  }
  /** Read-only QA/provenance query. IDs are derived from existing event
   * ordinals, so seeking never allocates persistent identity or changes V1.
   * Unloading retains the old support identity; airborne swing has none.
   * Coarse reach is evaluated against caller's same-time motor sample. */
  contactEvidence(id:string,time:number,position:{x:number;y:number}):
   {foot:0|1;eventIndex:number;supportIndex:number|null;eventAt:number;target:FootTarget;validity:ContactValidity}[]|undefined{
   const track=this.actors.get(id);
   if(!track||!track.events[0].length||!track.events[1].length)return undefined;
   return ([0,1] as const).map(foot=>{
    const events=track.events[foot],eventIndex=this.seekIndex(events,time),event=events[eventIndex];
    const target=sampleFootEvents(events,time,eventIndex);
    return {foot,eventIndex,eventAt:event.at,
      supportIndex:target.contact?(target.phase==='unloading'?Math.max(0,eventIndex-1):eventIndex):null,
      target,validity:classifyContactAnchor(position,target)};
   });
  }
  /** Contact events are authored once by the fixed-step foot planner.
   * Pure interval query: paused frames and replay seeks cannot emit duplicates.
   */
  touchdownsBetween(from:number,to:number,ids:readonly string[]){
    const out:{id:string;foot:0|1;at:number;position:{x:number;y:number}}[]=[];
    if(to<=from)return out;
    for(const id of ids){
      const track=this.actors.get(id);if(!track)continue;
      for(let foot=0;foot<2;foot++){
        const entries=track.events[foot];
        if(track.orderedTouchdowns[foot]){
          // Normal fixed-step streams can skip both the already-heard
          // prefix and future suffix without walking the entire history.
          // Iterate backwards as before: equal-time tie ordering is stable.
          const begin=firstTouchdownAfter(entries,from);
          const end=firstTouchdownAfter(entries,to);
          for(let n=end-1;n>=begin;n--){
            const event=entries[n];
            if(event.swing>0)out.push({
              id,foot:foot as 0|1,at:touchdownAt(event),
              position:{...event.to}});
          }
        }else{
          // Historical/corrupt archives may contain reordered touchdown
          // times. Preserve the old reverse-scan and early-break behavior.
          for(let n=entries.length-1;n>=0;n--){
            const event=entries[n],at=touchdownAt(event);
            if(at<=from)break;
            if(event.swing>0&&at<=to)out.push({
              id,foot:foot as 0|1,at,position:{...event.to}});
          }
        }
      }
    }
    return out.sort((a,b)=>a.at-b.at);
  }
  direction(id:string):number|undefined{return this.actors.get(id)?.travelYaw;}
  /** Live poses need feet and facing but never historical door playback.
   * Do not seek every door timeline on every tactical render frame. */
  presentation(time:number,ids:readonly string[],includeDoors=true,includeChoreography=false,includeVisualCues=false):ReplayPresentation{
    const feet:Record<string,ReplayFeet>={};
    const travelYaw:Record<string,number>={};
    const pelvisYaw:Record<string,number>={};
    const acceleration:Record<string,number>={};
    const momentum:Record<string,MomentumEnvelope>={};
    const visualAcceleration:Record<string,number>|undefined=includeVisualCues?{}:undefined;
    const visualTravelYaw:Record<string,number>|undefined=includeVisualCues?{}:undefined;
    const momentumChoreography:Record<string,MomentumChoreography>|undefined=
      includeChoreography?{}:undefined;
    for(const id of ids){
      const track=this.actors.get(id);
      if(!track||!track.events[0].length)continue;
      feet[id]=[sampleFootEvents(track.events[0],time,
        this.seekIndex(track.events[0],time)),
        sampleFootEvents(track.events[1],time,
        this.seekIndex(track.events[1],time))];
      // Sample historical travel direction at the requested replay time.
      // The previous implementation leaked the final recorded yaw into
      // earlier replay frames after turns and strafing reversals.
      const travel=track.travelYawEvents;
      const travelIndex=this.seekIndex(travel,time);
      const travelNow=travel[travelIndex],travelNext=travel[travelIndex+1];
      travelYaw[id]=travelNow?.yaw??track.travelYaw;
      const acc=track.accelEvents,accIndex=this.seekIndex(acc,time);
      const accNow=acc[accIndex],accNext=acc[accIndex+1];
      acceleration[id]=accNow?.acceleration??0;
      if(visualAcceleration&&visualTravelYaw){
       visualAcceleration[id]=acceleration[id]+(Number.isFinite(accNext?.acceleration)?
        (accNext.acceleration-acceleration[id])*visualCueBlend(accNow,accNext,time):0);
       visualTravelYaw[id]=travelYaw[id]+(Number.isFinite(travelNext?.yaw)?
        angular(travelYaw[id],travelNext.yaw)*visualCueBlend(travelNow,travelNext,time):0);
      }
      // Reuse the same session-local seek cursors as feet, yaw and doors.
      // The original impulse envelope, expiry and archive evidence stay
      // authoritative; no additional per-actor event arrays or pose caches.
      const drive=track.driveEvents,brake=track.brakeEvents;
      const driveIndex=drive.length?this.seekIndex(drive,time):undefined;
      const brakeIndex=brake.length?this.seekIndex(brake,time):undefined;
      momentum[id]=sampleMovementImpulses(drive,brake,time,driveIndex,brakeIndex);
      if(momentumChoreography)momentumChoreography[id]=sampleMomentumChoreography(
        drive,brake,time,driveIndex,brakeIndex);
      const samples=track.pelvisYawEvents;
      const lo=this.seekIndex(samples,time);
      const a=samples[lo],b=samples[Math.min(lo+1,samples.length-1)];
      const blend=b.at>a.at?clamp((time-a.at)/(b.at-a.at),0,1):0;
      pelvisYaw[id]=a.yaw+angular(a.yaw,b.yaw)*blend;
    }
    const doors:Record<string,number>={};
    if(includeDoors)for(const [id,events] of this.doors){
      const lo=this.seekIndex(events,time);
      const a=events[lo],b=events[Math.min(lo+1,events.length-1)];
      if(!a)continue;
      const alpha=b.at>a.at?clamp((time-a.at)/(b.at-a.at),0,1):0;
      doors[id]=a.fraction+(b.fraction-a.fraction)*alpha;
    }
    return {feet,travelYaw,pelvisYaw,acceleration,momentum,doors,
      ...(momentumChoreography?{momentumChoreography}:{}),
      ...(visualAcceleration&&visualTravelYaw?{visualAcceleration,visualTravelYaw}:{})};
  }
  /** Export exactly the evidence required by presentation and footsteps.
   * No active live-gait state or simulation scheduler is serialized.
   */
  toArchive():ReplayMotionArchiveV1{
    return {
      schemaVersion:1,
      actors:[...this.actors].map(([id,track])=>({
        id,feet:structuredClone(track.events),
        travelYaw:track.travelYaw,
        travelYawEvents:structuredClone(track.travelYawEvents),
        pelvisYawEvents:structuredClone(track.pelvisYawEvents),
        accelEvents:structuredClone(track.accelEvents)
      })),
      doors:[...this.doors].map(([id,events])=>({
        id,events:structuredClone(events)
      }))
    };
  }
  /** Safe for playback only. Never use a restored film to continue a mission. */
  loadArchive(data:ReplayMotionArchiveV1):void{
    if(data.schemaVersion!==1||!Array.isArray(data.actors)||
      !Array.isArray(data.doors))throw Error('Unsupported replay motion archive');
    this.actors.clear();this.doors.clear();
    // Never allow a previous archive's seek cursors into this one.
    this.samplingCursors=new WeakMap<object,SamplingCursor>();
    for(const actor of data.actors){
      if(!actor?.id||!Array.isArray(actor.feet)||
        actor.feet.length!==2||!actor.feet.every(Array.isArray)||
        !Number.isFinite(actor.travelYaw)||
        !Array.isArray(actor.travelYawEvents)||
        !Array.isArray(actor.pelvisYawEvents)||
        !Array.isArray(actor.accelEvents))throw Error('Corrupt replay actor motion');
      const feet=structuredClone(actor.feet);
      const lastFoot=feet[0].at(-1);
      const indexed=indexMovementImpulses(actor.accelEvents);
      this.actors.set(actor.id,{
        gait:createLiveGait(),lastVelocity:0,
        driveEvents:indexed.drive,brakeEvents:indexed.brake,
        events:feet,
        orderedTouchdowns:[orderedTouchdowns(feet[0]),
          orderedTouchdowns(feet[1])],
        last:{x:lastFoot?.to.x??0,y:lastFoot?.to.y??0,t:0},
        travelYaw:actor.travelYaw,lastStepAt:-100,
        travelYawEvents:structuredClone(actor.travelYawEvents),
        pelvisYawEvents:structuredClone(actor.pelvisYawEvents),
        accelEvents:structuredClone(actor.accelEvents)
      });
    }
    for(const d of data.doors){
      if(!d?.id||!Array.isArray(d.events))
        throw Error('Corrupt replay door motion');
      this.doors.set(d.id,structuredClone(d.events));
    }
  }
  /** Approximate memory accounting for perf diagnostics, not a byte profiler. */
  get stepEventCount(){
    let count=0;for(const t of this.actors.values())
      count+=t.events[0].length+t.events[1].length;
    return count;
  }
}
