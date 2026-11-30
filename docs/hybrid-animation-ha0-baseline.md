# HA0 — Hybrid animation baseline and ownership audit

Baseline main: `e2c93cd4a74fdf0ec1eae0f45be8b82ac9f7d759` (merge PR #2110). Branch: `feature/ha-hybrid-animation`.
HA0 is evidence-only. No gameplay, pose, IK, rig, collision, inventory, muzzle, replay schema, asset, Studio routing or deployment changes. Source audit is complete for the listed modules; measured evidence and human review are separate gates.

## Current ownership and source findings

| Responsibility | Existing owner | HA direction |
|---|---|---|
| Actor movement, collision, facing, actions | breach-game.ts | Preserve fixed-step authority; no authored root displacement |
| Live/replay foot events | breach-replay-motion.ts, breach-live-gait.ts, breach-distance-gait.ts | LIVE_GAIT_MODE is hybrid; the distance-gait lab-only comment is stale; do not replace the scheduler |
| Lower-body presentation | breach-operator-lower-body.ts, breach-ik.ts | Recorded targets are consumed when present; fallback currently advances legacy footsteps on a rig. Audit fallback callers before attempting parity changes. |
| Ground support | breach-contact-balance.ts, breach-body-motion.ts | Foot bearing and support are derived from contact phases, pelvis height constrained by shared reach. Preserve the anchor; replace/refine expressive curves, not authority. |
| Boot articulation | breach-foot-articulation.ts | Shared unloading/swing/landing pitch and lift envelopes are simple; evaluate differentiated curves without changing touchdown. |
| Start/stop | breach-motion-transitions.ts | Existing recorded acceleration impulses have bounded drive/brake envelopes; use as event sources, not a second clock. |
| Body composition | breach-operator-animation-controller.ts, breach-pose-locomotion-frame.ts | Existing controller combines contact, posture, handling, trauma, transport, clearance and idle offsets. Extract only coherent pure channels; measure output parity. |
| Upper-body intent/actions | breach-pose-decision.ts, breach-pose-director.ts, breach-pose-action-state.ts | Preserve hand ownership and action precedence; authored channels cannot steal physical anchors. |
| Weapon pose and transitions | breach-weapon-pose.ts, breach-pose-transition-director.ts, breach-authored-ready-carries.ts | Preserve grip-aware retarget and shot-time transform. Passive live transition history is skipped in deterministic mode; assess same-input live/seek parity instead of assuming bug. |
| Head/chest turns | breach-turn-hierarchy.ts, breach-operator-animation-frame.ts | Live smoothing uses rig history; deterministic sampling resets. Measure differences; preserve tactical facing. |
| IK/output | breach-ik.ts, breach-operator-frame-output.ts, breach-operator-pose-output.ts | Existing two-bone solver and 30-slot six-owner publication; no second solver or publisher. |
| Authored clips | breach-animation-choreography.ts, operator-workbench-choreography.ts | Versioned time keys, interpolation/easing, visual markers, throw support gesture. Extend existing kernel; authoring format remains separate from gameplay events. |
| Idle | breach-idle-life.ts | Seeded bounded sine overlays and precontact styles; paused preview has separate visual time. Preserve tactical semantics, separate preview time from replay. |
| NPC locomotion | breach-civilian-pose.ts, breach-npc-locomotion-support.ts | Existing states and unarmed-only forward pelvis correction; investigate armed anatomical coherence cautiously. |
| Injury | breach-pose-frame-finalizer.ts | Post-IK trauma edits chest/root; audit contact implications before moving any contributions. |
| Transport/gear | breach-loaded-carrier-pose.ts, breach-transport-patient-pose.ts, breach-gear-inertia.ts | Existing paired pose and bounded inertia; retain custody/position owners. |

Specific review hypotheses (not observed defects): torso yaw is bounded about +/- 2.2 degrees in contact motion; common boot curves and small body offsets may obscure gait identity at game zoom; standing/crouch position offsets may produce abrupt silhouette changes; live history and deterministic evaluation may diverge; unarmed and armed hip offsets differ by design; multiple action-specific branches may obscure precedence. Test before changing. Do not use source size alone as evidence of a defect.

## Baseline evidence matrix

Reuse existing scripts and exact tested head. HA0 CI uploads evidence; check failures are baseline findings, not permission to weaken tests.

| Evidence | Existing command / source | Coverage / known limitation |
|---|---|---|
| A0 pose integrity | scripts/audit-animation-a0.mjs | 16 scenario corpus, repeated-time pose, 30 slots; isolated rig only |
| A2 contact motion | scripts/audit-animation-a2.mjs | 14 tracks x 16 samples, support, body, grip, leg reach; lab hybrid inputs, preview flags |
| A2.2 transitions | scripts/audit-animation-a2-2.mjs | 8 tracks x 15 samples, acceleration impulses, restart/reversal, same-time pose |
| A2.3 directional | scripts/audit-animation-a2-3.mjs | directional contacts, reach and replay matrix |
| A2.4 weapon | scripts/audit-animation-a2-4.mjs | weapon-family carry, clearance and muzzle consistency |
| CPU cost | npm run bench:operator-pose -- --quick --out artifacts/ha0/pose-performance.json | 2/8/16 rigs, steady/actions/replay/workbench; observational CPU, not FPS |
| WebGL lab | scripts/smoke-animation-a2.mjs | 20 mobile-viewport tracks, desktop subset, AR/AK/G3/MP5 carry gallery; SwiftShader Chromium, not physical Safari or gameplay |
| Functional gates | A0/A1, A2, live gait, motion, pose output, NPC support, door pose, npm run build | exact tested source and command; no blanket suite |

### Gameplay visual review matrix (open)

For every row capture native gameplay zoom first, then side/front/three-quarter close-up when the current debug/replay camera permits; preserve seed/site, actor/kit, command sequence, session time, camera and build SHA. Record 1–3 seconds of motion or fixed phase sequences; isolated single-frame screenshots cannot approve temporal quality. Use current real gameplay, not a fabricated preview. Do not claim equivalent camera if unavailable.

| Scenario | Context / sample | Inspect |
|---|---|---|
| G01 | Idle four actors, light/heavy kit, 10 seconds | repetition, breathing, synchronized movement |
| G02 | Walk/run/start/stop on open floor | stance, support weight, stride identity, braking |
| G03 | 90/180 pivot, reversal, left/right strafe, backward | contact continuity, hip/torso ordering |
| G04 | Crouch transition, cautious move, blocked/clear squeeze | body silhouette, leg reach, clearance |
| G05 | Door/stack passage on existing retail/clinic/warehouse scenarios | stop/start, hand contact, no navigation regression |
| G06 | Ready/aim/short/low transitions, primary-secondary and reload | shoulder, wrist, elbow continuity and weapon agreement |
| G07 | Civilian idle, flee, hide, comply, escort; hostile alert change | body language, speed/pose agreement |
| G08 | Injury, collapse, treatment, drag/carry/release | support, patient/carrier coherence, intersection |
| G09 | Same recorded moments played forward and backward, two render rates | pose/contact parity, no replay-only jumps |
| G10 | 2/8/16 actor CPU plus representative browser scene | timing, allocation, scene nodes/draw calls; actual device separate |

Each review row is pending until evidence exists. Rate silhouette readability, groundedness, momentum, continuity, action coherence, and distraction from 0 (unacceptable) to 3 (strong); record timestamps and concrete failures, not aggregate aesthetic scores alone. Pair baseline and candidate by scenario and timestamp. Use old captures only as historical context, not current evidence.

## HA1–HA4 entry gates and planned order

1. HA0: collect exact-head baseline artifacts, review runtime/lab route compatibility with ongoing Studio work, record gameplay visual review and observed blockers. Missing captures remain explicitly pending.
2. HA1: extend existing choreography sampler for bounded typed body channels, phase/event sampling, masks and deterministic variation. No runtime enable until parity fixtures.
3. HA2: prototype a small contact-driven walk/run/cautious/strafe/reverse profile set, compare real gameplay silhouettes. Prefer coordinated pelvis/chest/knee guides over added independent oscillators.
4. HA3: tune articulation and support without moving planted anchors. If contact scheduling requires changes, separate with fixed-tick reach/arrival gates.
5. HA4: use existing movement impulses for authored start/stop/pivot/settle sequences; interruptions remain immediate; no gameplay action delay.

Future stages HA5 posture, HA6 handling continuity, HA7 reload/equipment, HA8 idle/personality, HA9 interactions, HA10 injury, HA11 NPCs, HA12 transport, HA13 weight, HA14 Workbench/Studio tools, HA15 verified legacy retirement, HA16 performance/replay closeout. Coordinate with Studio branch and avoid simultaneous ownership edits.

Release 1 is HA0–HA4, not HA0 alone. Keep feature-branch commits, focused tests, no main merge or deployment until release checkpoint and verified previous Pages build. Reject new contact slips, unreachable limbs, action/shot changes, extra scene nodes, invalid outputs or new replay drift. Performance timing is observational until reproducible same-run comparisons and device evidence exist.

## Evidence ledger

- Source inspection: completed for named modules; baseline main SHA recorded.
- Numerical reports, tests, build and browser gallery: pending exact-head CI evidence.
- Gameplay camera captures, human visual assessment, physical mobile GPU measurements: pending; no claims of execution or approval.
- Runtime changes: none.
