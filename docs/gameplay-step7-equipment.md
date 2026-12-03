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
