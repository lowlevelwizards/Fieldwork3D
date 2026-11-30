# HA11 — Civilian and hostile expression

Opt-in through ha11=1, using the existing shared character rig, civilianPhysicalityAt and hostilePhysicalityAt. No new AI, sensory evidence, actor motion, custody, damage or weapon authority. No new animation clock.

- HA11a: civilian routine, work, seated, locomotion, injury and protective expression; seeded timing, existing contact-phase arm swing, restrained gaze and guard entrance. Hostile gaze uses only the existing evidence-derived head direction and slightly strengthens suppression posture.
- HA11b: shared pose controller consumes NPC expression before the normal IK/publish stages. Free civilian hand targets use the existing arm solver. Compliance, restraint, down and transport retain existing ownership; active armed actions suppress decorative expression.
- HA11c: live and replay route through the shared civilian presenter and hostile pose input; candidate removes the corresponding legacy head/chest post-write rather than layering it twice.
- HA11d: existing NPC Reactions Operator Lab uses the same candidate through a separate flag; no new preview scene.
- HA11e: numerical evidence, immutability, real-rig contact/ownership and deterministic seek tests.
- HA11f: matched actual WebGL mobile viewport gallery using the existing NPC smoke, including routine, fear, custody, injury and armed reaction tracks.

Limits: this is a first expression pass, not a redesign of AI routines or a new physical seat/work prop contact system. Hostile changes are head-only to preserve the rigid shot-time fit. The existing civilian renderer has no recorded civilian feet in live/replay presentation, so the candidate uses the existing fallback scheduler there; Lab uses its deterministic recorded foot film. Full deterministic historical civilian gait parity is not claimed. Existing NPC pose output handoffs and restraint timing remain unchanged. Human visual review, exact-head tests and actual device performance pending. HA10 release precedes HA11. 
