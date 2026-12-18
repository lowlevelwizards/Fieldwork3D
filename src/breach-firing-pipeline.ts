import {geometricallyVisible,observerBodyVisible} from './breach-visual-acquisition.ts';
import {shotPressureAtActor} from './breach-shot-pressure.ts';
import {reactiveAreaResponse,consumeReactiveAreaRound,defenderReactiveAreaResponse} from './breach-reactive-area.ts';
import {captureIgnitionEvidence} from './breach-shot-evidence.ts';
import {hasIssuedPrimary} from './equipment-loadouts.ts';
import {refreshCarriedBurden} from './equipment-carried-burden.ts';
import {shieldAllowsTask} from './breach-shield-state.ts';
import {unifiedSecondaryAccess} from './equipment-unified-deployed.ts';
import {hasGroundedPrimary} from './breach-grounded-primary.ts';
import {retentionBusy} from './breach-weapon-retention-live.ts';
import {hardWindowCoveringsBlockRay} from './breach-window-covering-optics.ts';
import {metalImpactNormal} from './breach-impact-surface.ts';
import {safetyBodyFor,collectFriendlySafetyBodies} from './breach-friendly-safety-volume.ts';
import {advanceInterruptedSecondarySwitch,requestSecondarySwitch,advanceSecondarySwitch} from './secondary-switching.ts';
import {GLOCK_9MM_WEAPON,GLOCK_9MM_BALLISTICS} from './secondary-ballistics.ts';
import {gameLaserAcquisitionScale} from './equipment-laser-device.ts';
import {handheldLightHeld,handheldSidearmReloadScale} from './equipment-weapon-light-operations.ts';
import {beginTimedSecondaryReload,advanceTimedSecondaryReload} from './secondary-timed-reload.ts';
import {commitSecondaryReloadStep} from './secondary-reload-commit.ts';
import {chooseMicroAimOffset,approachMicroAimOffset,allowMicroAim}
 from './breach-physical-micro-aim.ts';
import {canContextuallyCrouch,validRearStack,contextualCrouchRecovery}
 from './breach-contextual-crouch.ts';
import {sessionWorldGeometry} from './breach-world-context.ts';
import {cancelFireCorrection,correctionContactChanged,correctionStaysOnDoorSide}
 from './breach-fire-recovery-policy.ts';
import {createShotResolver} from './breach-shot-resolution.ts';
import {createShotEnvironmentCommitter} from './breach-shot-environment.ts';
/** Roadmap 2 / Stage 10 — unified authoritative firing & damage pipeline.
 * Extraction preserves original 60 Hz call order, seeded RNG draws, shot
 * identity, ammunition, civilian safety, penetration and replay evidence.
 */
import type {Session,TeamActor} from './breach-game.ts';
import type {BattleEvent} from './breach-combat.ts';
import {rotate,authoredAttentionHeading,npcAttentionHeading,settledAttention,watchContactProximity,AUTHORED_ATTENTION_SECTOR} from './breach-order-lifecycle.ts';
import {segmentImpact,strikeSurface} from './breach-ballistic-resolution.ts';
import {incomingHitFacing,hitFacingInterrupted,choosePhysicalCorrection,type FireCorrectionRequest,type PhysicalCorrectionKind} from './breach-combat-reactions.ts';

import {facingOwner,physicalFacingBusy} from './breach-facing-authority.ts';
import {OPERATOR_RADIUS,type Pt,segmentsCross,pointToSegment,doorBlocksSightRay} from './breach-core.ts';
import {length,targetAngle,angleDifference} from './breach-plan.ts';
import {WEAPONS} from './breach-combat.ts';
import {aimHeight,effectiveAimHeight} from './breach-cover-height.ts';
import {assessFireLane,assessFriendlyLane,fireLaneReachable} from './breach-fire-safety.ts';
import {selectFireableContact} from './breach-target-selection.ts';
import {detectedSight,confirmedSight} from './breach-visual-perception.ts';
import {activeCombatant} from './breach-suspect-operational-state.ts';
import {acquisitionSeconds} from './breach-firing-cadence.ts';



import {windowPaneSegment} from './breach-windows.ts';
import {type CivilianActor} from './breach-civilian-types.ts';
import {firstCivilianAlongRay,applyCivilianBulletHit} from './breach-civilian-ballistics.ts';
import {knownCivilianInFireLane,civilianNearMiss} from './breach-civilian-fire-safety.ts';
import {recordCivilianHarm} from './breach-civilian-harm.ts';
import {contactTactic} from './breach-ai-tactical-response.ts';
import {rememberedAreaResponse} from './breach-ai-combat.ts';
import {sweptBodyClear} from './breach-navigation.ts';
import {weaponHandlingModifiers,sightAcquisitionScale,type WeaponHandlingModifiers} from './equipment-weapon-handling.ts';
import {acquisitionSkillFactor} from './breach-skills.ts';
import {advanceWeaponControl,shotControlImpulse,weaponControlCondition,type WeaponCondition} from './breach-combat-handling.ts';
import {shotDispersionCone} from './breach-shot-ignition.ts';
import {BALLISTICS,approachAngle,readyMode,shotYaw,muzzleEndpoint} from './breach-ballistics.ts';

import {weaponClearance} from './breach-weapon-clearance.ts';
import {prepareShotSight,nearShotLane} from './breach-fire-preflight.ts';
import {fireUrgency,passiveAimReadiness,contactAimOnAcquisition,defensiveContactEvidence,
 contactAcquisitionScale,contactTurnScale,closeAlignedEngage,urgentFireMode}
 from './breach-fire-urgency.ts';

import {retainImpactMark} from './breach-impact-evidence-buffer.ts';
import {glassImpactDamage} from './breach-glass-damage.ts';
import {emitSpentCasing} from './breach-casing-emission.ts';




/** Ports to the authoritative game clock and physical world.
 * No second scheduler, RNG source or visual/replay-driven fire authority.
 */
export type CombatFiringPorts={
 team:(session:Session)=>TeamActor[];
 enemies:(session:Session)=>TeamActor[];
 inSight:(observer:TeamActor,target:TeamActor,session:Session)=>boolean;
 isSeen:(session:Session,target:TeamActor)=>boolean;
 isDetected?:(session:Session,target:TeamActor)=>boolean;
 personDetected?:(observer:TeamActor,target:TeamActor,session:Session)=>boolean;
 liveVisibility:(session:Session,point:Pt)=>boolean;
 unobstructed:(a:Pt,b:Pt,session:Session,lowBlocks:boolean)=>boolean;
 beginReload:(session:Session,actor:TeamActor)=>unknown;
 advanceReload:(session:Session,actor:TeamActor,dt:number)=>unknown;
 notify:(session:Session,message:string)=>void;
 hear:(session:Session,point:Pt,radius:number,kind:string)=>void;
 battleEvent:(session:Session,kind:BattleEvent['kind'],
  actor:TeamActor|null,point:Pt,message:string,meta?:BattleEvent['meta'])=>void;
};
const d=(a:Pt,b:Pt)=>length(a,b);
const clone=(p:Pt):Pt=>({...p});
const angle=(a:Pt,b:Pt)=>targetAngle(a,b);

/** A single controller created once, with immutable ports. The session owns
 * all mutations, deterministic RNG consumption and physically verified hits.
 */
