# HA2 — Contact-driven authored locomotion audition

HA1 dedicated baseline and A0/A1 workflows passed at 59fe07379d5c14f405da9af8fd4a1f7f985873cf. HA2 uses existing A1/HA1 choreography and the actual rig; no motor, navigation, footsteps, simulation, action timers, ballistics, inventory or replay archive changes.

## Implementation
- Eleven independently authored phase-profile families: relaxed, controlled, urgent, run, cautious, crouch, strafe, reverse, squeeze, loaded and injured. Four active foot phases per family (44 compiled clips).
- Continuous velocity and directional weighting, with existing gait/posture and explicit preview load/health inputs. Unarmed preview uses relaxed baseline. No wall-clock cycle or additional contact scheduler.
- The same recorded foot phase/progress drives mirrored pelvis compression, torso lean/roll/yaw, chest lift, head counterbalance and left/right knee guides. Contributions fade to zero at phase boundaries; overlapping phase weights normalize. Existing procedural balance remains the base.
- Integrate at the existing pose controller before body transforms and existing two-bone IK. Knee guides affect preferred plane, not shoe targets or bone length. Hip compression is conservative and omitted for crouched/injured rigs; aiming fades body/hip offsets, while knee guides can remain.
- Candidate requires explicit authoredLocomotionPreview and recorded feet. Suppress during down/surrender, firing, reload, throw, medical, door, hand contacts, bash/kick, traversal, transport, sidearm switches, retention, gestures, handling transitions, flash/impact and blocked states. Existing action systems remain authoritative.
- Lab query parameter ha2=1 enables candidate and ha2=0 provides matching baseline. Both initialize with hybrid gait; optional ha2Load=0..1 is visual audition only. Existing historical gait comparison remains unchanged. Normal Lab and gameplay defaults unchanged. No new UI or scene nodes.

## Verification and evidence
- tests/animation-ha2-locomotion.test.mjs: eleven distinct signatures, blend continuity, mirror, neutral/suppression, aim masking, repeated and backward seek, real 30-slot rig A/B with unchanged shoe transforms, leg reach and ankle gap comparisons, action precedence.
- scripts/smoke-animation-a2.mjs --ha2-baseline / --ha2: matched mobile-viewport and desktop frames from actual Lab, identical hybrid source and sample times. Existing ordinary A2 gallery command preserved.
- Workflow runs existing HA0/HA1 tests, new HA2 tests, baseline CPU and motion audits, build, and paired WebGL captures. Exact-head results pending; no human visual approval, live gameplay footage or device FPS claim.
- Current candidate is a presentation prototype. Loaded profile is an explicit diagnostic input (not automatically inferred from equipment); injury is a style variation, not per-leg wound-specific asymmetry. HA3 handles deeper lower-body/articulation and contact feasibility, HA4 start/stop and direction transitions. No live activation until visual and functional gates; no main merge or deployment until release checkpoint.

## Review checklist
At real gameplay zoom and close-up, compare walk/run, backpedal, left/right strafe, cautious, crouch, squeeze, wounded, then start/stop and reversal. Check silhouette, weight, naturalness, planted feet, elbow/stock contact, speed and repeatability. Lab screenshots are evidence, not approval; HA0 actual gameplay review remains open. Fix candidate-specific reach or action drift before enabling any live behavior.
