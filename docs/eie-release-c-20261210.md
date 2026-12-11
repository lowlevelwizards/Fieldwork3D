# EIE Release C — living NPCs and shared weapon presentation

Baseline 980b130a97d30c1ab38320f494069ec72b97a12b (Release A deployed). Release B remains independent in PR #2244; its D3.30 physical gate failed and is not waived. This is a fictional game presentation and ambient activity pass.

## Existing ownership and audit
- Encounter director assigns functional activity and seeded readiness before normal routine generation. Site index, perception, search, authored observation, active-contact positions and cover already have owners; no parallel tactical-position system.
- Quiet routines use existing cached navigation, bounded elective work scheduling and movement motor. Physical clearance, sound/contact interruption, custody and route failure behavior remain authoritative.
- Generated room polygons were used by initial activity selection but not by routine/fixture lookup. Correct those inconsistent geometry queries.
- The shared weapon pose policy already resolves ordinary idle/move to low carry. The renderer was feeding passive aim into idle-life eligibility and looking up activity by an assumed guard index only. Use live activity with recorded-site fallback, the already computed presentation aim, and existing exclusive action restrictions.
- The default weapon configuration already has sling-none. Use the real attachment setter for fresh generated career NPCs, not an invented hanging weapon state. Explicit operator/legacy loadouts are not touched.

## EIE4
- Increase quiet routine participation for generated careers; keep non-career default probability and existing patrol eligibility.
- Add at most one extra physically checked local stop for quiet idle occupants. Polygon clearance, furniture, doors, every sampled leg and runtime path verification stay in force. No extra runtime movement controller.
- Use one shared fixture vocabulary for generation, routine station selection and runtime observation. Preserve initial quiet facing rather than arbitrarily redirecting passive occupants; refresh ordinary idle facing after a completed journey, and do not keep an old inspection target when it is no longer local.
- Reduce initial delay for career occupants with an actual routine using the same existing random draw. Group identity and patience retain the existing dwell policy; no new combat or morale traits.
- Existing active-contact cover, patrol and observation logic unchanged. No unsupported seated, working, social or tool animation promises added. More extensive room-to-room ordinary activities require further authored interaction support; this candidate expands local activity and retains existing connected-area patrol behavior.

## EIE5
- Shared low carry and existing active/exclusive state priorities; no weapon geometry or firing math changes.
- Seeded sling appearance follows actual catalog equipment for fresh career group issue. Opportunists/fugitives receive none; other group profiles have bounded variation. These are proposed fictional appearance distributions, not measured real-world rates.
- Weapon custody/disarm, retention, holster and pickup authorities unchanged. An armed NPC is not depicted as stowed or unarmed merely because of an ambient label. No new autonomous stowing state is introduced.
- Regression tests cover deterministic variety, physical room footprints, real fixtures, legacy and fresh equipment issue, shared passive pose and route/motor delegation with custody interruption.

## Verification and remaining gates
- Candidate branch does not contain Release B; reconcile shared workflow file when both are ready.
- Existing Step 4 focused and paired checks retained; include new tests and existing routine/fixture regressions. Exact-head CI and live mobile visuals remain pending.
- No exact user operation seed or real-device timing trace was available. No claim of live performance or visual acceptance. Cover/alert behavior is retained rather than retuned; further tactical or autonomous weapon handling changes are not in this candidate.
