# Fieldwork physicality audit and release plan

Step 1 covers nine reports against main d8eeaf8 on investigation/physicality-baseline-20261216. This branch only adds diagnostics and documentation. No PR, merge or deployment. The code and simulation assessment is complete. Camera-level validation remains open.

## Evidence and limits

Run from the repo root on Node 24. The audit prints observations so subsequent fixes can change the results. The supplied A3 seed is 31063. Distances are world units.

- `node --experimental-transform-types scripts/verification/physicality-audit.mjs` uses real session ticks, MissionRecorder samples, production rig meshes and the dropped-item presenter. Wall rows compare live and playback. Hands are [mesh visible, maximum world X, center-to-anchor distance]. Pick rows give start X/Y, angle in radians, repeated interruption, seconds, locked, next order, active ticks, missing contact ticks, snapshot intent discrepancies, maximum displacement and end position. Angles in sweep rows are degrees followed by actual radians and two mesh extents.
- The harness reconstructs a deterministic settled pose from selected render inputs. It omits camera occlusion, incremental smoothing and the complete breach-3d frame assembly. Fitting a mesh into a solid is a geometric finding. It cannot prove how much a given player could see. Chromium is missing locally and the prior download failed. No GPU or device performance claim.
- `node scripts/verification/c0-locomotion-baseline.mjs --out /tmp/field-c0.json` exited 1. Frozen contact comparisons differed for reversal, lateral watch, 180° pivot and reverse watch. Preserve the reference until the differences have been explained.
- `node --test tests/{animation-a3-8-lockpick-contact,breach-door-order-lockpick-regressions,weapon-retention-wr10,oc-optional-intel,attention-door-clearance-regression,equipment-20-10-weapon-clearance}.test.mjs` gave 29 passes, 2 existing failures. The targeting test expects a particular UI source expression. The squeeze test requires radius in [4.5,5.4). Assess both separately before changing expectations.

## Findings

The wall runs from (167,180) to (167,265). Ground geometry models its near face at approximately X 162.5. Crossing X 167 is a conservative indicator of penetration. The six straight wall cases and four pickup cases produced matching live and playback readings at the sampled instants.

1. **Held geometry.** Straight-on maximum X was 164.67 at actor X 153. At −45° it reached 167.59 in both samples. A centerline-only pass misses shallower intersections. Review the final mesh relative to the actual wall face during turns.
2. **World items.** Deliberate placement chose X 158 and the model reached 174.74. Downed suspect releases from X 151 and 153 reached 169.33 and 171.33. Point and swept access checks in breach-grounded-primary and breach-suspect-weapons leave the rotated silhouette unchecked.
3. **Casualty.** A forced default forward pose at X 153 reaches 191.25. Normal incapacitation also runs wallSafeFall in breach-ground-geometry. Treat the forced pose as the control only. With wallSafeFall applied to 80 combinations of two offsets, eight headings and five preferences, maximum head X was 161.25. Three whole rigs exceeded 167, peaking at 167.38 at X 153, +45°, right fall. This isolates a residual non-head issue.
4. **Unrequested touch and hidden hand.** All three stationary HOLD cases acquired brace. The surface scorer in breach-contextual-support-contact can select on proximity and facing alone. At X 145 the hand center missed by 7.60. At X 153 the visible hand mesh reached 167.09. The samples support occlusion and unreachable targets as explanations. They do not show the hand being switched off.
5. **Sliding.** Across 13 C0 cases all 6,448 planted foot samples matched the anchor within .01, with zero measured consecutive flat-sole drift. The 124 forward-stop mismatch frames include non-planted phases. Across all cases mismatches over .01 occurred only in unloading, swing and landing. Maximum horizontal deviations by phase were .327, .397 and .262. Visible skating between ticks remains unconfirmed.
6. **Pick stall.** Six in-range starts including the opposite side completed in 5.52 seconds. From (235,220) the actor advanced at most 7.84, ended near (239.43,226.47), recorded zero work ticks and timed out at 15 seconds. Continuous interruption also timed out. Both preserved wait 411 and the lock. The first stall is in preparation or correction. The exact motor rejection still needs tracing. These tests inject the order directly.
7. **Pick pose.** breach-order-entry advances work before breach-contextual-support-contact acquires the single support-hand anchor. Side and reversed starts lost five and four work ticks respectively. No sampled snapshot intent difference. A3.8 tests encode the current one-hand behavior.
8. **Intel.** Both primary and automatic optional pickups entered custody at .27 seconds. At a nine-unit offset the support-hand center missed a height-2 target by 12.78 and reached height 19 exactly. The other hand stayed away. The action-state probe assigns it to the held item. A two-hand grab was not reproduced. The synthetic high target isolates height without a furniture obstacle.
9. **LOOK.** breach-order-movement persists source look only when manualCloseout is true, set by breach-campaign-deployment for non-training Dispatch. The two flag settings produced fixed attention versus null at 1.5 seconds. The earlier stationary run had reverted to HOLD by .517 seconds. The movement handler already clears LOOK independently of WATCH.

