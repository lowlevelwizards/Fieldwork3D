# ST — Studio refinement (ST0–39)
Baseline main 01aa43243bc9c30ef2d1f21d7254f79bde01cafd; six physical-iPhone screenshots and targeted source audit on Nov 29 2026. Preserve unified Studio transaction/authorization, shared rig and renderer, legacy fallbacks and gameplay behavior.
## Release checkpoints
A ST0–6: baseline; persistent component context; three-position drawer; compact swatches; grouped helmet settings; white selection frames and optional removal; responsive polish.
B ST7–11: camera ownership, two-axis orbit/pinch, component focus, identity and navigation.
C ST12–17: weapon family metadata and browsing, saved/favorites, attachment routing, holster fitting, carried equipment.
D ST18–27: detached mannequin composition, garments and gear, facewear colors, sleeve audit, markings, garment palettes, hem/footwear, equippable shorts, backpack order and rig availability.
E ST28–35: transition audit, performance controller, gear stance, gaze, inspection variations, visual-only platform actions, gear interactions and ambient idle.
F ST36–39: performance, mode parity, visual review and production release.
## Device baseline
Observed persistent horizontal-only orbit, crowded head options, insufficient drawer extension, bare garment thumbnails, inconsistent selection, facewear black, sleeve/marking clipping, confusing carry, repetitive head response. Source confirms slot-wide groups, binary height cap, fixed marking mounts, broad garment palettes, belt-required sidearm quote, horizontal pointer delta and shared reaction envelope. Exact facewear/clipping causes and actual device performance remain unverified.
## Gates
Commit discrete stages on feature branch, group releases; run targeted type/build and relevant regression/browser smoke; do not merge if previous production Pages deployment unresolved; verify expected public build after merge. Do not claim physical-device validation from Chromium. No gameplay or schema changes unless necessary and explicitly scoped.

## Initial checkpoint
ST0–4 implemented on feature/st-studio-refinement-a; ST5a white frames implemented. ST5b optional removal and ST6 responsive polish remain open. Identity remains in head details pending ST10, not removed. CI and physical-device acceptance pending. No release merge authorized until critical checks pass and Release A is complete.

## Release A1
PR #2097 merged as 698e558; all four routed workflows passed, including integrated Studio browser and production preflight. ST5b and ST6 moved to next release at user request. Release B branch begins optional removal, responsive spacing, manual orbit ownership and two-axis gesture support. Global/category clear transaction, component-specific focus, identity/navigation and physical device review remain open.

## ST9 successor branch
Component-specific crops and helmet viewing directions, explicit reset to current context, stable same-context manual camera. Staged against PR #2098 exact head while its acceptance runs; not yet production validated.

## ST10
Dedicated identity drawer, inline rename pencil and shared persisted identification palette for Standalone, Quick and Campaign. Campaign uses existing authority. Physical-device acceptance and final back routing remain open.

## ST11
Back now closes transient palettes, views and references first, then Identity or secondary, helmet detail index, item settings and accessory context before returning to the operator overview. Updated identity and color browser assertions; release validation remains pending. ST5b global/category clear remains open; no unvalidated additional production merge.

## Release C initial stages
ST12–13: canonical existing family metadata, independent class/family mode, explicit search and A–Z sorting, equipped item retained during filters. ST14a: local persisted catalog platform favorites. Saved build access and direct attachment editing still open; do not merge successor before Release B verification.

ST15a: explicit Edit attachments action on equipped primary and sidearm; routes through existing equipped-build editor. Full return-context browser validation and saved-build entry still pending.

ST16a: standalone/Quick Play sidearm issue quotes a Duty Belt only when no belt is equipped, with confirmation in the Studio gallery. Existing belt and stock retained; no Campaign issue authority added. Rejected fits leave the original state unchanged. Focused acceptance pending.

ST17a: carried equipment purpose, separate capacity and field quantities, per-carrier content summaries, selection feedback and collapsed full inventory, reusing the existing placement/stock authority. Browser validation pending; final density and per-location camera review outstanding.

ST18–20 initial mannequin composition: opt-in detached body-region roots for garment and worn-gear thumbnails, including bare arms for sleeveless tops, trouser footwear, lower-leg and wrist context. Legacy item extraction remains unchanged. Visual framing, head accessory context, cache granularity and performance acceptance remain open.

ST27a: Studio backpack presentation order follows requested eight styles. Hydration remains resolvable for existing equipped saves but is not offered as a new selection. No pack capacity/compatibility or legacy persistence changes. ST27 rig control verification remains open.

ST21 initial correction: dedicated neutral D2 textile material removes inherited torso texture/vertex colors from connected fabric shells; existing swatch ledger and mask material preserved. ST23a: proximal shoulder markings, distinct sleeve-band positions, hide shoulder patches on bare arms. ST24a: curated field and civilian trouser palettes shared by edit and render validation; stored legacy IDs retained. Actual GPU color and clipping acceptance pending.

ST22a: slightly enlarged short-sleeve cross sections and proximal overlap, plus continuous cuffed lower shell clearance; no skeleton changes. ST26a: hide bare-feet/feet-none from new Studio selections, retain currently equipped legacy identity. Proper cargo shorts and visual QA remain open.

ST26b: actual cargo-shorts wardrobe choice uses existing authorized civilian light-trouser issue, knee-length upper fabric with pocket and hem, uncovered lower legs and dedicated solids. Base Shorts is hidden for new Studio selection; no new inventory identity or legacy save rewrite. Visual acceptance pending.

