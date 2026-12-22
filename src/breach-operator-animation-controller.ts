import {KICK_POSE_SECONDS,inActionWindow} from './breach-action-handoff.ts';
import {REST_GRIP_HEIGHT,REST_PULLBACK,REST_SHOULDER_REACH,restShoulderOffset} from './breach-cover-rest-fit.ts';
import {assessFriendlyLane} from './breach-fire-safety.ts';
import {groundedFall,groundDistanceToSegment} from './breach-ground-geometry.ts';
import {doorLeafSegment,pointToSegment} from './breach-core.ts';
import {isFootstepObstacle} from './breach-traversal-surfaces.ts';
import type {Segment} from './breach-core.ts';
import {chooseCarry} from './breach-carry-policy.ts';
import {seatCarry,clearCarriedStock,fitHeldShot,heldSolidCorrection,pitchHeldFit,settleHeldFit,translateHeldFit,usablePassiveCarry,type HeldFit} from './breach-held-item-fit.ts';
import {boundPassiveChestYaw} from './breach-coherent-anatomy.ts';
import {hasIssuedPrimary} from './equipment-loadouts.ts';
import {initialShieldState,shieldIsHeld,shieldImpactAccent} from './breach-shield-state.ts';
import {presentOperatorShield} from './operator-shield-presentation.ts';
import {liveUnifiedContent,liveUnifiedContentIsExposed,liveUnifiedAnchor,presentLiveUnifiedHandoff} from './operator-unified-carry-live.ts';
import {sampleOperatorFootContacts,applyOperatorLegIK} from './breach-operator-lower-body.ts';
import {throwSupportGesture} from './breach-animation-choreography.ts';
import {sampleEquipmentGesture,restraintGestureWeight,restrainedNpcArmTarget,suspectRestraintFrame} from './breach-equipment-interaction-pose.ts';
import {flashCanisterSocket,wedgeSocket,flexCuffSocket}
 from './equipment-field-visuals.ts';
import {presentFlashHandoff,presentWedgeHandoff,presentFlexCuffHandoff,presentChargeUtilityHandoff}
 from './breach-operator-field-handoff.ts';
import {beginOperatorAnimationFrame,sampleOperatorTurnAngles,sampleOperatorPelvisSide,sampleOperatorLowRest} from './breach-operator-animation-frame.ts';
import {beginOperatorFramePose,workingOperatorRig,finishOperatorFramePose}
 from './breach-operator-frame-output.ts';
import {updateOperatorAppearance} from './breach-operator-appearance.ts';
import {handheldLightPhase} from './breach-handheld-light-gesture.ts';
import {groundActionWeight,groundWeaponWeight,groundGripWeight,GROUND_PRIMARY_HEIGHT} from './breach-ground-action-pose.ts';
import {presentHandheldFlashlight} from './rendering/breach-handheld-flashlight-presenter.ts';
import {presentSecondaryDraw,presentSecondaryReload,secondaryHeldShape} from './secondary-holster-visual.ts';
import {secondaryUpperBodyTargets,secondaryReadyPitch,secondaryReadyBlend,LAB_CLOSE_RETENTION}
 from './secondary-upper-body-pose.ts';
/** Roadmap 2 Stage 11: presentation-only operator pose orchestrator.
 * This is the compatibility-preserving home for the existing pose evaluation;
 * it never writes actor simulation, collision, inventory or shot ballistics.
 */
import type {OperatorRig} from './breach-operator-rig.ts';
import type {OperatorPose} from './breach-operator-animation-contract.ts';
import * as THREE from 'three';
import {readSlingKind} from './breach-weapon-retention.ts';
import {sampleSecondaryRetention} from './breach-secondary-retention.ts';
import {patientTransportContacts,patientRootTransform,patientWrist,patientChestTilt,patientHipOffset,patientDrape,TRANSPORT_PATIENT_CHEST_Y,TRANSPORT_PATIENT_HIP_Y} from './breach-transport-patient-pose.ts';
import {carrierExpression,patientExpression} from './breach-authored-transport.ts';
import {sampleLoadedCarrier,loadedCarrierElbowPole} from './breach-loaded-carrier-pose.ts';
import {sampleTransportContact,transportContactHands} from './breach-transport-contact.ts';
import {oneHandRetentionWeight,retainedActionHands} from './breach-weapon-retention-actions.ts';
import {sampleRetentionTransition,retentionHandRelease} from './breach-weapon-retention-transition.ts';
import {solveOperatorDirectSlingPose,commitOperatorSlingRibbon} from './breach-operator-sling-pose.ts';
import {equipmentExterior} from './operator-equipment-exterior.ts';
import {retentionPackBounds} from './operator-retention-pack.ts';
import {retentionShape} from './operator-retention-shape.ts';
import {slingArtProfile} from './operator-sling-profile.ts';
import {beginOperatorEquipmentPose,solveOperatorDroppedWeapon,
 finishOperatorEquipmentPose} from './breach-operator-equipment-output.ts';
import {EQUIPMENT_ATTACHMENT_INDEX as EAI}
 from './breach-operator-pose-scratch.ts';
import {applyOperatorTraumaPose,finishOperatorPoseFrame} from './breach-pose-frame-finalizer.ts';
import {beginOperatorPoseOutput,
 stageDirectOperatorPoseOutput,commitOperatorPoseOutput}
 from './breach-operator-pose-output.ts';
import {canonicalRootOrientation} from './operator-axis-convention.ts';
import {neutralMannequinWrist,neutralMannequinElbowPole}
 from './operator-mannequin-pose.ts';
import {solveTwoBone,ARM_LIMITS,type LimbSolution} from './breach-ik.ts';
import {beginOperatorArmPose,setOperatorArmSegments,setOperatorHandPose,
 rotateOperatorSupportHand,orientOperatorSupportPalmOnShoulder,
 orientLabPistolHand,
 operatorHandTransform,operatorHandEuler,
 finishOperatorArmPose} from './breach-operator-upper-body-output.ts';
import {idleLifeAt} from './breach-idle-life.ts';
import {authoredIdleAt,idleStanceShape} from './breach-authored-idle.ts';
import {interactionExpression} from './breach-authored-interaction.ts';
import {traumaExpression} from './breach-authored-trauma.ts';
import {npcExpression} from './breach-authored-npc.ts';
import {studioGestureHand} from './studio/gear-gesture.ts';
import {lowReadyFamilyFit,lowReadyElbowPole}
 from './breach-low-ready-family-fit.ts';
import type {CoupledLowReadySolution} from './breach-coupled-low-ready.ts';
import {poseClearanceEnvelope} from './breach-pose-clearance-envelope.ts';
import {interpolateWeaponCarry,lowReadyBlendPhase}
 from './breach-low-ready-transition.ts';
import {bodyFromContacts} from './breach-body-motion.ts';
import {cohesiveTorso,cohesiveSupportFit,cohesiveCarryContacts} from './breach-cohesive-carry.ts';
import {sampleCarryCadence,naturalCarryTorso,samplePelvisCadence,naturalPelvisSide,passiveCarryTurn,passiveChestTurn} from './breach-natural-locomotion.ts';
import {sampleAuthoredLocomotion} from './breach-authored-locomotion.ts';
import {composeBodyLayer} from './breach-body-choreography.ts';
import {sampleAuthoredTransitions} from './breach-authored-transitions.ts';
import {samplePostureTransition,feasiblePostureOffset,feasibleWorkbenchHipOffset} from './breach-authored-posture.ts';
import {lowerBodyExpression,feasibleLowerBodyShift,lowerBodyShiftRequest} from './breach-lower-body-expression.ts';
import {npcLocomotionSupport} from './breach-npc-locomotion-support.ts';
import {packInertia} from './breach-gear-inertia.ts';
import {visualEquipmentLoad,loadedBodyExpression,loadedPackMotion} from './breach-authored-equipment-weight.ts';
import {LEG_HIP_HEIGHT,legRestRise} from './breach-leg-geometry.ts';
import {legBodyInverse,recordedAnkleLocal,legHipLocal,sampleStagedLegAnkles} from './breach-leg-frame.ts';
import {constrainFinalPelvis,feasiblePelvisFraction} from './breach-pelvis-reach.ts';
import {attachChestAtWaist,doorLeanAngle,doorContactInChest} from './breach-waist-anchor.ts';
import {authoredRuntimePose} from './breach-weapon-pose.ts';
import {resolveRuntimeContacts} from './breach-runtime-pose-library.ts';
import {evaluateArmConstraint} from './breach-pose-v3-constraints.ts';
import {turnHierarchy,authoredHeadYaw} from './breach-turn-hierarchy.ts';
import {contactReaction,glassBashMotion} from './breach-contact-reactions.ts';
import {kickMotion} from './breach-door-actions.ts';
import {reloadPhase} from './breach-magazines.ts';
import {reloadHandKey,reloadHandChestTarget} from './breach-reload-motion.ts';
import {choreographV3ReloadHand,v3MagazineRockAngle,v3MagazineBodyGrip,type V3ReloadCorridorProfile,type V3MagazinePalm} from './breach-pose-v3-reload-choreography.ts';
import {choreographV3ReloadWeapon} from './breach-pose-v3-reload-weapon.ts';
import {choreographV4ReloadWeapon,reloadMechanismFor,v4ReloadControlPose}
 from './breach-reload-performance.ts';
import {equipmentFreeAccent,manipulationAllowed} from './breach-manipulation-choreography.ts';
import {choreographV4ReloadHand} from './breach-reload-v4-hand.ts';
import {prepareOperatorPoseDecision,resolveOperatorPoseDecision}
 from './breach-pose-decision.ts';
import {chooseTorsoAssist} from './breach-pose-v3-body-assist.ts';
import {solveCarryFrame,solveSteepLowArm,cachedCoupledUpperBody,cachedCoordinatedUpperBody,cachedSupportUpperBody,solveUnifiedFallbackArm,solveUnifiedRetentionArm,continuousElbowPole,constrainCarryElbow,stabilizeHeldElbow,steadyCarryBends,settledPassiveFit} from './breach-unified-upper-body.ts';
import type {solveV3CoordinatedPose} from './breach-pose-v3-coordinated.ts';
import {ANATOMY,carryElbowViolation,elbowCorridor,equipmentStockPush} from './breach-anatomy.ts';
import {handlingProfile} from './breach-handling-profiles.ts';
import {authoredShortPhase}
 from './breach-authored-m4a1-short-stock.ts';
import {handlingBendGuide,handoffShoulder,handoffPalmYaw,handlingContinuityAllowed} from './breach-handling-continuity.ts';
import {hitsReadyOverhead,readyDoorLintel,siteReadyOverhead} from './breach-clearance-overhead.ts';
import {carryShoulders,compactCarryArms,COMPACT_SHOULDERS} from './breach-carry-elbow.ts';
import {sampleHandlingTransition,sampleCarryTransition,lastDisplayedCarry,rememberDisplayedCarry}
 from './breach-pose-transition-director.ts';
import {fallAngles,hitStagger}
  from './breach-wounds.ts';
import {selectedReloadPouchSlot,v4MagazineInHand,v4SelectedPouchVisible,v4AuthoredPouchAnchor}
 from './breach-reload-v4-magazine-handoff.ts';
import {buildWeaponSilhouette,clearWeaponSilhouette} from './breach-weapon-geometry.ts';
import {buildWeaponAccessories} from './breach-weapon-accessories.ts';
import {hasShoulderStock,weaponLandmarks} from './breach-weapon-presentation.ts';
import {resolveWeaponAssembly,sameWeaponConfiguration} from './equipment-weapon-assemblies.ts';
import {steepCarryDepth,weaponGrips,clampReach,shortStockSourceHandling,fitWeaponPose,liveShortStockPose,liveReadyCarryPose,type WeaponFit}
  from './breach-weapon-pose.ts';

// Ordered from least departure from the current visual bearing. Exhaust
// translation before allowing the held object to yaw; the gaze never yaws.
const CLEARANCE_OPEN_CARRIES=['ready','high','low'] as const;
const CLEARANCE_LEVEL_ONLY=['ready'] as const;
const CLEARANCE_RAISE_ONLY=['ready','high'] as const;
const CLEARANCE_ADJUSTMENTS=[
  [0,0,0,0],[0,1.6,0,0],[0,-1.6,0,0],[0,0,1.6,0],
  [0,3.2,0,0],[0,-3.2,0,0],[0,0,3.2,0],
  [0,1.6,1.6,1.6],[0,-1.6,1.6,1.6],
  [0,1.6,0,3.2],[0,-1.6,0,3.2],[0,3.2,0,3.2],[0,-3.2,0,3.2],
  [.18,0,0,0],[-.18,0,0,0],[.18,1.6,1.6,3.2],[-.18,-1.6,1.6,3.2]
] as const;
const DOOR_CLEARANCE_ADJUSTMENTS=[...CLEARANCE_ADJUSTMENTS,
  [.36,0,0,0],[-.36,0,0,0],[.36,3.2,0,0],[-.36,-3.2,0,0],
  [.54,0,0,0],[-.54,0,0,0],[.54,3.2,1.6,0],[-.54,-3.2,1.6,0],
  [.54,4.8,0,0],[-.54,-4.8,0,0],
  [0,0,0,-2.4],[0,1.6,0,-2.4],[0,-1.6,0,-2.4]
] as const;

