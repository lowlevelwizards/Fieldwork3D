import {criticalBattleAudioAction,criticalAudioNeedsDisclosure} from './breach-audio-event-cues.ts';
import {armLatePhase,advanceLatePhase,type LatePhaseBeat} from './breach-late-phase.ts';
import {pointInExtraction} from './breach-extraction-zone.ts';
import {canEquipDroppedPrimary} from './breach-firearm-transfer.ts';
import {hasIssuedPrimary} from './equipment-loadouts.ts';
import {applyCloseContact,closeContactAvailable,SUSPECT_PUSH_RANGE} from './breach-close-contact.ts';
import {DEPLOYMENT_SLOTS,MAX_DEPLOYMENT_SIZE} from './breach-deployment-slots.ts';
import {withActions} from './breach-actor-initial-state.ts';
import {refreshCarriedBurden} from './equipment-carried-burden.ts';
import {projectedShieldState,requestShieldState,readShieldCommand} from './breach-shield-state.ts';
import {throwableItem,throwableLabel,type ThrowableItem} from './breach-utility-kind.ts';
import {flashGameEffect,fragGameInjury} from './breach-utility-game-effects.ts';
import {availableFlashOrders,availableThrowableOrders,availableWedgeOrders,availableChargeOrders,availableMarkerOrders} from './breach-utility-budget.ts';
import {advanceSmokeRegions,smokeObscures,type SmokeRegion} from './breach-utility-smoke.ts';
import {deployedCarryLocation,unifiedPrimaryReloadIndex,exchangeUnifiedPrimaryMagazine,consumeUnifiedShells,unifiedShellAccess,unifiedSecondaryAccess} from './equipment-unified-deployed.ts';
import {operatingLeaves} from './breach-door-operating-modes.ts';
import {hardCoveringBlocksPaneContact} from './breach-window-covering-physical.ts';
import {PEEK_FRACTION} from './breach-door-actions.ts';
import {coveringVisible,coveringActionSeconds} from './breach-window-covering-interaction.ts';
import {plannedControl} from './breach-tactical-control-commands.ts';
import {coveringActorAvailable,coveringContactStandpoint,desiredCovering,sameCovering,type CoveringAction} from './breach-window-covering-interaction.ts';
import {normalizeWindowCovering} from './breach-window-coverings.ts';
import {projectedTransportPatient} from './breach-transport-controls.ts';
import {planAim} from './breach-plan-aim-commands.ts';
import {planWait,planSync} from './breach-plan-utility-commands.ts';
import {assembleSession} from './breach-session-factory.ts';
import {suspectHandoverCare,civilianHandoverCare} from './dispatch-handover-care.ts';
import {releaseTransport} from './breach-transport-custody.ts';
import {canConcludeWithdrawal,operationExitAuthorized,canHandOverScene,commitIndividualExtractions,commitTransportExtractions,commitEscortedSuspectExtractions,commitCivilianExtractions,sceneHandoverBlocker,deployedTeam,operationsDepartureReady,deriveOperationOutcome} from './breach-operation-outcomes.ts';
import {safeCivilianRoutePrefix} from './breach-civilian-directed-route.ts';
import {observeOptionalIntel,beginOptionalIntelGather,advanceOptionalIntel,updateEvidenceSupport,
 type OptionalIntelItem,type OptionalIntelGather,eligibleOptionalIntel}
 from './breach-optional-intel.ts';
import {evidenceReach,evidencePickupContact,evidenceHandAvailable,powerContactStandpoint} from './breach-environment-contact.ts';
import {coverTargetToken} from './worldgen/site-object-identity.ts';
export {setStrafe,planPieAt,planPie,editPie,insertPlanNode,planWaitAt,planWait,planSync,planHoldClear,planReload,planReloadAt,planSwitchWeaponAt,planPlacePrimaryAt} from './breach-plan-utility-commands.ts';
import {legalMoveRoute,knownTraversal,knownShoveCrossing} from './breach-known-route-authoring.ts';
export {plannedWindowRoute} from './breach-known-route-authoring.ts';
import {addNode,finalPoint} from './breach-plan-node-commands.ts';
export {addNode,finalPoint} from './breach-plan-node-commands.ts';
export {resumeInterruptedDoorPlan,canResumeInterruptedDoorPlan,
 resumeInterruptedSquadEntry,hasInterruptedSquadEntry}
 from './breach-interruption-recovery.ts';
export {planAim,updatePlanFacing,planLook,planWatch,retargetActiveWatch,removeActiveWatch,releaseWatch} from './breach-plan-aim-commands.ts';
export {operationBriefing,missionText,debrief} from './breach-mission-reporting.ts';
import {team,enemies,actor,party,canEdit} from './breach-session-selectors.ts';
export {team,enemies,actor,canEdit};
export {setWaitDuration,setNodeControl,setStartPace,plannedControl,setMoveSprint,toggleWeaponLight,toggleLaser,toggleNvg,toggleContactRule,posture} from './breach-tactical-control-commands.ts';
import {OBJECTIVE,EXTRACTION,SCENARIOS} from './breach-scenario-defaults.ts';
export {OBJECTIVE,EXTRACTION,SCENARIOS};
import {createCombatFiringPipeline} from './breach-firing-pipeline.ts';
import {advanceActorSightProgress,observeActorContactEvidence,unobstructed,
 geometricallyVisible,inSight,personDetected,isDetected,isSeen,
 observerPointVisible,liveVisibility} from './breach-visual-acquisition.ts';
export {geometricallyVisible,inSight,personDetected,isDetected,isSeen,
 observerPointVisible,observerBodyVisible,liveBodyVisible,liveVisibility,
 CASUALTY_CLOSE_AWARENESS_RADIUS} from './breach-visual-acquisition.ts';
import {createEnemyDecisionController} from './breach-enemy-decision-controller.ts';
import {edit,validEditedPlan,knownDoorApproach,atomicTeamEdit,sealPlanHistoryForExecution,undoAuthoredPlan,redoAuthoredPlan} from './breach-plan-authoring.ts';
import {advanceSimulationTick,type SimulationPhasePort} from './breach-simulation-phases.ts';
import {advanceMedicalDoorPhase} from './breach-simulation-medical-door-phase.ts';
import {advanceBeliefAgingPhase} from './breach-simulation-belief-phase.ts';
import {advanceSimulationActors,type ActorSimulationPhasePort} from './breach-simulation-actor-phase.ts';
import {advanceSimulationMotion,type MotionSimulationPhasePort} from './breach-simulation-motion-phase.ts';

import {advanceActorMotor} from './breach-actor-motor.ts';
import {createOrderExecutor} from './breach-order-executor.ts';
import {advanceMotorTraversal} from './breach-motor-traversal.ts';
import type {ActorMotorHooks} from './breach-motor-contract.ts';


/**
 * Fieldwork Breach 053–062: authoritative, fixed-step tactical session.
 * Author intent is editable PlanNode[]; motor navigation is transient.
 * The core retains the 052 static geometry and starter actors, not its old simulation.
 */
import {type Pt,type Operator,type TacticalState,type Door,type Side,W,H,COVER,OPERATOR_RADIUS,segmentsCross,doorCenter,doorLeafSegment,doorBlocksRay,pointToSegment} from './breach-core.ts';
import {type PlanNode,type PlanKind,type PlanHistory,type DoorMethod,type AimInstruction,makeHistory,copyNodes,modifyNode,type FirePolicy,type PlanControlSnapshot,length,targetAngle,angleDifference} from './breach-plan.ts';
import {entryLanes,sharedEntryRouteOrigin} from './breach-entry-lanes.ts';
import {settleKnownEntryLandings} from './breach-entry-landing.ts';
import {stackApproachPositions,type StackFormation,doorOpensTowardApproach} from './breach-entry-coordination.ts';
import type {Site,SiteScale} from './breach-site.ts';
import type {OperationDossierV1} from './briefing/briefing-types.ts';
import type {EncounterContext,EncounterActivity,EncounterReadiness,EncounterRole} from './worldgen/encounter-types.ts';

import {WEAPONS,injuryReload,type WeaponId,type BattleEvent} from './breach-combat.ts';
import {validateThrow,sampleThrow,type ThrowPath} from './breach-flash.ts';

import {microKeyAt} from './breach-fog-memory.ts';
import {forEachGroundSightCandidate} from './breach-ground-discovery.ts';
import {coarseGroundEvidenceAt} from './breach-ground-knowledge.ts';
import {groundView} from './breach-ground-view.ts';
import {sightRangeForSite,NEAR_FINE_SIGHT_RANGE} from './breach-visibility-range-policy.ts';
import {notePersonalGround} from './breach-replay-personal-ground.ts';
import {type FireBlock} from './breach-fire-safety.ts';
import {advanceTrainingTrial} from './training/training-trial-controller.ts';


import {doorReachable,doorWouldStrikeActors,PUSHED_OPEN_LIMIT}
 from './breach-door.ts';

import {entryToolVerdict,type EntryTool} from './breach-entry-tools.ts';
import {canUseEntryTool} from './equipment-entry-tools.ts';

import {type AutoSidestep} from './breach-auto-sidestep.ts';


import {type MotorPause,type ExecutionIssue,type ExecutionStatus} from './breach-execution-state.ts';
import {type ExecutionEvent} from './breach-execution-events.ts';
import {relocateCover,canRelocateCover} from './breach-movable-cover.ts';




import type {WindowState} from './breach-windows.ts';
import {nearestBashableWindow} from './breach-window-bash.ts';
import {type AIIntent} from './breach-ai-policy.ts';

import {sessionWorldGeometry,publishSessionCoverToActiveSite} from './breach-world-context.ts';


import type {SuspicionMemory} from './breach-ai-suspicion.ts';

import {TacticalRouteCache} from './breach-tactical-route-cache.ts';





import {setCivilianState,type CivilianActor} from './breach-civilian-types.ts';
import {rescueEscortSeparated,rescueFollowGoal,civilianDirectedWaitReason} from './breach-civilian-mission.ts';
import {assessTacticalAction} from './breach-action-assessment.ts';
import {CIVILIAN_VOICE_RANGE,civilianCommandEligible,civilianCommandRange,civilianVoiceCommand,civilianInteraction,type CivilianCommand} from './breach-civilian-context-selection.ts';
import {PHYSICAL_CONTACT_PROFILES} from './breach-physical-contact-episode.ts';
import {SUSPECT_CHALLENGE_RANGE,SUSPECT_ESCORT_VOICE_RANGE,spokenChallengeClear}
 from './breach-suspect-compliance.ts';
import {activeCombatant,captureTargetResolved} from './breach-suspect-operational-state.ts';
import {captureVitalStatus,livingCaptureStatus,CAPTURE_VITAL_CHECK_SECONDS,
 recordActualDown} from './breach-capture-vitals.ts';


import {recordCivilianHarm,type CivilianHarmEvent} from './breach-civilian-harm.ts';
import {applyCivilianGameInjury} from './breach-civilian-ballistics.ts';
import {registerWound} from './breach-medical-wounds.ts';

import {type CombatAction} from './breach-ai-combat.ts';

import {type TacticalReport} from './breach-communication.ts';
import {type GroupRole} from './breach-ai-coordination.ts';


import type {ActorAwareness} from './breach-awareness.ts';

import type {LightingMode} from './equipment-site-lighting.ts';
import {powerControlAt,controlPosition,POWER_CONTROL_REACH,plannedPowerControlState}
 from './equipment-site-power-controls.ts';
import {type PassageLease} from './breach-passage.ts';
import type {DoorTraversalEpisode} from './breach-door-traversal-episode.ts';
import type {DoorHandContact} from './breach-door-hand-contact.ts';
import type {PhysicalContact} from './breach-physical-contact-anchor.ts';
import {advanceCoverStances} from './breach-cover-stance.ts';
import {effectiveEyeHeight} from './breach-cover-height.ts';
import {advanceContextualSupportContacts}
 from './breach-contextual-support-contact.ts';

import {planDoorSchedule,type PassageSchedule} from './breach-passage-plan.ts';
import {projectReachableGoal,projectPartialMoveGoal,type Blocker} from './breach-nav-diagnostics.ts';
import {sweptBodyClear,SQUEEZE_RADIUS} from './breach-navigation.ts';
import {routeWithSqueezeIntel,routeWithSqueezeWorld} from './breach-squeeze-route.ts';
import {knownPortalStrokeRoute} from './breach-known-portal-stroke.ts';
import {type TraverseOpportunity} from './breach-mantle.ts';
import type {EquipmentLoadout} from './equipment-loadouts.ts';
import type {WardrobeOptions} from './operator-wardrobe-data.ts';
import {kitMedicalSupplies,medicalSupplyCount,type FieldMedicalSupplies} from './equipment-medical-supplies.ts';
import {treatmentSupplyForWound} from './breach-medical-treatment.ts';

import {type TransportMode} from './breach-casualty-transport.ts';
import {civilianTransportEligible} from './breach-civilian-transport.ts';
import {changeWeaponPlatform,type WeaponConfiguration} from './equipment-weapon-assemblies.ts';

import {reloadSkillFactor,type ShootingSkills} from './breach-skills.ts';
import {type FiringMode} from './breach-ballistics.ts';


import {advanceRescueEscort,type RescueEscort} from './breach-rescue-escort.ts';
import {exteriorBriefedAt} from './breach-site-footprint.ts';
import {smartDeploymentEnabled,smartDeploymentPlan,smartSlotClear,SMART_NEAR_DIST} from './breach-smart-deployment.ts';
import {verifiedDeploymentChoices,type DeploymentChoice,type DeploymentPlacement} from './breach-deployment.ts';
import {HOLD_OBJECTIVE_SECONDS,type OperationKind} from './breach-operations.ts';

import {initialIntel,bindIntelWorld,observeIntel,routeWithIntel,intelPassable,intelNudgeSegmentClear,doorKnown,knownEntryDoor,type IntelMode,type IntelState} from './breach-intel.ts';
import {discoverObjective,holdObjectiveBounds,inHoldObjectiveBounds,type ObjectiveKnowledge} from './breach-objective-intel.ts';

import {stageMagazines,chooseReloadMagazine,reloadMagazineDelay} from './equipment-magazine-placement.ts';
import {magazineKit,reloadDuration as reloadTiming,type MagazineItem,type ReloadMode} from './breach-magazines.ts';
import {insertedPrimaryCapacity} from './breach-primary-ammo.ts';
import {freshMagazineIssue} from './arsenal/live-magazine-capacity.ts';
import {canRetrieveHandheldFlashlight} from './breach-handheld-flashlight.ts';
import {handheldSidearmReloadScale} from './equipment-weapon-light-operations.ts';
import {beginTimedSecondaryReload} from './secondary-timed-reload.ts';


import {weaponHandlingModifiers} from './equipment-weapon-handling.ts';
import {type EjectedCasing} from './breach-effects.ts';
import {type WoundRegion,type FallPose} from './breach-wounds.ts';
import {mostUrgentWound,type MedicalCondition} from './breach-medical-wounds.ts';

