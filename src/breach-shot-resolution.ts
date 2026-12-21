import {actorActionOwner,hasArmedDrag} from './breach-action-handoff.ts';
import {resolveHandlingDecision} from './breach-handling-decision.ts';
import {coverRestAtShot,COVER_REST_SPREAD_REDUCTION} from './breach-cover-weapon-rest.ts';
import {recordReactiveArea} from './breach-reactive-area.ts';
import {captureIgnitionEvidence} from './breach-shot-evidence.ts';
import {roomAwareLighting} from './equipment-room-daylight.ts';
import {nightVisionLightingLevel,lowLightDispersion} from './equipment-sight-lighting.ts';
import {nvgOperational} from './equipment-night-vision.ts';
import {issuedNightVision} from './equipment-loadouts.ts';
import {refreshCarriedBurden} from './equipment-carried-burden.ts';
import {resolveShieldGameImpact} from './breach-shield-impact.ts';
import {hardWindowCoveringsBlockRay} from './breach-window-covering-optics.ts';
import {metalImpactNormal} from './breach-impact-surface.ts';
import {collectFriendlySafetyBodies} from './breach-friendly-safety-volume.ts';
import {sessionWorldGeometry} from './breach-world-context.ts';
/** Roadmap 2 / Stage 10: authoritative confirmed-target shot resolution.
 * Called only after live acquisition and ready-mode eligibility. Retains the
 * identical physical muzzle, safety tests, RNG ordering and casualty effects.
 */
import type {Session,TeamActor} from './breach-game.ts';
import type {CivilianActor} from './breach-civilian-types.ts';
import type {BattleEvent} from './breach-combat.ts';
import type {Pt} from './breach-core.ts';
import {WEAPONS} from './breach-combat.ts';
import type {GlockAppearanceId} from './weapons/geometry/glock-family-silhouettes.ts';
import {BALLISTICS,readyMode} from './breach-ballistics.ts';
import {weaponHandlingModifiers} from './equipment-weapon-handling.ts';
import type {createShotEnvironmentCommitter} from './breach-shot-environment.ts';
import {segmentImpact,strikeSurface} from './breach-ballistic-resolution.ts';
import {shotPressureAtActor,shotPressureAmount} from './breach-shot-pressure.ts';
import {length} from './breach-plan.ts';
import {injuryOf,woundSeverity,nearCover} from './breach-combat.ts';
import {effectiveAimHeight} from './breach-cover-height.ts';
import {assessFireLane,assessFriendlyLane,fireLaneReachable} from './breach-fire-safety.ts';
import {windowPaneSegment} from './breach-windows.ts';
import {firstCivilianAlongRay,applyCivilianBulletHit} from './breach-civilian-ballistics.ts';
import {recordCivilianHarm} from './breach-civilian-harm.ts';
import {civilianNearMiss} from './breach-civilian-fire-safety.ts';
import {sweptBodyClear} from './breach-navigation.ts';
import {shotControlImpulse,type WeaponCondition} from './breach-combat-handling.ts';
import {shotYaw,rayHitsActor,muzzleEndpoint} from './breach-ballistics.ts';
import {shotDispersionCone} from './breach-shot-ignition.ts';
import {weaponClearance} from './breach-weapon-clearance.ts';
import {matchingShotSight,nearShotLane,type ShotSightPreflight}
 from './breach-fire-preflight.ts';
import {compactSpreadScale,urgentFireMode} from './breach-fire-urgency.ts';
import {CADENCE_GROUP_WINDOW,firingRhythm,serviceRifleCadence} from './breach-firing-cadence.ts';
import {FAMILY_PARTS} from './equipment-weapon-families.ts';
import {resolveArmorImpact} from './equipment-armor.ts';
import {retainImpactMark,retainActorImpactArt} from './breach-impact-evidence-buffer.ts';
import {weaponImpactProfile} from './equipment-weapon-impact.ts';
import {glassImpactDamage} from './breach-glass-damage.ts';
import {emitSpentCasing} from './breach-casing-emission.ts';
import {wallSafeFall} from './breach-ground-geometry.ts';
import {activeCombatant} from './breach-suspect-operational-state.ts';
import {recordActualDown} from './breach-capture-vitals.ts';
import {chooseFall,hitRegion} from './breach-wounds.ts';
import {shadowHitAnatomy} from './breach-hit-anatomy.ts';
import {dropHandheldFlashlight} from './breach-handheld-flashlight.ts';
import {registerWound} from './breach-medical-wounds.ts';

