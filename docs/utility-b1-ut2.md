# B1 / UT2 — staged utility implementation

Stacked on Release A PR #2192 at 374667e. Do not merge this branch directly into main before A is reconciled and accepted.

## UT2.0 first checkpoint
- One shared pure reservation calculation for UI and authoritative flash authoring. Existing flash order IDs and save shape are retained.
- Exact-location inventory decrement shared with the deployed transaction; no changes to issuance, shared allowance, or effect parameters.
- Reject stale door-flash insertion anchors rather than silently inserting at the beginning of a plan.
- Distinguish missing target, exhausted team allowance and missing operator equipment at execution; failed validation never spends or emits an effect.
- Focused tests and existing HUD CI acceptance plus production build.

## Remaining stages
- UT2.0: complete end-to-end generalized item-specific deployment and campaign reconciliation before enabling additional items.
- UT2.1: implement fictional smoke effect, observation/presentation and recorded state.
- UT2.2: implement abstract fictional frag effect with game casualty/reporting integration.
- UT2.3: refine existing flash effect presentation, progress and replay.
- UT2.4: integrate selection, feedback, physical presentation and acceptance.
- Keep reserved items unavailable until issue, execution, effects, replay and reset work end to end. No gameplay effect changes in this checkpoint.

Verification is pending on the new head. Source changes alone are not runtime acceptance.
