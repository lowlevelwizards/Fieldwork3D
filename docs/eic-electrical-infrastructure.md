# EIC staged electrical infrastructure candidate

Base 1092c7e; versioned opt-in electricalLayout=1 for new site generation, Map Lab preview. Old sites, training and old replay topology remain on the legacy path. No electrical repair, wiring, utility tampering or real-world electrical procedure is simulated.

## Stage status
- EIC0: code review of all eleven building programs, room identities, wall props, power, interaction, replay and rendering.
- EIC1: deterministic post-furnishing wall mounts with room footprint, opening, cover and standing clearance checks. No new collision. Multiple authored switch IDs share one logical room switch.
- EIC2/EIC4: distinct exterior service enclosure, meter and wall lamp artwork; conservative exterior wall placement. Exterior utility hardware is decorative, not a power action. Reuses observed-detail rendering and Asset Lab.
- EIC3: two existing main circuit IDs acquire general/service semantics on modern sites; street illumination independent; existing automatic doors retain legacy mains:0 dependency until explicit per-door consumer mapping.
- EIC5: secondary sources share primary switch state; separate backup fixture IDs, reserved exterior capacity, existing 32-source cap. Not a complete luminaire layout or multi-building distribution system.
- EIC6: discovered panel marker, deduplicated by physical detail; named existing contextual actions. Existing author/execute split and reach constraints remain. No direct device picker or panel disclosure UI yet.
- EIC7: copied independent public state and grouped initial switch seeding; old records retain prior behavior. No new scenario-specific power objective.
- EIC8: all-archetype/scale tests, opt-in generation and Map Lab candidate preview. Actual CI and device evidence pending.

## Required follow-ups before default enablement
All-archetype generated seed census (not just blueprint fixtures), exact build/test, 2D and 3D visual captures, Map Lab play-link parity, true room/unit/structure-specific distribution and consumer ownership, clearance against swept door leaf and interaction stance validation, shared discovery/picking presentation, fixture counts and per-room coverage under the cap, exterior asset parity, runtime/replay and measured performance. Exterior public and utility equipment remains noninteractive. No claim of measured speedup or full completion.

## Continuation checkpoint
- Existing CI routing retained twelve domain names; EIC tests now extend the world/site owner.
- Legacy generator path restored exactly; electrical placement attaches to the returned modern site only.
- Existing unit/structure identities own independent scoped circuits and physical panels; automatic door consumers consult their scope while old doors retain mains:0 semantics.
- Shared static device grouping drives both rendering modes and contextual reach checks. Direct device taps reuse existing selection/palette and explicit author/execute commands, preserve a selected waypoint, and lose to directly hit doors. Panel display reports mixed state; local switches distinguish off, unpowered, failed and energized.
- Door-travel sampling and room-bounds filtering reduce implausible mounts; secondary lights spread symmetrically where geometry permits. Emergency sources have separate positions. Wall lamp heads are not duplicated in the instanced ceiling head pool.
- Live Quick Play boot preview: `breach.html?quick=1&seed=17&scale=small&electrical=1`. Map Lab pilot passes the same electrical opt-in through its play link. Normal and historical operations retain the existing policy until acceptance.
- Generated-site census: `node --experimental-strip-types scripts/audit-eic-electrical-infrastructure.mjs` (33 archetype/size cases); `--extended` (99). Reports actual coverage, panels, scopes, source counts, electrical generation overhead and asserts no geometry mutation or unbound switch. Existing environment workflow now runs the focused tests and census for EIC PRs.

### Validation ledger
Initial candidate 2840b486 had six failed workflows: ST exact legacy layout, C11 mission parity, E6.18 owner batch, operational readiness smoke (two summary matches), UT8 handover hit target, Ground Zero (13 rather than 12 routing domains and physical gate). D3 base diagnostic reproduced the physical failure. Routing and legacy generation changes are repaired in source; exact-head verification remains necessary. Do not waive other failures without matched base evidence. No locally cloned build: DNS resolution failed. No verified physical-device screenshots or measured performance results.

### Outstanding acceptance and design limits
The 32-source budget can still omit normal lighting in sufficiently large maps; census reports the omissions and the generator removes unbound switch artwork. A complete logical fixture census independent from selected emitter budget is required before enabling all maps. Generator/backup-specific asset and scenario variation, exterior decorative hardware parity, power-state UI review, runtime replay and physical interaction validation remain to be witnessed. The opt-in pilot is not a production-ready rollout.


## Default rollout
New procedural sites in all play modes and Map Lab now use the versioned electrical layout without query flags. Only an internal generator control remains for historical A/B comparisons. Authored training and serialized existing sites keep their recorded layout; restarting or replaying a saved site does not rewrite it. Default rollout requested explicitly; exact-head verification is still required.