export type Posture='stand'|'crouch';
export type Alert='idle'|'suspicious'|'investigating'|'engaging'|'cover'|'retreat';
export type Personality='guard'|'aggressor'|'cautious';
export type TeamActor=Operator & {
  /** BT4 staged mission-local physical reservations; never saved as loadout stock. */
  unifiedCarry?:import('./equipment-unified-deployed.ts').UnifiedDeployedCarry;
  /** Explicit sidearm selection is independent of primary inventory. */
  secondarySwitch:import('./secondary-switching.ts').SecondarySwitchState;
  /** Initial passive deployment posture; separate from active aim and fire policy. */
  openingReadiness?:import('./deployment-weapon-readiness.ts').OpeningReadiness;
  /** One authored, fixed-step pistol reload; rifle magazine fields are untouched. */
  secondaryReload:import('./secondary-timed-reload.ts').SecondaryTimedReload|null;
  retentionTransition?:import('./breach-weapon-retention-transition.ts').RetentionTransitionState;
  /** Stable physical item IDs; legacy/generated actors use deterministic slot fallback. */
  primaryFirearmId?:string|null;
  primaryFirearmOriginId?:string|null;
  secondaryFirearmId?:string|null;
  groundedPrimaryId?:number|null;
  retentionHolstering?:boolean;
  primaryPlacement?:import('./breach-ground-action-pose.ts').GroundPrimaryAction;
  medical:MedicalCondition;medicalSupplies:FieldMedicalSupplies;
  /** D15.7: real downing / irreversible fatality evidence. */
  downedAt?:number|null;deathAt?:number|null;
  lastDownById?:string|null;
  lastTreatmentAt:number;lastTreatmentTargetId:string|null;
  treatmentActive:boolean;treatmentProgress:number;
  carryingId:string|null;carriedById:string|null;
  transportLatched?:boolean;
  transportArmed?:boolean;
  transportContact?:import('./breach-transport-contact.ts').TransportContact;
  dragTrail?:import('./breach-drag-trail.ts').DragTrail;
  downWeaponsReleased?:boolean;
  /** Physical downed-person drag/carry presentation, recorded for replay. */
  transportMode?:TransportMode|null;
  wedgeRemaining:number;restraintRemaining:number;
  awareness:ActorAwareness;
  suspicion:SuspicionMemory;lastVisualSuspicionId:string|null;
  intent:AIIntent|null;combatChoice:CombatAction|null;lastReportAt:number;
  coordinationRole:GroupRole|null;coordinationUntil:number;
  coordinationReportId?:number;coordinationPending?:boolean;coordinationOwnsDefense?:boolean;
  coordinationCandidates?:Pt[];
  /** A heard report is a proposal, never a movement or watch order. */
  pendingNpcWithdrawal?:{threat:Pt;at:number;reason:'morale'|'challenge'};
  pendingNpcSound?:import('./breach-sound-evidence.ts').HeardEvidence;
  pendingNpcReport?:{id:number;at:number;estimate:Pt;uncertainty:number;role:GroupRole};
  withdrawRetryAt?:number;
  npcShelterUntil?:number;
  lastMoraleEventAt:number;
  searchOrigin:Pt|null;searchQueue:Pt[];searchPauseUntil:number;
  /** A failed route is not a checked location, including across deferred work slots. */
  searchRecoveryPending?:boolean;
  checkedSearchAreas?:import('./breach-ai-search-memory.ts').CheckedArea[];
  lastSearchReportAt?:number;
  witnessedCasualtyTimes?:Record<string,number>;
  plan:PlanNode[];history:PlanHistory;nav:Pt[];activeNode:number;
  posture:Posture;pace:'walk'|'run';alert:Alert;velocity:number;turning:number;
  aim: number;targetId:string|null;suppression:number;stamina:number;
  magazine:number;reserve:number;reload:number;hits:number;kills:number;
  pointShots:number;aimedShots:number;longHits:number;
  insertedMagazineId:string;insertedMagazineCapacity?:number;spareMagazines:MagazineItem[];
  reloadMode:ReloadMode|null;reloadStartedAt:number;
  reloadDuration:number;reloadRemoved:boolean;reloadInserted:boolean;
  reloadFromRounds:number;reloadTargetRounds:number;
  reloadSelectedMagazineId:string|null;
  stopped:boolean;haltOnContact:boolean;retreatPoint:Pt|null;
  contact:Pt|null;heard:Pt|null;
  alertUntil:number;waitRemaining:number;syncReady:string|null;
  actionTimer:number;blockedTime:number;lastNavRepairAt:number;priorP:Pt;pieIndex:number;
  /** Independent comfort-probe cooldown; never suppress stuck recovery. */
  lastNormalLaneProbeAt:number;
  /** D1 non-driving memory of the original player-authored crossing. */
  doorTraversal:DoorTraversalEpisode|null;doorTraversalLastProbeAt:number;
  /** D4 motor-authoritative moving leaf hand contact. */
  doorHandContact:DoorHandContact|null;
  /** A3.6–7 fixed-step physical brace or teammate shoulder attachment. */
  physicalContact:PhysicalContact|null;
  /** A3.8-T: fixed-step chosen turn arc, not render history. */
  pivotEpisode?:import('./breach-pivot-episode.ts').PivotEpisode|null;
  /** A3.9-K: real-sweep kick-leg choice, visual footstep IK only. */
  kickFoot?:0|1|null;
  /** Leaf strike position frozen when the kick starts; never door-attached. */
  kickImpactPoint?:Pt|null;
  /** A3.9: fixed-step cover-matched height relative to authored posture. */
  coverStanceDrop?:number;coverStanceSource?:string|null;
  recoveryAttempts:number;retryRouteAt:number;routeGoalKey:string;
  /** Rate-limit physical clutter nudges and scene rebuilds. */
  lastAutoShoveAt:number;
  /** Motor-authoritative traversal state. The normal body never shrinks. */
  squeeze:boolean;squeezeYaw:number;squeezeTime:number;
  /** Transit is transient motor intent, not an authored waypoint. */
  traversalPending:TraverseOpportunity|null;
  traversal:TraverseOpportunity|null;traversalElapsed:number;
  traversalElevation:number;lastTraversalAt:number;
  /** Reverses an interrupted climb along the verified approach trajectory. */
  traversalRetreating:boolean;
  lastBlocker:Blocker;
  /** Execution diagnostics are transient; never rewrite authored PlanNode[]. */
  motorPause:MotorPause;orderIssue:ExecutionIssue|null;
  completedOrders:number;failedOrders:number;
  /** Last witnessed terminal cancellation survives queue draining for debrief. */
  lastFailedOrder:{id:number;kind:string;reason:string;at:number}|null;
  /** Optional stored recovery offer; NEVER an automatically active order. */
  interruptedDoorPlan?:import('./breach-door-interruption.ts').InterruptedDoorPlan|null;
  passageWaitSeconds:number;passageStallReported:boolean;
  /** At most one physical deadlock retreat per authored waypoint and goal.
   * The motor can still queue/wait afterward, but never stack retreats. */
  passageRetreatKey?:string;
  executionLastStatus:ExecutionStatus|null;
  /** Last executed facing command; survives across movement waypoints. */
  aimInstruction:AimInstruction|null;
  /** Simulation-timed cues, not new combat rules. */
  lastHitAt:number;lastDownAt:number;
  lastHitRegion:WoundRegion;lastHitYaw:number;
  lastHitSeverity:number;downPose:FallPose;downClearance:number;
  /** Short-lived motor-only forward gaze during an automatic lateral bypass. */
  autoSidestep:AutoSidestep|null;
  /** Temporary cooperative sidestep, independent of authored orders. */
  yieldTarget:Pt|null;yieldFor:string|null;yieldUntil:number;
  personality:Personality;morale:number;lastNoiseAt:number;
  postureChangedAt?:number;
  /** A3.3 automatic, self-only friendly-cover crouch, not an authored stance. */
  postureWasAuthored?:boolean;autoCrouchUntil?:number;
  autoCrouchOriginal?:Posture|null;lastAutoCrouchProbeAt?:number;
  encounterActivity?:EncounterActivity;encounterReadiness?:EncounterReadiness;
  encounterRole?:EncounterRole;encounterGroupId?:string;
  encounterRoutine?:Pt[];routineIndex?:number;routinePauseUntil?:number;npcRoutineV2?:true;routineFailures?:number;routineTravelIndex?:number;routineTravelStartedAt?:number;
  npcIdentity?:import('./breach-ai-identity.ts').NpcIdentity;
  routineExtensionAttempted?:boolean;
  encounterReactionUntil?:number;encounterReactionStartedAt?:number;
  lastNoiseExaminedAt:number;lastNoiseExaminedId:number;
  /** Render-only brief arm reach after actual GO-time civilian contact. */
  lastCivilianContactAt?:number;
  flashUntil:number;lastThrowAt:number;lastDoorAt:number;
  lastDoorId:string|null;lastDoorMethod:DoorMethod;
  stride:number;weapon:WeaponId;injuryStage:number;
  weaponYaw:number;stability:number;recoil:number;lastShotAt:number;
  /** A3 fixed-step micro-aim state. Never sourced from render history. */
  aimSideOffset?:number;aimSideTarget?:number;lastAimSideProbeAt?:number;
  lastBashAt:number;lastBashRole:import('./breach-contact-reactions.ts').BashRole;
  glassBashContact?:import('./breach-contact-reactions.ts').GlassBashContact|null;
  /** Bounded, idle-only clearer gaze; never an authored aim or detection. */
  clearLookBearing?:number|null;lastClearLookProbeAt?:number;
  /** Brief physical interruption after a door leaf impact, not a wound. */
  doorStunUntil?:number;
  /** IR5 fixed-step NPC-only door response. Expiry never changes player orders. */
  lastEnemyDoorResponseAt?:number;
  enemyDoorReaction?:{doorId:string;kind:'brace'|'area';until:number;point:Pt};
  lastLaneWarnAt:number;lastFireBlock:FireBlock;
  /** Current fixed-step presentation result; optional in legacy saves. */
  engagementStatus?:{at:number;label:string;detail?:string};
  /** Transient, collision-checked gun-clearance recovery; not a PlanNode. */
  fireRetreatTarget:Pt|null;fireRetreatUntil:number;lastFireRetreatAt:number;
  fireRetreatReason?:string|null;
  /** Optional stance improvement uses the same recovery motor and contact lease. */
  fireRetreatPosture?:boolean;
  /** A passive clearance step owns one unchanged WATCH instruction. */
  fireRetreatWatch?:AimInstruction|null;
  lastPostureStepContactId?:string;
  /** D2.3: one transient commitment token, invalidated by authored edits. */
  fireRetreatPlanId?:number|null;fireRetreatContactId?:string|null;
  /** Snapshot only when correction is committed; never a live plan cache. */
  fireRetreatPlanPoint?:Pt|null;fireRetreatPlanKind?:PlanKind|null;
  fireMode:FiringMode;burstCount:number;skills:ShootingSkills;
  /** Optional Campaign field-care proficiency; Quick Play and AI stay neutral. */
  careerMedicalProficiency?:number;
  appearanceSeed:number;equipment?:EquipmentLoadout;
  wardrobe?:WardrobeOptions;
  weaponConfiguration?:WeaponConfiguration;
  weaponLightOn:boolean;
  handheldLightTransition?:import('./breach-handheld-light-gesture.ts').HandheldLightTransition;
  laserOn?:boolean;
  /** Encounter-owned suspect accessory; never an operator inventory item. */
  npcHeadlamp?:boolean;
  npcAmbientLight?:boolean;
  droppedFlashlight?:import('./equipment-weapon-light-operations.ts').DroppedFlashlight|null;
  /** L1.5: powered/deployed helmet NVG, never derived from cosmetic goggles. */
  nvgDeployed?:boolean;
  loadMovementScale?:number;
  armorIntegrity:number;helmetIntegrity:number;
  /** Optional mission-local shield state. Absent on all legacy actors. */
  shieldState?:import('./breach-shield-state.ts').ShieldState;
  flashCharges:number;
  firePolicy:FirePolicy;suppressPoint:Pt|null;focusTargetId:string|null;
  defense:Pt|null;watch:Pt|null;defenseUntil:number;surrendered:boolean;
  /** D15 conscious submission is not a physical wound or casualty. */
  lastSurrenderAt?:number;
  releasedWeaponId?:number|null;
  /** D15.6: only unrestrained submitted subjects get physical attempts. */
  suspectEscapeMode?:'recover'|'secondary'|'flee'|null;
  suspectEscapeWeaponId?:number|null;
  suspectEscapeStartedAt?:number;
  suspectEscapeCooldownUntil?:number;
  suspectEscapeGoal?:Pt|null;
  /** Authority: red pistol firing only after real drawn/retrieved sidearm. */
  suspectRearmedSecondary?:boolean;
  /** Restraints applied only after physical GO completion. */
  restrained?:boolean;lastCustodyAt?:number;
  /** Only a successfully completed physical search establishes this fact. */
  suspectSearched?:boolean;
  /** D15.5: one actual squad custody relationship; no alternate actor. */
  escortLeaderId?:string|null;
  escortGoal?:Pt|null;
  escortApproachPoint?:Pt|null;
  lastEscortRouteAt?:number;
  /** GO-time voice handoff, replayed only for visual standing/kneeling blend. */
  lastEscortCommandAt?:number;
 /** D9: authoritative interval since last resolved spoken challenge. */
 lastChallengeAt?:number;
 /** EIE: bounded record of completed, validated game voice commands. */
 challengeEpisode?:{startedAt:number;contributors:readonly string[]};
  lastFireRepositionAt:number;lastMissionEvadeAt:number;
  /** Finite game pacing lease inferred from this actor’s own observation. */
  objectiveAttentionUntil?:number; // compatibility with prior session snapshots
  objectivePressure?:import('./breach-ai-mission-response.ts').ObjectivePressureLease;
  captureAlertSince?:number;
  lastEnemyDoorCloseAt:number;
};
export type NoiseEvent={id?:number;p:Pt;radius:number;time:number;kind:string;
  visual?:import('./breach-acoustic-visual.ts').AcousticVisualSource};
export type MaterialImpactCue={id:number;p:Pt;height:number;surface:'wood'|'stone'|'metal'|'glass'|'dust';fixture?:string}&import('./breach-impact-surface.ts').ImpactNormal;
export type ShotEvent={
  id:number;shooterId:string;targetId:string|null;
  /** Snapshot identity of fired primary or Glock (not current selection). */
  weapon?:import('./breach-combat.ts').WeaponId|import('./weapons/geometry/glock-family-silhouettes.ts').GlockAppearanceId;
  secondaryWeapon?:import('./weapons/geometry/glock-family-silhouettes.ts').GlockAppearanceId;
  start:Pt;end:Pt;age:number;hit:boolean;side:Side;
  healthBefore:number;healthAfter:number;down:boolean;
  shotYaw?:number;mode?:FiringMode;spread?:number;
  /** Committed game-ray elevation for presentation; never read by hit logic. */
  rayPitch?:number;
  /** WH6: immutable evidence at the committed simulation tick. */
  ignitionEvidence?:Readonly<{
   primaryPlatform:WeaponId;physicalId:string;receiver?:string;family?:string;suppressed:boolean;
   posture:'stand'|'crouch';moving:boolean;velocity:number;turning:number;stability:number;
   suppression:number;injuryStage:number;recoil:number;range:number;loadedBefore:number;loadedAfter:number;
  }>;
  muzzleHeight?:number;firedAt?:number;
  /** Presentation endpoint on the committed ray; hit markers still use end. */
  traceEnd?:Readonly<Pt & {height:number}>;
  impactHeight?:number;
  /** Bounded committed intermediate contacts, not additional shots. */
  materialImpacts?:MaterialImpactCue[];
  impactFixture?:string;
  impactNX?:number;impactNY?:number;impactNZ?:number;
  hitRegion?:WoundRegion;
  /** Explicit resolved game shield outcome; absent in old recordings. */
  shieldStopped?:true;
  /** Optional, non-authoritative V4 forensic shadow; never drives damage. */
  hitAnatomy?:import('./breach-hit-anatomy.ts').HitAnatomyV1;
  downPose?:FallPose;
  surface?:'blood'|'wood'|'stone'|'metal'|'glass'|'dust';
};
export type ImpactMark={id:number;p:Pt;surface:ShotEvent['surface'];age:number;
  height?:number;normal?:Pt;shotId?:number;
  /** Optional cosmetic category, not additional projectile evidence. */
  impactArt?:'shotgun';
  actorMarkId?:string;actorMarkRegion?:'torso'|'arm'|'leg';actorMarkSide?:'left'|'right'|'unknown';
  actorMarkFace?:'front'|'back';actorMarkArmor?:boolean;
  /** V13 cosmetic accumulation, independent of authoritative medical quantities. */
  bloodKind?:'splat'|'drop'|'pool';bloodAmount?:number;bloodOwnerId?:string;bloodDrops?:number;
  surfaceRef?:import('./breach-impact-surface.ts').SurfaceAttachment;
  /** Bounded cosmetic accumulation on an unchanged owner face. */
  damageCount?:number;lastDamageShotId?:number};
export type DroppedMagazine={id:number;p:Pt;side:Side;age:number;
  weapon?:WeaponId;rounds?:number;magazineId?:string;
  /** Actually ejected secondary identity; the legacy SMG visual carrier
   * does not imply that a rifle/SMG magazine was spent. */
  secondaryWeapon?:import('./weapons/geometry/glock-family-silhouettes.ts').GlockAppearanceId;};
export type FlashGrenade={id:number;p:Pt;from:Pt;to:Pt;age:number;
  fuse:number;path?:ThrowPath;utilityItem?:ThrowableItem;ownerId?:string;ownerSide?:'blue'|'red'};
export type FlashBurst={id:number;p:Pt;age:number;utilityItem?:'frag'};
export type KnownContact={p:Pt;at:number;status:'seen'|'heard'};
export type MissionStage='clear'|'secure'|'extract'|'done';
export type Scenario={index:number;name:string;objective:Pt;extract:Pt};
/** One committed squad-entry command is one undoable team edit. */
export type SquadPlanTransaction={
 members:string[];
 before:Record<string,PlanNode[]>;
 after:Record<string,PlanNode[]>;
 controlsBefore?:Record<string,PlanControlSnapshot>;
 controlsAfter?:Record<string,PlanControlSnapshot>;
 undoDepth?:Record<string,number>;
 interruptionsBefore?:Record<string,import('./breach-door-interruption.ts').InterruptedDoorPlan|null>;
 interruptionsAfter?:Record<string,import('./breach-door-interruption.ts').InterruptedDoorPlan|null>;
};
/** Audio delivery is not the deduplicated 12-line narrative HUD history. */
export type LiveSemanticAudioEvent={id:number;t:number;text:string;detail?:import('./breach-audio-event-cues.ts').AudioEventDetail};
export type Session=Omit<TacticalState,'operators'> & {
  npcRoomChanges?:boolean;
  trainingHits?:Record<string,import('./training/training-targets.ts').TrainingTargetStrike>;
  /** L1.1 live electrical authority; absent in historical sessions. */
  sitePower?:import('./equipment-site-power.ts').SitePowerState;
  latePhaseBeat?:LatePhaseBeat;
  /** Fixed local clock for authored deployments, independent of electric power. */
  deploymentMinute?:number;
  /** Invalidate light samples on portable light/power edits in this 8 Hz bucket. */
  illuminationRevision:number;
  operators:TeamActor[];civilians:CivilianActor[];
  civilianHarmEvents:CivilianHarmEvent[];
  windows:WindowState[];objectRevision:number;
  coverState:typeof COVER;
  passageLeases:Record<string,PassageLease>;
  squadEntryUndo:SquadPlanTransaction|null;
  squadEntryRedo:SquadPlanTransaction|null;
  variant:number;scenario:Scenario;
  /** Mission-target knowledge is independent of map/fog settings. */
  objectiveIntel?:ObjectiveKnowledge;
  mission:MissionStage;nextId:number;noise:NoiseEvent[];nextNoiseId:number;
  /** Presentation-only completed spoken commands/replies; never read by AI hearing. */
  speechVisuals?:NoiseEvent[];
  reports:TacticalReport[];nextReportId:number;
  shots:ShotEvent[];casings:EjectedCasing[];nextShotId:number;
  known:Map<string,KnownContact>;
  seenGround:Set<string>;seenGroundRevision:number;
  intel:IntelState;intelObservedAt:number;
  timesPaused:number;deaths:number;
  started:boolean;syncCode:number;report:string[];
  movementNoiseAt:number;site?:Site;lightingMode:LightingMode;dropped:DroppedMagazine[];
  /** Authoritative surrendered firearms, distinct from transient presentation. */
  droppedFirearms:import('./breach-suspect-weapons.ts').DroppedFirearm[];
  grenades:FlashGrenade[];flashBursts:FlashBurst[];flashRemaining:number;
  atmosphere?:import('./breach-atmosphere-evidence.ts').AtmosphereCue[];
  smokeRegions?:SmokeRegion[];
  nextEffectId:number;impactMarks:ImpactMark[];
  battleEvents:BattleEvent[];nextBattleId:number;
  executionEvents:ExecutionEvent[];nextExecutionId:number;
  semanticAudioEvents:LiveSemanticAudioEvent[];nextSemanticAudioId:number;
  missionType:'clear'|'intel'|'rescue'|'hold'|'capture';holdTime:number;
  /** Opt-in narrative artifact, not used by simulation or AI. */
  operationDossier?:OperationDossierV1;
  rescue:RescueEscort|null;
  captureTarget:string|null;captureSecured:boolean;
  intelCarrierId:string|null;
  primaryIntelDelivered?:boolean;
  primaryIntelReach?:{actorId:string;itemId:string;startedAt:number};
  /** Dispatch permits an explicit on-site support handover after scene security. */
  manualCloseout?:boolean;
  handoverRequested?:boolean;
  handoverCompleted?:boolean;
  /** Terminal-only evidence: threats missed by the declared closeout. */
  handoverUnresolvedThreats?:number;
  handoverCare?:import('./dispatch-handover-care.ts').HandoverCareReceipt[];
  /** Player-requested organized withdrawal or post-objective closeout. */
  withdrawalRequested?:boolean;
  /** Operations objectives and personnel extraction close separately. */
  squadExtractionRequired?:boolean;
  departureAcknowledgedIds?:string[];
  /** Set only after the actual GO-time physical extraction gate. */
  withdrawalCompleted?:boolean;
  /** Archived by the 60 Hz mission tick; excluded from all live AI/motor. */
  extractedOperators?:TeamActor[];
  extractedSuspects?:TeamActor[];
  extractedCivilians?:CivilianActor[];
  civilianNearMissShotIds?:number[];
  /** Selected individual physical exit commands await the next GO tick. */
  pendingExtractionIds?:string[];
  /** A named MIA casualty-recovery mission, not a second objective authority. */
  missingRecoveryTargetId?:string;
  missingRecoveryHandoff?:import('./breach-missing-recovery.ts').MissingPersonRecovery;
  primaryIntel?:OptionalIntelItem;
  optionalIntel:OptionalIntelItem[];
  intelGather:OptionalIntelGather|null;};
// The elective enemy-planning budget is mission-local and never serialized.
/** Planning authority for GO-time ordering; never edits PlanNode[].
 * A new GO after a tactical pause recomputes the remaining crossing
 * schedule. The running sequence is stable between those checkpoints. */
const passageSchedules=new WeakMap<Session,PassageSchedule>();
/** Q3 presentation may read the fixed GO-time schedule but can never
 * claim, reorder or invalidate its execution-side participants. */
export function livePassageSchedule(s:Session):PassageSchedule{
 return ensurePassageSchedule(s);
}
function ensurePassageSchedule(s:Session):PassageSchedule{
 const old=passageSchedules.get(s);
 if(old)return old;
 const schedule=planDoorSchedule(s.operators,s.doors,
   (from,to)=>legalMoveRoute(s,from,to));
 passageSchedules.set(s,schedule);
 return schedule;
}
const tacticalRoutes=new WeakMap<Session,TacticalRouteCache>();
/** Exact-authority cache: geometry epoch and precise leaf state fully
 * invalidate a physical route. No uncertain player intel is reused here. */
function cachedEnemyRoute(s:Session,from:Pt,to:Pt,physicalDoors=false):Pt[]{
  let cache=tacticalRoutes.get(s);
  if(!cache){cache=new TacticalRouteCache();tacticalRoutes.set(s,cache);}
  const leafSignature=physicalDoors?s.doors.map(door=>[
    door.id,door.kind,door.open,door.openFraction,
    door.hinge,door.swing,door.slideDirection
  ].join(':')).join(';'):'static';
  return cache.get(from,to,sessionWorldGeometry(s).revision,
    Math.round(s.seconds*60),leafSignature,()=>
      physicalDoors?routeWithSqueezeWorld(from,to,s.doors,sessionWorldGeometry(s)):sessionWorldGeometry(s).route(from,to));
}
const d=(a:Pt,b:Pt)=>length(a,b);
const clone=(p:Pt):Pt=>({...p});
const near=(a:Pt,b:Pt,range:number)=>d(a,b)<=range;
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
const angle=(a:Pt,b:Pt)=>targetAngle(a,b);
/** Public tactical Session constructor; creation becomes visible to
 * knowledge/replay only after its complete world context is registered. */
export function newSession(index=0,siteSeed?:number,
  intelMode:IntelMode='floor-plan',scale:SiteScale='medium',
  missionOverride?:OperationKind,prebuiltSite?:Site,
  encounterContext:EncounterContext={},deploymentSize?:number):Session{
  const state=assembleSession(index,siteSeed,intelMode,scale,
    missionOverride,prebuiltSite,encounterContext);
  if(state.site&&deploymentSize!==undefined&&!configureDeploymentStrength(state,deploymentSize))throw Error('No safe staging space for requested deployment strength');
  observe(state);
  return state;
}
/** Changes starting position only before gameplay and before authored routes.
 * Reset remembered fog: the default front must not remain pre-revealed.
 */
/** Extend authored staging only through verified exterior, clear positions.
 * No additional work for legacy four-member deployments. */
export function expandedDeploymentSpots(s:Session,base:readonly Pt[],count:number):Pt[]{
 const spots=base.slice(0,count).map(clone);
 if(!s.site||!spots.length||spots.length>=count)return spots;
 const world=sessionWorldGeometry(s);
 const anchors=spots.slice();
 for(let radius=24;radius<=240&&spots.length<count;radius+=24){
  for(const anchor of anchors)for(let i=0;i<16&&spots.length<count;i++){
   const theta=i*Math.PI/8;
   const p={x:anchor.x+Math.cos(theta)*radius,y:anchor.y+Math.sin(theta)*radius};
   if(!exteriorBriefedAt(s.site,p)||!world.passable(p,8)||spots.some(o=>d(o,p)<20)||
    !sweptBodyClear(anchor,p,s.doors,8,world))continue;
   spots.push(p);
  }
 }
 return spots;
}
export function configureDeploymentStrength(s:Session,count:number):boolean{
 if(!s.site||s.started||s.phase!=='planning'||!Number.isInteger(count)||count<1||count>MAX_DEPLOYMENT_SIZE)return false;
 const current=team(s);
 if(current.length===count)return true;
 const fallback=expandedDeploymentSpots(s,s.site.spawn,count);
 const spots=fallback.length===count?fallback:smartDeploymentPlan(s,'FRONT',s.site.spawn,count);
 if(spots.length!==count||!current.length)return false;
 if(count<current.length){
  const remove=new Set(current.slice(count).map(a=>a.id));
  s.operators=s.operators.filter(a=>!remove.has(a.id));
 }else for(let i=current.length;i<count;i++){
  const id=DEPLOYMENT_SLOTS[i],point=spots[i],heading=angle(point,s.site.entrance);
  s.operators.push(withActions({...current[0],id,name:id.toUpperCase(),p:clone(point),
   heading,health:4,path:[],lastSpotted:null,shots:0,fireCd:0}));
 }
 return true;
}
function startingSpots(s:Session,id:string,base:readonly Pt[],count:number,legacy=false){
 const smart=(!legacy&&smartDeploymentEnabled(s))?smartDeploymentPlan(s,id,base,count):[];
 return {smart:smart.length===count,spots:smart.length===count?smart:expandedDeploymentSpots(s,base,count)};
}
export function availableDeployments(s:Session):DeploymentChoice[]{
 if(!s.site)return [];
 const choices=verifiedDeploymentChoices(s.site,sessionWorldGeometry(s));
 // Do not build a solved preview for every marker. Most choices already
 // have enough body-clear exterior slots under the baseline rules.
 if(team(s).length<=4)return choices;
 return choices.filter(c=>expandedDeploymentSpots(s,c.spots,team(s).length).length===team(s).length||
  (smartDeploymentEnabled(s)&&smartDeploymentPlan(s,c.id,c.spots,team(s).length).length===team(s).length));
}
export function deploymentPlacements(s:Session,id:string,legacy=false):DeploymentPlacement[]{
 if(!s.site)return [];
 const choice=id==='FRONT'?undefined:verifiedDeploymentChoices(s.site,sessionWorldGeometry(s)).find(c=>c.id===id);
 if(id!=='FRONT'&&!choice)return [];
 const portal=choice?.portal??s.site.entrance;
 const {spots,smart}=startingSpots(s,id,choice?.spots??s.site.spawn,team(s).length,legacy);
 if(spots.length<team(s).length)return [];
 return team(s).map((a,i)=>({id:a.id,p:clone(spots[i]),heading:angle(spots[i],portal),posture:a.posture,
  ...(smartDeploymentEnabled(s)&&!legacy?{staging:smart?(d(spots[i],portal)<=SMART_NEAR_DIST?'near':'back'):'fallback'} as const:{})}));
}
/** Pre-GO formation edits are atomic, exterior-only, and bounded to the
 * verified staging footprint. No movement through hidden geometry. */