export type ShotCommitContext={
 mode:NonNullable<ReturnType<typeof readyMode>>;
 range:number;
 moving:boolean;
 mods:ReturnType<typeof weaponHandlingModifiers>;
 weapon:(typeof WEAPONS)[keyof typeof WEAPONS];
 profile:(typeof BALLISTICS)[keyof typeof BALLISTICS];
 condition:WeaponCondition;
 /** Call-local sight result from the SAME fire() invocation; never a shot permit. */
 preflight?:ShotSightPreflight;
 /** Real issued Glock selection; primary weapon and magazines stay separate. */
 secondaryWeapon?:GlockAppearanceId;
};
export type ShotResolverPorts=ReturnType<typeof createShotEnvironmentCommitter> & {
 team:(s:Session)=>TeamActor[];
 enemies:(s:Session)=>TeamActor[];
 isSeen:(s:Session,a:TeamActor)=>boolean;
 isDetected?:(s:Session,a:TeamActor)=>boolean;
 liveVisibility:(s:Session,p:Pt)=>boolean;
 hear:(s:Session,p:Pt,radius:number,kind:string)=>void;
 notify:(s:Session,message:string)=>void;
 battleEvent:(s:Session,kind:BattleEvent['kind'],a:TeamActor|null,p:Pt,message:string,meta?:BattleEvent['meta'])=>void;
 random:(s:Session)=>number;
 observedCivilianFireLane:(s:Session,a:TeamActor,from:Pt,
  muzzleHeight:number,to:Pt,targetHeight:number)=>CivilianActor|null;
 civilianShotWithheld:(s:Session,a:TeamActor)=>void;
 requestClearFireStep:(s:Session,a:TeamActor,target:TeamActor,
  kind:'muzzle'|'friendly')=>boolean;
};
const d=(a:Pt,b:Pt)=>length(a,b);
const clone=(p:Pt):Pt=>({...p});
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));

