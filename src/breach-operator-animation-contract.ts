import type {FriendlySafetyBody} from './breach-fire-safety.ts';
import type {HandlingDecision} from './breach-handling-decision.ts';
/** Stage 11 — common presentation animation frame contract.
 * Live tactical actors, replay tracks and all operator/weapon Labs supply
 * this same immutable-by-convention snapshot. Presentation may read it but
 * cannot author authoritative motor, projectile, injury or inventory state.
 *
 * Existing optional Lab-only fields remain opt-in; future unified pose solver
 * can consume this contract without importing visual rig construction.
 */
import type {PrecontactStyle} from './breach-idle-life.ts';
import type {DoorGripPose} from './breach-pose-door-hand.ts';
import type {PhysicalContact} from './breach-physical-contact-anchor.ts';
import type {V3ReloadCorridorProfile,V3MagazinePalm} from './breach-pose-v3-reload-choreography.ts';
import type {V3ReloadHold} from './breach-pose-v3-reload-weapon.ts';
import type {WeaponId} from './breach-combat.ts';
import type {SecondarySwitchState} from './secondary-switching.ts';
import type {SecondaryTimedReload} from './secondary-timed-reload.ts';
import type {LabPistolContacts} from './secondary-upper-body-pose.ts';
import type {ReplayFeet} from './breach-replay-motion.ts';
import type {MomentumEnvelope,MomentumChoreography} from './breach-motion-transitions.ts';
import type {ReloadMode} from './breach-magazines.ts';
import type {BashRole,GlassBashContact} from './breach-contact-reactions.ts';
import type {Handling,HandlingIntent,ShortRoute} from './breach-weapon-pose.ts';
import type {HandlingTransition} from './breach-handling-transition.ts';
import type {WoundRegion,FallPose} from './breach-wounds.ts';
import type {EquipmentLoadout} from './equipment-loadouts.ts';
import type {EquipmentInteractionPose} from './breach-equipment-interaction-pose.ts';
import type {CarryLocation,CarryPlacement} from './equipment-carry-placement.ts';
import type {WeaponConfiguration} from './equipment-weapon-assemblies.ts';
import type {WardrobeOptions} from './operator-wardrobe-data.ts';

import type {RetentionTransitionState} from './breach-weapon-retention-transition.ts';
import type {RetentionPoseMode} from './breach-weapon-retention-pose.ts';

