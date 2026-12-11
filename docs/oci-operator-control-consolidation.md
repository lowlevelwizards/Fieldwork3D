# OCI — Operator control and person interaction consolidation

Baseline: 34b051ca75faffae674c62b8e7fb8e910de0030f. This is a rolling implementation, not a completion claim.

## Audit and release boundaries
- OCI-0: existing source authorities: equipment-loadouts, equipment-weapon-ownership, campaign-state, roster, equipment-deployment-snapshot, grounded-primary, secondary-switching, context-actions, tactical-hud/palette, civilian-context-selection, order-interactions, civilian-response, operation-outcomes, replay. Preserve explicit primary-none, exact serial identity, existing physical contact and fixed-step authority. No duplicate equipment ledger or NPC state machine.
- OCI-1: expose primary None in HQ/Studio/Quick Play, return exact body and accessory stock and carried rounds, zero primary ammunition, preserve sidearm and other kit, verify ownership, presets, save round-trip, restock and reissue. Existing reader restricts absent primaries to career pistol-only; remove that restriction only alongside unarmed deployment and readiness verification. Existing Quick Play capture rejects primary-none. No phantom firearm or ammunition.
- OCI-2: reload in mounted state slot when firearm drawn, holstered draw in same slot, switch/holster secondary. Deliberate field placement must extend grounded-primary registry with explicit placement intent, disable automatic pickup of deliberately dropped weapons, distinguish sling from drop, support recovery/ownership/mission settlement and replay. Validate loaded vs spare rounds and exact item identity; no free stock or teleport.
- OCI-3: consolidate public commands into CALM and STAY HERE plus RESTRAIN; retain old identifiers for existing orders/replay. CALM changes fear/cooperation only; STAY stops movement and allows posture appropriate to danger; restraint is physical custody, never equated to cooperation. Voice availability and GO validation share predicates; no hidden target selection. Follow/come here/evacuate remain explicit. Preserve appropriate person-specific actions. Remove redundant buttons, not meaningful decisions.
- OCI-4: independent fear, cooperation, movement intent, custody and medical state; derive projections from existing actor fields, no second simulation. Restrained persons may follow; wounded and rescue cases require distinct handling. Passive calming is bounded and danger-aware; no per-frame allocation or bypass of player orders.
- OCI-5: contextual person folder and consistent terminology/markers; avoid path creation on person tap; prioritize eligible actions, distinct status/feedback, keyboard and mobile 44px reach. Keep animations, focus, planned order and replay consistency.
- OCI-6: handover derives actual custody and medical/objective resolution, not arbitrary click completion. Do not credit get-down alone as rescue extraction; safe ordinary civilians do not need cuffs. Preserve mission-specific extraction and campaign consequences.
- OCI-7: reconcile compatibility, remove redundant new-authoring paths while retaining historical readers, verify deterministic replay, inventory conservation, mobile rendering, performance and full CI. No merge/deploy claim without evidence.

## Initial implementation
OCI-2 first slice: quick reload priority; dedicated draw remains when holstered; unarmed reload is disabled. Update prior patrol regression contract to reflect requested behavior. Remaining stages are not complete.

## Consolidation follow-through
- Primary-free save/read, Quick Play, Studio and campaign preset transactions use existing equipment authorities. Reissue uses an owned matching serial; no implicit long gun or rounds.
- Deliberate placement uses the existing world registry and does not auto-recover. A clean scene handover or confirmed secured recovery returns the exact item; otherwise the exact serial is removed from owned stock. Receipts are applied at operation settlement, not by the UI.
- CALM and STAY HERE use independent fear and movement/custody signals. Passive reassurance reads confirmed observer evidence on the existing low-frequency tick. Recent danger suppresses it; no automatic escort or restraint.
- Person-focused selection and execution use the same owner restriction for loose firearms; grounded primary controls use the actual carried state.
- Added regression cases for primary-free persistence and presets, exact serial settlement, deliberate recovery, and visibility-gated reassurance. Updated existing action census and browser weapon selection assertions to reflect the added command and explicit None option.
- Release acceptance remains contingent on actual CI outcomes and deployment verification. No workflow failures are to be waived to claim completion.
