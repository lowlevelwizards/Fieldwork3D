import {recordSpokenVisual} from './breach-speech-visual.ts';
import {canRetrieveHandheldFlashlight,retrieveHandheldFlashlight} from './breach-handheld-flashlight.ts';
import {canEquipDroppedPrimary,equipDroppedPrimary} from './breach-firearm-transfer.ts';
import {applyCloseContact,closeContactAvailable,SUSPECT_PUSH_RANGE} from './breach-close-contact.ts';
import {refreshCarriedBurden} from './equipment-carried-burden.ts';
import {prepareGroundedPrimary,usesUnslungPlacement,hasGroundedPrimary} from './breach-grounded-primary.ts';
import {readShieldCommand,requestShieldState,advanceShieldState,cancelShieldTransition} from './breach-shield-state.ts';
import {firearmIdentity} from './breach-firearm-identity.ts';
import {retrieveGroundedPrimary,GROUNDED_CONTACT_REACH} from './breach-grounded-primary.ts';
import {prepareHandsFree} from './breach-weapon-retention-live.ts';
import {hardCoveringBlocksPaneContact} from './breach-window-covering-physical.ts';
import {isCoveringAction,coveringActorAvailable,coveringContactClear,coveringHandContact,desiredCovering,sameCovering,coveringActionSeconds,coveringTransitionClear,COVERING_ACTION_LABELS} from './breach-window-covering-interaction.ts';
import {normalizeWindowCovering} from './breach-window-coverings.ts';
import {setSessionWindowCovering} from './breach-window-covering-optics.ts';
import {releasePhysicalContact} from './breach-physical-contact-anchor.ts';
import {assessTacticalAction} from './breach-action-assessment.ts';
import {sessionWorldGeometry} from './breach-world-context.ts';
import {PERSON_CONTACT_REACH} from './breach-person-contact-standpoint.ts';
import {resolvePhysicalContactEpisode,advancePhysicalContactTime,
 type PhysicalContactAction}
 from './breach-physical-contact-episode.ts';
/** Stage 8: civilian custody/escort, physical prop pushing and window
 * actions. Target/reach checks are unchanged and failed orders remain.
 */
import {OPERATOR_RADIUS,type Pt} from './breach-core.ts';
import type {Session,TeamActor} from './breach-game.ts';
import type {PlanNode} from './breach-plan.ts';
import {setCivilianState} from './breach-civilian-types.ts';
import {RESTRAINT_CONTACT_SECONDS} from './equipment-interaction-timings.ts';
import {makeTransportContact,transportContactDuration} from './breach-transport-contact.ts';
import {releaseTransport} from './breach-transport-custody.ts';
import {dropCivilianCustody} from './breach-civilian-transport.ts';
import {canSecureRescuePerson} from './breach-civilian-mission.ts';
import {CIVILIAN_VOICE_RANGE,civilianCommandEligible} from './breach-civilian-context-selection.ts';
import {SUSPECT_CHALLENGE_RANGE,SUSPECT_CHALLENGE_SECONDS,
 SUSPECT_ESCORT_VOICE_RANGE,
 challengeSuspectDecision,commitSuspectSurrender,suspectMoraleContext,spokenChallengeClear,recordCompletedChallenge} from './breach-suspect-compliance.ts';
import {attemptNpcWithdrawal} from './breach-ai-task-state.ts';
import {canRelocateCover,coverPushDistance} from './breach-movable-cover.ts';
import {coverTargetIndex} from './worldgen/site-object-identity.ts';
import {sweptBodyClear} from './breach-navigation.ts';
import {manipulateWindow} from './breach-windows.ts';
import {windowCanBash,windowBashPoint,windowBashLaneClear,windowBashHeight,WINDOW_BASH_WINDUP} from './breach-window-bash.ts';
import {powerControlAt,controlPosition,POWER_CONTROL_REACH,
 POWER_ACTION_SECONDS,powerControlLabel} from './equipment-site-power-controls.ts';
import {setSiteCircuitPower,setSiteFixtureSwitch,siteFixtureSwitchPowered} from './equipment-site-power.ts';
import {environmentContact,powerContactReach,powerContactStandpoint,powerHandPoint,ENVIRONMENT_STEP_LIMIT} from './breach-environment-contact.ts';
import {completeOrder,clearCurrentOrderIssue,rotate,
 failCurrentOrder as failOrder} from './breach-order-lifecycle.ts';