export function validDeploymentPlacements(s:Session,id:string,placements:readonly DeploymentPlacement[],legacy=false):boolean{
 if(!s.site||s.started||s.phase!=='planning'||team(s).some(a=>a.plan.length))return false;
 const baseline=deploymentPlacements(s,id,legacy),world=sessionWorldGeometry(s);
 if(!baseline.length||baseline.length!==placements.length)return false;
 const valid=placements.every((p,i)=>p.id===baseline[i].id&&Number.isFinite(p.p.x)&&Number.isFinite(p.p.y)&&Number.isFinite(p.heading)&&
  (p.posture==='stand'||p.posture==='crouch')&&d(p.p,baseline[i].p)<=32&&world.passable(p.p,8)&&exteriorBriefedAt(s.site,p.p)&&
  (!baseline[i].staging||baseline[i].staging==='fallback'||smartSlotClear(s,id,p.p))&&
  sweptBodyClear(baseline[i].p,p.p,s.doors,8,world)&&placements.every((other,j)=>j===i||d(p.p,other.p)>=20));
 return valid;
}
export function selectDeployment(s:Session,id:string,placements?:readonly DeploymentPlacement[],options?:{recorded?:boolean;silent?:boolean}):boolean{
 if(!s.site||s.started||s.phase!=='planning'||team(s).some(a=>a.plan.length))
  return false;
 const choice=id==='FRONT'?null:availableDeployments(s).find(c=>c.id===id);
 if(id!=='FRONT'&&!choice)return false;
 const positions=placements?.map(p=>p.p)??deploymentPlacements(s,id).map(p=>p.p);
 if(placements&&!validDeploymentPlacements(s,id,placements)&&
   !(options?.recorded&&validDeploymentPlacements(s,id,placements,true)))return false;
 if(positions.length<team(s).length||!team(s).every((_,i)=>sessionWorldGeometry(s).passable(positions[i],8)&&
  exteriorBriefedAt(s.site,positions[i])&&positions.slice(0,i).every(p=>d(p,positions[i])>=20)))
  return false;
 team(s).forEach((a,i)=>{
  a.p=clone(positions[i]);a.priorP=clone(positions[i]);
  a.plan=[];a.history=makeHistory();a.nav=[];a.path=[];
  const portal=choice?.portal??s.site!.entrance;
  a.heading=placements?.[i].heading??angle(a.p,portal);
  a.weaponYaw=a.heading;a.squeezeYaw=a.heading;a.aimInstruction=null;a.watch=null;
  a.posture=placements?.[i].posture??a.posture;a.turning=0;a.velocity=0;
 });
 s.intel=initialIntel(s.intel.mode,s.site,s.doors,sessionWorldGeometry(s));
 bindIntelWorld(s.intel,sessionWorldGeometry(s));
 s.seenGround.clear();s.seenGroundRevision++;s.known.clear();s.intelObservedAt=-100;
 s.squadEntryUndo=null;s.squadEntryRedo=null;
 observe(s);
 if(!options?.silent)notify(s,'DEPLOYMENT SET — '+(choice?.id??'FRONT'));
 return true;
}
/** A short, already-routable gesture may use a nearby KNOWN real portal.
 * Serving windows retain their authoritative solid sill collision.
 */
function knownPortalGesture(s:Session,from:Pt,to:Pt,blocked:Pt):boolean{
 if(!intelPassable(to,s.intel,SQUEEZE_RADIUS))return false;
 const portals=[
   ...s.doors.filter(door=>doorKnown(s.intel,door.id))
     .map(door=>({a:door.a,b:door.b})),
   ...(s.site?.openings??[]).filter(opening=>
     opening.kind!=='serving'&&
     (s.intel.mode==='floor-plan'||s.intel.mode==='full-view'||
       liveVisibility(s,{x:(opening.a.x+opening.b.x)/2,
         y:(opening.a.y+opening.b.y)/2})))
     .map(opening=>({a:opening.a,b:opening.b})),
 ];
 if(!portals.some(portal=>pointToSegment(blocked,portal)<=18))return false;
 return knownPortalStrokeRoute(from,to,blocked,portals,
   legalMoveRoute(s,from,to));
}
/** Queue a physical fixture interaction at the route end or selected waypoint.
 * Using the selected waypoint's world position avoids context buttons that
 * appear available but target the unrelated final route endpoint. */
export function planNearbyInteraction(s:Session,id:string,
 action:'push'|'open-window'|'close-window'|'break-window',afterNodeId?:number,
 pushPoint?:Pt,targetId?:string):boolean{
 const a=party(s,id);if(!a||!canEdit(s))return false;
 const insertion=afterNodeId===undefined?-1:
   a.plan.findIndex(n=>n.id===afterNodeId);
 if(afterNodeId!==undefined&&insertion<0)return false;
 const at=insertion>=0?a.plan[insertion].p:finalPoint(a);
 const queue=(objectId:string,pushDirection?:Pt)=>edit(s,a,()=>{
   const order:PlanNode={id:s.nextId++,kind:'interact',p:clone(at),
     objectId,interaction:action,pushDirection};
   if(insertion>=0)a.plan.splice(insertion+1,0,order);
   else a.plan.push(order);
 });
 if(action==='push'){
   // Authoring-only scan. No map/filter/sort array and no new 60 Hz work.
   // A tap ON a known, reachable prop targets that precise prop; a tap
   // further away retains the prior directional PUSH behavior.
   let item:{o:typeof s.coverState[number];index:number}|undefined;
   let best=Infinity,bestDirect=Infinity;
   for(let index=0;index<s.coverState.length;index++){
     if(!s.intel.cover.has(index))continue;
     const o=s.coverState[index];
     if(targetId!==undefined&&(targetId!=='prop:'+coverTargetToken(o,index)||!liveVisibility(s,o)))continue;
     if(!canRelocateCover(o))continue;
     const dx=o.x-at.x,dy=o.y-at.y;
     const distanceSq=dx*dx+dy*dy;
     const reach=Math.max(o.w,o.h)/2+43;
     if(distanceSq>=reach*reach)continue;
     const direct=pushPoint&&
       Math.abs(pushPoint.x-o.x)<=o.w/2+9&&
       Math.abs(pushPoint.y-o.y)<=o.h/2+9;
     const tapDist=direct?((pushPoint!.x-o.x)**2+(pushPoint!.y-o.y)**2):Infinity;
     if(direct&&bestDirect===Infinity||direct&&tapDist<bestDirect){
       item={o,index};bestDirect=tapDist;best=distanceSq;
     }else if(bestDirect===Infinity&&distanceSq<best){
       item={o,index};best=distanceSq;
     }
   }
   if(!item)return false;
   const toward={x:item.o.x-at.x,y:item.o.y-at.y};
   const base=Math.atan2(toward.y,toward.x);
   const chosen=pushPoint&&d(pushPoint,{x:item.o.x,y:item.o.y})>4?
     Math.atan2(pushPoint.y-item.o.y,pushPoint.x-item.o.x):base;
   const delta=angleDifference(base,chosen);
   const yaw=base+clamp(delta,-Math.PI*4/9,Math.PI*4/9);
   return queue('prop:'+coverTargetToken(item.o,item.index),
      {x:Math.cos(yaw),y:Math.sin(yaw)});
 }
 if(action==='break-window'){
  if(targetId!==undefined&&!targetId.startsWith('window:'))return false;
  const window=nearestBashableWindow(s,at,p=>liveVisibility(s,p),targetId?.slice(7));
  return !!window&&queue('window:'+window.id);
 }
 let target:typeof s.windows[number]|undefined,bestWindow=54*54;
 for(const w of s.windows){
   if(targetId!==undefined&&(targetId!=='window:'+w.id||!liveVisibility(s,w)))continue;
   if(!w.operable||w.shattered||hardCoveringBlocksPaneContact(w,at)||w.open!==(action==='close-window'))
     continue;
   const dx=w.x-at.x,dy=w.y-at.y,dist=dx*dx+dy*dy;
   if(dist<bestWindow){bestWindow=dist;target=w;}
 }
 if(!target)return false;
 return queue('window:'+target.id);
}
/** Queue a stable explicit covering state without mutating the world during planning. */
export function planWindowCovering(s:Session,id:string,windowId:string,action:CoveringAction,afterNodeId?:number):boolean{
 const a=party(s,id),w=s.windows.find(w=>w.id===windowId);
 if(!a||!w||!canEdit(s)||!coveringActorAvailable(a,s))return false;
 const index=afterNodeId===undefined?-1:a.plan.findIndex(n=>n.id===afterNodeId);
 if(afterNodeId!==undefined&&index<0)return false;
 const at=index>=0?a.plan[index].p:finalPoint(a),c=normalizeWindowCovering(w);
 if(!c||!coveringVisible(w,c,at,p=>liveVisibility(s,p)))return false;
 const stance=coveringContactStandpoint(s,a,w,c,at,plannedControl(s,id,afterNodeId).posture==='crouch');
 if(!stance)return false;
 const next=desiredCovering(c,action);if(!next||sameCovering(c,next))return false;
 return edit(s,a,()=>{
  const order:PlanNode={id:s.nextId++,kind:'interact',p:clone(stance),objectId:'covering:'+w.id,interaction:action,duration:coveringActionSeconds(c)};
  if(index>=0)a.plan.splice(index+1,0,order);else a.plan.push(order);
 });
}
/** Author a single explicit power setting in the existing editable plan.
 * Player knowledge gates the action; execution later checks real reach/LOS.
 * Never switch power from a palette click or assume unseen switch positions.
 */
export function planSitePowerControl(s:Session,id:string,
 controlId:string,on:boolean,afterNodeId?:number):boolean{
 const a=party(s,id),site=s.site,power=s.sitePower;
 if(!a||a.health<=0||!site||!power||!canEdit(s)||
   power.mode!==s.lightingMode)return false;
 const control=powerControlAt(site,controlId);
 if(!control||!liveVisibility(s,control.p))return false;
 const insertion=afterNodeId===undefined?-1:
   a.plan.findIndex(n=>n.id===afterNodeId);
 if(afterNodeId!==undefined&&insertion<0)return false;
 const at=insertion>=0?a.plan[insertion].p:finalPoint(a);
 if(controlPosition(at,control.p)>POWER_CONTROL_REACH||!powerContactStandpoint(s,a,at,control))return false;
 const now=site.electricalLayout?plannedPowerControlState(site,power,control,a.plan,afterNodeId):control.kind==='breaker'?
  power.circuits[control.circuit!]:power.switches[control.fixtureId!];
 if(now===on)return false;
 return edit(s,a,()=>{
  const order:PlanNode={id:s.nextId++,kind:'interact',p:clone(at),
   objectId:control.id,interaction:on?'power-on':'power-off'};
  if(insertion>=0)a.plan.splice(insertion+1,0,order);
  else a.plan.push(order);
 });
}
/** Authored contact or spoken civilian interaction; neither is applied
 * until GO. Long-distance voice still requires actual unobstructed space. */
export function planCivilianInteraction(s:Session,id:string,
 civilianId:string,action:CivilianCommand):boolean{
 const a=party(s,id),civil=s.civilians.find(c=>c.id===civilianId);
 if(!a||a.health<=0||!civil||!canEdit(s)||!civilianCommandEligible(civil,action,s.mission,a.id))return false;
 // A spoken order can be given immediately from the operator's REAL
 // position, even when another MOVE sits at the end of the authored plan.
 // Never walk to that waypoint (or the person's occupied center) just to
 // say FOLLOW / STOP. Retain delayed speech after a genuinely necessary
 // preplanned approach when the subject is not yet in earshot.
 const voice=civilianVoiceCommand(action);
 const alreadyEscorted=civil.following!==null&&civil.state==='escorted';
 const speakNow=voice&&d(a.p,civil.p)<=CIVILIAN_VOICE_RANGE&&
   (d(a.p,civil.p)<=28||action==='stop-following'||alreadyEscorted||
     liveVisibility(s,civil.p))&&
   sweptBodyClear(a.p,civil.p,s.doors,1.5,sessionWorldGeometry(s));
 const from=speakNow?a.p:finalPoint(a),range=d(from,civil.p);
 const interaction=civilianInteraction(action);
 const maximumRange=civilianCommandRange(action);
 const requireObserved=range>28&&action!=='stop-following'&&
   !(action==='follow'&&alreadyEscorted);
 if(!assessTacticalAction({
   action:interaction,phase:'authoring',actorAvailable:true,
   targetAvailable:true,domainEligible:true,
   requireObserved,observed:!requireObserved||liveVisibility(s,civil.p),
   distance:range,maximumRange,
   unobstructed:range<=maximumRange&&sweptBodyClear(from,civil.p,s.doors,
     action==='secure'&&civil.rescueTarget?5.5:1.5,sessionWorldGeometry(s))
 }).allowed)return false;
 const queued=speakNow?
   edit(s,a,()=>{a.plan.unshift({
     id:s.nextId++,kind:'interact',p:clone(from),
     objectId:civil.id,interaction
   });}):
   addNode(s,id,'interact',from,{objectId:civil.id,interaction});
 if(queued)notify(s,(action==='secure'?'SECURE':
   action==='follow'?'FOLLOW':action==='stop-following'?
   'STOP FOLLOWING':action.toUpperCase())+
   ' QUEUED — EXECUTES ON GO');
 return queued;
}
/** D9: issue a spoken contact order only for a currently observed target.
 * Planning never changes the enemy; physical sight is rechecked on GO. */
export function planSuspectChallenge(s:Session,id:string,targetId:string):boolean{
 const a=party(s,id),suspect=enemies(s).find(e=>e.id===targetId);
 if(!a||!suspect||!canEdit(s)||a.health<=0||suspect.health<=0||
    suspect.surrendered||!team(s).some(observer=>inSight(observer,suspect,s)))
   return false;
 const speakNow=spokenChallengeClear(s,a.p,suspect.p);
 const from=speakNow?a.p:finalPoint(a);
 const range=d(from,suspect.p);
 if(!assessTacticalAction({
   action:'challenge-suspect',phase:'authoring',actorAvailable:true,
   targetAvailable:true,domainEligible:true,
   distance:range,maximumRange:SUSPECT_CHALLENGE_RANGE,
   unobstructed:spokenChallengeClear(s,from,suspect.p)
 }).allowed)return false;
 if(a.plan.some(n=>n.interaction==='challenge-suspect'&&n.objectId==='suspect:'+suspect.id)){
   notify(s,'CHALLENGE ALREADY QUEUED');return true;
 }
 const queued=speakNow?edit(s,a,()=>{a.plan.unshift({
   id:s.nextId++,kind:'interact',p:clone(from),objectId:'suspect:'+suspect.id,
   interaction:'challenge-suspect'
 });}):addNode(s,id,'interact',from,{
   objectId:'suspect:'+suspect.id,interaction:'challenge-suspect'
 });
 if(queued)notify(s,'CHALLENGE QUEUED — EXECUTES ON GO');
 return queued;
}
/** Explicit push shares the automatic contact action; no remote movement. */
export function planSuspectPush(s:Session,id:string,targetId:string):boolean{
 const a=party(s,id),suspect=enemies(s).find(e=>e.id===targetId);
 if(!a||!suspect||!canEdit(s)||!activeCombatant(a)||!activeCombatant(suspect)||
    !team(s).some(observer=>inSight(observer,suspect,s)))return false;
 const from=d(a.p,suspect.p)<SUSPECT_PUSH_RANGE?a.p:finalPoint(a);
 if(!assessTacticalAction({action:'push-suspect',phase:'authoring',actorAvailable:true,
   targetAvailable:true,domainEligible:true,distance:d(from,suspect.p),
   maximumRange:SUSPECT_PUSH_RANGE,unobstructed:sweptBodyClear(from,suspect.p,s.doors,1.5,sessionWorldGeometry(s))}).allowed)return false;
 return from===a.p?edit(s,a,()=>{a.plan.unshift({id:s.nextId++,kind:'interact',
   p:clone(from),objectId:'suspect:'+suspect.id,interaction:'push-suspect'});}):
   addNode(s,id,'interact',from,{objectId:'suspect:'+suspect.id,interaction:'push-suspect'});
}
/** D15.3 plan only: actual restraint requires a physically completed GO action. */
export function planSuspectRestraint(s:Session,id:string,targetId:string):boolean{
 const a=party(s,id),target=enemies(s).find(e=>e.id===targetId);
 if(!a||!target||!canEdit(s)||a.health<=0||
    target.health<=0||!target.surrendered||target.restrained===true)return false;
 const from=finalPoint(a);
 const range=d(from,target.p);
 if(!assessTacticalAction({
   action:'restrain-suspect',phase:'authoring',actorAvailable:true,
   targetAvailable:true,domainEligible:true,
   requireObserved:true,
   observed:range<=PHYSICAL_CONTACT_PROFILES['restrain-suspect'].approachLimit&&
     (team(s).some(observer=>inSight(observer,target,s))||
      liveVisibility(s,target.p)),
   distance:range,maximumRange:PHYSICAL_CONTACT_PROFILES['restrain-suspect'].approachLimit,
   unobstructed:range<=PHYSICAL_CONTACT_PROFILES['restrain-suspect'].approachLimit&&
     sweptBodyClear(from,target.p,s.doors,1.5,sessionWorldGeometry(s))
 }).allowed)return false;
 const queued=addNode(s,id,'interact',from,{
   objectId:'suspect:'+target.id,interaction:'restrain-suspect'
 });
 if(queued)notify(s,'RESTRAIN SUSPECT QUEUED — EXECUTES ON GO');
 return queued;
}
/** D15.5: explicit command authoring, never automatic custody acquisition.
 * Actual heard voice distance and restraints are verified again on GO.
 */
