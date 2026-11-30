# HA7 — Reload and equipment choreography

Extends the existing V3/V4 reload paths instead of introducing a second manipulation system. The existing authored receiver-specific weapon pose, operating controls, detachable magazine meshes, shell paths and equipment action owners remain authoritative. No inventory, ammunition, command timing, collision or replay schema changes.

## Stages
- HA7a: bounded family-specific free-hand accents for AR, AK, HK, FAL, FNC, G36, tube-fed and legacy profiles; distinct retention intensity.
- HA7b: both coordinated search and final IK consume the same extended V4 hand target. Accents vanish at actual mount, pouch rendezvous, hand-held magazine intervals, control operation and grip endpoints. Existing V3 fallback is unchanged.
- HA7c: sidearm reload free support-hand approach; firing hand and established magwell/regrip/slide targets unchanged.
- HA7d: equipment retrieval accents on the empty-hand approach only. Existing action clock, source socket and physical handoff remain unchanged. Suppress under competing contact, down, surrender, flash, firing or transport.
- HA7e: cancellation uses immediate existing action ownership, no stale HA7 history or added delay. Rig tests exercise cancellation and backward seek with existing prop restoration.
- HA7f: separate Lab and tactical/replay audition via ha7=1, default off. Comparisons disable only HA7 on the candidate build.
- HA7g: focused tests for family and prop boundaries, deterministic replay, sidearm firing target invariance, fixed pose slots, real rig cancellation, field prop ownership; existing V4, pistol and field handoff regressions; matched WebGL primary, shotgun and pistol reload/interrupt gallery.

## Acceptance boundaries
HA7 is an incremental presentation layer, not a replacement of weapon-specific reload choreography or a change in reload duration. Existing cancellation returns control immediately to the action director; bespoke post-cancellation recovery clips and exact live passive-ready parity remain unproven. Medical and intel interactions retain their existing authoritative pose paths rather than adding unverified hand offsets. Existing shell and sidearm magazine contact paths are not redesigned. Tests and actual gameplay visual signoff are pending; no claim of device performance or production activation. HA5/6 default activation is a separate release.
