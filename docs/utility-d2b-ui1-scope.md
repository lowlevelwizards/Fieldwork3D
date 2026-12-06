# D2B.UI1 — Tactical interaction refinement
Stacked on verified D2A audit PR #2204 at bf8ea2c; main unchanged. Release as compatible batch after audit integration. No changes to simulation command authority or order lifecycle.

## Stages
- UI1.1: short landscape dock: place context and operator state in one responsive row above existing squad/actions. Preserve separate centered handover row, real measured HUD height, floating preference, accessible target labels, 44px state and common action height. Target <=160px on 844x390 common production context (legacy baseline ~197px; compare matched legacy and production separately). Test actual rendered bounds/hit targets and no horizontal document overflow; no claim of opaque area from bounding box. Keep portrait and desktop layout unchanged in initial pass.
- UI1.2: explicit touch history: preserve distinct BACK cancellation/removal semantics, expose existing UNDO/REDO authority; no duplicate edit state. Validate undo/redo for author, removal and sync edits, cancellation first, no accidental deletion, keyboard parity.
- UI1.3: context grouping: preserve primary actions, progressive disclosure for advanced/rare actions, keep target identity and disabled/depleted state; no loss of commands or hidden information. Medical patient selector must stay reachable; bound overflow and focus. Compare ordinary, door, person, casualty, utility and mixed contexts. Both dock and floating.
- UI1.4: resolve door-context fixture with actual projection/known-door selection, preserve no-hidden-intel and actual reach; distinguish fixture failure from real command failure. Typed targeting and feedback improvements as compatible follow-up; no behavior alteration without evidence.
- UI1.5: verify desktop 1440x900, portrait 390x844, landscape 844x390 and narrow 320 where useful, actual touch/pointer; compare audit evidence and inspect screenshots. Test readiness deployment, replay/restart, handover, no horizontal document overflow, no unexpected browser errors. Physical Safari and complete live campaign closeout remain separate gates. Merge/deploy only at verified release checkpoint; no production release queued by this stage.

## Current implementation
UI1.1 CSS only plus actual browser extent and hit-test assertions, pending verification. Other stages open.
