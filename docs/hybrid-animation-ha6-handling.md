# HA6 — Weapon handling continuity

HA6 is presentation-only and opt-in. Reuses the current rigid weapon fit, handling director, recorded secondary/retention fractions, unified upper-body solver and six-owner pose commit. No weapon switch timing, inventory, action/muzzle/ballistic, clearance, contact, or animation-clock changes.

## Stages
- HA6a: bend-plane arc using the existing continuous elbow pole helper; preserve source/destination vectors, fixed wrist and arm lengths. Reach-protected shoulder and shortest-path palm yaw.
- HA6b: capture the last displayed live bend planes when the existing passive handling director retargets. No extra clock and no render history in deterministic replay. Existing authored Lab source snapshot remains authoritative.
- HA6c: blend existing Lab sidearm wrist orientation during partial draw rather than abruptly imposing the destination orientation.
- HA6d: integrate source-aware elbow guides during fallback ready/carry transitions; avoid the old aliasing of a destination pole with its mutable scratch target. Primary-to-secondary handoff blends the slung rest shoulder and bend toward the pistol while the recorded fraction and wrist targets stay unchanged. Existing retention and weapon transforms remain authoritative. Aim, shots, reloads, contacts, trauma and other exclusive actions suppress HA6. Settled endpoints unchanged.
- HA6e: independent Lab and tactical diagnostic flag ha6=1 (default off), existing gait comparisons disable it.
- HA6f: exact endpoints, rigid lengths, no mutation, reversed handoff, source capture, reach, one issued Glock, slung and un-slung rigs, firing endpoint comparisons across existing weapon classes.
- HA6g: matched WebGL pistol draw/holster frames and primary family endpoints on desktop and mobile viewport; cumulative focused tests.

## Known boundaries
This is a continuity layer, not new complete weapon-specific animation authoring. Primary/secondary hand target curves, retention paths and settled shoulder-stock fitting are unchanged. Captured passive live ready source is intentionally not serialized into replay; deterministic replay uses the existing recorded handling/fraction path, so equivalent live passive-ready bridge parity is not established. Current Lab static primary endpoint captures do not prove real-time ready-to-short interruption continuity; the live source test and later actual gameplay visual review remain necessary. No new live animation default or deployment until exact-head acceptance. HA7 owns reload/equipment manipulation. HA14 owns authoring UI. 
