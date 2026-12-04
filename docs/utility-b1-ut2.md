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

## Remaining implementation sequence (B1 rolling batch)
1. Typed utility order identity while preserving the legacy flash plan discriminant; per-item reservation and exact deployed stock authority. Unknown or disabled items fail closed.
2. Fictional smoke lifecycle: bounded session-owned effect, deterministic aging, shared optical query, snapshot/restore, and disclosed presentation. Do not conflate smoke with physical collision.
3. Campaign issue/settlement: new items require explicit supply authority, migration, preparation limits and after-action settlement; never grant stock by changing a catalog boolean.
4. New utility targeting through the existing target-mode owner, action palette and plan lifecycle; clear labels and cancellation. Only enable fully integrated items.
5. Abstract game-only fragmentation effect and existing casualty/report attribution; flash presentation parity; pooled rendering and replay disclosure.
6. Acceptance: existing flash and wedge regression tests, new per-item stock and history tests, full production build, browser verification and safe integration after A.

No new real-world equipment specifications or physical-effect calibration are required. The effects are deliberately fictional game mechanics.

## B1 implementation pass

The feature branch now connects typed throwable orders, item-specific stock and reservations, smoke observation effects, abstract game injury events, campaign purchasing and settlement, contextual selection, presentation, and replay state. Legacy flash orders retain their original default identity and shared allowance. The critical workflow includes new integration tests. This is a first-pass integration, not release acceptance: automatic squad refills, distinct carried/held models, final audiovisual polish, and personal-replay smoke disclosure remain outstanding. Browser acceptance and current-head CI must be reviewed before release. This PR remains stacked on Release A; no production merge is implied.

## B1 closeout pass
- Finite per-item operator and squad refill (including unified placement validation) restores only remembered layouts and exposes partial stock shortfalls.
- Stylized carried and in-flight props distinguish the three types; legacy exterior still has four fitted sockets and does not fabricate additional visible mounts.
- Personal replay smoke uses bounded captured observer evidence. Old or unsupported frames fail closed. Smoke graphics and semantic cues remain non-authoritative.
- Regression coverage includes stock exhaustion, refill quote/commit agreement, item identity, personal replay and mobile/desktop preparation browser fixtures.
- Previous revision `8eff63b` passed the utility HUD, equipment, renderer and V19 disclosure gates. Geometry baseline drift and D3 movement failures remain outside B1; final head must pass its targeted acceptance before release.
