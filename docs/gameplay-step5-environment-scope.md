# Step 5 — Integrate lighting, time of day and power

## Goal
Environmental conditions are meaningful operation variables, not cosmetic presets. Reuse L1 physical circuits, local switches, fixture sources, equipment toggles, sight acquisition, snapshots and pooled renderers. No new independent electrical/vision simulation or forced squad actions.

## Stages
- 5.0 Audit existing L1 ownership and establish scope.
- 5.1 Seed campaign conditions from contract site seed and context using independent random channel: day, evening, powered night, partial supply, blackout, emergency backup. Keep external ambient and circuit supply independent; no random consumption from combat or generation. Quick Play preferences and authored training stay player controlled; restart/replay restore exact recorded values.
- 5.2 Power/geometry coherence: true campaign blackout has no backup; emergency does. Day or evening can have interrupted mains. Keep physical switches and restoration through existing authorized actions, no remote menu toggles during campaign. Fix polygon fixtures and fallback control placement using real room floor.
- 5.3 Briefing and UI: concise condition at initial briefing, truthful uncertainty about interior switch state, no room-by-room hidden reports. Campaign cannot reroll lighting in settings. Quick Play has clear explicit selection. Existing report and snapshot authorities remain intact.
- 5.4 Perception and equipment: deployed, actually mounted NVG affects only its owner's physically valid low-light acquisition, with a bounded gain and no increased bright-light gain. Preserve flashlight illumination, emission and sight gates. Never give goggles or an empty mount a benefit. Do not introduce battery chores, IR systems or a new gear selector.
- 5.5 Interior/exterior light: daylight should not be a uniform indoor fill in enclosed rooms. Use a bounded room-aware approximation for new generated deployments, legitimate exterior windows/coverings, no concealed occupant disclosure. Preserve legacy film and authored training semantics. Shared visual cues for local light, with readable tactical silhouettes and no added shadow lights.
- 5.6 Lifecycle: restart, replay, Quick Play and campaign isolation; do not rewrite old records. Physical power actions remain reversible, ordered and replayed.
- 5.7 Acceptance: focused deterministic tests, existing L1 power/control/visual/NVG tests, campaign/briefing/restart/replay tests, generated scenario samples and TypeScript/build. Validate any performance/visual limitations. Do not suppress historical release gates or claim device playtest from CI.

## Findings
Existing L1 already owns per-session site power, fixed-step interactions, shared pooled fixture rendering, flashlights and mounted NVG presentation. Current campaign creation reads the global selected lighting preference, briefing has no compact environmental summary, blackout and emergency both enable backup, NVG has no acquisition effect, and global ambient is uniform inside/outside. Existing fixtures/fallback switches use bounding rectangles and may land outside polygon rooms. Refine the existing implementation instead of accumulating features.

## Deliberate exclusions
Weather simulation, dynamic sunrise during a short mission, detailed electric infrastructure, batteries and procurement economy, entirely new lighting shaders, new physical breaching utility families. These are not required for the core gameplay contribution.