ST28–31 initial presentation architecture: remove independent Studio weapon/hip/chest idle offsets after solved IK; keep existing canonical transition owner; sparse deterministic gaze cues with true resting intervals and variable readiness cadence; equip feedback supersedes ambient gaze. Legacy preview unaffected. Explicit gesture cancellation, authored action poses, gear-specific interactions and device animation acceptance remain open.

ST27 user correction: Hydration Carrier is restored as the first actual backpack, before Assault Panel; existing compatibility and authorization retained. ST22 acceptance uses a 1e-6 float tolerance at the authored .52 sleeve boundary, retaining the geometry limit.

ST32a: Studio-only sight-inspection cue using existing canonical pose solver, short dwell mixed with low/ready/high poses in primary editing, and no idle head offsets during sight inspection. No gameplay aim command, firing or inventory changes. Secondary/one-handed inspections and authored manipulation actions remain open.

ST25: expose the retained blousing preference when low footwear forces an unbloused effective hem; boots restore the preference, explicit cuff choice replaces it. ST27b: regression coverage of all issued rig styles and rejected stale material edits; no new controls for fixed-pouch or fixed-harness models. ST24b: cuff/knit choices follow the selected shirt palette. Validation pending.

ST33a: read-only Studio animation sampling from existing Lab tracks in the primary inspection context, infrequent cue cadence, only with issued spare stock, interruptions on outfit/context/pointer changes. No gameplay state or ammunition exchange. Model-specific authored gestures and sidearm action integration remain open. Integrated browser validation required.

ST14b/ST15b: explicit Saved builds entry to the existing authorized primary workbench library, without auto-opening equipped build. Normal Edit attachments entry retains direct editing. Navigation differentiates the two intents and returns to exact operator/category; secondary state remains in session factory. Focused route tests added; integrated return-context review pending.

ST36a: suppress redundant WebGL paints during exact Studio resting frames while retaining scheduler polling and existing motion/equip feedback rendering. Saved-build empty state clears stale equipped hero and disables the editor until a valid selection is made. Visual/performance acceptance pending.

ST5c: atomic Unequip optional gear action through the existing standalone and contextual mode authorities. Required primary/clothing/footwear retained; no partial result if a storage fit fails; Campaign sidearm authority is not widened and required belt retained. Full accessory cosmetics and category-level clear remain open. Validation pending.

ST34/35a: Studio-only gear/helmet/wrist inspection gestures via existing held-one retention and single solved arm targets, with bounded head stretch and planted-foot knee-settle cue. Context checks, visibility/gesture interruption, no runtime gameplay inputs or state changes. Actual rendered contact, motion blends and device acceptance pending.

ST5d: category-scoped clear, head/wrist/knee cosmetic removal, shared Standalone/Quick/Campaign authority. Explicit confirmations; no primary/clothing/footwear removal, and no partial publication on incompatible fit. Added category transaction witness; runtime acceptance pending.

ST32b/ST37–38a: sidearm visual inspection cue sampled through existing sidearm pose inputs (no inventory changes), with context/gesture/visibility interruption. Expanded focused acceptance and actual browser saved-library return assertion; existing integrated suite covers desktop/portrait/landscape and authoritative Quick/Campaign commit/rollback. Native device visual review remains open. Model-specific inspection contact polish not claimed complete.

ST34b/ST38b: gate gear gestures to actual worn item kinds, exercise real rig finite transforms/unchanged scales and return-to-base endpoints for each cue, and fix browser saved-library witness to enter Weapons then restore original Head context for the remainder of the established smoke. Pending CI.

ST36b: cache the unchanged live Studio carry-placement ledger across pose frames, without sharing with thumbnail or clothes-only projections; clear on operator/snapshot change and disposal. Existing exact thumbnail key, bounded LRU, detached rig, renderer disposal retained. Native performance profiling remains open.

ST9b: initial camera focus reads currently selected valid detail choices, including pre-existing rear goggles/side mounts; last explicit edit only wins when still available. Added focused camera witness. No extra camera focus when the component key is unchanged.

ST32c: occasional one-handed primary inspection uses the existing model-aware held-one presentation solver, with gaze following the displayed asset. Exclusive ownership with existing authored visual action cues; no new weapon operation choreography or game commands. Remaining bespoke charging/magazine-check art and device visual judgment are not represented as complete.

## ST37–39 final release verification ledger
Deployed checkpoints: #2097–2102 (through 70dd38c), #2103 as 5bc76e2 with public Pages verification run 46329518206. #2103 passed all applicable integration/pose/Arsenal/performance checks other than D3.30, identical to the known deployed main witness 46314818557 (76 arrivals, 15 full squads, 12 terminal locked, 0 loops, 3346 searches; same two Vale cases). No gate changed.
Final successor: ST9b existing detail camera choice, ST32b/c sidearm and one-handed inspection, ST34b actual worn-item gates, ST36b carry placement cache, ST37/38 saved-build, mode transaction and rig endpoint witnesses. Integrated smoke covers desktop/portrait/landscape and contextual save/rollback; add head-category clear/undo draft isolation. All final-branch acceptance remains pending until exact revision CI and public build verification. Native iPhone visual judgment, bespoke asset-specific charging/check animations, full contact polish and independent known movement defect are open; do not relabel as completed just because code has landed.