export function planSuspectEscort(s:Session,id:string,targetId:string,
 mode:'escort'|'stop'|'approach'):boolean{
 const a=party(s,id),suspect=enemies(s).find(x=>x.id===targetId);
 if(!a||!suspect||!canEdit(s)||a.health<=0||suspect.health<=0||
    !suspect.surrendered)return false;
 if(mode==='stop'&&!suspect.escortLeaderId)return false;
 if(mode==='escort'&&suspect.escortLeaderId===a.id)return false;
 // FOLLOW ME / STOP are vocal instructions, not physical reach orders.
 // If already audible, put the instruction FIRST rather than forcing the
 // speaker through a queued route or into the suspect's collision capsule.
 const speakNow=d(a.p,suspect.p)<=SUSPECT_ESCORT_VOICE_RANGE&&
   sweptBodyClear(a.p,suspect.p,s.doors,1.5,sessionWorldGeometry(s))&&
   (mode==='stop'||liveVisibility(s,suspect.p));
 const from=speakNow?a.p:finalPoint(a);
 const range=d(from,suspect.p);
 if(!assessTacticalAction({
   action:mode==='escort'?'escort-suspect':mode==='approach'?'approach-suspect':'stop-escorting-suspect',
   phase:'authoring',actorAvailable:true,targetAvailable:true,
   domainEligible:true,requireObserved:mode!=='stop',
   observed:mode==='stop'||liveVisibility(s,suspect.p),
   distance:range,maximumRange:SUSPECT_ESCORT_VOICE_RANGE,
   unobstructed:range<=SUSPECT_ESCORT_VOICE_RANGE&&
     sweptBodyClear(from,suspect.p,s.doors,1.5,sessionWorldGeometry(s))
 }).allowed)return false;
 const interaction=mode==='escort'?'escort-suspect':mode==='approach'?'approach-suspect':'stop-escorting-suspect';
 const objectId='suspect:'+suspect.id;
 const queued=speakNow?
   edit(s,a,()=>{a.plan.unshift({
     id:s.nextId++,kind:'interact',p:clone(from),objectId,interaction
   });}):
   addNode(s,id,'interact',from,{objectId,interaction});
 if(queued)notify(s,(mode==='escort'?'ESCORT':mode==='approach'?'COME HERE':'STOP ESCORT')+
   ' QUEUED — EXECUTES ON GO');
 return queued;
}
/** D15.4: physically search a living, restrained, known suspect. */
export function planSearchSuspect(s:Session,id:string,targetId:string):boolean{
 const a=party(s,id),target=enemies(s).find(x=>x.id===targetId);
 if(!a||!target||!canEdit(s)||a.health<=0||target.health<=0||
    !target.surrendered||target.restrained!==true||target.suspectSearched)return false;
 const from=finalPoint(a);
 const range=d(from,target.p),requireObserved=range>28;
 if(!assessTacticalAction({
   action:'search-suspect',phase:'authoring',actorAvailable:true,
   targetAvailable:true,domainEligible:true,
   requireObserved,observed:!requireObserved||liveVisibility(s,target.p),
   distance:range,maximumRange:PHYSICAL_CONTACT_PROFILES['search-suspect'].approachLimit,
   unobstructed:range<=PHYSICAL_CONTACT_PROFILES['search-suspect'].approachLimit&&
     sweptBodyClear(from,target.p,s.doors,5.5,sessionWorldGeometry(s))
 }).allowed)return false;
 const queued=addNode(s,id,'interact',from,{
   objectId:'suspect:'+target.id,interaction:'search-suspect'
 });
 if(queued)notify(s,'SEARCH SUSPECT QUEUED — EXECUTES ON GO');
 return queued;
}
/** D15.4: only an actual identified, reachable, loose firearm can be secured. */
export function planSecureDroppedFirearm(s:Session,id:string,weaponId:number,intent:'secure'|'equip'='secure'):boolean{
 const a=party(s,id),item=s.droppedFirearms.find(w=>w.id===weaponId);
 if(!a||!item||!canEdit(s)||a.health<=0||item.status!=='loose')return false;
 if(intent==='equip'&&!canEquipDroppedPrimary(a,item))return false;
 // One actor may have only one pending interaction with this exact firearm.
 // Other actors can still contest it; GO remains the custody authority.
 if(a.plan.some(n=>n.interaction==='secure-firearm'&&n.objectId==='weapon:'+item.id))return false;
 const from=finalPoint(a);
 const range=d(from,item.p);
 if(!assessTacticalAction({
   action:'secure-firearm',phase:'authoring',actorAvailable:true,
   targetAvailable:true,domainEligible:true,requireObserved:true,
   observed:range<=58&&liveVisibility(s,item.p),
   distance:range,maximumRange:58,
   unobstructed:range<=58&&
     sweptBodyClear(from,item.p,s.doors,1.5,sessionWorldGeometry(s))
 }).allowed)return false;
 const queued=addNode(s,id,'interact',from,{
   objectId:'weapon:'+item.id,interaction:'secure-firearm',...(intent==='equip'?{firearmIntent:intent}:{})
 });
 if(queued)notify(s,intent==='equip'?'PICK UP WEAPON QUEUED — EXECUTES ON GO':item.temporaryPlacement&&item.ownerId===a.id?'RETRIEVE PRIMARY QUEUED — EXECUTES ON GO':'SECURE FIREARM QUEUED — EXECUTES ON GO');
 return queued;
}
/** Queue exact, visible owner-bound equipment recovery; no instant pickup. */
export function planRetrieveFlashlight(s:Session,id:string):boolean{
 const a=party(s,id);
 if(!a||!canEdit(s)||!canRetrieveHandheldFlashlight(s,a,finalPoint(a),p=>liveVisibility(s,p))||
    a.plan.some(n=>n.interaction==='retrieve-flashlight'))return false;
 return addNode(s,id,'interact',finalPoint(a),{objectId:'flashlight:'+id,interaction:'retrieve-flashlight'});
}
export function planMove(s:Session,id:string,p:Pt,strafe=false){
  const a=party(s,id);
  const bounds=sessionWorldGeometry(s).bounds;
  if(!a||!Number.isFinite(p.x+p.y)||p.x<bounds.minX||p.x>bounds.maxX||p.y<bounds.minY||p.y>bounds.maxY)return false;
  const extra=strafe?{moveMode:'strafe' as const,
    facing:[...a.plan].reverse().find(n=>n.facing!==undefined)?.facing??a.heading}:{};
  // D3.22A: a narrow SQUEEZE corridor is a legal way THROUGH a passage,
  // not a guarantee that the operator can PARK their full body at its end.
  // Previous MOVE authoring projected using SQUEEZE_RADIUS and could accept
  // a terminal goal a real standing body cannot occupy (Garage standard).
  // Require only player-KNOWN full-body endpoint clearance. Keep the same
  // intel-only legal route, bounded 13-unit nudge, and hidden-cover privacy;
  // the physical motor still handles any legitimate intermediate squeeze.
  const target=projectPartialMoveGoal(finalPoint(a),p,{
    canStand:at=>intelPassable(at,s.intel,OPERATOR_RADIUS),
    routeTo:(from,to)=>legalMoveRoute(s,from,to),
    canNudgeAcross:(from,to)=>intelNudgeSegmentClear(s.intel,from,to),
  });
  if(!target){
    if(intelPassable(p,s.intel,SQUEEZE_RADIUS)&&
       !intelPassable(p,s.intel,OPERATOR_RADIUS))
      notify(s,'MOVE REJECTED · DESTINATION TOO NARROW TO STAND');
    return false;
  }
  if(target.adjusted)notify(s,'POSITION ADJUSTED TO WALKABLE GROUND');
  return addNode(s,id,'move',target.point,extra);
}
// A manual hinged gap permits body pressure or a direct throw. Keep
// the original travel threshold for sliding and lifting mechanisms.
function knownDoorGap(s:Session,door:Door){
  const amount=s.intel.doorMemory.get(door.id)??0;
  return door.kind==='shutter'||door.kind==='sliding'?amount>=.72:amount>.08;
}
/** A finger-drawn path is one undoable gesture, while BACK removes one node.
 * An obstructed drag ends at its last known safe point, never across the
 * obstacle and never by exposing geometry still hidden from the player. */
export type StrokeOutcome={clipped:boolean;endpoint:Pt};
export function planMoveStroke(s:Session,id:string,points:Pt[],
 strafe=false,replaceExisting=false,outcome?:StrokeOutcome,
 drawnGesture=false){
  const a=party(s,id);if(!a||!canEdit(s))return false;
  // HERE redraw replaces navigation, not sustained WATCH intent. A WATCH
  // attached to an old MOVE waypoint becomes an independent HERE instruction,
  // retaining its original ID and world-space target for editing/deletion.
  // A subsequent explicit LOOK/RELEASE already supersedes that WATCH.
  const latestAim=replaceExisting?[...a.plan].reverse().find(n=>
    n.aimMode!==undefined||n.facing!==undefined):undefined;
  const retainedWatch:PlanNode|null=latestAim?.aimMode==='track'&&
    latestAim.aimPoint?{
      id:latestAim.id,kind:'look',p:clone(a.p),aimMode:'track',
      aimPoint:clone(latestAim.aimPoint),aimLabel:'watch'
    }:null;
  // An already-executed WATCH lives in a.aimInstruction, not the plan;
  // editing the route must not modify it either.
  const proposed:PlanNode[]=[];
  let from=replaceExisting?a.p:finalPoint(a);
  const facing=replaceExisting?a.heading:
    [...a.plan].reverse().find(n=>n.facing!==undefined)?.facing??a.heading;
  // Test the *drawn segments*, not just their endpoints. A route search
  // could otherwise detour around a wall even though the finger crossed it.
  // Use KNOWN clearance only: undiscovered walls/props must not leak.
  // Window/mantle portals remain legal when the established traversal system
  // explicitly permits them.
  const stroke=points.length>60?[...points.slice(0,59),points.at(-1)!]:points;
  // Only the explicit human finger gesture requests tighter spacing.
  // Scripted squad entry, coordinated movement and existing planning callers
  // retain their tested physical waypoint geometry regardless of point count.
  const interiorStep=drawnGesture?7:20;
  const addStrokePoint=(point:Pt):boolean=>{
    if(d(from,point)<3||!legalMoveRoute(s,from,point).length)return false;
    proposed.push({id:s.nextId+proposed.length,kind:'move',p:clone(point),
      ...(strafe?{moveMode:'strafe' as const,facing}:{})});
    from=point;
    return true;
  };
  let previousInput=from,clipped=false;
  for(let i=0;i<stroke.length;i++){
    const point=stroke[i],last=i===stroke.length-1;
    if(!Number.isFinite(point.x)||!Number.isFinite(point.y)){
      clipped=true;break;
    }
    if(!last&&!intelPassable(point,s.intel,SQUEEZE_RADIUS)&&
       intelPassable(stroke[stroke.length-1],s.intel,SQUEEZE_RADIUS)&&
       knownTraversal(s,previousInput,stroke[stroke.length-1]))continue;
    const span=d(previousInput,point);
    const steps=Math.max(1,Math.ceil(span/3));
    let lastClear=previousInput,firstBlocked:Pt|null=null;
    for(let step=1;step<=steps;step++){
      const fraction=step/steps;
      const p={x:previousInput.x+(point.x-previousInput.x)*fraction,
        y:previousInput.y+(point.y-previousInput.y)*fraction};
      if(!intelPassable(p,s.intel,SQUEEZE_RADIUS)){
        firstBlocked=p;break;
      }
      lastClear=p;
    }
    // A real, known window portal is not a solid wall. Do not trim a
    // deliberate vault/window crossing that the movement planner supports.
    if(firstBlocked&&(
       (knownTraversal(s,previousInput,point)&&
         legalMoveRoute(s,previousInput,point).length)||
       knownPortalGesture(s,previousInput,point,firstBlocked)))
      firstBlocked=null;
    if(firstBlocked){
      // Refine the first collision to near the clearance boundary without
      // ever placing a waypoint inside the wall or piece of furniture.
      let safe=lastClear,blocked=firstBlocked;
      for(let j=0;j<6;j++){
        const mid={x:(safe.x+blocked.x)/2,y:(safe.y+blocked.y)/2};
        if(intelPassable(mid,s.intel,SQUEEZE_RADIUS))safe=mid;
        else blocked=mid;
      }
      // Clearance alone is insufficient if the routing grid cannot land
      // exactly at this edge. Search backward for the furthest *routable*
      // point along the same safe approach, without crossing the obstacle.
      if(!legalMoveRoute(s,from,safe).length){
        let reachable=from,limit=safe;
        for(let j=0;j<7;j++){
          const mid={x:(reachable.x+limit.x)/2,
            y:(reachable.y+limit.y)/2};
          if(intelPassable(mid,s.intel,SQUEEZE_RADIUS)&&
             legalMoveRoute(s,from,mid).length)reachable=mid;
          else limit=mid;
        }
        safe=reachable;
      }
      addStrokePoint(safe);
      clipped=true;break;
    }
    previousInput=point;
    if(d(from,point)<(last?3:interiorStep))continue;
    if(!addStrokePoint(point)){
      // A non-local pathfinding failure must not discard earlier accepted
      // bends or silently jump to the other side of an obstruction.
      clipped=true;break;
    }
  }
  if(!proposed.length)return false;
  // A known, closed leaf's FRAME is a visible physical landing obstacle.
  // intelPassable checks known walls/cover but deliberately not door leaves;
  // a final endpoint can otherwise be legal only for a squeezed body and
  // make the full-radius motor grind against a same-side CLOSED FRONT leaf.
  // Do not consult live leaf angle or undiscovered door state: only previously
  // learned physical frames and the player's remembered opening fraction.
  const knownFullBodyLanding=(point:Pt):boolean=>
    intelPassable(point,s.intel,OPERATOR_RADIUS)&&
    s.doors.every(door=>!doorKnown(s.intel,door.id)||
      (s.intel.doorMemory.get(door.id)??0)>=.72||
      pointToSegment(point,door)>=OPERATOR_RADIUS+1);
  // EQA1 / D3.23A: a finger can travel THROUGH a known squeeze passage,
  // but the last MOVE point must park the full operator-sized body.
  // The known-only retreat is strictly on the final drawn segment.
  const landing=proposed[proposed.length-1];
  if(!knownFullBodyLanding(landing.p)){
    const anchor=proposed.length>1?proposed[proposed.length-2].p:
      replaceExisting?a.p:finalPoint(a);
    const original={...landing.p},span=d(anchor,original);
    let corrected:Pt|null=null;
    for(let back=.75;back<=span+.001;back+=.75){
      const f=span>0?Math.min(1,back/span):1;
      const trial={x:original.x+(anchor.x-original.x)*f,
        y:original.y+(anchor.y-original.y)*f};
      if(d(anchor,trial)<3)continue;
      if(!knownFullBodyLanding(trial)||
         !legalMoveRoute(s,anchor,trial).length)continue;
      corrected=trial;break;
    }
    if(!corrected){
      // Keep the earlier reachable path instead of rolling back the
      // whole gesture when only its last landing is too narrow.
      while(proposed.length&&!knownFullBodyLanding(proposed[proposed.length-1].p))proposed.pop();
      if(!proposed.length)return false;
      clipped=true;
    }else landing.p=corrected;
    clipped=true;
  }
  // Door actions inserted during one stroke remain one undoable edit.
  const expanded:PlanNode[]=[];let prior=replaceExisting?a.p:finalPoint(a);
  const opened=new Set((replaceExisting?[]:a.plan).filter(n=>
    n.kind==='door'&&(n.method==='open'||n.method==='kick'))
    .map(n=>n.doorId??''));
  for(const node of proposed){
    const points=[prior,...routeWithIntel(s.intel,prior,node.p)];
    for(let i=1;i<points.length;i++)
      for(const door of s.doors){
        if(!doorKnown(s.intel,door.id)||
           knownDoorGap(s,door)||
           opened.has(door.id)||
           !segmentsCross({a:points[i-1],b:points[i]},door)&&
           pointToSegment(doorCenter(door),
             {a:points[i-1],b:points[i]})>9&&
           pointToSegment(doorCenter(door),
             {a:prior,b:node.p})>9)continue;
        const staging=knownDoorApproach(s,prior,door);
        if(!staging)continue;
        expanded.push({id:s.nextId+expanded.length,kind:'door',
          p:clone(staging),doorId:door.id,method:'open'});
        opened.add(door.id);
      }
    expanded.push({...node,id:s.nextId+expanded.length});
    prior=node.p;
  }
  // The entire replacement stroke (including implicit door actions) is
  // ONE undoable transaction. A rejected stroke leaves the old route intact.
  const codes=new Set(replaceExisting?
    a.plan.filter(n=>n.kind==='sync'&&n.syncCode).map(n=>n.syncCode!):[]);
  return editRemovingSync(s,a,codes,()=>edit(s,a,()=>{
    // A newly drawn path is the player's recovery decision. A historical
    // interrupted entry must not keep warning after replacement movement.
    a.interruptedDoorPlan=null;
    if(replaceExisting)a.plan=retainedWatch?[retainedWatch,...expanded]:expanded;
    else a.plan.push(...expanded);
    s.nextId+=expanded.length;
    if(outcome){
      outcome.clipped=clipped;
      outcome.endpoint=clone(expanded.at(-1)!.p);
    }
  }));
}

/** Removal of a coordinated SYNC is itself a team transaction.
 * Other participants never retain a stranded wait when HERE redraw,
 * DELETE, CLEAR or BACK removes the link. */
function editRemovingSync(s:Session,a:TeamActor,codes:Set<string>,
 change:()=>boolean):boolean{
 const linked=team(s).filter(peer=>peer!==a&&peer.health>0&&
   peer.plan.some(n=>n.kind==='sync'&&!!n.syncCode&&codes.has(n.syncCode)));
 if(!linked.length)return change();
 return atomicTeamEdit(s,[a,...linked],()=>{
  if(!change())return false;
  for(const peer of linked)
   if(!edit(s,peer,()=>{
    peer.plan=peer.plan.filter(n=>
      n.kind!=='sync'||!n.syncCode||!codes.has(n.syncCode));
   }))return false;
  return true;
 });
}
/** BACK removes one last instruction and its coordinated SYNC link. */
export function backOne(s:Session,id:string){
 const a=party(s,id);
 if(!a||!canEdit(s)||!a.plan.length)return false;
 const tail=a.plan.at(-1)!;
 const codes=new Set(tail.kind==='sync'&&tail.syncCode?[tail.syncCode]:[]);
 return editRemovingSync(s,a,codes,()=>edit(s,a,()=>{a.plan.pop();}));
}
/** The player chooses a world-space pivot; doors are no longer special. */

/** Retain compatibility with Build 063's doorway shortcut. */

/** Move a pivot or adjust the arc sweep, retaining one undoable order. */

/** Context-aware door action at a selected planned position. */
export function doorAtNode(s:Session,id:string,doorId:string,method:DoorMethod,nodeId?:number,openStyle?:PlanNode['openStyle']){
  const a=party(s,id),door=s.doors.find(d=>d.id===doorId);
  if(!a||!door||!canEdit(s)||!doorKnown(s.intel,doorId))return false;
  if(nodeId===undefined){
    if(!doorReachable(finalPoint(a),door))return planDoor(s,id,doorId,method,openStyle);
    return addNode(s,id,'door',finalPoint(a),{doorId,method,...(openStyle?{openStyle}:{})});
  }
  const index=a.plan.findIndex(n=>n.id===nodeId);
  if(index<0||!doorReachable(a.plan[index].p,door))return false;
  const position=clone(a.plan[index].p);
  return edit(s,a,()=>{
    a.plan.splice(index+1,0,{id:s.nextId++,kind:'door',
      p:position,doorId,method,...(openStyle?{openStyle}:{})});
  });
}

export function movePlanNode(s:Session,id:string,nodeId:number,p:Pt){
  const a=party(s,id);if(!a||!canEdit(s))return false;
  const proposed=copyNodes(a.plan);
  const index=proposed.findIndex(n=>n.id===nodeId);
  if(index<0)return false;
  const changed=proposed[index];
  if(changed.kind==='pie')return false;
  let point=p;
  if(changed.kind==='move'){
    const bounds=sessionWorldGeometry(s).bounds;
    if(!Number.isFinite(p.x+p.y)||p.x<bounds.minX||p.x>bounds.maxX||p.y<bounds.minY||p.y>bounds.maxY)return false;
    const from=index>0?proposed[index-1].p:a.p;
    const target=(index===proposed.length-1?projectPartialMoveGoal:projectReachableGoal)(from,p,{
      canStand:at=>intelPassable(at,s.intel,OPERATOR_RADIUS),
      routeTo:(origin,goal)=>routeWithSqueezeIntel(s.intel,origin,goal),
      canNudgeAcross:(from,to)=>intelNudgeSegmentClear(s.intel,from,to),
    });
    if(!target)return false;
    point=target.point;
  }
  if(!modifyNode(proposed,nodeId,{p:point}))return false;
  if(changed.kind==='door'){
    const doorway=s.doors.find(door=>door.id===changed.doorId);
    if(!doorway||!intelPassable(point,s.intel)||
      d(point,doorCenter(doorway))>43)return false;
  }
  if(!validEditedPlan(s,a.p,proposed))return false;
  return edit(s,a,()=>{a.plan=proposed;});
}
export function deletePlanNode(s:Session,id:string,nodeId:number){
 const a=party(s,id);if(!a||!canEdit(s))return false;
 const index=a.plan.findIndex(n=>n.id===nodeId);
 if(index<0)return false;
 const removed=a.plan[index];
 const proposed=copyNodes(a.plan);proposed.splice(index,1);
 if(!validEditedPlan(s,a.p,proposed))return false;
 const codes=new Set(removed.kind==='sync'&&removed.syncCode?[removed.syncCode]:[]);
 return editRemovingSync(s,a,codes,()=>edit(s,a,()=>{a.plan=proposed;}));
}

/** Mechanical linkage, not shared frame identity, determines action scope. */
function pairedLeaves(s:Session,door:Door):Door[]{
 return operatingLeaves(s.doors,door);
}
/** Specialized entry equipment uses the existing door reach/plan system. */
/** Shield actions are authored through the normal plan/history owner.
 * GO revalidates possession, placement and contact before committing. */
export function planShieldControl(s:Session,id:string,command:import('./breach-shield-state.ts').ShieldCommand):boolean{
 const a=party(s,id);
 if(!a||!a.shieldState||a.health<=0||a.surrendered||a.carryingId||!canEdit(s))return false;
 if(!readShieldCommand(command))return false;
 const from=finalPoint(a),projected=projectedShieldState(a.shieldState,a.plan)!;
 const facts={available:true,handsCompatible:true,groundReachable:!!projected.ground&&d(from,projected.ground)<=28,placementClear:true};
 if(requestShieldState(projected,command,facts)===projected)return false;
 return addNode(s,id,'interact',from,{objectId:'shield:'+command,interaction:'shield-control'});
}
export function planInformationMarker(s:Session,id:string,nodeId?:number):boolean{
 const a=party(s,id);if(!a||!canEdit(s)||availableMarkerOrders(a)<1)return false;
 const index=nodeId===undefined?a.plan.length-1:a.plan.findIndex(n=>n.id===nodeId);
 if(nodeId!==undefined&&index<0)return false;
 const p=index>=0?a.plan[index].p:a.p;
 return edit(s,a,()=>{a.plan.splice(index+1,0,{id:s.nextId++,kind:'tool',p:clone(p),toolMethod:'mark-location'});});
}
export function planEntryTool(s:Session,id:string,doorId:string,
 method:EntryTool,nodeId?:number):boolean{
 const a=party(s,id),door=s.doors.find(d=>d.id===doorId);
 if(method==='mark-location'||!a||!door||!canEdit(s)||!doorKnown(s.intel,doorId)||
  !canUseEntryTool(a.equipment,method)||
  !entryToolVerdict(knownEntryDoor(s.intel,door,liveVisibility(s,doorCenter(door))),method).allowed||
  (method==='wedge'&&availableWedgeOrders(a)<1)||
  (method==='prepare-charge'&&availableChargeOrders(a)<1)||
  team(s).some(member=>member.plan.some(n=>n.kind==='tool'&&n.doorId===doorId&&n.toolMethod===method)))return false;
 if(nodeId!==undefined){
  const index=a.plan.findIndex(n=>n.id===nodeId);
  if(index<0||!doorReachable(a.plan[index].p,door))return false;
  return edit(s,a,()=>{a.plan.splice(index+1,0,{
   id:s.nextId++,kind:'tool',doorId,toolMethod:method,
   p:clone(a.plan[index].p)});});
 }
 const position=knownDoorApproach(s,finalPoint(a),door);
 if(!position)return false;
 return addNode(s,id,'tool',position,{doorId,toolMethod:method});
}
export function planDoor(s:Session,id:string,doorId:string,method:DoorMethod,openStyle?:PlanNode['openStyle']){
  const a=party(s,id),door=s.doors.find(d=>d.id===doorId);
  if(!a||!door||!canEdit(s)||!doorKnown(s.intel,doorId))return false;
  const position=knownDoorApproach(s,finalPoint(a),door);
  return !!position&&addNode(s,id,'door',position,{doorId,method,...(openStyle?{openStyle}:{})});
}
/** Plan an actual reserved stack position on the same approach side.
 * Four positions are spaced along the door frame, with a second rank.
 */
