# D2B — evidence-led experience refinement backlog
Status: proposed implementation scope, not production changes. Evidence baseline 28f3071d843ac7c04ad91f67092db012cd3b0148, verified UT8 run 47664877132. Subsequent closeout/performance jobs pending at time of writing. Use the existing command, preparation, simulation, audio and rendering authorities; no parallel state owners.

| ID | Priority | Scope and evidence | Acceptance |
| --- | --- | --- | --- |
| B01 | P1 | Compact responsive tactical dock: initial legacy landscape HUD extent 50.4% of height, portrait watch wraps from 198 to 258 px | Three viewports, stable primary controls, no overlap/overflow, preserve camera/route and handover hit targets; compare actual world-visible area |
| B02 | P1 | Context hierarchy: ordinary pure selector 9 options, live palette 5 primary plus separate state strip; mixed projection 20, advanced mapped primary | Keep common actions visible, progressive disclosure of relevant secondary actions, consistent accessible identity, no new command handlers |
| B03 | P1 | Touch history and correction: BACK is a deletion edit, keyboard undo recovers, redo re-applies | Explicit touch-accessible Undo and Redo semantics, cancellation first, sync-group preservation, no silent deletion |
| B04 | P1 | Quick Play prep: 73–80 rendered controls; preview below viewport on all three; 3 native light/NVG selects | Persistent visual stage, one contextual drawer, visual choice cards/toggles, keep compatibility, stock and save ownership; test actual preview visibility before scrolling |
| B05 | P1 | Readiness panel aggregate text despite per-member computed capabilities | Individual operator capability icons and clear compatibility/availability; preserve disclosed intel boundaries, show missing capability without mandatory equipment |
| B06 | P1 | Mission closure clarity: capture subject may remain outside exit while leader arrives; living left behind remains available in career | Distinguish objective success, custody, recovery and withdrawal; correct contextual status and guidance; no hidden intel or automatic campaign penalties |
| B07 | P2 | Typed utility targeting collapses to FLASH · TARGET in world preview; depleted optional utilities inconsistent | Distinct preview, cancel, queued and receipt states, identity consistency; use existing authoring and stock authority |
| B08 | P2 | Animation A0 pivot grip error 9.71 local units, injured ankle gap .84 and one unreachable leg; A2 run/stop/wounded have unreachable-leg samples | Reproduce with actual rig and visual clips; compare target alignment and continuity across current weapon families, retain contact/pose authority |
| B09 | P2 | Low-light and occluded operator readability | Preserve friendly identification, known interaction markers and sight boundaries; verify actual dark/normal captures and physical device; never expose undisclosed enemy/objective |
| B10 | P2 | Semantic audio mapping: 92/457 retained events map to this selector; other paths not counted | Audit command, objective, interruption, closure, equipment cues for meaningful feedback, duplicate suppression, mute/replay; actual listening gate |
| B11 | P2 | Camera navigation takes three inputs; layout preference five to floating incl reselection | Shorter unobtrusive path and preserved view preference; no gesture regression |
| B12 | P2 | Browser responsiveness baseline pending; earlier headless simulation CPU is not rendering FPS | Measure frame intervals, input acknowledgment, cold/warm preview, long frames and resource reuse; compare on same host and actual devices |
| B13 | P1 investigation | Legacy door fixture unresolved, not confirmed production defect | Derive target from actual rendered/projection authority; reproduce genuine reachable door and distinguish interaction, visibility and fixture coordinate failure |

## Release batches
1. UI1 B01–03: tactical viewport, contextual hierarchy, touch correction.
2. UI2 B04–05: visual preparation and per-operator readiness, shared equipment state.
3. UI3 B06–07: operation continuity, typed action feedback.
4. UI4 B08–12: targeted pose/readability/audio/latency refinement after evidence; B13 investigate before selecting a production fix.
Each batch has focused contract and real browser acceptance; retain a documented baseline and verify production before next release. Do not infer performance from software rendering or subjective quality from counts.

## Open audit gates
Expanded closeout/performance run, real complete campaign mission closure/debrief and continuation, complete world-coordinate interaction parity, actual fitted NVG and light visual/activation journeys, physical iOS/device performance, subjective listening/animation assessment. Unverified features stay unscored. Utility paired comparisons and equipment economy remain D2A.4/5 and final D2A.6 work, not automatically completed by D2A.3.

## Closeout evidence addendum (47666410719)
- B04/B05/B09: actual portable light + monocular issue→generate→activate/deactivate passed 3/3 viewports, readiness updated 0/4 to 1/4. Keep existing behavior while simplifying UI. Dark URLs captured; subjective low-light quality still open.
- B12: initial CI rAF medians ISO planning 117–317 ms, executing 133–417 ms, floor plan 50–100 ms, tiny n=3–48; not physical-device FPS. Prioritize consistent host measurements and tracing before optimization.
- B14 P1 investigation: isolated landscape handover fixture failed >=46px height and >=180px width gate; desktop and portrait passed. Retest with mobile viewport meta and measured bounds; actual eligibility and command click remain required. Do not assume regression yet.
- B15 P2: cloned After Action 320x568 rank list extends 34px past visible body, no horizontal overflow. Preserve accessible scroll and rank visibility; test current compact layout and real debrief before redesign. 
- Two older browser runners had confirmed stale UI navigation (carry-copy parent disclosure; unified Dispatch Studio entry). Corrected tests, no production changes. 
