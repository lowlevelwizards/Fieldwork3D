/** Fixed-step facing ownership. Physical motor and contact remain authoritative.
 * Each friendly may spend at most one body-turn budget per simulation tick.
 * Later phases may claim an unused budget, never add a second turn or reverse
 * an already committed body orientation. Standalone lab calls remain valid. */
import type {Session,TeamActor} from './breach-game.ts';
import {sessionWorldGeometry} from './breach-world-context.ts';
import {segmentsCross,pointToSegment,doorLeafSegment} from './breach-core.ts';
import {PIVOT_RETARGET_BAND,PIVOT_TIE_BAND,assessPivotFootClearance,selectPivotEpisode,committedPivotDelta} from './breach-pivot-episode.ts';
import {angleDifference,interruptsWatch} from './breach-plan.ts';
export type FacingOwner='physical'|'danger'|'attention'|'travel'|'combat';
type TurnFrame={active:boolean;start:number;owner:FacingOwner|null;spent:boolean;committed:boolean;dt:number;goal:number|null;delta:number};
const frames=new WeakMap<TeamActor,TurnFrame>();
export type FacingClaimStatus='accepted'|'aligned'|'invalid'|'spent'|'direct-correction'|'physical-busy'|'reserved'|'standalone';
export type FacingClaimEvidence={owner:FacingOwner;goal:number;heading:number;requestedDelta:number;status:FacingClaimStatus;budget:number};
export type FacingTickEvidence={start:number;end:number;actualDelta:number;angularRate:number;dt:number;
 owner:FacingOwner|null;legacyTurning:number;claims:FacingClaimEvidence[];commits:number;order:string|null;
 goal:number|null;residual:number|null;committedDelta:number;directDelta:number;pivotSide:-1|1|null};
type FacingObserver={sink:(frame:FacingTickEvidence)=>void;claims:FacingClaimEvidence[];commits:number;start:number;dt:number;committedDelta:number};
const observers=new WeakMap<TeamActor,FacingObserver>();
/** Actor-scoped QA only. Never saved or read by arbitration. */
export function observeFacingTicks(a:TeamActor,sink?:FacingObserver['sink']):void{
 if(sink)observers.set(a,{sink,claims:[],commits:0,start:a.heading,dt:0,committedDelta:0});
 else observers.delete(a);
}
function reportClaim(a:TeamActor,owner:FacingOwner,goal:number,status:FacingClaimStatus,budget:number):number{
 const observer=observers.get(a);
 if(observer)observer.claims.push({owner,goal,heading:a.heading,requestedDelta:angleDifference(a.heading,goal),status,budget});
 return budget;
}
export function beginFacingTick(a:TeamActor,dt:number):void{
 const observer=observers.get(a);
 if(observer){observer.start=a.heading;observer.dt=dt;observer.claims=[];observer.commits=0;observer.committedDelta=0;}
 if(a.side!=='blue')return;
 let f=frames.get(a);
 if(!f){f={active:true,start:a.heading,owner:null,spent:false,committed:false,dt,goal:null,delta:0};frames.set(a,f);}
 else{f.active=true;f.start=a.heading;f.owner=null;f.spent=false;f.committed=false;f.dt=dt;f.goal=null;f.delta=0;}
 a.turning=0;
}
export function endFacingTick(a:TeamActor):void{
 const f=frames.get(a);
 const observer=observers.get(a);
 if(observer){
  const actualDelta=angleDifference(observer.start,a.heading);
  let accepted:FacingClaimEvidence|undefined;
  for(let i=observer.claims.length-1;i>=0;i--)if(observer.claims[i].budget>0){accepted=observer.claims[i];break;}
  const goal=accepted?.goal??null;
  observer.sink({start:observer.start,end:a.heading,actualDelta,angularRate:observer.dt>0?actualDelta/observer.dt:0,
   dt:observer.dt,owner:f?.active?f.owner:accepted?.owner??null,legacyTurning:a.turning,
   claims:observer.claims,commits:observer.commits,order:a.plan?.[0]?.kind??null,
   goal,residual:goal===null?null:angleDifference(a.heading,goal),
   committedDelta:observer.committedDelta,directDelta:angleDifference(observer.start+observer.committedDelta,a.heading),
   pivotSide:a.pivotEpisode?.side??null});
 }
 if(f)f.active=false;
}
export function claimFacing(a:TeamActor,owner:FacingOwner,goal:number,dt:number):number{
 if(!Number.isFinite(goal)||!Number.isFinite(dt)||dt<=0)return reportClaim(a,owner,goal,'invalid',0);
 const f=frames.get(a);
 if(!f?.active)return reportClaim(a,owner,goal,'standalone',dt);
 // A direct, oriented collision or traversal correction already owns this tick.
 if(f.spent)return reportClaim(a,owner,goal,'spent',0);
 if(Math.abs(angleDifference(f.start,a.heading))>1e-6)return reportClaim(a,owner,goal,'direct-correction',0);
 if(owner==='combat'&&physicalFacingBusy(a))return reportClaim(a,owner,goal,'physical-busy',0);
 // An already-aligned attention or travel request does not consume time,
 // but an aligned physical/danger commitment must not be redirected by fire.
 if(f.owner==='physical'||f.owner==='danger'||f.owner==='attention'&&(owner==='travel'||owner==='combat'))return reportClaim(a,owner,goal,'reserved',0);
 f.owner=owner;f.goal=goal;
 if(Math.abs(angleDifference(a.heading,goal))>1e-6)f.spent=true;
 return reportClaim(a,owner,goal,f.spent?'accepted':'aligned',Math.min(dt,f.dt));
}
/** Read the same fixed-tick decision after simulation, without a new history.
 * No result for standalone actors that did not participate in this frame. */
