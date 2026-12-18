# Field handling decision (stage 2)
`resolveHandlingDecision` is a read-only snapshot at a supplied game sample. The caller supplies already-owned order/attention, movement and acquisition context, weapon/equipment, local world and person geometry, and action state. The resolved placement contains the muzzle, pullback, compression, stock route and blend. A local valid firing angle does **not** authorize a shot. Correction and brace evidence comes from the existing motor and contact anchors; neither is invented by this function.

## Boundary and priority
- The 3D actor renderer produces one display decision and passes it to the rig. The pose director reads that decision instead of independently choosing the ordinary stance. Incapacitation/treatment/reload/transport take precedence over alert posture. Pre-open contact and authored doorway passage keep their hand/body owners.
- For passive display, the geometry resolver tries the requested pose and small pullbacks, then a valid short-stock, then high/low alternatives. The rig can still validate both arms and local art and rescue an otherwise invalid presentation fit. It cannot move the actor or change the shot. Debug rig output identifies the resolved carry, final displayed carry, and whether local accommodation occurred.
- Fixed-tick firing preflight uses the same contract with its own sampled inputs. Its clearance remains geometry evidence only. It preserves shot-time order, independent full-lane ally/civilian checks and ignition; randomized shot resolution cannot use interpolated presentation geometry.
- The existing transition directors and recorded replay state remain the source for blend history and order timing. This stage does not change LOOK lifetime across MOVE, or add a second smoothing system.

## Compatibility boundaries and follow-up
The animation-controller boundary translates the result into old fit fields in one place. Direct authored Lab/test poses remain valid there. Remove the adapter when the fitter and transition samplers consume the typed placement directly; do not make new live callers send both. The 2D renderer, gameplay light helpers, and speculative motor/shot geometry probes still call the clearance kernel. Keep their results isolated until their required inputs can match; a later migration can move matching readers to the contract without copying an interpolated muzzle into the firing pipeline. Full camera parity and physical-device visual sign-off are separate checks.

## Stage 3: display clearance order
The free 3D display sample keeps the exact requested pose when the stock-to-tip and grip spans clear. For an actual intersection it tries a small bounded shoulder offset, then minimally sufficient pullback, then a progressive two-handed short-stock sample, and finally high/low silhouettes. If no valid candidate clears, it retains a deterministic least-obstructed sampled hold and reports it blocked. The clearance fit uses nominal chest-local contacts; final IK still owns validation at the animated shoulders and can rescue an invalid art fit.

Known nearby people are checked independently of materials. The display tries high ready first, then a small lateral accommodation and low ready when clear. That response bypasses the old carry bridge on entry so the rendered barrel starts moving immediately. The original person obstruction stays recorded as blocked even if a candidate visually clears. The 3D renderer includes disclosed nearby civilians in these samples. This is not a change to shot authorization, simulated actor movement, active geometry aiming, 2D carry, or fixed-tick shot clearance.

## Stage 4: progressive readiness
- Existing authored high/low is an intermediate point, not a ceiling on angle. The same clearance sample and held-weapon fit evaluate and render a bounded pitch continuous through that point, using the existing support-hand range and torso/arm checks. Sidearm presentation uses the same progress value with its existing wrist targets.
- Sample the smallest usable tilt in each direction after the short-stock sequence. Near ties favor the door/stack context or lower carry beside obstacles; person courtesy gives high first refusal. Existing relaxed low remains the default moving stance and is not counted as a clearance tilt.
- Display checks include the floor, actual door header footprints and generated façade overhangs. A bounded overhead-volume input supports specific fixtures; do not infer a low ceiling for every room. Props with no overhead geometry in the site model cannot automatically supply a ceiling. These checks do not alter fire preflight, movement, level generation, or saves.

## Stage 5: compact route fit and continuity
- Free 3D carry checks rigid stock/receiver span and both grips against the modeled area, then rejects an invalid chest-local torso, grip, or elbow fit. Under is preferred initially; a live route persists within a small quality band only while it genuinely clears. This hint is renderer-owned, expires across discontinuities and kit changes, and is never used for a deterministic replay seek or fixed-tick shot.
- Stocked weapons reuse the authored tuck endpoints and move the butt outboard before the deep rearward part. The firing hand stays attached; the support hand can slide only on the real handguard. The same bounded elbow solver checks candidate fit and renders the hands, with the existing visible bridge retargeting from the model that actually survived the previous frame's fit. If an intermediate pose intersects the body/world or cannot reach both palms, the rig uses a valid endpoint or its existing fit fallback rather than forcing the interpolation.
- Folded/stockless models use a cap-forward compact hold, never the over-shoulder route. Pistols draw inward on their existing wrist/rigid sidearm fit, with no rifle stock path. Shots, safety checks, motor, authored Workbench poses and save/replay schemas are untouched. Visual checks cover representative families and armor, modeled geometry and controlled rig transitions, not every equipment mesh or a physical phone.

