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