## Proposed release and acceptance criteria

Use the existing fixed-step simulation for decisions and recording. Render from recorded state, with optional fields and defaults for old replays. Reuse the same implementation for Dispatch, Operations, Wasteland and Quick Play. Avoid changing campaign rules, inventory economics, combat outcomes or navigation globally. The numerical gates below are proposed engineering tolerances.

### 2. Shared contacts and clearance

- **2A, first commit.** In breach-contextual-support-contact, breach-physical-contact-anchor and breach-pose-action-state require a purposeful support context before optional surface acquisition. Suppress idle and casual pass-by contacts. Retain intentional support and explicit interactions. Check the actual shoulder-to-palm envelope and near-side normal, retain with hysteresis, release smoothly on invalidation, and yield immediately to higher-priority actions. Test both sides, crouch, corners, teammate contact and step-away. Require zero idle claims in the baseline and no hidden or stretched hand during valid reaches.
- **2B.** Reuse sessionWorldGeometry and the existing clearance and ground helpers. Cache conservative local footprints by model/configuration. Check rotated extents against nearby wall faces, leaves, jambs and solid cover. Keep mesh traversal in diagnostics only. Resolve the held display through existing pose controls. Validate world placement before committing position and orientation, try deterministic nearby alternatives and preserve one recoverable object and its identity across transfer, retrieval and replay. Avoid changes to gameplay traces. Test mirrored oblique headings, transitions, different lengths, surrender and placement in corners. Require no solid penetration beyond .25 units in fixtures.
- **2C.** Identify the extremal meshes in the three failing falls. Extend wallSafeFall candidate scoring with side and limb bounds, validate intermediate collapse and final pose, and use a compact pose when constrained. Recheck release from drag and carry without moving the authored drop point. Test both incapacitation paths, civilians, replay and debrief. Require no new head failures or visible jumps, and apply the same surface tolerance.

### 3. Locomotion continuity

- Instrument MissionRecorder, the render interpolation in breach-3d, and final footwear in the existing C0 harness. Sample at 30, 60, 120 and irregular render rates with the same 60 Hz motor. Compare contact ID, planted outsole, root, pelvis and yaw at identical timestamps including pause, seek, reversal, lateral WATCH and tight passage. Explain the four frozen differences before considering fixture updates.
- Fix the first divergent layer only. Separate rolling toe and heel transitions from flat contact. Require at most .01 horizontal drift per unchanged flat plant, no new leg crossings or one-frame snaps, unchanged movement outcomes and repeatable playback. If no drift is found, preserve the solver and record the remaining camera observation.

### 4. Interactions

- **4A.** Trace requested correction, chosen candidate, waypoint completion, blocked time and distance to valid stance at (235,220). Reuse breach-door, breach-order-entry and breach-actor-motor. Keep one stable correction target while valid. On measured lack of progress try one distinct reachable alternative, then return a visible failure within two seconds of continuous stagnation. Retain the existing hard deadline as a safety net. Preserve queued orders, cancel cleanly on replacement and distinguish deliberate interruptions.
- **4B.** Use one order clock for preparation, acquisition, work and release. Share the existing tool anchor between two authored hand targets via the pose resolver and animation controller. Let fixed-step eligibility govern work without waiting for render frames. Keep hand availability, equipment transitions and cancellation consistent. Update A3.8 intentionally. Require no unanchored work ticks, no false success, no duplicated props and no change in uninterrupted work duration. Cover opposite approaches, interruptions and replay seeks.
- **4C.** Keep one supporting hand on intel. Use the same height-aware reach for primary and optional items in breach-environment-contact and breach-game. Align the body with a low bend or crouch for floor targets, avoid overextension and defer impossible pickups. Commit custody once at the authored contact phase using simulation time. Test floor, supported furniture, blocked lanes, walking, occupied hands, interruption and duplicate collectors. Require palm within two units at collection, continuous other-hand ownership and one award.

### 5. LOOK

