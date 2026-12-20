import {recordDoorFracture} from './breach-fracture-record.ts';
import {AUTOMATIC_SENSOR_RANGE,automaticDoorPowered,automaticAssemblyAvailable,operatingLeaves,manualAssemblyBlocked} from './breach-door-operating-modes.ts';
import {sessionWorldGeometry} from './breach-world-context.ts';
import {kickShoveLooseCover,kickReachableImpactFraction} from './breach-door-kick-cover.ts';
/** Stage 8: explicit authoritative door OPEN/CLOSE/KICK/HOLD order,
 * including real sweep impact and repeated bounded kick attempts.
 */
import {OPERATOR_RADIUS,doorCenter,doorLeafSegment,pointToSegment,type Pt}
 from './breach-core.ts';
import type {Session,TeamActor} from './breach-game.ts';
import type {PlanNode} from './breach-plan.ts';
import {doorInteraction} from './breach-interactions.ts';
import {rememberBrokenDoor} from './breach-intel.ts';
import {doorSecuredFrom,releasePrivacyLockOnOpen} from './breach-door-security.ts';
import {doorClosingContested} from './breach-door-pressure-frame.ts';
import {claimOpeningIntent} from './breach-door-opening-ownership.ts';
import {preOpenDoorCandidate} from './breach-preopen-contact.ts';
import {kickDoor,doorWouldStrikeActors,doorApproach,doorReachable,doorClear,
 PUSHED_OPEN_LIMIT} from './breach-door.ts';
import {KICK_DURATION,PEEK_FRACTION} from './breach-door-actions.ts';
import {selectActualKickFoot} from './breach-kick-foot-choice.ts';
import {sweptBodyClear} from './breach-navigation.ts';
import {openerThreatensLeaf,selectOpeningStance}
 from './breach-door-opening-stance.ts';
import {openingFootwork,setOpeningFootstep,clearOpeningFootwork,
 selectGuidedOpeningStep} from './breach-door-opening-footwork.ts';
import {acquireDoorHandContact,releaseDoorHandContact}
 from './breach-door-hand-contact.ts';
import {completeOrder,clearCurrentOrderIssue,
 failCurrentOrder as failOrder} from './breach-order-lifecycle.ts';
