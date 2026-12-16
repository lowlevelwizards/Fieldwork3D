# Gameplay awareness, presentation and behavior A–F

Baseline: 1b531e5b87e1cebc4d4f4a48aed322f0b365c9ed (#2304), matching the supplied phone screenshot. Separate from Operations #2305. This is a draft, not a release claim.

## A — Perception and remembered information
Existing: breach-visual-acquisition owns live actor and point sight; breach-ground-discovery/ground-knowledge own precise persistent terrain; breach-game writes personal ground and known contacts; breach-3d-disclosure-presenter serves both boards and picking. Existing casualty-only close awareness is 24 units.
Implemented first slice: optional close-radius ground candidate sampling at the existing ground-journal cadence, with unchanged wall/door/smoke/cover rejection and historical journal. Legacy default remains unchanged.
Implemented second slice: observed squad snapshots for firearms, ground blood and known hostile positions; contradiction clears an observed location without erasing historical contact history; bounded light-aware peripheral tracking for previously identified suspects; separate current acquisition and remembered markers. New squad film snapshots restore these memories, including explicitly empty snapshots; older films and individual observation modes do not borrow squad memory. Existing bounded stain budget preserved. Remaining: validate live/replay rendering and perf, add civilian/casualty/prop and other settled evidence memory, refine fog and peripheral silhouettes, verify interaction eligibility remains independent.

## B — Evidence and contextual HUD
Existing: surrendered-firearms presenter uses locally illuminated gun model, unpatched flat evidence plate, and fixed status ownership. WATCH mode already provides two actions; earlier dock grid rules use !important and overrule later two-column rule.
Implemented: locally lit fitted low evidence pouch, seal and label; explicit WATCH grid precedence and wrapping; plan-view evidence pouch silhouette.
Remaining: actual portrait/landscape touch bounds across 320–760 CSS px, desktop and floating palettes, label overflow and no duplicate actions; compare bag proportions for pistols and rifles, floor contacts, material response in day/night/NVG, disposal and visual parity in both renderers. Keep physical custody unchanged.

## C — Rotation
Existing breach-facing-authority owns one budget per tick; callers select goal. Audit all physical/attention/travel/combat requests, priority and aligned claims; identify slow-turn traces with body/aim/torso heading and owner. Resolve one consistent intent per tick, bounded torso twist and turn-rate envelopes, crossed-foot recovery and visual continuity. Retain physical traversal/contact priority, WATCH persistence, sprint and strafe semantics. Test stationary and walking reversals, door pivots, stance changes, reload/holster, animation and replay. No arbitrary global rate change before traces.

## D — Drawn routes
Existing pointer controller simplifies at 5 CSS px and spaces at 8; planMoveStroke validates known geometry and inserts protected door orders, with separate drawn-gesture spacing and single undo. Existing R4.5 test expects 18 px spacing and had an outdated call signature.
Implemented first slice: 8 px simplification, 18 px spacing for ordinary route only, unchanged shortcut clearance; regression for noisy input and meaningful corner. Transport gestures unchanged.
Remaining: trace exact preview and motor path divergence, preserve curved intent while reducing grid staircases, use clearance-checked segment smoothing and protect traversal/door actions, endpoints, stop points and WATCH. Retain safe cutoff and never disclose unknown geometry. Measure turns, path deviation, completion and route/preview agreement on seeded narrow/corner/door scenarios.

## E — Weapon readiness
Existing deployment-weapon-readiness supports disclosed contract defaults, per-operator override and pistol-only compatibility. ERR documentation records shared switch motor and draw/holster control.
Remaining: audit readiness effect on simulated social encounter states, interaction friction, reaction transitions, clear UI feedback and appropriate escalation grading; no automatic penalty for justified drawn weapon. Preserve equipment, ammo, player override, timed transitions, saved campaign compatibility and mission context. Verify patrol, high-risk response, Quick Play and replay.

## F — NPC behavior and compliance
Existing breach-ai-morale and breach-suspect-compliance use shared temperament, composure, group context and command pressure. Enemy decision controller is the current decision owner.
Remaining: trace excessive compliance across seeded scenarios, audit repeated challenge effects and competing transitions; diversify fictional NPC behavior states (hesitation, retreat, hiding, defensive postures, alert cues, panic and surrender), integrate through existing AI decision owner and animation; maintain player readability, custody/medical priority, deterministic simulation and existing damage/interaction contracts. Avoid a second morale or movement system. Use aggregate gameplay balance tests across seeds and difficulty rather than force uniform surrender outcomes.

## Acceptance (all outstanding unless exact-head evidence recorded)
Run focused unit suites, typecheck, build, deterministic simulation/replay, performance baselines, existing architecture and regression gates, and browser capture on portrait/landscape. Compare inherited failures on baseline without changing assertions to hide failures. User-visible mobile verification required for visual and touch changes. No merge or deployment until reviewed and verified. Scope decisions: 24-unit radius follows existing casualty precedent; 8/18 px cleanup is provisional tuning, not a validated final balance; no gameplay changes to C/E/F yet.

## 2026-12-15 second-slice verification
Six isolated firearm/contact memory tests passed under Node 22 against SHA-verified copies of the committed modules and test. Blood and replay integration tests are authored but not yet executed here. On the initial draft head 759fbb3, AD10 geometry tests passed but saved-site replay fingerprint comparison failed (seed 27 production). That fixture hashes explored-ground cells as well as physical outcomes; the new close-ground observation intentionally changes those cells. Exact field-by-field comparison remains required to establish whether any additional outcomes changed. No expected fingerprint or regression threshold was changed. Full branch typecheck, CI, mobile visual verification, and C–F implementation remain open.
