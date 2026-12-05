# C2 / UT6 — protective equipment (gameplay only)

Baseline: main 5787715, prior to C1 integration. The existing armor, weapon retention, fixed-step orders, movement motor, shared pose director, campaign and replay remain authoritative.

| Batch | Implementation checkpoint |
| --- | --- |
| A / 0–2 | Independent compact/heavy issue and condition, save/preset migration, mass/bulk, simplified shared meshes and selectable preparation cards; actual shared-renderer thumbnails in Studio/Quick Play. |
| B / 3–4 | Authored raise/lower/set-down/retrieve actions, fixed-step ownership and cancellation, disabled state, abstract resolved-hit protection, recorded shield-stop evidence. |
| C / 5–6 | Existing movement burden and weapon retention, hand compatibility, explicit set-down for incompatible actions, support-wrist IK integration, held/grounded 3D and floor-plan presentation; recorded impact accent and condition marks. |
| D / 7–8 | Tactical controls and projected orders, Quick Play/Campaign/Studio equipment selection, reusable Campaign stock, condition-preserving return/loss settlement and After Action reporting. |
| E / 9 | Targeted lifecycle, real GO, grip contact, impact, archive validation, Campaign issue/settlement/reissue tests and production build workflow; focused Chromium acceptance at desktop, portrait and landscape sizes. |

## Deliberate implementation boundaries

- Equipment profiles and model dimensions are fictional game/art quantities. Protection uses the existing resolved-hit categories; it is not independent ray-intercepting world cover.
- Reloads and two-handed tasks require setting the shield down. An unslung primary is placed using existing retention authority; deployment starts that shield grounded rather than hiding a held weapon.
- Grounded presentation is attached to the issuing actor's rig; no independent shared pickup/transfer system or shield collision motor.
- Studio and Quick Play use the shared model thumbnail renderer, with a schematic fallback. Campaign retains schematic cards.
- Impact recoil and condition markings are presentation-only and use the existing authored pose/clock. Physical-device visual judgment remains outside automated browser acceptance.
- Legacy kits do not acquire a shield by default. C1 #2198 remains separate and needs reconciliation before a combined release.

The integrated checkpoint 8d5b373 passed the UT6 tests/build and 58 workflows; AD10 exact site-generation drift remains a separate failure. Closeout checkpoint 07a190f passed the expanded UT6 tests, production build and Chromium equip/remove + thumbnail smoke at all three viewport sizes (run 47489000522). Subsequent quote and Campaign settlement refinements require final-head verification before release. Selection exists only on this feature branch, not deployed production.
