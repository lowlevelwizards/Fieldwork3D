/** Shared fixed-tick physical frame after actor intents, before contacts.
 * Proposals capture pre-movement positions. A single arbiter decides hard
 * actor/civilian collisions; rejected motion is restored deterministically.
 */
import {chooseTransportStep} from './breach-transport-recovery.ts';
import {proposeAttachedCarry} from './breach-attached-carry.ts';
import {proposeDragTrail,type DragTrail} from './breach-drag-trail.ts';
import {linkedTransportPatient,transportProfile} from './breach-transport-navigation.ts';
import {hasTransportLink} from './breach-transport-custody.ts';
import {type Pt,OPERATOR_RADIUS} from './breach-core.ts';
import {copyPoint,length} from './breach-plan.ts';
import {reconcileCivilianTransportFrame}
 from './breach-civilian-transport.ts';
import {civilianSenseDue,stepCivilianResponse} from './breach-civilian-response.ts';
import {stepCivilianMovement} from './breach-civilian-movement.ts';
import {civilianYieldStep} from './breach-personnel-yield.ts';
import {escortUsesFriendlySoftTraffic} from './breach-civilian-mission.ts';
import {buildMotionFrameProposals} from './breach-motion-frame-input.ts';
import {resolveMovementFrame} from './breach-movement-authority.ts';
import {recordRejectedMovementCommit,clearUnrejectedCommit}
 from './breach-movement-commit-progress.ts';
import {sweptBodyClear,sweptProfileClear} from './breach-navigation.ts';
import {sessionWorldGeometry} from './breach-world-context.ts';
import {motorTraversalWorld} from './breach-motor-traversal.ts';
import {traversalStepClear,sampleTraversal} from './breach-mantle.ts';
import type {BattleEvent} from './breach-combat.ts';
import type {Session,TeamActor} from './breach-game.ts';
const d=length;
/** Civilian crowd/occupancy uses fixed positive radii and a strict
 * inequality. Compare squared distance to avoid sqrt for each live body
 * on every 60Hz candidate; retain live sequential actor positions. */
