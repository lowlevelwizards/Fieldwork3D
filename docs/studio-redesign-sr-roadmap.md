# Studio redesign — SR roadmap and design contract

Baseline main a2f005b, production Pages workflow 46226668166 verified public build. Source review and five user-provided iPhone screenshots show duplicated viewport controls, dense button rows, clipped vertical rail, small item shots, raw carry instance IDs and unstable framing. No new device/performance measurement yet.

## Retention
Keep mode transaction, canonical equipment/appearance/Arsenal/carry authority, compatibility, persistence/rollback, reference/preset libraries, navigation, stale-callback guards, existing assets and legacy opt-out. No movement, gameplay, storage-schema or model changes. Restore original Studio's neutral inspection backdrop, compact hierarchy, grouped categories, contextual bottom sheet, clothes-only inspection and authored thumbnails. Developer Lab retains unique diagnostics; no permanent debug button.

## Layout contract (SR1–2)
Portrait: compact one-row Back / Operators–Arsenal / Apply header, small identity row with callsign and overflow, large unobstructed character stage, one compact view menu, horizontal category navigation, one contextual bottom drawer. No side rail on phone. Drawer closes to restore stage; preserve touch targets and safe areas. Landscape: stage left, bounded editor right, compact header. Desktop: generous stage and bounded right/low editing panel; no arbitrary full-width toolbar. Use existing Fieldwork palette, brass primary action, muted text tabs, sage highlights, white card selection dot. Limit overview to roughly 8–12 visible action targets as later group navigation lands. Explicitly label icons; never shrink touch targets to hide crowding.

Prototype states: overview = header / identity / full viewport / category row; editing = same header / focused viewport / category row / item-material-detail drawer; carry = same header / compact viewport / single inventory drawer. Prototype is a design specification, not validated browser layout.

## Stages and gates
A SR0–5: baseline, hierarchy/prototype, shell, single viewport control owner, inspection framing/lighting.
B SR6–10: grouped navigation, one contextual drawer, thumbnail composition/pipeline, full catalog audit, appearance parity.
C SR11–16: carry names/capacity/quantity, identity/history, library, Arsenal routing/presentation, inspection/Lab.
D SR17–22: responsive accessibility, refresh performance, mode parity, actual contextual screenshots, cleanup, production cutover.
Commit stages to feature branch; batch releases only after critical build and smoke. Existing default route remains on main until release. Do not claim visual acceptance from a smoke pass; inspect real portrait/landscape contextual screenshots and verify previous Pages deployment before merging. Movement gate is out of scope; do not alter it. No deletion of legacy before parity.

## Acceptance
One control owner, no duplicate controls, no raw IDs in player surfaces, no outer scroll for standard operator editing, one intentional gallery scroll, usable viewport in both orientations, 44px touch targets where practical, stable camera and selection, no storage changes until explicit apply, rollback on save failure, no leaked resources. Record device and performance limitations honestly.

## Rolling release checkpoint — Release D / 3de08a9

Pages deployment 46277313086 succeeded, including public-build verification. PR #2084 passed 20 active checks, including integration and the Studio browser smoke. The full catalog sweep was not enabled on that branch. Earlier Release C sweep: 132 cards, 117 rendered, 10 intentionally empty, 2 restricted, 3 unavailable. Do not interpret the new wedge/NVG mesh resolver as a confirmed reduction of that count.

| Scope | State |
| --- | --- |
| SR0–8 | Shipped foundation, grouped navigation, compact drawer, camera and thumbnail composition |
| SR9–10 | Catalog sweep and clothing inspection shipped; full accessory/appearance parity and final missing preview review still open |
| SR11–16 | Carry, library, equipped Arsenal entry, inspection and debug separation shipped |
| SR17–18 | Responsive and caching improvements shipped; new acceptance branch improves touch targets, removes duplicate style declarations, stops hidden-tab idle scheduling and reuses camera vectors |
| SR19–20 | Mode smoke and contextual phone-sized captures exist; expanded catalog/overview/library/Arsenal acceptance pending |
| SR21–22 | Limited scoped cleanup; retain legacy fallback until visual and functional parity demonstrated; final cutover not declared complete |

The new browser checkpoint records catalog state counts and exception IDs, verifies overview space recovery and captures Carry, presets, Arsenal and workbench. Browser captures use Chromium with software WebGL, not a physical iPhone or GPU benchmark. No production movement/gameplay or saved equipment changes are part of this scope.

## Release E / 487bf80
PR #2085: 24 active checks passed; Pages 46282843267 verified public build. Browser audit: 132 cards, 118 rendered, 10 empty, 2 restricted, 2 unavailable (medical-trauma, utility-nvg). Wedge preview is confirmed rendered. Desktop cold/warm navigation samples 5675/419 ms; portrait 3686 ms, landscape 3506 ms. These are software-WebGL Chromium acceptance samples, not device benchmarks. Context loss count includes intentional disposal; it is not a standalone leak metric.

Parity branch: detached catalog copies of authored medical and NVG geometry, accessory coverage across facewear/eyewear/headsets/knees/wrist, and saved-look comparison via the mode-owned detached baseline. Comparison retires editable galleries and returns to the current draft without writing state. New branch validation and physical-device review pending. Keep legacy fallback. Do not declare full parity or final cutover until the remaining visual review and performance gates are met.

