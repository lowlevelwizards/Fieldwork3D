# Priority 1.1 — Fast equipment preparation: implementation and audit

## Goal and acceptance scope

The selected case remains the anchor for preparation. The operator's mission kit is the primary working surface; full Operator Studio remains the deeper customization destination. The same campaign state and existing save path own all committed equipment. No alternate kit inventory or duplicate reserve ledger.

| Requirement | Implementation |
|---|---|
| Recognizable operator editing | Explicit slot labels and edit destination; operator cards open preparation from every campaign briefing. |
| Fast primary/secondary changes | Shared quick kit, adjacent weapon selectors, existing serialized primary ownership, authored secondary eligibility. |
| Protection and utilities | Direct armor, helmet, utility, medical and field-item selection; existing policy and carry fit applied. |
| Quantity controls | Visible one-click refill, optional exact primary/secondary round and medical quantity controls, bounded field counts. |
| Finite stock | Round delta deducted/returned to existing HQ pool; medical pack transaction; existing wedge and flash reservation contracts. |
| Secondary consistency | Same catalog names as Studio, explicit none, stable identity, stock-backed initial issue, carry checks and mission closeout persistence. |
| No redundant navigation | Removed detached native weapon picker and duplicate refill controls; selected case, operator and expanded quantities survive refresh. |
| Gameplay trade-offs | Candidate protection, mobility, mass, supply capacity, condition and role; stock/carry restrictions exposed before commit. |

## Audit findings and refinement pass

1. **Ownership and conservation (high):** Standalone Studio sidearm issue was not a campaign transaction. Adding it directly would grant free ammunition. Introduced campaign-specific issue/quantity transactions, returning existing rounds before selecting a different model; same-model selections are no-ops. Mission settlement now persists actual remaining sidearm ammunition. Kit presets preserve the recipient's sidearm in both carry modes. Unified refill quotes and commits share the carry-aware path.
2. **Historical policy (high):** Secondary availability must not silently bypass Dispatch restrictions. Added an explicit secondary-model content kind and a small generic modern-US curated set. Older/Russian references without assessed choices remain restricted; global scope permits all implemented models. These are game-catalog choices, not historical agency issue claims.
3. **Clarity and navigation (high):** Duplicate refill/picker DOM construction was unnecessary even when removed after render. Removed the construction itself, elevated preparation ahead of career details, and made briefing operator shortcuts consistent across modes.
4. **Stock truth (high):** Flashbang availability is a squad reservation, wedges are finite issued pieces, medical supplies use whole HQ packs, and ammunition is an abstract common HQ reserve. Labels distinguish these. Exact medical edits are atomic and do not refund a partially used pack. Increasing issue consumes one whole pack; unused contents are not credited.
5. **Carry capacity (high):** An available HQ quantity is not necessarily physically carryable. Quantity choices preview the same pure transaction used for commit. Unified ammo refill selects the largest achievable partial issue rather than failing a full requested refill.
6. **Visual hierarchy (medium):** Pair primary and secondary; show frequent controls without opening Studio. Exact quantities are disclosed only when needed. Use 44px touch targets, numeric input sizing, wrapping, accessible control labels, and compact responsive grid.
7. **Regression risk (high):** Source assertions referring to removed controls and old read-only secondary states were updated to the actual shared paths. Expanded domain tests and responsive browser acceptance, including exact ammunition issue persistence and case return.

## Deliberate decisions and limits

- No new per-caliber economy or serialized sidearm procurement system. Sidearm bodies follow the existing nonserialized equipment issue abstraction; primary weapon ownership remains serialized.
- The sidearm selector requires a compatible belt/carry fit; it does not silently replace unrelated equipment. Modern curated catalog choices are deliberately conservative.
- Exact quantity increases are bounded to existing configured issue targets; existing larger loads may be reduced. The existing medical pack economics are retained.
- Full Studio remains the place for complex appearance and attachment changes; this change does not recreate the 3D customization workspace.
- Existing post-acceptance phase locks remain. The already-authorized pre-GO field consumable editor is unchanged; weapon/armor issue is performed before accepting the case.
- Verification: source review and staged acceptance additions are committed. A green run for the final branch and actual browser screenshots are required before declaring the release verified. No production deployment is asserted here.
