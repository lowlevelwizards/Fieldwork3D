# Release A — tactical interaction clarity
Baseline: 24274e73e9b900e3340cb94fe9d08c70b7ecc869 (main, 2026-12-12).
## Findings
Person selection is already ID-based but the palette falls back to nearby people and collapses if no action exists. Patient selection is repeated. Electrical scope differs between HUD and palette. Windows, props, and firearms have physical order owners but lack direct stable selection. Watch handles use independent offset searches up to 200 CSS px. Existing physical/disclosure/plan rules remain authoritative.
## Scope and acceptance
- A0: explicit selected person or object owns context; no order mutation from a selection, no target substitution, stable scope guards, clear focus on dismissal or loss of disclosure.
- A1: person menu identity/status, single targeted treatment, common labels for equivalent actions; retain distinct approach/escort semantics and legacy self-treatment fallback. No empty-menu fallback to other targets.
- A2: one disclosure-gated presentation projection for pick/render, white proximity-scaled dots, small visual footprints and mobile tap targets; no replay/photo or hidden-world disclosure.
- A3: stable target window/covering, movable prop, firearm, electrical IDs; keep existing planner and execution validations, no auto-walk beyond existing contact adjustments. Evidence auto-collection and objective markers remain existing gold channels; no invented actions.
- A4: compact watch pill, deliberate expansion into a bounded linear row, no automatic expansion from selected watch, no aim/route mutations; collapsed single marker remains directly editable.
- A5: touch priority/gesture and stale-command guards, focused regression tests and TypeScript/build, exact-head CI; mobile rendered acceptance remains required before production.
## Boundaries
No changes to illumination, AI, ballistics, campaign economics or movement authority. Keep existing route and watch undo semantics. Do not merge/deploy without explicit release authorization and verification.