export function planStack(s:Session,id:string,doorId:string,
 afterNodeId?:number,formation:StackFormation='auto'){
  const a=party(s,id),door=s.doors.find(d=>d.id===doorId);
  if(!a||!door||!canEdit(s)||!doorKnown(s.intel,doorId))return false;
  const index=afterNodeId===undefined?a.plan.length:
    a.plan.findIndex(n=>n.id===afterNodeId)+1;
  if(index<=0&&afterNodeId!==undefined)return false;
  const from=index===0?a.p:a.plan[index-1].p,center=doorCenter(door);
  const assigned=team(s).filter(b=>b!==a&&b.health>0)
    .map(b=>b.plan.find(n=>n.stackDoorId===doorId))
    .filter((n):n is PlanNode=>!!n);
  const occupied=assigned.map(n=>n.p);
  // Outward-opening leaves need the rear slots outside the physical sweep.
  const outward=doorOpensTowardApproach(door,from);
  const preferred=team(s).findIndex(b=>b.id===id);
  const candidates=stackApproachPositions(door,from,formation);
  // Q5: a pre-opened panel can ALREADY be occupying the otherwise legal
  // closed-door staging pocket. Use its current visible physical leaf,
  // not the imaginary closed position; no hidden geometry is disclosed.
  const currentLeaf=doorLeafSegment(door);
  // Smaller entrance frames retain valid nearby choices; never pick a
  // physical stack slot too far away to use the door.
  const legal=candidates.filter(p=>
    d(p,center)<(formation==='auto'?(outward?68:43):112)&&
    pointToSegment(p,currentLeaf)>=OPERATOR_RADIUS+2.5&&
    (!outward||!doorWouldStrikeActors({...door,openFraction:0},
      door.open?PUSHED_OPEN_LIMIT:1.03,
      [p],OPERATOR_RADIUS+1))&&intelPassable(p,s.intel)&&
    !!routeWithIntel(s.intel,from,p).length&&
    occupied.every(other=>d(p,other)>23));
  // Q5: choose a stable, nearby *legal* physical stack slot rather
  // than forcing every entry geometry into the same across-door zigzag.
  // This never changes the candidate set, collision/leaf clearance, or
  // authored order. A small role bias preserves a predictable formation
  // when two slots have nearly equal travel cost.
  const cost=(spot:Pt)=>{
    const index=candidates.findIndex(candidate=>d(candidate,spot)<1);
    const roleBias=Math.min(3,(index-preferred+candidates.length)%
      candidates.length)*7;
    return d(from,spot)+roleBias;
  };
  legal.sort((u,v)=>cost(u)-cost(v)||d(from,u)-d(from,v));
  if(!legal.length)return false;
  const point=legal[0],proposed=copyNodes(a.plan);
  proposed.splice(index,0,{id:s.nextId,kind:'move',p:clone(point),
    moveMode:'strafe',facing:angle(point,center),
    aimMode:'track',aimPoint:clone(center),aimLabel:'pie',
    stackDoorId:doorId});
  if(!validEditedPlan(s,a.p,proposed))return false;
  return edit(s,a,()=>{a.plan=proposed;s.nextId++;});
}
/** One tap queues four distinct doorway positions. Existing orders are
 * retained; a failed actor allocation leaves the completed positions intact
 * so players can adjust a tight site individually.
 */
export function planStackTeam(s:Session,doorId:string,
 formation:StackFormation='auto'){
 if(!canEdit(s)||!doorKnown(s.intel,doorId))return false;
 const members=team(s).filter(a=>a.health>0);
 let count=0;
 const ok=atomicTeamEdit(s,members,()=>{
  for(const a of members)if(planStack(s,a.id,doorId,undefined,formation))count++;
  return count>0;
 });
 if(ok)notify(s,'STACK '+count+' / '+members.length);
 return ok;
}
/** Coordinated entry: reserve distinct stack positions, synchronize at
 * a shared go-code, open the door with the lead, then feed others through
 * at staggered intervals. Tactical pathfinding remains authoritative.
 */
export function planSquadEntry(s:Session,doorId:string,
 formation:StackFormation='auto'){
 const door=s.doors.find(d=>d.id===doorId);
 if(!door||!canEdit(s)||!doorKnown(s.intel,doorId))return false;
 const alive=team(s).filter(a=>a.health>0);
 if(!alive.length)return false;
 const starts=alive.map(a=>finalPoint(a));
 const start=starts[0];
 // D3.24B: a lane reachable by the LEAD actor is not necessarily
 // reachable by its assigned squadmate. Search the same deterministic
 // tactical layouts, but evaluate each slot against THAT operator's
 // authored starting point. Only discovered geometry is used here.
 // These searches happen on explicit SQUAD ENTRY authoring, never 60 Hz.
 const knownLeaf=doorLeafSegment(door);
 // D3.24B2: a full-shoulder known-clear connector to the leader's
 // starting point proves that the lead's existing route is also
 // reachable from this squadmate. Reuse that ONE A* result per candidate.
 // Never share routes across a wall or from a distant/unknown anchor.
 // If a direct full-body link is not clear, pay for ONE cold, known
 // route from this operator to the leader. Concatenating two proven
 // player-known routes is enough to establish slot reachability; A* does
 // not need to be repeated for every candidate lane. A truly disconnected
 // member still receives independent candidate route testing below.
 const canShare=starts.map((from,index)=>index===0||
   sharedEntryRouteOrigin(from,start,
     p=>intelPassable(p,s.intel,OPERATOR_RADIUS))||
   routeWithSqueezeIntel(s.intel,from,start).length>0);
 const routeCache=new Map<string,boolean>();
 const leadRouteCache=new Map<string,boolean>();
 const leadRouteTo=(p:Pt):boolean=>{
   const key=p.x.toFixed(3)+':'+p.y.toFixed(3);
   const cached=leadRouteCache.get(key);
   if(cached!==undefined)return cached;
   const accepted=routeWithSqueezeIntel(s.intel,start,p).length>0;
   leadRouteCache.set(key,accepted);
   return accepted;
 };
 const reachable=(index:number,p:Pt):boolean=>{
   const from=starts[index];
   if(!from)return false;
   if(canShare[index])return leadRouteTo(p);
   const key=index+':'+p.x.toFixed(3)+':'+p.y.toFixed(3);
   const cached=routeCache.get(key);
   if(cached!==undefined)return cached;
   // Disconnected operators keep independent, intel-only route proof.
   const accepted=routeWithSqueezeIntel(s.intel,from,p).length>0;
   routeCache.set(key,accepted);
   return accepted;
 };
 // A squeeze is legal THROUGH the doorway, but not as a terminal
 // clearing footprint. Repair generated candidates only inside the
 // bounded original sector; preserve separate operator assignments.
 const standing=(p:Pt,index:number)=>intelPassable(p,s.intel,OPERATOR_RADIUS)&&
   pointToSegment(p,knownLeaf)>=OPERATOR_RADIUS+1&&reachable(index,p);
 const center=doorCenter(door);
 // Prefer landings clear of a nearby, known adjacent door's final open
 // leaf. The lane may become obstructed during ordinary movement even
 // when the selected entry door is the only door in the authored order.
 // Unknown geometry never takes part in planning; real clearance and
 // the existing physical alternate landing still own execution.
 const adjacentRestingLeaves=s.doors.filter(other=>other!==door&&
   d(doorCenter(other),center)<=180&&doorKnown(s.intel,other.id)&&
   (other.kind===undefined||other.kind==='hinged')).map(other=>
     doorLeafSegment({...other,openFraction:PUSHED_OPEN_LIMIT}));
 const clearRestingLeaf=(p:Pt)=>adjacentRestingLeaves.every(leaf=>
   pointToSegment(p,leaf)>=OPERATOR_RADIUS+1);
 const laneSet=(avoidRestingLeaves:boolean)=>{
  const predictsClear=(p:Pt)=>!avoidRestingLeaves||clearRestingLeaf(p);
  const candidate=entryLanes(door,start,alive.length,p=>
    predictsClear(p)&&intelPassable(p,s.intel,SQUEEZE_RADIUS),reachable);
  const corrected=candidate.length===alive.length?
    settleKnownEntryLandings(door,candidate,(p,index)=>
      predictsClear(p)&&standing(p,index)):null;
  return corrected??entryLanes(door,start,alive.length,p=>
    predictsClear(p)&&intelPassable(p,s.intel,OPERATOR_RADIUS)&&
      pointToSegment(p,knownLeaf)>=OPERATOR_RADIUS+1,reachable);
 };
 let slots=laneSet(false);
 if(slots.some(slot=>!clearRestingLeaf(slot.point))){
  const alternative=laneSet(true);
  if(alternative.length===alive.length)slots=alternative;
 }
 if(slots.length!==alive.length){
  notify(s,'SQUAD ENTRY BLOCKED · NO DISTINCT REACHABLE INTERIOR LANES');
  return false;
 }
 for(let i=0;i<alive.length;i++){
  if(!standing(slots[i].point,i)){
   notify(s,'SQUAD ENTRY BLOCKED · CHECK OPERATOR ROUTE');
   return false;
  }
 }
 const committed=atomicTeamEdit(s,alive,()=>{
  for(const a of alive)
   if(!a.plan.some(n=>n.stackDoorId===doorId)&&
     !planStack(s,a.id,doorId,undefined,formation))return false;
  if(!planSync(s,alive.map(a=>a.id)))return false;
  const lead=alive[0];
  // A leaf already ajar is a push-through problem, not another latch
  // opening assignment. The previous template forced the opener to chase
  // a moving handle while followers advanced and swept the leaf into him.
  // Retain explicit OPEN for truly closed doors and user authored actions.
  if(!door.open||(door.openFraction??0)<.08)
   if(!planDoor(s,lead.id,doorId,'open'))return false;
  for(let i=0;i<alive.length;i++){
   const a=alive[i],slot=slots[i];
   if(i>0){
    // A generated zero-duration gate is never an ordinary player WAIT.
    if(!planWait(s,a.id,.3))return false;
    const gate=a.plan.at(-1);
    if(gate?.kind!=='wait')return false;
    gate.doorId=doorId;gate.duration=0;
   }
   if(!planMove(s,a.id,slot.point))return false;
   const arrival=a.plan.at(-1);
   if(arrival?.kind!=='move'||d(arrival.p,slot.point)>.01||
     !planAim(s,a.id,'fixed',slot.look,arrival.id,'look'))return false;
   const assigned=a.plan.find(n=>n.id===arrival.id);
   if(!assigned)return false;
   assigned.entryDoorId=doorId;
  }
  return true;
 });
 if(committed)notify(s,'SQUAD ENTRY READY · DISTINCT LANES · GO TO EXECUTE');
 return committed;
}
/** Tactical WAIT: hold for the minimum interval, and continue only after
 * any visible living contact has been absent for that entire interval.
 * Legacy holdClear nodes execute identically for old plans/replays. */


/** Fire policy is persistent until changed. A waypoint can override it
 * without touching navigation or the rest of the authored plan. */
export function setFirePolicy(s:Session,id:string,policy:FirePolicy,
  nodeId?:number,point?:Pt,targetId?:string):boolean{
  const a=party(s,id);if(!a||!canEdit(s))return false;
  const node=nodeId===undefined?undefined:a.plan.find(n=>n.id===nodeId);
  if(nodeId!==undefined&&!node)return false;
  if(policy==='suppress'&&(!point||
    !Number.isFinite(point.x)||!Number.isFinite(point.y)))return false;
  if(policy==='focus'){
    const target=enemies(s).find(e=>e.id===targetId&&
      e.health>0&&isSeen(s,e));
    if(!target)return false;
  }
  const change=()=>{
    if(node){
      node.firePolicyState=policy;
      node.firePoint=point?clone(point):undefined;
      node.fireTargetId=targetId;
    }else{
      a.firePolicy=policy;a.suppressPoint=point?clone(point):null;
      a.focusTargetId=targetId??null;
    }
  };
  return edit(s,a,change);
}





/** A treatment order uses the same planning history and navigation authority. */
/** One authored order carries a downed teammate to a player-chosen point.
 * Existing tactical route and swept body collision remain authoritative. */
/** Retrieve one accessible item from a downed teammate into real kit capacity. */
export function planRecoverMedical(s:Session,id:string,patientId:string):boolean{
 const a=party(s,id),patient=s.operators.find(o=>o.id===patientId);
 if(!a||!patient||a===patient||a.side!==patient.side||
  patient.health>0||!canEdit(s)||medicalSupplyCount(patient.medicalSupplies)<1)return false;
 const cap=kitMedicalSupplies(a.equipment);
 if(!(['tourniquet','trauma-dressing','field-dressing'] as const)
  .some(item=>patient.medicalSupplies[item]>0&&a.medicalSupplies[item]<cap[item]))return false;
 if(!routeWithSqueezeIntel(s.intel,finalPoint(a),patient.p).length)return false;
 return addNode(s,id,'recover-medical',finalPoint(a),{patientId});
}
export function planCasualtyTransport(s:Session,id:string,patientId:string,
 to:Pt,mode:TransportMode='drag',waypoints:readonly Pt[]=[]):boolean{
 const a=party(s,id),friendly=s.operators.find(o=>o.id===patientId);
 const civil=s.civilians.find(c=>c.id===patientId),patient=friendly??civil;
 if(!a||!patient||patient===a||!canEdit(s))return false;
 // D15: only the designated downed CAPTURE target may cross allegiance
 // for patient transport. Same-side casualty orders retain prior rules.
 const captive=!!friendly&&friendly.side==='red'&&a.side==='blue'&&friendly.health<=0&&friendly.deathAt==null;
 if(friendly&&((friendly.side!==a.side&&!captive)||friendly.health>0||friendly.deathAt!=null||
    (friendly.surrendered&&!captive)))return false;
 if(captive&&friendly&&!liveVisibility(s,friendly.p))return false;
 if(civil&&(!civilianTransportEligible(civil,a)||
    !liveVisibility(s,civil.p)))return false;
 // A drawn transport route is ONE authored/undoable order, not separate
 // ordinary MOVE commands that would drop custody between bends.
 // Validate every segment against known geometry; never consult hidden walls.
 if(waypoints.length>24||waypoints.some(p=>!Number.isFinite(p.x)||
    !Number.isFinite(p.y)))return false;
 const route=[patient.p,...waypoints,to];
 if(!route.every((p,i)=>intelPassable(p,s.intel,5.4)&&
   (i===0||d(route[i-1],p)<1||
    !!routeWithSqueezeIntel(s.intel,route[i-1],p).length))||
   !routeWithSqueezeIntel(s.intel,finalPoint(a),patient.p).length)return false;
 return addNode(s,id,'evacuate',to,{patientId,transportMode:mode,
   transportPath:waypoints.map(p=>({...p}))});
}
/** Queue a physical pickup, without a destination. GO owns actual custody. */
export function planCasualtyPickup(s:Session,id:string,patientId:string,
 mode:TransportMode='drag',armed=false):boolean{
 const a=party(s,id),subject=s.operators.find(o=>o.id===patientId),
  civil=s.civilians.find(c=>c.id===patientId),patient=subject??civil;
 if(!a||!patient||patient===a||!canEdit(s)||a.health<=0||a.carryingId||
    a.plan.some(n=>n.kind==='evacuate')||patient.health>0||patient.deathAt!=null||patient.carriedById||
    subject&&captureVitalStatus(subject)==='deceased'||
    subject&&subject.side!==a.side&&!liveVisibility(s,subject.p)||
    civil&&!liveVisibility(s,civil.p))return false;
 if(armed&&(mode!=='drag'||!a.equipment?.secondary?.weapon))return false;
 const at=finalPoint(a);
 if(d(at,patient.p)>=34||!sweptBodyClear(at,patient.p,s.doors,5.5,sessionWorldGeometry(s)))return false;
 return addNode(s,id,'evacuate',at,{patientId,transportMode:mode,transportPickup:true,...(armed?{transportArmed:true}:{})});
}
/** Authored emergency release supersedes only this patient's transport.
 * Other subsequent planned orders remain intact and the edit is undoable. */
export function planCivilianRelease(s:Session,id:string):boolean{
 const a=party(s,id);
 if(!a||!canEdit(s))return false;
 const projected=projectedTransportPatient(a.carryingId,a.plan);
 const c=s.civilians.find(c=>c.id===projected);
 if(!c)return false;
 if(!a.carryingId)return addNode(s,id,'interact',finalPoint(a),{objectId:c.id,interaction:'release-civilian'});
 if(c.carriedById!==a.id)return false;
 return edit(s,a,()=>{
   a.plan=a.plan.filter(n=>n.kind!=='evacuate'||n.patientId!==c.id);
   a.plan.unshift({id:s.nextId++,kind:'interact',p:clone(a.p),
     objectId:c.id,interaction:'release-civilian'});
 });
}
/** Explicit, undoable GO-time release of the *currently held* downed target.
 * Never silently counts a released body as extracted or changes its side. */
export function planCaptureTransportRelease(s:Session,id:string):boolean{
  const a=party(s,id);
  if(!a||!canEdit(s))return false;
  const projected=projectedTransportPatient(a.carryingId,a.plan);
  const patient=s.operators.find(o=>o.id===projected);
  if(!patient||patient.health>0)return false;
  if(!a.carryingId)return addNode(s,id,'interact',finalPoint(a),{objectId:patient.id,interaction:'release-capture-target'});
  if(patient.carriedById!==a.id)return false;
  return edit(s,a,()=>{
    a.plan=a.plan.filter(n=>n.kind!=='evacuate'||n.patientId!==patient.id);
    a.plan.unshift({id:s.nextId++,kind:'interact',p:clone(a.p),
      objectId:patient.id,interaction:'release-capture-target'});
  });
}
export function planMedicalTreatment(s:Session,id:string,patientId:string,
 afterNodeId?:number):boolean{
 const a=party(s,id),armed=s.operators.find(o=>o.id===patientId),
  civil=s.civilians.find(c=>c.id===patientId),patient=armed??civil;
 const captive=!!a&&!!armed&&a.side==='blue'&&armed.side==='red'&&
   (armed.health<=0||armed.surrendered===true)&&captureVitalStatus(armed)!=='deceased'&&liveVisibility(s,armed.p);
 if(!a||a.health<=0||!patient||!patient.medical||patient.deathAt!=null||patient.carriedById||!canEdit(s)||
   (armed&&((!captive&&armed.side!==a.side)||captureVitalStatus(armed)==='deceased'))||
   (civil&&(a.side!=='blue'||!liveVisibility(s,civil.p)||!(civil.health<=0||civil.state==='compliant'||civil.state==='escorted'||civil.state==='wounded'))))return false;
 const wound=mostUrgentWound(patient.medical);
 if(!wound||!treatmentSupplyForWound(wound,a.medicalSupplies))return false;
 const insertion=afterNodeId===undefined?-1:
   a.plan.findIndex(n=>n.id===afterNodeId);
 if(afterNodeId!==undefined&&insertion<0)return false;
 const at=insertion>=0?a.plan[insertion].p:finalPoint(a);
 const distance=d(at,patient.p);
 if(patient!==a&&distance<=26&&!sweptBodyClear(at,patient.p,s.doors,5.5,sessionWorldGeometry(s)))return false;
 let goal=at;
 if(distance>26){
  const theta=angle(patient.p,at);
  goal={x:patient.p.x+Math.cos(theta)*21,
   y:patient.p.y+Math.sin(theta)*21};
  if(!intelPassable(goal,s.intel,5.4)||
     !routeWithSqueezeIntel(s.intel,at,goal).length)return false;
 }
 return edit(s,a,()=>{
  const orders:PlanNode[]=[];
  if(distance>26)orders.push({id:s.nextId++,kind:'move',p:clone(goal)});
  orders.push({id:s.nextId++,kind:'treat',p:clone(goal),
   patientId:patient.id,woundId:wound.id});
  if(insertion>=0)a.plan.splice(insertion+1,0,...orders);
  else a.plan.push(...orders);
 });
}


export function clearPlan(s:Session,id:string){
 const a=party(s,id);if(!a)return false;
 const codes=new Set(a.plan.filter(n=>n.kind==='sync'&&n.syncCode)
   .map(n=>n.syncCode!));
 return editRemovingSync(s,a,codes,()=>edit(s,a,()=>{
  a.plan=[];a.doorTraversal=null;
 }));
}
export function undoPlan(s:Session,id:string){
 return undoAuthoredPlan(s,id,party);
}
export function redoPlan(s:Session,id:string){
 return redoAuthoredPlan(s,id,party);
}
/** The weapon, hand and world share one magazine identity.
 * Ammo moves only at timed detach/insert events, never on animation startup. */