import type {OrderExecutionPort} from './breach-order-execution-port.ts';
const d=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
const near=(a:Pt,b:Pt,range:number)=>d(a,b)<=range;
const clone=(p:Pt):Pt=>({...p});
const pop=completeOrder;
export function createInteractionOrderHandler(port:OrderExecutionPort){
 // Per-order resolution, not a global actor/prop lookup every frame. Weak
 // references evaporate when a plan is edited, completed or replayed.
 const pushTargets=new WeakMap<PlanNode,{token:string;index:number}>();
 const powerGoals=new WeakMap<PlanNode,Pt>();
 const {approach,notify,battleEvent,liveVisibility,movePhysicalProp,hear}=port;
 const failCurrentOrder=(s:Session,a:TeamActor,n:PlanNode,reason:string)=>{
  if(a.plan[0]?.id===n.id&&((isCoveringAction(n.interaction)&&a.physicalContact?.intent==='covering')||
    ((n.interaction==='power-on'||n.interaction==='power-off')&&a.physicalContact?.intent==='environment')))
   a.physicalContact=releasePhysicalContact(a.physicalContact,s.seconds);
  failOrder(s,a,n,reason,port.notify);
 };
 /** Shared GO-only physical stance policy. Full-body contact and movement
  * remain controlled by the real Session geometry and the existing motor.
  * The target can be a person or the precise dropped world item.
  */
 const contactEpisode=(s:Session,a:TeamActor,n:PlanNode,target:Pt,
  action:PhysicalContactAction,handLaneClear:boolean,
  ignoredCivilianId:string|null=null,contactReach?:number)=>{
  const firearm=action==='secure-firearm';
  const world=sessionWorldGeometry(s);
  return resolvePhysicalContactEpisode({
   action,from:a.p,target,authoredAt:n.p,handLaneClear,contactReach,
   targetVisible:liveVisibility(s,target),
   canStand:p=>world.passable(p,OPERATOR_RADIUS)&&
    sweptBodyClear(a.p,p,s.doors,OPERATOR_RADIUS,world)&&
    !s.operators.some(e=>e!==a&&e.health>0&&
      d(e.p,p)<(firearm?18:21))&&
    !s.civilians.some(c=>c.id!==ignoredCivilianId&&c.health>0&&
      d(c.p,p)<(firearm?18:20))
  });
 };
 /** A progress sample is never an action success. The caller has already
  * revalidated live hand reach, sightline and facing at this fixed tick.
  */
 const continueContact=(s:Session,a:TeamActor,dt:number,duration:number):boolean=>{
  if(s.seconds-a.lastHitAt<.35){a.actionTimer=0;return false;}
  const state=advancePhysicalContactTime(a.actionTimer,dt,duration);
  a.actionTimer=state.elapsed;
  return state.complete;
 };
 return function executeInteractionOrder(s:Session,a:TeamActor,n:PlanNode,dt:number):boolean{
  if(n.kind==='interact'){
    if(n.interaction==='retrieve-flashlight'){
      const item=a.droppedFlashlight;
      if(n.objectId!=='flashlight:'+a.id||!item||!canRetrieveHandheldFlashlight(s,a,a.p,p=>liveVisibility(s,p))){
        failCurrentOrder(s,a,n,'FLASHLIGHT OUT OF REACH');return true;
      }
      a.velocity=0;a.actionTimer+=dt;
      if(a.actionTimer<.45)return true;
      if(!retrieveHandheldFlashlight(s,a,p=>liveVisibility(s,p))){failCurrentOrder(s,a,n,'FLASHLIGHT UNAVAILABLE');return true;}
      notify(s,a.name+' RECOVERED FLASHLIGHT');clearCurrentOrderIssue(a);pop(a);return true;
    }
    if(n.interaction==='place-primary'){
      if(!near(a.p,n.p,7)){approach(a,n.p,dt,s,.65);return true;}
      // A previously grounded primary is not proof of this authored action.
      // Promote only the reachable exact item or report a real failure.
      a.actionTimer+=dt;
      if(prepareGroundedPrimary(s,a,dt,true)){
        notify(s,a.name+' PRIMARY PLACED');
        battleEvent(s,'interaction',a,a.p,a.name+' PRIMARY PLACED');
        clearCurrentOrderIssue(a);pop(a);
      }else if(a.actionTimer>2){a.primaryPlacement=undefined;failCurrentOrder(s,a,n,'PRIMARY PLACEMENT UNAVAILABLE');}
      return true;
    }
    if(n.interaction==='shield-control'){
      const command=readShieldCommand(n.objectId?.startsWith('shield:')?n.objectId.slice(7):null);
      const current=a.shieldState;
      if(!command||!current||a.health<=0||a.surrendered||a.carryingId){
        if(current)a.shieldState=cancelShieldTransition(current);
        failCurrentOrder(s,a,n,'SHIELD UNAVAILABLE');return true;
      }
      const world=sessionWorldGeometry(s);
      const facts={
        available:!a.reload&&!a.secondaryReload&&!a.traversal,
        handsCompatible:!a.carryingId&&!a.reload&&!a.secondaryReload&&!a.traversal,
        groundReachable:!!current.ground&&d(a.p,current.ground)<=28&&
          sweptBodyClear(a.p,current.ground,s.doors,1.5,world),
        placementClear:world.passable(a.p,2)
      };
      a.velocity=0;a.aim=0;
      const prior=current.transition&&current.transition.orderId!==n.id?cancelShieldTransition(current):current;
      const requested=prior.transition?prior:requestShieldState(prior,command,facts);
      const started=requested.transition?{...requested,transition:{...requested.transition,orderId:n.id}}:requested;
      if(!started.transition){
        a.shieldState=started;
        failCurrentOrder(s,a,n,'SHIELD ACTION NOT AVAILABLE');return true;
      }
      if((command==='retrieve'||command==='raise')&&usesUnslungPlacement(s,a)&&!hasGroundedPrimary(a)&&!prepareGroundedPrimary(s,a,dt)){
        // Bound the existing primary-placement attempt; never strand GO on
        // an obstructed drop point. No shield transition has committed yet.
        if((a.primaryPlacement?.elapsed??0)>1.4){a.primaryPlacement=undefined;failCurrentOrder(s,a,n,'NO CLEAR PRIMARY PLACEMENT');}
        return true;
      }
      const next=advanceShieldState(started,dt,facts,a.p);
      a.shieldState=next;
      if(!next.transition){
        if(next.mode!==current.mode)refreshCarriedBurden(a);
        if(next.mode===started.transition.to||
          command==='retrieve'&&next.mode==='disabled'){
          notify(s,a.name+' SHIELD '+next.mode.toUpperCase());
          battleEvent(s,'interaction',a,a.p,a.name+' SHIELD '+next.mode.toUpperCase());
          clearCurrentOrderIssue(a);pop(a);
        }else failCurrentOrder(s,a,n,'SHIELD CONTACT INTERRUPTED');
      }
      return true;
    }
    if(!n.objectId||!n.interaction){
      failCurrentOrder(s,a,n,'INTERACTION TARGET UNAVAILABLE');return true;
    }
    const contactCommand=n.interaction==='power-on'||n.interaction==='power-off'||(n.objectId.startsWith('civ:')&&
      (n.interaction==='secure-civilian'||
       n.interaction==='follow-civilian'||
       n.interaction==='stop-following-civilian'||n.interaction==='evacuate-civilian'||n.interaction==='approach-civilian'||n.interaction==='down-civilian'||n.interaction==='reassure-civilian'||n.interaction==='unrestrain-civilian'||
       n.interaction==='restrain-civilian'))||
      (n.objectId.startsWith('suspect:')&&
        (n.interaction==='challenge-suspect'||n.interaction==='push-suspect'||n.interaction==='restrain-suspect'||n.interaction==='search-suspect'||
         n.interaction==='escort-suspect'||n.interaction==='approach-suspect'||n.interaction==='stop-escorting-suspect'))||
      (n.objectId.startsWith('weapon:')&&n.interaction==='secure-firearm');
    if(!contactCommand&&!near(a.p,n.p,7)){
      // Once an electrical action has begun, losing the contact position
      // cancels it rather than letting an absent hand finish remotely.
      if((n.interaction==='power-on'||n.interaction==='power-off'||isCoveringAction(n.interaction))&&
         a.actionTimer>0){
        failCurrentOrder(s,a,n,isCoveringAction(n.interaction)?'COVERING CONTACT LOST':'POWER CONTROL CONTACT LOST');return true;
      }
      approach(a,n.p,dt,s,.65);return true;
    }
    if(n.interaction==='push-suspect'){
      const suspect=s.operators.find(e=>e.side==='red'&&n.objectId==='suspect:'+e.id);
      if(!suspect||suspect.health<=0||suspect.surrendered||
        d(a.p,suspect.p)>=SUSPECT_PUSH_RANGE||
        !sweptBodyClear(a.p,suspect.p,s.doors,1.5,sessionWorldGeometry(s))){
        failCurrentOrder(s,a,n,'SUSPECT OUT OF CONTACT REACH');return true;
      }
      a.velocity=0;
      if(!rotate(a,Math.atan2(suspect.p.y-a.p.y,suspect.p.x-a.p.x),dt,s))return true;
      if(!closeContactAvailable(s,a,true)){failCurrentOrder(s,a,n,'PUSH NOT READY');return true;}
      if(!applyCloseContact(s,a,suspect,notify,true)){failCurrentOrder(s,a,n,'PUSH BLOCKED');return true;}
      clearCurrentOrderIssue(a);pop(a);return true;
    }
    if(n.interaction==='challenge-suspect'){
      const suspect=s.operators.find(e=>e.side==='red'&&
        n.objectId==='suspect:'+e.id);
      const range=suspect?d(a.p,suspect.p):Infinity;
      if(suspect?.surrendered&&suspect.health>0){
        notify(s,suspect.name+' ALREADY COMPLIANT');
        clearCurrentOrderIssue(a);pop(a);return true;
      }
      if(!suspect||!assessTacticalAction({
        action:'challenge-suspect',phase:'go',
        actorAvailable:a.health>0,targetAvailable:suspect.health>0,
        domainEligible:!suspect.surrendered,distance:range,
        maximumRange:SUSPECT_CHALLENGE_RANGE,
        unobstructed:spokenChallengeClear(s,a.p,suspect.p)
      }).allowed){
        failCurrentOrder(s,a,n,'SUSPECT OUT OF VOICE REACH OR BEHIND BARRIER');
        return true;
      }
      // The explicit CHALLENGE first turns the speaker toward the known
      // suspect. FOV is not a prerequisite for beginning the turn; the
      // physically unobstructed speaking lane is still checked each tick.
      a.velocity=0;
      if(!rotate(a,Math.atan2(suspect.p.y-a.p.y,
        suspect.p.x-a.p.x),dt,s))return true;
      a.actionTimer+=dt;
      if(a.actionTimer<SUSPECT_CHALLENGE_SECONDS)return true;
      const decision=challengeSuspectDecision(suspect,s.seconds,
        suspectMoraleContext(s,suspect,(from,to)=>
          (to===a.p?spokenChallengeClear(s,from,to):sweptBodyClear(from,to,s.doors,1.5,sessionWorldGeometry(s))),s.operators,a),s.manualCloseout?a.id:undefined);
      if(decision==='cooldown'){
        failCurrentOrder(s,a,n,'COMMAND ALREADY RECENTLY RESOLVED');return true;
      }
      if(decision==='ineligible'){
        failCurrentOrder(s,a,n,'SUSPECT NO LONGER ACTIVE');return true;
      }
      if(s.manualCloseout)recordCompletedChallenge(suspect,s.seconds,a.id);
      else suspect.lastChallengeAt=s.seconds;
      hear(s,a.p,SUSPECT_CHALLENGE_RANGE,'warning');
      notify(s,a.name+' CHALLENGED '+suspect.name);
      battleEvent(s,'interaction',a,a.p,a.name+' CHALLENGED '+suspect.name,
        {action:'suspect-challenge',targetId:suspect.id,contributorId:a.id});
      if(decision==='surrender')
        commitSuspectSurrender(s,suspect,notify,battleEvent,'challenge',a.id);
      else{
        // Noncompliance keeps the existing acoustic response and AI tasks.
        // Withdrawal shares the normal NPC movement/retreat authority.
        const from=port.inSight(suspect,a,s)?a.p:suspect.heard??suspect.contact??suspect.watch;
        const withdrawing=decision==='withdraw'&&!!from&&!!port.defensivePosition&&
          attemptNpcWithdrawal(suspect,s.seconds,()=>port.defensivePosition!(suspect,from,s,'shelter'))==='committed';
        const text=suspect.name+(withdrawing?' WITHDREW AFTER CHALLENGE':
          decision==='hesitate'?' HESITATED AFTER CHALLENGE':' REFUSED CHALLENGE');
        notify(s,text,{p:suspect.p});
        if(text.endsWith(' REFUSED CHALLENGE'))recordSpokenVisual(s,suspect);
        battleEvent(s,'interaction',a,suspect.p,text,
          {action:'suspect-refusal',targetId:suspect.id,contributorId:a.id});
      }
      clearCurrentOrderIssue(a);pop(a);return true;
    }
    if(n.interaction==='restrain-suspect'){
      const suspect=s.operators.find(e=>e.side==='red'&&
        n.objectId==='suspect:'+e.id);
      if(!suspect||suspect.health<=0||!suspect.surrendered||
         suspect.restrained===true||a.health<=0){
        failCurrentOrder(s,a,n,'SUSPECT NOT AVAILABLE FOR RESTRAINT');return true;
      }
      const range=d(a.p,suspect.p);
      const clear=sweptBodyClear(a.p,suspect.p,s.doors,1.5,
        sessionWorldGeometry(s));
      const contact=contactEpisode(s,a,n,suspect.p,
        'restrain-suspect',clear);
      if(contact.kind==='approach'){
        a.actionTimer=0;approach(a,contact.goal,dt,s,.65);return true;
      }
      if(contact.kind!=='ready'||!assessTacticalAction({
        action:'restrain-suspect',phase:'go',
        actorAvailable:true,targetAvailable:true,domainEligible:true,
        distance:range,maximumRange:PERSON_CONTACT_REACH,
        unobstructed:clear
      }).allowed){
        failCurrentOrder(s,a,n,'SUSPECT OUT OF REACH OR OBSTRUCTED');return true;
      }
      a.velocity=0;
      const toward=Math.atan2(suspect.p.y-a.p.y,suspect.p.x-a.p.x);
      if(!rotate(a,toward,dt,s)){a.actionTimer=0;return true;}
      if(!prepareHandsFree(a,dt,s)){a.actionTimer=0;return true;}
      if(!continueContact(s,a,dt,RESTRAINT_CONTACT_SECONDS))return true;
      suspect.restrained=true;suspect.lastCustodyAt=s.seconds;
      // Completing physical cuffs interrupts any pending escape, hand
      // retrieval or partially drawn pistol at the exact GO-time tick.
      suspect.suspectEscapeMode=null;suspect.suspectEscapeGoal=null;
      suspect.suspectEscapeWeaponId=null;
      suspect.suspectEscapeStartedAt=-100;
      suspect.suspectEscapeCooldownUntil=s.seconds+5;
      if(suspect.secondarySwitch.desired==='secondary'&&
         suspect.surrendered){
        suspect.secondarySwitch={...suspect.secondarySwitch,
          desired:'primary'};
      }
      const message=a.name+' RESTRAINED '+suspect.name;
      notify(s,message);
      battleEvent(s,'interaction',a,a.p,message,{
        action:'suspect-restrained',targetId:suspect.id,contributorId:a.id});
      clearCurrentOrderIssue(a);pop(a);return true;
    }
    if(n.interaction==='escort-suspect'||n.interaction==='approach-suspect'||
       n.interaction==='stop-escorting-suspect'){
      const suspect=s.operators.find(e=>e.side==='red'&&
        n.objectId==='suspect:'+e.id);
      if(!suspect||suspect.health<=0||suspect.surrendered!==true||
         a.health<=0){
        failCurrentOrder(s,a,n,'COMPLIANT SUSPECT NOT AVAILABLE');return true;
      }
      if(n.interaction==='stop-escorting-suspect'&&!suspect.escortLeaderId){
        failCurrentOrder(s,a,n,'SUSPECT IS NOT FOLLOWING');return true;
      }
      const range=d(a.p,suspect.p);
      // Cheap explicit distance short-circuit precedes the shared verdict.
      if(range>SUSPECT_ESCORT_VOICE_RANGE||!assessTacticalAction({
        action:n.interaction,phase:'go',
        actorAvailable:true,targetAvailable:true,domainEligible:true,
        distance:range,maximumRange:SUSPECT_ESCORT_VOICE_RANGE,
        unobstructed:range<=SUSPECT_ESCORT_VOICE_RANGE&&
          sweptBodyClear(a.p,suspect.p,s.doors,1.5,sessionWorldGeometry(s))
      }).allowed){
        failCurrentOrder(s,a,n,'SUSPECT OUT OF VOICE RANGE');return true;
      }
      a.velocity=0;
      const bearing=Math.atan2(suspect.p.y-a.p.y,suspect.p.x-a.p.x);
      if(!rotate(a,bearing,dt,s))return true;
      a.actionTimer+=dt;
      if(a.actionTimer<.35)return true;
      const approaching=n.interaction==='approach-suspect';
      const start=n.interaction==='escort-suspect'||approaching;
      const previousLeader=suspect.escortLeaderId;
      // A GO-time custody change belongs to the targeted original actor.
      // No civilian puppet, allegiance mutation, or implicit follow on arrest.
      suspect.escortLeaderId=start?a.id:null;
      suspect.escortApproachPoint=approaching?{x:a.p.x+(suspect.p.x-a.p.x)*Math.min(1,27/Math.max(1,range)),y:a.p.y+(suspect.p.y-a.p.y)*Math.min(1,27/Math.max(1,range))}:null;
      suspect.lastEscortCommandAt=s.seconds;
      // A spoken command can interrupt an unrestrained escape preparation.
      // Once following, a poorly supervised suspect can still break away.
      if(start){
        suspect.suspectEscapeMode=null;
        suspect.suspectEscapeWeaponId=null;
        suspect.suspectEscapeGoal=null;
        suspect.suspectEscapeStartedAt=-100;
        suspect.suspectEscapeCooldownUntil=s.seconds+3;
      }
      suspect.escortGoal=null;
      suspect.lastEscortRouteAt=-100;
      suspect.nav=[];suspect.velocity=0;
      suspect.routeGoalKey='';
      const message=approaching?a.name+' CALLED '+suspect.name+' OVER':a.name+(start?(previousLeader&&previousLeader!==a.id?' TOOK OVER ESCORT OF ':' ESCORTING '):' STOPPED ESCORT OF ')+suspect.name+
        (start&&!suspect.restrained?' · UNRESTRAINED':'');
      notify(s,message);
      battleEvent(s,'interaction',a,a.p,message,{
        action:start?'suspect-escort':'suspect-escort-stop',
        targetId:suspect.id,contributorId:a.id});
      clearCurrentOrderIssue(a);pop(a);return true;
    }
    if(n.interaction==='search-suspect'){
      const suspect=s.operators.find(x=>x.side==='red'&&
        n.objectId==='suspect:'+x.id);
      if(!suspect||suspect.health<=0||!suspect.surrendered||
         suspect.restrained!==true||suspect.suspectSearched===true||a.health<=0){
        failCurrentOrder(s,a,n,'RESTRAINED SUSPECT NOT AVAILABLE');return true;
      }
      const distance=d(a.p,suspect.p);
      const clear=sweptBodyClear(a.p,suspect.p,s.doors,5.5,
        sessionWorldGeometry(s));
      const contact=contactEpisode(s,a,n,suspect.p,'search-suspect',clear);
      if(contact.kind==='approach'){
        a.actionTimer=0;approach(a,contact.goal,dt,s,.65);return true;
      }
      if(contact.kind!=='ready'||!assessTacticalAction({
        action:'search-suspect',phase:'go',
        actorAvailable:true,targetAvailable:true,domainEligible:true,
        distance,maximumRange:28,unobstructed:clear
      }).allowed){
        failCurrentOrder(s,a,n,'SEARCH REQUIRES PHYSICAL CONTACT');return true;
      }
      a.velocity=0;
      if(!rotate(a,Math.atan2(suspect.p.y-a.p.y,suspect.p.x-a.p.x),dt,s)){
        a.actionTimer=0;return true;
      }
      if(!prepareHandsFree(a,dt,s)){a.actionTimer=0;return true;}
      if(!continueContact(s,a,dt,.9))return true;
      const pistol=suspect.equipment?.secondary;
      if(pistol?.weapon){
        // Physically confiscate only an actually issued carried pistol.
        s.droppedFirearms.push({
          id:s.nextEffectId++,ownerId:suspect.id,physicalId:firearmIdentity(suspect,'secondary'),p:clone(suspect.p),
          heading:suspect.heading,at:s.seconds,weapon:suspect.weapon,
          loadedRounds:pistol.loadedRounds,reserveRounds:0,
          magazineId:pistol.loadedMagazineId??'secondary:'+suspect.id,
          secondaryEquipment:structuredClone(pistol),
          secondaryWeapon:pistol.weapon,status:'secured',securedById:a.id
        });
        suspect.equipment={...suspect.equipment!,secondary:undefined};
      }
      suspect.suspectSearched=true;
      const message=a.name+' SEARCHED '+suspect.name+
        (pistol?.weapon?' · SIDEARM SECURED':' · NO SIDEARM');
      notify(s,message);
      battleEvent(s,'interaction',a,a.p,message,{
        action:'suspect-searched',targetId:suspect.id,contributorId:a.id});
      clearCurrentOrderIssue(a);pop(a);return true;
    }
    if(n.interaction==='secure-firearm'){
      const weapon=s.droppedFirearms.find(w=>n.objectId==='weapon:'+w.id);
      if(!weapon||weapon.status!=='loose'||a.health<=0){
        failCurrentOrder(s,a,n,'DROPPED FIREARM UNAVAILABLE');return true;
      }
      const equipping=n.firearmIntent==='equip';
      if(equipping&&!canEquipDroppedPrimary(a,weapon)){failCurrentOrder(s,a,n,'WEAPON DOES NOT FIT AVAILABLE SLOT');return true;}
      const distance=d(a.p,weapon.p);
      const clear=sweptBodyClear(a.p,weapon.p,s.doors,1.5,
        sessionWorldGeometry(s));
      const retrievingOwnPrimary=weapon.temporaryPlacement===true&&weapon.ownerId===a.id&&a.groundedPrimaryId===weapon.id;
      const reach=retrievingOwnPrimary?GROUNDED_CONTACT_REACH:undefined;
      const contact=contactEpisode(s,a,n,weapon.p,'secure-firearm',clear,null,reach);
      if(contact.kind==='approach'){
        a.actionTimer=0;approach(a,contact.goal,dt,s,.65);return true;
      }
      if(contact.kind!=='ready'||!assessTacticalAction({
        action:'secure-firearm',phase:'go',
        actorAvailable:true,targetAvailable:true,domainEligible:true,
        distance,maximumRange:reach??34,unobstructed:clear
      }).allowed){
        failCurrentOrder(s,a,n,'NO REACHABLE WEAPON CONTACT');return true;
      }
      a.velocity=0;
      if(!rotate(a,Math.atan2(weapon.p.y-a.p.y,weapon.p.x-a.p.x),dt,s)){
        a.actionTimer=0;return true;
      }
      if((retrievingOwnPrimary||equipping)&&
         (a.secondarySwitch?.fraction??0)>0&&!prepareHandsFree(a,dt,s))return true;
      const contactComplete=continueContact(s,a,dt,retrievingOwnPrimary ? .85 : .75);
      if(retrievingOwnPrimary)a.primaryPlacement={order:n.id,kind:'retrieve',elapsed:a.actionTimer,point:{...weapon.p},heading:weapon.heading};
      if(!contactComplete)return true;
      if(equipping){
        if(!equipDroppedPrimary(s,a,weapon)){failCurrentOrder(s,a,n,'WEAPON PICKUP UNAVAILABLE');return true;}
        const message=a.name+' PICKED UP WEAPON';
        notify(s,message);battleEvent(s,'interaction',a,a.p,message);
        clearCurrentOrderIssue(a);pop(a);return true;
      }
      if(retrievingOwnPrimary){
        if(!retrieveGroundedPrimary(s,a)){failCurrentOrder(s,a,n,'PRIMARY OUT OF REACH');return true;}
        notify(s,a.name+' RETRIEVED PRIMARY');clearCurrentOrderIssue(a);pop(a);return true;
      }
      weapon.status='secured';weapon.securedById=a.id;
      const message=a.name+(weapon.temporaryPlacement?' RECOVERED FRIENDLY WEAPON':' SECURED DROPPED FIREARM');
      notify(s,message);
      battleEvent(s,'interaction',a,a.p,message,{
        action:'weapon-secured',targetId:weapon.ownerId,
        objectId:'weapon:'+weapon.id,contributorId:a.id});
      clearCurrentOrderIssue(a);pop(a);return true;
    }
    if(n.interaction==='release-capture-target'){
      const target=s.operators.find(o=>o.id===n.objectId&&
        o.health<=0);
      if(!target||target.carriedById!==a.id||a.carryingId!==target.id){
        failCurrentOrder(s,a,n,'CAPTURE TARGET NOT IN TRANSPORT');return true;
      }
      // A stopped/replanned carrier releases the actual actor where the
      // previous resolved physical tick left it. No off-screen relocation.
      a.velocity=0;a.actionTimer+=dt;
      const mode=target.transportMode??'drag';
      a.transportContact=makeTransportContact(n.id,target,mode,'release',a.actionTimer,a.transportArmed===true);
      if(a.actionTimer<transportContactDuration(mode,'release'))return true;
      releaseTransport(a,target);
      const message=a.name+' RELEASED '+target.name;
      notify(s,message);
      battleEvent(s,'interaction',a,target.p,message,{
        action:'capture-target-released',targetId:target.id,contributorId:a.id});
      clearCurrentOrderIssue(a);pop(a);return true;
    }
    if(n.interaction==='release-civilian'){
      const person=s.civilians.find(c=>c.id===n.objectId);
      if(!person||person.carriedById!==a.id||a.carryingId!==person.id){
        failCurrentOrder(s,a,n,'CIVILIAN NOT IN CUSTODY');return true;
      }
      a.velocity=0;a.actionTimer+=dt;
      const mode=person.transportMode??'drag';
      a.transportContact=makeTransportContact(n.id,person,mode,'release',a.actionTimer,a.transportArmed===true);
      if(a.actionTimer<transportContactDuration(mode,'release'))return true;
      dropCivilianCustody(person,a);
      if(person.rescueTarget&&s.rescue){
        s.rescue.following=null;s.rescue.p=clone(person.p);
      }
      notify(s,'PERSON RELEASED — REASSIGN TO CONTINUE');
      battleEvent(s,'interaction',a,person.p,'PERSON RELEASED',{targetId:person.id,audioAction:'casualty-release'});
      clearCurrentOrderIssue(a);pop(a);return true;
    }
    if(n.objectId.startsWith('civ:')&&
       (n.interaction==='secure-civilian'||
        n.interaction==='follow-civilian'||
        n.interaction==='stop-following-civilian'||n.interaction==='evacuate-civilian'||n.interaction==='approach-civilian'||n.interaction==='down-civilian'||n.interaction==='reassure-civilian'||n.interaction==='unrestrain-civilian'||
        n.interaction==='restrain-civilian')){
      const person=s.civilians.find(c=>c.id===n.objectId);
      const command=n.interaction==='follow-civilian'?'follow':n.interaction==='stop-following-civilian'?'stop-following':
        n.interaction==='restrain-civilian'?'restrain':n.interaction==='evacuate-civilian'?'evacuate':n.interaction==='approach-civilian'?'approach':n.interaction==='down-civilian'?'down':n.interaction==='reassure-civilian'?'reassure':n.interaction==='unrestrain-civilian'?'unrestrain':'secure';
      if(!person||a.health<=0||!civilianCommandEligible(person,command,s.mission,a.id)){
        failCurrentOrder(s,a,n,'PERSON NO LONGER AVAILABLE FOR THIS COMMAND');return true;
      }
      // Spoken FOLLOW/STOP use actual voice reach and obstruction checks.
      // SECURE/RESTRAIN alone approach for physical hand contact.
      const voice=command!=='secure'&&command!=='restrain'&&command!=='unrestrain';
      const range=person?d(a.p,person.p):Infinity;
      const rescueContact=command==='secure'&&person.rescueTarget;
      const clear=sweptBodyClear(a.p,person.p,s.doors,
        rescueContact?5.5:1.5,sessionWorldGeometry(s));
      const contact=!voice&&person&&person.health>0?
        contactEpisode(s,a,n,person.p,
          (command==='restrain'||command==='unrestrain')?'restrain-civilian':'secure-civilian',clear,person.id,rescueContact?28:undefined):null;
      if(contact?.kind==='approach'){
        a.actionTimer=0;approach(a,contact.goal,dt,s,.65);return true;
      }
      const knownEscort=!!person?.following&&person.state==='escorted';
      const requireObserved=voice&&command!=='stop-following'&&
        range>28&&!knownEscort;
      if(!person||person.health<=0||
         (!voice&&contact?.kind!=='ready')||
         range>(voice?CIVILIAN_VOICE_RANGE:PERSON_CONTACT_REACH)||
         !assessTacticalAction({
           action:n.interaction,phase:'go',
           actorAvailable:true,targetAvailable:true,domainEligible:true,
           requireObserved,
           observed:!requireObserved||liveVisibility(s,person.p),
           distance:range,
           maximumRange:voice?CIVILIAN_VOICE_RANGE:PERSON_CONTACT_REACH,
           unobstructed:clear
         }).allowed||
         (n.interaction==='secure-civilian'&&person.rescueTarget&&!canSecureRescuePerson(person,a,
           (from,to)=>sweptBodyClear(from,to,s.doors,5.5,sessionWorldGeometry(s))))){
        failCurrentOrder(s,a,n,voice?
          'CIVILIAN OUT OF VOICE RANGE OR OBSTRUCTED':
          'CIVILIAN NOT IN PHYSICAL REACH');return true;
      }
      // Face the known person for either verbal instruction or close
      // hand contact. Both revalidate range and obstructions on GO.
      a.velocity=0;
      const bearing=Math.atan2(person.p.y-a.p.y,person.p.x-a.p.x);
      if(!rotate(a,bearing,dt,s)){a.actionTimer=0;return true;}
      // RESTRAIN is a universal operator ability. It remains a timed,
      // physically reached GO action, without optional loadout stock.
      if(command==='unrestrain'){
        if(!prepareHandsFree(a,dt,s)){a.actionTimer=0;return true;}
        if(!continueContact(s,a,dt,RESTRAINT_CONTACT_SECONDS))return true;
        person.restrained=false;person.lastContactAt=s.seconds;person.lastContactPoint=clone(a.p);
        notify(s,'CIVILIAN RESTRAINTS REMOVED');
        battleEvent(s,'interaction',a,person.p,'CIVILIAN RESTRAINTS REMOVED',{targetId:person.id,contributorId:a.id});
        clearCurrentOrderIssue(a);pop(a);return true;
      }
      if(n.interaction==='restrain-civilian'){
        if(person.state!=='compliant'||person.restrained===true||
           person.rescueTarget){
          failCurrentOrder(s,a,n,'RESTRAINT NOT AVAILABLE');return true;
        }
        if(a.actionTimer===0)a.lastCivilianContactAt=s.seconds;
        if(!prepareHandsFree(a,dt,s)){a.actionTimer=0;return true;}
        if(!continueContact(s,a,dt,RESTRAINT_CONTACT_SECONDS))return true;
        person.restrained=true;
        person.lastContactAt=s.seconds;person.lastContactPoint=clone(a.p);
        a.lastCivilianContactAt=s.seconds;
        notify(s,a.name+' RESTRAINED CIVILIAN');
        battleEvent(s,'interaction',a,person.p,a.name+' RESTRAINED CIVILIAN',{
          action:'civilian-restrained',targetId:person.id,contributorId:a.id});
        clearCurrentOrderIssue(a);pop(a);return true;
      }
      // Once face-to-face, complete at the authoritative contact. The
      // visible hand reach has its own short post-contact pose window:
      // already-aligned contacts keep their prior one-tick responsiveness.
      // Do not animate a hand touching someone 90 units away.
      if(!voice||range<=PERSON_CONTACT_REACH)a.lastCivilianContactAt=s.seconds;
      if(command==='reassure'){
        person.fear=Math.max(0,person.fear-.45);
        if(!person.following&&!person.directedMovement&&!person.restrained&&person.fear<.45&&person.state!=='compliant'&&person.state!=='escorted'){
          const holding=person.orderedDown;
          if(setCivilianState(person,'compliant',s.seconds)&&holding){
            person.orderedDown=true;person.goal=null;person.nav=[];
          }
        }
        notify(s,'CIVILIAN REASSURED');
        recordSpokenVisual(s,a);
        battleEvent(s,'interaction',a,person.p,'CIVILIAN REASSURED',{targetId:person.id,contributorId:a.id});
      }else if(command==='evacuate'||command==='approach'||command==='down'){
        person.following=null;person.directedMovement=undefined;
        if(command==='down'){
          // Holding position is an order, not a loss of cooperation or custody.
          if(person.state!=='compliant'&&person.state!=='escorted')setCivilianState(person,'hiding',s.seconds);
          else setCivilianState(person,'compliant',s.seconds);
          person.orderedDown=true;person.goal=null;person.nav=[];
        }else{
          setCivilianState(person,'escorted',s.seconds);
          const gap=Math.max(24,d(a.p,person.p));
          person.directedMovement={kind:command,destination:command==='evacuate'?clone(s.scenario.extract):{x:a.p.x+(person.p.x-a.p.x)*24/gap,y:a.p.y+(person.p.y-a.p.y)*24/gap}};
        }
        if(person.rescueTarget&&s.rescue)s.rescue.following=null;
        notify(s,command==='evacuate'?'PERSON DIRECTED TO EXIT':command==='approach'?'PERSON APPROACHING':'PERSON HOLDING POSITION');
        recordSpokenVisual(s,a);
        battleEvent(s,'interaction',a,person.p,'CIVILIAN '+command.toUpperCase(),{targetId:person.id,contributorId:a.id});
      }else if(n.interaction==='stop-following-civilian'){
        if(!knownEscort&&!person.directedMovement){
          failCurrentOrder(s,a,n,'PERSON IS NOT FOLLOWING');return true;
        }
        if(!setCivilianState(person,'compliant',s.seconds)){
          failCurrentOrder(s,a,n,'PERSON CANNOT STOP');return true;
        }
        person.following=null;person.goal=null;person.nav=[];
        person.lastEscortRouteAt=-100;
        if(person.rescueTarget&&s.rescue){s.rescue.following=null;s.rescue.p=clone(person.p);}
        if(range<=28){
          person.lastContactAt=s.seconds;person.lastContactPoint=clone(a.p);
        }
        notify(s,'PERSON HOLDING POSITION — FOLLOW TO RESUME');
        recordSpokenVisual(s,a);
        battleEvent(s,'interaction',a,person.p,'CIVILIAN HOLDING POSITION',{
          action:'civilian-escort-stop',targetId:person.id,contributorId:a.id});
      }else if(n.interaction==='follow-civilian'){
        if(!(person.state==='compliant'||person.state==='escorted'||person.rescueTarget&&s.mission==='extract')){
          failCurrentOrder(s,a,n,'ESCORT NOT AVAILABLE');return true;
        }
        if(!setCivilianState(person,'escorted',s.seconds)){
          failCurrentOrder(s,a,n,'PERSON CANNOT FOLLOW');return true;
        }
        const previousLeader=person.following;
        person.directedMovement=undefined;person.following=a.id;
        if(person.rescueTarget&&s.rescue){s.rescue.following=a.id;s.rescue.p=clone(person.p);}
        if(range<=28){
          person.lastContactAt=s.seconds;person.lastContactPoint=clone(a.p);
        }
        const message=a.name+(previousLeader&&previousLeader!==a.id?' TOOK OVER ESCORT OF PERSON':' ESCORTING PERSON');
        notify(s,message);
        recordSpokenVisual(s,a);
        battleEvent(s,'interaction',a,person.p,message,{
          action:'civilian-escort',targetId:person.id,contributorId:a.id});
      }else{
        if(!setCivilianState(person,'compliant',s.seconds)){
          failCurrentOrder(s,a,n,'PERSON NEEDS ASSISTANCE');return true;
        }
        person.following=null;
        person.fear=Math.max(0,person.fear-.4);
        if(person.rescueTarget&&s.rescue)s.rescue.following=null;
        person.lastContactAt=s.seconds;person.lastContactPoint=clone(a.p);
        notify(s,a.name+' SECURED CIVILIAN');
        battleEvent(s,'interaction',a,person.p,a.name+' SECURED CIVILIAN',{
          action:'civilian-secured',targetId:person.id,contributorId:a.id});
      }
      clearCurrentOrderIssue(a);pop(a);return true;
    }
    if(n.interaction==='power-on'||n.interaction==='power-off'){
      const control=s.site?powerControlAt(s.site,n.objectId):undefined;
      if(!control||a.health<=0||!s.sitePower||
         s.sitePower.mode!==s.lightingMode){
        failCurrentOrder(s,a,n,'POWER CONTROL UNAVAILABLE');return true;
      }
      if(a.surrendered||a.reload>0||a.treatmentActive||a.carryingId||a.traversal||a.flashUntil>s.seconds){
        failCurrentOrder(s,a,n,'OPERATOR BUSY');return true;
      }
      if(control.kind==='switch'&&!siteFixtureSwitchPowered(s.site!,s.sitePower,control.fixtureId!)){
        if(a.physicalContact?.intent==='environment')a.physicalContact=releasePhysicalContact(a.physicalContact,s.seconds);
        failCurrentOrder(s,a,n,'ROOM SWITCH HAS NO POWER');return true;
      }
      let goal=powerGoals.get(n);
      if(!goal&&a.actionTimer<=0&&!near(a.p,n.p,7)){
        approach(a,n.p,dt,s,.65);return true;
      }
      if(!powerContactReach(s,a.p,control)){
        if(goal&&d(a.p,goal)>ENVIRONMENT_STEP_LIMIT+7){failCurrentOrder(s,a,n,'POWER CONTROL CONTACT LOST');return true;}
        if(a.actionTimer>0){failCurrentOrder(s,a,n,'POWER CONTROL CONTACT LOST');return true;}
        if(!goal)goal=powerContactStandpoint(s,a,a.p,control)??undefined;
        if(!goal||d(goal,n.p)>ENVIRONMENT_STEP_LIMIT+7||d(a.p,goal)<1.5){
          failCurrentOrder(s,a,n,controlPosition(a.p,control.p)>POWER_CONTROL_REACH?'POWER CONTROL OUT OF REACH':'POWER CONTROL OBSTRUCTED');return true;
        }
        powerGoals.set(n,goal);approach(a,goal,dt,s,.65);return true;
      }
      const hand=powerHandPoint(s,control);
      if(!goal)powerGoals.set(n,clone(a.p));
      a.velocity=0;
      if(!rotate(a,Math.atan2(hand.p.y-a.p.y,hand.p.x-a.p.x),dt,s))return true;
      a.aim=0;a.fireCd=Math.max(a.fireCd,.25);
      a.physicalContact=environmentContact(a,control.id,hand.p,hand.height,s.seconds);
      a.actionTimer+=dt;
      if(a.actionTimer<POWER_ACTION_SECONDS)return true;
      const desired=n.interaction==='power-on';
      const prior=control.kind==='breaker'?
        s.sitePower.circuits[control.circuit!]:
        s.sitePower.switches[control.fixtureId!];
      // Two people reaching the same control in one fixed tick resolve
      // in the existing stable actor order. Explicit SET requests never
      // accidentally flip a switch back on the second completion.
      const changed=control.kind==='breaker'?
        setSiteCircuitPower(s,control.circuit!,desired):
        setSiteFixtureSwitch(s,control.fixtureId!,desired);
      if(!changed&&prior!==desired){
        failCurrentOrder(s,a,n,'POWER CONTROL NO LONGER AVAILABLE');return true;
      }
      const verb=control.kind==='switch'?(desired?'TURNED ON':'TURNED OFF'):(desired?'RESTORED':'CUT');
      notify(s,a.name+' '+verb+' '+
        (s.site?.electricalLayout?powerControlLabel(s.site,control):control.kind==='breaker'?control.circuit!:control.roomId+' LIGHT'));
      battleEvent(s,'interaction',a,a.p,
        a.name+' '+verb+' '+(control.kind==='switch'?'ROOM LIGHT':'CIRCUIT POWER'));
      if(a.physicalContact?.intent==='environment')a.physicalContact=releasePhysicalContact(a.physicalContact,s.seconds);
      clearCurrentOrderIssue(a);pop(a);return true;
    }
    if(isCoveringAction(n.interaction)){
      const w=n.objectId.startsWith('covering:')?s.windows.find(w=>w.id===n.objectId!.slice(9)):undefined;
      const c=w?normalizeWindowCovering(w):undefined,next=c?desiredCovering(c,n.interaction):null;
      if(w&&c&&next&&coveringActorAvailable(a,s)&&a.actionTimer<=0&&
        !coveringContactClear(s,w,c,a.p,a.posture==='crouch')&&d(a.p,n.p)>1.5&&
        coveringContactClear(s,w,c,n.p,a.posture==='crouch')){
        approach(a,n.p,dt,s,.65);return true;
      }
      if(!w||!c||!next||!coveringActorAvailable(a,s)||!coveringContactClear(s,w,c,a.p,a.posture==='crouch')){
        failCurrentOrder(s,a,n,'COVERING LOCKED OR OUT OF REACH');return true;
      }
      if(sameCovering(c,next)){clearCurrentOrderIssue(a);pop(a);return true;}
      if(!coveringTransitionClear(s,w,c,next,a)){failCurrentOrder(s,a,n,'SHUTTER CLEARANCE BLOCKED');return true;}
      const point=coveringHandContact(w,c,a,s.seconds,a.physicalContact);
      a.velocity=0;
      if(!rotate(a,Math.atan2(point.anchor.point.z-a.p.y,point.anchor.point.x-a.p.x),dt,s))return true;
      if(s.operators.some(o=>o!==a&&o.health>0&&o.actionTimer>0&&o.plan[0]?.objectId===n.objectId&&isCoveringAction(o.plan[0]?.interaction))){
        failCurrentOrder(s,a,n,'COVERING IN USE');return true;
      }
      a.aim=0;a.fireCd=Math.max(a.fireCd,.25);a.physicalContact=point;a.actionTimer+=dt;
      if(a.actionTimer<coveringActionSeconds(c))return true;
      if(!setSessionWindowCovering(s,w.id,next)){
        failCurrentOrder(s,a,n,'COVERING UNAVAILABLE');return true;
      }
      a.physicalContact=releasePhysicalContact(point,s.seconds);
      const message=a.name+' '+COVERING_ACTION_LABELS[n.interaction]+' '+c.family.replaceAll('-',' ').toUpperCase();
      hear(s,{x:w.x,y:w.y},c.family==='rolling-shutter'?100:c.family==='hinged-shutter'?65:25,'window');
      notify(s,message);battleEvent(s,'interaction',a,{x:w.x,y:w.y},message);
      clearCurrentOrderIssue(a);pop(a);return true;
    }
    const [kind,id]=n.objectId.split(':');
    if(kind==='prop'&&n.interaction==='push'){
      let resolved=pushTargets.get(n);
      if(!resolved||resolved.token!==id||
         (s.coverState[resolved.index]?.id!==id&&
          String(resolved.index)!==id)){
        resolved={token:id,index:coverTargetIndex(s.coverState,id)};
        pushTargets.set(n,resolved);
      }
      const index=resolved.index,o=s.coverState[index];
      if(!o||!canRelocateCover(o)||d(a.p,{x:o.x,y:o.y})>
        Math.max(o.w,o.h)/2+43){
        failCurrentOrder(s,a,n,'OBJECT UNAVAILABLE');return true;
      }
      const dx=o.x-a.p.x,dy=o.y-a.p.y,
        length=Math.hypot(dx,dy)||1;
      const amount=coverPushDistance(o);
      const direction=n.pushDirection??{x:dx/length,y:dy/length};
      const mag=Math.hypot(direction.x,direction.y)||1;
      // Move the real collider a short swept increment per fixed tick.
      // Visuals, replay, firing cover and pathfinding see the same position.
      const duration=Math.max(.45,amount/28);
      const part=Math.max(0,Math.min(dt,duration-a.actionTimer));
      const distance=amount*part/duration;
      const pushed={x:o.x+direction.x/mag*distance,
        y:o.y+direction.y/mag*distance};
      if(part>.0001&&!movePhysicalProp(s,index,pushed)){
        failCurrentOrder(s,a,n,'OBJECT OBSTRUCTED');return true;
      }
      a.velocity=0;a.actionTimer+=dt;
      if(a.actionTimer<duration)return true;
      const text=a.name+' PUSHED '+(o.fixture??'OBJECT'),p={x:o.x,y:o.y};
      notify(s,text,{action:'furniture-push',p});
      battleEvent(s,'interaction',a,p,text,{action:'furniture-push'});
    }else if(kind==='window'){
      // A pane cannot swing shut through somebody currently occupying the
      // opening. Preserve this CLOSE order until their landing completes.
      if(n.interaction==='close-window'&&s.operators.some(o=>o.health>0&&
         o.traversal?.windowId===id)){
        a.motorPause='window-clearance';a.velocity=0;a.actionTimer=0;return true;
      }
      const window=s.windows.find(w=>w.id===id);
      if(n.interaction==='break-window'){
        if(window?.shattered){clearCurrentOrderIssue(a);pop(a);return true;}
        if(!window||!windowCanBash(window)||!windowBashLaneClear(s,window,a.p)){
          failCurrentOrder(s,a,n,'GLASS NOT IN REACH');return true;
        }
        const point=windowBashPoint(window,a.p);
        a.velocity=0;
        if(!rotate(a,Math.atan2(point.y-a.p.y,point.x-a.p.x),dt,s))return true;
        if(a.actionTimer<=0){
          a.lastBashAt=s.seconds;a.lastBashRole='glass';
          a.glassBashContact={...point,height:windowBashHeight(window,a.posture==='crouch')};
        }
        a.fireCd=Math.max(a.fireCd,.55);
        a.aim=0;a.actionTimer+=dt;
        if(a.actionTimer<WINDOW_BASH_WINDUP)return true;
        if(!manipulateWindow(window,'break')){
          failCurrentOrder(s,a,n,'GLASS UNAVAILABLE');return true;
        }
        window.shatteredAt=s.seconds;
        s.objectRevision++;
        hear(s,point,170,'glass');
        notify(s,a.name+' BROKE GLASS');
        battleEvent(s,'impact',a,point,'GLASS SHATTERED',{action:'break-window',objectId:window.id});
        clearCurrentOrderIssue(a);pop(a);return true;
      }
      if(window&&
         (n.interaction==='open-window'&&window.open||
          n.interaction==='close-window'&&!window.open)){
        pop(a);return true; // Already in the state the player requested.
      }
      if(window&&!hardCoveringBlocksPaneContact(window,a.p)&&d(a.p,{x:window.x,y:window.y})<54&&
         manipulateWindow(window,n.interaction==='open-window'?'open':'close')){
        s.objectRevision++;
        hear(s,{x:window.x,y:window.y},85,'window');
        const action=n.interaction==='open-window'?'window-open':'window-close';
        const p={x:window.x,y:window.y},text=a.name+' MOVED WINDOW';
        notify(s,text,{action,p});
        battleEvent(s,'interaction',a,p,text,{action,objectId:window.id});
      }else{
        failCurrentOrder(s,a,n,'WINDOW UNAVAILABLE');return true;
      }
    }
    clearCurrentOrderIssue(a);pop(a);return true;
  }

 return false;
 };
}
