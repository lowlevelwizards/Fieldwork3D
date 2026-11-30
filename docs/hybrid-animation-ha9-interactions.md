# HA9 — Environmental interaction expression

HA9 is an opt-in, presentation-only layer on the existing A3.5/D4 resolved contact and pose ownership paths. It never acquires a contact, modifies an anchor, opens a door, changes a collision or traversal rule, or creates another action clock. No weapon transform, firing hand or wrist target is authored independently.

## Staged implementation
- HA9a: bounded visual profiles for door, tool, brace, teammate, covering, equipment, traversal and impact. Resolve only existing action/physical contact evidence and recorded weights/progress; aim, down, surrender, firing and competing actions take priority.
- HA9b: support-leg compression and weight transfer only with two recorded planted feet, checked by the existing bilateral reach gate. Head accent and support elbow preference use the existing pose controller and collision-aware arm solver; unchanged wrist requests and rigid firearm fit. Traversal/impact are head-only, leaving authoritative limb trajectories intact.
- HA9c: independent ha9=1 audition in tactical/replay and Operator Lab; default off, no extra clock or publisher.
- HA9d: pure intent, ownership, endpoint and suppression tests; paired real rig door and teammate acquisition, hold, cancel and seek with wrist/weapon/shoe invariance and anatomical reach tests.
- HA9e: matched desktop/mobile viewport WebGL captures using the existing practice door, shoulder-contact and kick/bashing tracks, plus cumulative contact regression tests.

## Limits
This is incremental interaction expression, not a redesign of interaction mechanics. Lockpick and tool wrists keep the existing motion, no new tool geometry or hand targets. Bracing, equipment and traversal profile tests are currently pure numerical checks; dedicated visible fixtures and live moving-panel/traversal review remain outstanding. No actual gameplay visual approval or physical device performance claim. No default activation until accepted. HA8 release must complete first.