export function createCombatFiringPipeline(ports:CombatFiringPorts){
 const {team,enemies,inSight,isSeen,isDetected,personDetected,liveVisibility,unobstructed,
  beginReload,advanceReload,notify,hear,battleEvent}=ports;
function random(s:Session){
  s.rng=(Math.imul(s.rng,1664525)+1013904223)>>>0;
  return s.rng/4294967296;
}
/** Shared post-ignition impact authority. Aim and LOS never call these. */
 const shotEnvironment=createShotEnvironmentCommitter({enemies,hear,battleEvent});
 const {emitMaterialEvents,damageStruckCover,
  shatterStruckDoorGlass,shatterStruckWindows,damageStruckCoverings}=shotEnvironment;
/** One physically authoritative shot resolver for this game session. */
 const {commitShot}=createShotResolver({
  team,enemies,isSeen,isDetected,liveVisibility,hear,notify,battleEvent,random,
  observedCivilianFireLane,civilianShotWithheld,requestClearFireStep,
  ...shotEnvironment
 });

/** A known civilian can veto a shot without becoming a hidden contact.
 * Physical impacts are still tested against every real neutral after firing. */
function observedCivilianFireLane(s:Session,a:TeamActor,from:Pt,
 muzzleHeight:number,to:Pt,targetHeight:number):CivilianActor|null{
 if(a.side!=='blue'||!s.civilians.length)return null;
 // Reuse the exact predicates/ordering without a filter callback closure;
 // only actually observed civilians are considered for fire-line safety.
 const observed:CivilianActor[]=[];
 for(const c of s.civilians)if(c.health>0&&
   d(a.p,c.p)<260&&
   Math.abs(angleDifference(a.heading,angle(a.p,c.p)))<1.2&&
   liveVisibility(s,c.p)&&unobstructed(a.p,c.p,s,false))observed.push(c);
 return knownCivilianInFireLane(from,muzzleHeight,to,targetHeight,observed,s.manualCloseout===true);
}
function civilianShotWithheld(s:Session,a:TeamActor):void{
 a.lastFireBlock='friendly';
 if(s.seconds-a.lastLaneWarnAt>2){
   notify(s,a.name+' CIVILIAN IN FIRE LANE — SHOT WITHHELD');
   a.lastLaneWarnAt=s.seconds;
 }
}
function correctionHasBodySpace(from:Pt,to:Pt,people:readonly Pt[]):boolean{
 const step={a:from,b:to};
 for(const p of people){
  const start=d(from,p),minimum=pointToSegment(p,step);
  // An already tight stack may step ONLY if separation increases.
  if(start<20){
   if(!(d(to,p)>=start+1&&minimum>=start-.15))return false;
  }else if(!(minimum>=20))return false;
 }
 return true;
}
/** Request one tiny *physical* firing-lane recovery, preserving tactical
 * plans, gaze/watch orders and fire policy. Both sides can solve short-stock
 * obstruction. Blue may also sidestep an allied line of fire.
 */
function requestClearFireStep(s:Session,a:TeamActor,target:TeamActor,
 kind:FireCorrectionRequest):boolean{
 // The stock/arms are still traveling toward a verified smaller solution:
 // allow that real movement to finish before asking the feet to sidestep.
 if(kind==='friendly'&&Math.abs((a.aimSideOffset??0)-
   (a.aimSideTarget??0))>.3)return false;
 if(!inSight(a,target,s)||a.health<=0||a.velocity>=10||
   a.fireRetreatTarget||s.seconds-a.lastFireRetreatAt<1.05||
   a.traversal||a.traversalPending||a.squeeze||a.carryingId||
   a.treatmentActive||a.reload>0||a.flashUntil>s.seconds||
   a.pace==='run'||a.plan[0]?.moveMode==='sprint'||
   a.plan[0]?.kind==='treat'||a.plan[0]?.kind==='evacuate'||
   a.plan[0]?.kind==='tool'||a.plan[0]?.kind==='flash'||
   a.side==='red'&&(a.alert==='retreat'||a.combatChoice==='withdraw')||
   a.side==='blue'&&(a.firePolicy==='hold'||
     a.firePolicy==='suppress'||
     a.firePolicy==='return'&&!defensiveContactEvidence(s.seconds,a,target)))return false;
 if(kind==='friendly'&&a.side!=='blue')return false;
 const n=a.plan[0];
 const sidearm=a.secondarySwitch?.active==='secondary'&&
   a.secondarySwitch.desired==='secondary'&&a.secondarySwitch.fraction>=1?
   a.equipment?.secondary:undefined;
 if(kind==='posture'&&(a.lastPostureStepContactId===target.id||
   sidearm||a.magazine<=0||n&&n.kind!=='look'||a.velocity>2))return false;
 if(a.side==='blue'&&n&&(n.moveMode==='sprint'||
   n.kind!=='move'&&n.kind!=='look'&&n.kind!=='wait'))return false;
 // An optional improvement is sampled once for this continuing contact.
 // This does not consume the existing hard-block recovery cooldown.
 if(kind==='posture')a.lastPostureStepContactId=target.id;
 // One live roster scan replaces three filter/map/spread passes. Keep
 // original operator-then-civilian ordering and every real body as a blocker.
 const friends:ReturnType<typeof safetyBodyFor>[]=[];
 const people:Pt[]=[];
 for(const other of s.operators){
  if(other===a||other.health<=0)continue;
  if(other.side===a.side)friends.push(safetyBodyFor(other));
  people.push(other.p);
 }
 for(const civil of s.civilians)if(civil.health>0)people.push(civil.p);
 const world=sessionWorldGeometry(s);
 const aimYaw=angle(a.p,target.p);
 const clearBody=(candidate:Pt,direction:PhysicalCorrectionKind)=>{
   if((kind==='posture'||direction==='forward')&&
      !correctionStaysOnDoorSide(a.p,candidate,s.doors))return false;
   if(direction==='forward'&&n?.kind==='move'&&
      d(candidate,n.p)>d(a.p,n.p)+2)return false;
   return sweptBodyClear(a.p,candidate,s.doors,OPERATOR_RADIUS,world)&&
     correctionHasBodySpace(a.p,candidate,people);
 };
 const legalShot=(candidate:Pt,direction:PhysicalCorrectionKind)=>{
   const candidateYaw=angle(candidate,target.p);
   const candidateRange=d(candidate,target.p);
   const clearance=weaponClearance({
     x:candidate.x,z:candidate.y,heading:a.heading,weaponYaw:candidateYaw,
     shoulderOffset:a.aimSideOffset??0,weapon:a.weapon,
     secondaryWeapon:direction==='forward'?sidearm?.weapon??undefined:undefined,
     weaponConfiguration:a.weaponConfiguration,equipment:a.equipment,
     aim:a.aim,posture:a.posture,coverStanceDrop:a.coverStanceDrop??0,velocity:0,recoil:a.recoil,
     threatRange:candidateRange
   },s.doors,world.cover,world.walls,
     friends);
   if(clearance.blocked||kind==='posture'&&clearance.carryOverride==='short')return false;
   const from={x:clearance.muzzle.x,y:clearance.muzzle.z};
   const height=effectiveAimHeight(target);
   if((kind==='posture'||direction==='forward')&&
      (hardWindowCoveringsBlockRay(s,candidate,from,clearance.muzzle.y)||
       hardWindowCoveringsBlockRay(s,from,target.p,clearance.muzzle.y,height)))return false;
   const far=muzzleEndpoint(from,clearance.muzzle.yaw,
     Math.max(170,d(from,target.p)+38));
   const farHeight=clearance.muzzle.y+(height-clearance.muzzle.y)*
      d(from,far)/Math.max(1,d(from,target.p));
   if(observedCivilianFireLane(s,a,from,clearance.muzzle.y,
     far,farHeight))return false;
   if(assessFriendlyLane(from,clearance.muzzle.y,far,farHeight,
     friends).blocker==='friendly')return false;
   return assessFireLane(from,clearance.muzzle.y,target.p,height,
      world.cover,world.walls,s.doors,friends).blocker==='clear';
 };
 const correction=choosePhysicalCorrection(a.p,aimYaw,kind,
   clearBody,legalShot,true);
 if(!correction)return false;
 commitClearanceStep(s,a,correction,target.id,kind==='posture');
 return true;
}
function commitClearanceStep(s:Session,a:TeamActor,
 correction:NonNullable<ReturnType<typeof choosePhysicalCorrection>>,
 contactId:string|null,posture:boolean):void{
 const next=correction.point;
 a.fireRetreatTarget=next;
 a.fireRetreatReason=correction.kind;
 a.fireRetreatPosture=posture;
 a.fireRetreatWatch=null;
 // A correction belongs only to the authored node and confirmed contact
 // that justified it; no per-tick target searches or plan-array signatures.
 a.fireRetreatPlanId=a.plan[0]?.id??null;
 a.fireRetreatPlanKind=a.plan[0]?.kind??null;
 a.fireRetreatPlanPoint=a.plan[0]?{...a.plan[0].p}:null;
 a.fireRetreatContactId=contactId;
 // A few units of foot correction must not inherit the full duration
 // of an emergency 28-unit sidestep; preserve a deterministic upper bound.
 const correctionLength=d(a.p,next);
 a.fireRetreatUntil=s.seconds+Math.max(.55,Math.min(1.25,
   correctionLength/30+.50));
 a.lastFireRetreatAt=s.seconds;
 a.nav=[];a.retryRouteAt=0;
}
/** Suppression is an authored area instruction: deliberate misses consume
 * real ammunition and can unsettle defenders, but never inflict an
 * omniscient hit on an unseen actor. */
/** World coordinates from the actor's own recent sight record, never
 * an occluded actor position or somebody else's report. */
function hasRecentVisualNear(a:TeamActor,point:Pt,now:number):boolean{
 for(const id in a.awareness.contacts){
  const belief=a.awareness.contacts[id];
  if(belief.source==='visual'&&belief.lastSeenAt!==null&&
     now>=belief.lastSeenAt&&now-belief.lastSeenAt<=2&&d(belief.estimate,point)<=44)return true;
 }
 return false;
}
function solidBarrierBetween(s:Session,from:Pt,to:Pt):boolean{
 const ray={a:from,b:to};
 return sessionWorldGeometry(s).staticWallBlocksRay(ray)||doorBlocksSightRay(s.doors,ray);
}
const lastFirmTarget=new WeakMap<TeamActor,{id:string;at:number}>();
// Preserve area-fire pacing without exporting its extra wait to direct
// contact. The normal shot cooldown still gates all follow-ups and actions.
const nextAreaShotAt=new WeakMap<TeamActor,number>();
function fireAreaSuppression(s:Session,a:TeamActor,dt:number,point:Pt|null,
 condition:WeaponCondition,mods:WeaponHandlingModifiers,automatic=false,visualBacked=false){
  if(!point||a.fireCd>0||s.seconds<(nextAreaShotAt.get(a)??0))return;
  a.weaponYaw=approachAngle(a.weaponYaw,angle(a.p,point),dt*4.5*mods.turn);
  a.aim=Math.min(1,a.aim+dt*1.3);
  if(a.aim<(automatic?.48:.65)||Math.abs(angleDifference(a.weaponYaw,
    angle(a.p,point)))>.18)return;
  if(Math.abs(angleDifference(a.heading,a.weaponYaw))>.87){
    rotate(a,a.weaponYaw,dt,s,'combat');return;
  }
  const areaWorld=sessionWorldGeometry(s);
  const friends=collectFriendlySafetyBodies(a.side==='blue'?team(s):enemies(s),a);
  if(automatic&&assessFriendlyLane(a.p,14,point,14,friends).blocker==='friendly')return;
  const profile=BALLISTICS[a.weapon],range=d(a.p,point);
  const spread=shotDispersionCone(a,'ads',range,a.velocity>10,mods,
    WEAPONS[a.weapon].optimalRange,profile,condition)*.9;
  const proposedYaw=shotYaw(a.weaponYaw,spread,random(s),random(s));
  const clearance=weaponClearance({x:a.p.x,z:a.p.y,
    heading:a.heading,weaponYaw:proposedYaw,shoulderOffset:a.aimSideOffset??0,sampleEjection:true,
    weapon:a.weapon,weaponConfiguration:a.weaponConfiguration,equipment:a.equipment,aim:a.aim,posture:a.posture,coverStanceDrop:a.coverStanceDrop??0,
    velocity:a.velocity,recoil:a.recoil},s.doors,areaWorld.cover,areaWorld.walls);
  if(clearance.blocked)return;
  const muzzle=clearance.muzzle;
  const yaw=muzzle.yaw;
  const from={x:muzzle.x,y:muzzle.z};
  if(hardWindowCoveringsBlockRay(s,a.p,from,muzzle.y))return;
  const far=muzzleEndpoint(from,yaw,Math.max(40,d(from,point)));
  if(observedCivilianFireLane(s,a,from,muzzle.y,far,14)){
    civilianShotWithheld(s,a);return;
  }
  if(assessFriendlyLane(from,muzzle.y,far,14,friends).blocker==='friendly')return;
  // An automatic area response may strike a solid surface rather than
  // freeze. Stop at that first game collider: this is not a hidden shot.
  const impact=strikeSurface(from,far,s,muzzle.y,14,
    automatic?0:WEAPONS[a.weapon].penetration,true);
  if(automatic&&!visualBacked&&impact.stoppedHit&&
     ['wall','door'].includes(impact.stoppedHit.surfaceRef?.kind??''))return;
  const impactHeight=automatic?(impact.stoppedHit?.height??14):14;
  const victim=firstCivilianAlongRay(from,yaw,
    d(from,impact.end),s.civilians,{
      muzzleHeight:muzzle.y,farHeight:impactHeight,farDistance:d(from,automatic?impact.end:far)
    });
  const fraction=victim?Math.min(1,victim.along/Math.max(1,d(from,far))):1;
  const reachedPanes=impact.paneHits.filter(index=>{
    const pane=s.windows[index];
    if(!pane)return false;
    const at=segmentImpact(from,far,windowPaneSegment(pane));
    return at!==null&&at<=fraction+.0001;
  });
  const glassDamage=glassImpactDamage(a.weapon);
  damageStruckCoverings(s,impact.coveringHits,glassDamage,fraction);
  shatterStruckWindows(s,reachedPanes,glassDamage);
  shatterStruckDoorGlass(s,impact.glassDoorHits,fraction,glassDamage);
  damageStruckCover(s,impact.coverHits,WEAPONS[a.weapon].damage*.36,fraction,a.id);
  const materialImpacts=emitMaterialEvents(s,from,far,impact.materialHits,fraction,a.weapon==='shotgun'?'shotgun':undefined);
  const ignitionEvidence=captureIgnitionEvidence(a,d(a.p,point),a.velocity>10,false);
  a.fireCd=WEAPONS[a.weapon].interval;
  nextAreaShotAt.set(a,s.seconds+a.fireCd*1.6);
  a.magazine--;a.shots++;a.lastShotAt=s.seconds;a.burstCount=0;
  if(a.side==='blue')refreshCarriedBurden(a);
  const control=shotControlImpulse(a,'area',profile,mods.recoilKick,false);
  a.recoil=control.recoil;a.stability=control.stability;
  const shotId=s.nextShotId++;
  const hit=!!victim;
  const end=victim?clone(victim.actor.p):impact.end;
  const surface=hit?'blood' as const:impact.surface;
  const height=hit?20:impact.stoppedHit?.height??(impact.surface==='dust'?1:14);
  const before=victim?.actor.health??0;
  const after=hit?Math.max(0,before-1):0;
  s.shots.push({id:shotId,shooterId:a.id,
    targetId:victim?.actor.id??null,start:from,end,age:0,hit,
    side:a.side,weapon:a.weapon,shotYaw:yaw,mode:'ads',spread,ignitionEvidence,muzzleHeight:muzzle.y,
    impactHeight:height,firedAt:s.seconds,
    healthBefore:before,healthAfter:after,down:hit&&after<=0,
    surface,...metalImpactNormal(surface,!hit?impact.stoppedHit?.surfaceRef:undefined),...(!hit&&impact.stoppedHit?.surfaceRef?.kind==='cover'?{impactFixture:s.coverState[impact.stoppedHit.surfaceRef.index]?.fixture}:{}),...(materialImpacts?.length?{materialImpacts}:{})});
  retainImpactMark(s,{id:s.nextEffectId++,p:clone(end),
    surface,height,age:0,shotId,surfaceRef:hit?undefined:impact.stoppedHit?.surfaceRef,
    ...(a.weapon==='shotgun'?{impactArt:'shotgun' as const}:{}),
    ...(surface==='blood'?{bloodKind:'splat' as const,bloodAmount:1}:{})},sessionWorldGeometry(s).walls);
  if(victim){
    const harm=applyCivilianBulletHit(victim.actor,s.seconds,shotId);
    recordCivilianHarm(s.civilianHarmEvents,{
      id:shotId,shotId,at:s.seconds,victimId:victim.actor.id,
      actorId:a.id,sourceSide:a.side,before:harm.before,
      after:harm.after,severity:harm.down?'incapacitated':'injured',
      p:clone(victim.actor.p)
    });
  }

  if(s.manualCloseout&&a.side==='blue'&&civilianNearMiss(from,end,muzzle.y,height,s.civilians,victim?.actor.id,
    (from,to)=>sweptBodyClear(from,to,s.doors,1,sessionWorldGeometry(s))))
    (s.civilianNearMissShotIds??(s.civilianNearMissShotIds=[])).push(shotId);
  emitSpentCasing(s,a,shotId,muzzle);
  s.sparks.push({p:clone(a.p),side:a.side,age:0});
  hear(s,a.p,WEAPONS[a.weapon].noise*mods.noise,'gunshot');
  battleEvent(s,'shot',a,a.p,a.name+' SUPPRESSING AREA');
  for(const e of a.side==='blue'?enemies(s):team(s)){
    if(e.health<=0)continue;
    if(automatic){
      // An impact can create pressure on the shooter's side, never beyond the stop.
      if(impact.stoppedHit&&(e.p.x-end.x)*(far.x-from.x)+(e.p.y-end.y)*(far.y-from.y)>=0)continue;
      if(shotPressureAtActor(from,end,e.p,false,(start,body)=>
        assessFireLane(impact.stoppedHit?from:start,14,body,effectiveAimHeight(e),[],areaWorld.walls,s.doors).blocker==='clear'&&
        !hardWindowCoveringsBlockRay(s,impact.stoppedHit?from:start,body,14,effectiveAimHeight(e)))==='none')continue;
    }else if(d(e.p,impact.end)>50||areaWorld.walls.some(w=>segmentsCross({a:impact.end,b:e.p},w)))continue;
    e.suppression=Math.min(1,e.suppression+.16);
    e.morale=Math.max(0,e.morale-.025);
  }
}
/** A3.3 shared-height team fire: the lead voluntarily crouches only if
 * an already-acquired rear contact has a safe *actual muzzle* over their
 * crouched helmet. Never changes the teammate or authored orders.
 * The motor/footstep system still owns every physical stance transition.
 */
function updateContextualCrouch(s:Session,a:TeamActor):void{
 if(a.side!=='blue')return;
 const busy=a.health<=0||a.surrendered||a.velocity>3||
   a.traversal!==null||a.squeeze||a.reload>0||
   !!a.treatmentActive||!!a.carryingId||
   a.plan.some(n=>n.kind==='move'||n.kind==='door'||n.kind==='tool'||
     n.kind==='treat'||n.kind==='flash'||n.entryDoorId!==undefined)||
   a.aim>.26||a.pace==='run';
 const automatic=a.autoCrouchOriginal==='stand';
 if(a.postureWasAuthored||busy){
  if(automatic){a.posture='stand';a.autoCrouchOriginal=null;}
  a.autoCrouchUntil=0;return;
 }
 if(!canContextuallyCrouch({
  stationary:true,busy:false,authoredPosture:!!a.postureWasAuthored,
  posture:a.posture,originallyAutomatic:automatic
 }))return;
 // Existing lease prevents permanent polling and frequent stance toggles.
 if(s.seconds-(a.lastAutoCrouchProbeAt??-100)<.18)return;
 a.lastAutoCrouchProbeAt=s.seconds;
 let helpful=false;
 const world=sessionWorldGeometry(s);
 const allies=team(s);
 for(const rear of allies){
  if(rear===a||rear.health<=0||rear.aim<.16||
     rear.velocity>10||rear.firePolicy==='hold'||!rear.targetId)
   continue;
  const target=s.operators.find(o=>o.id===rear.targetId&&
    o.side!==a.side&&o.health>0);
  if(!target||!inSight(rear,target,s)||
    !validRearStack({...rear.p,heading:rear.heading},a.p,target.p))
   continue;
  const clearance=weaponClearance({x:rear.p.x,z:rear.p.y,
    heading:rear.heading,weaponYaw:rear.weaponYaw,
    shoulderOffset:rear.aimSideOffset??0,
    weapon:rear.weapon,weaponConfiguration:rear.weaponConfiguration,
    equipment:rear.equipment,aim:rear.aim,posture:rear.posture,
    velocity:rear.velocity,recoil:rear.recoil,
    threatRange:d(rear.p,target.p)},s.doors,world.cover,world.walls);
  if(clearance.blocked)continue;
  const origin={x:clearance.muzzle.x,y:clearance.muzzle.z},
    targetHeight=effectiveAimHeight(target);
  const frontBody={...a.p,posture:'stand' as const},
    crouchedBody={...a.p,posture:'crouch' as const};
  if(assessFriendlyLane(origin,clearance.muzzle.y,
       target.p,targetHeight,[frontBody]).blocker!=='friendly'||
     assessFriendlyLane(origin,clearance.muzzle.y,
       target.p,targetHeight,[crouchedBody]).blocker!=='clear')
    continue;
  // Confirm the same benefit on the REAL outgoing barrel line. The
  // near-target line alone may point slightly away from a shifted muzzle.
  const outgoing=muzzleEndpoint(origin,clearance.muzzle.yaw,
    Math.max(170,d(origin,target.p)+38));
  const farHeight=clearance.muzzle.y+(targetHeight-clearance.muzzle.y)*
    d(origin,outgoing)/Math.max(1,d(origin,target.p));
  if(assessFriendlyLane(origin,clearance.muzzle.y,outgoing,farHeight,
       [frontBody]).blocker!=='friendly'||
     assessFriendlyLane(origin,clearance.muzzle.y,outgoing,farHeight,
       [crouchedBody]).blocker!=='clear')
    continue;
  const remaining=collectFriendlySafetyBodies(allies,a,rear);
  if(assessFriendlyLane(origin,clearance.muzzle.y,target.p,
      targetHeight,remaining).blocker==='friendly')continue;
  if(assessFriendlyLane(origin,clearance.muzzle.y,outgoing,farHeight,
      remaining).blocker==='friendly')continue;
  if(assessFireLane(origin,clearance.muzzle.y,target.p,targetHeight,
      world.cover,world.walls,s.doors,remaining).blocker!=='clear')
    continue;
  if(observedCivilianFireLane(s,rear,origin,clearance.muzzle.y,
      target.p,targetHeight))continue;
  helpful=true;break;
 }
 const lease=contextualCrouchRecovery({
  autoUntil:a.autoCrouchUntil??0,now:s.seconds,
  authored:!!a.postureWasAuthored,busy,advantage:helpful
 });
 a.autoCrouchUntil=lease.until;
 if(lease.crouch){
  if(!automatic)a.autoCrouchOriginal='stand';
  a.posture='crouch';
 }else if(automatic){
  a.posture='stand';a.autoCrouchOriginal=null;
 }
}
/** Move the avatar, not just the render rig, when a stationary authored
 * WATCH needs a tuck. This only judges carry clearance, never a shot lane. */
const watchCarryBearing=(heading:number,watch:number)=>
 heading+Math.max(-.45,Math.min(.45,angleDifference(heading,watch)));
const checkedWatchStep=new WeakMap<TeamActor,{watch:TeamActor['aimInstruction'];at:Pt}>();
function tryWatchClearanceStep(s:Session,a:TeamActor):void{
 const watch=a.aimInstruction,point=watch?.point;
 if(!s.started||a.side!=='blue'||a.health<=0||a.surrendered||!point||
    watch.mode!=='track'||watch.source||a.plan.length||a.targetId!=null||
    a.firePolicy==='suppress'||a.velocity>2||a.fireRetreatTarget||
    s.seconds-a.lastFireRetreatAt<1.05||physicalFacingBusy(a)||
    a.traversalPending||a.carryingId||a.carriedById||a.secondaryReload||hasGroundedPrimary(a)||
    a.flashUntil>s.seconds||(a.doorStunUntil??0)>s.seconds||a.pace==='run'||
    a.secondarySwitch&&(a.secondarySwitch.active!=='primary'||
      a.secondarySwitch.desired!=='primary'||a.secondarySwitch.fraction>0))return;
 const settled=watchCarryBearing(a.heading,angle(a.p,point));
 if(Math.abs(angleDifference(a.weaponYaw,settled))>.12)return;
 const prior=checkedWatchStep.get(a);
 if(prior?.watch===watch&&d(prior.at,a.p)<12)return;
 checkedWatchStep.set(a,{watch,at:{...a.p}});
 const world=sessionWorldGeometry(s);
 const probe=(at:Pt,friends:ReturnType<typeof safetyBodyFor>[]=[],
              yaw=a.weaponYaw)=>weaponClearance({
  x:at.x,z:at.y,heading:a.heading,weaponYaw:yaw,
  shoulderOffset:a.aimSideOffset??0,weapon:a.weapon,weaponConfiguration:a.weaponConfiguration,
  equipment:a.equipment,aim:0,posture:a.posture,coverStanceDrop:a.coverStanceDrop??0,
  velocity:0,recoil:a.recoil,handlingIntent:'look'
 },s.doors,world.cover,world.walls,friends);
 if(probe(a.p).carryOverride!=='short')return;
 const people=s.operators.filter(other=>other!==a&&other.health>0).map(other=>other.p)
  .concat(s.civilians.filter(person=>person.health>0).map(person=>person.p));
 const friends=collectFriendlySafetyBodies(team(s),a);
 const clearCarry=(at:Pt)=>{
  const fit=probe(at,friends,watchCarryBearing(a.heading,angle(at,point)));
  return !fit.blocked&&fit.carryOverride!=='short';
 };
 const correction=choosePhysicalCorrection(a.p,a.heading,'watch',next=>
  correctionStaysOnDoorSide(a.p,next,s.doors)&&
  sweptBodyClear(a.p,next,s.doors,OPERATOR_RADIUS,world)&&
  correctionHasBodySpace(a.p,next,people),next=>{
  // The transient waypoint settles within .9 units. Require clearance
  // there as well as at the exact point so the last step isn't cosmetic.
  const fraction=1-.9/d(a.p,next);
  const landing={x:a.p.x+(next.x-a.p.x)*fraction,y:a.p.y+(next.y-a.p.y)*fraction};
  return clearCarry(landing)&&clearCarry(next);
 });
 if(correction){
  commitClearanceStep(s,a,correction,null,true);
  a.fireRetreatWatch=watch;
 }
}
/** A3.2: an authored LOOK/WATCH can physically sight down an empty
 * sector without inventing a hostile contact or granting shot permission.
 * The same shoulder candidate limits and real environment are used as
 * combat; this is only a passive ready posture until a target is acquired.
 */
function updatePassiveWatchMicroAim(s:Session,a:TeamActor):void{
 const watch=a.aimInstruction;
 if(a.side!=='blue'||a.health<=0||!watch||watch.source==='stack'||
    a.targetId!==null&&a.aim>.20||a.velocity>=10||
    a.reload>0||!!a.traversal||a.squeeze||a.pace==='run'||
    a.treatmentActive||a.carryingId!==null||
    ['door','tool','treat','reload','flash'].includes(a.plan[0]?.kind??''))
   return;
 if(s.seconds-(a.lastAimSideProbeAt??-100)<.16)return;
 a.lastAimSideProbeAt=s.seconds;
 const yaw=watch.mode==='fixed'&&watch.angle!==undefined?
    watch.angle:watch.point?
    angle(a.p,watch.point):a.weaponYaw;
 const friends=collectFriendlySafetyBodies(team(s),a);
 if(!friends.length){a.aimSideTarget=0;return;}
 const world=sessionWorldGeometry(s);
 const clear=(offset:number)=>{
  const candidate=weaponClearance({x:a.p.x,z:a.p.y,
    heading:a.heading,weaponYaw:yaw,shoulderOffset:offset,
    weapon:a.weapon,weaponConfiguration:a.weaponConfiguration,
    equipment:a.equipment,aim:a.aim,posture:a.posture,coverStanceDrop:a.coverStanceDrop??0,
    velocity:a.velocity,recoil:a.recoil},
   s.doors,world.cover,world.walls,friends);
  if(candidate.blocked)return false;
  const from={x:candidate.muzzle.x,y:candidate.muzzle.z};
  const far=muzzleEndpoint(from,candidate.muzzle.yaw,155);
  return assessFriendlyLane(from,candidate.muzzle.y,far,candidate.muzzle.y,
    friends).blocker==='clear'&&
   assessFireLane(from,candidate.muzzle.y,far,candidate.muzzle.y,
    world.cover,world.walls,s.doors,friends).blocker==='clear';
 };
 a.aimSideTarget=clear(0)?0:
   chooseMicroAimOffset(a.aimSideOffset??0,clear).offset;
}
/** WATCH steers the held pose, not the feet. The one body-turn owner
 * remains authoritative: collision/contact may take it for this tick.
 * Bound the torso/weapon lead and never touch active acquisition or fire. */
function passiveWatchBearing(s:Session,a:TeamActor):number|null{
 if(a.aimInstruction?.mode!=='track'||a.aimInstruction.source==='stack'||
    physicalFacingBusy(a)||facingOwner(a)==='physical'||facingOwner(a)==='danger')return null;
 const watch=authoredAttentionHeading(s,a);
 if(watch===null)return null;
 return watchCarryBearing(a.heading,watch);
}
function settlePassiveBearing(s:Session,a:TeamActor,dt:number,
 fallback=a.heading,rate=a.velocity>3?14:11):void{
 const watch=passiveWatchBearing(s,a);
 a.weaponYaw=approachAngle(a.weaponYaw,watch??fallback,
   dt*(watch===null?rate:a.velocity>3?14:11));
}
/** Passive readiness remains useful under HOLD/RETURN orders; shot policy
 * stays authoritative and never grants a target or actual fire permission. */
function settlePassiveAim(s:Session,a:TeamActor,dt:number):void{
 const watch=a.aimInstruction;
 const npcHeading=a.side==='red'?npcAttentionHeading(s,a):null;
 const focus=npcHeading===null?null:settledAttention(a,npcHeading,npcHeading);
 const urgency=focus??fireUrgency({
  confirmed:false,
  suspicious:a.suspicion.stage==='curious'||
    a.suspicion.stage==='suspicious'||
    a.suspicion.stage==='alerted'||
    a.alert==='investigating'&&!!a.contact,
  authored:!!watch&&watch.source!=='stack',
  lookOrder:a.plan[0]?.kind==='look',
  aimMode:watch?.mode
 });
 const ready=passiveAimReadiness(urgency),step=dt*
   (urgency==='suspect'?1.8:urgency==='watch'?1.2:.90);
 a.aim+=Math.max(-step,Math.min(step,ready-a.aim));
}
function fire(s:Session,a:TeamActor,dt:number){
  const status=(label:string,detail?:string)=>{if(a.side==='blue'){
    const old=a.engagementStatus;
    if(old&&old.label===label&&old.detail===detail)old.at=s.seconds;
    else a.engagementStatus={at:s.seconds,label,...(detail?{detail}:{})};
  }};
  status(a.health<=0?'DOWN':a.firePolicy==='hold'?'HOLD FIRE':
    a.secondaryReload||a.reload>0?'RELOADING':
    a.carryingId||a.transportContact||a.treatmentActive?'HANDS OCCUPIED':
    a.traversal||a.squeeze?'MOVEMENT RESTRICTED':
    a.pace==='run'?'RUNNING':a.flashUntil>s.seconds?'DISORIENTED':
    a.aimInstruction?'WATCHING':'SCANNING');
  // Interrupted authored pistol reloads cannot resume when their order
  // was canceled or a new plan replaced it; completed insertion is final.
  // The explicit live reload button and an empty-gun emergency share one
  // fixed-step timer (orderId=0). They are not authored plan mutations.
  if(a.secondaryReload?.orderId===0){
    const kit=a.equipment?.secondary;
    if(!activeCombatant(a)||a.traversal||a.squeeze||
       a.carryingId||a.treatmentActive||a.pace==='run'||
       a.plan[0]?.kind==='door'||a.plan[0]?.kind==='treat'||
       !kit?.weapon||a.secondarySwitch?.active!=='secondary'||
       a.secondarySwitch.fraction<1){
      a.secondaryReload=null;return;
    }
    const progress=advanceTimedSecondaryReload(kit,a.secondaryReload,dt);
    if(progress.ok&&!commitSecondaryReloadStep(s,a,progress)){
     a.secondaryReload=null;notify(s,a.name+' PISTOL RELOAD INTERRUPTED');return;
    }
    a.secondaryReload=progress.state;
    if(!progress.ok)notify(s,a.name+' PISTOL RELOAD INTERRUPTED');
    else if(progress.done)notify(s,a.name+' PISTOL RELOADED');
    a.aimSideTarget=0;return;
  }
  if(a.secondaryReload&&(a.plan[0]?.kind!=='reload'||
      a.plan[0].id!==a.secondaryReload.orderId))a.secondaryReload=null;
  if(!a.carryingId&&a.plan[0]?.kind==='evacuate'&&a.plan[0].transportArmed){a.aim=0;return;}
  const armedTransport=!!a.carryingId&&[...s.operators,...s.civilians].some(p=>p.id===a.carryingId&&p.carriedById===a.id&&p.transportMode==='drag')&&a.transportArmed===true&&a.secondarySwitch?.active==='secondary'&&a.secondarySwitch.desired==='secondary'&&a.secondarySwitch.fraction>=1&&!!a.equipment?.secondary?.weapon;
  if(a.transportContact||a.carryingId&&!armedTransport){a.aim=0;a.aimSideTarget=0;return;}
  if(a.retentionHolstering){a.aim=0;return;}
  if(a.primaryPlacement&&(a.primaryPlacement.kind==='place'||a.primaryPlacement.kind==='retrieve'||((a.primaryPlacement.kind==='placed'||a.primaryPlacement.kind==='retrieved')&&a.primaryPlacement.point&&a.primaryPlacement.elapsed<.48))&&a.reload<=0){a.aim=0;return;}
  if(retentionBusy(a)&&a.reload<=0&&!armedTransport){a.aim=0;a.aimSideTarget=0;return;}
  // An undone/canceled order does not leave the operator permanently
  // half-drawn or lock the primary once a pistol is unissued.
  const switchOrder=a.plan[0];
  const primaryAvailable=hasIssuedPrimary(a.equipment);
  if(a.secondarySwitch&&switchOrder?.kind!=='switch-weapon'&&
     a.suspectEscapeMode!=='secondary'){
    // For simulated patrol incidents only: known active danger can request
    // the same timed draw used by the explicit UI. No authored plan injection,
    // blind target acquisition or bypass of firing/physical safety gates.
    const canDraw=s.manualCloseout&&a.side==='blue'&&!primaryAvailable&&
      a.secondarySwitch.active==='holstered'&&!!a.equipment?.secondary?.weapon&&
      (a.firePolicy==='return'||a.firePolicy==='engage')&&activeCombatant(a)&&
      !a.traversal&&!a.traversalPending&&!a.squeeze&&!a.treatmentActive&&a.reload<=0&&
      !a.secondaryReload&&a.pace!=='run'&&a.flashUntil<=s.seconds&&
      (a.doorStunUntil??0)<=s.seconds&&shieldAllowsTask(a.shieldState,'sidearm')&&
      (!switchOrder||['move','look','wait','sync'].includes(switchOrder.kind)||switchOrder.interaction==='challenge-suspect');
    const incident=canDraw&&enemies(s).some(e=>activeCombatant(e)&&
      inSight(a,e,s)&&(a.firePolicy==='engage'||defensiveContactEvidence(s.seconds,a,e)));
    if(incident){
      const request=requestSecondarySwitch(a.secondarySwitch,'secondary',a.equipment?.secondary,true,false);
      if(request.accepted)a.secondarySwitch=advanceSecondarySwitch(request.state,dt,a.equipment?.secondary,true,false);
      a.aim=0;a.targetId=null;
      if(a.secondarySwitch.active==='secondary')notify(s,a.name+' DREW SIDEARM');
    }else a.secondarySwitch=advanceInterruptedSecondarySwitch(a.secondarySwitch,dt,
      a.equipment?.secondary,a.health>0&&!a.surrendered,primaryAvailable);
  }
  const sidearmKit=(a.side==='blue'||
    (a.side==='red'&&a.suspectRearmedSecondary===true))&&
    a.secondarySwitch?.active==='secondary'&&
    a.secondarySwitch.desired==='secondary'&&
    a.secondarySwitch.fraction>=1?
    a.equipment?.secondary:undefined;
  const sidearm=!!sidearmKit?.weapon;
   if(!hasIssuedPrimary(a.equipment)&&!sidearm){status(a.secondarySwitch?.desired==='secondary'?'DRAWING':a.equipment?.secondary?.weapon?'HOLSTERED':'UNARMED');a.aim=0;a.aimSideTarget=0;return;}
  if(a.plan[0]?.interaction==='shield-control'||!shieldAllowsTask(a.shieldState,sidearm?'sidearm':'primary')){a.aim=0;a.aimSideTarget=0;return;}
  if(hasGroundedPrimary(a)&&!sidearm){status('WEAPON GROUNDED');a.aim=0;a.aimSideTarget=0;return;}
  // During any incomplete transfer, never fire an invisible rifle or an
  // unheld pistol. A completed draw now follows the SAME firing pipeline.
  if(((a.secondarySwitch?.fraction??0)>0||
      a.secondarySwitch?.desired==='secondary')&&!sidearm){
    a.aimSideTarget=0;a.burstCount=0;return;
  }
  if(sidearm){
    a.aimSideTarget=0;a.aimSideOffset=0;
    if(a.secondaryReload)return;
    if(!sidearmKit?.loadedRounds){
       status('EMPTY');
      // Emergency auto-reload uses only real accessible issued spares.
      // A separately authored RELOAD still owns its own fixed-step timer.
      if(shieldAllowsTask(a.shieldState,'reload')&&a.plan[0]?.kind!=='reload'&&a.health>0&&!a.surrendered&&
         !a.traversal&&!a.squeeze&&!a.carryingId&&!a.treatmentActive&&
         a.pace!=='run'){
        const started=beginTimedSecondaryReload(sidearmKit,0,unifiedSecondaryAccess(a),handheldSidearmReloadScale(a));
        if(started.ok&&started.state){
          a.secondaryReload=started.state;
          notify(s,a.name+' EMERGENCY PISTOL RELOAD');
        }
      }
      return;
    }
  }
 updateContextualCrouch(s,a);
 // A3.2: only simulation time moves the tactical rifle accommodation.
 // Renderer/replay cannot initiate an offset or authorize a shot.
 if(!activeCombatant(a)||a.reload>0||a.traversal||a.squeeze||
    (a.firePolicy==='hold'||a.firePolicy==='suppress')&&
       (!a.aimInstruction||a.aimInstruction.source==='stack')||
    a.pace==='run'||a.plan[0]?.kind==='tool'||
    a.plan[0]?.kind==='treat'||a.plan[0]?.kind==='door')
   a.aimSideTarget=0;
 a.aimSideOffset=approachMicroAimOffset(
   a.aimSideOffset??0,a.aimSideTarget??0,dt);
 updatePassiveWatchMicroAim(s,a);
  if(!activeCombatant(a)){
    a.reload=0;a.reloadMode=null;a.aim=0;return;
  }
  // Reload independently of sprint/no-target exits. An empty gun begins
  // its emergency reload as soon as both hands are available.
  if(a.reload>0){advanceReload(s,a,dt);return;}
  if(!sidearm&&a.magazine<=0){
     status('EMPTY');
    if(a.reserve>0&&!a.traversal&&!a.squeeze&&!a.carryingId&&
       !a.treatmentActive&&a.plan[0]?.kind!=='treat')beginReload(s,a);
    return; // No shots, including after the last reserve magazine is spent.
  }
  // Encounter actors cannot fire during their first perceptual reaction.
  // Infinity means they have not yet received evidence of a threat.
  if(a.side==='red'&&(a.encounterReactionUntil??0)>s.seconds){
    if(npcAttentionHeading(s,a)!==null)settlePassiveAim(s,a,dt);
    else a.aim=Math.max(0,a.aim-dt*2);
    settlePassiveBearing(s,a,dt);return;
  }
  // Medical intervention occupies both hands; no free shots while treating.
  if(a.plan[0]?.kind==='treat'||a.treatmentActive){
    a.aim=Math.max(0,a.aim-dt*3);return;
  }
  // Hands are supporting a vault or window climb. Suppress firing until
  // the verified landing; otherwise muzzle traces would originate at floor
  // height while the body is airborne.
  if(a.traversal){a.aim=Math.max(0,a.aim-dt*3);return;}
  // Shoulder-first passage keeps the long weapon tucked until clear.
  if(a.squeeze){a.aim=Math.max(0,a.aim-dt*2);settlePassiveBearing(s,a,dt);return;}
  // Sprinting is a traversal decision, not free accurate fire on the move.
  if(a.pace==='run'||a.plan[0]?.moveMode==='sprint'){
    a.burstCount=0;
    a.aim=Math.max(0,a.aim-dt*2.2);
    settlePassiveBearing(s,a,dt);
    return;
  }
  const profile=sidearm?GLOCK_9MM_BALLISTICS:BALLISTICS[a.weapon];
  const baseMods=weaponHandlingModifiers(sidearm?undefined:a.weaponConfiguration);
  const mods=sidearm&&handheldLightHeld(a,s.seconds)?{...baseMods,acquisition:baseMods.acquisition*1.15,recovery:baseMods.recovery*.82,recoilKick:baseMods.recoilKick*1.10,stable:baseMods.stable*1.12}:baseMods;
  const condition=weaponControlCondition(a);
  const recovering=advanceWeaponControl(a,dt,profile,mods.recovery,condition);
  a.recoil=recovering.recoil;a.stability=recovering.stability;

  if(a.flashUntil>s.seconds){a.aim=0;return;}
  // R8B: tactical HOLD/WITHDRAW must actually cease shooting. These
  // decisions originate in direct observations, not remembered targets.
  const doorReaction=a.side==='red'&&a.alert!=='retreat'&&
    (a.enemyDoorReaction?.until??0)>s.seconds?a.enemyDoorReaction:undefined;
  if(doorReaction?.kind==='brace'){a.aim=0;settlePassiveBearing(s,a,dt);return;}
  const doorArea=doorReaction?.kind==='area'&&
    hasRecentVisualNear(a,doorReaction.point,s.seconds)?doorReaction.point:null;
  if(a.side==='red'&&contactTactic(a.combatChoice,false).holdFire&&
     !(doorArea&&a.combatChoice==='hold')){
    if(npcAttentionHeading(s,a)!==null)settlePassiveAim(s,a,dt);
    else a.aim=Math.max(0,a.aim-dt*.25);
    settlePassiveBearing(s,a,dt);return;
  }
  if(a.side==='blue'){
    if(a.firePolicy==='hold'){
      a.targetId=null;a.burstCount=0;
      settlePassiveAim(s,a,dt);settlePassiveBearing(s,a,dt);tryWatchClearanceStep(s,a);return;
    }
    if(a.firePolicy==='suppress'){
      a.targetId=null;
      // Area suppression requires a long-gun plan. Never fall back to an
      // invisible primary or fabricate pistol suppressive fire.
      if(sidearm){settlePassiveAim(s,a,dt);settlePassiveBearing(s,a,dt);return;}
      fireAreaSuppression(s,a,dt,a.suppressPoint,condition,mods);return;
    }
  }
  const enemiesOf=a.side==='blue'?enemies(s):team(s);
  const visible:TeamActor[]=[];
  const attention=authoredAttentionHeading(s,a);
  const challenging=a.side==='blue'&&a.plan[0]?.interaction==='challenge-suspect';
  const defensive=a.side==='blue'&&a.firePolicy==='return';
  const confirmedPermission=(enemy:TeamActor)=>defensiveContactEvidence(s.seconds,a,enemy);
  let identifying=false,policyWithheld=false,sectorWithheld=false;
  const firm=lastFirmTarget.get(a);
  const brieflyLost=firm?.id===a.targetId&&s.seconds>=firm.at&&s.seconds-firm.at<=.28;
  let bridged:TeamActor|null=null;
   for(const enemy of enemiesOf){
    if(!activeCombatant(enemy))continue;
    const bearing=angle(a.p,enemy.p);
    const sectorAllowed=attention===null||Math.abs(angleDifference(attention,bearing))<AUTHORED_ATTENTION_SECTOR||
      a.side==='blue'&&a.firePolicy==='engage'&&
      closeAlignedEngage(d(a.p,enemy.p),a.weaponYaw,bearing,a.aim);
    const progress=a.awareness.visualProgress[enemy.id]??0;
    if(!sectorAllowed&&!defensive&&!challenging&&
       !(s.manualCloseout&&a.side==='blue'&&a.firePolicy==='engage'&&confirmedPermission(enemy))){
      if(a.side==='blue'&&confirmedSight(progress)&&inSight(a,enemy,s))sectorWithheld=true;
      continue;
    }
    if(!inSight(a,enemy,s)){
      // Bridge recognition flicker for one already engaged, personally
      // confirmed contact. Never bridge a wall, smoke, a turn away, or
      // loss of policy; ordinary shot preflight still runs below.
      if(sectorAllowed&&brieflyLost&&a.targetId===enemy.id&&
         (!defensive&&!challenging||a.firePolicy==='engage'||confirmedPermission(enemy))&&
         geometricallyVisible(a,enemy,s))bridged=enemy;
      else if(a.side==='blue'&&detectedSight(progress)&&personDetected?.(a,enemy,s))identifying=true;
      continue;
    }
    // ENGAGE explicitly opts into ordinary simulated contact engagement.
    // Only defensive policy (or legacy non-ENGAGE challenge) needs incident evidence.
    if((defensive||challenging&&a.firePolicy!=='engage')&&!confirmedPermission(enemy)){policyWithheld=true;continue;}
    visible.push(enemy);
  }
  if(bridged)visible.push(bridged);
  if(!visible.length){
     if(identifying)status('IDENTIFYING');
     else if(policyWithheld)status('FIRE WITHHELD','Current engagement policy is waiting for recognized incident evidence');
     else if(sectorWithheld)status('WATCH SECTOR');
     else if(a.targetId&&a.awareness.contacts[a.targetId]?.lastSeenAt!=null)status('CONTACT LOST');
   }
   // One obstructed sample must not reset the aim or the committed
  // cadence. Hold the last bearing without firing or tracking hidden motion;
  // real visible contacts always win and a visible resolution ends the lock.
  if(!visible.length&&brieflyLost&&!challenging&&!policyWithheld&&!sectorWithheld){
   const prior=enemiesOf.find(enemy=>enemy.id===a.targetId);
   if(prior&&(activeCombatant(prior)||
      !(inSight(a,prior,s)||observerBodyVisible(s,a,prior.p)))){
    status('CONTACT INTERRUPTED');return;
   }
  }
  // A spoken order retains presentation ownership without an eligible contact.
  // It cannot reimpose RETURN FIRE on an explicitly ENGAGE operator.
  if(challenging&&!visible.length){
    a.targetId=null;settlePassiveAim(s,a,dt);settlePassiveBearing(s,a,dt);return;
  }
  // A confirmed contact takes priority. Area cues don't change target
  // acquisition, fog, or the player's authored LOOK/WATCH and fire policy.
  if(!sidearm&&!visible.length&&!policyWithheld&&!sectorWithheld&&
     a.velocity<5&&!a.traversalPending&&!a.fireRetreatTarget&&
     (a.doorStunUntil??0)<=s.seconds&&
     !['door','tool','treat','reload','flash'].includes(a.plan[0]?.kind??'')&&
     (a.side==='blue'&&(a.firePolicy==='engage'||a.firePolicy==='return')||
      a.side==='red'&&!doorArea&&a.alert!=='retreat'&&!a.retreatPoint)){
    const accepts=(point:Pt)=>{
      if(attention!==null&&Math.abs(angleDifference(attention,angle(a.p,point)))>=
        AUTHORED_ATTENTION_SECTOR)return false;
      // A coarse cue can outlive a contact. For operators, withhold automatic
      // fire at an observed surrender or the visible body of a known contact.
      // A resolved actor behind a door or wall does not invalidate the cue.
      const resolvedCueRadius=56;
      return a.side!=='blue'||!enemiesOf.some(enemy=>!activeCombatant(enemy)&&
        d(enemy.p,point)<=resolvedCueRadius&&
        (enemy.health>0?inSight(a,enemy,s):
          a.awareness.contacts[enemy.id]?.lastSeenAt!=null&&observerBodyVisible(s,a,enemy.p)));
    };
    const area=a.side==='red'?defenderReactiveAreaResponse(a,s.seconds,accepts):
      reactiveAreaResponse(a.awareness,s.seconds,accepts,a.firePolicy==='engage');
    if(area){
      const visualBacked=area.cue.source==='remembered'||hasRecentVisualNear(a,area.cue.point,s.seconds);
      if(visualBacked||!solidBarrierBetween(s,a.p,area.cue.point)){
       a.targetId=null;
       const shots=a.shots;
       fireAreaSuppression(s,a,dt,area.cue.point,condition,mods,true,visualBacked);
       if(a.shots>shots)consumeReactiveAreaRound(a.awareness);
       status(a.shots>shots?'SUPPRESSING AREA':'REACTING TO CONTACT','Local evidence, not a confirmed target');
       return;
      }
    }
  }
  // Use the same area-fire path for red; an actual visual contact always
  // takes precedence. No hidden coordinates, new aim order or player policy.
  if(a.side==='red'&&!sidearm&&!visible.length&&a.velocity<5&&
     a.alert!=='retreat'&&!a.fireRetreatTarget&&
     (a.doorStunUntil??0)<=s.seconds&&!a.traversalPending){
    const estimate=doorArea??rememberedAreaResponse({awareness:a.awareness,now:s.seconds,
      exhaustedAt:a.suspicion?.searchExhaustedAt??-Infinity,personality:a.personality,
      identity:a.npcIdentity,morale:a.morale,suppression:a.suppression,
      activeRole:a.coordinationUntil>s.seconds?a.coordinationRole:null,
      ammunition:a.magazine,visible:false});
    if(estimate){a.targetId=null;fireAreaSuppression(s,a,dt,estimate,condition,mods,true,true);return;}
  }
  // Legacy FOCUS saves use ordinary acquisition rather than an
  // inaccessible exclusive lock after FOCUS is removed from the interface.
  // Acquisition tests the SAME actual muzzle origin, height and friendly
  // body trajectory as ignition. The candidate-facing preview is only a
  // feasibility test; shot-time still rechecks the true settled weapon yaw.
  const world=sessionWorldGeometry(s);
  const friends:ReturnType<typeof safetyBodyFor>[]=[];
  // With zero confirmed contacts target selection never tests a fire lane.
  // Avoid rebuilding allied safety volumes on every quiet/passive tick;
  // do not relax them for any actual engagement or shot.
  if(visible.length)for(const other of s.operators)
   if(other!==a&&other.health>0&&other.side===a.side)
    friends.push(safetyBodyFor(other));
  const target=selectFireableContact(a.p,visible,a.targetId,candidate=>{
    const clearance=weaponClearance({x:a.p.x,z:a.p.y,
      heading:a.heading,weaponYaw:angle(a.p,candidate.p),
      shoulderOffset:a.aimSideOffset??0,weapon:a.weapon,
      secondaryWeapon:sidearmKit?.weapon??undefined,
      weaponConfiguration:a.weaponConfiguration,
      equipment:a.equipment,aim:a.aim,posture:a.posture,coverStanceDrop:a.coverStanceDrop??0,
      velocity:a.velocity,recoil:a.recoil,threatRange:d(a.p,candidate.p)},
      s.doors,world.cover,world.walls);
    if(clearance.blocked)return false;
    const from={x:clearance.muzzle.x,y:clearance.muzzle.z};
    const h=aimHeight(candidate.posture==='crouch');
    if(hardWindowCoveringsBlockRay(s,a.p,from,clearance.muzzle.y))return false;
    if(observedCivilianFireLane(s,a,from,clearance.muzzle.y,
       candidate.p,h)){
      civilianShotWithheld(s,a);return false;
    }
    let lane=nearShotLane(from,clearance.muzzle.y,candidate.p,h,
      world.cover,world.walls,s.doors,friends);
    if(lane.blocker==='friendly')return false;
    if(lane.blocker==='clear'){
      if(!hardWindowCoveringsBlockRay(s,from,candidate.p,clearance.muzzle.y,h))return true;
      lane={blocker:'cover'};
    }
    if(lane.blocker!=='cover')return false;
    const preview=strikeSurface(from,candidate.p,s,
      clearance.muzzle.y,h,
      (sidearm?GLOCK_9MM_WEAPON:WEAPONS[a.weapon]).penetration);
    return fireLaneReachable(lane,preview,candidate.p);
  });
  if(!target){
    // The visible roster is already computed: losing the confirmed
    // contact ends an optional footstep without another LOS scan.
    if(a.fireRetreatTarget&&!a.fireRetreatWatch)cancelFireCorrection(a);
    a.aimSideTarget=0;
    a.targetId=null;a.burstCount=0;a.lastPostureStepContactId=undefined;
    // LOOK/WATCH/suspicion prepare the actual rifle even if no enemy can
    // currently be seen. They never fabricate or authorize a shot.
    settlePassiveAim(s,a,dt);
    const canPreferClearLook=a.velocity<6&&!a.aimInstruction&&
      a.side==='blue'&&!a.traversal&&!a.squeeze&&
      !['look','door','tool','treat','reload','flash'].includes(
        a.plan[0]?.kind??'');
    if(canPreferClearLook&&s.seconds-(a.lastClearLookProbeAt??-10)>.48){
      a.lastClearLookProbeAt=s.seconds;
      const probe=(yaw:number)=>weaponClearance({
        x:a.p.x,z:a.p.y,heading:a.heading,weaponYaw:yaw,
        weapon:a.weapon,secondaryWeapon:sidearmKit?.weapon??undefined,
        weaponConfiguration:a.weaponConfiguration,
        equipment:a.equipment,aim:0,posture:a.posture,coverStanceDrop:a.coverStanceDrop??0,
        velocity:0,recoil:0
      },s.doors,sessionWorldGeometry(s).cover,sessionWorldGeometry(s).walls);
      const blocked=probe(a.heading).obstruction;
      a.clearLookBearing=null;
      if(blocked){
        // Only a 20-degree unobstructed alternative is considered.
        // The real muzzle, not a head-only illusion, selects the bearing.
        for(const delta of [-.16,.16,-.34,.34]){
          const clearance=probe(a.heading+delta);
          if(!clearance.obstruction&&!clearance.blocked){
            a.clearLookBearing=a.heading+delta;break;
          }
        }
      }
    }
    const alternate=canPreferClearLook&&
      a.clearLookBearing!==null&&a.clearLookBearing!==undefined&&
      Math.abs(angleDifference(a.heading,a.clearLookBearing))<.38?
      a.clearLookBearing:a.heading;
    settlePassiveBearing(s,a,dt,alternate,profile.turnSpeed*mods.turn);
    tryWatchClearanceStep(s,a);
    return;
  }
  if(target!==bridged){
   if(firm?.id===target.id)firm.at=s.seconds;
   else lastFirmTarget.set(a,{id:target.id,at:s.seconds});
  }
  status('AIMING');
  // A different confirmed target takes priority over an old footstep.
  if(correctionContactChanged(a,target.id))cancelFireCorrection(a);
  // A3.2: only a confirmed visible contact may trigger a bounded physical
  // shoulder shift. Candidate shot lines use the SAME muzzle+IK fit as live
  // ignition and preserve the independent civilian and teammate vetoes.
  let centeredFireableThisTick=false;
  const microAllowed=a.side==='blue'&&!sidearm&&allowMicroAim({
    moving:a.velocity,busy:!!a.traversal||a.squeeze||a.reload>0||
      !!a.treatmentActive||a.carryingId!==null||
      ['door','tool','treat','reload','flash']
       .includes(a.plan[0]?.kind??''),
    fireAllowed:a.firePolicy==='engage'||
      a.firePolicy==='return'&&confirmedPermission(target),
    aiming:target.health>0,activeTarget:target.health>0
  });
  if(!microAllowed)a.aimSideTarget=0;
  else if(s.seconds-(a.lastAimSideProbeAt??-100)>=.16){
    a.lastAimSideProbeAt=s.seconds;
    const aimYaw=angle(a.p,target.p);
    const height=effectiveAimHeight(target);
    const canFireOffset=(offset:number)=>{
      const probe=weaponClearance({x:a.p.x,z:a.p.y,
        heading:a.heading,weaponYaw:aimYaw,shoulderOffset:offset,
        weapon:a.weapon,secondaryWeapon:sidearmKit?.weapon??undefined,
        weaponConfiguration:a.weaponConfiguration,
        equipment:a.equipment,aim:a.aim,posture:a.posture,coverStanceDrop:a.coverStanceDrop??0,
        velocity:a.velocity,recoil:a.recoil,threatRange:d(a.p,target.p)
       },s.doors,world.cover,world.walls,friends);
      if(probe.blocked)return false;
      const origin={x:probe.muzzle.x,y:probe.muzzle.z};
      const far=muzzleEndpoint(origin,probe.muzzle.yaw,
        Math.max(170,d(origin,target.p)+38));
      const farHeight=probe.muzzle.y+(height-probe.muzzle.y)*
        d(origin,far)/Math.max(1,d(origin,target.p));
      // A candidate must clear the actual outgoing barrel direction,
      // including a miss that continues beyond the intended target.
      if(observedCivilianFireLane(s,a,origin,probe.muzzle.y,
        far,farHeight))return false;
      if(assessFriendlyLane(origin,probe.muzzle.y,far,farHeight,
        friends).blocker==='friendly')return false;
      return assessFireLane(origin,probe.muzzle.y,target.p,height,
        world.cover,world.walls,s.doors,friends).blocker==='clear';
    };
    // A centered clear shot needs no contact correction. Otherwise keep
    // an already clear prior accommodation to prevent left-right flutter.
    // The deterministic candidate order can revisit centered offset 0.
    // A single call-local answer avoids repeating identical geometry and
    // known-civilian visibility probes within this same fixed tick.
    const centeredClear=canFireOffset(0);
    centeredFireableThisTick=centeredClear;
    a.aimSideTarget=centeredClear?0:
      chooseMicroAimOffset(a.aimSideOffset??0,
        offset=>offset===0?centeredClear:canFireOffset(offset)).offset;
  }
  // The target selector deliberately keeps tracking a lone visible target
  // even if their current firing lane is obstructed. That is correct
  // targeting behavior, but friendly sidestep must run *after* selection,
  // rather than only in the (often unreachable) no-target branch.
  // A proven centered same-snapshot far + near lane needs no redundant
  // friendly sidestep probe. Only skip when the actual shoulder is centered;
  // movement toward the target offset still requires a fresh live check.
  if(a.side==='blue'&&a.velocity<10&&!a.fireRetreatTarget&&friends.length&&
    !(centeredFireableThisTick&&(a.aimSideOffset??0)===0)){
    const preflight=weaponClearance({x:a.p.x,z:a.p.y,heading:a.heading,
      weaponYaw:angle(a.p,target.p),shoulderOffset:a.aimSideOffset??0,
      weapon:a.weapon,secondaryWeapon:sidearmKit?.weapon??undefined,
      weaponConfiguration:a.weaponConfiguration,equipment:a.equipment,
      aim:a.aim,posture:a.posture,coverStanceDrop:a.coverStanceDrop??0,velocity:a.velocity,recoil:a.recoil,
      threatRange:d(a.p,target.p)},s.doors,world.cover,world.walls,
      friends);
    if(preflight.blocked&&preflight.blocker==='friendly'){
      if(requestClearFireStep(s,a,target,'friendly'))return;
    }else if(!preflight.blocked){
      const from={x:preflight.muzzle.x,y:preflight.muzzle.z};
      const targetHeight=effectiveAimHeight(target);
      const lane=assessFireLane(from,preflight.muzzle.y,
        target.p,targetHeight,world.cover,world.walls,s.doors,friends);
      if(lane.blocker==='friendly'&&!observedCivilianFireLane(
         s,a,from,preflight.muzzle.y,target.p,targetHeight)){
        if(requestClearFireStep(s,a,target,'friendly'))return;
      }
    }
  }
  if(a.targetId!==target.id){
    a.targetId=target.id;a.burstCount=0;a.lastPostureStepContactId=undefined;
    // Real visual confirmation upgrades an existing LOOK/WATCH posture
    // without discarding its prior readiness. No hidden-intel head start.
    a.aim=contactAimOnAcquisition(a.aim);
    a.stability=Math.min(a.stability,.65);
  }
  // After a real flank hit, orient toward the attack before reacquiring an
  // unrelated old contact. A now-visible hostile in that sector still wins
  // through the normal target selector on the following ticks.
  const hitAge=s.seconds-a.lastHitAt;
  const hitFacing=a.side==='blue'&&hitAge>=.16&&hitAge<=1.20?
    incomingHitFacing(a.heading,a.lastHitYaw,hitAge,
      {busy:hitFacingInterrupted(a,s.seconds),retainAligned:true}):null;
  if(hitFacing!==null&&s.seconds-a.lastHitAt<.85&&
     Math.abs(angleDifference(hitFacing,angle(a.p,target.p)))>.75){
    a.weaponYaw=approachAngle(a.weaponYaw,hitFacing,dt*profile.turnSpeed*mods.turn);
    return;
  }
  const moving=a.velocity>10;
  const weapon=sidearm?GLOCK_9MM_WEAPON:WEAPONS[a.weapon];
  const range=d(a.p,target.p);
  const acquisition=acquisitionSeconds({
    base:weapon.acquisition,moving,condition,
    skillFactor:acquisitionSkillFactor(a.skills.handling),
    enemy:a.side==='red',range,attachmentFactor:sightAcquisitionScale(mods,range)*gameLaserAcquisitionScale(a,sidearm),
    cautious:a.personality==='cautious'
  });
  const urgency=fireUrgency({confirmed:true,suspicious:false});
  const desiredYaw=angle(a.p,target.p);
  const focus=settledAttention(a,a.side==='red'?npcAttentionHeading(s,a):attention,desiredYaw);
  const watchProximity=focus==='watch'?watchContactProximity(a,target.p):1;
  a.aim=Math.min(1,a.aim+dt/
    (acquisition*contactAcquisitionScale(urgency,focus,watchProximity)));
  a.weaponYaw=approachAngle(a.weaponYaw,desiredYaw,dt*profile.turnSpeed*mods.turn*
    contactTurnScale(urgency));
  if(a.fireCd>0)return;
  // A short-stock remains an *actual* shooting pose when its muzzle points
  // toward a confirmed threat, not just a blocked animation state.
  // A2.2: own the settled sight solution once for this synchronous shot
  // attempt. The resolver may reuse it only with exact matching inputs;
  // randomized projectile clearance remains separately authoritative.
  const shotPreflight=prepareShotSight({
    x:a.p.x,z:a.p.y,heading:a.heading,weaponYaw:a.weaponYaw,
    shoulderOffset:a.aimSideOffset??0,
    weapon:a.weapon,secondaryWeapon:sidearmKit?.weapon??undefined,
    weaponConfiguration:a.weaponConfiguration,
    equipment:a.equipment,aim:a.aim,posture:a.posture,velocity:a.velocity,
    recoil:a.recoil,threatRange:range,coverStanceDrop:a.coverStanceDrop??0
  },s.doors,world.cover,world.walls,friends);
  const muzzle=shotPreflight.clearance;
  const mode=urgentFireMode(readyMode(range,a.aim,sidearm?'smg':a.weapon),
    a.aim,muzzle,desiredYaw);
  const canImproveTuck=!sidearm&&!muzzle.blocked&&muzzle.carryOverride==='short'&&
    muzzle.compression>=.50&&a.aim>=.34&&
    Math.abs(angleDifference(desiredYaw,a.weaponYaw))<=.38;
  if(!mode){
    if(muzzle.blocked){
      a.burstCount=0;
      status('OBSTRUCTED · '+muzzle.blocker.toUpperCase());
      requestClearFireStep(s,a,target,muzzle.blocker==='friendly'?'friendly':'muzzle');
    }else if(canImproveTuck)requestClearFireStep(s,a,target,'posture');
    return;
  }
  if(Math.abs(angleDifference(a.heading,a.weaponYaw))>.87){
    rotate(a,a.weaponYaw,dt,s,'combat');return;
  }
  // Do not claim a sighted hit while the barrel is still turning past target.
  if(Math.abs(Math.atan2(Math.sin(desiredYaw-a.weaponYaw),
    Math.cos(desiredYaw-a.weaponYaw)))>.38)return;
  a.fireMode=mode;
  const shotsBefore=a.shots;
   commitShot(s,a,target,{mode,range,moving,mods,weapon,profile,condition,
    secondaryWeapon:sidearmKit?.weapon??undefined,
    preflight:shotPreflight});
   if(a.shots>shotsBefore){
    status('ENGAGING');
    // A clear shot is never held to seek a nicer stance. Only after the
    // normal shot was committed may a useful short adjustment be queued.
    if(canImproveTuck&&activeCombatant(target))requestClearFireStep(s,a,target,'posture');
   }
   else if(a.lastFireBlock!=='clear'){
    a.burstCount=0;
    status(a.lastFireBlock==='friendly'?'FIRE WITHHELD':'OBSTRUCTED · '+a.lastFireBlock.toUpperCase(),a.lastFireBlock==='friendly'?'Protected-person safety check withheld fire':undefined);
   }
}

 return {fire,requestClearFireStep};
}
