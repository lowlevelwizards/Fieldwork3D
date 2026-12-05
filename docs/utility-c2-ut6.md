# C2 / UT6 — protective equipment (gameplay only)

Baseline: main 5787715, prior to C1 integration. The existing armor, weapon retention, fixed-step orders, movement motor, shared pose director, campaign and replay remain authoritative.

| Batch | Implementation checkpoint |
| --- | --- |
| A / 0–2 | Independent compact/heavy issue and condition, save/preset migration, mass/bulk, simplified shared meshes and selectable preparation cards. |
| B / 3–4 | Authored raise/lower/set-down/retrieve actions, fixed-step ownership and cancellation, disabled state, abstract resolved-hit protection, recorded shield-stop evidence. |
| C / 5–6 | Existing movement burden and weapon retention, hand compatibility, explicit set-down for incompatible actions, support-wrist IK integration, held/grounded 3D and floor-plan presentation. |
| D / 7–8 | Tactical controls and projected orders, Quick Play/Campaign/Studio equipment selection, reusable Campaign stock, condition-preserving return/loss settlement and After Action reporting. |
| E / 9 | Targeted lifecycle, real GO, impact, archive validation, stock exchange tests and production build workflow. Latest-head CI and manual browser/device acceptance remain required. |

## Deliberate implementation boundaries

- Equipment profiles and model dimensions are fictional game/art quantities. Protection uses the existing resolved-hit categories; it is not independent ray-intercepting world cover.
- Reloads and two-handed tasks require setting the shield down. An unslung primary is placed using existing retention authority; deployment starts that shield grounded rather than hiding a held weapon.
- Grounded presentation is attached to the issuing actor's rig; no independent shared pickup/transfer system or shield collision motor.
- Studio uses schematic selection cards and the actual shared operator preview, rather than separate rendered thumbnails.
- Dedicated impact reaction polish, detailed markings and manual device visual checks are not certified by these commits.
- Legacy kits do not acquire a shield by default. C1 #2198 remains separate and needs reconciliation before a combined release.

The earlier foundation/real-GO checkpoint passed its targeted tests and production build. Subsequent integration invalidated that checkpoint as release evidence. A TypeScript portrait identity mismatch was corrected; latest-head acceptance must pass before merging. Selection exists only on this draft feature branch, not deployed production.