## Stage 6: displayed motion and sockets
- Live passive primary carry now shares the existing transition director for ordinary ready, progressive tilt, pullback, and tuck. It starts from the final published fit, keeps both hand targets on the rigid model, and checks substeps against assembled art, torso, grip reach, and modeled vertical and person obstruction. An already invaded fit yields to the new clearance target; a clear pose does not interpolate through an invalid middle. Recovery is slower than an urgent overlap. Nearly equivalent valid high/low tilts and short-stock routes retain the recent choice.
- The rig keeps exclusive action owners and deterministic replay seeks out of live bridge history. When no valid compact two-hand intermediate can be fitted, the support arm can return to a visible guard rather than chase the impossible contact. Authored action clocks and stockless/sidearm fit remain separate from this passive-primary transition.
- 3D laser cues start at the mounted lens and use the displayed pitch. The existing room-light receiver takes a render-only mounted emitter override, and visible muzzle flashes and their transient light use the displayed mesh tip. Shot clearance, recorded origins/tracers/impacts, the gameplay illumination field and disclosure rules remain fixed-step; the rendered gun can be fitted to recorded shot evidence but cannot move it.

## Stage 7: movement, attention and local correction
- On the Stage 6 head, a fixed-step open-floor sample measured ordinary MOVE and fixed LOOK at 52.5 units/s, tracking WATCH at 36.7, and the sampled generated STACK approach at 38.1. Stage 7 keeps the current 0.70 cautious setting: ordinary MOVE and generated STACK are unchanged, while fixed LOOK now retains its heading and matches WATCH at 36.7. These are game-world travel samples, not phone frame-rate or subjective playtest measurements.
- A fixed LOOK keeps a heading, WATCH keeps a world point, and explicit RUN still clears attention. A real squeeze, interaction or danger response can take priority without rewriting authored WATCH. Generated STACK and ENTRY retain their roles and pace. The shared facing owner spends one body-turn budget; the passive weapon uses at most 0.45 rad of lead relative to that body; the existing contact recorder handles walking and turning boots.
- The existing corrective waypoint motor can test small left/right/back/forward moves for a settled LOOK or WATCH. A short step must restore usable ready at both the settle radius and endpoint. The same swept body, occupancy, animated door, known-room and cover checks are run at selection and during commitment. Ordinary MOVE never stops for this display-only improvement. Changed orders, attention, new physical obstruction, an invalid landing or lease expiry cancel the transient step without touching authored plan nodes. Shot authorization and the deterministic replay archive still own their usual state.

### Stage 8: weapon rest on low cover

- Fixed-step contextual support distinguishes an active **weapon rest** from the old hand-only brace. It checks a two-hand fit on an actual stable cover top, supported grip reach, the lower receiver’s clearance, nearby people, and the intended shot lane. Resting does not issue a move, change the player’s attention, or grant firing permission. Geometry changes invalidate the contact instead of dragging the operator with the prop.
- The handling decision can keep ready/aim on the verified top rather than tucking because there is cover nearby. The rig seats one rigid held model and both grip targets; it still rejects a fit that collides with art or exceeds arm reach. The existing physical contact clock blends the seat and is recorded in replay. Movement, turning away, occupied hands and losing the top release it.
- Settled direct ADS shots can receive up to 8% less in-game dispersion; the rig also reduces weapon drift. Recoil impulse and recovery, weapon differences, area fire, shot authorization, and teammate/civilian checks are unchanged. Ignition rechecks the actual lane and perturbed aim; if that sample leaves support it uses ordinary spread from the same RNG draws.
- Focused tests run the actual Session and rig: held WATCH and ADS, grip seating, supported vs unsupported spread, blocked and unsafe lanes, moved/broken cover, release, and replay seeking. Numerical tuning is a first pass, not an all-map playtest.

## Stage 9: ignition and action handoffs

The fixed-tick action owner is read by combat and presentation. It reads existing
order, grip, equipment and retention clocks; it doesn't move hands, start another
animation, save a redundant WATCH instruction or approve a shot. Starting an
approach is not the same as taking physical contact. Return to stored LOOK/WATCH
when the hand owner releases and normal attention is eligible, otherwise resume
ordinary carry. A new player order still wins.

| Action | Entry and active hand/weapon owner | Release and firing |
| --- | --- | --- |
| Primary or sidearm reload | Existing reload transaction; firing hand keeps the held model and support hand owns ammunition. A portable light stows during sidearm reload. | Return on reload completion or existing cancel path; no fire during reload. |
| Open/close/hold or kick | Support hand owns an actual leaf contact, firing hand supports the raised retained weapon. Kick uses the existing planted-foot/body pose and a held, non-firing weapon. | No fire through the existing grip/motion release. |
| Lockpick and utility use | Keyway/tool gesture owns the applicable hand(s); restraint borrows both. Existing retention decides whether the weapon is held, slung, holstered or physically placed. | Release follows the recorded contact or action clock; no fire while occupied. |
| Treatment | Medical owns both hands; the existing retention/placement transaction handles the released weapon. | Transport/medical owners and retrieval/redraw must release before firing. |
| Carry/drag | Transport owns the hands except for a reciprocal, already-settled one-hand pistol drag. Weapon placement/retention stays with inventory. | No fire in pickup/set-down, two-hand drag or carry. The settled pistol exception uses normal policy and lane checks. |
| Traversal/squeeze | Motor and authored traversal pose own body/support hands; no aiming while vaulting and the squeeze keeps its compact pose. | Validated movement release returns to the prior eligible intent; no fire during either. |
| Injury/down/surrender | An injury guard is a passive rig pose and yields to an eligible active aim; no separate injury fire policy. Down/surrender own visible release, with the world firearm registry retaining item ownership. | Down or surrender cannot fire; do not automatically re-arm incapacitated actors. |
| Sidearm and handheld flashlight | Transfer owns combat hands until the selected weapon settles. Already-drawn pistol can fire in its right hand with a compatible light in its left; a held primary does not borrow a second light hand. | Light toggle remains authored through temporary stow. The existing light transition controls when the lamp returns and emits. |