import type {OrderExecutionPort} from './breach-order-execution-port.ts';
const d=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
const clone=(p:Pt):Pt=>({...p});
const pop=completeOrder;
export function createDoorOrderHandler(port:OrderExecutionPort){
 const {pairedLeaves,notify,hear,battleEvent,approach}=port;
 const failCurrentOrder=(s:Session,a:TeamActor,n:PlanNode,reason:string)=>
  failOrder(s,a,n,reason,port.notify);
 return function executeDoorOrder(s:Session,a:TeamActor,n:PlanNode,dt:number):boolean{
  if(n.kind==='door'){
    const door=s.doors.find(d=>d.id===n.doorId);
    if(!door){
      failCurrentOrder(s,a,n,'DOOR MISSING');return true;
    }
    const peek=n.method==='open'&&n.openStyle==='peek';
    const glass=n.method==='open'&&n.openStyle==='glass';
    if((peek||glass)&&(door.operatingMode==='automatic'||door.kind==='shutter'||
       (peek&&door.kind==='sliding')||(glass&&door.style!=='glazed'&&door.style!=='french'))){
      failCurrentOrder(s,a,n,'UNSUPPORTED DOOR');return true;
    }
    if(peek&&door.open){
      // A queued throw validates on its first tick. Keep the order until
      // the real aperture exists, without applying another opening impulse.
      if(door.pushTarget===PEEK_FRACTION&&(door.openFraction??0)<PEEK_FRACTION-.001){
        if(a.actionTimer<1.65){a.velocity=0;a.actionTimer+=dt;return true;}
        failCurrentOrder(s,a,n,'PEEK OBSTRUCTED');return true;
      }
      pop(a);return true;
    }
    // Powered entrances respond to sensors, never to a simulated hand.
    if(door.operatingMode==='automatic'&&!door.latchBroken&&
       (n.method==='open'||!n.method||n.method==='close'||n.method==='hold')){
      if(n.method==='close'||n.method==='hold'){
        failCurrentOrder(s,a,n,'AUTOMATIC DOOR · SENSOR CONTROLLED');return true;
      }
      const leaves=operatingLeaves(s.doors,door);
      const powered=leaves.every(leaf=>automaticDoorPowered(s,leaf));
      if(!powered||!automaticAssemblyAvailable(leaves)){
        const triedSensor=leaves.some(leaf=>pointToSegment(a.p,leaf)<=AUTOMATIC_SENSOR_RANGE);
        failCurrentOrder(s,a,n,powered&&triedSensor&&leaves.some(leaf=>leaf.locked)?
          'DOOR LOCKED':'AUTOMATIC DOOR UNAVAILABLE');return true;
      }
      if(door.open&&(door.openFraction??0)>=.98){pop(a);return true;}
      a.velocity=0;a.actionTimer+=dt;
      if(a.actionTimer>4)failCurrentOrder(s,a,n,'AUTOMATIC DOOR OBSTRUCTED');
      return true;
    }
    if((n.method==='close'&&!door.open)||
       (n.method!=='close'&&n.method!=='kick'&&n.method!=='hold'&&
        door.open&&(door.openFraction??1)>=.98)){
      // The requested state already exists: legitimate completion.
      clearOpeningFootwork(a,door.id,n.id);
      releaseDoorHandContact(a,s.seconds);
      pop(a);return true;
    }
    // The authored OPEN remains active while its real leaf rotates; no
    // simultaneous extra order, simulated grip, or remote door force.
    if((n.method==='open'||!n.method)&&door.open&&a.actionTimer>=.78){
      acquireDoorHandContact(s,a,door,true);
      const clear=doorClear(door,sessionWorldGeometry(s));
      if(!clear&&a.actionTimer<2.15){
        // Guide the real leaf while using the SAME bounded door stance
        // record and actual swept actor motor. No new movement controller.
        const foot=openingFootwork(a,door.id,n.id,'stance');
        if(foot.target&&d(a.p,foot.target)<=3.5)foot.target=null;
        if(!foot.target&&foot.attempts<3&&s.seconds>=foot.nextAt){
          const next=selectGuidedOpeningStep(a,s,door,n.p);
          foot.nextAt=s.seconds+.65;
          if(next){foot.attempts++;setOpeningFootstep(a,foot,next);}
        }
        a.actionTimer+=dt;
        if(foot.target){
          clearCurrentOrderIssue(a);
          approach(a,foot.target,dt,s,.78);
          return true;
        }
        a.velocity=0;return true;
      }
      if(!clear)
        notify(s,a.name+' DOOR SWING OBSTRUCTED · CHECK ENTRY');
      releaseDoorHandContact(a,s.seconds);
      clearOpeningFootwork(a,door.id,n.id);
      pop(a);return true;
    }
    // Explicit OPEN/KICK and implicit crossing share one manipulator.
    // Preserve the authored node and timer while another operates it.
    if((n.method==='open'||n.method==='kick'||!n.method)&&
       !claimOpeningIntent(s,a,door)){
      a.velocity=0;a.motorPause='door-opening';
      return true;
    }
    // EQA3.2 Retail14: a real stance chosen to CLEAR an outward leaf
    // may briefly leave handle reach *en route*. The previous order of
    // checks prioritized a new out-of-reach correction toward the handle
    // over the already accepted, safely swept retreat. The operator then
    // bounced between two lawful goals forever with actionTimer=0.
    // Finish this one fixed, player-authorized stance before attempting
    // another handle correction. Never remotely operate or ignore a leaf.
    if((n.method==='open'||!n.method)&&!door.open&&
       a.actionTimer===0){
      const staged=openingFootwork(a,door.id,n.id,'stance').target;
      if(staged&&d(a.p,staged)>3.5){
        const world=sessionWorldGeometry(s);
        if(!sweptBodyClear(a.p,staged,s.doors,OPERATOR_RADIUS,world)||
           s.operators.some(b=>b!==a&&b.health>0&&
             d(b.p,staged)<OPERATOR_RADIUS*2+1)){
          a.velocity=0;return true;
        }
        clearCurrentOrderIssue(a);
        approach(a,staged,dt,s,.82);
        return true;
      }
    }
    const interaction=doorInteraction({target:glass?{...door,locked:false}:door,actorId:a.id,
      actorPosition:a.p,action:n.method??'open'});
    if(!interaction.allowed&&interaction.reason==='out-of-reach'&&
       a.actionTimer===0){
       // The handle may be just beyond a valid authored DOOR waypoint.
       // Only a short physically swept correction is allowed.
       const remembered=a.nav.at(-1);
       const stage=remembered&&d(a.p,remembered)<75&&
         d(a.p,remembered)>3.5&&doorReachable(remembered,door)?
           remembered:null;
       const point=stage??doorApproach(a.p,door,sessionWorldGeometry(s),
         [...s.operators.filter(other=>other!==a&&other.health>0)
           .map(other=>other.p),
          ...s.civilians.filter(c=>c.health>0).map(c=>c.p)],4.25,s.doors);
       // Never take a distant detour to reach an already targeted handle.
       // Give the player a short local correction or a clear failed order.
       if(point&&d(a.p,point)>3.5&&d(a.p,point)<45&&
          a.blockedTime<3.5&&a.recoveryAttempts<5){
         clearCurrentOrderIssue(a);
         approach(a,point,dt,s,.60);return true;
       }
     }
     if(!interaction.allowed&&a.actionTimer===0){
      failCurrentOrder(s,a,n,interaction.reason==='locked'?'DOOR LOCKED':
        'DOOR BLOCKED · '+(interaction.reason??'UNAVAILABLE').toUpperCase());
      return true;
    }
    // Before a closed panel swings, clear the opener's *real body* out of
    // its swept path. A stable short stance uses the ordinary swept motor.
    // Never replan the squad, move through an occupied shelf, or disable the
    // same hinge/collision checks used during execution.
    if(interaction.allowed&&n.method==='open'&&!door.open&&
       a.actionTimer===0){
      const stance=openingFootwork(a,door.id,n.id,'stance');
      let target=stance.target;
      if(!target&&openerThreatensLeaf(door,a.p)){
        const world=sessionWorldGeometry(s);
        target=selectOpeningStance(door,a.p,
          (from,to)=>sweptBodyClear(from,to,s.doors,OPERATOR_RADIUS,world),
          s.operators.filter(b=>b!==a&&b.health>0).map(b=>b.p),
          // Generated four-person entry has its own verified jamb-side
          // stack slots; do not reinterpret those as ad hoc retreat orders.
          !a.plan.some(order=>order.kind==='move'&&
            order.entryDoorId===door.id));
        if(target)setOpeningFootstep(a,stance,target);
      }
      // The regular motor accepts a bounded waypoint within 3.5 units.
      // Demanding 1.5 here caused an unfinishable stance: the actor would
      // pause forever with its foot target ~2–3 units away.
      if(target&&d(a.p,target)>3.5){
        if(!sweptBodyClear(a.p,target,s.doors,OPERATOR_RADIUS,
             sessionWorldGeometry(s))||
           s.operators.some(b=>b!==a&&b.health>0&&
             d(b.p,target)<OPERATOR_RADIUS*2+1)){
          a.velocity=0;return true;
        }
        clearCurrentOrderIssue(a);
        approach(a,target,dt,s,.82);return true;
      }
      clearOpeningFootwork(a,door.id,n.id);
    }
    clearCurrentOrderIssue(a);
    const required=n.method==='kick'?KICK_DURATION:
      n.method==='hold'?1.3:n.method==='close'?.75:.78;
    if(a.actionTimer===0){
      // At the actual OPEN windup, stop locomotion and acquire the
      // physical contact before the .78s action clock moves the leaf.
      if((n.method==='open'||!n.method)&&!door.open){
        a.velocity=0;
        const prior=a.physicalContact;
        if(!prior||prior.releasedAt!==null||prior.intent!=='door'){
          const contact=preOpenDoorCandidate(s,a,door,sessionWorldGeometry(s),prior);
          if(contact)a.physicalContact=contact;
        }
      }
      a.lastDoorAt=s.seconds;a.lastDoorId=door.id;
      a.lastDoorMethod=n.method??'open';
      if(n.method==='kick'){
        // Capture the leaf BEFORE the .53 impact impulse. Follow-through
        // never chases its moving hinge, including in replay.
        const leaf=doorLeafSegment(door);
        a.kickImpactPoint={x:leaf.a.x+(leaf.b.x-leaf.a.x)*.78,
          y:leaf.a.y+(leaf.b.y-leaf.a.y)*.78};
        // This already-authorized stationary kick must publish a visible
        // leg even if strict support sampling rejects the ideal plant.
        // Lower-body IK still clamps the boot to anatomical reach.
        const lateral=-(a.kickImpactPoint.x-a.p.x)*Math.sin(a.heading)+
          (a.kickImpactPoint.y-a.p.y)*Math.cos(a.heading);
        a.kickFoot=selectActualKickFoot(s,a,door)??(lateral<0?0:1);
      }else a.kickImpactPoint=null;
    }
    a.actionTimer+=dt;
    if(n.method==='kick'&&a.actionTimer>=required*.53&&
       a.actionTimer-dt<required*.53){
      {
        const wasOpen=door.open;
        const impactStart=door.openFraction??(wasOpen?1:0);
        const impactFinish=Math.min(PUSHED_OPEN_LIMIT,
          Math.max(.60,impactStart+.42));
        const outcome=kickDoor(door,a.p);
        door.lastKickAt=s.seconds;
        if(outcome.opened&&door.latchBroken&&
           door.hardwareDetachedAt===undefined)
          {door.hardwareDetachedAt=s.seconds;
           door.hardwareDetachedFraction=impactStart;}
        if(outcome.opened){
          if(a.side==='blue'&&door.latchBroken)rememberBrokenDoor(s.intel,door);
          door.openedAt=s.seconds;
          // One bounded, real-footprint shove of loose furniture touched
          // by the kick arc. Fixed cabinets, barricades and walls stay solid.
          const furniture=kickShoveLooseCover(s,door,impactStart,impactFinish);
          if(furniture!==null){
            const prop=s.coverState[furniture];
            hear(s,prop,prop.toppled?95:65,'furniture');
            battleEvent(s,'interaction',a,prop,
              a.name+' KICKED '+(prop.fixture??'CLUTTER').toUpperCase());
          }
          // Static fixtures can stop a kicked panel before it reaches a
          // person. Resolve that real maximum before the character impact.
          const physicalImpact=kickReachableImpactFraction(s,door,
            impactStart,impactFinish);
          // Kicks into an occupied sweep impact the actual body. A validated
          // displacement clears room for the hinge; pinned actors remain solid.
          const impactLeaf=doorLeafSegment({...door,openFraction:physicalImpact});
          const initialLeaf=doorLeafSegment({...door,openFraction:impactStart});
          for(const struck of s.operators){
            if(struck===a||struck.health<=0||
               !doorWouldStrikeActors({...door,openFraction:impactStart},physicalImpact,
                 [struck.p],OPERATOR_RADIUS+1))continue;
            const along=Math.max(0,Math.min(1,(
              (struck.p.x-impactLeaf.a.x)*(impactLeaf.b.x-impactLeaf.a.x)+
              (struck.p.y-impactLeaf.a.y)*(impactLeaf.b.y-impactLeaf.a.y))/
              Math.max(1,d(impactLeaf.a,impactLeaf.b)**2)));
            const closest={x:impactLeaf.a.x+
              (impactLeaf.b.x-impactLeaf.a.x)*along,
              y:impactLeaf.a.y+(impactLeaf.b.y-impactLeaf.a.y)*along};
            const dx=struck.p.x-closest.x,dy=struck.p.y-closest.y;
            const mag=Math.hypot(dx,dy)||1;
            const lx=impactLeaf.b.x-impactLeaf.a.x,
              ly=impactLeaf.b.y-impactLeaf.a.y;
            const length=Math.hypot(lx,ly)||1;
            // First try the real radial impact, then a short slip along
            // either edge when the defender is pinned against furniture.
            // Every candidate is swept and other characters remain solid.
            // The moving leaf's displacement, not the nearest final-face
            // normal alone, determines which way it pushes the actor.
            const motionX=closest.x-(initialLeaf.a.x+(initialLeaf.b.x-initialLeaf.a.x)*along);
            const motionY=closest.y-(initialLeaf.a.y+(initialLeaf.b.y-initialLeaf.a.y)*along);
            const motionLength=Math.hypot(motionX,motionY);
            const directions=[
              ...(motionLength>.001?[{x:motionX/motionLength,y:motionY/motionLength}]:[]),
              {x:dx/mag,y:dy/mag},
              {x:lx/length,y:ly/length},
              {x:-lx/length,y:-ly/length}
            ];
            let displaced=false;
            for(const dir of directions){
              for(const distance of [24,18,12,7,3]){
                const dest={x:struck.p.x+dir.x*distance,
                  y:struck.p.y+dir.y*distance};
                if(!sweptBodyClear(struck.p,dest,s.doors,8,sessionWorldGeometry(s))||
                   s.operators.some(other=>other!==struck&&
                     other.health>0&&d(other.p,dest)<13)||
                   s.civilians.some(other=>other.health>0&&
                     d(other.p,dest)<13))continue;
                struck.priorP=clone(struck.p);struck.p=dest;
                displaced=true;break;
              }
              if(displaced)break;
            }
            struck.doorStunUntil=Math.max(struck.doorStunUntil??0,
              s.seconds+.85);
            struck.lastBashAt=s.seconds;struck.lastBashRole='receive';
            struck.fireCd=Math.max(struck.fireCd,.85);
            struck.aim=Math.max(0,struck.aim-.7);
            struck.velocity=0;struck.nav=[];
            battleEvent(s,'door',a,struck.p,
              struck.name+' STRUCK BY DOOR',
              {action:'door-impact',objectId:door.id,targetId:struck.id});
          }
        }
        hear(s,doorCenter(door),340,'kick');
        const result=!outcome.pushSide?'WRONG SIDE · CANNOT KICK INWARD':
          outcome.opened?(wasOpen?(impactStart>=PUSHED_OPEN_LIMIT-.03?
            'KICKED · FULL SWING':'KICKED WIDER'):'FORCED OPEN'):'KICK RESISTED';
        notify(s,door.id+' '+result);
        battleEvent(s,'door',a,doorCenter(door),door.id+' '+result,
          {action:!outcome.pushSide?'door-blocked':outcome.opened?
            (wasOpen?'door-impact':'door-forced'):'door-resisted',objectId:door.id});
        if(!outcome.pushSide){
          failCurrentOrder(s,a,n,'KICK BLOCKED · WRONG SIDE');return true;
        }
      }
    }
    if(a.actionTimer>=required){
      // A deliberate CLOSE remains queued but may not close against an
      // actively occupied threshold. Retry at the next fixed tick once
      // the body has cleared, never reverse the panel into the entrant.
      if(n.method==='close'&&pairedLeaves(s,door).some(leaf=>doorClosingContested(s,leaf))){
        if(s.seconds-a.lastLaneWarnAt>3){
          a.lastLaneWarnAt=s.seconds;
          notify(s,a.name+' CLOSE WAIT · PASSAGE IN USE');
        }
        a.actionTimer=Math.max(0,required-dt*.5);
        a.velocity=0;
        return true;
      }
      if(n.method==='kick'){
        // Keep kicking automatically until the latch yields, but avoid
        // an endless loop for a held or physically impossible opening.
        if(!door.open&&(door.kicks??0)<8){
          a.actionTimer=0;return true;
        }
        if(!door.open){
          failCurrentOrder(s,a,n,'KICK RESISTED · CHECK ENTRY SIDE');return true;
        }
        pop(a);return true;
      }
      if(n.method==='hold'){
        if(door.open){
          failCurrentOrder(s,a,n,'DOOR MUST BE CLOSED TO HOLD');return true;
        }else{
          door.heldBy=a.id;
          notify(s,door.id+' HELD CLOSED · BRACED');
          battleEvent(s,'door',a,doorCenter(door),door.id+' BRACED');
        }
        pop(a);return true;
      }
      if(n.method==='close'){
        for(const leaf of pairedLeaves(s,door)){
          leaf.heldBy=null;leaf.open=false;leaf.openedAt=s.seconds;
        }
        hear(s,doorCenter(door),90,'door');
        notify(s,door.id+' CLOSING');
        battleEvent(s,'door',a,doorCenter(door),door.id+' CLOSING',
          {action:'door-close',objectId:door.id});
      }else{
        const leaves=pairedLeaves(s,door);
        // Revalidate before any damage. Only the accessible pane releases its lock.
        if((peek||glass)&&(!doorReachable(a.p,door)||door.latchBroken)||
           manualAssemblyBlocked(glass?leaves.map(l=>l===door?{...l,locked:false}:l):leaves,a.p)){
          failCurrentOrder(s,a,n,leaves.some(leaf=>doorSecuredFrom(leaf,a.p))?
            'DOOR LOCKED':'DOOR ASSEMBLY BLOCKED');return true;
        }
        if(glass){
          if(!door.glassShattered){
            door.glassIntegrity=0;door.glassShattered=true;recordDoorFracture(door,s.seconds);
            hear(s,doorCenter(door),260,'glass');
            battleEvent(s,'impact',a,doorCenter(door),'GLASS DOOR SHATTERED');
          }
          door.locked=false;s.objectRevision++;
        }
        for(const leaf of leaves){
          const wasOpening=leaf.open;
          releasePrivacyLockOnOpen(leaf,a.p);
          leaf.open=true;leaf.openedAt=s.seconds;
          // Reopening an ajar leaf must continue from its physical angle.
          // Never zero moving hinge velocity or rewind the panel.
          leaf.pushTarget=peek?PEEK_FRACTION:Math.max(1,leaf.pushTarget??1);
          if(!wasOpening)leaf.angularVelocity=0;
        }
        if(peek){
          hear(s,doorCenter(door),32,'door');
          battleEvent(s,'door',a,doorCenter(door),door.id+' PEEK',{action:'door-open',objectId:door.id});
          clearOpeningFootwork(a,door.id,n.id);releaseDoorHandContact(a,s.seconds);
          return true;
        }
        hear(s,doorCenter(door),145,'door');
        notify(s,door.id+' OPENED');
        battleEvent(s,'door',a,doorCenter(door),door.id+' OPENED',
          {action:'door-open',objectId:door.id});
        acquireDoorHandContact(s,a,door,true);
        return true;
      }
      pop(a);
    }
  }
 return n.kind==='door';
 };
}