## Release F / 5ddf86c
PR #2086 passed all 23 active checks and Pages 46284506739 verified the public build. Full catalog 132 entries: 120 rendered, 10 intentionally empty, 2 restricted, no missing. Accessory catalog 31 entries: 26 rendered, 5 intentionally empty, no missing. Saved-look comparison passed desktop browser and lifecycle tests. Cold desktop/portrait/landscape samples 6015/4235/4183 ms, warm operator switch 455 ms in software WebGL. These are not controlled physical-device measurements.

Final-polish branch: combined inspection state repaint, explicit full-character framing for saved/library previews, unobstructed identity editing via detached projection, opt-in phase attribution for renderer setup/rig construction/first pose, repeated catalog and accessory audits. Still pending: validate this branch, review the actual visual captures, measure physical-device cold/warm performance and decide whether legacy opt-out can safely be retired. No movement, inventory or saved gear changes.

## Release G / 2529bf3
PR #2087 passed 24 active checks; Pages deployment 46286690929 verified public build. Equipment/accessory audit retained 120/120 and 26/26 renderable entries. Cold desktop/portrait/landscape samples 4428/3031/2738 ms; warm switching 321 ms. Opt-in CPU timing attributed about 12–13 ms to renderer setup, 1051–1092 ms to rig construction and 334–364 ms to first pose/draw. Individual software-WebGL runs vary; this is not a controlled speedup claim.

Reviewed Release G browser captures (including actual Quick Play and Campaign hosts). Remaining visual defects: narrow portrait overview can clip the weapon, initial catalog selection can be outside the visible horizontal rail, contextual acceptance screenshots were obstructed by the rename menu, identity preview can face away from the viewer. Completion branch: lazy wardrobe construction in the unified preview, camera fit from centered visible box with perspective/depth padding and actual viewport dimensions, explicit front/back views, initial equipped-card centering, compact phone drawer, contextual overview and editor captures with menu closed. No gameplay changes. Retain fallback and record any remaining gaps rather than declare legacy code safe to delete without full validation and physical-device review.

## SR21–22 route retention audit
The default production entry already selects the unified Studio for menu / Quick Play planning / Campaign home. The legacy bridge is not dead code: replay, active contract, mission phase, explicitly disabled unified entry and failed dynamic mounts still depend on it. The standalone legacy operator page also owns graphic-lighting and quality diagnostics used by development captures. Do not delete it wholesale or redirect these routes to an editable transaction. Keep the narrow compatibility and diagnostic boundaries until replacements exist. This is a deliberate retained dependency, not a duplicate player-facing normal entry.

Closeout branch restores the original Studio's individual saved-appearance reset through the existing validated wardrobe operation; the action affects appearance only, keeps inventory and other operators, remains undoable, and prompts for confirmation. Side/front/back view shortcuts remain inside the View menu. No additional permanent buttons. Final browser checks and physical-device visual/performance review remain necessary.

## Release H / 03d4983 — validation evidence
PR #2088 passed 26 active CI checks. All 146 renderable catalog previews remain present. Software-WebGL rig construction measured 133–144 ms (previous 1051–1092 ms), first pose/draw 515–599 ms, whole cold navigation 2741–4478 ms (essentially unchanged from Release G). The lazy path moved some work into first pose, so do not present the rig-only reduction as equivalent end-to-end acceleration. Reviewed actual portrait/landscape contextual captures: full overview now contains the character and weapon; equipped-card centering works; both contextual modes have unobstructed overview and editing captures. Category focus intentionally crops the full operator. The newly added front shortcut initially used authoring rather than world axes; corrected in the closeout branch against the heading-zero coordinate contract. Physical device timings remain unmeasured.

## Release I / a845840 — functional closeout
PR #2089 passed all 16 active CI checks; full catalog retained 120 equipment and 26 accessory previews, no missing entries. Quick Play explicit commit and Campaign save failure rollback passed. Software-WebGL cold load desktop/portrait/landscape 4845/3005/2858 ms; rig construction 137/150/141 ms, first pose 587/526/558 ms, warm switch roundtrip 533 ms. No claim of controlled device speedup. Release I deployment verification is recorded separately by Pages workflow. The closeout validation branch converts the full catalog audits from informational missing counts to hard regression gates, exercises individual appearance restore and history in a real browser, and applies the same catalog gate to subsequent Studio redesign branches.

### Remaining external acceptance (physical device)
On an actual phone, open the normal game entry and enter Studio from Quick Play and Campaign, test portrait/landscape overview and editing, rotate and pinch, select a card, change skin tone and restore it, compare saved look, enter/exit Carry and Arsenal, and verify staged changes do not publish until Apply. Check cold-open responsiveness and repeated operator switching; note device/browser, orientation and whether the first visit or repeat. For development profiling, append `studioDebug=1` to the game URL; the browser performance timeline records the renderer, rig and first pose phases. Do not enter personal save data into a public report. Keep legacy opt-out and read-only/diagnostic routes per the retention contract. The original roadmap explicitly preserves these routes, so do not count deleting them as an unmet deliverable. User visual approval and physical-device profiling cannot be inferred from automated browser results.