export function beginReload(s:Session,a:TeamActor):boolean{
  if(!hasIssuedPrimary(a.equipment)||a.groundedPrimaryId!=null||a.retentionHolstering||a.retentionTransition?.weight)return false;
  const w=WEAPONS[a.weapon];
  const capacity=insertedPrimaryCapacity(a);
  if(a.health<=0||a.reload>0||a.reserve<=0||a.magazine>=capacity)return false;
  if(a.weapon!=='shotgun'&&!a.spareMagazines.length&&!a.unifiedCarry){
    const replacement=magazineKit(a.id,a.weapon,a.reserve,capacity);
    a.spareMagazines=a.equipment?stageMagazines(replacement,a.equipment):replacement;
  }
  const mode:ReloadMode=a.weapon==='shotgun'?'shells':
    a.magazine===0?'emergency':'retention';
  const selected=a.weapon==='shotgun'?-1:a.unifiedCarry?unifiedPrimaryReloadIndex(a):chooseReloadMagazine(a.spareMagazines);
  if(mode==='shells'?a.unifiedCarry&&!Number.isFinite(unifiedShellAccess(a)):selected<0)return false;
  a.reloadMode=mode;a.reloadStartedAt=s.seconds;
  a.reloadSelectedMagazineId=selected>=0?a.spareMagazines[selected].id:null;
  const source=selected>=0?a.spareMagazines[selected]:undefined;
  a.reloadDuration=reloadTiming(w.reload,injuryReload(a.injuryStage),
    mode,capacity-a.magazine)*
    weaponHandlingModifiers(a.weaponConfiguration).manipulation*reloadSkillFactor(a.skills.handling)+
    (a.unifiedCarry?(mode==='shells'?unifiedShellAccess(a):deployedCarryLocation(a,source!.id)!.accessSeconds):reloadMagazineDelay(source));
  a.reload=a.reloadDuration;a.reloadRemoved=false;
  a.reloadInserted=false;a.reloadFromRounds=a.magazine;
  a.reloadTargetRounds=Math.min(capacity-a.magazine,a.reserve);
  a.aim=0;
  notify(s,a.name+' '+(mode==='retention'?'RETENTION RELOAD':
    mode==='shells'?'LOADING SHELLS':'EMERGENCY RELOAD'));
  battleEvent(s,'reload',a,a.p,a.name+' RELOAD');
  return true;
}
export function advanceReload(s:Session,a:TeamActor,dt:number){
 if(a.reload<=0||!a.reloadMode)return;
 const mode=a.reloadMode,old=a.reload;
 const previousMagazine=a.magazine,previousReserve=a.reserve,previousId=a.insertedMagazineId;
 a.reload=Math.max(0,a.reload-dt);
 const t=a.reloadDuration>0?1-a.reload/a.reloadDuration:1;
 if(mode==='shells'){
   const staged=Math.min(a.reloadTargetRounds,Math.max(0,
     Math.floor(Math.max(0,t-.20)/.68*a.reloadTargetRounds)));
   const inserted= a.magazine-a.reloadFromRounds;
   const requested=Math.max(0,Math.min(a.reserve,staged-inserted));
   const add=a.unifiedCarry?consumeUnifiedShells(a,requested):requested;
   if(add){
     a.magazine+=add;a.reserve-=add;
   }
 }else if(a.unifiedCarry){
   // Keep inventory atomic until insertion. An interruption before .82
   // leaves the old magazine in the gun; the pose still depicts removal.
   if(!a.reloadInserted&&t>=.82){
    const index=a.spareMagazines.findIndex(m=>m.id===a.reloadSelectedMagazineId&&m.rounds>0);
    const incoming=a.spareMagazines[index],oldId=a.insertedMagazineId,oldRounds=a.magazine;
    const retain=mode==='retention'&&oldRounds>0;
    const q=incoming?deployedCarryLocation(a,incoming.id):null;
    const next=incoming&&oldId&&q?.placement.kind==='primary-mag'?
     exchangeUnifiedPrimaryMagazine(a,incoming,retain):null;
    if(next&&q){
     a.spareMagazines.splice(index,1);
     a.reserve-=incoming.rounds;
     if(retain){
      const location=deployedCarryLocation({equipment:a.equipment,spareMagazines:a.spareMagazines,unifiedCarry:next},oldId)?.location??q.location;
      a.spareMagazines.push({id:oldId,weapon:a.weapon,rounds:oldRounds,location,
       ...(a.insertedMagazineCapacity?{capacity:a.insertedMagazineCapacity}:{})});
      a.reserve+=oldRounds;
     }
     else{
      s.dropped.push({id:s.nextEffectId++,p:clone(a.p),side:a.side,age:0,weapon:a.weapon,rounds:oldRounds,magazineId:oldId});
      if(s.dropped.length>48)s.dropped.shift();
     }
     a.unifiedCarry=next;a.magazine=incoming.rounds;a.insertedMagazineId=incoming.id;
     a.insertedMagazineCapacity=incoming.capacity;
     a.reloadRemoved=true;a.reloadInserted=true;
    }else{
     a.reload=0;a.reloadMode=null;a.reloadSelectedMagazineId=null;
     a.reloadRemoved=false;a.reloadInserted=false;
     notify(s,a.name+' RELOAD INTERRUPTED');return;
    }
   }
 }else{
   if(!a.reloadRemoved&&t>=.29){
     a.reloadRemoved=true;
     const oldRounds=a.magazine;
     a.magazine=0;
     const oldId=a.insertedMagazineId,capacity=a.insertedMagazineCapacity;
     a.insertedMagazineId='';a.insertedMagazineCapacity=undefined;
     if(mode==='retention'&&oldRounds>0){
       a.spareMagazines.push({id:oldId,weapon:a.weapon,rounds:oldRounds,...(capacity?{capacity}:{})});
        if(a.equipment)a.spareMagazines=stageMagazines(a.spareMagazines,a.equipment);
       a.reserve+=oldRounds;
     }else{
       s.dropped.push({id:s.nextEffectId++,p:clone(a.p),
         side:a.side,age:0,weapon:a.weapon,rounds:oldRounds,
         magazineId:oldId});
       if(s.dropped.length>48)s.dropped.shift();
     }
   }
   if(!a.reloadInserted&&t>=.82){
     const selected=a.spareMagazines.findIndex(m=>m.id===a.reloadSelectedMagazineId&&m.rounds>0);
      const index=selected>=0?selected:chooseReloadMagazine(a.spareMagazines);
     if(index>=0){
       const mag=a.spareMagazines.splice(index,1)[0];
       a.magazine=mag.rounds;a.reserve-=mag.rounds;
       a.insertedMagazineId=mag.id;a.insertedMagazineCapacity=mag.capacity;
     }
     a.reloadInserted=true;
   }
 }
 if(old>0&&a.reload===0){
   if(mode==='shells'){
     const missing=Math.min(a.reloadTargetRounds,
       a.reloadFromRounds+a.reloadTargetRounds-a.magazine);
     if(missing>0){const add=a.unifiedCarry?consumeUnifiedShells(a,Math.min(missing,a.reserve)):missing;a.magazine+=add;a.reserve-=add;}
   }
   a.reloadMode=null;
   a.reloadSelectedMagazineId=null;
   a.reloadInserted=true;
   notify(s,a.name+' RELOADED');
 }
 if(a.side==='blue'&&(previousMagazine!==a.magazine||previousReserve!==a.reserve||previousId!==a.insertedMagazineId))refreshCarriedBurden(a);
}
/** A tap near a jamb is aiming intent, not a demand for subpixel precision.
 * Snap only to a small, genuinely walkable/throw-reachable nearby patch. */
function throwDoorPlan(nodes:PlanNode[]){
  const full:string[]=[],peek=new Set<string>();
  for(const n of nodes)if(n.kind==='door'&&n.doorId){
    if(n.openStyle==='peek')peek.add(n.doorId);
    else if(n.method==='open'||n.method==='kick')full.push(n.doorId);
  }
  return {full,peek};
}
function projectPeeks(doors:Door[],plan:ReturnType<typeof throwDoorPlan>){
  return plan.peek.size?doors.map(d=>plan.peek.has(d.id)?
    {...d,open:true,openFraction:PEEK_FRACTION}:d):doors;
}
function snapFlashTarget(s:Session,from:Pt,target:Pt,doors:Door[],
  opened:ReturnType<typeof throwDoorPlan>):Pt|null{
  const choices:Pt[]=[target];
  for(const r of [5,9,13,17])
    for(let i=0;i<12;i++){
      const angle=i*Math.PI/6;
      choices.push({x:target.x+Math.cos(angle)*r,
        y:target.y+Math.sin(angle)*r});
    }
  // Planning and preview share the same disclosed geometry. Execution
  // remains authoritative in the timed utility order handler.
  const world=sessionWorldGeometry(s);
  const known=knownThrowGeometry(s,doors);
  const projected=projectPeeks(known.doors,opened);
  return choices.find(p=>intelPassable(p,s.intel,3.5,world)&&
    validateThrow(from,p,projected,opened.full,{walls:known.walls}).valid)??null;
}
function knownThrowGeometry(s:Session,doors:Door[]){
  const world=sessionWorldGeometry(s);
  const walls=world.walls.filter((_,i)=>s.intel.walls.has(i));
  const visibleDoors=doors.filter(d=>doorKnown(s.intel,d.id)).map(d=>{
    const remembered=s.intel.doorMemory.get(d.id)??0;
    return {...d,open:remembered>=.72,openFraction:remembered};
  });
  return {walls,doors:visibleDoors};
}
/** Two team-wide flashbangs per mission. Throwing is an authored timed order. */
export function planFlash(s:Session,id:string,target:Pt):boolean{
  return planThrowable(s,id,target,'flashbang');
}
export function planThrowable(s:Session,id:string,target:Pt,item:ThrowableItem):boolean{
  const a=party(s,id);
  if(!a||!canEdit(s))return false;
  if(availableThrowableOrders(item,s.flashRemaining,team(s),id)<=0)return false;
  const start=finalPoint(a);
  const plannedOpen=throwDoorPlan(a.plan);
  const landing=snapFlashTarget(s,start,target,s.doors,plannedOpen);
  if(!landing)return false;
  return addNode(s,id,'flash',start,{aimPoint:clone(landing),...(item==='flashbang'?{}:{utilityItem:item})});
}
/** Door-context FLASH: one undoable sequence. OPEN is inserted ahead of
 * the throw for a closed door. Preserve a peek without auto-entry. Target validation treats only this door
 * and previously planned opened doors as passable. */
export function planDoorFlash(s:Session,id:string,doorId:string,target:Pt,
  afterNodeId?:number):boolean{
  const a=party(s,id),door=s.doors.find(d=>d.id===doorId);
  if(!a||!door||!canEdit(s)||
    !doorKnown(s.intel,doorId))return false;
  if(availableFlashOrders(s.flashRemaining,team(s),id)<=0)return false;
  const index=afterNodeId===undefined?a.plan.length:
    a.plan.findIndex(n=>n.id===afterNodeId)+1;
  if(afterNodeId!==undefined&&index<=0)return false;
  const start=index>0?a.plan[index-1].p:a.p;
  const approached=doorReachable(start,door)?clone(start):knownDoorApproach(s,start,door);
  if(!approached||!intelPassable(approached,s.intel,SQUEEZE_RADIUS)||
     !routeWithSqueezeIntel(s.intel,start,approached).length)return false;
  const before=a.plan.slice(0,index);
  const opened=throwDoorPlan(before);
  const needsOpen=!opened.full.includes(doorId)&&
    !knownDoorGap(s,door)&&
    !opened.peek.has(doorId);
  const landing=snapFlashTarget(s,approached,target,s.doors,
    needsOpen?{...opened,full:[...opened.full,doorId]}:opened);
  if(!landing)return false;
  return edit(s,a,()=>{
    const added:PlanNode[]=[];
    if(needsOpen)added.push({id:s.nextId++,kind:'door',
      p:clone(approached),doorId,method:'open'});
    added.push({id:s.nextId++,kind:'flash',p:clone(approached),
      aimPoint:clone(landing)});
    a.plan.splice(index,0,...added);
  });
}
/** Dragging a flash marker changes its landing point, not the thrower's position. */
export function moveFlashTarget(s:Session,id:string,nodeId:number,p:Pt){
  const a=party(s,id);if(!a||!canEdit(s))return false;
  const candidate=a.plan.find(n=>n.id===nodeId&&n.kind==='flash');
  if(!candidate)return false;
  const index=a.plan.indexOf(candidate);
  const opened=throwDoorPlan(a.plan.slice(0,index));
  const landing=snapFlashTarget(s,candidate.p,p,s.doors,opened);
  if(!landing)return false;
  return edit(s,a,()=>{candidate.aimPoint=clone(landing);});
}
export function flashTrajectory(s:Session,a:TeamActor,node:PlanNode):ThrowPath|null{
  if(node.kind!=='flash'||!node.aimPoint)return null;
  const index=a.plan.findIndex(n=>n.id===node.id);
  const open=throwDoorPlan(a.plan.slice(0,index));
  return validateThrow(node.p,node.aimPoint,projectPeeks(s.doors,open),open.full,sessionWorldGeometry(s));
}
/** The overlay must describe the authored order, not disclose unknown
 * geometry. Never use this projection to execute or settle a utility. */
export function plannedFlashTrajectory(s:Session,a:TeamActor,node:PlanNode):ThrowPath|null{
  if(node.kind!=='flash'||!node.aimPoint)return null;
  const index=a.plan.findIndex(n=>n.id===node.id);
  const opened=throwDoorPlan(a.plan.slice(0,Math.max(0,index)));
  const known=knownThrowGeometry(s,s.doors);
  return validateThrow(node.p,node.aimPoint,projectPeeks(known.doors,opened),opened.full,{walls:known.walls});
}
function battleEvent(s:Session,kind:BattleEvent['kind'],a:TeamActor|null,p:Pt,text:string,
  meta?:BattleEvent['meta']){
  const action=criticalBattleAudioAction({kind,text,meta});
  if(action){
    const disclosed=!criticalAudioNeedsDisclosure(action)||a?.side==='blue'||liveVisibility(s,p);
    meta={...meta,audioAction:action,audioDisclosed:disclosed};
    if(disclosed)appendSemanticAudio(s,text,{action,p});
  }
  s.battleEvents.push({id:s.nextBattleId++,kind,t:s.seconds,
    actor:a?.id,p:clone(p),text,...(meta?{meta}:{})});
  if(s.battleEvents.length>500)s.battleEvents.shift();
}
export function equipWeaponChoice(s:Session,id:string,next:WeaponId):boolean{
  const a=party(s,id);if(!a||!canEdit(s)||
    !(['carbine','smg','rifle','shotgun'] as WeaponId[]).includes(next))return false;
  if(a.weapon===next)return true;
  // Unified deployments require a complete preflight refit, never a live reissue.
  if(a.unifiedCarry)return false;
  a.weapon=next;a.laserOn=false;
  if(a.weaponConfiguration)a.weaponConfiguration=changeWeaponPlatform(a.weaponConfiguration,next);
  const issue=freshMagazineIssue(a.id,next,a.weaponConfiguration);
   a.magazine=issue.magazine;a.reserve=issue.reserve;a.reload=0;a.aim=0;
   a.insertedMagazineId=issue.loadedMagazineId;a.insertedMagazineCapacity=undefined;
   a.spareMagazines=issue.magazines;
  a.reloadMode=null;a.reloadRemoved=false;a.reloadInserted=false;
  notify(s,a.name+' EQUIPPED '+WEAPONS[next].label);
  return true;
}
/** Historical cycling API retained for callers that still use it. */
export function cycleWeapon(s:Session,id:string):boolean{
  const a=party(s,id);if(!a)return false;
  const ids:WeaponId[]=['carbine','smg','rifle','shotgun'];
  return equipWeaponChoice(s,id,ids[(ids.indexOf(a.weapon)+1)%ids.length]);
}

/** Insert reload at the selected HERE/waypoint, without moving the route. */

export function reloadNow(s:Session,id:string):boolean{
  const a=party(s,id);
  if(!a||s.phase!=='running'||a.health<=0)return false;
  if(a.secondarySwitch?.active==='secondary'&&
     a.secondarySwitch.desired==='secondary'&&
     a.secondarySwitch.fraction>=1){
    if(a.secondaryReload||!a.equipment?.secondary||a.traversal||
       a.squeeze||a.carryingId||a.treatmentActive||a.pace==='run'||
       a.plan[0]?.kind==='door'||a.plan[0]?.kind==='treat')return false;
    const started=beginTimedSecondaryReload(a.equipment.secondary,0,unifiedSecondaryAccess(a),handheldSidearmReloadScale(a));
    if(!started.ok||!started.state)return false;
    a.secondaryReload=started.state;
    notify(s,a.name+' PISTOL RELOADING');
    return true;
  }
  // During any incomplete switch do NOT eject/refill the invisible rifle.
  return (a.secondarySwitch?.fraction??0)===0&&
    a.secondarySwitch?.desired!=='secondary'&&beginReload(s,a);
}



export function toggling(s:Session){
  if(s.phase==='planning'){
    // Calculate ALL participants and their earliest doorway arrivals
    // before the first motor tick, not when they crowd the doorway.
    passageSchedules.delete(s);
    ensurePassageSchedule(s);
    s.passageLeases={};
    sealPlanHistoryForExecution(s);
    s.phase='running';s.started=true;
  }else if(s.phase==='running'){s.phase='planning';s.timesPaused++;}
}
/** Commit confirmed on-site custody without advancing the simulation clock.
 * The fixed tick and explicit paused/live confirmation share one authority. */