const withinSquared=(a:Pt,b:Pt,radiusSq:number)=>{
 const dx=a.x-b.x,dy=a.y-b.y;
 return dx*dx+dy*dy<radiusSq;
};
export type MotionSimulationPhasePort={
 canSee:(from:Pt,to:Pt,s:Session,lowBlocks:boolean)=>boolean;
 routeTo:(s:Session,from:Pt,to:Pt)=>Pt[];
 battleEvent?:(s:Session,kind:BattleEvent['kind'],actor:TeamActor|null,p:Pt,text:string,meta?:BattleEvent['meta'])=>void;
};
export function advanceSimulationMotion(s:Session,h:number,
 motionStart:ReadonlyMap<string,Pt>,port:MotionSimulationPhasePort,
 profile?:((name:string,elapsedMs:number)=>void)):void{
 // Detail is observational, enabled only by ?perf=1. Parent fixed tick,
 // iteration order, RNG and authoritative collision outcomes stay intact.
 const cpuMark=()=>profile?performance.now():0;
 const cpuEnd=(name:string,start:number)=>{
   if(profile)profile('civilian-motion/'+name,performance.now()-start);
 };
 // Actual physical world is resolved at most once per authoritative tick,
 // only if a civilian move, carrier or moved proposal requires geometry.
 // No world/index lookup on an otherwise motionless, civilian-free tick.
 let world:ReturnType<typeof sessionWorldGeometry>|null=null;
 const geometry=()=>world??(world=sessionWorldGeometry(s));
 const carryStart=cpuMark();
  // Authoritative coupled body proposal, before hard-actor resolution.
  // Allocate custody rollback bookkeeping only if this frame truly
  // carries a civilian. Ordinary traffic and empty missions need none.
  let coupledBodyStarts:Map<string,Pt>|null=null;
  let dragProposals:Map<string,DragTrail|undefined>|null=null;
  let transportRadii:Map<string,number>|null=null;
  for(const carrier of s.operators){
    if(!carrier.carryingId)continue;
    const civil=linkedTransportPatient(s,carrier);
    if(!civil||civil.health>0||carrier.health<=0)continue;
    const from=motionStart.get(carrier.id)??carrier.p;
    const bodyFrom=motionStart.get(civil.id)??civil.p;
    const mode=civil.transportMode??carrier.plan[0]?.transportMode??'drag';
    const profile=transportProfile(mode);
    if(!transportRadii)transportRadii=new Map();
    transportRadii.set(civil.id,profile.bodyRadius);
    const clear=(a:Pt,b:Pt)=>sweptBodyClear(a,b,s.doors,profile.bodyRadius,geometry());
    const intended=carrier.p;
    const pair=chooseTransportStep(from,intended,to=>{
      if(mode==='drag')return proposeDragTrail(civil.id,bodyFrom,from,to,carrier.dragTrail,clear);
      const point=proposeAttachedCarry(bodyFrom,from,to,carrier.heading,h,clear,
        carrier.transportContact?.kind==='release');
      return point?{point,trail:undefined}:null;
    },(a,b)=>sweptBodyClear(a,b,s.doors,OPERATOR_RADIUS,geometry()),
      !carrier.traversal&&!carrier.squeeze&&!carrier.doorTraversal&&!carrier.transportContact);
    if(!pair){
      carrier.p=copyPoint(from);carrier.priorP=copyPoint(from);carrier.velocity=0;
      civil.p=copyPoint(bodyFrom);civil.priorP=copyPoint(bodyFrom);civil.velocity=0;
      if(d(from,intended)>.0001)recordRejectedMovementCommit(carrier,'geometry',s.seconds,h);
      continue;
    }
    if(pair.adjusted){carrier.p=pair.carrier;carrier.velocity=Math.min(carrier.velocity,d(from,pair.carrier)/h);}
    const next=pair.body.point;
    const drag=mode==='drag'?pair.body:null;
    if(!coupledBodyStarts)coupledBodyStarts=new Map<string,Pt>();
    coupledBodyStarts.set(carrier.id,copyPoint(bodyFrom));
    if(drag){if(!dragProposals)dragProposals=new Map();dragProposals.set(carrier.id,drag.trail);}
    civil.priorP=copyPoint(bodyFrom);civil.p=next;civil.velocity=0;
  }
  cpuEnd('carried',carryStart);
  // Propose civilian motion before the shared fixed-tick authority pass.
  // Both teams see the same original pre-motion positions for hard bodies.
  if(s.civilians.length){
    const currentWorld=geometry();
    // One ordered live-body collection for all civilian occupancy queries.
    // No chained filter/spread arrays per authoritative 60Hz tick. Read
    // positions live, so earlier civilians moving this tick still matter.
    const nearby:Array<{id:string;p:Pt;side?:string;surrendered?:boolean;restrained?:boolean;state?:string}>=[];
    for(const a of s.operators)if(a.health>0)nearby.push(a);
    for(const c of s.civilians)if(c.health>0)nearby.push(c);
    // These callbacks do not capture an individual civilian and can be
    // reused across their fixed-tick movement and observer evaluations.
    // The underlying geometry and actor positions remain live at call time.
    const clear=(from:Pt,to:Pt)=>sweptBodyClear(from,to,s.doors,OPERATOR_RADIUS,currentWorld);
    let routeWorkMs=0;
    const routeTo=(from:Pt,to:Pt)=>{
      if(!profile)return port.routeTo(s,from,to);
      const started=performance.now();
      // The route itself remains synchronous and authoritative; only the
      // optional instrumentation reads a wall clock.
      try{return port.routeTo(s,from,to);}
      finally{routeWorkMs+=performance.now()-started;}
    };
    // A real FOLLOW can cross blue teammates just as the authoritative
    // motion-frame arbiter already permits. Snapshot only the status bit,
    // not positions: the nearby actor references retain live movement.
    // Non-following civilians still avoid crowds; red and other neutral
    // bodies remain hard obstructions for a rescued follower.
    let escortSoftBlueTraffic=false;
    const occupied=(p:Pt,id:string)=>nearby.some(a=>
      a.id!==id&&!a.surrendered&&!a.restrained&&
      !(escortSoftBlueTraffic&&(a.side==='blue'||a.side===undefined))&&
      withinSquared(a.p,p,400));
    const sensoryCommon={
      individualRhythm:!!s.site?.encounter?.pressure,
      noise:s.noise,people:s.operators,doors:s.doors,walls:currentWorld.walls,
      windows:s.windows,
      canSee:(from:Pt,to:Pt)=>port.canSee(from,to,s,false),
      canReach:clear,routeTo
    };
    const approachingBlue=s.operators.filter(a=>a.side==='blue'&&a.health>0&&
      !a.surrendered&&!a.traversal&&d(a.p,a.priorP)>.025);
    let responseTime=0,movementTime=0;
    for(const civil of s.civilians){
      const responseStart=cpuMark();
      // Most 60Hz frames fall between 120ms civilian observation ticks.
      // Do not allocate an actor-specific sensory port just to early-return;
      // the authoritative stepCivilianResponse still enforces the same gate.
      if(civilianSenseDue(civil,s.seconds)){
        const before=civil.state;
        stepCivilianResponse(civil,s.seconds,h,{
          ...sensoryCommon,
          // Crowd awareness also includes incapacitated bodies, unlike
          // physical occupancy. Keep these independent exact contracts.
          isCrowded:p=>s.operators.some(o=>o.health>0&&
            withinSquared(o.p,p,484))||
            s.civilians.some(c=>c.id!==civil.id&&
            withinSquared(c.p,p,484))
        });
        if(before!==civil.state){
          const action=civil.state==='startled'?'civilian-startled':
            civil.state==='fleeing'&&before==='startled'?'civilian-panic':
            civil.state==='compliant'?'civilian-compliance':undefined;
          if(action)port.battleEvent?.(s,'interaction',null,civil.p,
            'CIVILIAN '+civil.state.toUpperCase(),{targetId:civil.id,audioAction:action});
        }
      }
      if(profile){
        const elapsed=performance.now()-responseStart;
        responseTime+=elapsed;
        profile('civilian-motion/response-'+civil.id,elapsed);
      }
      const civilianStepStart=cpuMark();
      escortSoftBlueTraffic=escortUsesFriendlySoftTraffic(civil);
      const canYield=civil.health>0&&civil.injuryStage<3&&!civil.carriedById&&
        !civil.restrained&&(civil.state==='compliant'||civil.state==='escorted');
      const yieldStep=canYield&&approachingBlue.length?civilianYieldStep(civil.p,
        approachingBlue,h,clear,(from,to)=>nearby.some(other=>other.id!==civil.id&&
          d(other.p,to)<16&&d(other.p,to)<d(other.p,from)-.01)):null;
      let movementHeading:number|undefined;
      if(yieldStep){
        civil.priorP=copyPoint(civil.p);civil.p=yieldStep;
        civil.velocity=d(civil.p,civil.priorP)/Math.max(h,.0001);
        civil.blockedTime=0;
      }else movementHeading=stepCivilianMovement(civil,s.seconds,h,clear,occupied,routeTo,true);
      // An escorted civilian looks toward their actual leader rather than
      // retaining the last path-leg bearing after coming to a stop.
      if(civil.state==='escorted'&&civil.following){
        const leader=s.operators.find(a=>a.side==='blue'&&
          a.id===civil.following&&a.health>0);
        if(leader&&d(civil.p,leader.p)>8)
          movementHeading=Math.atan2(leader.p.y-civil.p.y,
            leader.p.x-civil.p.x);
      }
      if(movementHeading!==undefined)civil.heading=movementHeading;
      if(profile){
        const elapsed=performance.now()-civilianStepStart;
        movementTime+=elapsed;
        profile('civilian-motion/step-'+civil.id,elapsed);
      }
    }
    // Child actor costs sum to these category totals. Neither total adds
    // to the enclosing 'civilian-motion' parent measured by the phase probe.
    if(profile){
      profile('civilian-motion/response',responseTime);
      profile('civilian-motion/step',movementTime);
      // Nested within response/step; do NOT sum it into the parent.
      profile('civilian-motion/route-search',routeWorkMs);
    }
  }
  const arbitrationStart=cpuMark();
  const proposals=buildMotionFrameProposals(
    s.operators,s.civilians,motionStart);
  // A 4–8-person mission was cheaper with a tiny direct lookup than
  // allocating two new Maps 60 times/second. Only populated firefights use
  // lookup indexes; always preserve live actor/civilian reference ownership.
  const actorById=s.operators.length>=12?
    new Map<string,TeamActor>():null;
  if(actorById)for(const actor of s.operators)actorById.set(actor.id,actor);
  const civilianById=s.civilians.length>=8?
    new Map<string,(typeof s.civilians)[number]>():null;
  if(civilianById)for(const civil of s.civilians)
    civilianById.set(civil.id,civil);
  let transportLinks:{carrierId:string;bodyId:string}[]|null=null;
  // A transported red or blue TeamActor participates in exactly the same
  // coupled carrier/body arbitration as a neutral civilian casualty.
  for(const patient of s.operators)if(patient.health<=0&&patient.carriedById&&
    s.operators.some(c=>c.health>0&&hasTransportLink(c,patient))){
    if(!transportLinks)transportLinks=[];
    transportLinks.push({carrierId:patient.carriedById,bodyId:patient.id});
  }
  for(const civil of s.civilians)if(civil.carriedById&&
    s.operators.some(c=>c.health>0&&hasTransportLink(c,civil))){
    if(!transportLinks)transportLinks=[];
    transportLinks.push({carrierId:civil.carriedById,bodyId:civil.id});
  }
  const decisions=resolveMovementFrame(proposals,p=>{
    const currentWorld=geometry();
    const radius=transportRadii?.get(p.id);
    if(radius!==undefined)return sweptBodyClear(p.from,p.to,s.doors,radius,currentWorld);
    if(p.side==='neutral')return sweptBodyClear(
      p.from,p.to,s.doors,OPERATOR_RADIUS,currentWorld);
    const a=actorById?.get(p.id)??s.operators.find(unit=>unit.id===p.id)!;
    return a.traversal?
      traversalStepClear(p.from,p.to,a.traversal,motorTraversalWorld(s,a)):
      a.squeeze?sweptProfileClear(p.from,p.to,s.doors,a.squeezeYaw,'squeeze',currentWorld):
        sweptBodyClear(p.from,p.to,s.doors,OPERATOR_RADIUS,currentWorld);
  });
  // No transport arbitration or sorted link copies on the common path.
  if(transportLinks)
    reconcileCivilianTransportFrame(proposals,decisions,transportLinks);
  for(const decision of decisions){
    if(!decision.blocked)continue;
    const civil=civilianById?.get(decision.id)??
      s.civilians.find(unit=>unit.id===decision.id);
    if(civil){
      civil.p=copyPoint(decision.point);civil.priorP=copyPoint(decision.point);
      civil.velocity=0;civil.blockedTime+=h;
      continue;
    }
    const a=actorById?.get(decision.id)??
      s.operators.find(unit=>unit.id===decision.id)!;
    a.p=copyPoint(decision.point);
    const start=coupledBodyStarts?.get(a.id);
    if(start&&a.carryingId){
      const body=civilianById?.get(a.carryingId)??
        s.civilians.find(c=>c.id===a.carryingId)??s.operators.find(o=>o.id===a.carryingId);
      if(body&&body.carriedById===a.id){
        body.p=copyPoint(start);body.priorP=copyPoint(start);
      }
    }
    a.priorP=copyPoint(decision.point);a.velocity=0;
    if(a.traversal){
      a.traversalElapsed=Math.min(a.traversal.duration,Math.max(0,
        a.traversalElapsed+(a.traversalRetreating?h*1.15:-h)));
      a.traversalElevation=sampleTraversal(a.traversal,
        a.traversalElapsed).elevation;
    }
    // The motor's provisional accepted step may have reset blockedTime
    // before this authoritative rejection. Preserve the actual consecutive
    // frame-denial episode rather than treating the next attempted step as
    // physical progress.
    recordRejectedMovementCommit(a,decision.blocked,s.seconds,h);
  }
  if(dragProposals)for(const [id,trail] of dragProposals){
    const carrier=s.operators.find(a=>a.id===id);
    if(carrier&&!decisions.some(d=>d.id===id&&d.blocked))carrier.dragTrail=trail;
  }
  for(const a of s.operators){
    clearUnrejectedCommit(a,s.seconds);
    a.stride+=d(a.p,a.priorP);
  }
  cpuEnd('authority',arbitrationStart);
}