Direct and area fire continue from a fixed-tick resolved muzzle. A centered and
a dispersed fit do not share permission. High/low holds and invalid compact
fits cannot ignite; a valid short-stock can authorize direct point fire, with
dispersion rising continuously as compression increases. Full outgoing rays
recheck allies and **observed** civilians; material interception and the original
acquisition, disclosure and fire-policy rules remain in their respective owners.
The shot event drives the firing pose, never the other way around. Replay
uses recorded action windows and shot poses, not live browser-frame history.

## Stage 10: bounded presentation work, film compatibility, rollout

The display solver reuses the session's wall/cover index and exact narrowphase
tests. Moving leaves are projected once per frame instead of once per weapon,
grip, and candidate. The existing bounded lateral/pullback/compact/tilt search
and geometry priority are unchanged. A single live rig-local slot reuses the
exact result when stationary inputs repeat; changed pose, equipment fit, action,
people, door geometry or cover revision invalidates it. No cached presentation
choice is used by fixed-tick ignition or replay seeking.

**Recording contract.** The archive keeps ignition time, world muzzle/height,
bore, shot identity and outcome. Film frames retain historical pose/action and
world facts, including doors, equipment, and disclosure. Ordinary carry/short
route/ready blend is reconstructed from the sampled film with no carried-over
live hint. A recorded friendly ignition between world samples can restore its
muzzle cue, not advance impacts, actor outcomes or intel. No hostile sample is
promoted between frames; personal playback still requires its existing recorded
effect evidence. During a disclosed flash the light and effect use the archived
muzzle; the rig consumes the same ignition facts with its normal fit constraints.
Old archives lacking muzzle evidence keep the sampled rig fallback. No archive,
save, or loadout schema changed.

**Profile**, exact Stage 9 head `cb35d1b` versus Stage 10, Chromium 158,
390×844, 4× CPU slowdown, 300 warmed samples per case, fixed-candidate display
solver batches (milliseconds, not actual frame intervals):

| Batch | Stage 9 p50 / p95 | Stage 10 p50 / p95 |
| --- | ---: | ---: |
| Open space, four settled actors | 0.30 / 2.60 | <0.10 / <0.10 |
| Crowded doorway, eight settled actors | 25.10 / 49.20 | <0.10 / 0.10 |
| Crowded doorway, swinging leaf and moving peer | 29.20 / 49.90 | 16.10 / 27.10 |

Steady-state placement probes across 300 samples: 3,600 → 0 open and 88,500 → 0
settled doorway. Moving doorway: 84,783 → 84,567, with cheaper world checks and
only exact safe reuse. Crowded motion is still costly: the isolated p95 is above
a 60 FPS frame budget under this profile. These results are a constrained
browser CPU witness, not a native Safari/GPU or full-scene FPS claim. Reproduce
the Node workload with
`node --experimental-strip-types scripts/verification/handling-stage10-profile.mjs 300`
in each checkout (copy the same harness to the baseline). In a Vite Chromium
page send CDP `Emulation.setCPUThrottlingRate` with `rate:4` and import its
`profile(300)` in the page. The harness returns matching first-pose witnesses,
first/steady probe counts and latency distributions.

**Rollout witness.** Dispatch, Operations, Wasteland and the default tactical
path share the scene and fixed-tick Session. Two seeded firefights per ruleset
made contact and fired without reported motor/film issues. A phone-sized Chromium
smoke went into execution on the production-built Quick Play entry point.
Legacy, Western and Eastern Operations saves preserved issued slots, builds and
serials through the existing reader. 59 focused tests passed; the unrelated
Operations starter medic expects a trauma kit instead of the basic kit on both
Stage 9 and Stage 10. Native-device mixed-action/replay and crowded-door frame
pacing are still release verification items. No new toggles or mode forks.

**Closeout.** A running door-order clock also covers waiting and queueing.
It does not claim a hand unless the actor has committed door or kick motion,
or has a live/releasing grip. The targeted WATCH regression covers the
nonzero wait clock and the existing action tests cover real handoffs.
All ten current-main fixed-step workloads matched exactly after reconciliation.
