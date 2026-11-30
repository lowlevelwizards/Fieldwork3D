# HA5 — Posture transitions and full-body silhouettes

HA5 adds causal, deterministic, contact-constrained presentation transitions. Gameplay stance, collision, clearance, firing, action completion, custody, down/recovery eligibility and the authoritative foot scheduler are unchanged.

## Rolling stages
- HA5a: finite-window causal stance sampling over existing 20Hz recorded actor posture. The .42s smoothstep kernel uses past evidence only, handles interruption without render history and settles exactly. No additional archive fields or mutable timer.
- HA5b: authored descent, rise, kneel, escort recovery, interaction and cover accents; coupled hip/chest/head requests for free stance transitions. Aiming attenuates; exclusive action ownership wins.
- HA5c: immutable boot option, same MissionRecorder presentation method for live/replay and backward seek. Optional presentation-only weights; ordinary recorder output and archive unchanged. Query ha5=1 is opt-in.
- HA5d: signed vertical correction checked against both legs' existing reach range before applying the existing leg IK. The chest moves with the accepted correction on free transitions. Contact actions get only a modest hip accent so hand/weapon/cover geometry remains under original owner.
- HA5e: seven Lab tracks: stationary cycle, moving cycle, interrupted stance, kneel, escort rise, medical crouch and cover. Same hybrid foot inputs for A/B.
- HA5f: causal and reversal tests, endpoint/action ownership, bilateral reach, film invariance, fixed shoe and real-rig parity.
- HA5g: matched WebGL baseline and candidate captures at identical timestamps, desktop and mobile viewport, cumulative critical tests.

## Boundaries
Visual free-stance blend is driven by existing film cadence, not continuous simulation pose authority. Interaction/cover and custody accents reuse their current authoritative progress; no new treatment, kneel or recovery actions. Free transitions can be shortened by reach/aim/action constraints and may not visually match the unbounded authored curve. Existing endpoints, ground contacts and arm ownership remain authoritative. HA6 handles weapon handling and handoff continuity; HA10/11 address injury and broader NPC body language. Human gameplay signoff, timing and physical mobile performance remain outstanding. Not default enabled pending acceptance.