const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
const diff=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
function approach(v:number,target:number,rate:number,dt:number){
  return v+clamp(diff(v,target),-rate*dt,rate*dt);
}
const P=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
const EQUIPMENT_LOCAL_Z=new THREE.Vector3(0,0,1);
// The wall set is immutable for a session. Cache by actual ground location,
// never by clock, so a seek or a drag release resolves the same pose.
const groundPoses=new WeakMap<OperatorRig,{
 walls:readonly Segment[];revision:number;doorKey:string;x:number;z:number;heading:number;
 preferred:OperatorPose['downPose'];result:ReturnType<typeof groundedFall>
}>();
function resolvedGroundPose(r:OperatorRig,p:OperatorPose){
 const world=p.poseSolids!.world;
 const origin={x:p.x,y:p.z};
 const doors:Segment[]=[];
 for(const door of p.poseSolids!.doors){
  const leaf=doorLeafSegment(door);
  if(groundDistanceToSegment(origin,leaf)<55)doors.push(leaf);
 }
 const doorKey=doors.map(d=>[d.a.x,d.a.y,d.b.x,d.b.y].join(',')).join('|');
 const revision=world.revision;
 const old=groundPoses.get(r);
 if(old&&old.walls===world.walls&&old.revision===revision&&old.doorKey===doorKey&&old.x===p.x&&old.z===p.z&&
    old.heading===p.heading&&old.preferred===p.downPose)return old.result;
 const near:Segment[]=[...doors];
 world.someWallNearPoint(origin,55,w=>{near.push(w);return false;});
 world.someCoverNearPoint(origin,55,c=>{
  if(c.destroyed||c.toppled||!isFootstepObstacle(c))return false;
  const x=c.x-Math.abs(c.w)/2,y=c.y-Math.abs(c.h)/2;
  const x2=c.x+Math.abs(c.w)/2,y2=c.y+Math.abs(c.h)/2;
  near.push({a:{x,y},b:{x:x2,y}},{a:{x:x2,y},b:{x:x2,y:y2}},
    {a:{x:x2,y:y2},b:{x,y:y2}},{a:{x,y:y2},b:{x,y}});
  return false;
 });
 const result=groundedFall(origin,p.heading,p.downPose??'forward',near);
 groundPoses.set(r,{walls:world.walls,revision,doorKey,x:p.x,z:p.z,heading:p.heading,preferred:p.downPose,result});
 return result;
}
export function poseOperator(r:OperatorRig,p:OperatorPose,dt:number){
  // Normalize once at the rig boundary. Intrinsic fit and transition code
  // also accepts direct Lab poses, which have no world handling decision.
  const placement=p.handlingDecision?.placement;
  if(placement)p={...p,obstruction:placement.obstruction,
    clearanceCarry:placement.carryOverride,clearanceShortFrom:placement.shortFrom,
    clearanceBlend:placement.carryBlend,clearanceFrom:placement.carryFrom,
    progressiveReady:placement.progressiveReady,
    clearanceRetraction:placement.retraction,clearanceBlocked:placement.blocked,
    shoulderPullback:placement.shoulderPullback,shortRoute:placement.shortRoute,
    shoulderOffset:placement.shoulderOffset??p.shoulderOffset,
    shortCompression:placement.obstruction?placement.compression:
      p.shortCompression??(p.handlingIntent==='squeeze'?1:undefined)};

  const groundWeight=p.down||p.surrender?0:groundActionWeight(p.primaryPlacement);
  // A low rest is a grounded squat, not fabricated chair contact. It is
  // excluded immediately by active movement or an exclusive action.
  const restTarget=p.precontact==='low-rest'&&!p.down&&!p.surrender&&!p.aiming&&!p.firing&&!p.reload&&!p.physicalContact&&!p.treatmentActive&&p.velocity<2?1:0;
  const lowRest=sampleOperatorLowRest(r,p,restTarget,dt);
  if(lowRest)p={...p,interactionCrouch:Math.max(p.interactionCrouch??0,lowRest)};
  if(groundWeight>0)p={...p,interactionCrouch:Math.max(p.interactionCrouch??0,groundWeight)};
  const shield=p.shieldState===undefined?initialShieldState(p.equipment?.shield):p.shieldState??undefined;
  const shieldHeld=shieldIsHeld(shield)&&!p.down&&!p.surrender&&!p.loadedTransport;
  if(shield&&p.shieldState===undefined)p={...p,shieldState:shield};
  const armedTransport=p.loadedTransport?.armed===true||p.transportContact?.armed===true;
  if(p.loadedTransport&&!armedTransport&&!p.down&&!p.surrender){
    p={...p,aiming:false,aimBlend:0,firing:false,shotHeading:p.heading,
      handlingOverride:'ready',poseV3Preview:false};
  }
  // Timing only for opt-in ?perf=1 tactical rigs. Lab, replay and normal
  // gameplay never pay for these marks or store diagnostic objects.
  const profilePose=r.root.userData.fieldworkProfilePose===true;
  const poseStart=profilePose?performance.now():0;
  let appearanceMs=0,weaponBuildMs=0;
  const diagnosticsEnabled=p.poseDiagnostics!==false;
  const {scratch,discontinuity,dt:frameDt}=beginOperatorAnimationFrame(r,p,dt);
  beginOperatorPoseOutput(r,p);
  const frame=beginOperatorFramePose(r,scratch);
  const workingRig=workingOperatorRig(frame);
  const equipment=beginOperatorEquipmentPose(r,scratch);
  const [heldWeapon,droppedWeapon]=equipment.weapons;
  const attachments=equipment.attachments;
  dt=frameDt;
  const appearanceStart=profilePose?performance.now():0;
  const flashlightPhase=p.down||p.surrender||p.flashlightDropped||p.secondaryReload?0:handheldLightPhase(p.handheldLightTransition,!!p.handheldLightHeld,p.seconds);
  // Appearance uses the handoff midpoint, while action ownership below
  // continues to read the real simulation evidence.
  const actionPose=p;
  if((flashlightPhase>=.45)!==!!p.handheldLightHeld)p={...p,handheldLightHeld:flashlightPhase>=.45};
  const clothing=updateOperatorAppearance(r,p);
  p=actionPose;
  // Appearance owns pack presence; the pose snapshot predates this update.
  attachments[EAI.pack].visible=r.pack.visible;
  if(profilePose)appearanceMs=performance.now()-appearanceStart;
  const downProgress=clamp(p.downProgress??(p.down?1:0),0,1);
  const smooth=(t:number)=>{const v=clamp(t,0,1);return v*v*(3-2*v)};
  // Converge to the recorded ground pivot before custody detaches.
  const release=p.transportPatient?.release??0;
  if(release>=1)p={...p,transportPatient:undefined,transportedMode:undefined};
  const ground=p.down&&(!p.transportPatient||release>0)&&p.poseSolids?resolvedGroundPose(r,p):null;
  if(ground)p={...p,downPose:ground.pose,downClearance:ground.space};
  const buckle=p.down&&!p.surrender?smooth(downProgress/.48):0;
  // Blend pelvis/chest/root BEFORE leg IK so boots remain planted when
  // custody changes from kneeling to standing or back. No leg after-pass.
  const custodyWeight=clamp(p.custodyWalkBlend??(p.custodyWalking?1:0),0,1);
  const kneel=p.surrender?smooth(downProgress/.65)*(1-custodyWeight):0;
  // A kneel must keep the pelvis an achievable two-bone distance from
  // planted ankles. The old hip -9 PLUS root -6 put the pelvis ~5 units
  // off the floor, below the legal leg IK minimum reach (~8.4), forcing
  // an impossible knee/ankle split even when both feet were planted.
  const kneelHipDrop=6*kneel;
  const kneelChestDrop=7*kneel;
  const kneelRootDrop=3*kneel;
  // B1: prepare one observational action/handling decision alongside the
  // existing pure locomotion sample; bash facts never mutate the motor.
  const bash=contactReaction(p.seconds-(p.lastBashAt??-100),
    p.bashRole??null,!!p.blocked);
  const preparedDecision=prepareOperatorPoseDecision(p,{
    previousPose:r.lastPose,downProgress,
    pushActive:bash.active&&(p.bashRole==='push'||p.bashRole==='glass'),
    receivingBash:bash.active&&p.bashRole==='receive',
    previousHandling:r.lastHandling??undefined,
    previousHandlingAt:r.lastHandlingAt
  });
  const {physicalSpeed,moving,direction,hipTarget,crouch:postureCrouch}=
    preparedDecision.locomotion;
  const transportContact=!p.down&&!p.surrender&&p.transportContact?
    sampleTransportContact(p.transportContact):null;
  const loaded=!p.down&&!p.surrender&&p.loadedTransport?
    sampleLoadedCarrier(p.loadedTransport,physicalSpeed,p.stride):null;
  const carrierAccent=p.authoredTransportPreview&&!p.down&&!p.surrender&&(p.loadedTransport||p.transportContact)?
    carrierExpression(p.loadedTransport,p.transportContact,physicalSpeed):undefined;
  const patientAccent=p.authoredTransportPreview&&p.down&&p.transportPatient?patientExpression(p.transportPatient):undefined;
  const crouch=postureCrouch+(p.coverStanceDrop??0)+(transportContact?.bend??0)*7+(loaded?.crouch??0)+groundWeight*2.6+lowRest*1.4;
  frame.hip.position.y=LEG_HIP_HEIGHT-crouch;
  frame.chest.position.y=26-crouch;
  // Low traversal carries a rearward pelvis and counterbalanced thorax.
  frame.hip.position.x=p.posture==='crouch'?-0.85:0;
  frame.chest.position.x=p.posture==='crouch'?1.15:0;
  p.observePelvisRequest?.({stage:'posture-base',time:p.seconds,hip:frame.hip.position.toArray(),
    chest:frame.chest.position.toArray(),root:frame.root.position.toArray()});
  // Build 119: the footstep scheduler owns world contacts. The IK renderer
  // consumes its targets but must never relocate a planted anchor.
  const travelYaw=p.travelYaw??direction;
  const targets=sampleOperatorFootContacts(r,p,physicalSpeed,moving,travelYaw);
  // Keep an unarmed moving civilian's pelvis over the actual planted
  // support base. Match the chest to the same shift; the leg IK below
  // consumes this adjusted hip while the boots remain at their real
  // authoritative world contacts. Armed/muzzle poses are untouched.
  if(p.unarmedPreview&&!p.down&&!p.surrender){
    const balance=npcLocomotionSupport({x:p.x,y:p.z},p.heading,
      physicalSpeed,targets,moving>.01);
    frame.hip.position.x+=balance.pelvisForward;
    frame.chest.position.x+=balance.chestForward;
  }
  const kickAge=p.seconds-p.lastDoorAt;
  const kick=!p.down&&!p.surrender&&p.doorMethod==='kick'&&inActionWindow(kickAge,KICK_POSE_SECONDS)?
    kickMotion(kickAge):null;
  const {handling}=preparedDecision;
  // The existing transition sampler remains the ONLY rig-owned historical
  // writer. B1 assembles its result into one read-only policy decision.
  const sample=sampleHandlingTransition(r,p,handling);
  const decision=resolveOperatorPoseDecision(p,preparedDecision,sample);
  const {action:actionState}=decision;
  const {treatmentActive,reloadActive,reloadProgress,reloadMode,
    throwAge,throwActive,doorAge,doorActive,gripWeight,handOwners,
    physicalContact,equipmentActive}=actionState;
  const anchoredAction=p.anchoredActionTorso!==false&&!p.down&&!p.surrender&&!p.firing&&!p.poseV3StrictContact&&!p.handlingOverride&&!p.transportPatient&&!loaded&&!transportContact&&
    (groundWeight>0||reloadActive||doorActive&&!treatmentActive&&!throwActive&&!equipmentActive);
  const {manual:manualShort,rawProgress:manualRaw}=decision.shortStock;
  const {active:activeTransition,authoredLabSwitch}=decision.transition;
  const {profile,upperBody:upperBodyPlan,poseWeight}=decision;
  const runtimePose=authoredRuntimePose(handling,p.weapon,p.weaponConfiguration);
  const runtimeContacts=resolveRuntimeContacts(p.weapon,p.weaponConfiguration)?.contacts;
  const referenceAim=!!runtimePose&&['ready','point','ads'].includes(handling);
  const authoredOwner=!!(runtimePose||runtimeContacts)&&!p.poseV3StrictContact&&!p.down&&!p.surrender&&!p.unarmedPreview&&(!p.firing||referenceAim)&&!reloadActive&&!treatmentActive&&!doorActive&&!throwActive&&!equipmentActive&&!physicalContact&&!transportContact&&!loaded&&!p.primaryGrounded&&!p.secondaryReload&&!p.studioGesture&&!p.civilianGesture&&handOwners.left==='weapon'&&handOwners.right==='weapon'&&(!p.secondarySwitch||p.secondarySwitch.fraction===0&&p.secondarySwitch.active==='primary'&&p.secondarySwitch.desired==='primary');
  // Explicit laboratory stances can shift the chest/weight. Live combat
  // retains the authoritative shot-time muzzle/chest transform until the
  // equivalent shot-time balance transform is integrated.
  r.handlingProfile=profile;
  const familyLow=lowReadyFamilyFit(p.weaponConfiguration);
  // Smoothly retire the relaxed hold when accelerating, aiming, reloading
  // or engaging. All combat-facing muzzle fits retain their original data.
  // Retire old independent stock/grip/yaw/elbow offsets. Stationary AR/AK
  // low-ready is handled by ONE coupled physical solution below, while
  // ADS, reload, moving and all non-family weapons retain their old path.
  const relaxedLowReady=0;
  // A pivot requires the stance to catch up with requested facing.
  // In replay/lab this orientation is reconstructed by time, never dt.
  // The pelvis yaw has exactly ONE final writer, after contact scheduling.
  // Live/replay use the recorded pelvis state; the isolated lab uses its
  // scheduler on pivots and a bounded turn toward motor facing otherwise.
  const motorYaw=-hipTarget;
  const scheduledYaw=p.pelvisYaw??(r.footsteps.mode==='pivot'?
    r.footsteps.pelvisYaw:undefined);
  const patientFrame=p.down?p.transportPatient:undefined;
  // Resolve the explicit physical frame before any dependent body or limb yaw.
  r.legacyYaw=patientFrame?-patientFrame.heading:p.loadedTransport?.mode==='drag'?-p.heading:scheduledYaw??(p.deterministic||discontinuity||!r.lastPose?
    motorYaw:approach(r.legacyYaw,motorYaw,3.8,dt));
  if(ground&&!patientFrame){
    const delta=-ground.heading-r.legacyYaw;
    r.legacyYaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*smooth(downProgress/.52);
  }
  const headingYaw=r.legacyYaw;
  const aimLevel=clamp(p.aimBlend??(p.aiming?1:0),0,1);
  // Physical bob fades out before firing: live muzzle geometry remains the
  // same fixed-step weapon solution used by ballistics.
  const freeMotion=p.down||p.surrender||p.firing?0:
    clamp((.32-aimLevel)/.32,0,1);
  // HA18: the body already transmits ground impacts. Do not amplify the
  // same foot impulse a second time in an independently rattling rifle.
  // This changes only free carry; aim, shots and authored inspection stay exact.
  const steadyCarryEligible=p.steadyUpperBody!==false&&
    !p.handlingOverride&&!p.unarmedPreview&&!p.aiming&&!p.firing&&
    (handling==='low'||handling==='high'||handling==='ready')&&
    !p.down&&!p.surrender&&!reloadActive&&!treatmentActive&&!throwActive&&
    !doorActive&&!equipmentActive&&!physicalContact&&!transportContact&&!loaded&&
    !p.secondaryReload&&!p.lockpickActive&&!p.obstruction&&!p.clearanceBlocked;
  // Protect every active contact/weapon owner and explicit inspection.
  // Ordinary carry has one chest and one set of gun-relative hands.
  const steadyCarryMotion=steadyCarryEligible&&!!p.replayFeet;
  const cohesiveEligible=p.cohesiveUpperBody!==false&&steadyCarryEligible&&
    !p.poseV3StrictContact&&!p.primaryGrounded&&!p.flashActive&&!kick&&!bash.active&&
    !p.studioGesture&&!p.civilianGesture&&!p.transportPatient&&
    !(p.traversalProgress??0)&&!(p.interactionCrouch??0)&&
    (p.hitAge??100)>=.4&&
    (!p.secondarySwitch||p.secondarySwitch.fraction===0&&p.secondarySwitch.active==='primary'&&p.secondarySwitch.desired==='primary')&&
    (!p.retentionTransition||p.retentionTransition.weight===0&&p.retentionTransition.mode===null&&p.retentionTransition.desired===null);
  const cohesive=cohesiveEligible&&!!p.replayFeet;
  // Older or isolated presentation samples can lack recorded feet. Preserve
  // their existing locomotion and only use bounded passive weapon yaw/contact.
  const passiveFallback=cohesiveEligible&&!p.replayFeet&&p.naturalCarryMotion!==false&&
    p.consolidatedCarry!==false&&aimLevel<.01&&p.clearanceBlend===undefined&&
    handOwners.left==='weapon'&&handOwners.right==='weapon'&&!p.handlingTransition&&
    !activeTransition;
  const cohesion=cohesive?1-smooth(aimLevel/.20):0;
  const cohesiveGrip=cohesive&&aimLevel<.01&&(handling==='low'||handling==='high')&&
    p.clearanceBlend===undefined;
  // HA22: select one passive owner for all ordinary shoulder-fired carries.
  // Older diagnostic flags still opt out as a group for exact historical A/B.
  const consolidated=p.consolidatedCarry!==false&&p.naturalCarryMotion!==false&&
    cohesive&&aimLevel<.01&&p.clearanceBlend===undefined&&
    (handling==='low'||handling==='high'||handling==='ready')&&
    handOwners.left==='weapon'&&handOwners.right==='weapon';
  const natural=p.naturalCarryMotion!==false&&(cohesiveGrip||consolidated);
  const cadence=consolidated?samplePelvisCadence(p.replayFeet??targets):
    sampleCarryCadence(targets,physicalSpeed,p.turning);
  // Pelvis motion is locomotion, not weapon handling. In particular Lab
  // HOLD uses READY rather than the gameplay LOW carry; both must use the
  // same centered hips. Never re-enable centroid sway on a passive stance
  // switch or on the last frame of a walk. Static authored poses/actions
  // retain their own transform owners.
  const pelvisEligible=p.naturalPelvisMotion!==false&&!p.handlingOverride&&
    !p.poseV3StrictContact&&!p.down&&!p.surrender&&!p.firing&&!p.aiming&&aimLevel<.01&&
    !reloadActive&&!treatmentActive&&!throwActive&&!doorActive&&!equipmentActive&&
    !physicalContact&&!transportContact&&!loaded&&!p.transportPatient&&!p.secondaryReload&&
    !p.lockpickActive&&!kick&&!bash.active&&!p.flashActive&&!p.studioGesture&&!p.civilianGesture&&
    !p.primaryGrounded&&!(p.traversalProgress??0)&&!(p.interactionCrouch??0)&&
    !(p.coverStanceDrop??0)&&(p.hitAge??100)>=.4&&
    (!p.secondarySwitch||p.secondarySwitch.fraction===0&&p.secondarySwitch.active==='primary'&&p.secondarySwitch.desired==='primary')&&
    (!p.retentionTransition||p.retentionTransition.weight===0&&p.retentionTransition.mode===null&&p.retentionTransition.desired===null);
  // Use the recorded phase evidence, even when an old contact needs the
  // existing position guard. A reset shoe must not also flip the hip pulse.
  const pelvisCadence=samplePelvisCadence(p.replayFeet??targets);
  const pelvisSide=sampleOperatorPelvisSide(r,p,pelvisEligible?
    naturalPelvisSide(pelvisCadence,p.gait,p.posture,p.injury):undefined,dt,discontinuity);
  // Passive locomotion consumes the resolved body heading. An old firing
  // bearing must not rotate a walking chest or a carried sidearm.
  const tracking=!!p.contactTimeline&&p.handlingIntent==='look'&&!physicalContact&&!doorActive;
  const alignedCarryHeading=!tracking&&!p.aiming&&!p.firing&&aimLevel<.01&&physicalSpeed>3&&!p.handlingOverride?p.heading:p.shotHeading??p.heading;
  const turn=turnHierarchy({pelvisYaw:headingYaw,
    bodyHeading:p.heading,targetHeading:alignedCarryHeading,
    speed:physicalSpeed,aiming:p.aiming,tracking,
    attentionHeading:tracking?p.attentionHeading:undefined});
  // Never smooth from frame.chest.rotation.y. Later body sway, stance and
  // coordinated IK add offsets to that Euler, which must not persist as
  // the next frame's starting point.
  if(natural){
    const bodyDelta=diff(headingYaw,-p.heading);
    const targetDelta=diff(headingYaw,-alignedCarryHeading);
    turn.chestYaw=passiveChestTurn(bodyDelta)*.82+passiveChestTurn(targetDelta)*.18;
    // Preserve the authored gaze when the pelvis is still catching up
    // with a turn. The passive locomotion target is not the watch point.
    if(tracking&&p.attentionHeading!==undefined){
      turn.headYaw=authoredHeadYaw(headingYaw,turn.chestYaw,p.attentionHeading);
    }else turn.headYaw=passiveChestTurn(targetDelta-turn.chestYaw,.43);
  }
  const turns=sampleOperatorTurnAngles(r,p,turn,dt,discontinuity);
  frame.chest.rotation.y=turns.chest;
  const authoredSuppressed=p.down||p.surrender||p.firing||reloadActive||throwActive||
        treatmentActive||doorActive||equipmentActive||!!physicalContact||
        !!kick||bash.active||!!p.lockpickActive||!!p.transportContact||
        !!p.loadedTransport||!!p.transportPatient||!!p.secondaryReload||
        (!!p.secondarySwitch&&(p.secondarySwitch.fraction>0||
          p.secondarySwitch.active!=='primary'||p.secondarySwitch.desired!=='primary'))||
        (!!p.retentionTransition&&(p.retentionTransition.weight>0||
          p.retentionTransition.mode!==null||p.retentionTransition.desired!==null))||
        !!p.studioGesture||!!p.civilianGesture||!!activeTransition&&!consolidated||
        (p.traversalProgress??0)>0||(p.interactionCrouch??0)>0||
        (p.coverStanceDrop??0)!==0||p.flashActive||
        (p.hitAge??100)<.4;
  const traumaExclusive=reloadActive||treatmentActive||throwActive||doorActive||equipmentActive||
    !!physicalContact||!!kick||bash.active||!!p.secondaryReload||!!p.studioGesture||
    !!p.civilianGesture||!!activeTransition||(p.traversalProgress??0)>0;
  const npc=p.npcExpressionEvidence?npcExpression(p.npcExpressionEvidence,p.seconds,targets,physicalSpeed,
    !!p.transportPatient||!!p.loadedTransport||!!p.transportContact||p.down||p.firing||p.aiming||
    reloadActive||treatmentActive||doorActive||throwActive||equipmentActive||!!physicalContact||
    !!p.studioGesture||!!p.flashActive||!!kick||bash.active):undefined;
  const trauma=p.authoredTraumaPreview?traumaExpression({injury:p.injury,region:p.hitRegion,
    age:p.hitAge,severity:p.hitSeverity,heading:p.heading,hitYaw:p.hitYaw,
    speed:physicalSpeed,feet:p.replayFeet?targets:undefined,down:p.down,downProgress,
    fall:p.downPose,clearance:p.downClearance,flash:p.flashActive,
    aim:p.aimBlend??(p.aiming?1:0),firing:p.firing,exclusive:traumaExclusive,
    transport:!!p.transportPatient||!!p.transportContact||!!p.loadedTransport,surrender:p.surrender}):undefined;
  const interactionCandidate=p.authoredInteractionPreview?interactionExpression({
    owners:handOwners,contact:physicalContact,doorActive,
    doorWeight:gripWeight>0?gripWeight:p.lockpickActive?smooth(doorAge/.32):
      smooth(doorAge/.32)*(1-smooth((doorAge-.62)/.48)),
    lockpick:p.lockpickActive,lockpickProgress:p.lockpickProgress,
    equipment:equipmentActive,equipmentProgress:p.equipmentInteraction?.progress,
    traversal:p.traversalProgress,impact:kick?.brace??bash.weight,
    speed:physicalSpeed,aim:p.aimBlend??(p.aiming?1:0),
    down:p.down,surrender:p.surrender,firing:p.firing,
    exclusive:reloadActive||treatmentActive||throwActive||!!p.transportContact||
      !!p.loadedTransport||!!p.transportPatient||!!p.secondaryReload||!!p.studioGesture||
      !!p.civilianGesture||!!p.flashActive||(p.hitAge??100)<.4||!!activeTransition,
    grounded:!!p.replayFeet&&!kick&&(p.traversalProgress??0)===0&&
      targets.every(f=>f.contact&&f.phase==='planted')
  }):undefined;
  const idleCandidate=p.authoredIdlePreview?authoredIdleAt(
    p.idleLifeSeconds??p.seconds,p.appearanceSeed??0,{
      speed:physicalSpeed,aiming:p.aiming||(p.aimBlend??0)>.08,
      firing:p.firing,reloading:reloadActive,down:p.down,surrender:p.surrender,
      exclusiveAction:authoredSuppressed||!!p.handlingOverride||
        handOwners.left!=='weapon'||handOwners.right!=='weapon',
      precontact:p.precontact,injury:p.injury,blocked:p.blocked,
      tension:p.handlingIntent==='engage'||p.handlingIntent==='look'||p.handlingIntent==='pie'?1:0,
      recovery:p.motionImpulse?.brake,turning:p.turning,
      grounded:!!p.replayFeet&&targets.every(f=>f.contact&&f.phase==='planted')
    }):undefined;
  const idleLife=idleCandidate??idleLifeAt(p.idleLifeSeconds??p.seconds,
    p.appearanceSeed??0,{speed:physicalSpeed,aiming:p.aiming||
      (p.aimBlend??0)>.16,firing:p.firing,reloading:p.reload>0,
      down:p.down,surrender:p.surrender,interacting:!!p.treatmentActive||
      p.traversalProgress!==undefined&&p.traversalProgress>0,
      precontact:p.precontact});
  // Presentation glances are layered on the clean head target, not fed
  // into next frame's approach() state.
  frame.head.rotation.y=turns.head+(tracking&&p.attentionHeading!==undefined?0:idleLife.glance);
  // Only ordinary contact-driven poses transfer reach authority to C4.
  // Preserve aimed muzzle geometry and named physical/authoring owners.
  // A display substitution is not a valid source anchor; do not mask C3.
  // A supplied standalone/Lab film does not transfer tactical reach authority.
  const finalPelvisEligible=p.contactTimeline!==undefined&&!!p.replayFeet&&p.hybridSupport===true&&
    targets[0]===p.replayFeet[0]&&targets[1]===p.replayFeet[1]&&
    !authoredSuppressed&&!p.aiming&&aimLevel<.01&&!p.handlingOverride&&
    !p.poseV3StrictContact&&!p.primaryGrounded&&!p.primaryPlacement&&
    !p.labSeat&&!p.workbenchBodyPreview&&!p.restrained&&!p.custodyWalking;
  const motion=bodyFromContacts({velocity:p.down?0:physicalSpeed,
    deferReachConstraint:finalPelvisEligible,
    heading:p.heading,travelYaw,turning:p.turning,
    injury:p.injury,posture:p.posture,feet:targets,gait:p.gait,
    down:p.down,surrender:p.surrender,
    hybridSupport:p.hybridSupport,acceleration:p.acceleration,
    naturalCarryTransfer:natural?cadence.transfer:undefined,pelvisHeading:natural||pelvisEligible?-headingYaw:undefined,
    pelvisSideOverride:pelvisSide,
    motionImpulse:p.motionImpulse,blocked:p.blocked,
    seconds:p.seconds,personalPhase:r.personality.phase,
    personalLooseness:r.personality.looseness,
    tacticalTension:p.aiming||p.handlingIntent==='engage'||
      p.handlingIntent==='pie'||p.handlingIntent==='look'?1:
      p.handlingIntent==='door'||p.posture==='crouch'?.55:0,
    weaponWeight:p.weapon==='shotgun'?1.30:
      p.weapon==='rifle'?1.19:p.weapon==='smg'?.83:1,
    position:{x:p.x,y:p.z}});
  // HA2: explicit Lab audition only, before body transforms and existing IK.
  // Actual action owners take precedence; never change recorded foot targets.
  const manipulationAccent=!!p.authoredManipulationPreview&&manipulationAllowed({
    firing:p.firing,down:p.down,surrender:p.surrender,flash:p.flashActive,
    transport:!!p.transportContact||!!p.loadedTransport||!!p.transportPatient,
    competingContact:!!physicalContact||doorActive||treatmentActive||!!kick||bash.active||
      !!p.lockpickActive||!!p.studioGesture||!!p.civilianGesture});
  const visualLoad=p.authoredEquipmentWeightPreview?visualEquipmentLoad(r,
    r.root.userData.fieldworkLightingAppearanceKey??'',p.equipment,
    p.weaponConfiguration?.weapon===p.weapon?p.weaponConfiguration:undefined,p.unarmedPreview):undefined;
  const loadExpression=visualLoad&&p.replayFeet?loadedBodyExpression({load:visualLoad,speed:physicalSpeed,
    feet:targets,acceleration:p.acceleration,drive:p.motionImpulse?.drive,brake:p.motionImpulse?.brake,
    aim:p.aimBlend??(p.aiming?1:0),suppressed:authoredSuppressed||!!p.handlingOverride,
    blocked:p.blocked,direction:travelYaw-p.heading}):undefined;
  const authoredLocomotion=p.authoredLocomotionPreview&&p.replayFeet?
    sampleAuthoredLocomotion({velocity:physicalSpeed,heading:p.heading,
      travelYaw,feet:targets,gait:p.gait,posture:p.posture,injury:p.injury,
      unarmed:p.unarmedPreview,load:visualLoad&&!p.handlingOverride&&!p.aiming&&!(p.aimBlend??0)?
        Math.max(visualLoad.load,p.authoredLocomotionLoad??0):p.authoredLocomotionLoad,
      tension:p.aiming||p.handlingIntent==='engage'||p.handlingIntent==='pie'||
        p.handlingIntent==='look'?1:p.posture==='crouch'?.55:0,
      aim:p.aimBlend??(p.aiming?1:0),blocked:p.blocked,
      suppressed:authoredSuppressed}):undefined;
  if(authoredLocomotion){
    // Aiming retains the existing chest/weapon geometry. Knee bend
    // directions alone may still express movement without moving shoes.
    const hipGain=1-clamp(p.aimBlend??(p.aiming?1:0),0,1);
    motion.pelvisY+=(authoredLocomotion.pelvisY??0)*hipGain;
    motion.torsoForward+=authoredLocomotion.torsoForward??0;
    motion.torsoSide+=authoredLocomotion.torsoSide??0;
    motion.torsoYaw+=authoredLocomotion.torsoYaw??0;
    motion.chestLift+=authoredLocomotion.chestLift??0;
    motion.headCounter+=authoredLocomotion.headCounter??0;
    motion.headPitchCounter+=authoredLocomotion.headPitchCounter??0;
  }
  // HA4: recorded event age and existing contact phase only; action owners win.
  const authoredTransition=p.authoredTransitionPreview&&p.replayFeet&&!authoredSuppressed?
    sampleAuthoredTransitions({velocity:physicalSpeed,heading:p.heading,
      travelYaw,pelvisYaw:p.pelvisYaw,turning:p.turning,feet:targets,
      cues:p.momentumChoreography,gait:p.gait,posture:p.posture,injury:p.injury,
      aim:p.aimBlend??(p.aiming?1:0),blocked:p.blocked}):undefined;
  if(authoredTransition){
    const transition=authoredTransition;
    // Pelvis compression is handled by HA3 reach-aware composition below.
    motion.torsoForward+=transition.torsoForward??0;
    motion.torsoSide+=transition.torsoSide??0;
    motion.torsoYaw+=transition.torsoYaw??0;
    motion.chestLift+=transition.chestLift??0;
    motion.headCounter+=transition.headCounter??0;
    motion.headPitchCounter+=transition.headPitchCounter??0;
  }
  if(loadExpression){motion.torsoForward+=loadExpression.lean;motion.headPitchCounter+=loadExpression.head;}
  const workbenchSample=p.deterministic&&p.poseDiagnostics===true&&!authoredSuppressed?p.workbenchBodyPreview:undefined;
  if(workbenchSample){
    const channels=['torsoForward','torsoSide','torsoYaw','chestLift','headCounter','headPitchCounter'] as const;
    const sampled=composeBodyLayer(motion,workbenchSample,channels);
    for(const c of channels)motion[c]=sampled[c]??motion[c];
  }
  // Pack follows the torso with restrained inertia, not separate timing.
  const packMotion=visualLoad?loadedPackMotion(p.acceleration??0,motion.torsoSide,visualLoad,
    p.motionImpulse?.drive??0,p.motionImpulse?.brake??0,authoredSuppressed||p.aiming||!!p.handlingOverride):
    packInertia(p.acceleration??0,motion.torsoSide);
   const packMotionScale=r.visualKit.packPreview.motionScale??0;
  attachments[EAI.pack].position.set(-8.2,0,
    packMotion.side*r.personality.packScale*packMotionScale);
  equipment.packEuler.z=packMotion.lean*r.personality.packScale*packMotionScale;
  attachments[EAI.pack].quaternion.setFromEuler(equipment.packEuler);
  // Wide side-steps need a physical lowering of the center of mass,
  // not a longer limb or a shoe teleported away from its world anchor.
  // Build 184: the balance solver already accounts for reachable hip
  // height. Do not apply another independent stance-radius correction.
  const neutralHip=LEG_HIP_HEIGHT-crouch;
  // Stage 1: one standing hip/leg calibration for all weapon holds AND the
  // unarmed mannequin. The lift applies to pelvis and chest together;
  // it never moves planted feet or stretches the two-bone skeleton.
  // Shot-time muzzle elevation consumes this same pure rise.
  // Unarmed NPCs use a continuous, evidence/pose-time crouch signal.
  // Fade the standing 3-unit leg-rest rise WITH the pelvis drop, rather
  // than keeping it elevated through the crouch and popping at the end.
  const mannequinLift=legRestRise(physicalSpeed,p.posture,
    p.down,p.surrender)*(p.unarmedPreview||groundWeight>0||lowRest>0?
      1-clamp(p.interactionCrouch??0,0,1):1);
  const stanceHip=neutralHip+motion.pelvisY-bash.brace;
  frame.hip.position.y=Math.max(
    17.35-crouch-buckle*8-kneelHipDrop,
    stanceHip-buckle*8-kneelHipDrop);
  frame.hip.position.y-=poseWeight*profile.stanceCompression;
  // The pelvis lifts WITH the upper body; it never drives its visual
  // shell up into a stationary chest.
  frame.hip.position.y+=mannequinLift;
  // The pelvic shell accepts support rotation but is not a second
  // independent writer of the world/root heading or foot anchors.
  frame.hip.rotation.x=pelvisSide!==undefined?
    -pelvisSide*.030:clamp(-motion.support*physicalSpeed/72*.022,-.03,.03);
  const kickSupportSide=kick?(p.kickFoot===0?1:-1):0;
  frame.hip.position.z=motion.pelvisSide+
    poseWeight*profile.pelvisShift+
    kickSupportSide*(kick?.brace??0);
  // Preserve the actual last displayed pelvis on rapid Lab retargets;
  // knees are re-solved from planted ankles, never independently lerped.
  if(authoredLabSwitch&&activeTransition?.authoredHip){
    const t=lowReadyBlendPhase(activeTransition.alpha);
    frame.hip.position.lerpVectors(
      activeTransition.authoredHip.position,frame.hip.position,t);
    const fromQ=scratch.poseBlendFrom.setFromEuler(
      activeTransition.authoredHip.rotation);
    const toQ=scratch.poseBlendTo.setFromEuler(frame.hip.rotation);
    frame.hip.rotation.setFromQuaternion(fromQ.slerp(toQ,t),'XYZ');
  }
  p.observePelvisRequest?.({stage:'support-composed',time:p.seconds,hip:frame.hip.position.toArray(),
    chest:frame.chest.position.toArray(),root:frame.root.position.toArray()});
  const torso=natural?naturalCarryTorso(motion,physicalSpeed,travelYaw-p.heading,p.posture==='crouch',cohesion,cadence,p.gait==='run'):
    cohesiveTorso(motion,physicalSpeed,travelYaw-p.heading,p.posture==='crouch',cohesion);
  // A carried firearm is held against the chest, not stabilized against
  // every small step-driven chest yaw. The thorax supplies its entire
  // step response. Keep genuine turn/aim direction and clearance intact.
  // The single chest cadence owns all passive body motion; remove the
  // second chest height contribution from instantaneous contact reach.
  if(consolidated){torso.pelvisY=0;}
  const weaponRest=physicalContact?.contact.intent==='weapon-rest'&&
    (!placement||placement.coverRest||physicalContact.contact.releasedAt!==null)?physicalContact:null;
  const carrySway=consolidated||cohesiveGrip?0:steadyCarryMotion?.32*(1-.75*cohesion):1;
  frame.chest.position.y=26-crouch+idleLife.breathe+torso.pelvisY+
    torso.chestLift*freeMotion-
    bash.brace*.4-buckle*7-kneelChestDrop+mannequinLift-
    poseWeight*profile.stanceCompression;
  // The small whole-body translation follows the pelvis; retain the
  // existing thorax counter-rotation without shearing the waist sideways.
  frame.chest.position.z=(pelvisSide!==undefined?pelvisSide*.85:torso.pelvisSide)+
    poseWeight*profile.pelvisShift*.45+
    kickSupportSide*(kick?.brace??0)*.60;
  frame.chest.rotation.z=torso.forward+idleLife.sway+
    (kick?.torsoLean??0)+bash.lean-
    poseWeight*profile.torsoLean-
    (p.posture==='crouch'?.075:0);
  frame.chest.rotation.x=clamp(p.injury===2?.07:p.injury===1?.025:0,0,.09)+
    torso.side;
  if(loaded){frame.chest.rotation.z-=loaded.torsoLean;
    frame.chest.rotation.x+=loaded.torsoSide+loaded.strideSway;}
  frame.chest.rotation.y+=torso.yaw+
    poseWeight*profile.torsoTurn+
    relaxedLowReady*(familyLow?.torsoTurn??0);
  // Passive-personnel passage is a small torso rotation before grip IK.
  // It never changes a planted foot, actual heading, or shot authorization.
  if(!p.down&&!p.surrender&&!p.aiming&&!p.firing&&!reloadActive&&
     !doorActive&&!treatmentActive&&!throwActive&&!equipmentActive&&!loaded)
    frame.chest.rotation.y+=clamp(p.personnelPassTurn??0,-.22,.22);
  // Ready->ADS lean is rotation, not a second translation of the chest.
  // The additional lean is compensated at the weapon transform below so
  // the aimed bore does not follow the torso into the floor.
  const aimReference=referenceAim?authoredRuntimePose('ads',p.weapon,p.weaponConfiguration):null;
  const readyReference=referenceAim?authoredRuntimePose('ready',p.weapon,p.weaponConfiguration):null;
  const authoredAimLean=authoredOwner&&aimReference&&readyReference?
    THREE.MathUtils.degToRad(clamp(aimReference.torso[2]-readyReference.torso[2],-18,0))*
    (p.handlingOverride==='ads'?1:p.handlingOverride==='point'?.5:aimLevel):0;
  frame.chest.rotation.z+=authoredAimLean-groundWeight*.72;
  const idleShape=idleStanceShape(p.precontact,idleLife.weight,p.appearanceSeed??0);
  frame.chest.rotation.z+=idleShape.lean;
  frame.chest.rotation.x+=idleShape.roll;
  frame.hip.position.y-=idleShape.compression;frame.chest.position.y-=idleShape.compression;
  if(authoredOwner&&runtimePose&&consolidated){
    const deg=THREE.MathUtils.degToRad;frame.chest.rotation.x+=deg(runtimePose.torso[0]);frame.chest.rotation.y+=deg(runtimePose.torso[1]);frame.chest.rotation.z+=deg(runtimePose.torso[2]);
  }
  if(p.unarmedPreview&&physicalSpeed<.5&&p.posture==='stand'&&
    !p.down&&!p.surrender){
    // Stable unarmed modeling reference. These transforms belong to
    // wardrobe presentation only; no replay/weapon/locomotion changes.
    frame.chest.rotation.x=0;
    frame.chest.rotation.z=0;
    frame.hip.rotation.x=0;
  }
  // A smaller head-only response can run in combat without shifting the
  // weapon/stock muzzle from the authoritative shot-time geometry.
  const sightEngagement=p.unarmedPreview?0:p.handlingOverride?1:
    p.down||p.surrender?0:clamp(p.aimBlend??(p.aiming?1:0),0,1);
  frame.head.position.y=10-sightEngagement*profile.headDrop;
  frame.head.rotation.x=p.unarmedPreview&&physicalSpeed<.5&&
    p.posture==='stand'&&!p.down?0:
    motion.headCounter+bash.head+poseWeight*profile.headPitch+
    idleLife.headDip;
  if(npc){
    if(!tracking||p.attentionHeading===undefined)frame.head.rotation.y+=npc.headYaw;
    frame.head.rotation.x+=npc.headPitch;
    if(p.unarmedPreview){frame.chest.rotation.z+=npc.chestLean;frame.chest.position.y+=npc.breath;}
  }
  frame.head.rotation.z=motion.headPitchCounter+(interactionCandidate?.headPitch??0)+(trauma?.headPitch??0);
  frame.head.rotation.x+=trauma?.headRoll??0;
  if(carrierAccent){frame.head.rotation.z+=carrierAccent.headPitch;frame.head.rotation.x+=carrierAccent.headRoll;}
  if(p.studioGesture){const {kind,weight}=p.studioGesture;const w=clamp(weight,0,1);
   if(kind==='stretch'){frame.head.rotation.z+=.17*w;frame.head.rotation.x-=.08*w;}
   if(kind==='watch'||kind==='gear'){frame.head.rotation.x+=.20*w;frame.head.rotation.y+=.12*w;}
   if(kind==='inspect'){frame.head.rotation.x+=.09*w;frame.head.rotation.y-=.16*w;}
  }
  // Apply the collapsing root transform before solving the legs.
  // Inverse full-body rotation holds each shoe in world-space contact
  // instead of sweeping planted boots through the floor during a fall.
  const reaction=hitStagger(p.hitRegion??'torso',
    p.hitYaw??p.heading,p.heading,
    p.hitAge===undefined?100:p.hitAge,p.hitSeverity??1);
  const injuryTilt=p.injury===2?.16:p.injury===1?.05:0;
  const collapse=fallAngles(p.downPose??'forward',downProgress,p.downClearance??1);
  const impactPulse=Math.sin(Math.PI*downProgress);
  const vaultPhase=Math.max(0,Math.min(1,p.traversalProgress??0));
  const vaultTuck=vaultPhase>0&&vaultPhase<1?
    Math.sin(Math.PI*vaultPhase):0;
  r.legacyPitch=patientFrame?0:p.surrender?-.22:
    p.down?collapse.x+reaction.forward*.12*impactPulse:
      -(injuryTilt+reaction.forward)-vaultTuck*.26;
  r.legacyRoll=patientFrame?patientFrame.roll:p.surrender?.09:
    p.down?collapse.z+reaction.side*.10*impactPulse:
      clamp(p.injury===2?.065:p.injury===1?.018:0,0,.08)+
      reaction.side;
  // HA10: resolve the same legacy flash roll before leg IK where no
  // action or firing pose claims the frame. Do not change its amplitude.
  const preIkFlash=!!p.authoredTraumaPreview&&!!p.flashActive&&!p.down&&!p.surrender&&
    !p.aiming&&!p.firing&&!traumaExclusive&&!p.transportPatient&&!p.transportContact&&!p.loadedTransport;
  if(preIkFlash)r.legacyRoll+=.10*Math.sin(p.seconds*24);
  // The scene translates the whole miniature to the motor's elevation.
  // Here only tuck the local torso. Avoid a second independent vertical arc.
  frame.root.position.y=p.surrender?-kneelRootDrop:p.down?collapse.y:
    -vaultTuck*2.8;
  // World-space anatomy is IDENTICAL to the old model:
  // canonicalRoot * legacyFrame(+90 Y) = original Euler(pitch,yaw,roll).
  const patientRoot=patientFrame?patientRootTransform(patientFrame,frame.root.scale.x):undefined;
  frame.root.quaternion.copy(patientRoot?.quaternion??
    canonicalRootOrientation(r.legacyPitch,r.legacyYaw,r.legacyRoll));
  if(patientFrame&&patientRoot){
    const patient=patientFrame;
    frame.root.position.copy(patientRoot.position);
    if(ground&&release>0){
      const settle=smooth(release);
      const rest=fallAngles(ground.pose,1,ground.space);
      frame.root.position.lerp(P(p.x,rest.y,p.z),settle);
      frame.root.quaternion.slerp(canonicalRootOrientation(rest.x,-ground.heading,rest.z),settle);
    }
    const resting=ground?smooth(release):0;
    frame.hip.position.lerp(P(patientHipOffset(patient),TRANSPORT_PATIENT_HIP_Y,0),1-resting);
    frame.hip.rotation.set(0,0,-.18*patientDrape(patient));
    frame.chest.position.lerp(P(0,TRANSPORT_PATIENT_CHEST_Y,0),1-resting);frame.chest.rotation.set(0,0,patientChestTilt(patient));
    frame.head.rotation.set(patientAccent?.headRoll??0,0,
      .25*patientDrape(patient)+(patientAccent?.headPitch??0));
  }
  p.observePelvisRequest?.({stage:'physical-root',time:p.seconds,hip:frame.hip.position.toArray(),
    chest:frame.chest.position.toArray(),root:frame.root.position.toArray()});
  const normalLowerExpression=p.authoredLowerBodyPreview&&p.replayFeet&&!authoredSuppressed&&!p.blocked?
    lowerBodyExpression({feet:targets,velocity:physicalSpeed,gait:p.gait,
      posture:p.posture,injury:p.injury,aim:aimLevel}):undefined;
  const bodyLegs=workbenchSample?composeBodyLayer({},workbenchSample,['pelvisY','pelvisForward','pelvisSide','kneeLeftForward','kneeRightForward','kneeLeftOutward','kneeRightOutward']):undefined;
  const lowerExpression=bodyLegs?{
    compression:normalLowerExpression?.compression??0,supportWeight:normalLowerExpression?.supportWeight??0,
    kneeForward:[bodyLegs.kneeLeftForward??0,bodyLegs.kneeRightForward??0] as const,
    kneeOutward:[bodyLegs.kneeLeftOutward??0,bodyLegs.kneeRightOutward??0] as const,
    pitch:normalLowerExpression?.pitch??[0,0] as const}:normalLowerExpression;
  if(bodyLegs&&(bodyLegs.pelvisY||bodyLegs.pelvisForward||bodyLegs.pelvisSide)){
    const inverse=legBodyInverse(scratch.bodyInverse,scratch.bodyEuler,r.legacyPitch,r.legacyYaw,r.legacyRoll);
    const ankles=scratch.relative;
    for(const i of [0,1] as const){
      const foot=targets[i];
      recordedAnkleLocal(ankles[i],foot,p.x,frame.root.position.y,p.z,inverse);
    }
    const shift=feasibleWorkbenchHipOffset({x:frame.hip.position.x,y:frame.hip.position.y,z:frame.hip.position.z},ankles,
      {x:bodyLegs.pelvisForward??0,y:bodyLegs.pelvisY??0,z:bodyLegs.pelvisSide??0});
    frame.hip.position.x+=shift.x;frame.hip.position.y+=shift.y;frame.hip.position.z+=shift.z;
    frame.chest.position.x+=shift.x;frame.chest.position.y+=shift.y;frame.chest.position.z+=shift.z;
  }
  p.observePelvisRequest?.({stage:'workbench',time:p.seconds,hip:frame.hip.position.toArray(),
    chest:frame.chest.position.toArray(),root:frame.root.position.toArray()});
  // HA5: a coupled vertical silhouette correction, immediately before the
  // one existing IK stage. Aiming, physical hand owners and trauma retain
  // their calibrated endpoints. Contact actions may get a hip-only accent.
  const postureRequest=p.authoredPosturePreview&&p.replayFeet&&!p.down&&
    !kick&&!p.transportPatient&&!p.loadedTransport&&!p.transportContact&&
    !p.firing&&!p.flashActive&&(p.hitAge??100)>=.4&&
    (p.traversalProgress??0)<=0?
    samplePostureTransition({posture:p.posture,weight:p.authoredPostureWeight,
      restRise:legRestRise(physicalSpeed,'stand'),aim:aimLevel,moving:physicalSpeed/72,
      surrender:p.surrender,kneel,custody:custodyWeight,
      interaction:p.interactionCrouch,coverDrop:p.coverStanceDrop,
      exclusiveAction:authoredSuppressed}):undefined;
  if(postureRequest&&postureRequest.hipY!==0&&!finalPelvisEligible){
    const inverse=legBodyInverse(scratch.bodyInverse,scratch.bodyEuler,r.legacyPitch,r.legacyYaw,r.legacyRoll);
    const ankles=scratch.relative;
    for(const i of [0,1] as const){
      const foot=targets[i];
      recordedAnkleLocal(ankles[i],foot,p.x,frame.root.position.y,p.z,inverse);
    }
    const dy=feasiblePostureOffset({x:p.unarmedPreview?frame.hip.position.x:0,
      y:frame.hip.position.y,z:frame.hip.position.z},ankles,postureRequest.hipY);
    frame.hip.position.y+=dy;
    if(postureRequest.coupled){
      const fraction=clamp(dy/postureRequest.hipY,0,1);
      frame.chest.position.y+=dy;
      frame.chest.position.x+=postureRequest.chestForward*fraction;
      frame.chest.rotation.z+=postureRequest.torsoLean*fraction;
      frame.head.rotation.z+=postureRequest.headPitch*fraction;
    }
  }
  p.observePelvisRequest?.({stage:'posture-expression',time:p.seconds,hip:frame.hip.position.toArray(),
    chest:frame.chest.position.toArray(),root:frame.root.position.toArray()});
  const combinedPelvisRequest=scratch.pelvisRequest.set(0,0,0);
  if(finalPelvisEligible){
    const inverse=legBodyInverse(scratch.bodyInverse,scratch.bodyEuler,r.legacyPitch,r.legacyYaw,r.legacyRoll);
    sampleStagedLegAnkles(scratch.relative,targets,frame.root,frame.legacyFrame,inverse,
      scratch.legRootInverse,scratch.legAdapterInverse);
    combinedPelvisRequest.y=postureRequest?.hipY??0;
  }
  if(lowerExpression||authoredTransition?.pelvisY||idleCandidate?.supportWeight||interactionCandidate?.compression||trauma?.compression||loadExpression?.compression){
    // The normal path already sampled both local ankles once. Legacy
    // physical and Lab poses retain their original expression adapter.
    const ankles=scratch.relative;
    if(!finalPelvisEligible){
      const inverse=legBodyInverse(scratch.bodyInverse,scratch.bodyEuler,r.legacyPitch,r.legacyYaw,r.legacyRoll);
      for(const i of [0,1] as const)recordedAnkleLocal(ankles[i],targets[i],p.x,frame.root.position.y,p.z,inverse);
    }
    const shift=(finalPelvisEligible?lowerBodyShiftRequest:feasibleLowerBodyShift)({
      x:p.unarmedPreview?frame.hip.position.x:0,
      y:frame.hip.position.y,z:frame.hip.position.z},ankles,targets,{
        compression:Math.min(.36,(lowerExpression?.compression??0)-
          (authoredTransition?.pelvisY??0)+(interactionCandidate?.compression??0)+(trauma?.compression??0)+(loadExpression?.compression??0)),
        // HA20's broad transfer already owns lateral hip motion. Do not
        // independently move the hip toward a second bearing centroid.
        supportWeight:natural||pelvisEligible?0:Math.max(lowerExpression?.supportWeight??0,idleCandidate?.supportWeight??0,interactionCandidate?.supportWeight??0,trauma?.supportWeight??0),
        kneeOutward:lowerExpression?.kneeOutward??[0,0],
        kneeForward:lowerExpression?.kneeForward??[0,0],pitch:lowerExpression?.pitch??[0,0]});
    if(finalPelvisEligible){combinedPelvisRequest.y+=shift.y;combinedPelvisRequest.z+=shift.z;}
    else{frame.hip.position.y+=shift.y;frame.hip.position.z+=shift.z;}
  }
  p.observePelvisRequest?.({stage:'lower-expression',time:p.seconds,hip:frame.hip.position.toArray(),
    chest:frame.chest.position.toArray(),root:frame.root.position.toArray()});
  const traumaLegs=trauma&&trauma.kneeForward.some(v=>v!==0)?{
    compression:lowerExpression?.compression??0,supportWeight:lowerExpression?.supportWeight??0,
    kneeForward:[(lowerExpression?.kneeForward[0]??0)+trauma.kneeForward[0],(lowerExpression?.kneeForward[1]??0)+trauma.kneeForward[1]] as const,
    kneeOutward:[(lowerExpression?.kneeOutward[0]??0)+trauma.kneeOutward[0],(lowerExpression?.kneeOutward[1]??0)+trauma.kneeOutward[1]] as const,
    pitch:lowerExpression?.pitch??[0,0] as const}:lowerExpression;
  // Resolve the chest hinge once, before weapon fitting and arm targets.
  // Legacy door reach may lean; sustained physical contacts retain their
  // calibrated action angle, not a second translation toward the handle.
  if(anchoredAction){
    if(doorActive&&!reloadActive&&!physicalContact&&gripWeight<=0&&p.doorPoint){
      const reach=p.lockpickActive?smooth(doorAge/.32):smooth(doorAge/.32)*(1-smooth((doorAge-.62)/.48));
      const forward=P(p.doorPoint.x-p.x,0,p.doorPoint.y-p.z).applyAxisAngle(P(0,1,0),-r.legacyYaw-frame.chest.rotation.y).x-frame.hip.position.x;
      frame.chest.rotation.z+=doorLeanAngle(forward,reach);
    }
    if((physicalContact?.contact.intent==='environment'||physicalContact?.contact.intent==='covering')&&!reloadActive&&!p.firing&&!p.aiming){
      const target=physicalContact.contact.anchor.point;
      const forward=(target.x-p.x)*Math.cos(p.heading)+(target.z-p.z)*Math.sin(p.heading);
      // A bounded hinge rotation, never a chest translation off the pelvis.
      const lowReach=clamp((16-target.y)/14,0,1);
      frame.chest.rotation.z-=(clamp((forward-9)*.008,.035,.12)+
        (physicalContact.contact.intent==='environment'?.38*lowReach:0))*physicalContact.weight;
    }
    attachChestAtWaist(frame.hip,frame.chest);
  }
  if(p.precontact==='supported'&&physicalContact?.contact.intent==='brace'&&!p.aiming&&!p.firing&&!p.down&&!p.surrender){
    frame.chest.rotation.z-=.13*physicalContact.weight;
    attachChestAtWaist(frame.hip,frame.chest);
  }
  const seat=p.labSeat&&!p.down&&!p.surrender&&!p.firing&&!p.aiming&&physicalSpeed<2?p.labSeat:undefined;
  const seatWeight=seat?smooth(clamp(seat.weight,0,1)):0;
  if(seat&&seatWeight>0){
    // Actual seat surface at 12 units; hip joint 2.4 above the cushion.
    // Both feet remain fixed while the same leg IK solves to the new hip.
    frame.hip.position.x+=(-clamp(seat.backward,0,10)-frame.hip.position.x)*seatWeight;
    frame.hip.position.y+=(clamp(seat.height+2.4,10,16)-frame.hip.position.y)*seatWeight;
    frame.chest.rotation.z-=.10*seatWeight;
    attachChestAtWaist(frame.hip,frame.chest);
  }
  if(finalPelvisEligible){
    // All soft offsets share one exact local-frame projection. Then the
    // final anatomical constraint resolves the remaining extension error.
    // No second contact advance, root edit or independent post-IK smoothing.
    const hip=legHipLocal(scratch.hips[0],frame.hip.position,0,!!p.unarmedPreview);
    const ankles=scratch.relative;
    const fraction=combinedPelvisRequest.lengthSq()>0?feasiblePelvisFraction(hip,ankles,combinedPelvisRequest):1;
    const dy=combinedPelvisRequest.y*fraction,dz=combinedPelvisRequest.z*fraction;
    frame.hip.position.y+=dy;frame.hip.position.z+=dz;
    frame.chest.position.y+=dy;frame.chest.position.z+=dz;
    if(postureRequest?.coupled){
      frame.chest.position.x+=postureRequest.chestForward*fraction;
      frame.chest.rotation.z+=postureRequest.torsoLean*fraction;
      frame.head.rotation.z+=postureRequest.headPitch*fraction;
    }
    hip.y=frame.hip.position.y;hip.z=frame.hip.position.z;
    const request=p.observePelvisConstraint?frame.hip.position.toArray():undefined;
    const resolved=constrainFinalPelvis(hip,ankles,targets[0].contact,targets[1].contact,
      17.35-crouch,2.4,1.2,scratch.finalPelvis);
    frame.hip.position.y+=resolved.y;frame.hip.position.z+=resolved.z;
    frame.chest.position.y+=resolved.y;frame.chest.position.z+=resolved.z;
    if(request)p.observePelvisConstraint?.({time:p.seconds,request,resolved:frame.hip.position.toArray(),
      supportResidual:resolved.supportResidual,swingResidual:resolved.swingResidual,feasible:resolved.feasible,tested:resolved.tested});
  }
  p.observePelvisRequest?.({stage:'pre-ik',time:p.seconds,hip:frame.hip.position.toArray(),
    chest:frame.chest.position.toArray(),root:frame.root.position.toArray()});
  // Keep passive torso requests within the shared turn budget before
  // upper-body publication. Authored actions retain their own anchors.
  if(p.contactTimeline&&!authoredSuppressed&&!p.aiming&&!p.handlingOverride&&!p.unarmedPreview)
    frame.chest.rotation.y=boundPassiveChestYaw(frame.chest.rotation.y);
  // Shift the folding hip, knees and shoulders together in local space,
  // keeping the motor pivot stationary throughout the fall.
  const tuck=ground&&!patientFrame&&downProgress<.65?
    P(ground.lean.x,0,ground.lean.y)
      .multiplyScalar(1-smooth((downProgress-.32)/.33))
      .applyQuaternion(new THREE.Quaternion().setFromEuler(
        new THREE.Euler(r.legacyPitch,r.legacyYaw,r.legacyRoll)).invert()):undefined;
  if(tuck)frame.hip.position.add(tuck);
  const legPose=applyOperatorLegIK(workingRig,p,scratch,targets,kick,headingYaw,smooth,authoredLocomotion,traumaLegs,!!workbenchSample||seatWeight>0,finalPelvisEligible,tuck);
  // B3: all eight lower-body transforms are now computed off-scene.
  // Only the final B2 publication may write those visible leg nodes.
  stageDirectOperatorPoseOutput(r,p,'lower-body',legPose);
  // Build 120: stock, both grips and forearm targets share a single rigid
  // firearm transform. The fit searches reachable posture before limb IK.
  const config=p.weaponConfiguration?.weapon===p.weapon?
    p.weaponConfiguration:undefined;
  if(r.visualWeapon!==p.weapon||
     !sameWeaponConfiguration(r.visualWeaponConfiguration,config)){
    const buildStart=profilePose?performance.now():0;
    // A weapon/platform or immutable attachment configuration changed.
    // Clear stale dropped geometry too, but do not rebuild an invisible
    // *second weapon* for every healthy actor on their first pose.
    // Dropped meshes are populated synchronously when the real pose first
    // shows them, so downing/surrender never produces an empty frame.
    for(const group of [r.weaponBody,r.droppedWeaponBody,
      r.weaponAccessories,r.droppedAccessories,r.detachedMagazine])
      clearWeaponSilhouette(group);
    const model=buildWeaponSilhouette(p.weapon,r.weaponSteel,r.weaponDark,config);
    // Preserve the read-only stock descriptor for the live fitted weapon.
    r.weaponBody.userData.visibleStockContact=
      model.userData.visibleStockContact??null;
    r.weaponBody.userData.retentionSockets=model.userData.retentionSockets??null;
    const retentionBounds=new THREE.Box3().setFromObject(model);
    // Capture before reparenting so cached samples use weapon-art coordinates.

    const retentionPoints=[...retentionShape([model],retentionBounds)];
    // Preserve source geometry for the shape compiler without traversing the
    // animated weapon parent in world space. Reparent after collecting below.
    while(model.children.length)r.weaponBody.add(model.children[0]);
    r.droppedWeaponBody.userData.visibleStockContact=null;
    // Detachable geometry is copied from precisely the same named AR/AK
    // magazine slot. No extra placeholder or alternate silhouette exists.
    const mounting=weaponLandmarks(p.weapon,config);
    const magazineSocket=mounting.magazine;
    // Shotguns feed individual shells through a permanent tube. Never clone
    // its named Arsenal magazine *body slot* into the detachable-hand rig.
    for(const mesh of p.weapon==='shotgun'?[]:r.weaponBody.children){
      if(!(mesh instanceof THREE.Mesh)||!mesh.name.startsWith('family-magazine-'))
        continue;
      const copy=mesh.clone();copy.geometry=mesh.geometry.clone();
      copy.position.x-=magazineSocket.x;copy.position.y-=magazineSocket.y;
      r.detachedMagazine.add(copy);
    }
    if(config){
      const accessories=buildWeaponAccessories(config,r.weaponSteel,r.weaponDark,
       r.weaponLensMaterial);
      const accessoryBounds=new THREE.Box3().setFromObject(accessories);
      retentionPoints.push(...retentionShape([accessories],accessoryBounds));
      retentionBounds.union(accessoryBounds);
      while(accessories.children.length)
       r.weaponAccessories.add(accessories.children[0]);
    }
    r.weaponBody.userData.retentionBounds=retentionBounds;
    r.weaponBody.userData.retentionShape=retentionPoints;
    const tip=mounting.muzzle;
    r.weaponBody.userData.heldShape=[...retentionPoints,P(tip.x,tip.y,tip.z)];
    r.weaponLightLens=r.weaponAccessories.getObjectByName('weapon-light-lens')??null;
    r.droppedLightLens=null;
    const slingMaterial=r.slingStraps[0]?.material;
    if(slingMaterial instanceof THREE.MeshStandardMaterial)
      slingMaterial.color.setHex(slingArtProfile(config?.slots.sling).color);
    r.visualWeapon=p.weapon;r.visualWeaponConfiguration=config;
    if(profilePose)weaponBuildMs+=performance.now()-buildStart;
  }
  if(r.weaponLightLens)r.weaponLightLens.visible=(p.mountedLightEmitting??!!p.weaponLightOn)&&
    !p.down&&!p.surrender;
  if(r.droppedLightLens)r.droppedLightLens.visible=false;
  const landmarks=weaponLandmarks(p.weapon,config);
  const data=weaponGrips(p.weapon,p.weaponConfiguration,
    handling,relaxedLowReady);
  const recoil=p.recoil??(p.firing?1.5:0);
  const rawRelativeYaw=-alignedCarryHeading-r.legacyYaw-
    frame.chest.rotation.y+(cohesiveGrip?torso.yaw:0);
  // A tucked gun has a much shorter reach envelope than an extended
  // one. Keep its authored yaw relative to the chest through a pivot.
  // Sine keeps the residual continuous when the turn crosses +/- pi.
  const turningShort=handling==='short'&&!p.firing&&!p.heldShotPose;
  const relativeYaw=consolidated?0:turningShort?
    passiveCarryTurn(rawRelativeYaw)*.35:
    natural||passiveFallback?passiveCarryTurn(rawRelativeYaw):rawRelativeYaw;
  const shoulderFor=(i:number,settled=false)=>{
    const sign=i===0?-1:1;
    const base=i===0?ANATOMY.shoulderLeft:ANATOMY.shoulderRight;
    // A modular rifle's approved low-ready shoulders are the *actual*
    // anatomical joints. The explicit Lab pose formerly shifted both
    // shoulders .42 units downward, invalidating the physical pose that
    // gameplay already used. Other handling modes retain their profiles.
    const shoulderWeight=handling==='low'&&
      !!p.weaponConfiguration?.build?0:poseWeight;
    const target=P(base.x+shoulderWeight*(i===0?
      profile.supportShoulderForward:profile.firingShoulderForward)+(i===0?REST_SHOULDER_REACH*(weaponRest?.weight??0):0),
      base.y+shoulderWeight*profile.shoulderLift,
      base.z-sign*shoulderWeight*profile.shoulderInward);
    // Existing modular low ready uses fixed anatomical anchors. Blend
    // *from the rendered old shoulder* when the Lab enters that mode,
    // otherwise the first frame can still pop despite a smooth gun.
    if(authoredOwner&&runtimePose){
      const key=i===0?'supportShoulder':'firingShoulder';
      const requested=referenceAim&&aimReference&&readyReference?
        P(...readyReference.targets[key]).lerp(P(...aimReference.targets[key]),
          p.handlingOverride==='ads'?1:p.handlingOverride==='point'?.5:aimLevel):
        P(...runtimePose.targets[key]);
      const delta=requested.sub(target);const limit=referenceAim&&i===0?4.8:2;
      if(delta.length()>limit)delta.setLength(limit);target.add(delta);
    }
    const source=authoredLabSwitch&&!settled?activeTransition?.authoredArms?.[i]:null;
    return source?source.shoulder.clone().lerp(
      target,lowReadyBlendPhase(activeTransition!.alpha)):target;
  };
  // On short-stock release, the visible shoulder blends from the previous
  // pose, but grip candidates must be evaluated against the *fixed final*
  // shoulder. Otherwise reachable handguard fractions switch halfway
  // through the blend and the support elbow swings backwards.
  const shortRelease=authoredLabSwitch&&
    activeTransition?.from==='short'&&activeTransition.to!=='short';
  const supportSearchShoulder=(i:number)=>{
    if(!shortRelease)return shoulderFor(i);
    const sign=i===0?-1:1;
    const base=i===0?ANATOMY.shoulderLeft:ANATOMY.shoulderRight;
    const end=handlingProfile(handling,p.weapon);
    const weight=handling==='low'&&
      !!p.weaponConfiguration?.build?0:poseWeight;
    return P(base.x+weight*(i===0?
      end.supportShoulderForward:end.firingShoulderForward),
      base.y+weight*end.shoulderLift,
      base.z-sign*weight*end.shoulderInward);
  };
  // The coupled solution is deliberately restricted to relaxed, stationary,
  // two-handed AR/AK presentation. Combat aim and shot-time geometry remain
  // on the existing authoritative pose path.
  const coupledConfig=p.weaponConfiguration?.weapon===p.weapon?
    p.weaponConfiguration:undefined;
  // A reload starts from an already validated stationary two-handed
  // low-ready rifle hold. On the V3 Lab preview ONLY, seed the reload
  // weapon with that fit instead of abruptly switching to legacy IK.
  // Do not use the coupled idle *arm* solution during the active reload:
  // the magazine hand is released and needs independent action IK.
  const {previewReloadSeed,coupledEligible:eligible}=upperBodyPlan;
  const poseEnvelope=upperBodyPlan.envelopeRequired?
    poseClearanceEnvelope(clothing.armorStyle,clothing.rigStyle,clothing.top):null;
  let coupled:CoupledLowReadySolution|null=null;
  let reloadSeed:CoupledLowReadySolution|null=null;
  if(eligible&&coupledConfig&&!p.progressiveReady){
    const look=clothing;
    const shoulders:[THREE.Vector3,THREE.Vector3]=[
      shoulderFor(0),shoulderFor(1)];
    const solveAtTorsoYaw=(assistYaw:number)=>{
      // Offset chest yaw and subtract it from chest-local weapon yaw:
      // the physical shoulder axes and weapon/hand contacts stay coherent.
      const localYaw=relativeYaw-assistYaw;
      return cachedCoupledUpperBody(r,{
        weapon:p.weapon,configuration:coupledConfig,
        envelope:poseEnvelope!,shoulders,localYaw,poseWeight,
        allowVisualOverlap:!!p.poseV3Preview&&!p.poseV3StrictContact
      },assistYaw===0).result;
    };
    // Only the explicit Lab query may audition body/weapon coupling.
    // Normal gameplay, replay and authoritative aim retain original yaw.
    const previewAssist=p.poseV3Preview===true&&
      p.handlingOverride==='low';
    const selected=chooseTorsoAssist(solveAtTorsoYaw,previewAssist,
      look.armorStyle==='plate-heavy'?shoulders[1]:undefined);
    coupled=selected?.solution??null;
    const torsoAssistYaw=selected?.yaw??0;
    if(previewAssist)frame.chest.rotation.y+=torsoAssistYaw;
    r.root.userData.lowReadyPoseReport=diagnosticsEnabled?{
      status:coupled?.status??'unresolved',
      mode:coupled?.mode??'unresolved',weapon:p.weapon,
      fittingYaw:relativeYaw-torsoAssistYaw,torsoAssistYaw,
      fittingShoulders:shoulders.map(v=>v.toArray()),
      armor:look.armorStyle,rig:look.rigStyle,top:look.top,
      penetration:coupled?.penetration??null,
      softContact:coupled?.softContact??null,
      poseQuality:coupled?.quality??null,
      elbowLeft:coupled?.arms[0].joint.toArray()??null,
      elbowRight:coupled?.arms[1].joint.toArray()??null,
      supportFraction:coupled?.supportFraction??null,
      candidates:coupled?.candidates??0}:null;
    if(previewReloadSeed){
      // Preserve actual firearm contacts, but never keep the static
      // support elbow during the released-hand reload animation.
      reloadSeed=coupled;coupled=null;
    }
  }else r.root.userData.lowReadyPoseReport=null;
  // Explicit stationary high/low Workbench poses are authoring references:
  // no independent tactical torso-turn or breathing sway may rotate the
  // displayed rifle away from the exported XYZ weapon transform.
  const authoringCarry=(p.handlingOverride==='high'||
    p.handlingOverride==='low')&&physicalSpeed<.2;
  // Only a transition needs a changing rigid fit. The settled carry
  // seats the same gun once; it follows the moving chest as a unit.
  const fixedCarry=consolidated&&!activeTransition;
  r.root.userData.passiveCarryOwner=consolidated?'chest-local':null;
  r.root.userData.runtimePoseOwner=authoredOwner?'authored':null;
  r.root.userData.actionTorsoOwner=anchoredAction?'waist-hinge':null;
  const displayLateralClearance=placement?.shoulderOffset!==undefined;
  let fit=fixedCarry?settledPassiveFit(r,{weapon:p.weapon,handling,configuration:config,
    armorPush:equipmentStockPush(p.equipment),shoulderOffset:p.shoulderOffset,shoulderPullback:p.shoulderPullback,displayLateralClearance}):
    reloadSeed?.fit??coupled?.fit??fitWeaponPose({weapon:p.weapon,handling,
    configuration:p.weaponConfiguration,shoulderOffset:p.shoulderOffset,displayLateralClearance,
    shoulderPullback:p.shoulderPullback,
    // Explicit Lab short-stock is the exact XYZ pose exported from the
    // Workbench, without the automatic director's small facing offset.
    // Live actor-relative yaw remains the shared shot/render authority.
    yaw:manualShort&&p.handlingOverride==='short'||authoringCarry?
      0:relativeYaw,
    recoil,clearanceRetraction:p.clearanceRetraction,
    shortCompression:manualRaw??p.shortCompression,shortRoute:p.shortRoute,
    visualCompact:placement?.visualCompact,
    shortFrom:p.clearanceShortFrom??shortStockSourceHandling(
      p.aimBlend??(p.aiming?1:0),moving,p.weapon,!!p.friendlyNear),
    relaxedLowReady,
    swayYaw:authoringCarry?0:motion.weaponYaw*freeMotion*carrySway*(1-.35*(weaponRest?.weight??0)),
    swayPitch:authoringCarry?0:motion.weaponPitch*freeMotion*carrySway*(1-.35*(weaponRest?.weight??0)),
    armorPush:equipmentStockPush(p.equipment),
    // Non-firing movement and manipulation cannot retain stale visual ADS.
    // This affects only carry presentation, never shot-time muzzle authority.
    aimBlend:p.handlingOverride?undefined:
      p.handlingIntent==='run'||p.handlingIntent==='traverse'||
      p.handlingIntent==='reload'||p.handlingIntent==='treat'?0:
      p.aimBlend??(p.aiming?1:0),
    blendFrom:p.clearanceBlend!==undefined?p.clearanceFrom??'ready':
      authoredLabSwitch||p.shortCompression!==undefined?
      undefined:activeTransition?.from,
    progressiveReady:p.progressiveReady,
    blendAlpha:p.clearanceBlend!==undefined?
      p.clearanceBlend:
      authoredLabSwitch||p.shortCompression!==undefined?
      undefined:activeTransition?
      lowReadyBlendPhase(activeTransition.alpha):undefined,
    blendSnapshot:p.clearanceCarry!==undefined||
      authoredLabSwitch||p.shortCompression!==undefined?
      undefined:activeTransition?.fromWeapon});
  // Small, deterministic rifle manipulation is permissible in the Lab
  // only while reloading: never alters shot-time muzzle or live aiming.
  // It pivots about the seated stock so the firing wrist can clear gear.
  r.root.userData.reloadV4Cue=null;
  if(p.poseV3Preview&&p.reload>0&&p.reloadDuration>0&&
     !p.firing&&!p.down&&!p.surrender&&coupledConfig?.build){
    const t=clamp(1-p.reload/p.reloadDuration,0,1);
    const mode=p.reloadMode??(p.weapon==='shotgun'?'shells':'emergency');
    if(p.poseV4ReloadPreview){
      const presentation=choreographV4ReloadWeapon(fit,mode,t,
        reloadMechanismFor(p.weapon,coupledConfig));
      fit=presentation.fit;
      r.root.userData.reloadV4Cue=presentation.cue;
    }else fit=choreographV3ReloadWeapon(fit,t,mode,
      p.poseV3ReloadHold??'baseline').fit;
  }
  // Lab-only: a family rifle may be gripped farther back on its *actual*
  // handguard/magwell. This is a contact change, never a muzzle transform.
  // Do not apply to shot-time ballistics or alter an approved coupled pose.
  if(!authoredOwner&&!consolidated&&!coupled&&upperBodyPlan.supportEligible&&coupledConfig?.build){
    const supportSearch=cachedSupportUpperBody(r,{
      weapon:p.weapon,configuration:coupledConfig,fit,
      shoulder:supportSearchShoulder(0),
      firingShoulder:supportSearchShoulder(1),
      envelope:poseEnvelope!,
      mode:p.reload>0?'reload':p.aiming||handling==='ads'?
        'aim':'carry'
    });
    const choice=supportSearch.result;
    fit=choice.fit;
    r.root.userData.poseV3SupportGrip=diagnosticsEnabled?{
      selected:choice.selected,fraction:choice.fraction,
      quality:choice.quality,candidates:choice.candidates,
      cached:supportSearch.cached,reason:choice.reason
    }:null;
  }else r.root.userData.poseV3SupportGrip=null;
  // V3 Stage 6b: rotate the *chest* a few degrees and counter-rotate the
  // rigid weapon into its new local frame. World muzzle, stock, firing grip
  // and the existing reload interaction path stay in the same positions.
  // This is a whole-pair solution, not two competing elbow corrections.
  let coordinatedDynamic:ReturnType<typeof solveV3CoordinatedPose>|null=null;
  let v3ReloadClearanceFront:number|undefined;
  let v3LeanParentX=0,v3LeanParentY=0,v3LeanParentZ=0;
  // Look up the selected item in the existing inventory display, NOT a
  // second fake ammo stack. The Lab can use its authored sample magazines.
  const v4Carry=(p.magazineCarryItems??
    p.magazineCarryLocations?.map((location,i)=>({
      id:'v4-preview-'+i,kind:'magazine' as const,location
    }))??[]);
  const v4Slot=p.poseV4ReloadPreview&&reloadActive&&
    reloadMode!=='shells'?
    selectedReloadPouchSlot(v4Carry,p.reloadSelectedMagazineId,
      !p.reloadSelectedMagazineId):null;
  const v4Magazine=p.unifiedCarry?liveUnifiedContent(r,p.reloadSelectedMagazineId):v4Slot?
    r.visualKit.magazines[v4Slot.location][v4Slot.index]:undefined;
  // The target is a real existing rig/belt/pocket magazine. No slot ->
  // no fake retrieval and no missing magazine conjured in the hand.
  // The authored magazine socket is fixed to gear/hip, not based on
  // last-frame world matrices (which broke same-time replay seeks).
  const v4PouchAnchor=p.unifiedCarry?liveUnifiedAnchor(r,p.reloadSelectedMagazineId)??undefined:v4Magazine?.visible?
    v4AuthoredPouchAnchor(v4Magazine,r.chest,r.hip)??undefined:
    undefined;
  r.root.userData.reloadV4MagazineSlot=v4Magazine?.visible?
    v4Slot:null;
  // B17 measured on the actual legacy-armored AKM: the compact outboard
  // magazine path clears more support-arm phases without extra solver probes.
  // Preserve the canonical route for all other kits, especially flak AKS74U.
  const legacyAkReload=p.poseV3Preview&&reloadActive&&
    coupledConfig?.build?.family==='ak'&&
    clothing.armorStyle==='plate-legacy';
  const v3MagazinePalm:V3MagazinePalm=p.poseV3Preview?
    (p.poseV3MagazinePalm??'legacy'):'legacy';
  const v3ReloadCorridor:V3ReloadCorridorProfile=p.poseV3Preview?
    (p.poseV3ReloadCorridor??(legacyAkReload?'compact':'canonical')):
    'canonical';
   if(!authoredOwner&&!consolidated&&!coupled&&upperBodyPlan.coordinatedEligible&&coupledConfig?.build){
    const activeReloadSocket=reloadActive?
      landmarks:null;
    const envelope=poseEnvelope!;
    if(reloadActive)v3ReloadClearanceFront=envelope.front;
    const releaseInputs=reloadActive?{
      fit,lengthScale:data.lengthScale,
      progress:reloadProgress,mode:reloadMode,
      family:coupledConfig.build.family,corridor:v3ReloadCorridor,
      magazinePalm:v3MagazinePalm,
      supportX:data.supportX,supportY:data.supportY,
      primaryX:data.primaryX,clearanceFront:envelope.front,
      magazineSocket:activeReloadSocket?.magazinePart?
        activeReloadSocket.magazine:undefined,
      reloadControl:activeReloadSocket?.reloadControl,
      pickupTarget:v4PouchAnchor}:null;
    const releasedTarget=releaseInputs?(
      p.poseV4ReloadPreview?
        choreographV4ReloadHand(releaseInputs,
          reloadMechanismFor(p.weapon,coupledConfig),manipulationAccent):
        choreographV3ReloadHand(releaseInputs)).target:undefined;
    const shoulders:[THREE.Vector3,THREE.Vector3]=[
      supportSearchShoulder(0),supportSearchShoulder(1)
    ];
    const constraintMode=reloadActive?'reload':
      p.aiming||handling==='ads'?'aim':'carry';
    const allowReloadOverlap=!!p.poseV4ReloadPreview&&reloadActive&&
      !p.poseV3StrictContact;
    const allowVisualOverlap=!!p.poseV3Preview&&!p.firing&&
      !p.poseV3StrictContact;
    // Both expensive fitting strategies are owned by one coordinated
    // authority; the pose renderer only consumes the selected result.
    const solve=cachedCoordinatedUpperBody(r,{
      fit,weapon:p.weapon,configuration:coupledConfig,shoulders,
      chestRotation:frame.chest.rotation,envelope,mode:constraintMode,
      releasedSupportTarget:releasedTarget,
      allowReloadOverlap,allowVisualOverlap,lockChest:anchoredAction
    });
    const result=solve.result;
    const cacheHit=solve.cached;
    r.root.userData.poseV3CoordinatedReport=diagnosticsEnabled?{
      cached:cacheHit===true,
      status:result.status,yaw:result.yaw,leanX:result.leanX,
      candidates:result.candidates,
      validCandidates:result.validCandidates,
      rejects:{...result.rejects},
      quality:result.quality,
      relaxedContact:!!result.reports?.some(report=>report.relaxedContact),
      strictContactValid:result.reports?.every(report=>
        report.strictContactValid)??false
    }:null;
    if(result.status==='clear'&&result.arms){
      coordinatedDynamic=result;
      fit=result.fit;
      // B8: identical math, reusable per-rig vector and quaternion.
      const offset=scratch.v3LeanOffset.set(result.leanX,0,0)
        .applyQuaternion(scratch.v3LeanRotation.setFromEuler(
          frame.chest.rotation));
      v3LeanParentX=offset.x;
      v3LeanParentY=offset.y;
      v3LeanParentZ=offset.z;
      // Existing body rotation is set afresh from pose time on every call.
      // Apply exactly one deterministic delta, not frame-history easing.
      frame.chest.rotation.y+=result.yaw;
    }
  }else r.root.userData.poseV3CoordinatedReport=null;
  // For a Lab switch, the destination solver above retains full authority:
  // in particular, low-ready must not fall back to the generic fitter.
  // Interpolate the rigid weapon once from the *visible* previous fit.
  // During the bridge, normal clearance-aware IK follows both hand sockets.
  // Retarget directly from the last displayed weapon; keep the
  // destination paired fit as the elbow-pole destination throughout
  // the blend, rather than swapping from generic IK to paired IK
  // on the final frame (the observed elbow snap).
  // Snapshot the DIRECT destination fit before interpolating the
  // presentation. An unresolved coordinated pose has no paired elbow:
  // its real destination is the accepted dynamic/legacy fallback.
  // The low/high carry must not rotate an independently authored wrist
  // around the buttstock while the actual gun uses a different transform.
  // Only passive, two-handed carry may choose a reachable furniture point.
  const contacts=!runtimeContacts&&(consolidated||cohesiveGrip||
    passiveFallback&&!coupled&&!coordinatedDynamic)?cohesiveCarryContacts(p.weapon,config):null;
  if(contacts)fit=cohesiveSupportFit(fit,contacts,shoulderFor(0));
  if(authoredAimLean!==0){
    const inverse=new THREE.Quaternion().setFromAxisAngle(P(0,0,1),-authoredAimLean);
    const rotate=(v:THREE.Vector3)=>v.clone().applyQuaternion(inverse);
    fit={...fit,origin:rotate(fit.origin),stock:rotate(fit.stock),
      primary:rotate(fit.primary),support:rotate(fit.support),
      rotation:new THREE.Euler().setFromQuaternion(inverse.clone().multiply(new THREE.Quaternion().setFromEuler(fit.rotation)),'XYZ')};
  }
  const authoredDestinationFit=fit;
  const authoredBridge=!manualShort&&authoredLabSwitch&&
    !!activeTransition?.authoredFrom&&activeTransition.alpha<1;
  if(authoredBridge)
    fit=interpolateWeaponCarry(activeTransition!.authoredFrom!,fit,
      activeTransition!.alpha);
  const primaryOwnsBothHands=(p.secondarySwitch?.fraction??0)<1&&!p.down&&!p.surrender&&
    !p.primaryGrounded&&!p.unarmedPreview&&!p.worldWeaponReleased&&!loaded&&
    !reloadActive&&!doorActive&&handOwners.left==='weapon'&&handOwners.right==='weapon';
  const pathOwned=primaryOwnsBothHands&&!p.retentionTransition&&!(p.secondarySwitch?.fraction??0)&&!!placement&&!!p.poseSolids&&!p.deterministic&&
    !p.handlingOverride&&!p.firing&&!p.heldRecoveryPitch&&!p.physicalContact&&!p.treatmentActive&&
    !p.transportContact&&!p.equipmentInteraction&&!p.traversalProgress&&
    !p.aiming&&aimLevel<.2&&(placement.blocker!=='friendly'||!!p.posePeople);
  let carryTransition:ReturnType<typeof sampleCarryTransition>=(pathOwned||manualShort&&!p.poseSolids)?
    {fit,active:false,alpha:1,bends:null,hands:null}:
    sampleCarryTransition(r,p,fit,!!coupled);
  fit=carryTransition.fit;
  // Reproject on the FINAL rigid weapon (including the carry bridge).
  // A wrist never follows an independent world-space transition curve.
  if(authoredOwner&&referenceAim&&!runtimeContacts){
    const physical=cohesiveCarryContacts(p.weapon,config);
    if(physical){const shoulder=shoulderFor(0);const near=physical.support.near;const preferred=fit.support.clone();const close=new THREE.Vector3(near.x*physical.scale,near.y,near.z).applyEuler(fit.rotation).add(fit.origin);fit=cohesiveSupportFit({...fit,support:preferred.lerp(close,.65)},physical,shoulder);}
  }
  // Refit gun and both hand targets together; leave the motor, fire path
  // and environmental clearance owners alone.
  const alignFiringPose=primaryOwnsBothHands&&p.firing&&!!p.heldShotPose;
  const finalizeWeaponChest=()=>{
    // Body-assisted V3 preview keeps the firearm world-fixed by applying
    // the matching parent-space chest lean after the usual door/bashing reset.
    if(!anchoredAction){
      frame.chest.position.x=bash.reach*.18+v3LeanParentX;
      frame.chest.position.y+=v3LeanParentY;
      frame.chest.position.z+=v3LeanParentZ;
    }
    if(tuck)frame.chest.position.add(tuck);
    if(authoredLabSwitch&&activeTransition?.authoredChest){
      const phase=lowReadyBlendPhase(activeTransition.alpha);
      if(phase<1){
        const from=activeTransition.authoredChest;
        const q0=scratch.poseBlendFrom.setFromEuler(from.rotation);
        const q1=scratch.poseBlendTo.setFromEuler(frame.chest.rotation);
        frame.chest.rotation.setFromQuaternion(q0.slerp(q1,phase),'XYZ');
        frame.chest.position.lerpVectors(from.position,frame.chest.position,phase);
      }
    }
  };
  // Fit against the chest that will be published, including crouch, hip
  // and torso offsets. One geometry clearance path for carry and shots.
  finalizeWeaponChest();
  // Share the existing motor-smoothed lateral offset with the torso.
  // Counter-translate the rig contacts so the muzzle stays world-fixed.
  if(pathOwned&&!anchoredAction&&p.handlingIntent==='look'&&p.shoulderOffset){
    const lean=clamp(p.shoulderOffset*.6,-1.9,1.9);
    frame.chest.position.add(P(0,0,lean).applyEuler(frame.chest.rotation));
    fit=translateHeldFit(fit,P(0,0,-lean));
  }
  let beforeSolids=fit;
  const clearPrimary=p.poseSolids&&(!p.down&&!p.surrender||downProgress<.30)&&!p.primaryGrounded&&!p.unarmedPreview?
    heldSolidCorrection<WeaponFit>(r.weaponBody.userData.heldShape??[],data.lengthScale,
      p.poseSolids,p.x,p.z,frame.chest):undefined;
  // Validate each intermediate rigid fit against the same assembled art
  // envelope, local body fit, vertical surfaces and disclosed nearby people.
  const armor=equipmentStockPush(p.equipment);
  const muzzle=P(landmarks.muzzle.x*landmarks.lengthScale,landmarks.muzzle.y,landmarks.muzzle.z);
  const overhead=siteReadyOverhead(p.poseSolids?.world.site);
  const lintels=p.poseSolids?.doors??[];
  const carryGeometryClear=(candidate:WeaponFit,compact:boolean,checkSolid=true)=>{
    if(checkSolid&&clearPrimary&&clearPrimary(candidate)!==candidate)return false;
    const shoulders=pathOwned?carryShoulders(candidate.support,candidate.primary):
      compact?COMPACT_SHOULDERS:[shoulderFor(0),shoulderFor(1)] as const;
    if(!usablePassiveCarry(candidate,muzzle,shoulders,armor))return false;

    const stock=frame.chest.localToWorld(candidate.stock.clone());
    if(stock.y<.85)return false;
    const rear={x:stock.x,y:stock.z};
    for(const end of [muzzle.clone().applyEuler(candidate.rotation).add(candidate.origin),
      candidate.support.clone(),candidate.primary.clone()]){
      frame.chest.localToWorld(end);
      const to={x:end.x,y:end.z};
      if(end.y<.85||overhead.some(o=>hitsReadyOverhead(rear,stock.y,to,end.y,o)))return false;
      if(Math.max(stock.y,end.y)>49&&lintels.some(d=>{
        const o=readyDoorLintel(d);return o!==null&&hitsReadyOverhead(rear,stock.y,to,end.y,o);
      }))return false;
      if(p.posePeople?.length&&assessFriendlyLane(rear,stock.y,to,end.y,p.posePeople).blocker!=='clear')return false;
    }
    return true;
  };
  if(pathOwned&&clearPrimary)fit=clearCarriedStock(fit,clearPrimary);
  // Keep the existing rigid mount and both IK sockets. This is a small
  // vertical seat onto the top, not the old off-gun support-hand gesture.
  let restSeated=false;
  if(weaponRest&&primaryOwnsBothHands&&fit.handling!=='short'&&fit.handling!=='low'&&fit.handling!=='high'){
    const anchor=weaponRest.contact.anchor.point;
    const shift=Math.max(0,REST_PULLBACK-(p.shoulderPullback??0))*weaponRest.weight;
    const side=p.shoulderOffset??0;
    const backed=translateHeldFit(fit,P(-shift,0,restShoulderOffset(side,weaponRest.weight)-side));
    const grip=cohesiveCarryContacts(p.weapon,config);
    const supportFit=grip?cohesiveSupportFit(backed,grip,shoulderFor(0)):backed;
    const palm=frame.chest.localToWorld(supportFit.support.clone());
    const gap=anchor.y+REST_GRIP_HEIGHT-palm.y;
    if(Math.abs(gap)<=4.5&&Math.hypot(anchor.x-palm.x,anchor.z-palm.z)<=4){
      const to=frame.chest.worldToLocal(P(palm.x,palm.y+gap*weaponRest.weight,palm.z));
      const seated=translateHeldFit(supportFit,to.sub(supportFit.support));
      if(carryGeometryClear(seated,false)){
        fit=beforeSolids=seated;
        restSeated=true;
      }
    }
  }
  if(alignFiringPose){
    fit=fitHeldShot(fit,frame.chest,p.heldShotPose!,
      P(landmarks.muzzle.x*landmarks.lengthScale,landmarks.muzzle.y,landmarks.muzzle.z),
      {shoulders:[shoulderFor(0),shoulderFor(1)],seated:!!landmarks.shoulderContact,clear:clearPrimary});
  }else if(primaryOwnsBothHands&&p.heldRecoveryPitch){
    fit=pitchHeldFit(fit,p.heldRecoveryPitch,{shoulders:[shoulderFor(0),shoulderFor(1)],
      seated:!!landmarks.shoulderContact,clear:clearPrimary});
  }else if(clearPrimary&&!pathOwned){
    fit=(primaryOwnsBothHands||reloadActive)&&!p.firing&&!p.handlingOverride&&
      !transportContact&&!physicalContact&&!p.down&&!p.surrender?
      clearCarriedStock(fit,clearPrimary):clearPrimary(fit);
  }
  // A jamb projection can push the whole gun through the chest, even
  // when the shared clearance probe selected a clear ready pose. Give a
  // passive WATCH a real alternative carry instead of publishing that fit.
  // The head keeps its authored WATCH direction; aim, shots and actions
  // keep their existing owners.
  const legacyArmorFront=p.equipment?.slots.armor==='armor-carrier'?9.8:
    p.equipment?.slots.armor==='armor-soft'?8.8:7.1;
  let clearanceCarryArms:{shoulders:[THREE.Vector3,THREE.Vector3];
    arms:[LimbSolution,LimbSolution]}|undefined;
  let watchCarryFallback=false;
  // Fit the compact carry and bridge with the same anatomical contacts
  // used by selection. Resolve the destination before the live sweep.
  let compactArms:ReturnType<typeof compactCarryArms>|undefined;
  const automaticCompact=primaryOwnsBothHands&&!p.firing&&!p.heldRecoveryPitch&&
    !p.handlingOverride&&p.handlingIntent!=='squeeze'&&!!placement&&
    (fit.handling==='short'||!!placement.visualCompact||!!carryTransition.compact);
  if(automaticCompact){
    const physical=cohesiveCarryContacts(p.weapon,config);
    const resolve=(candidate:WeaponFit)=>{
      const adjusted=physical?cohesiveSupportFit(candidate,physical,COMPACT_SHOULDERS[0]):candidate;
      if(!carryGeometryClear(adjusted,true))return undefined;
      const arms=compactCarryArms(adjusted.support,adjusted.primary,armor);
      return arms.valid?{adjusted,arms}:undefined;
    };
    const previous=pathOwned&&handling==='short'?lastDisplayedCarry(r,p):null;
    let accepted=resolve(beforeSolids)??(fit!==beforeSolids?resolve(fit):undefined)??
      resolve(authoredDestinationFit)??(previous?.handling==='short'?resolve(previous):undefined);
    // The clearance selector already prefers a tuck. Recheck a small
    // number of fitted options if the published chest rejected its sample.
    // Prefer the same route, then the other authored route when available.
    // These probes never relax reach, elbow, silhouette or person checks.
    if(!accepted&&pathOwned&&placement.visualCompact&&placement.shortRoute&&
       !placement.blocked&&placement.encountered&&placement.encountered!=='friendly'&&
       aimLevel<.01&&!p.aiming&&p.threatRange==null){
      const refit=(shortRoute:NonNullable<typeof placement.shortRoute>,compression:number)=>{
        const candidate=fitWeaponPose({weapon:p.weapon,configuration:config,
          handling:'short',shortFrom:placement.shortFrom,shortRoute,
          shortCompression:compression,visualCompact:true,yaw:relativeYaw,recoil:0,aimBlend:0,
          shoulderOffset:p.shoulderOffset,shoulderPullback:placement.shoulderPullback,armorPush:armor});
        return resolve(candidate)??(clearPrimary?resolve(clearCarriedStock(candidate,clearPrimary)):undefined);
      };
      const depth=placement.compression, deeper=Math.min(1,depth+.12);
      if(deeper>depth)accepted=refit(placement.shortRoute,deeper);
      if(!accepted&&hasShoulderStock(config)){
        const alternate=placement.shortRoute==='over'?'under':'over';
        accepted=refit(alternate,depth)??(deeper>depth?refit(alternate,deeper):undefined);
      }
    }
    if(accepted){
      fit=beforeSolids=accepted.adjusted;
      compactArms=accepted.arms;
    }
  }
  if(pathOwned&&p.progressiveReady){
    const seated=seatCarry(fit,armor,muzzle);
    if(carryGeometryClear(seated,false))fit=beforeSolids=seated;
  }
  const invalidClearanceTarget=pathOwned&&!!(placement?.progressiveReady||placement?.visualCompact||fit!==beforeSolids)&&
    !carryGeometryClear(fit,fit.handling==='short');
  const doorRelevant=primaryOwnsBothHands&&!p.firing&&
    (invalidClearanceTarget||fit!==beforeSolids||fit.handling==='short'||handling==='short'||
      !!p.clearanceBlend&&(p.clearanceCarry==='low'||p.clearanceCarry==='high'));
  const nearDoor=doorRelevant&&!!p.poseSolids?.doors.some(door=>{
    const r=52+Math.hypot(door.a.x-door.b.x,door.a.y-door.b.y);
    return Math.abs(door.a.x-p.x)<r&&Math.abs(door.a.y-p.z)<r&&
      pointToSegment({x:p.x,y:p.z},doorLeafSegment(door))<52;
  });
  const passiveWatchFit=primaryOwnsBothHands&&p.handlingIntent==='look'&&
    aimLevel<.01&&!p.aiming&&!p.firing&&p.threatRange==null&&!p.handlingOverride&&
    !treatmentActive&&!throwActive&&!equipmentActive&&!transportContact&&!physicalContact&&
    (fit!==beforeSolids||handling==='short'||p.velocity<2&&!!p.clearanceBlend&&
      (p.clearanceCarry==='low'||p.clearanceCarry==='high'));
  const automaticDoorCarry=nearDoor&&primaryOwnsBothHands&&
    (p.secondarySwitch?.fraction??0)<.02&&aimLevel<.01&&!p.aiming&&!p.firing&&
    !p.heldRecoveryPitch&&!p.handlingOverride&&!treatmentActive&&!throwActive&&
    !equipmentActive&&!transportContact&&!physicalContact&&!p.traversalProgress&&
    p.handlingIntent!=='run'&&p.handlingIntent!=='traverse';
  // Mesh correction and transitions can invalidate a tuck accepted by the
  // world probe. Do not publish it through the legacy authored elbow path.
  const rejectedCompact=automaticCompact&&!compactArms;
  const strictCarryFit=automaticDoorCarry||rejectedCompact||invalidClearanceTarget&&fit.handling!=='short';

  if(!(pathOwned&&p.progressiveReady&&!invalidClearanceTarget)&&
    (!carryTransition.active||!pathOwned&&rejectedCompact)&&!compactArms&&
    (passiveWatchFit||strictCarryFit)&&placement?.blocker!=='friendly'){
    const muzzle=P(landmarks.muzzle.x*landmarks.lengthScale,landmarks.muzzle.y,landmarks.muzzle.z);
    const shoulders:[THREE.Vector3,THREE.Vector3]=[shoulderFor(0),shoulderFor(1)];
    const armsFor=(candidate:WeaponFit):[LimbSolution,LimbSolution]|undefined=>{
      if(candidate.handling==='short')return;
      if(!usablePassiveCarry(candidate,muzzle,shoulders,armor))return;
      const carryProfile=handlingProfile(candidate.handling,p.weapon);
      const solve=(i:0|1)=>{
        const side=i===0?-1:1,shoulder=shoulders[i];
        const wrist=i===0?candidate.support:candidate.primary;
        const guide=elbowCorridor(candidate.handling,side,carryProfile);
        const initial=solveTwoBone(shoulder,wrist,10,10,
          P(guide.x,guide.y,guide.z).sub(shoulder),ARM_LIMITS);
        const arm=constrainCarryElbow(shoulder,wrist,initial,side,legacyArmorFront,
          candidate.handling==='short'&&i===1,true);
        return arm.reached&&carryElbowViolation(shoulder,arm.joint,side)<.001?arm:undefined;
      };
      const left=solve(0);
      if(!left)return;
      const right=solve(1);
      return right?[left,right]:undefined;
    };

    const viable=(candidate:WeaponFit)=>strictCarryFit?!!armsFor(candidate)&&
      (!pathOwned||carryGeometryClear(candidate,false)):
      usablePassiveCarry(candidate,muzzle,shoulders);
    const currentUsable=viable(fit);
    if(!currentUsable||clearPrimary&&!p.progressiveReady){
      // Once the tuck is rejected the ready search has the full
      // ordinary reach envelope again.
      const recoveryYaw=turningShort?diff(0,rawRelativeYaw):relativeYaw;
      const fallbackYaw=clamp(recoveryYaw,-.30,.30);
      const range=strictCarryFit?.55:.45;
      const readyYaw=clamp(recoveryYaw,-range,range);
      const armorPush=equipmentStockPush(p.equipment);
      const make=(carry:'ready'|'low'|'high',candidateYaw:number,side=0)=>fitWeaponPose({
        weapon:p.weapon,configuration:p.weaponConfiguration,handling:carry,
        yaw:candidateYaw,recoil:0,aimBlend:0,shoulderOffset:side,armorPush});
      let bodySafe:WeaponFit|undefined;
      // Give the existing rigid ready pose a small, symmetric workspace.
      // Check full art and both hands, not just the tip. Never change gaze,
      // the actor position or the separately verified shot geometry.
      if(clearPrimary&&(p.velocity<2||strictCarryFit)){
        const carries=currentUsable&&handling!=='short'?(handling==='high'?CLEARANCE_LEVEL_ONLY:CLEARANCE_RAISE_ONLY):CLEARANCE_OPEN_CARRIES;
        search:for(const carry of carries){
          // The offsets are rigid translations; evaluate the existing
          // arm fit once per bearing rather than re-solving it per offset.
          const neutral=make(carry,readyYaw);
          let left:WeaponFit|undefined,right:WeaponFit|undefined;
          let leftYaw=NaN,rightYaw=NaN;
          for(const [turn,side,raise,back] of strictCarryFit?DOOR_CLEARANCE_ADJUSTMENTS:CLEARANCE_ADJUSTMENTS){
            const limit=strictCarryFit?.80:.45;
            const bearing=clamp(readyYaw+turn,-limit,limit);
            let ready=neutral;
            if(bearing<readyYaw){
              if(leftYaw!==bearing){left=make(carry,bearing);leftYaw=bearing;}
              ready=left!;
            }else if(bearing>readyYaw){
              if(rightYaw!==bearing){right=make(carry,bearing);rightYaw=bearing;}
              ready=right!;
            }
            const candidate=back||raise||side?translateHeldFit(ready,P(-back,raise,side)):ready;
            if(clearPrimary(candidate)===candidate&&viable(candidate)){
              bodySafe=candidate;break search;
            }
          }
        }
      }
      if(!bodySafe){
        // Retain the current good high/low/compact pose when no ready
        // alternative exists. Only project a fallback to rescue a bad fit.
        if(currentUsable&&handling==='short'&&clearPrimary&&!p.handlingDecision){
          relaxed:for(const candidateYaw of [fallbackYaw,0])for(const carry of ['low','high'] as const){
            const candidate=make(carry,candidateYaw,0);
            if(clearPrimary(candidate)===candidate&&viable(candidate)){
              bodySafe=candidate;break relaxed;
            }
          }
        }else if(!currentUsable){
          rescue:for(const candidateYaw of [fallbackYaw,0])for(const carry of ['ready','low','high'] as const){
            const candidate=make(carry,candidateYaw,carry==='ready'?.8:0);
            if(!strictCarryFit&&!bodySafe&&viable(candidate))bodySafe=candidate;
            const projected=clearPrimary?clearCarriedStock(candidate,clearPrimary):candidate;
            if(viable(projected)){
              bodySafe=projected;break rescue;
            }
          }
        }
      }
      // In geometrically impossible overlaps, prioritize the torso and
      // hand contacts over pushing the barrel farther away from a jamb.
      if(strictCarryFit){
        let accepted:{fit:WeaponFit;arms:[LimbSolution,LimbSolution]}|undefined;
        const first=bodySafe??fit;
        const arms=armsFor(first);
        if(arms&&(!(rejectedCompact||pathOwned)||carryGeometryClear(first,false)))accepted={fit:first,arms};
        if(!accepted){
          // If the normal stock fit cannot satisfy the actual arm
          // geometry, try a smaller, pitched two-hand carry.
          let contactOnly:{fit:WeaponFit;arms:[LimbSolution,LimbSolution]}|undefined;
          compact:for(const yaw of [readyYaw,0,-.50,.50])for(const carry of ['low','ready'] as const){
            const neutral=make(carry,yaw);
            for(const [advance,drop,side,pitch] of [[0,0,0,0],[0,0,0,-.36],
              [2.2,0,0,-.36],[2.2,0,1.8,-.36],[2.2,0,-1.8,-.36],
              [2.2,2,0,-.46],[0,2,1.8,-.42],[0,2,-1.8,-.42]]){
              const tilted=pitch?pitchHeldFit(neutral,pitch,{shoulders,seated:false}):neutral;
              const candidate=advance||drop||side?translateHeldFit(tilted,P(advance,-drop,side)):tilted;
              const projected=clearPrimary?clearCarriedStock(candidate,clearPrimary):candidate;
              const arms=armsFor(projected);
              if(arms&&(!(rejectedCompact||pathOwned)||carryGeometryClear(projected,false))){
                accepted={fit:projected,arms};break compact;
              }
              if(!contactOnly){
                const safeArms=armsFor(candidate);
                if(safeArms&&(!(rejectedCompact||pathOwned)||carryGeometryClear(candidate,false,false)))
                  contactOnly={fit:candidate,arms:safeArms};
              }
            }
          }
          accepted??=contactOnly;
        }
        if(accepted){
          fit=accepted.fit;clearanceCarryArms={shoulders,arms:accepted.arms};
          watchCarryFallback=true;
        }
      }else if(bodySafe){fit=bodySafe;watchCarryFallback=true;}
    }
  }
  // No pose substitution after this point: the selected fit is a target,
  // not a replacement for a frame already sampled by the director.
  if(pathOwned){
    const valid=(candidate:WeaponFit)=>carryGeometryClear(candidate,candidate.handling==='short');
    const project=(candidate:WeaponFit)=>{
      const seated=seatCarry(candidate,armor,muzzle);
      const clear=clearPrimary?.(seated)??seated;
      if(clear===seated||valid(clear))return clear;
      // At an edge a lateral slide may clear the whole receiver while
      // the shortest longitudinal projection would bury it in the chest.
      for(const dz of [1,-1,2.4,-2.4]){
        const side=translateHeldFit(seated,P(0,0,dz));
        if(valid(side))return side;
      }
      return clear;
    };
    const destination=clearanceCarryArms?fit:project(fit);
    // Cross the authored high/ready/low keys in pitch order whenever
    // the environment permits. Never extend through a wall to visit one.
    const waypoint=(from:WeaponFit,to:WeaponFit)=>{
      const start=from.rotation.z,end=to.rotation.z;
      if(Math.abs(end-start)<.32||from.handling==='short'||to.handling==='short')return to;
      const keys=start>end?['high','ready','low'] as const:['low','ready','high'] as const;
      for(const key of keys){
        const pitch=key==='ready'?-.11:liveReadyCarryPose(key,p.weapon,config).weaponRotation[2]*Math.PI/180;
        if(pitch<=Math.min(start,end)+.09||pitch>=Math.max(start,end)-.09)continue;
        let keyFit=seatCarry(fitWeaponPose({weapon:p.weapon,configuration:config,
          handling:key,yaw:relativeYaw,recoil:0,aimBlend:0,armorPush:armor}),armor,muzzle);
        const contacts=cohesiveCarryContacts(p.weapon,config);
        if(contacts)keyFit=cohesiveSupportFit(keyFit,contacts,COMPACT_SHOULDERS[0]);
        const t=(keyFit.rotation.z-start)/(end-start);
        if(t>0&&t<1&&Math.abs(keyFit.rotation.z-start)>.09&&valid(keyFit))return keyFit;
      }
      return to;
    };
    const recover=(candidate:WeaponFit)=>{
      const seated=seatCarry(candidate,armor,muzzle);
      if(carryGeometryClear(seated,false,false))return seated;
      for(const drop of [1,2.4]){
        const lowered=translateHeldFit(seated,P(0,-drop,0));
        if(carryGeometryClear(lowered,false,false))return lowered;
      }
    };
    carryTransition=sampleCarryTransition(r,p,destination,!!coupled,{dt,valid,waypoint,recover,
      accommodation:watchCarryFallback,project});
    fit=carryTransition.fit;
    if(fit!==destination)restSeated=false;
    // The director owns the complete rigid frame. Solve both arms only
    // here, including the first and last samples of an interrupted tuck.
    compactArms=undefined;
    if(!clearanceCarryArms||fit!==destination){
      const shoulders=carryShoulders(fit.support,fit.primary);
      const arms=solveCarryFrame(fit,shoulders,legacyArmorFront,p.weapon,config);
      clearanceCarryArms=arms?{shoulders,arms}:undefined;
    }
  }
  const guardedSupport=primaryOwnsBothHands&&!p.firing&&!p.heldRecoveryPitch&&
    !!(pathOwned&&carryTransition.releaseSupport&&
      (placement?.blocked||!clearanceCarryArms&&!compactArms&&(placement?.visualCompact||placement?.progressiveReady))||
      !compactArms&&!clearanceCarryArms&&placement?.visualCompact&&fit.support.distanceTo(shoulderFor(0))>19.65);
  const carryTransitionActive=(pathOwned||!watchCarryFallback)&&carryTransition.active;
  const carryTransitionAlpha=carryTransition.alpha;
  const carryTransitionBends=carryTransition.bends;
  const carryTransitionHands=carryTransition.hands;
  if(diagnosticsEnabled)r.root.userData.fieldHandling=p.handlingDecision?{
    decision:p.handlingDecision,renderedCarry:fit.handling,coverRestSeated:restSeated,
    compactFit:compactArms||pathOwned&&clearanceCarryArms&&fit.handling==='short'?{stock:fit.stock.toArray(),support:fit.support.toArray(),
      primary:fit.primary.toArray(),bridge:!!carryTransition.compact}:null,
    presentationAccommodation:watchCarryFallback, supportHand:guardedSupport?'guard':'grip',
    transitionActive:carryTransition.active,gripError:fit.contactError,
    stockError:fit.stockError
  }:null;
  r.gripError=fit.contactError;
  r.stockError=fit.stockError;
  // Contact coordinates and visible weapon use one rigid transform.
  heldWeapon.scale.set(data.lengthScale,1,1);
  droppedWeapon.scale.set(data.lengthScale,1,1);
  equipment.weaponEuler.copy(fit.rotation);
  heldWeapon.quaternion.setFromEuler(equipment.weaponEuler);
  rememberDisplayedCarry(r,fit);
  heldWeapon.position.copy(fit.origin);
  if(p.poseV3Preview&&diagnosticsEnabled){
    // Snapshot the actual rendered rigid weapon, including any active
    // partially blended stance. The next Lab tap can retarget from here.
    r.root.userData.presentedWeaponFit={
      ...fit,origin:fit.origin.clone(),rotation:fit.rotation.clone(),
      stock:fit.stock.clone(),primary:fit.primary.clone(),
      support:fit.support.clone()
    } as WeaponFit;
  }else r.root.userData.presentedWeaponFit=null;
  // B29: visible HK lock/slap, AK handle rack and AR bolt-catch press.
  // Physically attached to the weapon, driven only by the action clock.
  // It never modifies fit, recoil, muzzle, shot state or inventory.
  const v4Control=p.poseV4ReloadPreview&&reloadActive?
    v4ReloadControlPose(reloadMechanismFor(p.weapon,coupledConfig),
      reloadMode,reloadProgress):null;
  const reloadControl=attachments[EAI.control];
  reloadControl.visible=!!v4Control?.visible&&!p.down&&!p.surrender;
  if(reloadControl.visible&&v4Control){
    const sock=landmarks
      .reloadControl;
    reloadControl.position.set(sock.x+v4Control.travel,sock.y,
      sock.z+v4Control.press);
    const mech=reloadMechanismFor(p.weapon,coupledConfig);
    reloadControl.scale.set(mech==='ar-bolt-catch'?.73:1,
      mech==='hk-roller'?1.15:1,mech==='ak-rocking'?.80:1);
  }
  // On ADS, bring the eyes toward the actual sight line, keeping the
  // firearm fixed. Head-only accommodation cannot change shot ballistics.
  frame.head.position.z=0;
  if(!p.unarmedPreview&&handling==='ads'&&!p.down&&!p.surrender){
    const strength=p.handlingOverride?1:
      clamp(p.aimBlend??(p.aiming?1:0),0,1);
    // Use the modeled eye anchor rather than a guessed secondary point.
    const eye=P(ANATOMY.eyeRight.x,
      frame.head.position.y+ANATOMY.eyeRight.y-ANATOMY.headRest.y,
      ANATOMY.eyeRight.z);
    const sight=P(landmarks.sight.x*landmarks.lengthScale,landmarks.sight.y,landmarks.sight.z)
      .applyEuler(fit.rotation).add(fit.origin);
    const ray=P(1,0,0).applyEuler(fit.rotation).normalize();
    const nearest=sight.addScaledVector(ray,
      eye.clone().sub(sight).dot(ray));
    // In the Lab the shoulder girdle and chest now help align the sight,
    // so the head should not have to crane dramatically toward the rifle.
    const maxHeadVertical=p.handlingOverride?1.65:2.2;
    const maxHeadLateral=p.handlingOverride?1.3:1.6;
    frame.head.position.y+=clamp(nearest.y-eye.y,
      -maxHeadVertical,maxHeadVertical)*strength;
    frame.head.position.z+=clamp(nearest.z-eye.z,
      -maxHeadLateral,maxHeadLateral)*strength;
    // A2.5: the head is chest-local; lowering its center more than the
    // exposed neck can bridge makes the neck vanish INTO the collar.
    // Prefer a small residual sight offset to a detached/collapsed head.
    // The gun, shot heading and both grip sockets remain unchanged.
    frame.head.position.y=Math.max(9.45,frame.head.position.y);
    frame.head.position.z=clamp(frame.head.position.z,-1.30,1.30);
  }
  const eye=P(ANATOMY.eyeRight.x,
    frame.head.position.y+ANATOMY.eyeRight.y-ANATOMY.headRest.y,
    ANATOMY.eyeRight.z+frame.head.position.z);
  const sight=P(landmarks.sight.x*landmarks.lengthScale,landmarks.sight.y,landmarks.sight.z)
    .applyEuler(fit.rotation).add(fit.origin);
  const axis=P(1,0,0).applyEuler(fit.rotation).normalize();
  const delta=eye.sub(sight);
  r.eyeError=delta.addScaledVector(axis,-delta.dot(axis)).length();
  // Weapon kick and muzzle flash may not break solved hand contacts.
  // A physical door reach may shift the chest a little over the support
  // foot, but the whole character is never allowed to tip like a rigid pole.
  const magazinePhase=reloadPhase(reloadProgress,reloadMode);
  const authoredMagazine=r.detachedMagazine.children.length>0;
  const mountedMagazine=!(p.reloadRemoved&&!p.reloadInserted)&&
    (!reloadActive||reloadProgress<.29||reloadProgress>=.82);
  // The authored family magazine and old fallback are mutually exclusive.
  attachments[EAI.inserted].visible=!authoredMagazine&&
    p.weapon!=='shotgun'&&mountedMagazine;
  for(const mesh of r.weaponBody.children)
    if(mesh.name.startsWith('family-magazine-'))
      mesh.visible=p.weapon==='shotgun'||mountedMagazine;
  attachments[EAI.hand].visible=p.weapon!=='shotgun'&&
    !authoredMagazine&&reloadActive&&
    magazinePhase!=='reach'&&magazinePhase!=='settle';
  attachments[EAI.detached].visible=p.weapon!=='shotgun'&&
    authoredMagazine&&reloadActive&&
    !mountedMagazine&&magazinePhase!=='settle'&&!p.down&&!p.surrender;
  if(p.poseV4ReloadPreview&&reloadActive&&v4Magazine&&
    v4PouchAnchor){
    // Before pickup the identical magazine remains IN its visible pouch.
    // During the rendezvous the wrist is empty; only after extraction
    // does the new magazine become hand-owned. No duplicated magazine.
    if(!v4MagazineInHand(reloadProgress)){
      attachments[EAI.hand].visible=false;
      attachments[EAI.detached].visible=false;
    }
    if(!v4SelectedPouchVisible(reloadProgress)){
      v4Magazine.visible=false;
      if(!p.unifiedCarry||liveUnifiedContentIsExposed(r,p.reloadSelectedMagazineId))r.root.userData.reloadV4HiddenSource=v4Magazine;
    }
  }
  attachments[EAI.hand].scale.set(
    p.weapon==='shotgun'?.48:1,p.weapon==='shotgun'?.55:1,1);
  r.reachRequest=null;
  const slingKind=readSlingKind(config?.slots.sling);
  const measuredSeats=r.weaponBody.userData.retentionSockets;
  const hasSuspension=hasIssuedPrimary(p.equipment)&&slingKind!=='none'&&!!measuredSeats?.supported.includes(slingKind);
  const switchPose=sampleSecondaryRetention(p.secondarySwitch?.fraction??0,hasSuspension);
  const switchingSlung=hasSuspension&&switchPose.retention>0;
  // Grounded or unissued primaries and a stowed pistol cannot own wrists.
  const noHeldFirearm=(p.primaryGrounded||!hasIssuedPrimary(p.equipment))&&
    (!p.equipment?.secondary?.weapon||switchPose.pistol<=.08);
  // Retained primary remains visible while the sidearm is drawn.
  heldWeapon.visible=hasIssuedPrimary(p.equipment)&&!p.primaryGrounded&&!p.worldWeaponReleased&&((!p.down&&!p.surrender)||downProgress<.30)&&
    (switchingSlung||(p.secondarySwitch?.fraction??0)<.50);
  droppedWeapon.visible=hasIssuedPrimary(p.equipment)&&!p.primaryGrounded&&(p.down||p.surrender)&&downProgress>=.30&&
    !p.worldWeaponReleased;
  if(droppedWeapon.visible&&r.droppedWeaponBody.children.length===0){
    const buildStart=profilePose?performance.now():0;
    // Build the same real silhouette (including accessories) at the exact
    // first visible dropped frame. No delayed appearance, proxy geometry,
    // added shadow casters, or changed weapon sockets.
    const dropped=buildWeaponSilhouette(p.weapon,
      r.weaponSteel,r.weaponDark,config);
    r.droppedWeaponBody.userData.visibleStockContact=
      dropped.userData.visibleStockContact??null;
    r.droppedWeaponBody.userData.retentionSockets=dropped.userData.retentionSockets??null;
    while(dropped.children.length)
      r.droppedWeaponBody.add(dropped.children[0]);
    if(config){
      const accessories=buildWeaponAccessories(config,r.weaponSteel,
        r.weaponDark,r.weaponLensMaterial);
      while(accessories.children.length)
        r.droppedAccessories.add(accessories.children[0]);
    }
    r.droppedLightLens=
      r.droppedAccessories.getObjectByName('weapon-light-lens')??null;
    // Retain the original off-state even on this freshly constructed frame.
    if(r.droppedLightLens)r.droppedLightLens.visible=false;
    if(profilePose)weaponBuildMs+=performance.now()-buildStart;
  }
  const leftGrip=P(data.supportX,data.supportY,-1.6);
  const rightGrip=P(data.primaryX,data.primaryY,1.8);
  const releaseLeft=handOwners.left!=='weapon';
  const releaseRight=handOwners.right!=='weapon';
  let reaching=false;
  let reloadHandChest:THREE.Vector3|null=null;
  attachments[EAI.medical].visible=treatmentActive;
  let fullDoorContact:THREE.Vector3|null=null;
  if(p.surrender){
    // Distinct compliant hands-up versus physically restrained hands-back.
    const raised=smooth(downProgress/.60);
    if(p.restrained){
      leftGrip.set(-6,-7,-6);rightGrip.set(-6,-7,6);
    }else{
      leftGrip.set(-1,3+15*raised,-7);
      rightGrip.set(-1,3+15*raised,7);
    }
  }else if(p.down){
    // Support hand gives way first, then the firing hand releases.
    
    leftGrip.set(-3,-7,-8);rightGrip.set(-2,-8,8);
  }else if(treatmentActive){
    reaching=true;
    const target=p.treatmentPoint??{x:p.x+Math.cos(p.heading)*12,
      y:p.z+Math.sin(p.heading)*12};
    const local=P(target.x-p.x,(p.treatmentPoint?.height??12)-frame.chest.position.y,target.y-p.z);
    local.applyAxisAngle(P(0,1,0),-r.legacyYaw);
    local.applyAxisAngle(P(0,1,0),-frame.chest.rotation.y);
    const reach=smooth((p.treatmentProgress??0)/.26);
    const pulse=.7*Math.sin((p.treatmentProgress??0)*Math.PI*6)*reach;
    const left=fit.support.clone().lerp(local.clone().add(P(-1,1.8,-2.6)),reach);
    const right=fit.primary.clone().lerp(local.clone().add(P(1,2.3+pulse,2.6)),reach);
    leftGrip.copy(left);rightGrip.copy(right);
    attachments[EAI.medical].position.copy(left);
  }else if(reloadActive){
    
    const sockets=landmarks;
    const hand=reloadHandKey(reloadProgress,reloadMode,
      data.supportX,data.supportY,data.primaryX,
      sockets.magazinePart?sockets.magazine:undefined);
    leftGrip.set(hand.x,hand.y,hand.z);
    const renderReloadInputs={
      fit,lengthScale:data.lengthScale,progress:reloadProgress,
      mode:reloadMode,family:coupledConfig?.build?.family,
      corridor:v3ReloadCorridor,magazinePalm:v3MagazinePalm,
      supportX:data.supportX,supportY:data.supportY,
      primaryX:data.primaryX,clearanceFront:v3ReloadClearanceFront,
      magazineSocket:sockets.magazinePart?sockets.magazine:undefined,
      reloadControl:sockets.reloadControl,
      pickupTarget:v4PouchAnchor
    };
    reloadHandChest=p.poseV3Preview?
      (p.poseV4ReloadPreview?
       choreographV4ReloadHand(renderReloadInputs,
        reloadMechanismFor(p.weapon,coupledConfig),manipulationAccent):
       choreographV3ReloadHand(renderReloadInputs)).target:
      reloadHandChestTarget({
        fit,lengthScale:data.lengthScale,progress:reloadProgress,
        mode:reloadMode,supportX:data.supportX,supportY:data.supportY,
        primaryX:data.primaryX,
        magazineSocket:sockets.magazinePart?sockets.magazine:undefined
      });
  }else if(equipmentActive&&p.equipmentInteraction){
    // One existing support-arm IK target follows the real source pouch,
    // then rises into throw preparation. No motor/weapon/shot authority.
    reaching=true;
    const flash=p.equipmentInteraction;
    const gesture=sampleEquipmentGesture(flash);
    const socket=flash.item==='wedge'?wedgeSocket(flash.location,0):
      flash.item==='zip-tie'?flexCuffSocket(flash.location,0):
      flashCanisterSocket(flash.location==='pocket'?'belt':flash.location,0);
    const unifiedAnchor=p.unifiedCarry?liveUnifiedAnchor(r,flash.contentId):null;
    const pouch=unifiedAnchor??P(socket.x,socket.y,socket.z);
    if(!unifiedAnchor&&socket.bone==='hip')
      pouch.y+=frame.hip.position.y-frame.chest.position.y;
    if(!unifiedAnchor&&socket.bone==='pack'){
      pouch.x+=r.pack.position.x;pouch.y+=r.pack.position.y;
      pouch.z+=r.pack.position.z;
    }
    const ready=flash.item==='inspection-camera'?P(12,-4,-6):flash.item==='chem-light'?P(12,-13,-6):flash.item==='door-charge'?P(12,-4,-6):flash.item==='wedge'?P(12,-13,-6):
      flash.item==='zip-tie'?P(12,-4,-6):P(12,3,-6);
    leftGrip.copy(fit.support).lerp(pouch,gesture.reach);
    leftGrip.lerp(ready,gesture.lift);
    if(manipulationAccent&&!gesture.inHand){
      const accent=equipmentFreeAccent(flash.progress);
      leftGrip.x+=accent.x;leftGrip.y+=accent.y;leftGrip.z+=accent.z;
    }
  }else if(throwActive){

    // A1: timeline-sampled visual gesture only. Hand ownership, simulated
    // throw/release, world trajectory and actor intent remain untouched.
    const gesture=throwSupportGesture(throwAge);
    leftGrip.set(data.supportX+gesture.forward,4+gesture.lift,-7);
  }else if(p.surrender){
    // Preserve actual cuffed hands during follow; do not raise them again
    // in this later choreography branch and override the custody pose.
    const raised=smooth(downProgress/.60);
    if(p.restrained){
      leftGrip.set(-6,-7,-6);rightGrip.set(-6,-7,6);
    }else{
      leftGrip.set(-1,3+15*raised,-6);
      rightGrip.set(-1,3+15*raised,6);
    }
  }else if(bash.active&&p.bashRole==='glass'&&p.glassBashContact){
    // Capture the real pane before fracture; bounded IK owns the limb.
    reaching=true;
    const motion=glassBashMotion(p.seconds-(p.lastBashAt??-100));
    const target=p.glassBashContact;
    const local=P(target.x-p.x,target.height-frame.chest.position.y,target.y-p.z);
    local.applyAxisAngle(P(0,1,0),-r.legacyYaw);
    local.applyAxisAngle(P(0,1,0),-frame.chest.rotation.y);
    local.sub(frame.chest.position.clone().setY(0));
    leftGrip.copy(fit.support).lerp(P(3,7,-7),motion.windup).lerp(local,motion.strike);
  }else if(bash.active&&p.bashRole==='push'){
    // A short forearm/shoulder extension separates the opponent, while
    // the primary hand keeps the gun from flailing through the torso.
    
    leftGrip.set(data.supportX+bash.reach*2,-4,-6);
  }else if(!p.down&&p.injury>0&&
    p.hitRegion!=='leg'&&!p.aiming&&!p.firing&&
    p.hitAge!==undefined&&p.hitAge>=0&&p.hitAge<1.1){
    // Only release the support grip to guard a fresh injury when the
    // operator is not actively aiming or already using that hand.
    
    const progress=Math.sin(Math.PI*clamp(p.hitAge/1.1,0,1));
    if(trauma&&!traumaExclusive)leftGrip.copy(fit.support).lerp(P(3+progress*2,-5,-5),trauma.guard);
    else leftGrip.set(3+progress*2,-5,-5);
  }else if((doorActive&&(p.doorGrip||p.doorPoint))||
    physicalContact?.contact.limb==='support-hand'){
    reaching=true;
    const anchor=physicalContact?.contact.limb==='support-hand'?
      physicalContact.contact.anchor:null;
    const doorTarget=anchor?
      {x:anchor.point.x,y:anchor.point.z}:
      gripWeight>0&&p.doorGrip?p.doorGrip.point:p.doorPoint!;
    const local=P(doorTarget.x-p.x,
      (anchor?.point.y??19)-frame.chest.position.y,
      doorTarget.y-p.z);
    local.applyAxisAngle(P(0,1,0),-r.legacyYaw);
    local.applyAxisAngle(P(0,1,0),-frame.chest.rotation.y);
    // Deliberate hand-off: release weapon, reach physical handle, and
    // return the support hand to its real gun grip after the latch moves.
    // D4: the real support hand follows the moving panel for the whole
    // physically retained interval. The same IK solver, not a second arm
    // controller, performs the reach and blended return to the weapon.
    const reach=anchor?physicalContact!.weight:
      gripWeight>0?gripWeight:
      p.lockpickActive?smooth(doorAge/.32):
      smooth(doorAge/.32)*(1-smooth((doorAge-.62)/.48));
    // Sustained D4 contact is an independent support arm, NOT a new
    // chest/weapon transform. The authoritative firing hand and muzzle
    // stay fixed while the left hand tracks a moving leaf. Retain the
    // legacy one-shot lean only for explicit non-grip interactions.
    const lean=anchor||gripWeight>0?0:clamp(local.x-13,0,2.4)*reach;
    if(anchoredAction){
      fullDoorContact=doorContactInChest(P(doorTarget.x,anchor?.point.y??19,doorTarget.y),
        P(p.x,frame.root.position.y,p.z),new THREE.Euler(r.legacyPitch,r.legacyYaw,r.legacyRoll,'XYZ'),frame.chest);
    }else{
      if(!anchor&&gripWeight<=0)frame.chest.position.x=lean;
      fullDoorContact=local.sub(P(lean,0,0)).clone();
    }
    leftGrip.copy(noHeldFirearm&&!p.unarmedPreview?neutralMannequinWrist(-1):fit.support)
      .lerp(fullDoorContact,reach);
    if(p.lockpickActive){
      const phase=(p.lockpickProgress??0)*Math.PI*20;
      leftGrip.x+=Math.sin(phase)*.72*reach;
      leftGrip.y+=Math.cos(phase)*.34*reach;
    }
  }
  // Preview-only evaluation; production continues to use the proven path.
  const dynamicEnvelope=p.poseV3Preview?poseEnvelope:null;
  const v3DynamicReports:Array<{
    side:string;status:string;reason:string;
    candidates:number;elbowDrop:number;outwardFlare:number;
    hardDepth:number;quality:number;
    reachError:number;violations:string[];
    evaluations:number;softScale:number;
  }>|null=diagnosticsEnabled?[]:null;
  if(p.flashHookPoint&&!p.down&&!p.surrender&&
    (equipmentActive||throwActive)){
    const hookTarget=P(p.flashHookPoint.x-p.x,
      19-frame.chest.position.y,p.flashHookPoint.y-p.z);
    hookTarget.applyAxisAngle(P(0,1,0),-r.legacyYaw);
    hookTarget.applyAxisAngle(P(0,1,0),-frame.chest.rotation.y);
    leftGrip.copy(hookTarget);
    reaching=true;
  }
  // The base hold is calculated from the very same ready/aim source used
  // by shot-time geometry. No previous-frame elbow memory; replay is pure.
  const manualCarry=!watchCarryFallback&&p.clearanceBlend===undefined&&!authoredOwner&&!consolidated&&!cohesiveGrip&&(handling==='high'||handling==='low')&&
    !p.unarmedPreview&&!p.down&&!p.surrender&&!reloadActive&&
    !treatmentActive&&!throwActive&&!doorActive&&
    !p.traversalProgress&&!p.firing&&
    p.handlingIntent!=='run'&&p.handlingIntent!=='traverse'&&
    handOwners.left==='weapon'&&handOwners.right==='weapon';
  const manualPhase=manualShort?authoredShortPhase(manualRaw):
    manualCarry&&carryTransitionActive?carryTransitionAlpha:
    manualCarry&&activeTransition?
      lowReadyBlendPhase(activeTransition.alpha):1;
  const manualPose=manualShort?
    liveShortStockPose(p.weapon,p.weaponConfiguration):
    manualCarry?liveReadyCarryPose(handling as 'high'|'low',
      p.weapon,p.weaponConfiguration):null;
  const manualSource=manualShort?
    p.clearanceShortFrom??shortStockSourceHandling(p.aimBlend??(p.aiming?1:0),moving,
      p.weapon,!!p.friendlyNear):'ready';
  const manualSourceFit=manualPose?fitWeaponPose({
    weapon:p.weapon,configuration:p.weaponConfiguration,
    handling:manualSource,
    yaw:p.handlingOverride==='short'?0:relativeYaw,recoil,
    armorPush:equipmentStockPush(p.equipment),
    aimBlend:p.handlingOverride?undefined:
      p.aimBlend??(p.aiming?1:0)}):null;
  // Stored Euler and XYZ targets are **exactly** the user's Lab export.
  // In a moving scene rotate wrist/bend targets around the stock when
  // facing relative to the chest changes; shoulders remain anatomical.
  const authoredPoint=(key:'supportHand'|'firingHand'|
      'supportElbow'|'firingElbow')=>{
    const start=new THREE.Vector3(...manualPose!.targets.stock);
    return new THREE.Vector3(...manualPose!.targets[key])
      .sub(start).applyAxisAngle(P(0,1,0),
        p.handlingOverride==='short'||authoringCarry?
          0:relativeYaw).add(manualCarry?fit.stock:start);
  };
  if((manualShort&&p.handlingOverride==='short'||manualCarry&&
      !!p.handlingOverride)&&physicalSpeed<.2){
    // Match the static workbench silhouette without altering the battle's
    // upper-body recoil/turn authority. This tiny torso adjustment only
    // runs for the explicitly selected stationary Lab stance.
    const angles=manualPose!.torso;
    frame.chest.rotation.x=THREE.MathUtils.lerp(frame.chest.rotation.x,
      THREE.MathUtils.degToRad(angles[0]),manualPhase);
    frame.chest.rotation.y=THREE.MathUtils.lerp(frame.chest.rotation.y,
      THREE.MathUtils.degToRad(angles[1]),manualPhase);
    frame.chest.rotation.z=THREE.MathUtils.lerp(frame.chest.rotation.z,
      THREE.MathUtils.degToRad(angles[2]),manualPhase);
  }
  const manualReport=manualShort?{
    progress:manualPhase,preset:manualPose!.preset,
    handTargets:'manual',solver:'single-two-bone',
    stock:fit.stock.toArray()}:null;
  r.root.userData.authoredShortStock=manualReport;
  r.root.userData.authoredReadyCarry=manualCarry?{
    mode:handling,source:manualPose!.preset,progress:manualPhase,
    stock:fit.stock.toArray(),contactGap:fit.contactError,
    solver:'user-workbench-two-bone'
  }:null;
  // Preserve the old M4-specific diagnostic only for exact M4A1 poses.
  r.root.userData.authoredM4ShortStock=
    manualReport&&manualPose!.preset==='ar-m4a1'&&
      p.weapon==='carbine'?manualReport:null;
  // Purely visual, time-limited SECURE gesture. Support hand briefly
  // leaves the weapon to reach forward; shot/muzzle data and GO contacts
  // remain authored solely by the fixed-tick game.
  const contactAge=p.civilianContactAge??Infinity;
  const contactReach=!equipmentActive&&!p.down&&!p.surrender&&!p.firing&&
    contactAge>=0&&contactAge<.64?
    Math.sin(Math.PI*contactAge/.64):0;
  const oneHandWeight=oneHandRetentionWeight(p,preparedDecision.action);
  const liveOneHand=oneHandWeight>0&&!p.retentionTransition&&!p.retentionPreview;
  const liveHandsFree=!!p.retentionTransition&&p.retentionTransition.mode!==null;
  const handsFreeAction=liveHandsFree&&p.retentionTransition!.weight>=1&&
    p.retentionTransition!.mode!=='held-one';
  const retainedAction=handsFreeAction?
    retainedActionHands(p,preparedDecision.action):null;
  const transportStow=!!(p.transportCarrier||loaded||transportContact)&&hasSuspension&&!p.down&&!p.surrender&&
    !p.primaryGrounded&&!p.worldWeaponReleased;
  const shieldStow=shieldHeld&&hasSuspension&&!p.primaryGrounded;
  const retentionMode=shieldStow?'front-slung':transportStow?'front-slung':switchingSlung?'front-slung':liveOneHand?'held-one':p.retentionTransition?
    p.retentionTransition.mode:p.retentionPreview;
  const retentionWeight=shieldStow?1:transportStow?1:switchingSlung?switchPose.retention:liveOneHand?oneHandWeight:p.retentionTransition?.weight??1;
  const retentionAssembly=retentionMode&&config?resolveWeaponAssembly(config):null;
  const retentionPack=hasSuspension?
    retentionPackBounds(r,clothing.packStyle,attachments[EAI.pack]):undefined;
  const retention=!p.primaryGrounded&&retentionMode&&retentionWeight>0&&!p.down&&!p.surrender&&!p.unarmedPreview&&
    (shieldStow||transportStow||switchingSlung||!p.firing&&!reloadActive&&(liveOneHand||liveHandsFree||!p.aiming&&!doorActive&&!throwActive&&!treatmentActive&&!equipmentActive)&&
    (p.secondarySwitch?.fraction??0)===0)?
    sampleRetentionTransition({mode:retentionMode,
      sling:readSlingKind(config?.slots.sling),scale:heldWeapon.scale,
      heldPosition:heldWeapon.position,heldQuaternion:heldWeapon.quaternion,
      primaryGrip:fit.primary,supportGrip:fit.support,
      balanceX:retentionAssembly?.balanceX??0,armorPush:p.equipment?.slots.armor==='armor-carrier'?1.2:
        p.equipment?.slots.armor==='armor-soft'?.6:0,
      pack:r.pack.visible,chestHeight:frame.chest.position.y,
      muzzleX:landmarks.muzzle.x,stockX:landmarks.stock.x,
      sockets:r.weaponBody.userData.retentionSockets,
      bounds:r.weaponBody.userData.retentionBounds,
      shape:r.weaponBody.userData.retentionShape,
      exterior:equipmentExterior(clothing.armorStyle,clothing.rigStyle,clothing.top),
      packBounds:retentionPack,
      rigDepth:p.equipment?.slots.rig&&p.equipment.slots.rig!=='rig-none'?1.5:0,
      beltDepth:p.equipment?.slots.belt&&p.equipment.slots.belt!=='belt-none'?1.25:0,
      locomotion:{stride:p.stride,speed:physicalSpeed,posture:p.posture,gait:p.gait,
        injury:p.injury,direction:(p.travelYaw??p.heading)-p.heading},
      motion:{stride:p.stride,speed:physicalSpeed,acceleration:p.acceleration,
        momentum:p.motionImpulse,posture:p.posture,gait:p.gait,
        profile:slingArtProfile(config?.slots.sling),strength:p.labRetentionMotionScale,
        turning:p.turning,massKg:retentionAssembly?.massKg??3,
        inertia:retentionAssembly?.rotationalInertia??100}},retentionWeight):null;
  if(retention){
    if((transportStow||shieldStow)&&!p.worldWeaponReleased&&!p.primaryGrounded)heldWeapon.visible=true;
    heldWeapon.position.copy(retention.position);
    heldWeapon.quaternion.copy(retention.quaternion);
  }
  if(shieldHeld&&!retention)heldWeapon.visible=false;
  if(p.transportPatient&&p.down&&!release){
    frame.chest.position.set(0,TRANSPORT_PATIENT_CHEST_Y,0);frame.chest.rotation.set(0,0,patientChestTilt(p.transportPatient));
  }
  const pairContacts=p.loadedTransport?.patientPose&&!p.down&&!p.surrender?
    patientTransportContacts(p.loadedTransport.patientPose,p.heading):null;
  r.root.userData.transportContactErrors=diagnosticsEnabled&&pairContacts?[]:null;
  // Ground transfer is sampled before either wrist is solved. The held
  // rigid weapon approaches the same floor point as the world-owned item.
  const groundPoint=p.primaryPlacement?.point;
  let groundGrips:[THREE.Vector3,THREE.Vector3]|null=null;
  if(diagnosticsEnabled)r.root.userData.groundContactErrors=groundPoint&&groundWeight>0?[]:null;
  if(groundPoint&&groundWeight>0&&!shieldHeld&&!loaded&&!transportContact){
    const floor=frame.chest.worldToLocal(P(groundPoint.x,GROUND_PRIMARY_HEIGHT,groundPoint.y));
    const yaw=p.primaryPlacement?.heading??p.heading;
    const worldRotation=new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI/2,-yaw,0,'YXZ'));
    const floorRotation=frame.chest.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(worldRotation);
    const origin=heldWeapon.position.clone(),rotation=heldWeapon.quaternion.clone();
    const weaponWeight=groundWeaponWeight(p.primaryPlacement);
    const end=origin.clone().lerp(floor,weaponWeight);
    const endRotation=rotation.clone().slerp(floorRotation,weaponWeight);
    const follow=(grip:THREE.Vector3)=>grip.clone().sub(origin).applyQuaternion(rotation.clone().invert()).applyQuaternion(endRotation).add(end);
    groundGrips=[follow(fit.support),follow(fit.primary)];
    if(!p.primaryGrounded){heldWeapon.position.copy(end);heldWeapon.quaternion.copy(endRotation);}
    else groundGrips=groundGrips.map((grip,i)=>neutralMannequinWrist(i===0?-1:1).lerp(grip,groundGripWeight(p.primaryPlacement))) as [THREE.Vector3,THREE.Vector3];
  }
  beginOperatorArmPose(r,scratch);
  // S6.2: single upper-body IK owner. Draw fraction, aim and reload clocks
  // are fixed-step facts; this pure pose is never a second combat state.
  // Keep dedicated door/medical/flash gestures in charge when hands are busy.
  const sidearmId=p.equipment?.secondary?.weapon;
  const sidearmShape=sidearmId&&p.poseSolids?secondaryHeldShape(r.hip):undefined;
  // In tactical play, actual solids continuously retract the pistol, not
  // a binary swap of the two wrists to an unrelated retention pose.
  const physicalSidearm=!!sidearmId&&!p.labPistolContacts&&!shieldHeld&&!transportStow&&
    !p.secondaryReload&&(!!sidearmShape||!!p.heldShotPose)&&switchPose.pistol>=1;
  const pistolHandling=physicalSidearm&&!p.handlingDecision?chooseCarry({
    aim:aimLevel,moving,obstruction:false,friendlyNear:!!p.friendlyNear,
    friendlyAhead:p.friendlyAhead,intent:p.handlingIntent,threatRange:p.threatRange
  }).handling:handling;
  const livePistolStance=p.handlingIntent&&
    (pistolHandling==='low'||pistolHandling==='high'||pistolHandling==='ready')?pistolHandling:undefined;
  const pistolProgress=p.progressiveReady?p.clearanceBlend:undefined;
  const pistolFrom=p.clearanceFrom==='low'||p.clearanceFrom==='high'||p.clearanceFrom==='ready'?p.clearanceFrom:undefined;
  const pistolCompact=physicalSidearm&&!p.firing?placement?.pistolCompact??0:0;
  const pistolPitch=secondaryReadyPitch(livePistolStance,pistolProgress,pistolFrom)-pistolCompact*.12;
   const secondaryTarget=sidearmId&&
    switchPose.pistol>.08&&
    !p.unarmedPreview&&!p.down&&!p.surrender&&!treatmentActive&&
    !equipmentActive&&!doorActive&&!throwActive?
    secondaryUpperBodyTargets({
      fraction:switchPose.pistol,
      aim:p.aimBlend??(p.aiming?1:0),moving:physicalSpeed>3,
      obstructed:!physicalSidearm&&(!!p.obstruction||!!p.clearanceBlocked),
      authoredManipulation:manipulationAccent,
      reloadProgress:p.secondaryReload?
        p.secondaryReload.elapsed/Math.max(.001,p.secondaryReload.duration):null,
      stance:p.labPistolStance,liveStance:livePistolStance,compact:pistolCompact,
      liveFrom:pistolProgress===undefined?undefined:pistolFrom,
      stanceBlend:p.labPistolStanceBlend??(pistolProgress===undefined?undefined:secondaryReadyBlend(pistolProgress)),
      labContacts:p.labPistolContacts,
      labSlideRack:p.labPistolSlideRack,
      labPitch:p.labPistolPitch
    }):null;
  let sidearmFit:HeldFit|undefined;
  let sidearmPresentation:Parameters<typeof presentSecondaryDraw>[9];
  if(physicalSidearm&&sidearmId&&secondaryTarget){
    const lm=weaponLandmarks(sidearmId);
    const {pivot,scale}=lm;
    const relative=(pt:{x:number;y:number;z:number})=>
      P(pt.x-pivot.x,pt.y-pivot.y,pt.z-pivot.z).multiplyScalar(scale);
    const grip=relative(lm.primary);
    const chestWorld=frame.chest.getWorldQuaternion(new THREE.Quaternion());
    const rotation=chestWorld.clone().invert()
      .multiply(new THREE.Quaternion().setFromAxisAngle(P(0,1,0),-alignedCarryHeading))
      .multiply(new THREE.Quaternion().setFromAxisAngle(P(0,0,1),pistolPitch));
    const f=secondaryTarget.firing;
    // The carry recipe historically places the art pivot at the wrist.
    // Keep that visual starting point, but solve both true artwork grips.
    const origin=P(f.x,f.y,f.z);
    sidearmFit={origin,stock:origin,rotation:new THREE.Euler().setFromQuaternion(rotation),
      primary:grip.clone().applyQuaternion(rotation).add(origin),
      support:relative(lm.support).applyQuaternion(rotation).add(origin)};
    const shoulders:[THREE.Vector3,THREE.Vector3]=[shoulderFor(0),shoulderFor(1)];
    const clear=sidearmShape&&p.poseSolids?
      heldSolidCorrection<HeldFit>(sidearmShape,1,p.poseSolids,p.x,p.z,frame.chest):undefined;
    sidearmFit=p.firing&&p.heldShotPose?
      fitHeldShot(sidearmFit,frame.chest,p.heldShotPose!,relative(lm.muzzle),{shoulders,seated:false,clear}):
      settleHeldFit(sidearmFit,{shoulders,seated:false,clear});
    if(!p.firing&&p.heldRecoveryPitch)
      sidearmFit=pitchHeldFit(sidearmFit,p.heldRecoveryPitch,{shoulders,seated:false,clear});
    sidearmPresentation={rotation:chestWorld.multiply(new THREE.Quaternion().setFromEuler(sidearmFit.rotation)),
      gripFromPivot:grip};
  }
  const jointContinuityDt=p.poseSolids&&!p.deterministic&&!discontinuity&&r.lastPose&&
    !p.down&&!p.surrender&&!physicalContact&&!doorActive&&!throwActive&&!treatmentActive&&
    !equipmentActive&&!transportContact?dt:0;
  const handlingContinuity=!!p.authoredHandlingPreview&&handlingContinuityAllowed({
    firing:p.firing,aiming:p.aiming||aimLevel>.01,down:p.down,surrender:p.surrender,
    actionOwned:reloadActive||treatmentActive||doorActive||throwActive||equipmentActive||
      !!physicalContact||!!transportContact||!!loaded||!!p.secondaryReload||!!p.lockpickActive||
      !!kick||bash.active||!!p.studioGesture||!!p.civilianGesture,
    unarmed:p.unarmedPreview});
  // Low/high carry already has a single authored gun seat. Reuse a stable
  // validated neutral bend, rather than re-ranking elbow silhouettes on
  // every footfall. Keep action owners and explicit stance bridges intact.
  const steadyBends=steadyCarryMotion&&aimLevel<.01&&!authoredSuppressed&&
    !activeTransition&&!carryTransitionActive&&!retention&&!secondaryTarget&&
    !p.primaryGrounded&&!p.poseV3StrictContact&&dynamicEnvelope&&
    (handling==='low'||handling==='high'||consolidated&&handling==='ready')?steadyCarryBends(r,{
      weapon:p.weapon,configuration:config,handling,envelope:dynamicEnvelope,
      shoulders:[shoulderFor(0),shoulderFor(1)],
      armorPush:equipmentStockPush(p.equipment),visual:!!p.poseV3Preview,cohesive:cohesiveGrip||consolidated}):null;
  const authoredWarnings:string[]=[];
  // A wall/door/teammate contact may own the support hand, not both arms.
  // Keep genuinely unoccupied hands on the relaxed anatomical rest pose,
  // independent of the invisible primary's SHORT/obstruction fit.
  const freeSupportContact=!!fullDoorContact&&reaching;
  const freeHandsIdle=noHeldFirearm&&!p.unarmedPreview&&!retention&&
    !p.down&&!p.surrender&&!p.firing&&!shieldHeld&&!treatmentActive&&
    !equipmentActive&&!throwActive&&!reloadActive&&!p.secondaryReload&&
    !transportContact&&!loaded&&!p.transportCarrier&&!p.studioGesture&&!p.civilianGesture&&
    !kick&&!bash.active&&contactReach<=.001&&(!reaching||freeSupportContact)&&
    (!doorActive||freeSupportContact);
  const restraintActive=equipmentActive&&p.equipmentInteraction?.item==='zip-tie';
  const restraintContact=restraintActive&&p.restraintPoint?
    frame.chest.worldToLocal(P(p.restraintPoint.x,p.restraintPoint.height,p.restraintPoint.y)):null;
  for(let i=0;i<2;i++){
    const sign=i===0?-1:1,arm=r.arms[i];
    // Custody is an action-owned pair of wrists, never a rifle carry elbow.
    // Solve once with fixed anatomical lengths and a stable mirrored pole.
    if(p.surrender&&(p.restrained||p.suspectRestraintProgress!==undefined)||restraintActive&&!shieldHeld){
      const shoulder=shoulderFor(i);
      const cuffed=p.surrender&&p.restrained;
      const subject=p.surrender&&p.suspectRestraintProgress!==undefined;
      const target=restrainedNpcArmTarget(sign as -1|1);
      const contact=restraintContact??P(13,-5,0);
      const settled=P(target.wrist.x,target.wrist.y,target.wrist.z);
      const settledPole=P(target.pole.x,target.pole.y,target.pole.z);
      let desired:THREE.Vector3,pole:THREE.Vector3;
      if(cuffed){
        desired=settled;pole=settledPole;
      }else if(subject){
        const phase=suspectRestraintFrame(p.suspectRestraintProgress!,sign as -1|1);
        // Follow the outside silhouette in the animated mannequin, then
        // settle into the existing bound pose. Never move the actor root.
        desired=(i===0?leftGrip:rightGrip).clone().lerp(settled,phase.fold);
        desired.z+=sign*4*phase.arc;
        const corridor=elbowCorridor(handling,sign as -1|1,profile);
        pole=P(corridor.x,corridor.y,corridor.z).sub(shoulder).lerp(settledPole,phase.fold);
      }else{
        const t=p.equipmentInteraction!.progress;
        const phase=p.suspectRestraintActor&&restraintContact?
          suspectRestraintFrame(t,sign as -1|1):null;
        desired=P(5,-8,sign*5).lerp(contact.clone().add(P(0,0,sign*2.4)),
          phase?phase.contact:restraintGestureWeight(t));
        pole=P(6,-8,sign*3);
      }
      const solved=solveTwoBone(shoulder,desired,10,10,pole,ARM_LIMITS);
      arm.bend.copy(solved.bendPlane);arm.outOfReach=!solved.reached;
      r.elbowSpread[i]=Math.max(0,sign*(solved.joint.z-shoulder.z));
      setOperatorArmSegments(scratch,i as 0|1,shoulder,solved.joint,solved.effector,scratch.sides[i]);
      setOperatorHandPose(scratch,i as 0|1,solved.effector,0);
      const palm=operatorHandTransform(scratch,i as 0|1);
      palm.quaternion.setFromUnitVectors(P(1,0,0),solved.effector.clone().sub(solved.joint).normalize());
      continue;
    }
    if(shieldHeld&&(i===0||!secondaryTarget)){
      const shoulder=shoulderFor(i);
      const ready=shield!.mode==='ready'?1:0;
      const transition=shield!.transition;
      const phase=transition?clamp(transition.elapsed/transition.duration,0,1):0;
      const raised=transition?ready+(Number(transition.to==='ready')-ready)*phase:ready;
      const bump=shieldImpactAccent(shield,p.seconds);
      const requested=i===0?P(9-bump*1.2,-8+raised*6-bump*.6,-3):P(3,-8,8);
      const solved=solveTwoBone(shoulder,requested,10,10,P(2,-8,sign*4),ARM_LIMITS);
      arm.bend.copy(solved.bendPlane);arm.outOfReach=!solved.reached;
      r.elbowSpread[i]=Math.max(0,sign*(solved.joint.z-shoulder.z));
      setOperatorArmSegments(scratch,i as 0|1,shoulder,solved.joint,solved.effector,scratch.sides[i]);
      setOperatorHandPose(scratch,i as 0|1,solved.effector,0);continue;
    }
    if(p.transportPatient&&p.down){
      const base=i===0?ANATOMY.shoulderLeft:ANATOMY.shoulderRight;
      const shoulder=P(base.x,base.y,base.z),wrist=patientWrist(p.transportPatient,sign);
      const target=P(wrist.x,wrist.y,wrist.z).lerp(i===0?leftGrip:rightGrip,smooth(release));
      const solved=solveTwoBone(shoulder,target,10,10,P(-4,-6-(patientAccent?.elbowDrop??0),sign*4+(patientAccent?.elbowSway??0)),ARM_LIMITS);
      arm.bend.copy(solved.bendPlane);arm.outOfReach=!solved.reached;
      r.elbowSpread[i]=Math.max(0,sign*(solved.joint.z-shoulder.z));
      setOperatorArmSegments(scratch,i as 0|1,shoulder,solved.joint,solved.effector,scratch.sides[i]);
      setOperatorHandPose(scratch,i as 0|1,solved.effector,0);continue;
    }
    if(loaded&&(!transportContact||pairContacts)&&(!armedTransport||i===0)){
      const shoulder=shoulderFor(i),target=i===0?loaded.wristLeft:loaded.wristRight;
      // Convert the paired world anchor through the exact current chest
      // matrix (including loaded lean and pelvis yaw), not just yaw math.
      const requested=pairContacts?frame.chest.worldToLocal(pairContacts[i].clone()):P(target.x,target.y,target.z);
      const bend=loadedCarrierElbowPole(p.loadedTransport?.mode??'drag',sign);
      const pole=P(bend.x,bend.y,bend.z);
      if(carrierAccent){pole.y-=carrierAccent.elbowDrop;pole.z+=sign*carrierAccent.elbowOutward;}
      const solved=solveTwoBone(shoulder,requested,10,10,pole,ARM_LIMITS);
      if(diagnosticsEnabled&&pairContacts)r.root.userData.transportContactErrors.push(solved.effector.distanceTo(requested));
      arm.bend.copy(solved.bendPlane);arm.outOfReach=!solved.reached;
      r.elbowSpread[i]=Math.max(0,sign*(solved.joint.z-shoulder.z));
      setOperatorArmSegments(scratch,i as 0|1,shoulder,solved.joint,solved.effector,scratch.sides[i]);
      setOperatorHandPose(scratch,i as 0|1,solved.effector,0);
      // Align the palm with the finished forearm, so the contact does not
      // look like a disconnected sideways fist.
      const palm=operatorHandTransform(scratch,i as 0|1);
      palm.quaternion.setFromUnitVectors(P(1,0,0),solved.effector.clone().sub(solved.joint).normalize());
      continue;
    }
    if(groundGrips){
      const shoulder=shoulderFor(i);
      const solved=solveTwoBone(shoulder,groundGrips[i],10,10,P(5,-8,sign*6),ARM_LIMITS);
      if(diagnosticsEnabled)r.root.userData.groundContactErrors?.push(solved.effector.distanceTo(groundGrips[i]));
      arm.bend.copy(solved.bendPlane);arm.outOfReach=!solved.reached;
      r.elbowSpread[i]=Math.max(0,sign*(solved.joint.z-shoulder.z));
      setOperatorArmSegments(scratch,i as 0|1,shoulder,solved.joint,solved.effector,scratch.sides[i]);
      setOperatorHandPose(scratch,i as 0|1,solved.effector,0);
      continue;
    }
    // C1/C2: the same finished support wrist owns the lamp in both
    // empty-hand and sidearm presentation. Action owners always win.
    if(i===0&&flashlightPhase>0&&(handOwners.left==='flashlight'||(!p.handheldLightHeld&&!physicalContact&&!doorActive&&!reloadActive&&!equipmentActive&&!treatmentActive&&!throwActive&&!shieldHeld))&&!transportStow&&!loaded&&!p.down&&!p.surrender&&!p.secondaryReload){
      const shoulder=shoulderFor(i),target=secondaryTarget?.firing;
      const ready=target?P(target.x-2,target.y-3,target.z-3):P(9,-3,-6);
      const neutral=secondaryTarget?P(secondaryTarget.support.x,secondaryTarget.support.y,secondaryTarget.support.z):neutralMannequinWrist(-1);
      const socket=P(3,-11,-8);
      const requested=flashlightPhase<=.45?neutral.lerp(socket,smooth(flashlightPhase/.45)):socket.lerp(ready,smooth((flashlightPhase-.45)/.55));
      const solved=solveTwoBone(shoulder,requested,10,10,P(4,-8,-4),ARM_LIMITS);
      arm.bend.copy(solved.bendPlane);arm.outOfReach=!solved.reached;
      r.elbowSpread[i]=Math.max(0,shoulder.z-solved.joint.z);
      setOperatorArmSegments(scratch,0,shoulder,solved.joint,solved.effector,scratch.sides[0]);
      setOperatorHandPose(scratch,0,solved.effector,0);
      continue;
    }
    if(freeHandsIdle&&(i===1||!freeSupportContact)){
      const side=sign as -1|1;
      const base=i===0?ANATOMY.shoulderLeft:ANATOMY.shoulderRight;
      const shoulder=P(base.x,base.y,base.z);
      const requested=neutralMannequinWrist(side);
      const solved=solveTwoBone(shoulder,requested,10,10,neutralMannequinElbowPole(side),ARM_LIMITS);
      arm.bend.copy(solved.bendPlane);arm.outOfReach=!solved.reached;
      r.elbowSpread[i]=Math.max(0,sign*(solved.joint.z-shoulder.z));
      setOperatorArmSegments(scratch,i as 0|1,shoulder,solved.joint,solved.effector,scratch.sides[i]);
      setOperatorHandPose(scratch,i as 0|1,solved.effector,0);
      operatorHandTransform(scratch,i as 0|1).quaternion.setFromUnitVectors(P(1,0,0),solved.effector.clone().sub(solved.joint).normalize());
      continue;
    }
    if(retention&&!transportContact&&!loaded&&!transportStow&&(!liveOneHand||i===1)&&!retainedAction?.[i]&&(!switchingSlung||switchPose.pistol<=.08)){
      const shoulder=shoulderFor(i),requested=(i===0?retention.left:retention.right).clone();
      const gesture=p.studioGesture,gestureHand=i===0&&gesture?studioGestureHand(gesture.kind):null;
      if(gestureHand&&gesture)requested.lerp(P(...gestureHand),clamp(gesture.weight,0,1));
      const actualSource=coupled?.arms??coordinatedDynamic?.arms;
      const corridor=elbowCorridor(handling,sign as -1|1,profile);
      const sourcePole=actualSource?.[i]?.joint.clone().sub(shoulder)??
        P(corridor.x,corridor.y,corridor.z).sub(shoulder);
      const release=retentionHandRelease(retention.mode,sign as -1|1,retentionWeight);
      const restShoulder=i===0?ANATOMY.shoulderLeft:ANATOMY.shoulderRight;
      const holdingOne=retention.mode==='held-one'&&i===1;
      const shoulderRelax=holdingOne?retentionWeight*.78:release;
      shoulder.lerp(P(restShoulder.x,restShoulder.y-(retention.mode==='side-slung'&&i===1?.44:.28),restShoulder.z),shoulderRelax);
      const solved=solveUnifiedRetentionArm({
        shoulder,desired:requested,sourcePole,release,side:sign as -1|1,
        outboardStow:retention.mode==='side-slung'&&i===1,
        oneHandHold:holdingOne,poseWeight:retentionWeight,
        envelope:poseEnvelope??poseClearanceEnvelope(clothing.armorStyle,clothing.rigStyle,clothing.top),
        scratch,armIndex:i as 0|1
      }).solution;
      arm.bend.copy(solved.bendPlane);arm.outOfReach=requested.distanceTo(shoulder)>19.92||!solved.reached;
      r.elbowSpread[i]=Math.max(0,sign*(solved.joint.z-shoulder.z));
      setOperatorArmSegments(scratch,i as 0|1,shoulder,solved.joint,solved.effector,scratch.sides[i]);
      setOperatorHandPose(scratch,i as 0|1,solved.effector,
        clamp(fit.rotation.y,-1,1)*(1-release)+sign*.14*release);
      continue;
    }
    if((!transportStow||armedTransport&&i===1)&&secondaryTarget&&secondaryTarget.weight>0&&(!armedTransport||i===1)){
      let shoulder=shoulderFor(i);
      const actualSource=coupled?.arms??coordinatedDynamic?.arms;
      const source=p.primaryGrounded||!hasIssuedPrimary(p.equipment)?neutralMannequinWrist(sign as -1|1):
        switchingSlung&&retention?(i===0?retention.left:retention.right):
        actualSource?actualSource[i].effector:i===0?fit.support:fit.primary;
      const target=sidearmFit?(i===0?sidearmFit.support:sidearmFit.primary):
        i===0?secondaryTarget.support:secondaryTarget.firing;
      const requested=source.clone().lerp(P(target.x,target.y,target.z),
        secondaryTarget.weight);
      // Lab close retention has its own elbow bend poles. The ordinary
      // downward rifle pole folds pistol wrists across the torso.
      const closeLab=!!p.labPistolContacts&&
       p.labPistolStance==='retention';
      const retentionPole=i===0?
       LAB_CLOSE_RETENTION.supportElbowPole:
       LAB_CLOSE_RETENTION.firingElbowPole;
      let guide=closeLab?
       P(retentionPole.x,retentionPole.y,retentionPole.z):
       (i===0?P(5,-8,-3):P(5,-8,4));
      const handoff=handlingContinuity&&secondaryTarget.weight<1;
      if(handoff){
        const phase=secondaryTarget.weight;
        const base=i===0?ANATOMY.shoulderLeft:ANATOMY.shoulderRight;
        if(switchingSlung&&retention)
          shoulder=handoffShoulder(shoulder,P(base.x,base.y-.28,base.z),requested,phase);
        const corridor=elbowCorridor(handling,sign as -1|1,profile);
        const sourcePole=switchingSlung&&retention?neutralMannequinElbowPole(sign as -1|1):
          actualSource?.[i]?.bendPlane??P(corridor.x,corridor.y,corridor.z).sub(shoulder);
        guide=handlingBendGuide(shoulder,requested,sourcePole,guide,sign as -1|1,phase);
      }
      const solved=stabilizeHeldElbow(shoulder,solveTwoBone(shoulder,requested,10,10,guide,ARM_LIMITS),
        arm.bend,sign as -1|1,jointContinuityDt,legacyArmorFront);
      arm.bend.copy(solved.bendPlane);
      arm.outOfReach=!solved.reached;
      r.elbowSpread[i]=Math.max(0,
        sign*(solved.joint.z-shoulder.z));
      setOperatorArmSegments(scratch,i as 0|1,
        shoulder,solved.joint,solved.effector,scratch.sides[i]);
      const sourceYaw=switchingSlung&&retention?sign*.14:clamp(fit.rotation.y,-1,1);
      setOperatorHandPose(scratch,i as 0|1,solved.effector,
        handoff?handoffPalmYaw(sourceYaw,0,secondaryTarget.weight):0);
      if(p.labPistolContacts)
       orientLabPistolHand(scratch,i as 0|1,
        p.labPistolPitch??0,p.labPistolStance==='retention',handoff?secondaryTarget.weight:1);
      continue;
    }
    if(i===0&&guardedSupport&&!retention&&!releaseLeft){
      const shoulder=shoulderFor(0);
      const rest=shoulder.clone().add(P(3,-12,-1.8));
      const solved=stabilizeHeldElbow(shoulder,
        solveTwoBone(shoulder,rest,10,10,P(1,-3,-5),ARM_LIMITS),
        arm.bend,-1,jointContinuityDt,legacyArmorFront);
      arm.bend.copy(solved.bendPlane);arm.outOfReach=false;
      setOperatorArmSegments(scratch,0,shoulder,solved.joint,solved.effector,scratch.sides[0]);
      setOperatorHandPose(scratch,0,solved.effector,-.12);
      continue;
    }
    if(compactArms&&!retention&&!releaseLeft&&!releaseRight){
      const shoulder=COMPACT_SHOULDERS[i];
      const solved=stabilizeHeldElbow(shoulder,compactArms.arms[i],
        arm.bend,sign as -1|1,jointContinuityDt,legacyArmorFront,undefined,'compact');
      arm.bend.copy(solved.bendPlane);arm.outOfReach=false;
      r.elbowSpread[i]=Math.max(0,sign*(solved.joint.z-shoulder.z));
      setOperatorArmSegments(scratch,i as 0|1,shoulder,solved.joint,solved.effector,scratch.sides[i]);
      setOperatorHandPose(scratch,i as 0|1,solved.effector,fit.rotation.y);
      continue;
    }
    if(clearanceCarryArms&&!retention&&!releaseLeft&&!releaseRight){
      const shoulder=clearanceCarryArms.shoulders[i];
      const solved=stabilizeHeldElbow(shoulder,clearanceCarryArms.arms[i],
        arm.bend,sign as -1|1,jointContinuityDt,legacyArmorFront,undefined,
        fit.handling==='short'?'compact':!pathOwned);
      arm.bend.copy(solved.bendPlane);arm.outOfReach=false;
      r.elbowSpread[i]=Math.max(0,sign*(solved.joint.z-shoulder.z));
      setOperatorArmSegments(scratch,i as 0|1,shoulder,solved.joint,solved.effector,scratch.sides[i]);
      setOperatorHandPose(scratch,i as 0|1,solved.effector,fit.rotation.y);
      continue;
    }
    const automaticTuck=manualShort&&fit.handling==='short'&&p.handlingOverride!=='short';
    if(watchCarryFallback||(!authoredOwner||automaticTuck)&&!transportContact&&!p.primaryGrounded&&!retention&&
       (manualShort&&fit.handling==='short'||manualCarry)&&manualSourceFit&&!equipmentActive&&(!p.poseSolids||automaticTuck)){
      const startShoulder=shoulderFor(i);
      const shoulder=watchCarryFallback?startShoulder:
        startShoulder.clone().lerp(new THREE.Vector3(...manualPose!.targets[
          i===0?'supportShoulder':'firingShoulder']),manualPhase);
      let wrist=i===0?fit.support:fit.primary;
      if(!watchCarryFallback&&!alignFiringPose&&!automaticTuck){
        const oldWrist=carryTransitionActive&&carryTransitionHands?
          carryTransitionHands[i]:
          i===0?manualSourceFit!.support:manualSourceFit!.primary;
        wrist=oldWrist.clone().lerp(authoredPoint(i===0?'supportHand':'firingHand'),manualPhase);
      }
      const source=watchCarryFallback?fit.handling:manualSource;
      const natural=elbowCorridor(source,sign as -1|1,handlingProfile(source,p.weapon));
      const normalGuide=P(natural.x,natural.y,natural.z);
      const authoredGuide=watchCarryFallback?normalGuide:
        automaticTuck&&p.shortRoute==='over'?(i===0?P(9,-2,-5):P(-3,1,14)):
          authoredPoint(i===0?'supportElbow':'firingElbow');
      // The derived MP5 short-stock endpoint inherits rifle elbow guides.
      // Keep its actual wrist/stock targets, but use the compact anatomical
      // bend corridor and a continuous transition for the un-authored SMG.
      // Explicit authored runtime poses remain owned by their original path.
      const derivedCompact=!watchCarryFallback&&manualShort&&p.weapon==='smg'&&
        (!p.weaponConfiguration?.build||p.weaponConfiguration.build.family==='hk');
      const pole=normalGuide.lerp(authoredGuide,manualPhase).sub(shoulder);
      if(derivedCompact&&i===1){
        // An outward guide through mid-fold avoids the two possible
        // rotation branches when wrist and elbow poles line up.
        pole.z+=8*Math.sin(Math.PI*manualPhase);
      }
      const bend=automaticTuck&&carryTransitionActive&&carryTransitionBends?
        handlingBendGuide(shoulder,wrist,carryTransitionBends[i],pole,sign as -1|1,carryTransitionAlpha):pole;
      const initial=solveTwoBone(shoulder,wrist,10,10,bend,ARM_LIMITS);
      const valid=automaticTuck&&nearDoor?constrainCarryElbow(shoulder,wrist,initial,
        sign as -1|1,legacyArmorFront,i===1,true):initial;
      const solved=stabilizeHeldElbow(shoulder,valid,
        arm.bend,sign as -1|1,automaticTuck?jointContinuityDt:0,legacyArmorFront,undefined,automaticTuck&&nearDoor);
      r.elbowSpread[i]=Math.max(0,
        sign*(solved.joint.z-shoulder.z));
      arm.bend.copy(solved.bendPlane);
      arm.outOfReach=!solved.reached;
      setOperatorArmSegments(scratch,i as 0|1,
        shoulder,solved.joint,solved.effector,scratch.sides[i]);
      setOperatorHandPose(scratch,i as 0|1,solved.effector,
        fit.rotation.y);
      r.gripError=Math.max(r.gripError,
        solved.effector.distanceTo(i===0?fit.support:fit.primary));
      continue;
    }
    const freeContactArm=freeHandsIdle&&i===0&&freeSupportContact;
    const shoulder=freeContactArm?P(ANATOMY.shoulderLeft.x,ANATOMY.shoulderLeft.y,ANATOMY.shoulderLeft.z):shoulderFor(i);
    const sourceArm=authoredLabSwitch&&!freeContactArm?
      activeTransition?.authoredArms?.[i]:undefined;
    const grip=i===0?leftGrip:rightGrip;
    let desired:THREE.Vector3;
    if(p.down&&(i===0&&releaseLeft||i===1&&releaseRight)){
      desired=grip.clone();
    }else if(p.surrender||i===0&&reaching){
      desired=grip.clone();
    }else if(i===0&&!releaseLeft){
      // Ordinary walking, side shuffles, turning and ADS never release
      // the support hand. Only a deliberate action may move it.
      desired=fit.support.clone();
    }else if(i===1){
      desired=treatmentActive&&releaseRight?rightGrip.clone():fit.primary.clone();
    }else{
      desired=grip.clone().multiply(P(data.lengthScale,1,1))
        .applyEuler(fit.rotation).add(fit.origin);
      if(i===0&&reloadHandChest)desired.copy(reloadHandChest);
    }
    if(transportStow&&retention&&p.transportCarrier&&!loaded&&!transportContact){
      // A compact authored support gesture, not an inferred physical grip.
      // The real carried subject and elevation remain scene-owned.
      const carry=p.transportCarrier.mode==='carry';
      const dx=p.transportCarrier.target.x-p.x,dz=p.transportCarrier.target.y-p.z;
      const forward=clamp(dx*Math.cos(p.heading)+dz*Math.sin(p.heading),-12,12);
      desired=shoulder.clone().add(P(carry?-3:Math.min(-3,forward*.55),
        carry?-5:-13,sign*(carry?1.2:1.8)));
    }else if(retention&&retainedAction?.[i]){
      if(treatmentActive)desired=i===0?leftGrip.clone():rightGrip.clone();
      else if(i===1)desired=leftGrip.clone().add(P(-1,0,3.2));
      else if(reaching||equipmentActive)desired=leftGrip.clone();
      // Other actions retain the existing local/world target conversion.
    }else if(p.primaryGrounded&&(treatmentActive||doorActive||equipmentActive)){
      if(treatmentActive)desired=i===0?leftGrip.clone():rightGrip.clone();
      else if(i===1)desired=leftGrip.clone().add(P(-1,0,3.2));
      else desired=leftGrip.clone();
    }
    if(p.primaryGrounded&&!freeContactArm&&!p.down&&!p.surrender&&!treatmentActive&&!equipmentActive&&!doorActive&&!throwActive){
      desired=P(3,-8.6,sign*9);
    }
    if(p.lockpickActive&&physicalContact?.contact.intent==='tool'&&i===1){
      // Both hands reference the same sampled tool target. The second
      // wrist stays beside the support wrist throughout the work phase.
      desired=leftGrip.clone().add(P(-1,0,3.2));
    }
    if(transportContact&&p.transportContact&&!p.down&&!p.surrender&&(!armedTransport||i===0)){
      const target=transportContactHands(p.transportContact,p.heading)[i as 0|1];
      const local=P(target.x-p.x,5-frame.chest.position.y,target.y-p.z);
      local.applyAxisAngle(P(0,1,0),-r.legacyYaw);
      local.applyAxisAngle(P(0,1,0),-frame.chest.rotation.y);
      desired.copy(P(3,-8.6,sign*9)).lerp(local,transportContact.reach);
    }
    if(p.unarmedPreview&&p.civilianGesture){
      const gesture=p.civilianGesture;
      const wrist=gesture==='hands-behind'?
        P(-5,-8,sign*2):
        gesture==='hands-up'?P(1,10,sign*2):
        P(5,7,-sign*2);
      desired=shoulder.clone().add(wrist);
      if(npc&&!p.surrender&&gesture!=='hands-behind')
        desired.lerp(neutralMannequinWrist(sign as -1|1),1-npc.guardWeight);
    }else if(i===0&&contactReach>.001){
      desired.lerp(shoulder.clone().add(P(11,-3,-2)),contactReach);
    }
    if(!freeContactArm&&carryTransitionActive&&carryTransitionHands&&!(i===0&&reaching)&&!(authoredOwner&&referenceAim&&!releaseLeft&&!releaseRight))
      desired.copy(carryTransitionHands[i]).lerp(
        desired,carryTransitionAlpha);
    // At phase zero reproduce the *exact* displayed source anatomy.
    // Subsequent frames are resolved from a continuous source elbow pole.
    if(sourceArm&&activeTransition!.alpha<=0){
      r.elbowSpread[i]=Math.max(0,
        sign*(sourceArm.elbow.z-shoulder.z));
      arm.bend.copy(sourceArm.bend);arm.outOfReach=false;
      setOperatorArmSegments(scratch,i as 0|1,
        shoulder,sourceArm.elbow,sourceArm.wrist,scratch.sides[i]);
      setOperatorHandPose(scratch,i as 0|1,sourceArm.wrist,
        clamp(fit.rotation.y,-1,1));
      continue;
    }
    // One final writer consumes either approved paired-arm source.
    // Coupled low-ready wins first (as before), followed by coordinated
    // V3 arms. Only when neither owns the pair does generic IK run.
    // No second IK pass may undo a validated elbow/armor solution.
    const destinationArms=coupled?.arms??coordinatedDynamic?.arms??null;
    const pairedArms=beforeSolids===fit&&!transportContact&&!p.primaryGrounded&&!retention&&!carryTransitionActive&&!authoredBridge&&
      !reaching&&!p.unarmedPreview&&contactReach<.001&&!equipmentActive?destinationArms:null;
    if(pairedArms){
      const limb=pairedArms[i];
      r.elbowSpread[i]=Math.max(0,sign*(limb.joint.z-shoulder.z));
      arm.bend.copy(limb.bendPlane);
      arm.outOfReach=false;
      setOperatorArmSegments(scratch,i as 0|1,
        shoulder,limb.joint,limb.effector,scratch.sides[i]);
      setOperatorHandPose(scratch,i as 0|1,limb.effector,
        clamp(fit.rotation.y,-1,1));
      if(!coupled&&coordinatedDynamic?.arms){
        const report=coordinatedDynamic.reports![i];
        v3DynamicReports?.push({
          side:i===0?'support':'firing',status:'clear',reason:'valid',
          candidates:6,elbowDrop:report.elbowDrop,
          outwardFlare:report.outwardFlare,
          hardDepth:report.hardDepth,quality:report.quality,
          reachError:0,violations:[],
          evaluations:6,softScale:coordinatedDynamic.softScales![i]
        });
      }
      continue;
    }
    const neutralArms=!!p.unarmedPreview&&!p.down&&!p.surrender&&
      !p.civilianGesture;
    if(neutralArms){
      desired=neutralMannequinWrist(sign as -1|1);
      const accent=npc?.wrists[i];
      if(accent){desired.x+=accent.x;desired.y+=accent.y;desired.z+=accent.z;}
      const gesture=p.studioGesture,target=i===0&&gesture?studioGestureHand(gesture.kind):null;
      if(target&&gesture)desired.lerp(P(...target),clamp(gesture.weight,0,1));
    }
    // Reach with the shoulder before clamping the arm. Keep movement
    // bounded to the authored anatomical envelope; never stretch bones.
    if(authoredOwner&&referenceAim&&i===0&&!releaseLeft&&!reaching&&!retention&&!secondaryTarget){
      const dy=desired.y-shoulder.y,dz=desired.z-shoulder.z;
      const reachX=Math.sqrt(Math.max(0,17.75**2-dy*dy-dz*dz));
      shoulder.x=Math.max(shoulder.x,Math.min(5.8,desired.x-reachX));
    }
    const reachable=desired.distanceTo(shoulder)<=19.92;
    // Evaluate the true handle target even during the wind-up: easing the
    // arm from the weapon must not hide an unreachable world interaction.
    const contactDistance=i===0&&fullDoorContact?
      fullDoorContact.distanceTo(shoulder):0;
    if(i===0&&reaching&&!physicalContact&&p.bashRole!=='glass'&&
       (!reachable||contactDistance>19.92))
      r.reachRequest={kind:'door',distance:Math.max(
        desired.distanceTo(shoulder),contactDistance)};
    // Impossible interactions must report the need for repositioning, not
    // stretch a joint or rotate an arm through the upper torso.
    const wrist=clampReach(shoulder,desired,19.92);
    if(p.deterministic)arm.bend.set(3,-9,sign*.5);
    // The IK 'pole' is a bend DIRECTION, not a position. Using absolute
    // z=9 as a direction was abducting both elbows into chicken wings.
    // Convert the desired elbow destination to a shoulder-relative vector.
    // The same pose parameters that drive weapon-ready silhouettes now
    // drive each arm independently, including during interrupted blends.
    const corridor=elbowCorridor(handling,sign as -1|1,profile);
    const curatedSupport=i===0&&!releaseLeft&&relaxedLowReady>.08&&familyLow;
    const familyPole=curatedSupport?
      lowReadyElbowPole(shoulder,familyLow,0):null;
    const wanted=neutralArms?neutralMannequinElbowPole(sign as -1|1):
      familyPole?P(familyPole.x,familyPole.y,familyPole.z):
      P(corridor.x,corridor.y,corridor.z).sub(shoulder);
    if(authoredOwner&&runtimePose){
      const key=i===0?'supportElbow':'firingElbow';
      const guide=referenceAim&&aimReference&&readyReference?
        P(...readyReference.targets[key]).lerp(P(...aimReference.targets[key]),
          p.handlingOverride==='ads'?1:p.handlingOverride==='point'?.5:aimLevel):
        P(...runtimePose.targets[key]);
      wanted.copy(guide.sub(shoulder));
      if(manualShort&&manualPhase<1){const from=authoredRuntimePose(manualSource,p.weapon,p.weaponConfiguration);const e=elbowCorridor(manualSource,sign as -1|1,handlingProfile(manualSource,p.weapon));const old=from?P(...from.targets[key]).sub(shoulder):P(e.x,e.y,e.z).sub(shoulder);wanted.copy(handlingBendGuide(shoulder,wrist,old,wanted,sign as -1|1,manualPhase));}
    }else if(authoredOwner&&steadyBends?.[i])wanted.copy(steadyBends[i]!);
    if(carryTransitionActive&&carryTransitionBends){
      const destination=coupled?coupled.arms[i].bendPlane:wanted;
      if(handlingContinuity)wanted.copy(handlingBendGuide(shoulder,wrist,
        carryTransitionBends[i],destination,sign as -1|1,carryTransitionAlpha));
      else wanted.copy(carryTransitionBends[i])
        .lerp(destination,carryTransitionAlpha).normalize();
    }else if(handlingContinuity&&activeTransition?.fromBends&&activeTransition.alpha<1){
      // Use the last displayed live elbow as a preference only. Authored
      // Lab snapshots and action-owned wrists still take their own path.
      wanted.copy(handlingBendGuide(shoulder,wrist,activeTransition.fromBends[i],
        wanted,sign as -1|1,lowReadyBlendPhase(activeTransition.alpha)));
    }
    if(sourceArm&&activeTransition){
      // One direct, contact-constrained arc from the displayed elbow
      // toward the actual destination solver's preferred bend. There
      // is no intermediate 'ready' elbow, nor a new elbow at completion.
      let targetJoint=destinationArms?.[i]?.joint;
      if(authoredBridge&&referenceAim&&authoredOwner){
        // The authored ready/aim family uses different shoulders and
        // fore-end contacts from the generic carry search below.
        const seat=shoulderFor(i,true);
        const palm=i===0?authoredDestinationFit.support:authoredDestinationFit.primary;
        if(i===0){
          const reach=Math.sqrt(Math.max(0,17.75**2-(palm.y-seat.y)**2-(palm.z-seat.z)**2));
          seat.x=Math.max(seat.x,Math.min(5.8,palm.x-reach));
        }
        const guide=wanted.clone().add(shoulder).sub(seat);
        const end=solveUnifiedFallbackArm({
          shoulder:seat,wrist:clampReach(seat,palm,19.92),desired:palm,preferredPole:guide,previousBend:P(3,-9,sign*.5),
          side:sign as -1|1,neutral:false,down:false,surrender:false,firing:false,
          sourceContinuity:false,steadyBend:guide,envelope:dynamicEnvelope,
          mode:p.aiming||handling==='ads'?'aim':'carry',
          allowVisualOverlap:!!p.poseV3Preview&&!p.poseV3StrictContact,
          curatedSupport:false,familyLow,legacyFront:legacyArmorFront,scratch,armIndex:i as 0|1
        });
        targetJoint=end.solution.joint.clone();
      }else if(authoredBridge&&!targetJoint){
        // The coordinated search can reject a heavy or close-quarters
        // kit (notably SHORT). Compute the *same* finite fallback arm
        // as the final settled frame and make that the transition's
        // elbow destination. Never retarget to a guessed generic pole,
        // then jump to the actual dynamic candidate at alpha=1.
        const base=i===0?ANATOMY.shoulderLeft:ANATOMY.shoulderRight;
        const endProfile=handlingProfile(handling,p.weapon);
        const shoulderWeight=handling==='low'&&
          !!p.weaponConfiguration?.build?0:poseWeight;
        const targetShoulder=P(
          base.x+shoulderWeight*(i===0?
            endProfile.supportShoulderForward:
            endProfile.firingShoulderForward),
          base.y+shoulderWeight*endProfile.shoulderLift,
          base.z-sign*shoulderWeight*endProfile.shoulderInward);
        const endWrist=i===0?authoredDestinationFit.support:
          authoredDestinationFit.primary;
        const endCorridor=elbowCorridor(handling,sign as -1|1,endProfile);
        const targetPole=P(endCorridor.x,endCorridor.y,endCorridor.z)
          .sub(targetShoulder);
        const settled=solveUnifiedFallbackArm({
          shoulder:targetShoulder,
          wrist:clampReach(targetShoulder,endWrist,19.92),
          desired:endWrist,preferredPole:targetPole,
          previousBend:P(3,-9,sign*.5),side:sign as -1|1,
          neutral:false,down:false,surrender:false,firing:false,
          sourceContinuity:false,envelope:dynamicEnvelope,
          outboardFiring:handling==='short'&&i===1,
          mode:handling==='ads'?'aim':'carry',
          allowVisualOverlap:!!p.poseV3Preview&&
            !p.poseV3StrictContact,
          curatedSupport:false,familyLow,
          legacyFront:p.equipment?.slots.armor==='armor-carrier'?9.8:
            p.equipment?.slots.armor==='armor-soft'?8.8:7.1,
          scratch,armIndex:i as 0|1
        });
        // Scratch results are reused by the current arm after this.
        // Copy only the pure target coordinate.
        targetJoint=settled.solution.joint.clone();
      }
      const toJoint=targetJoint??shoulder.clone().add(wanted);
      wanted.copy(continuousElbowPole(shoulder,wrist,
        sourceArm.elbow,toJoint,sign as -1|1,
        lowReadyBlendPhase(activeTransition.alpha)));
    }
    // Preserve the exact wrist and the existing collision-aware arm solve.
    if(i===0&&interactionCandidate&&reaching&&!sourceArm&&!neutralArms){
      wanted.y-=interactionCandidate.elbowDrop;
      wanted.z+=sign*interactionCandidate.elbowOutward;
    }
    const depth=i===1&&p.progressiveReady&&fit.handling==='low'&&primaryOwnsBothHands&&
      !p.firing&&!retention&&!secondaryTarget&&!reaching&&!releaseRight?
      steepCarryDepth(p.clearanceBlend??0):0;
    const steepArm=depth>0?solveSteepLowArm(shoulder,fit.primary,depth,arm.bend,
      jointContinuityDt,legacyArmorFront,dynamicEnvelope??
        poseClearanceEnvelope(clothing.armorStyle,clothing.rigStyle,clothing.top)):null;
    const armFit=steepArm?{solution:steepArm,dynamic:null}:freeContactArm?{solution:solveTwoBone(shoulder,wrist,10,10,P(3,-8,sign*3),ARM_LIMITS),dynamic:null}:authoredOwner&&!referenceAim&&!retention&&!secondaryTarget&&!reaching&&!p.poseSolids?{solution:solveTwoBone(shoulder,desired,10,10,wanted,ARM_LIMITS),dynamic:null}:solveUnifiedFallbackArm({
      shoulder,wrist,desired,preferredPole:wanted,
      previousBend:sourceArm?.bend??arm.bend,
      side:sign as -1|1,
      neutral:neutralArms,down:p.down,surrender:p.surrender,
      firing:p.firing,
      sourceContinuity:!!sourceArm&&!!activeTransition&&
        activeTransition.alpha<1,
      transitionPhase:activeTransition?.alpha,
      steadyBend:authoredOwner&&runtimePose?wanted:steadyBends?.[i],
      cohesiveCarry:cohesiveGrip||consolidated,
      carryContinuityDt:!p.poseSolids&&natural&&!p.deterministic&&!discontinuity&&r.lastPose&&r.lastHandling===handling&&!activeTransition&&!carryTransitionActive?dt:undefined,
      jointContinuityDt:reaching?0:jointContinuityDt,
      liveContinuity:!p.deterministic&&!discontinuity&&!!r.lastPose&&
        !reloadActive&&!reaching&&!p.firing,
      outboardFiring:handling==='short'&&i===1,
      envelope:dynamicEnvelope,
      mode:reloadActive?'reload':p.aiming||handling==='ads'?
        'aim':reaching||throwActive?'interaction':'carry',
      allowVisualOverlap:!!p.poseV3Preview&&!p.firing&&
        !p.poseV3StrictContact,
      curatedSupport:!!curatedSupport,familyLow,
      legacyFront:p.equipment?.slots.armor==='armor-carrier'?9.8:
        p.equipment?.slots.armor==='armor-soft'?8.8:7.1,
      scratch,armIndex:i as 0|1
    });
    const solved=armFit.solution;
    if(authoredOwner&&diagnosticsEnabled){const report=evaluateArmConstraint({shoulder,arm:solved,steepLow:!!steepArm,side:sign as -1|1,envelope:dynamicEnvelope??poseClearanceEnvelope(clothing.armorStyle,clothing.rigStyle,clothing.top),mode:p.aiming?'aim':'carry',allowVisualOverlap:true});for(const reason of report.reasons)authoredWarnings.push((i===0?'support':'firing')+': '+reason);}
    if(armFit.dynamic){
      const dynamic=armFit.dynamic;
      v3DynamicReports?.push({side:i===0?'support':'firing',
        status:dynamic.status,reason:dynamic.reason,
        candidates:dynamic.candidates,
        elbowDrop:dynamic.report.elbowDrop,
        outwardFlare:dynamic.report.outwardFlare,
        hardDepth:dynamic.report.hardDepth,
        quality:dynamic.report.quality,
        reachError:Math.max(0,desired.distanceTo(shoulder)-19.92),
        violations:[...dynamic.report.reasons],
        evaluations:dynamic.evaluations,softScale:dynamic.softScale});
    }
    r.elbowSpread[i]=Math.max(0,
      sign*(solved.joint.z-shoulder.z));
    arm.bend.copy(solved.bendPlane);
    arm.outOfReach=!reachable||!solved.reached||
      (i===0&&reaching&&contactDistance>19.92);
    if(!retention&&!releaseLeft&&i===0)r.gripError=Math.max(r.gripError,
      desired.distanceTo(solved.effector));
    if(!retention&&i===1&&!p.surrender)r.gripError=Math.max(r.gripError,
      desired.distanceTo(solved.effector));
    setOperatorArmSegments(scratch,i as 0|1,
      shoulder,solved.joint,solved.effector,scratch.sides[i]);
    setOperatorHandPose(scratch,i as 0|1,solved.effector,
      p.unarmedPreview||p.surrender||freeContactArm?0:clamp(fit.rotation.y,-1,1));
    if(runtimeContacts&&authoredOwner&&!retention&&!secondaryTarget&&!reaching){const idx=i as 0|1,angles=i===0?runtimeContacts.supportRotation:runtimeContacts.firingRotation;const q=new THREE.Quaternion().setFromEuler(fit.rotation).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...angles.map(THREE.MathUtils.degToRad) as [number,number,number],'XYZ')));operatorHandTransform(scratch,idx).quaternion.copy(q);operatorHandEuler(scratch,idx).setFromQuaternion(q);}
    // The top shoulder surface is upward-facing, unlike a door handle:
    // settle the palm over it after the one authoritative wrist solve.
    if(i===0&&physicalContact?.contact.intent==='teammate')
      orientOperatorSupportPalmOnShoulder(scratch,physicalContact.weight);
  }
  r.root.userData.runtimePoseWarnings=diagnosticsEnabled?authoredWarnings:null;
  r.root.userData.poseV3DynamicReport=p.poseV3Preview&&diagnosticsEnabled?
    v3DynamicReports:null;
  // AK rock-in is local to the detached magazine and the gripping palm.
  // No mounted mesh, ballistic transform or gameplay magazine state changes.
  const v3MagazineRock=p.poseV3Preview&&reloadActive?
    v3MagazineRockAngle(reloadProgress,reloadMode,
      coupledConfig?.build?.family):0;
  if(v3MagazineRock&&attachments[EAI.detached].visible)
    rotateOperatorSupportHand(scratch,v3MagazineRock);
  if(attachments[EAI.hand].visible){
    // Magazine visual follows the *solved* support wrist. The original
    // magazine is hidden from the gun while it is in hand.
    const handMagazine=attachments[EAI.hand];
    handMagazine.position.copy(operatorHandTransform(scratch,0).position);
    equipment.magHandEuler.copy(operatorHandEuler(scratch,0));
    handMagazine.quaternion.setFromEuler(equipment.magHandEuler);
  }
  if(attachments[EAI.detached].visible){
    // Meshes are magazine-feed-socket relative; the lips follow the
    // solved support wrist and return to their gun mount at insertion.
    const magazine=attachments[EAI.detached];
    magazine.position.copy(operatorHandTransform(scratch,0).position);
    equipment.detachedEuler.copy(fit.rotation);
    magazine.quaternion.setFromEuler(equipment.detachedEuler);
    if(v3MagazineRock){
      equipment.rotationZ.setFromAxisAngle(EQUIPMENT_LOCAL_Z,v3MagazineRock);
      magazine.quaternion.multiply(equipment.rotationZ);
    }
    magazine.scale.set(data.lengthScale,1,1);
    // Detached magazine meshes are authored relative to FEED LIPS.
    // The palm may now wrap the magazine BODY, several units below the
    // lips. Keep the feed-lip origin rigidly offset from that real palm.
    if(p.poseV3Preview&&reloadActive&&coupledConfig?.build){
      const palm=v3MagazineBodyGrip(coupledConfig.build.family,
        v3MagazinePalm);
      if(palm){
        palm.x*=data.lengthScale;
        palm.applyQuaternion(magazine.quaternion);
        magazine.position.sub(palm);
      }
    }
  }
  // B4: six arm/hand local transforms are staged directly after every
  // authored, coupled, coordinated, interaction and reload adjustment.
  // No arm mesh is mutated before the single B2 frame commit.
  stageDirectOperatorPoseOutput(r,p,'upper-body',
    finishOperatorArmPose(scratch));
  applyOperatorTraumaPose(r,p,downProgress,frame,preIkFlash,trauma);
  // Same-frame held/drop world placement without temporary weapon node writes.
  solveOperatorDroppedWeapon(workingRig,p,scratch,downProgress,smooth);
  solveOperatorDirectSlingPose(workingRig,p,scratch,physicalSpeed,retention?.mode,
    slingKind==='none'?undefined:equipmentExterior(clothing.armorStyle,clothing.rigStyle,clothing.top),retentionPack,retentionWeight);
  finishOperatorPoseFrame(r,p,
    scratch.armOutput.transforms[0].quaternion,
    scratch.armOutput.transforms[3].quaternion,equipment);
  // B6: every registered owner now submits direct typed output.
  // The working frame remains invisible until the single B2 commit.
  const finalFrame=finishOperatorFramePose(frame);
  stageDirectOperatorPoseOutput(r,p,'frame',finalFrame.frameOutputs);
  stageDirectOperatorPoseOutput(r,p,'body',finalFrame.bodyOutputs);
  const finalEquipment=finishOperatorEquipmentPose(scratch);
  stageDirectOperatorPoseOutput(r,p,'weapon',finalEquipment.weaponOutputs);
  stageDirectOperatorPoseOutput(r,p,'attachments',
    finalEquipment.attachmentOutputs);
  // Exactly one commit of the six validated, rig-local output stages.
  commitOperatorPoseOutput(r,p);
  p.observePelvisRequest?.({stage:'published',time:p.seconds,hip:r.hip.position.toArray(),
    chest:r.chest.position.toArray(),root:r.root.position.toArray()});

  presentHandheldFlashlight(r,flashlightPhase>=.45&&(handOwners.left==='flashlight'||(!p.handheldLightHeld&&!physicalContact&&!doorActive&&!reloadActive&&!equipmentActive&&!treatmentActive&&!throwActive&&!shieldHeld))&&!transportStow&&!loaded&&!groundGrips&&!p.down&&!p.surrender&&!p.secondaryReload);
  // The historical gripError also includes authored-fit residuals. An
  // opt-in QA witness records the visible wrist relative to the resolved
  // contact only when that hand truly owns the primary weapon. Exclude
  // released, slung, shield, sidearm, trauma and unarmed action frames.
  if(p.poseContactAudit){
    const valid=r.weapon.visible&&!retention&&!secondaryTarget&&!shieldHeld&&
      !p.down&&!p.surrender&&!p.unarmedPreview&&!p.primaryGrounded&&
      !transportContact&&!loaded&&!reaching&&!traumaExclusive&&!p.studioGesture&&!p.civilianGesture;
    r.root.userData.fieldworkGripWitness={
      fitResidual:fit.contactError,
      supportGap:valid&&!releaseLeft?r.arms[0].hand.position.distanceTo(fit.support):null,
      firingGap:valid&&!releaseRight?r.arms[1].hand.position.distanceTo(fit.primary):null
    };
  }else if(r.root.userData.fieldworkGripWitness!==undefined)delete r.root.userData.fieldworkGripWitness;
  presentOperatorShield(r,shield,shieldHeld,p.seconds);
  commitOperatorSlingRibbon(r,p);
  // S6.1: one 3D Glock follows the finished firing wrist, not uncommitted IK.
  // The fixed-step fraction also gives deterministic replay and reversal.
  presentSecondaryDraw(r.hip,r.arms[1].hand,p.equipment?.secondary,
    restraintActive?0:switchPose.pistol,!p.down&&!p.surrender,
    alignedCarryHeading,p.labPistolPitch??pistolPitch,p.labPistolScale,
    p.labPistolContacts?.primaryFromPivot,sidearmPresentation);
  presentSecondaryReload(r.hip,r.arms[0].hand,p.equipment?.secondary,
    !p.down&&!p.surrender?p.secondaryReload:null,
    !!p.labPistolContacts);
  // F6.2: one already issued pouch mesh is attached to the *finished*
  // support hand; cancellation and replay rewinds restore it to the pouch.
  if(p.unifiedCarry)presentLiveUnifiedHandoff(r,p,equipmentActive);
  else{
   presentFlashHandoff(r,p,equipmentActive);
   presentWedgeHandoff(r,p,equipmentActive);
   presentFlexCuffHandoff(r,p,equipmentActive);
   presentChargeUtilityHandoff(r,p,equipmentActive);
  }
  if(profilePose){
   const total=performance.now()-poseStart;
   // 'other' includes gait, arm constraints, IK and transform publication;
   // this breakdown is CPU wall time, not GPU time or simulation physics.
   const kitBreakdown=r.root.userData.fieldworkAppearanceCpu as
    {visualKitMs:number;receiverAtlasMs:number;
     fingerprintMs?:number;appearanceChanged?:number}|undefined;
   r.root.userData.fieldworkPoseCpu={
    appearanceMs,weaponBuildMs,
    otherMs:Math.max(0,total-appearanceMs-weaponBuildMs),
    visualKitMs:kitBreakdown?.visualKitMs??0,
    receiverAtlasMs:kitBreakdown?.receiverAtlasMs??0,
    appearanceFingerprintMs:kitBreakdown?.fingerprintMs??0,
    appearanceInvalidations:kitBreakdown?.appearanceChanged??0
   };
  }
}
