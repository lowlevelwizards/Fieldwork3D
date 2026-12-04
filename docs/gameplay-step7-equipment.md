# Gameplay Step 7 — equipment worth choosing

## 7.0 audit (baseline 8560ed43)
- Four primary simulation classes already own cadence, reach and handling; catalog family/attachment response is a bounded overlay. Keep existing ammo identity, physical fire clearance and seeded shot resolution.
- The active secondary has its own state, timing and ammunition. Preserve explicit switching and inventory ownership.
- Armor has three functional torso classes and two head protection states; wardrobe shells are explicitly cosmetic. Do not quietly turn existing cosmetics into stronger armor or change saved protection condition.
- Equipment mass and deployment mobility already exist. Bulk and real carried magazines need an audit; do not introduce a parallel movement motor or stamina system.
- Campaign handling skill already affects acquisition; use the same skill authority, not a new progression tree.
- Campaign kit screens already expose mass/mobility; Studio needs a compact simulation-derived comparison.
- Existing D3 physical gate is a known separate release concern. No movement geometry, safety, wound severity or ballistic penetration rewrite is in scope.

## Stages
A (7.0–7.2): shared game-role projection, broad handling identity, deterministic checks.
B (7.3–7.6): protection/readiness, bounded burden, secondary/attachment and skill consistency.
C (7.7–7.8): presentation, focused checks, manual play acceptance, release only after previous Pages build verified.

No new gun models, item tiers, save schema, micromanagement, or real-world ballistic claims. Game quantities are abstract.

## First rolling implementation batch
- 7.1–7.2: modest fictional class timing and configured inertia contrasts; no changes to ammo, damage, collision or firing authorization.
- 7.3: explicit protection profile matching existing armor classes and integrity. Cosmetic plate styles remain cosmetic; explicit separate light/heavy issue tiers are a follow-up, not silently migrated.
- 7.4: bounded additional catalog bulk in the existing mobility scale; no movement below the current floor. Primary magazine mass and distribution are not newly modeled.
- 7.5: existing attachment/secondary gameplay authority is reused in summaries; no new secondary timing or inventory mutation.
- 7.6: shared acquisition skill factor and modest manipulation-only reload skill factor. Physical access remains unchanged.
- 7.7: role/trade-off hints in quick kit and current gear; shared gallery adds relative handling pips for equipped weapon, mobility comparisons for armor/head choices, and role descriptions where candidate class is known.
- 7.8: dedicated acceptance workflow; typecheck, selected regression suite, build. Browser/device playtest and release verification still required.


## SD9 integration evidence
- Exact deployed base `d766f46`; D2.6 run 47254841369, artifact 15803812726: eight workloads byte-exact. Two pinned deltas: four-operator movement has one hostile pose shift under one world unit, one object revision and one-tick event changes; scripted contact has two hostile pose shifts under one unit, heading changes up to 0.1, one visible ground cell and two fewer motion steps. Both preserve identities, health, orders, mission status, shot/event counts, fixed ticks and complete replay. New strict `verify-gameplay-step7-intent-delta.mjs` checks these exact observed deltas and rejects everything else.
- Stage 1 handcrafted contact fingerprint changed consistently on both SD8 and SD9 branch heads; existing deterministic and semantic assertions passed before the final golden mismatch. Update that one golden, not other fixture expectations.
- Historical comparisons remain advisory as before; D3 movement gates unchanged. Re-run all affected acceptance after reconciliation.