export type OperatorPose={
  poseSolids?:import('./breach-held-item-fit.ts').PoseSolids;
  /** Explicit retention audition; live action migration is WR7–WR10. */
  retentionPreview?:RetentionPoseMode;
  /** Studio-only cosmetic gesture; absent from game and replay samples. */
  studioGesture?:import('./studio/gear-gesture.ts').StudioGesture;
  /** Lab-only multiplier, never serialized to live gameplay. */
  labRetentionMotionScale?:number;
  /** Visual-only reciprocal transport, sampled from live/replay roster. */
  transportCarrier?:{mode:'carry'|'drag';target:{x:number;y:number}};
  transportedMode?:'carry'|'drag';
  /** Explicit fixed-step/replay sample; no renderer-owned timer. */
  retentionTransition?:RetentionTransitionState;
  /** Session owns the actual world primary, even while this actor uses a sidearm. */
  primaryGrounded?:boolean;
  primaryPlacement?:import('./breach-ground-action-pose.ts').GroundPrimaryAction;
  transportContact?:import('./breach-transport-contact.ts').TransportContact;
  transportPatient?:import('./breach-transport-patient-pose.ts').TransportPatientPose;
  loadedTransport?:import('./breach-loaded-carrier-pose.ts').LoadedTransportPose;
  /** V3 whole-arm fitting; enabled by the live tactical renderer. */
  poseV3Preview?:boolean;
  /** HA18 diagnostic A/B only; steady two-handed carry is on by default. */
  steadyUpperBody?:boolean;
  /** HA19 diagnostic A/B only; cohesive passive carry defaults on. */
  cohesiveUpperBody?:boolean;
  /** HA20 diagnostic A/B; natural contact-phase carry defaults on. */
  naturalCarryMotion?:boolean;
  /** HA21 diagnostic A/B; bounded locomotion pelvis defaults on independently of weapon carry. */
  naturalPelvisMotion?:boolean;
  /** HA22 diagnostic A/B only: one passive carry authority, default on. */
  consolidatedCarry?:boolean;
  /** HA23 diagnostic A/B; waist-anchored reload and door reach defaults on. */
  anchoredActionTorso?:boolean;
  /** Diagnostic-only: compare against the original strict contact budget. */
  poseV3StrictContact?:boolean;
  /** V4 rifle, hand, magazine and controls; enabled for live reloads. */
  poseV4ReloadPreview?:boolean;
  /** False in live gameplay: skip Lab-only debug arrays and snapshots. */
  poseDiagnostics?:boolean;
  /** Opt-in Lab reload corridor comparison; never read by game simulation. */
  poseV3ReloadCorridor?:V3ReloadCorridorProfile;
  /** B19 fixed-profile offline handling audition; only read in V3 Lab. */
  poseV3ReloadHold?:V3ReloadHold;
  /** B22 magazine-body grip, explicitly Lab-only and replay-time pure. */
  poseV3MagazinePalm?:V3MagazinePalm;
  /** A disclosed, freshly committed held-weapon shot, only for the rendered rig. */
  heldShotPose?:import('./breach-shot-pose.ts').HeldShotPose;
  heldRecoveryPitch?:number;
  x:number;z:number;heading:number;velocity:number;seconds:number;
  stride:number;posture:'stand'|'crouch';injury:number;weapon:WeaponId;
  /** Fixed-step cover-fitted drop; negative means a higher crouch. */
  coverStanceDrop?:number;
  /** Authoritative travel direction; optional until motion sampling is wired. */
  travelYaw?:number;
  /** Presentation-only clock advances during tactical pause, never the motor. */
  idleLifeSeconds?:number;
  /** Recorded order bearing moves the gaze independently of the fitted gun. */
  attentionHeading?:number;
  /** Render-only, static armed pre-contact nuance. Never changes handling. */
  precontact?:PrecontactStyle;
  /** Lab only: measured physical seat, with a continuous pre-IK stand-up. */
  labSeat?:{height:number;backward:number;weight:number};
  /** QA only: sample actual committed wrist-to-resolved socket gaps. */
  poseContactAudit?:boolean;
  /** Render-only reconstructed feet and pose: no accumulated render state. */
  replayFeet?:ReplayFeet;deterministic?:boolean;pelvisYaw?:number;
  /** Integrated live and historical contact consumers have distinct fallback
   * policies. Undefined is the explicit standalone/Lab compatibility path. */
  contactTimeline?:'live'|'historical';
  /** QA only: report contact ownership selection; no render decision changes. */
  observeContactSource?:(source:'timeline'|'missing-timeline'|'standalone')=>void;
  /** QA only: expose temporary display substitution, not a recorded contact. */
  observeContactRecovery?:(w:import('./breach-footsteps.ts').ContactRecoveryWitness)=>void;
  /** Opt-in C4 witness from the actual final leg solver, not an estimated pose. */
  observeLegFrame?:(w:import('./breach-leg-frame.ts').LegFrameWitness)=>void;
  observePelvisRequest?:(w:import('./breach-leg-frame.ts').PelvisRequestWitness)=>void;
  observePelvisConstraint?:(w:import('./breach-leg-frame.ts').PelvisConstraintWitness)=>void;
  /** NPC-only visual state key. On an ordinary advancing render clock the
   * atomic pose publisher blends the last fully DISPLAYED anatomy into the
   * new state, including during interruptions. Explicit seeking remains
   * immediate/replay-safe; no simulation state or foot target is changed. */
  npcTransitionKey?:string;
  /** Duration of an NPC pose handoff, seconds (default .24). */
  npcTransitionDuration?:number;
  reload:number;reloadDuration:number;reloadMode?:ReloadMode|null;
  reloadRemoved?:boolean;reloadInserted?:boolean;lastThrowAt:number;
  lastDoorAt:number;doorPoint?:{x:number;y:number};
  /** Reachable real frame/corner where a hook throw's palm rests. */
  flashHookPoint?:{x:number;y:number};
  /** F6: real deployed pouch retrieval; presentation only. */
  equipmentInteraction?:EquipmentInteractionPose|null;
  /** Disclosed live/replay contact position for the abstract restraint gesture. */
  restraintPoint?:{x:number;y:number;height:number};
  /** Render-only, fixed-step progress for a disclosed paired suspect gesture. */
  suspectRestraintProgress?:number;
  suspectRestraintActor?:boolean;
  /** D4 motor-owned active/releasing support hand attachment. */
  doorGrip?:DoorGripPose|null;
  /** A3.5: typed anchor from an existing simulation-owned contact. */
  physicalContact?:PhysicalContact|null;
  kickFoot?:0|1|null;
  /** Fixed at kick windup, never recomputed from a rotating door leaf. */
  kickImpactPoint?:{x:number;y:number}|null;
  doorMethod?:'open'|'close'|'kick'|'hold';down:boolean;
  lastBashAt?:number;bashRole?:BashRole;glassBashContact?:GlassBashContact|null;
  surrender:boolean;aiming:boolean;firing:boolean;turning:number;
  /** A separate Session-owned visual now represents this released firearm. */
  worldWeaponReleased?:boolean;
  restrained?:boolean;
  /** D15.5 conscious custodial gait; hand restraint stays, knees stand. */
  custodyWalking?:boolean;
  /** 0-1 visual weight transfer from kneeling to escorted standing. */
  custodyWalkBlend?:number;
  /** Lab preview only: choose an exact stock/weapon readiness posture. */
  handlingOverride?:Handling;
  /** Live/replay sampled handling. Unset for explicit Lab and legacy fixture inputs. */
  handlingDecision?:HandlingDecision;
  /** Disclosed person volumes for the render-only carry path. */
  posePeople?:readonly FriendlySafetyBody[];
  handlingIntent?:HandlingIntent;threatRange?:number|null;
  /** Presentation-only shoulder turn while passing disclosed passive people. */
  personnelPassTurn?:number;
  /** A3.2 fixed-step physical stock/grip/muzzle lateral accommodation. */
  shoulderOffset?:number;
  /** Result of true weapon-clearance pullback, not cosmetic interpolation. */
  shoulderPullback?:number;
  handlingTransition?:HandlingTransition;
  obstruction?:boolean;friendlyNear?:boolean;friendlyAhead?:boolean;
  clearanceRetraction?:number;clearanceBlocked?:boolean;
  shortCompression?:number;shortRoute?:ShortRoute;
  /** Same physical clearance stage/source as the shot-time muzzle. */
  clearanceCarry?:Handling;clearanceShortFrom?:Handling;
  clearanceBlend?:number;clearanceFrom?:Handling;progressiveReady?:boolean;
  blocked?:boolean;footAllowed?:(point:{x:number;y:number})=>boolean;
  gait?:'walk'|'run'|'pie'|'squeeze';
  /** 0-1 motor-owned vault phase, also restored during replay. */
  traversalProgress?:number;
  /** Recorded fixed-step draw fraction, never advanced by this renderer. */
  secondarySwitch?:SecondarySwitchState;
  /** Already authored fixed-step magazine retrieval, presentation only. */
  secondaryReload?:SecondaryTimedReload|null;
  /** Operator Lab-only high/low/retention hand posture; NEVER gameplay IK. */
  labPistolStance?:'high'|'low'|'ready'|'retention';
  /** Operator Lab-only visible barrel pitch; does not alter shot geometry. */
  labPistolPitch?:number;
  /** Lab-only physical art size. Live Glock holsters retain original scale. */
  labPistolScale?:number;
  /** Lab-only continuous transition into the selected readiness posture. */
  labPistolStanceBlend?:number;
  /** Lab-only authored model grip/slide contacts, never live ballistics. */
  labPistolContacts?:LabPistolContacts;
  /** Lab-only slide-rack hand choreography; gun mesh stays static. */
  labPistolSlideRack?:Readonly<{weight:number;pull:number}>|null;
  unifiedCarry?:import('./equipment-unified-deployed.ts').UnifiedDeployedCarry;
  equipment?:EquipmentLoadout;flashCharges?:number;wedgeRemaining?:number;
  /** Null means live/replay explicitly has no shield; undefined permits equipment preview. */
  shieldState?:import('./breach-shield-state.ts').ShieldState|null;
  restraintRemaining?:number;
  medicalCarryLocation?:CarryLocation;utilityCarryLocation?:CarryLocation;
  magazineCarryLocations?:readonly CarryLocation[];
  /** Read-only deployed magazine mass proxy for pack suspension, not static art. */
  packPrimaryMagazineMass?:number;
  /** Simulation-owned IDs and actual stowage, used for V4 handoff ONLY. */
  magazineCarryItems?:readonly Pick<CarryPlacement,'id'|'kind'|'location'>[];
  reloadSelectedMagazineId?:string|null;
  weaponConfiguration?:WeaponConfiguration;
  weaponLightOn?:boolean;
  npcHeadlamp?:boolean;
  /** Recorded source eligibility; only the simulation can assign this hand. */
  handheldLightTransition?:import('./breach-handheld-light-gesture.ts').HandheldLightTransition;
  handheldLightHeld?:boolean;flashlightDropped?:boolean;mountedLightEmitting?:boolean;
  nvgDeployed?:boolean;
  /** Presentation-only hand reach after real SECURE/FOLLOW GO contact. */
  civilianContactAge?:number;
  /** Unarmed neutral upper-body gesture: simulation state never changes. */
  civilianGesture?:'hands-up'|'head-cover'|'hands-behind';
  treatmentActive?:boolean;treatmentProgress?:number;
  lockpickActive?:boolean;lockpickProgress?:number;
  interactionCrouch?:number;
  treatmentPoint?:{x:number;y:number;height?:number};
  /** HA2 contact-driven authored locomotion; production adapters default on. */
  authoredLocomotionPreview?:boolean;
  /** Explicit isolated Workbench audition. Never supplied by tactical or replay adapters. */
  workbenchBodyPreview?:import('./breach-body-choreography.ts').BodySample;
  /** HA3 contact-constrained lower-body expression; production adapters default on. */
  authoredLowerBodyPreview?:boolean;
  /** HA4 transition expression, driven by recorded acceleration and foot cues. */
  authoredTransitionPreview?:boolean;
  /** HA5 visual stance expression; movement and action state remain authoritative. */
  authoredPosturePreview?:boolean;
  /** HA6 optional handling continuity audition, never weapon action authority. */
  authoredHandlingPreview?:boolean;
  /** HA7 optional manipulation accents; action owner and prop identity are unchanged. */
  authoredManipulationPreview?:boolean;
  /** HA8 deterministic idle personality candidate. */
  authoredIdlePreview?:boolean;
  /** HA9 optional environmental contact expression. */
  authoredInteractionPreview?:boolean;
  /** HA10 contact-safe trauma presentation candidate. */
  authoredTraumaPreview?:boolean;
  /** HA11 optional evidence-scoped NPC expression. */
  /** Explicitly allow the live NPC display handoff, never a historical seek. */
  npcHistory?:boolean;
  /** HA12 paired casualty expression, no ownership change. */
  authoredTransportPreview?:boolean;
  /** HA13 visual equipment-weight expression, independent of motor penalty. */
  authoredEquipmentWeightPreview?:boolean;
  npcExpressionEvidence?:import('./breach-authored-npc.ts').NpcExpressionEvidence;
  authoredPostureWeight?:number;
  momentumChoreography?:MomentumChoreography;
  /** HA2 diagnostic visual load fraction, not gameplay encumbrance. */
  authoredLocomotionLoad?:number;
  /** Opt-in to contact-position weight transfer for lab candidate only. */
  hybridSupport?:boolean;
  acceleration?:number;
  /** Simulation-recorded time-decaying start/brake envelopes, presentation-only. */
  motionImpulse?:MomentumEnvelope;
  aimBlend?:number;recoil?:number;shotHeading?:number;
  hitFade?:number;hitAge?:number;downProgress?:number;flashActive?:boolean;
  hitRegion?:WoundRegion;hitYaw?:number;hitSeverity?:number;
  downPose?:FallPose;downClearance?:number;
  appearanceSeed?:number;
  faceStyle?:'blank'|'quiet'|'graphic';
  /** Only used in the Wardrobe Lab; never propagated to battle actors. */
  unarmedPreview?:boolean;
  wardrobe?:WardrobeOptions;
};