export function createShotResolver(ports:ShotResolverPorts){
 const {team,enemies,isSeen,isDetected,liveVisibility,hear,notify,battleEvent,random,
  observedCivilianFireLane,civilianShotWithheld,requestClearFireStep,
  emitMaterialEvents,damageStruckCover,shatterStruckDoorGlass,
  shatterStruckWindows,damageStruckCoverings}=ports;
 function commitShot(s:Session,a:TeamActor,target:TeamActor,
  ctx:ShotCommitContext):void{
  if(!activeCombatant(a)||!activeCombatant(target)||a.firePolicy==='hold'||
     actorActionOwner(a,s.seconds,!!ctx.secondaryWeapon&&!!a.carryingId&&
       (hasArmedDrag(a,s.operators)||hasArmedDrag(a,s.civilians)))!=='free')return;
  const {mode,range,moving,mods,weapon,profile,condition,secondaryWeapon}=ctx;
  // An unissued, half-drawn or reloading pistol cannot fire.
  const pistol=secondaryWeapon?a.equipment?.secondary:undefined;
  if(secondaryWeapon&&(!pistol||pistol.weapon!==secondaryWeapon||
     pistol.loadedRounds<=0||a.secondaryReload||
     a.secondarySwitch?.active!=='secondary'||
     a.secondarySwitch.fraction<1))return;
  const {walls:WALLS,cover:COVER}=sessionWorldGeometry(s);
  // The eyes may have a contact even when the muzzle cannot safely fire.
  // Hold the shot rather than dumping ammunition into adjacent cover or
  // risking a friendly operator standing in the near firing corridor.
  const friends=ctx.preflight?.friends??collectFriendlySafetyBodies(
    s.operators.filter(o=>o.side===a.side),a);
  const sightInput={x:a.p.x,z:a.p.y,heading:a.heading,
    weaponYaw:a.weaponYaw,shoulderOffset:a.aimSideOffset??0,
    weapon:a.weapon,secondaryWeapon,
    weaponConfiguration:a.weaponConfiguration,equipment:a.equipment,aim:a.aim,posture:a.posture,coverStanceDrop:a.coverStanceDrop??0,
    velocity:a.velocity,recoil:a.recoil,threatRange:range};
  // Reuse only an identical synchronous fixed-tick sample. In particular,
  // a nonzero cover-height offset previously absent in the readiness probe
  // deliberately forces a fresh settled solve here for safety and parity.
  let sightClearance=matchingShotSight(ctx.preflight,sightInput,
    s.doors,COVER,WALLS,friends)??
    resolveHandlingDecision(sightInput,s.doors,COVER,WALLS,friends,{view:'shot'}).placement;
  if(sightClearance.blocked){
    a.lastFireBlock=sightClearance.blocker;
    if(sightClearance.blocker==='friendly')
      requestClearFireStep(s,a,target,'friendly');
    else if(sightClearance.blocker==='wall'||sightClearance.blocker==='cover'||
      sightClearance.blocker==='door')
      requestClearFireStep(s,a,target,'muzzle');
    return;
  }
  let rest=mode==='ads'&&!secondaryWeapon&&sightClearance.carryOverride!=='short'?
    coverRestAtShot(s,a,target):null;
  if(rest){
    const supported=weaponClearance({...sightInput,coverRestLift:rest.lift,shoulderPullback:rest.pullback,shoulderOffset:rest.side},
       s.doors,COVER,WALLS,friends);
    if(supported.blocked||supported.obstruction||supported.carryOverride&&supported.carryOverride!=='ads')rest=null;
    else sightClearance=supported;
  }
  const sightMuzzle=sightClearance.muzzle;
  if(hardWindowCoveringsBlockRay(s,a.p,{x:sightMuzzle.x,y:sightMuzzle.z},sightMuzzle.y)){
   a.lastFireBlock='cover';requestClearFireStep(s,a,target,'muzzle');return;
  }
  const threatYaw=Math.atan2(target.p.y-a.p.y,target.p.x-a.p.x);
  if(urgentFireMode(mode,a.aim,sightClearance,threatYaw)===null)return;
  if(observedCivilianFireLane(s,a,
     {x:sightMuzzle.x,y:sightMuzzle.z},sightMuzzle.y,
     target.p,effectiveAimHeight(target))){
    civilianShotWithheld(s,a);return;
  }
  // One shared near-target preflight: teammate safety takes precedence
  // over penetrable cover. The final shot path is ALWAYS checked again.
  let lane=nearShotLane({x:sightMuzzle.x,y:sightMuzzle.z},
    sightMuzzle.y,target.p,effectiveAimHeight(target),
    COVER,WALLS,s.doors,friends);
  if(lane.blocker==='clear'&&hardWindowCoveringsBlockRay(s,{x:sightMuzzle.x,y:sightMuzzle.z},target.p,sightMuzzle.y,effectiveAimHeight(target)))lane={blocker:'cover'};
  a.lastFireBlock=lane.blocker;
  if(lane.blocker==='friendly'){
    requestClearFireStep(s,a,target,'friendly');
    return; // never force a shot through an allied body
  }
  const laneTrace=strikeSurface(
    {x:sightMuzzle.x,y:sightMuzzle.z},target.p,s,
    sightMuzzle.y,effectiveAimHeight(target),
    weapon.penetration);
  if(!fireLaneReachable(lane,laneTrace,target.p)){
    if(lane.blocker==='wall'||lane.blocker==='door'||lane.blocker==='cover')
      requestClearFireStep(s,a,target,'muzzle');
    if(a.side==='blue'&&s.seconds-a.lastLaneWarnAt>2){
      notify(s,a.name+' FIRE BLOCKED · '+lane.blocker.toUpperCase());
      a.lastLaneWarnAt=s.seconds;
    }
    return;
  }
  const priorBurst=s.seconds-a.lastShotAt<CADENCE_GROUP_WINDOW;
  const proposedBurst=priorBurst?a.burstCount+1:1;
  // Roll ordering is authoritative. The pure ignition policy never calls RNG.
  const optic=roomAwareLighting(s)&&nvgOperational(a)?issuedNightVision(a.equipment)??false:false;
  const unsupportedCone=shotDispersionCone(a,mode,range,moving,mods,
    weapon.optimalRange,profile,condition)*
    compactSpreadScale(sightClearance)*
    (roomAwareLighting(s)?lowLightDispersion(nightVisionLightingLevel(s,target.id,optic),optic,range):1);
  // If the dispersed sample leaves the top, use ordinary ballistics
  // with the same RNG draws; never reroll for a better supported path.
  const magnitudeRoll=random(s),directionRoll=random(s);
  let cone=unsupportedCone*(1-(rest?.weight??0)*COVER_REST_SPREAD_REDUCTION);
  let proposedYaw=shotYaw(a.weaponYaw,cone,magnitudeRoll,directionRoll);
  if(rest){
    rest=coverRestAtShot(s,a,target,proposedYaw);
    if(!rest){
      cone=unsupportedCone;
      proposedYaw=shotYaw(a.weaponYaw,cone,magnitudeRoll,directionRoll);
    }
  }
  const shotDecision=resolveHandlingDecision({x:a.p.x,z:a.p.y,heading:a.heading,
    weaponYaw:proposedYaw,shoulderOffset:rest?.side??a.aimSideOffset??0,sampleEjection:true,
    coverRestLift:rest?.lift,shoulderPullback:rest?.pullback,weapon:a.weapon,secondaryWeapon,
    weaponConfiguration:a.weaponConfiguration,equipment:a.equipment,aim:a.aim,posture:a.posture,coverStanceDrop:a.coverStanceDrop??0,
    velocity:a.velocity,recoil:a.recoil,threatRange:range},s.doors,COVER,WALLS,
    friends,{view:'shot'});
  const shotClearance=shotDecision.placement;
  if(shotClearance.blocked){
    a.lastFireBlock=shotClearance.blocker;return;
  }
  const ignitionMode=urgentFireMode(mode,a.aim,shotClearance,threatYaw);
  // A dispersed ADS sample that needs a point-only tuck cannot use the
  // earlier ADS authorization. Wait for a fresh centered point solution.
  if(!shotDecision.validFiringAngle||ignitionMode!==mode){
    a.lastFireBlock=shotClearance.blocker;return;
  }
  const muzzle=shotClearance.muzzle;
  const yaw=muzzle.yaw; // fire exactly along the physically cleared barrel
  const muzzlePoint={x:muzzle.x,y:muzzle.z};
  if(hardWindowCoveringsBlockRay(s,a.p,muzzlePoint,muzzle.y)){a.lastFireBlock='cover';return;}
  // Spread may put another teammate in the actual bullet corridor.
  const shotTarget=muzzleEndpoint(muzzlePoint,yaw,
    Math.max(1,d(muzzlePoint,target.p)));
  if(assessFriendlyLane(muzzlePoint,muzzle.y,shotTarget,
    effectiveAimHeight(target),friends).blocker==='friendly'){
    a.lastFireBlock='friendly';return;
  }
  const shotLane=assessFireLane(muzzlePoint,muzzle.y,
    shotTarget,effectiveAimHeight(target),
    COVER,WALLS,s.doors,friends);
  if(shotLane.blocker==='friendly'){
    a.lastFireBlock='friendly';return;
  }
  // A miss travels beyond the selected target. Verify the *complete*
  // outgoing tracer trajectory against allies BEFORE consuming ammunition.
  // A near-target check alone could approve a spread shot that intersects
  // another teammate farther downrange.
  const muzzleRange=d(muzzlePoint,target.p);
  const far=muzzleEndpoint(muzzlePoint,yaw,Math.max(muzzleRange+38,170));
  const strikeHeight=muzzle.y+(effectiveAimHeight(target)-
    muzzle.y)*d(muzzlePoint,far)/Math.max(1,muzzleRange);
  if(assessFriendlyLane(muzzlePoint,muzzle.y,far,strikeHeight,
    friends).blocker==='friendly'){
    a.lastFireBlock='friendly';return;
  }
  if(observedCivilianFireLane(s,a,muzzlePoint,muzzle.y,far,strikeHeight)){
    civilianShotWithheld(s,a);return;
  }
  const muzzleReach=strikeSurface(a.p,muzzlePoint,s,
    muzzle.y,muzzle.y);
  if(d(a.p,muzzleReach.end)+.7<d(a.p,muzzlePoint)){
    a.aim=Math.min(a.aim,.82);return;
  }
  const ignitionEvidence=captureIgnitionEvidence(a,range,moving,!!secondaryWeapon);
  a.weaponYaw=yaw; // renderer sees exactly the outgoing shot orientation
  if(secondaryWeapon){
    // Only after all teammate/civilian/cover/muzzle vetoes passed.
    a.equipment={...a.equipment!,secondary:{...pistol!,
      loadedRounds:pistol!.loadedRounds-1}};
  }else a.magazine--;
  if(a.side==='blue')refreshCarriedBurden(a);
  a.shots++;a.burstCount=proposedBurst;
   if(mode==='point')a.pointShots++;else a.aimedShots++;
  a.lastShotAt=s.seconds;
  const hitRadius=Math.max(4.2,10.5-
    (target.posture==='crouch'?1.7:0)-
    (nearCover(target.p,a.p,COVER)?2:0));
  const candidateHit=rayHitsActor(muzzlePoint,yaw,target.p,hitRadius);
  // Full bullet travel was already height-checked against friendlies
  // before ignition. Reuse the same far endpoint and height for ballistics.
  const strike=strikeSurface(muzzlePoint,far,s,muzzle.y,strikeHeight,
    weapon.penetration,true);
  const targetTrace=strikeSurface(muzzlePoint,target.p,s,muzzle.y,
    effectiveAimHeight(target),weapon.penetration);
  // Obstruction before the target defeats a perfectly aligned barrel.
  const blockerDist=d(muzzlePoint,strike.end);
  const wouldHitTarget=candidateHit&&blockerDist>=muzzleRange-hitRadius&&
    d(targetTrace.end,target.p)<.5&&targetTrace.remaining>.015;
  // Only after firing do physical ray/body tests consider a civilian.
  // This cannot grant pre-shot target acquisition or hidden knowledge.
  const contact=firstCivilianAlongRay(muzzlePoint,yaw,
    Math.min(d(muzzlePoint,far),blockerDist),s.civilians,{
      muzzleHeight:muzzle.y,farHeight:strikeHeight,
      farDistance:d(muzzlePoint,far)
    });
  const civilianHit=contact&&(!wouldHitTarget||
    contact.along+5<muzzleRange)?contact:null;
  const hit=wouldHitTarget&&!civilianHit;
  const fractionToTarget=d(muzzlePoint,target.p)/
    Math.max(1,d(muzzlePoint,far));
  const stopFraction=civilianHit?
    civilianHit.along/Math.max(1,d(muzzlePoint,far)):
    hit?fractionToTarget:1;
  const actualRay=strike.paneHits.filter(index=>{
    const w=s.windows[index];
    if(!w)return false;
    const t=segmentImpact(muzzlePoint,far,windowPaneSegment(w));
    return t!==null&&t<=stopFraction+.0001;
  });
  const glassDamage=glassImpactDamage(a.weapon,!!secondaryWeapon);
  damageStruckCoverings(s,strike.coveringHits,glassDamage,stopFraction);
  shatterStruckWindows(s,actualRay,glassDamage);
  shatterStruckDoorGlass(s,strike.glassDoorHits,stopFraction,glassDamage);
  damageStruckCover(s,strike.coverHits,weapon.damage*.45,stopFraction,a.id);
  const materialImpacts=emitMaterialEvents(s,muzzlePoint,far,strike.materialHits,stopFraction,!secondaryWeapon&&a.weapon==='shotgun'?'shotgun':undefined);
  const end=civilianHit?clone(civilianHit.actor.p):
    hit?clone(target.p):strike.end;
  // Preserve the existing hit/impact anchor and outcome. A tracer stops
  // along the actual ray, not at the center used by the outcome marker.
  const traceFraction=Math.min(stopFraction,blockerDist/d(muzzlePoint,far));
  const traceEnd=hit||civilianHit?Object.freeze({
    x:muzzlePoint.x+(far.x-muzzlePoint.x)*traceFraction,
    y:muzzlePoint.y+(far.y-muzzlePoint.y)*traceFraction,
    height:muzzle.y+(strikeHeight-muzzle.y)*traceFraction
  }):undefined;
  const handling=shotControlImpulse(a,mode,profile,mods.recoilKick,a.burstCount>2);
  a.recoil=handling.recoil;a.stability=handling.stability;
  const rifleParts=!secondaryWeapon&&a.weapon==='rifle'?a.weaponConfiguration?.build?.parts:undefined;
  const next=firingRhythm({
   base:weapon.interval,range,optimalRange:weapon.optimalRange,mode,
   platform:secondaryWeapon?'pistol':a.weapon,handling:a.skills.handling,
   recoilControl:a.skills.recoilControl,recoil:a.recoil,stability:a.stability,
   burstCount:a.burstCount,condition,enemy:a.side==='red',
   serviceRifle:rifleParts?serviceRifleCadence(FAMILY_PARTS[rifleParts.receiver]?.feed,
    rifleParts.receiver==='ak-rpk74'||rifleParts.barrel==='ar-spr18'):false
  });
  a.fireCd=next.seconds;
  if(next.resetGroup||next.rhythm==='single')a.burstCount=0;
  const shotId=s.nextShotId++;
  const region=hitRegion(shotId);
  const healthBefore=civilianHit?civilianHit.actor.health:target.health;
  const rawSeverity=hit&&s.site?woundSeverity(weapon,range,
    nearCover(target.p,a.p),random(s),
    weaponImpactProfile(weapon,a.weaponConfiguration,!!secondaryWeapon)):1;
  const shield=resolveShieldGameImpact(target.shieldState,{hit,
    facingContact:Math.cos(yaw-target.heading)<0,region,
    busy:!!target.carryingId||!!target.treatmentActive||target.reload>0||!!target.secondaryReload||!!target.traversal});
  if(shield.stopped&&shield.state)target.shieldState={...shield.state,lastImpactAt:s.seconds};
  const protection=resolveArmorImpact({kit:target.equipment,region,
    incomingYaw:yaw,targetHeading:target.heading,
    penetration:weapon.penetration,severity:rawSeverity,
    shotId,torso:target.armorIntegrity,head:target.helmetIntegrity});
  const severity=shield.stopped?0:protection.severity;
  const nextStage=Math.min(3,target.injuryStage+(hit?severity:0));
  const healthAfter=civilianHit?Math.max(0,healthBefore-1):
    shield.stopped?healthBefore:hit?(s.site?nextStage>=3?0:4-nextStage:Math.max(0,healthBefore-1)):
    healthBefore;
  const impact=civilianHit?{end,surface:'blood' as const}:
    hit?{end,surface:(shield.stopped||protection.blocked)&&severity===0?
      'metal' as const:'blood' as const}:strike;
  s.sparks.push({p:clone(a.p),side:a.side,age:0});
  // Immutable shot identity lets 2D/3D attach recoil and damage effects to
  // the correct actors without guessing from proximity or team color.
  const impactHeight=civilianHit?20:
    hit?effectiveAimHeight(target):
    strike.stoppedHit?.height??(impact.surface==='dust'?1:14);
  retainImpactMark(s,{id:s.nextEffectId++,p:clone(end),
    surface:impact.surface,height:impactHeight,age:0,shotId,
    ...(!secondaryWeapon&&a.weapon==='shotgun'?{impactArt:'shotgun' as const}:{}),
    surfaceRef:hit||civilianHit?undefined:strike.stoppedHit?.surfaceRef,
    ...(impact.surface==='blood'?{bloodKind:'splat' as const,bloodAmount:civilianHit?1:Math.max(1,severity)}:{})},WALLS);

  const nearSolid=COVER.some(c=>!c.low&&
    Math.abs(target.p.x-c.x)<=c.w/2+12&&
    Math.abs(target.p.y-c.y)<=c.h/2+12);
  const nearWall=WALLS.some(w=>{
    const vx=w.b.x-w.a.x,vy=w.b.y-w.a.y;
    const denominator=Math.max(1e-6,vx*vx+vy*vy);
    const t=clamp(((target.p.x-w.a.x)*vx+
      (target.p.y-w.a.y)*vy)/denominator,0,1);
    return d(target.p,{x:w.a.x+vx*t,y:w.a.y+vy*t})<12;
  });
  const fall=wallSafeFall(target.p,target.heading,
    chooseFall(target.heading,yaw,nearSolid||nearWall),WALLS);
  const anatomy=hit&&!shield.stopped?shadowHitAnatomy({muzzle:muzzlePoint,target:target.p,targetHeading:target.heading,shotYaw:yaw,hitRadius,region}):undefined;
  if(hit&&!civilianHit&&!shield.stopped&&(severity>0||protection.blocked)&&anatomy)
    retainActorImpactArt(s,target.id,target.p,shotId,anatomy,severity===0&&protection.blocked,!secondaryWeapon&&a.weapon==='shotgun'?'shotgun':undefined);
  s.shots.push({
    id:shotId,shooterId:a.id,
    weapon:secondaryWeapon??a.weapon,secondaryWeapon,
    targetId:civilianHit?.actor.id??target.id,
    start:muzzlePoint,end,age:0,hit:hit||!!civilianHit,side:a.side,
    shotYaw:yaw,rayPitch:Math.atan2(strikeHeight-muzzle.y,d(muzzlePoint,far)),
    mode,spread:cone,ignitionEvidence,
    muzzleHeight:muzzle.y,firedAt:s.seconds,impactHeight,
    ...(traceEnd?{traceEnd}:{}),
    hitRegion:civilianHit?'torso':hit&&!shield.stopped?region:undefined,
    // Evidence-only shadow observation of the ALREADY resolved hit.
    // Does not affect RNG, armor, collision, wound severity or damage.
    hitAnatomy:anatomy,
    downPose:hit&&healthAfter<=0?fall.pose:undefined,
    healthBefore,healthAfter,
    ...(shield.stopped?{shieldStopped:true as const}:{}),
    down:(hit||!!civilianHit)&&healthAfter<=0,
    surface:impact.surface,
    ...metalImpactNormal(impact.surface,!hit&&!civilianHit?strike.stoppedHit?.surfaceRef:undefined),
    ...(!hit&&!civilianHit&&strike.stoppedHit?.surfaceRef?.kind==='cover'?{impactFixture:s.coverState[strike.stoppedHit.surfaceRef.index]?.fixture}:{}),
    ...(materialImpacts?.length?{materialImpacts}:{}),
  });
  if(s.manualCloseout&&a.side==='blue'&&civilianNearMiss(muzzlePoint,end,muzzle.y,impactHeight,s.civilians,civilianHit?.actor.id,
    (from,to)=>sweptBodyClear(from,to,s.doors,1,sessionWorldGeometry(s))))
    (s.civilianNearMissShotIds??(s.civilianNearMissShotIds=[])).push(shotId);
  emitSpentCasing(s,a,shotId,muzzle,secondaryWeapon);
  hear(s,a.p,weapon.noise*mods.noise,'gunshot');
  battleEvent(s,'shot',a,a.p,a.name+' FIRED '+weapon.label);
  // A shot heard behind the team suggests an imprecise location.
  // A sound NEVER exposes the exact shooter through a wall.
  if(a.side==='red'&&!isSeen(s,a)&&
     team(s).some(observer=>observer.health>0&&d(observer.p,a.p)<380)){
    s.known.set(a.id,{p:{
      x:a.p.x+(random(s)-.5)*58,y:a.p.y+(random(s)-.5)*58,
    },at:s.seconds,status:'heard'});
    notify(s,isDetected?.(s,a)?'GUNFIRE · CONTACT NOT IDENTIFIED':'UNSEEN GUNFIRE');
  }
  if(civilianHit){
    const harm=applyCivilianBulletHit(civilianHit.actor,s.seconds,shotId);
    recordCivilianHarm(s.civilianHarmEvents,{
      id:shotId,shotId,at:s.seconds,victimId:civilianHit.actor.id,
      actorId:a.id,sourceSide:a.side,before:harm.before,
      after:harm.after,severity:harm.down?'incapacitated':'injured',
      p:clone(civilianHit.actor.p)
    });
    // Casualty is NOT a hostile kill or accuracy bonus, and hidden
    // civilians do not generate a revealing live contact notification.
    battleEvent(s,'impact',null,civilianHit.actor.p,'CIVILIAN PROJECTILE INJURY',{targetId:civilianHit.actor.id,audioAction:harm.down?'collapse':'injury'});
    if(liveVisibility(s,civilianHit.actor.p))
      notify(s,'CIVILIAN HIT');
    return;
  }
  // Only a real hit or a physically near projectile/impact can pressure
  // this actor. Aim intent is not evidence: a distant miss must not
  // suppress a target merely because it was selected for acquisition.
  // Solid walls and opaque closed doors occlude the near-miss evidence;
  // material cover is excluded here because a nearby cover strike is an
  // actual, locally experienced impact. Explicit SUPPRESS uses its own
  // area-impact rules above and is not added a second time here.
  const exposure=shotPressureAtActor(muzzlePoint,end,target.p,hit,
    (from,to)=>assessFireLane(from,muzzle.y,to,
      effectiveAimHeight(target),[],WALLS,s.doors).blocker==='clear');
  target.suppression=Math.min(1,target.suppression+
    shotPressureAmount(exposure));
  if(exposure!=='none')recordReactiveArea(muzzlePoint,end,target,exposure,s.seconds,
    target.side==='blue'?team(s).filter(activeCombatant):[],
    (from,to)=>assessFireLane(from,14,to,14,[],WALLS,s.doors).blocker==='clear');

  if(target.side==='red')target.morale=Math.max(0,target.morale-.035);
  if(shield.stopped){
    a.hits++;
    battleEvent(s,'impact',target,target.p,target.name+' SHIELD STOPPED HIT');
    if(target.side==='blue')notify(s,target.name+' SHIELD · '+(target.shieldState?.issue.condition??0));
    return;
  }
  if(hit){
    target.armorIntegrity=protection.torso;
    target.helmetIntegrity=protection.head;
    if(healthAfter<=0||region==='arm'&&severity>0)dropHandheldFlashlight(s,target);
    target.health=healthAfter;
    target.injuryStage=s.site?nextStage:Math.min(3,target.injuryStage+1);
    if(severity>0)registerWound(target.medical,shotId,region,severity,s.seconds);
    target.lastHitAt=s.seconds;
    // Incoming fire physically interrupts aim and the current weapon.
    target.stability=Math.max(0,target.stability-.22*severity);
    target.recoil=Math.min(.9,target.recoil+.07*severity);
    target.weaponYaw+=Math.sin(yaw-target.heading)*.045*severity;
    target.lastHitRegion=region;target.lastHitYaw=yaw;
    target.lastHitSeverity=severity;
    if(target.side==='red')target.morale=Math.max(0,
      target.morale-.18*severity);
    battleEvent(s,healthAfter<=0?'down':severity===0?'impact':'wound',target,target.p,
      target.name+' '+(severity===0?'ARMOR STOPPED HIT':
        injuryOf(target.injuryStage).toUpperCase()),
      {...(severity>0?{audioAction:healthAfter<=0?'collapse' as const:target.injuryStage>=2?'heavy-injury' as const:'injury' as const}:{}),
       ...(s.manualCloseout&&a.side==='blue'&&target.side==='red'&&severity>0&&target.restrained===true?
       {targetId:target.id,contributorId:a.id,conductImpact:{shotId,restrainedSuspect:true}}:{})});
    a.hits++;
    if(range>weapon.optimalRange)a.longHits++;
    if(target.health<=0){
      // Incapacitation is not fatality; only irreversible measured death
      // awards a kill and increments the fatality count.
      recordActualDown(target,s.seconds,a.id);
      target.lastDownAt=s.seconds;
      target.downPose=fall.pose;target.downClearance=fall.space;
      target.plan=[];target.path=[];
      target.nav=[];target.velocity=0;
      notify(s,target.name+' DOWN');
      for(const ally of enemies(s))if(ally!==target&&ally.health>0&&
        d(ally.p,target.p)<145)ally.morale=Math.max(0,ally.morale-.13);
    }else notify(s,target.name+' '+injuryOf(target.injuryStage).toUpperCase());
  }
 }
 return {commitShot};
}