export function completeSceneHandover(s:Session,allowPaused=false):boolean{
  if(!s.handoverRequested)return false;
  const ready=canHandOverScene(s,allowPaused);
  const blocker=ready?null:sceneHandoverBlocker(s,allowPaused);
  s.handoverRequested=false;
  if(!ready){
    notify(s,'HANDOVER UNAVAILABLE — '+(blocker??'CONTINUE OPERATION'));
    return false;
  }
  s.handoverUnresolvedThreats=s.operators.filter(a=>a.side==='red'&&a.health>0&&!a.surrendered).length;
  s.handoverCare=[...suspectHandoverCare(s.operators.filter(a=>a.side!=='red'||a.health<=0||a.surrendered)),...civilianHandoverCare(s.civilians)];
  s.handoverCompleted=true;s.mission='done';s.phase='won';
  s.report=['OPERATION COMPLETE','SCENE HANDED OVER','SUPPORT ASSUMES RESPONSIBILITY',
    ...(s.handoverUnresolvedThreats?['INCOMPLETE SCENE SECURITY · '+s.handoverUnresolvedThreats+' UNRESOLVED THREAT(S)']:[])];
  notify(s,'SCENE HANDED OVER — OPERATION COMPLETE');
  battleEvent(s,'objective',null,s.scenario.objective,'SCENE HANDED OVER');
  return true;
}
function appendSemanticAudio(s:Session,event:string,detail?:import('./breach-audio-event-cues.ts').AudioEventDetail){
  // Each emission is a distinct sound opportunity, even when the display
  // text is identical to the preceding narrative entry. Keep memory bounded.
  s.semanticAudioEvents.push({id:s.nextSemanticAudioId++,t:s.seconds,text:event,
    ...(detail?{detail:{...detail,...(detail.p?{p:clone(detail.p)}:{})}}:{})});
  if(s.semanticAudioEvents.length>96)s.semanticAudioEvents.shift();
}
export function notify(s:Session,event:string,detail?:import('./breach-audio-event-cues.ts').AudioEventDetail){
  appendSemanticAudio(s,event,detail);
  if(s.events.at(-1)===event)return;
  s.events.push(event);if(s.events.length>12)s.events.shift();
}
function hear(s:Session,p:Pt,radius:number,kind:string){
  // The motor, firing and warning paths pass the actual actor position.
  // Reference identity is intentional: a nearby unrelated actor cannot
  // lend its disclosure to a noise originating from environmental geometry.
  const source=s.operators.find(a=>a.p===p);
  const actorNoise=kind==='footstep'||kind==='warning'||kind==='gunshot';
  const disclosed=source?
    source.side==='blue'||team(s).some(observer=>inSight(observer,source,s)):
    !actorNoise&&team(s).some(observer=>observerPointVisible(s,observer,p));
  const visual=disclosed?{
    friendly:source?.side==='blue',
    ...(source&&kind==='warning'?{heading:source.heading}:{}),
    ...(source&&kind==='footstep'?{movement:source.posture==='crouch'?'crouch' as const:source.pace}:{}),
  }:undefined;
  s.noise.push({id:s.nextNoiseId++,p:clone(p),radius,time:s.seconds,kind,...(visual?{visual}:{})});
  if(s.noise.length>22)s.noise.shift();
}
/** Far-ground sight history remains observer-owned and session-bounded. */
const farGroundSeen=new WeakMap<Session,Map<string,Set<string>>>();
export function lastKnown(s:Session,id:string){
  return s.known.get(id)??null;
}
function observe(s:Session){
  observeActorContactEvidence(s,inSight);
  // This phase records only evidence and notifications, not roster changes.
  // Keep the source order and live actor references; avoid repeated filters.
  const friendlies=team(s);
  const hostiles=enemies(s);
  const updateGround=s.intelObservedAt<0||
    s.seconds-s.intelObservedAt>=.14;
  if(updateGround){
    observeIntel(s.intel,s.site,s.doors,p=>liveVisibility(s,p),
      sessionWorldGeometry(s),s.seconds);
    s.intelObservedAt=s.seconds;
    // For an actual rescue person, distinguish the ORIGINAL briefing spot
    // from their last genuinely observed location. A fleeing subject can
    // leave the known room; never discover them by staring at the empty
    // spawn point, nor track them through walls or from full-view intel.
    // Only the 140ms authoritative observation tick may update the known
    // mission marker. Replay snapshots already record scenario.objective,
    // so historical markers inherit the correct time-specific evidence.
    const rescueSubject=s.missionType==='rescue'?
      s.civilians.find(c=>c.rescueTarget):undefined;
    const actualObjective=rescueSubject?.p??s.scenario.objective;
    // Optional evidence is only discovered by genuine team observation;
    // full-view architecture never pre-reveals its location.
    if(s.optionalIntel.length)observeOptionalIntel(s.optionalIntel,p=>
      friendlies.some(a=>observerPointVisible(s,a,p)));
    if(s.objectiveIntel){
      const observed=friendlies.some(a=>
        observerPointVisible(s,a,actualObjective));
      if(observed&&rescueSubject)
        s.scenario.objective=clone(actualObjective);
      if(!s.objectiveIntel.discovered)discoverObjective(s,observed);
      if(observed&&s.primaryIntel&&s.mission==='secure')s.primaryIntel.discovered=true;
    }
  }
  // Site knowledge persists, current knowledge does not. Sight has geometry,
  // distance and facing: invisible opponents never leak through the UI.
  for(const blue of friendlies){
    if(blue.health<=0)continue;
    // Remember every small patch actually seen, including areas that
    // fall between the old 40-unit sample points when pieing a room.
    // Do this at an intel cadence, not on every 60 Hz sim tick.
    if(updateGround){
      const beforeGroundSize=s.seenGround.size;
      const sight=groundView(blue.p.x,blue.p.y,blue.heading);
      const lowBlocks=blue.posture==='crouch'||effectiveEyeHeight(blue)<25;
      const groundClear=(p:Pt)=>!smokeObscures(s.smokeRegions,blue.p,p)&&
        unobstructed(blue.p,p,s,lowBlocks);
      const bounds=s.site?.bounds??{minX:0,minY:0,maxX:W,maxY:H};
      // Preserve the exact historical ordering of fine and micro samples,
      // and keep occlusion / memory mutation in authoritative simulation.
      forEachGroundSightCandidate(sight,bounds,20,(col,row,p)=>{
        if(!groundClear(p))return;
        const fine='fine:'+col+','+row;
        s.seenGround.add(fine);
        notePersonalGround(s,blue.id,s.seconds,fine);
        const coarse=Math.floor(p.x/40)+','+Math.floor(p.y/40);
        s.seenGround.add(coarse);
        notePersonalGround(s,blue.id,s.seconds,coarse);
      });
      forEachGroundSightCandidate(sight,bounds,10,(col,row,p)=>{
        if(!groundClear(p))return;
        const micro=microKeyAt(col,row);
        s.seenGround.add(micro);
        notePersonalGround(s,blue.id,s.seconds,micro);
      });
      // Distant terrain is observed at the same 20-unit spatial accuracy,
      // but only 1/16 of far cells receive a physical LOS query per
      // simulation observation. The buckets rotate deterministically;
      // 10-unit micro scanning remains confined to the original near ring.
      // Actor-specific journals never borrow the first teammate's memory.
      const farReach=sightRangeForSite(s.site);
      if(farReach>NEAR_FINE_SIGHT_RANGE){
        let personal=farGroundSeen.get(s);
        if(!personal){personal=new Map();farGroundSeen.set(s,personal);}
        let viewed=personal.get(blue.id);
        if(!viewed){viewed=new Set();personal.set(blue.id,viewed);}
        const farView=groundView(blue.p.x,blue.p.y,blue.heading,farReach);
        const bucket=Math.floor(s.seconds*7)&15;
        forEachGroundSightCandidate(farView,bounds,20,(col,row,p)=>{
          const dx=p.x-blue.p.x,dy=p.y-blue.p.y;
          if(dx*dx+dy*dy<=NEAR_FINE_SIGHT_RANGE**2)return;
          const fine='fine:'+col+','+row;
          if(viewed.has(fine))return;
          if(!groundClear(p))return;
          viewed.add(fine);s.seenGround.add(fine);
          notePersonalGround(s,blue.id,s.seconds,fine);
          const coarse=Math.floor(p.x/40)+','+Math.floor(p.y/40);
          s.seenGround.add(coarse);
          notePersonalGround(s,blue.id,s.seconds,coarse);
        },bucket);
      }
      if(s.seenGround.size!==beforeGroundSize)s.seenGroundRevision++;
    }
    for(const e of hostiles){
      if(inSight(blue,e,s)){
        const old=s.known.get(e.id);
        if(!old||s.seconds-old.at>.20){
          notify(s,'CONTACT '+e.name);
          battleEvent(s,'intel',blue,blue.p,blue.name+' SPOTTED '+e.name,
            {action:'spot',targetId:e.id});
        }
        s.known.set(e.id,{p:clone(e.p),at:s.seconds,status:'seen'});
        s.spotted.add(e.id);e.lastSpotted=clone(e.p);
      }
    }
  }
}
/** All physical locomotion now shares one fixed-tick motor coordinator.
 * This is deliberately the sole simulation-side port for noises, events,
 * route cache and passage schedule. No rendered frame owns movement. */
const motorHooks:ActorMotorHooks={
 notify,hear,battleEvent,cachedEnemyRoute,knownShoveCrossing,ensurePassageSchedule
};
function approach(a:TeamActor,p:Pt,dt:number,s:Session,speedScale=1,
 profile?:((section:string,elapsedMs:number)=>void)){
 return advanceActorMotor(a,p,dt,s,motorHooks,speedScale,profile);
}
/** Authoritative 60 Hz session keeps the clock, gameplay side effects and
 * stable navigation/visibility services; order handlers own execution.
 * Create once: no per-frame callback allocations or second state machine. */
