# UT0 — Utility census and Release A boundaries

Source-level audit, not a browser/runtime acceptance report. Retain the existing action, inventory and execution authority described in R6.0; presentation must not grant stock or reveal unobserved world state.

| Item or family | Observed implementation | Disposition |
| --- | --- | --- |
| Flashbang | FIELD_ITEMS usable; physical stacks, deployed quote/spend, live order and shared mission cap. Legacy tactical slot is not the physical quantity. | Retain; UT1 clarify availability; UT2 presentation/effects. |
| Smoke | Legacy tactical slot exists; FIELD_ITEMS.smoke explicitly unavailable. | Mark unavailable, preserve IDs; UT2 investigate live implementation. |
| Fragmentation grenade | FIELD_ITEMS.frag explicitly unavailable. | Do not advertise as deployable; UT2 verify existing effects separately. |
| Door charge | FIELD_ITEMS door-charge explicitly unavailable. | UT3 investigate. |
| Wedge | Physical stacks, equipped wedge tool, entry-method verdict and reusable return path. | Retain; UT3 verify lifecycle and accessibility. |
| Mechanical entry tools | Ram/pry/cutter have distinct existing entry-method identifiers. Lock pick is a baseline action. | Retain existing distinctions and compatibility; UT3 review. |
| Chem light | FIELD_ITEMS chem-light explicitly unavailable; helmet visual accessories are separate. | UT4 investigate marking; do not equate cosmetic mesh with gameplay. |
| Under-door camera | No matching field-item ID in the current inventory; live functionality not established by this audit. | UT4 investigate before promising capability. |
| Restraints | Legacy zip-tie marked unusable; equippedRestraintCharges returns zero; context expressly describes non-consumable restraint. | Preserve current behavior in A; revisit policy in UT5. |
| Breaching shotgun | No dedicated field-item ID; weapon and door-action linkage not established by this audit. | UT3 verify separately. |
| Ballistic shield | No field-item ID; no verified live integration from this inspection. | UT6 investigate. |
| Flashlight | utility-light catalog entry and tactical HUD field-light control. | Retain; separate lighting work owns effects. |
| NVG | Independent nightVision issue, legacy utility-nvg retained for compatibility, tactical HUD control. | Retain; avoid duplicated mass or equipment selection. |
| Radio | Default legacy utility-radio, catalog states gameplay integration pending; visual and loadout references exist. | Mark role honestly; preserve ID, defaults and saves until migration is designed. |
| Medical | Separate medical target-choice and order architecture; old catalog wording says pending. | Retain medical system; do not replace authority with utility UI. |

## Release A implementation

- Use existing deployed inventory and mission allowance for read-only presentation.
- Make selected-operator availability distinct from shared allowance; keep authoring and fixed-step GO validation authoritative.
- Do not replace legacy slots, change defaults, migrate saves or alter stock consumption in this release.
- Improve empty/unavailable messaging without changing combat effects, movement, door physics or NPC behavior.
- Keep later-stage utility implementation out of A.

## Verification

Regression tests should cover empty inventory, positive shared allowance with empty selected operator, exhausted shared allowance, missing selection, and unchanged legacy callers. Browser checks should cover changing operator, planning/resuming, existing tool actions, mobile context palette and loadout editing. No runtime validation is claimed by this document.

## UT1 implementation closeout

- Tactical HUD and palette use the selected actor's unqueued flash allowance; target rejection distinguishes depletion from invalid targets.
- Existing door-tool actions retain IDs and authority; clearer labels and depleted wedge placement state do not affect retrieval.
- Automatic and legacy carry editors share operational/future classifications and quantity caps. Unissued HQ wedge stock is additive to existing carried pieces, unlike the total flash reservation.
- Campaign quick kit uses direct quantity steppers with existing campaign transaction quotes, and preserves dedicated illumination and night-vision controls.
- Equipment gallery details show actual catalog roles. Reserved items remain in a collapsed disclosure, and archived cuffs are excluded.
- Focused tests are wired into the existing HUD critical workflow, including a production build.
- No changes to gameplay effect simulation, equipment IDs, issuance transactions, save schemas or restraint policy. Browser/mobile and live gameplay checks are release gates, not claimed as completed by source inspection.