Decouple visual readiness from manualCloseout. Reuse source look or a presentation-only equivalent if fixed aim would alter tracking. Keep readiness while stationary until cancelled or superseded. Clear on movement, sprint or invalidation, allow temporary action overrides and preserve independent WATCH through normal movement. Test LOOK alone, LOOK then MOVE, WATCH then MOVE, replacement, danger, training and replay. Verify no extra tracking or changes to existing targeting behavior.

### 6. Integration

Convert the reproduced cases to regression assertions per stage. Run focused suites per commit, then the repository release checks once per compatible batch. Compare fixed-seed live and replay views at gameplay zoom and close-up with solid and cutaway walls, including camera rotation and slow playback. Verify old recordings, a crowded scene and mobile frame cost against the same baseline. Record unresolved cases explicitly. Keep CPU diagnostics separate from visual sign-off. Batch 2–3 and 4–5 on a feature branch, then perform final verification. Integration and deployment await a separate request.

**Next action.** Add the failing idle HOLD and intentional-support controls for 2A before changing acquisition.

### Implementation checkpoint 2A

Optional environmental contact requires a settled stack or authored NPC rest. Added a STACK lab intent, near-side glove offsets, shorter surface reach with retention hysteresis, and priority for occupied hands. Focused tests cover idle suppression, mirroring, crouching and stack release. Next stage is 2B.

### Implementation checkpoint 2B

Ground placement and release now check oriented footprints, including current door leaves. An impossible voluntary placement stays pending. Forced release preserves the item at its owner as a last resort. Held presentation uses cached geometry before arm IK, with a bounded nine-unit correction. No changes to shot simulation. Added mirrored footprint, cover, door and replay tests. Observed maxima in the wall fixture were 162.69 held, 152.89 placed and 161.20 released (face 162.50, tolerance .25). All 15 focused checks passed. Next is 2C.

### Step 2 completion checkpoint

Stages 2A–2C are implemented on this branch. Fall resolution accounts for nearby walls, current door leaves and solid furniture, with cache invalidation when geometry changes. During collapse the body folds away from nearby obstacles while the simulation pivot stays fixed. Carry and drag release blend into the ground pose, including the shared civilian rig. The held and retained item paths use cached shape samples.

On the final revision, 89 focused tests passed. The Step 2 geometry harness passed its assertions for 80 wall-side fall combinations and seven intermediate samples per combination, along with held and grounded item checks. The harness uses deterministic CPU poses and does not replace visual review at gameplay zoom. The general solution has limits in tightly enclosed spaces. A forced firearm release with no valid footprint keeps the unique item at the owner's position so it remains recoverable, which can still overlap geometry. The runtime held-item adjustment is capped to protect the arms and cannot guarantee clearance from every impossible starting position.

The branch has not been merged or deployed. Browser-based visual confirmation remains outstanding because this environment lacks a usable local browser. Step 3 locomotion, Step 4 interactions, Step 5 LOOK and the final cross-release verification remain outside Step 2.

### Step 3 continuity checkpoint

Recorded lab interpolation now preserves the planted world anchor between ticks. Airborne targets continue to interpolate. Cadence and seek regressions cover 30, 60, 120 and 47 Hz across acceleration, stopping, reversal, turning and narrow passage tracks.

Thirty focused tests passed. The C0 audit still exits 1 on frozen contact hashes for reversal, lateral watch, pivot and reverse watch, plus the three aligned-world contact hashes. All five frozen gameplay outcome hashes match. Paired world controls match each other. These hashes cover the entire recorded track, so they cannot establish the first differing contact without the original track data. No frozen hashes were changed. The production replay samples authored contact events directly; the interpolation correction applies to the recorded lab adapter. Full camera review and first-event comparison against the original frozen track remain open.

### Step 4 implementation checkpoint

The interaction branch retains a stable correction target, tries one alternative, and cancels stalled interactions while preserving the next order. In the doorway audit, the previously stalled (235,220) case now cancels at 2.22 seconds rather than reaching the 15-second deadline. Six in-range controls completed. Continuous hit interruption still uses the hard deadline.

Tool work waits for the simulation contact to settle; the shared contact timestamp survives ticks and drives both hand targets. Evidence collection retains a single support contact until completion or interruption, with the same reach checks for primary and optional items. Low targets increase the bounded torso bend.

Focused interaction tests and TypeScript checks passed. Camera-level verification of palm distance at collection, especially floor targets and obstructed furniture, remains open. The current reach gate uses world reach and lane checks; it does not prove a two-unit rendered palm tolerance. No production merge or deployment has been requested for this checkpoint.