const runOrders=createOrderExecutor({
 approach,
 advanceTraversal:(a,s,dt)=>advanceMotorTraversal(a,s,dt,motorHooks),
 notify,hear,battleEvent,inSight,liveVisibility,pairedLeaves,
 movePhysicalProp,beginReload
});
/** Single enemy decision port; execution continues on the existing 60 Hz clock. */
/** Shared physical combat authority for both players and enemy AI. */
const runCombat=createCombatFiringPipeline({
 team,enemies,inSight,isSeen,isDetected,personDetected,liveVisibility,unobstructed,
 beginReload,advanceReload,notify,hear,battleEvent
});
const runEnemyAi=createEnemyDecisionController({
 approach,cachedEnemyRoute,
 requestClearFireStep:runCombat.requestClearFireStep,inSight,
 enemies,hear,battleEvent
});
function mission(s:Session,dt:number){
  // The equipment range is an intentionally open-ended live simulation.
  // It cannot accidentally complete a Campaign mission or generate a debrief.
  if(s.site?.training){advanceTrainingTrial(s);return;}
  const latePhase=advanceLatePhase(s);
  if(latePhase){
    const message=latePhase==='priority-expired'?'PRIORITY WINDOW CLOSED — EXIT STILL AVAILABLE':
      latePhase==='interrupted'?'LOCAL POWER INTERRUPTED':'LOCAL POWER RESTORED';
    notify(s,message);
    battleEvent(s,'interaction',null,s.scenario.extract,message,{objectId:latePhase==='priority-expired'?'late-phase-priority':'late-phase-power'});
  }
  for(const {patient,carrier} of commitTransportExtractions(s)){
    const message=patient.name+' EXTRACTED';
    notify(s,message);
    battleEvent(s,'objective',patient.side==='blue'?patient:carrier,patient.p,message,{
      action:patient.side==='blue'?'individual-extraction':'suspect-extracted',
      targetId:patient.id,contributorId:carrier.id});
  }
  for(const {patient,carrier} of commitEscortedSuspectExtractions(s)){
    notify(s,patient.name+' EXTRACTED — SUPPORT RECEIVED');
    battleEvent(s,'objective',carrier,patient.p,patient.name+' EXTRACTED',{
      action:'suspect-extracted',targetId:patient.id,contributorId:carrier.id});
  }
  for(const person of commitCivilianExtractions(s)){
    notify(s,person.rescueTarget&&s.squadExtractionRequired?
      'RESCUE PERSON EXTRACTED — ACCOUNT FOR SQUAD':'CIVILIAN EXTRACTED — SUPPORT RECEIVED');
    battleEvent(s,'objective',null,person.p,'CIVILIAN EXTRACTED',{targetId:person.id,
      ...(person.rescueTarget?{objectId:'rescue'}:{})});
  }
  if(s.pendingExtractionIds?.length){
    const departed=commitIndividualExtractions(s);
    for(const member of departed){
      notify(s,member.name+' EXTRACTED FROM THE OPERATION');
      battleEvent(s,'objective',member,member.p,
        member.name+' EXTRACTED',
        {action:'individual-extraction',contributorId:member.id});
    }
  }
  for(const item of s.optionalIntel)updateEvidenceSupport(item,s.coverState);
  if(s.primaryIntel&&s.mission==='secure'&&updateEvidenceSupport(s.primaryIntel,s.coverState))
    s.scenario.objective=clone(s.primaryIntel.p);
  if(s.optionalIntel.length){
    // Legacy authored gathers remain timed; automatic gathers use a short
    // support-hand reach and the same physical custody authority.
    if(s.intelGather?.automatic){
      const finder=team(s).find(a=>a.id===s.intelGather?.operatorId);
      if(!finder||!evidenceHandAvailable(finder,s.intelGather.itemId))s.intelGather=null;
    }
    if(s.intelGather){
      const finder=team(s).find(a=>a.id===s.intelGather?.operatorId);
      const item=s.optionalIntel.find(i=>i.id===s.intelGather?.itemId);
      if(!finder||!item||!evidencePickupContact(s,finder,item))s.intelGather=null;
    }
    const timed=advanceOptionalIntel(s,dt,(from,_to,item,reach)=>
      evidenceReach(s,from,item,reach));
    // Begin a brief automatic reach without requiring a manual pickup order.
    // The item remains in the world until the reach clock completes.
    if(!s.intelGather&&!timed){
      for(const finder of team(s)){
        if(!evidenceHandAvailable(finder)||s.primaryIntelReach?.actorId===finder.id)continue;
        const item=s.optionalIntel.find(i=>i.discovered&&i.collectedBy===null&&evidenceReach(s,finder.p,i,31)&&i.id!==s.primaryIntelReach?.itemId);
        if(!item)continue;
        evidencePickupContact(s,finder,item);
        s.intelGather={itemId:item.id,operatorId:finder.id,elapsed:0,automatic:true};break;
      }
    }
    for(const gathered of [timed])if(gathered){
      const finder=team(s).find(a=>a.id===gathered.collectedBy);
      if(finder){
        evidencePickupContact(s,finder,gathered);
        notify(s,'INTEL RECOVERED · '+finder.name);
        battleEvent(s,'intel',finder,gathered.p,'OPTIONAL INTELLIGENCE COLLECTED',
          {action:'optional-intel-recovered',objectId:gathered.id,
           contributorId:finder.id});
      }
    }
  }
  // Intel is an actual carried mission item. An incapacitated courier
  // drops it at their final observed location for another operator to
  // recover; a different teammate cannot magically extract it.
  if(s.missionType==='intel'&&s.mission==='extract'&&s.intelCarrierId&&!s.primaryIntelDelivered){
    const courier=deployedTeam(s).find(a=>a.id===s.intelCarrierId);
    if(!courier||courier.health<=0){
      if(courier)s.scenario.objective=clone(courier.p);
      s.intelCarrierId=null;s.mission='secure';s.holdTime=0;
      if(s.primaryIntel){
        s.primaryIntel.p=clone(s.scenario.objective);
        delete s.primaryIntel.surface;
        s.primaryIntel.collectedBy=null;s.primaryIntel.discovered=true;
      }
      notify(s,'INTEL DROPPED — RECOVER AT CASUALTY');
      battleEvent(s,'objective',courier??null,s.scenario.objective,
        'INTEL DROPPED');
    }
  }
  const rescuePerson=s.civilians.find(c=>c.rescueTarget);
  if(s.rescue&&rescuePerson){
    s.rescue.p=clone(rescuePerson.p);
  }
  // Every explicitly assigned civilian escort uses the same physical motor.
  for(const person of s.civilians){
    if(person.directedMovement&&person.state==='escorted'&&person.health>0&&!person.carriedById){
      const command=person.directedMovement;
      if(command.kind==='evacuate'?pointInExtraction(person.p,s.scenario.extract):d(person.p,command.destination)<=12){
        person.directedMovement=undefined;setCivilianState(person,'compliant',s.seconds);
        notify(s,command.kind==='approach'?'PERSON ARRIVED — HOLDING':'PERSON AT EXIT');
      }else if(s.seconds-person.lastEscortRouteAt>=.55){
        // A frightened person will not independently evacuate yet. Don't
        // continually search paths we know they won't use.
        const tooAfraid=civilianDirectedWaitReason(person,command.kind,true)==='fear';
        const path=tooAfraid?[]:cachedEnemyRoute(s,person.p,command.destination,true);
        // Only proceed across physically clear, previously observed ground.
        const known=(p:Pt)=>s.seenGround.has(microKeyAt(Math.floor(p.x/10),Math.floor(p.y/10)))||
          s.seenGround.has('fine:'+Math.floor(p.x/20)+','+Math.floor(p.y/20))||
          liveVisibility(s,p)||pointInExtraction(p,s.scenario.extract);
        const safe=safeCivilianRoutePrefix(person.p,path,known,(from,to)=>sweptBodyClear(from,to,s.doors,OPERATOR_RADIUS,sessionWorldGeometry(s)));
        const meaningful=safe.length>0&&d(person.p,safe.at(-1)!)>2;
        const waitReason=civilianDirectedWaitReason(person,command.kind,meaningful);
        if(waitReason){
          person.nav=[];person.goal=null;person.velocity=0;
          // Notify on a genuine change, not every bounded retry.
          if(!command.waiting||command.waitingReason!==waitReason)
            notify(s,waitReason==='fear'?'PERSON TOO FRIGHTENED — REASSURE OR ESCORT':
              'PERSON WAITING — SAFE ROUTE UNAVAILABLE');
          command.waiting=true;command.waitingReason=waitReason;person.lastEscortRouteAt=s.seconds+.65;
        }else{
          if(command.waiting)notify(s,'PERSON RESUMING MOVEMENT');
          command.waiting=false;delete command.waitingReason;
          person.nav=safe.filter(point=>d(point,person.p)>.1).map(clone);
          person.goal=clone(safe.at(-1)!);person.lastEscortRouteAt=s.seconds;
        }
      }
      continue;
    }
    if(!person.following||person.state!=='escorted'||person.health<=0||person.carriedById)continue;
    const escort=team(s).find(a=>a.id===person.following&&a.health>0)??null;
    if(rescueEscortSeparated(person,escort)){
      person.following=null;person.goal=null;person.nav=[];
      setCivilianState(person,'compliant',s.seconds);
      notify(s,'ESCORT SEPARATED — RETURN TO PERSON');continue;
    }
    if(escort&&s.seconds-person.lastEscortRouteAt>=.55){
      const desired=rescueFollowGoal(escort,person);
      const path=cachedEnemyRoute(s,person.p,desired,true);
      const next=path.find(p=>d(p,person.p)>10);
      person.goal=next&&sweptBodyClear(person.p,next,s.doors,OPERATOR_RADIUS,sessionWorldGeometry(s))?clone(next):null;
      person.lastEscortRouteAt=s.seconds;
    }
  }
  if(s.rescue&&rescuePerson){s.rescue.following=rescuePerson.following;s.rescue.p=clone(rescuePerson.p);}
  if(s.rescue&&s.mission==='extract'&&!rescuePerson&&!s.extractedCivilians?.some(c=>c.rescueTarget)){
    // Legacy rescue compatibility: no duplicate real civilian exists.
    const prior=s.rescue.following;
    const escort=team(s).find(a=>a.id===prior&&a.health>0);
    if(prior&&escort){
      s.rescue=advanceRescueEscort(s.rescue,escort.p,dt,
        (from,to)=>sweptBodyClear(from,to,s.doors,5.5,sessionWorldGeometry(s)));
      if(!s.rescue.following)notify(s,'ESCORT SEPARATED — RETURN TO PERSON');
    }else if(prior){
      s.rescue={...s.rescue,following:null,trail:[]};
      notify(s,'ESCORT DOWN — PERSON WAITING');
    }
    if(!s.rescue.following){
      const rescuer=team(s).find(a=>a.health>0&&
        near(a.p,s.rescue!.p,26)&&
        sweptBodyClear(a.p,s.rescue!.p,s.doors,5.5,sessionWorldGeometry(s)));
      if(rescuer){
        s.rescue={...s.rescue,following:rescuer.id,
          trail:[clone(s.rescue.p),clone(rescuer.p)]};
        notify(s,'PERSON JOINED '+rescuer.name);
      }
    }
  }
  if(team(s).every(a=>a.health<=0)&&!canConcludeWithdrawal(s)){
    s.phase='lost';
    const safe=s.extractedOperators?.length??0;
    s.report=['OPERATION FAILED',safe?
      'REMAINING SQUAD LOST · '+safe+' ALREADY EXTRACTED':
      'ALL OPERATORS LOST'];return;
  }
  const capturePerson=s.missionType==='capture'&&s.captureTarget?
    enemies(s).find(a=>a.id===s.captureTarget):undefined;
  const captured=!!capturePerson&&captureTargetResolved(capturePerson);
  // A fatality is not a "secured living captive". Discover it through
  // actual proximity/sight or a previously secured physical prisoner,
  // rather than leaking an off-screen death through the fog.
  if(capturePerson&&captureVitalStatus(capturePerson)==='deceased'&&
     (s.captureSecured||team(s).some(a=>a.health>0&&
       near(a.p,capturePerson.p,38)&&
       sweptBodyClear(a.p,capturePerson.p,s.doors,5.5,
          sessionWorldGeometry(s))&&liveVisibility(s,capturePerson.p)))){
    s.phase='lost';s.report=['OPERATION FAILED','CAPTURE TARGET DECEASED'];
    notify(s,'CAPTURE FAILED — TARGET DECEASED');
    battleEvent(s,'interaction',null,capturePerson.p,
      'CAPTURE TARGET DECEASED',{action:'capture-target-deceased',
       targetId:capturePerson.id});
    return;
  }
  const directOperationsObjective=s.squadExtractionRequired&&!s.missingRecoveryTargetId&&
    (s.missionType==='intel'||s.missionType==='rescue'||s.missionType==='hold');
  const directHandoverObjective=s.manualCloseout&&s.missionType!=='clear'&&!s.missingRecoveryTargetId;
  if(s.mission==='clear'&&(s.missionType==='capture'?captured:
     directOperationsObjective||directHandoverObjective||enemies(s).every(a=>!activeCombatant(a)))){
    s.mission='secure';
    if(captured){
      const target=enemies(s).find(a=>a.id===s.captureTarget);
      if(target)s.scenario.objective=clone(target.p);
    }
    if(!directOperationsObjective){
      notify(s,s.missionType==='capture'?'TARGET NEUTRALIZED — SECURE':
        'CLEAR — SECURE OBJECTIVE');
      battleEvent(s,'objective',null,s.scenario.objective,'HOSTILES SECURED');
    }
  }
  // Wall-adjacent proximity alone does not permit a remote interaction.
  const objectivePoint=rescuePerson?rescuePerson.p:
    s.missionType==='capture'&&capturePerson?capturePerson.p:
    s.scenario.objective;
  const holdBounds=s.missionType==='hold'?holdObjectiveBounds(s.site,objectivePoint):null;
  const atObjective=team(s).filter(a=>a.health>0&&
    (holdBounds?inHoldObjectiveBounds(a.p,holdBounds):
      s.missionType==='intel'&&s.primaryIntel?evidenceReach(s,a.p,s.primaryIntel,36):
      near(a.p,objectivePoint,36)&&
      sweptBodyClear(a.p,objectivePoint,s.doors,4,sessionWorldGeometry(s))));
  const objectiveReached=atObjective.length>0;
  if(!objectiveReached||s.mission!=='secure')s.primaryIntelReach=undefined;
  if(s.mission==='secure'&&objectiveReached&&
     (s.missionType!=='rescue'||!rescuePerson||
      (rescuePerson.state==='compliant'||rescuePerson.state==='escorted'||!!rescuePerson.carriedById))){
    if(s.missionType==='hold'){
      // A contested position is not secured merely by standing on its
      // marker. Nearby active defenders arrest the actual hold clock.
      const contested=enemies(s).some(e=>activeCombatant(e)&&
        (s.squadExtractionRequired&&holdBounds?inHoldObjectiveBounds(e.p,holdBounds):
          near(e.p,s.scenario.objective,74)));
      if(contested){
        s.holdTime=Math.max(0,s.holdTime-dt*.6);
        return;
      }
      s.holdTime+=dt;
      if(s.holdTime<HOLD_OBJECTIVE_SECONDS)return;
    }
    if(s.missionType==='intel'){
      // The physical cache stays visible until the support-hand reach completes.
      const itemId=s.primaryIntel?.id;
      const available=(a:TeamActor)=>evidenceHandAvailable(a,itemId)&&
        (!s.primaryIntel||evidenceReach(s,a.p,s.primaryIntel));
      const collector=atObjective.find(a=>available(a)&&a.id===s.primaryIntelReach?.actorId)??atObjective.find(available);
      if(!collector){s.primaryIntelReach=undefined;return;}
      if(s.primaryIntel){
        const prior=s.primaryIntelReach;
        if(!prior||prior.actorId!==collector.id||prior.itemId!==s.primaryIntel.id){
          if(s.intelGather?.automatic&&s.intelGather.operatorId===collector.id)s.intelGather=null;
          if(!evidencePickupContact(s,collector,s.primaryIntel))return;
          s.primaryIntelReach={actorId:collector.id,itemId:s.primaryIntel.id,startedAt:s.seconds};return;
        }
        if(s.seconds-prior.startedAt<.24)return;
        s.primaryIntel.collectedBy=collector.id;s.primaryIntel.collectedAt=s.seconds;
        s.primaryIntelReach=undefined;
      }
      s.intelCarrierId=collector.id;
    }
    if(s.missionType==='capture'){
      const target=capturePerson;
      if(!target||!captureTargetResolved(target))return;
      const clinical=captureVitalStatus(target);
      if(clinical==='deceased'){
        s.phase='lost';s.report=['OPERATION FAILED','CAPTURE TARGET DECEASED'];
        notify(s,'CAPTURE FAILED — TARGET DECEASED');return;
      }
      if(clinical==='unverified'){
        // A historical body with no down evidence needs an actual
        // on-site contact assessment, not an invented living outcome.
        s.holdTime+=dt;
        if(s.holdTime<CAPTURE_VITAL_CHECK_SECONDS)return;
        recordActualDown(target,s.seconds);
        notify(s,'TARGET VITALS VERIFIED — INCAPACITATED');
        battleEvent(s,'interaction',atObjective[0]!,target.p,
          'TARGET VITALS VERIFIED',{action:'capture-vitals-checked',
            targetId:target.id,contributorId:atObjective[0]!.id});
      }
      // A living submitted target cannot be counted as arrested through mere
      // physical proximity. A genuine GO-time restraint must be completed.
      // Existing downed-target missions keep their historical secure behavior.
      if(target.health>0&&target.surrendered&&target.restrained!==true)return;
      s.captureSecured=true;
    }
    s.mission='extract';
    armLatePhase(s);
    if(s.latePhaseBeat?.kind==='priority')
      battleEvent(s,'objective',null,s.scenario.extract,'PRIORITY DEPARTURE WINDOW OPEN',
        {objectId:'late-phase-priority'});
    if(s.rescue){
      if(rescuePerson){
        // SECURE reveals a real person; only a queued FOLLOW command
        // grants their cooperation for the extraction.
        s.rescue={...s.rescue,p:clone(rescuePerson.p),
          following:rescuePerson.following,trail:[]};
      }else{
        const escort=atObjective.sort((a,b)=>
          d(a.p,s.rescue!.p)-d(b.p,s.rescue!.p))[0];
        s.rescue={...s.rescue,following:escort?.id??null,
          trail:escort?[clone(s.rescue.p),clone(escort.p)]:[]};
      }
    }
    const verb=s.missionType==='rescue'?'PERSON FOUND':
      s.missionType==='hold'?'POSITION HELD':
      s.missionType==='intel'?'DOCUMENTS RECOVERED':
      s.missionType==='capture'?'TARGET SECURED':'OBJECTIVE SECURED';
    notify(s,verb+(s.manualCloseout&&!s.missingRecoveryTargetId?' — CONTINUE OR HAND OVER SCENE':
      s.squadExtractionRequired&&s.missionType==='rescue'?' — ESCORT OR TRANSPORT TO EXIT':' — EXTRACT'));
    battleEvent(s,'objective',null,s.scenario.objective,verb,
      {action:'objective-secure',objectId:s.missionType,
       contributorId:s.missionType==='intel'?s.intelCarrierId??undefined:atObjective[0]?.id});
  }else if(s.missionType==='capture'&&s.mission==='secure'){
    // The full 0.9-second vital check requires uninterrupted contact.
    s.holdTime=0;
  }else if((s.missionType==='hold'||s.missionType==='intel')&&
    s.mission==='secure'){
    s.holdTime=Math.max(0,s.holdTime-dt*.6);
  }
  // Dispatch support takes custody on site only after the authored objective
  // and actual scene security. Special missing-person recovery still requires transport.
  if(s.handoverRequested&&completeSceneHandover(s))return;
  // Match each rescue person with the real owner of their current custody.
  const validRescueCustody=(a:TeamActor)=>!s.rescue||s.extractedCivilians?.some(c=>c.rescueTarget)||
    (rescuePerson?
      (rescuePerson.deathAt==null&&((rescuePerson.following===a.id&&s.rescue.following===a.id)||
        (rescuePerson.carriedById===a.id&&a.carryingId===rescuePerson.id))&&
        pointInExtraction(rescuePerson.p,s.scenario.extract)):
      s.rescue.following===a.id&&pointInExtraction(s.rescue.p,s.scenario.extract));
  // D15.5: a living captive must physically reach extraction, not remain
  // at the arrest point while an unrelated operator touches the exit.
  // Unconscious/legacy capture still requires a separate D15 transport gate;
  // do not invent movement for an injured downed actor in this phase.
  const validLivingCaptureExtraction=(a:TeamActor)=>{
    if(s.missionType!=='capture')return true;
    const prisoner=enemies(s).find(e=>e.id===s.captureTarget);
    if(!prisoner||!pointInExtraction(prisoner.p,s.scenario.extract))return false;
    const atBody=near(a.p,prisoner.p,28)&&
      sweptBodyClear(a.p,prisoner.p,s.doors,5.5,sessionWorldGeometry(s));
    // Physically downed bodies follow the existing real carrier or must be
    // recovered in direct contact at extraction; never remote objective wins.
    if(prisoner.health<=0)return livingCaptureStatus(
      captureVitalStatus(prisoner))&&
      ((prisoner.carriedById===a.id&&
      a.carryingId===prisoner.id)||atBody);
    return prisoner.surrendered&&prisoner.restrained===true&&
      (prisoner.escortLeaderId===a.id||atBody);
  };
  if(s.squadExtractionRequired){
    const atExit=team(s).filter(a=>a.health>0&&!a.surrendered&&pointInExtraction(a.p,s.scenario.extract));
    // Hand custody to support at the actual exit, so a later rescue attempt
    // cannot undo a delivered objective or force its escort to stay at the gate.
    if(s.mission==='extract'&&capturePerson&&atExit.some(validLivingCaptureExtraction)){
      const carrier=atExit.find(a=>a.carryingId===capturePerson.id&&capturePerson.carriedById===a.id);
      if(carrier)releaseTransport(carrier,capturePerson);
      capturePerson.escortLeaderId=null;capturePerson.escortGoal=null;capturePerson.escortApproachPoint=null;
      capturePerson.plan=[];capturePerson.path=[];capturePerson.nav=[];capturePerson.velocity=0;
      if(s.passageLeases)delete s.passageLeases[capturePerson.id];
      (s.extractedSuspects??(s.extractedSuspects=[])).push(capturePerson);
      const index=s.operators.indexOf(capturePerson);
      if(index>=0)s.operators.splice(index,1);
      notify(s,'CAPTIVE EXTRACTED — ACCOUNT FOR SQUAD');
      battleEvent(s,'objective',carrier??null,capturePerson.p,'CAPTIVE EXTRACTED',
        {action:'suspect-extracted',objectId:'capture',targetId:capturePerson.id,contributorId:carrier?.id});
    }
    if(s.mission==='extract'&&s.missionType==='intel'&&!s.primaryIntelDelivered){
      const courier=atExit.find(a=>a.id===s.intelCarrierId)??s.extractedOperators?.find(a=>a.id===s.intelCarrierId&&a.health>0);
      if(courier){
        s.primaryIntelDelivered=true;
        notify(s,'INTEL EXTRACTED — ACCOUNT FOR SQUAD');
        battleEvent(s,'objective',courier,s.scenario.extract,'INTEL EXTRACTED',
          {objectId:'intel',contributorId:courier.id});
      }
    }
    const delivered=s.mission==='extract'&&(
      s.missionType==='intel'?s.primaryIntelDelivered:
      s.missionType==='capture'?s.extractedSuspects?.some(a=>a.id===s.captureTarget):
      s.missionType==='rescue'?s.extractedCivilians?.some(c=>c.rescueTarget)||
        (!!s.rescue&&!rescuePerson&&!s.missingRecoveryTargetId&&atExit.some(validRescueCustody)):true);
    if(operationsDepartureReady(s)){
      if(delivered){
        const missing=deriveOperationOutcome(s).leftBehindOperatorIds.length;
        s.mission='done';s.phase='won';
        s.report=['OPERATION COMPLETE',s.missionType.toUpperCase(),
          missing?missing+' OPERATOR'+(missing===1?'':'S')+' LEFT BEHIND · MIA':'EXTRACTION COMPLETE'];
        notify(s,'MISSION COMPLETE');
        battleEvent(s,'objective',null,s.scenario.extract,'MISSION COMPLETE');
      }else if(s.withdrawalRequested)completeWithdrawal(s);
    }
    return;
  }
  // A physically departed primary-intel courier still owns the dossier.
  // Once all remaining mobile operators have evacuated, this is a real
  // objective success, not an arbitrary failure because the courier no
  // longer exists in the live motor array.
  if(s.mission==='extract'&&s.missionType==='intel'&&
    s.extractedOperators?.some(a=>a.id===s.intelCarrierId&&a.health>0)&&
    canConcludeWithdrawal(s)){
    s.mission='done';s.phase='won';
    s.report=['OPERATION COMPLETE','INTEL COURIER EXTRACTED',
      'REMAINING SQUAD ACCOUNTED FOR'];
    notify(s,'INTELLIGENCE SECURED — EXTRACTION COMPLETE');
    battleEvent(s,'objective',null,s.scenario.extract,'MISSION COMPLETE');
    return;
  }
  // If every living participant has individually evacuated, basic clear/
  // hold objectives have genuinely secured their exit without leaving an
  // actor behind to touch the zone a second time.
  if(s.mission==='extract'&&
    (s.missionType==='clear'||s.missionType==='hold'||
      s.missionType==='rescue'&&s.extractedCivilians?.some(c=>c.rescueTarget))&&
    !team(s).some(a=>a.health>0)&&
    (s.extractedOperators?.length??0)>0&&canConcludeWithdrawal(s)){
    s.mission='done';s.phase='won';
    s.report=['OPERATION COMPLETE','SQUAD EXTRACTED',
      'PRIMARY OBJECTIVE SECURED'];
    notify(s,'SQUAD EXTRACTION COMPLETE');
    battleEvent(s,'objective',null,s.scenario.extract,'MISSION COMPLETE');
    return;
  }
  if(s.mission==='extract'&&
    operationExitAuthorized(s)&&
    team(s).some(a=>a.health>0&&
    pointInExtraction(a.p,s.scenario.extract)&&
    !(a.carryingId&&
      s.operators.some(p=>p.id===a.carryingId&&p.id!==s.captureTarget))&&
    validLivingCaptureExtraction(a)&&
    (s.missionType!=='intel'||s.intelCarrierId===a.id)&&
    validRescueCustody(a))){
    s.mission='done';s.phase='won';
    s.report=['OPERATION COMPLETE',s.missionType.toUpperCase(),
      'EXTRACTION COMPLETE'];
    notify(s,'MISSION COMPLETE');
    battleEvent(s,'objective',null,s.scenario.extract,'MISSION COMPLETE');
    return;
  }
  // GO-time physical gate. All surviving mobile members must be at the
  // actual extraction point. Downed friends remain accounted for separately.
  if(canConcludeWithdrawal(s))completeWithdrawal(s);
}
function completeWithdrawal(s:Session){
  s.withdrawalCompleted=true;
  s.phase='lost';
  s.report=['ORGANIZED WITHDRAWAL','PRIMARY OBJECTIVE '+
    (s.mission==='extract'&&!s.squadExtractionRequired?'SECURED':
     s.squadExtractionRequired&&s.missionType==='rescue'?'INCOMPLETE · RESCUE PERSON NOT EVACUATED':'INCOMPLETE')];
  notify(s,'SQUAD WITHDRAWN — OPERATION CLOSED');
  battleEvent(s,'objective',null,s.scenario.extract,
    'SQUAD WITHDRAWN',{action:'withdrawal-complete'});
}
function stepFlashbangs(s:Session,h:number){
  if(s.smokeRegions?.length)s.smokeRegions=advanceSmokeRegions(s.smokeRegions,h);
  const active:FlashGrenade[]=[];
  for(const g of s.grenades){
    g.age+=h;
    const t=Math.min(1,g.age/.55);
    const arc=4*t*(1-t);
    g.p=g.path?sampleThrow(g.path,t).p:{
      x:g.from.x+(g.to.x-g.from.x)*t,
      y:g.from.y+(g.to.y-g.from.y)*t};
    void arc; // The renderer supplies the vertical ballistic arc.
    if(g.age<g.fuse){active.push(g);continue;}
    const item=throwableItem(g.utilityItem);
    if(item==='smoke'){
      (s.smokeRegions??=[]).push({id:g.id,p:clone(g.to),age:0,ownerSide:g.ownerSide});
      battleEvent(s,'interaction',null,g.to,'SMOKE ACTIVE');
      notify(s,throwableLabel(item)+' ACTIVE',{p:g.to});
      continue;
    }
    if(item==='frag'){
      // Deliberately abstract game-only injury token. No fragmentation or
      // real-world explosive physics model. The existing mission injury
      // and attribution rules remain authoritative.
      if(!g.ownerId||!g.ownerSide)continue;
      s.flashBursts.push({id:g.id,p:clone(g.to),age:0,utilityItem:'frag'});
      battleEvent(s,'impact',null,g.to,'FRAG EFFECT');
      const injuryAt=(p:Pt)=>{
        const injury=fragGameInjury(d(p,g.to));
        return injury&&unobstructed(g.to,p,s,false)?injury:0;
      };
      for(const a of s.operators){
        if(a.health<=0)continue;
        const injury=injuryAt(a.p);if(!injury)continue;
        const eventId=s.nextShotId++;
        a.injuryStage=Math.min(3,a.injuryStage+injury);
        a.health=s.site?(a.injuryStage>=3?0:4-a.injuryStage):Math.max(0,a.health-injury);
        registerWound(a.medical,eventId,'torso',Math.min(2,injury),s.seconds);
        a.lastHitAt=s.seconds;a.lastHitSeverity=Math.min(2,injury);a.aim=0;
        if(a.health<=0){
          recordActualDown(a,s.seconds,g.ownerId);a.lastDownAt=s.seconds;
          a.plan=[];a.path=[];a.nav=[];a.velocity=0;
        }
        battleEvent(s,a.health<=0?'down':'wound',a,a.p,'UTILITY INJURY',{audioAction:a.health<=0?'collapse':a.injuryStage>=2?'heavy-injury':'injury'});
        if(a.side==='blue'||isSeen(s,a))notify(s,a.name+(a.health<=0?' DOWN':' INJURED'));
      }
      for(const c of s.civilians){
        if(c.health<=0)continue;
        const injury=injuryAt(c.p);if(!injury)continue;
        const eventId=s.nextShotId++,harm=applyCivilianGameInjury(c,s.seconds,eventId,injury);
        recordCivilianHarm(s.civilianHarmEvents,{id:eventId,shotId:eventId,at:s.seconds,
          victimId:c.id,actorId:g.ownerId,sourceSide:g.ownerSide,before:harm.before,after:harm.after,
          severity:harm.down?'incapacitated':'injured',p:clone(c.p),source:'utility'});
        battleEvent(s,'impact',null,c.p,'CIVILIAN UTILITY INJURY',{targetId:c.id,audioAction:harm.down?'collapse':'injury'});
        if(liveVisibility(s,c.p))notify(s,'CIVILIAN INJURED');
      }
      notify(s,'FRAG EFFECT COMPLETE',{p:g.to});continue;
    }
    if(item!=='flashbang')continue;
    s.flashBursts.push({id:g.id,p:clone(g.to),age:0});
    battleEvent(s,'flash',null,g.to,'FLASH DETONATED');
    hear(s,g.to,420,'flashbang');
    for(const a of s.operators){
      if(a.health<=0)continue;
      const effect=flashGameEffect(d(a.p,g.to));
      if(!effect)continue;
      const ray={a:g.to,b:a.p};
      const blocked=sessionWorldGeometry(s).walls.some(w=>segmentsCross(ray,w))||
        doorBlocksRay(s.doors,ray);
      if(blocked)continue;
      a.flashUntil=Math.max(a.flashUntil,s.seconds+effect.duration);
      a.aim=0;a.suppression=Math.max(a.suppression,effect.suppression);
      if(a.side==='red'){a.alert='cover';a.nav=[];}
    }
    notify(s,'FLASH DETONATED',{p:g.to});
  }
  s.grenades=active;
}
/** Automatic close-contact separation when two opposing actors reach
 * point-blank range. This does not author a new order or grant a free kill.
 * A short bash interrupts the opponent's firearm and tries legal knockback. */
function resolveCloseContact(s:Session){
 for(const a of s.operators){
  if(!closeContactAvailable(s,a)||a.plan[0]?.interaction==='push-suspect')continue;
  for(const b of s.operators)if(applyCloseContact(s,a,b,notify))break;
 }
}
/** Shared gameplay action; physical object selection is based on its ID. */
export function movePhysicalProp(s:Session,index:number,to:Pt):boolean{
 if(s.phase==='won'||s.phase==='lost')return false;
 // One local occupancy array; avoid three intermediate filter/map arrays
 // on every short push increment.
 const occupants:Pt[]=[];
 for(const actor of s.operators)if(actor.health>0)occupants.push(actor.p);
 for(const civil of s.civilians)if(civil.health>0)occupants.push(civil.p);
 const moved=relocateCover(s.coverState,index,to,
   sessionWorldGeometry(s).walls,s.doors,occupants);
 if(!moved)return false;
 s.objectRevision++;
 publishSessionCoverToActiveSite(s);
 hear(s,to,65,'furniture');
 battleEvent(s,'interaction',null,to,'FURNITURE MOVED');
 return true;
}
/** Game-specific executor ports. Mechanics have dedicated phase owners;
 * this facade only provides session-specific AI and order services. */
const actorSimulationPhasePort:ActorSimulationPhasePort={
 notify,battleEvent,unobstructed,
 decideEnemy:(s,a,h)=>runEnemyAi.decide(s,a,h),
 runCustody:(s,a,goal,h)=>{approach(a,goal,h,s,.80);},
 runFriendly:runOrders
};
const motionSimulationPhasePort:MotionSimulationPhasePort={
 battleEvent,canSee:unobstructed,
 routeTo:(s,from,to)=>cachedEnemyRoute(s,from,to,true)
};
const medicalDoorPhasePort={notify,battleEvent};
const simulationPhasePort:SimulationPhasePort={
 medicalDoors:(s,h)=>advanceMedicalDoorPhase(s,h,medicalDoorPhasePort),
 flashbangs:stepFlashbangs,
 visualAwareness:(s,h)=>advanceActorSightProgress(s,h,geometricallyVisible),
 beliefAging:(s,h)=>advanceBeliefAgingPhase(s,h,unobstructed),
 actorActions:(s,h,markActor)=>advanceSimulationActors(s,h,actorSimulationPhasePort,markActor),
 motion:(s,h,origins,profile)=>advanceSimulationMotion(s,h,origins,motionSimulationPhasePort,profile),
 contacts:s=>{
  resolveCloseContact(s);
  advanceCoverStances(s);
  advanceContextualSupportContacts(s);
 },
 reports:s=>runEnemyAi.distributeReports(s),
 observe,
 fire:(s,h)=>{for(const a of s.operators)runCombat.fire(s,a,h);},
 mission
};
/** The only public entry into authoritative session evolution. UI and replay
 * never call the phase director; clock clamp is unchanged from the baseline. */
export type StepPhaseProbe=(phase:string,elapsedMs:number)=>void;
export function stepSession(s:Session,dt:number,probe?:StepPhaseProbe):void{
 if(s.phase!=='running')return;
 advanceSimulationTick(s,clamp(dt,0,1/30),simulationPhasePort,probe);
}
export function knownAt(s:Session,x:number,y:number){
  if(s.intel.mode==='full-view')return true;
  return coarseGroundEvidenceAt(s.seenGround,{x,y});
}
/** Confirmed geometric *point* sight for individual friendly observers.
 * This matches liveVisibility's distance, facing and occlusion contract,
 * but deliberately does NOT grant full-view or shared-team knowledge.
 * Used only at authoritative recording time for personal civilian evidence.
 */
/** Shared friendly ground-FOV precheck. Geometry/LOS and acquired actor
 * awareness remain separate authoritative decisions, not renderer hints. */
export function nearestDoor(s:Session,p:Pt):Door|null{
  // Preserve the existing stable first-door tie break without sorting
  // and allocating a candidate list on each contextual door query.
  let nearest:Door|null=null;
  let best=35;
  for(const door of s.doors){
    if(door.open)continue;
    const distance=d(p,doorCenter(door));
    if(distance<best){best=distance;nearest=door;}
  }
  return nearest;
}

/** UI queries only genuinely discovered, physically accessible evidence. */
export function nearbyOptionalIntel(s:Session,operatorId:string):OptionalIntelItem|null{
 return eligibleOptionalIntel(s,operatorId,(from,_to,item,reach)=>evidenceReach(s,from,item,reach));
}
/** Queues a timed GO-time pickup, never claims an instant collection. */
export function planOptionalIntelGather(s:Session,operatorId:string):boolean{
 if(s.site?.training||!s.started)return false;
 return beginOptionalIntelGather(s,operatorId,(from,_to,item,reach)=>evidenceReach(s,from,item,reach));
}
