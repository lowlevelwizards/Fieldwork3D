# Gameplay awareness, presentation and behavior A–F

Baseline: 1b531e5b87e1cebc4d4f4a48aed322f0b365c9ed (#2304), matching the supplied phone screenshot. Separate from Operations #2305. This is a draft, not a release claim.

## A — Perception and remembered information
Existing: breach-visual-acquisition owns live actor and point sight; breach-ground-discovery/ground-knowledge own precise persistent terrain; breach-game writes personal ground and known contacts; breach-3d-disclosure-presenter serves both boards and picking. Existing casualty-only close awareness is 24 units.
Implemented first slice: optional close-radius ground candidate sampling at the existing ground-journal cadence, with unchanged wall/door/smoke/cover rejection and historical journal. Legacy default remains unchanged.
Remaining: separate direct, peripheral, immediate and remembered presentation tiers; bounded light-aware peripheral recognition; distinguish current contact from last observed actor position; shared per-object observation snapshots for static marks, loose/secured firearms, casualties, civilians and props; invalidate remembered position only on observed contradiction; never read hidden current status or position for remembered models; preserve pick/action eligibility separately. Record replay provenance, clear across new sessions, rewind without future leakage, retain missing historical evidence fail-closed. Tune revealed-ground fog separately from physical illumination.

## B — Evidence and contextual HUD
Existing: surrendered-firearms presenter uses locally illuminated gun model, unpatched flat evidence plate, and fixed status ownership. WATCH mode already provides two actions; earlier dock grid rules use !important and overrule later two-column rule.
Implemented: locally lit fitted low evidence pouch, seal and label; explicit WATCH grid precedence and wrapping.
Remaining: actual portrait/landscape touch bounds across 320–760 CSS px, desktop and floating palettes, label overflow and no duplicate actions; compare bag proportions for pistols and rifles, floor contacts, material response in day/night/NVG, disposal and 2D parity. Keep physical custody unchanged.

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