export function readFacingTurn(a:TeamActor){
 const f=frames.get(a);
 return f?{owner:f.owner,goal:f.goal,actualDelta:angleDifference(f.start,a.heading),
  committedDelta:f.delta,residual:f.goal===null?null:angleDifference(a.heading,f.goal),
  angularRate:f.dt>0?angleDifference(f.start,a.heading)/f.dt:0,pivotSide:a.pivotEpisode?.side??null}:undefined;
}
export function facingOwner(a:TeamActor):FacingOwner|null{
 const f=frames.get(a);return f?.active?f.owner:null;
}

/** Physical contact and oriented traversal cannot be redirected by fire. */
export function physicalFacingBusy(a:TeamActor):boolean{
 const n=a.plan?.[0];
 return !!(a.squeeze||a.traversal||a.traversalPending||a.transportContact||a.treatmentActive||
  a.primaryPlacement&&(a.primaryPlacement.kind==='place'||a.primaryPlacement.kind==='retrieve'||a.primaryPlacement.elapsed<.48)||
   a.physicalContact?.releasedAt===null&&a.physicalContact.intent!=='brace'&&a.physicalContact.intent!=='teammate'||a.carryingId&&!a.transportArmed||
  n&&interruptsWatch(n,a.pace)&&a.pace!=='run'&&n.moveMode!=='sprint');
}
/** Only this function commits a simulated body turn; the caller owns goal selection. */
export function commitFacingDelta(a:TeamActor,delta:number,dt:number,rate:number):void{
 if(!Number.isFinite(delta)||!Number.isFinite(dt)||!Number.isFinite(rate)||dt<=0||rate<0)return;
 const f=frames.get(a);
 // The existing tick owns the budget. Even an accidental duplicate direct
 // commit cannot add a second nonzero rotation after an accepted turn.
 if(f?.active&&(f.committed||Math.abs(angleDifference(f.start,a.heading))>1e-6))return;
 const budget=f?.active?Math.min(dt,f.dt):dt;
 const step=Math.max(-budget*rate,Math.min(budget*rate,delta));
 if(f?.active&&Math.abs(step)>1e-6){f.committed=true;f.spent=true;f.delta=step;}
 a.heading+=step;
 a.turning=Math.abs(delta);
 const observer=observers.get(a);if(observer){observer.committedDelta+=step;if(Math.abs(step)>1e-6)observer.commits++;}
}
/** Collision/traversal needs shortest-arc alignment, not a speculative alternate pivot. */
export function alignPhysicalFacing(a:TeamActor,goal:number,dt:number,tolerance=.12):boolean{
 const budget=claimFacing(a,'physical',goal,dt);
 a.pivotEpisode=null;
 if(budget>0)commitFacingDelta(a,angleDifference(a.heading,goal),budget,5);
 return Math.abs(angleDifference(a.heading,goal))<=tolerance;
}

/** Fixed-tick facing request and committed pivot policy, shared by order, motor and AI callers. */
export function rotate(a:TeamActor,goal:number,dt:number,s?:Session,owner:FacingOwner='physical',profile:'standard'|'npc'='standard'){
  const delta=angleDifference(a.heading,goal);
  if(!Number.isFinite(delta))return false;
  dt=claimFacing(a,owner,goal,dt);
  if(dt<=0)return Math.abs(delta)<.075;
  // The near-180 decision is made once, on a REAL fixed simulation tick.
  // Every ordinary sub-180 turn still follows the shortest arc.
  let clearance={left:0,right:0};
  if(s&&a.velocity<8&&Math.abs(delta)>=Math.PI-PIVOT_TIE_BAND&&
     (!a.pivotEpisode||Math.abs(angleDifference(a.pivotEpisode.goal,goal))>=PIVOT_RETARGET_BAND)){
    const world=sessionWorldGeometry(s);
    clearance=assessPivotFootClearance(a.p,a.heading,p=>{
      if(!world.passable(p,2.4))return false;
      if(s.doors.some(d=>pointToSegment(p,doorLeafSegment(d))<2.7))
       return false;
      return !s.operators.some(other=>other!==a&&other.health>0&&
        Math.hypot(p.x-other.p.x,p.y-other.p.y)<7) &&
        !s.civilians.some(other=>other.health>0&&
        Math.hypot(p.x-other.p.x,p.y-other.p.y)<7);
    });
    // At a half-turn both boots can fit even while one arc faces
    // directly into a wall. Prefer the open side of the body sweep.
    if(a.side==='blue'&&owner==='attention'){
      const x=-Math.sin(a.heading)*12,y=Math.cos(a.heading)*12;
      const blocked=(side:number)=>{
        const ray={a:a.p,b:{x:a.p.x+x*side,y:a.p.y+y*side}};
        return world.walls.some(w=>segmentsCross(ray,w))||
          s.doors.some(d=>segmentsCross(ray,doorLeafSegment(d)));
      };
      if(blocked(1))clearance.left-=8;
      if(blocked(-1))clearance.right-=8;
    }
  }
  a.pivotEpisode=selectPivotEpisode(a.heading,goal,
    clearance,a.pivotEpisode??null);
  const chosen=committedPivotDelta(a.heading,goal,a.pivotEpisode);
  // NPC decision callers previously used the default 6.5 rate. Intent
  // labels must not change reaction or combat behavior during consolidation.
  const speed=profile==='npc'?6.5:owner==='danger'?7.5:owner==='attention'?7.5:owner==='travel'?7:6.5;
  commitFacingDelta(a,chosen,dt,speed);
  if(Math.abs(angleDifference(a.heading,goal))<.075)
    a.pivotEpisode=null;
  return Math.abs(angleDifference(a.heading,goal))<.075;
}
