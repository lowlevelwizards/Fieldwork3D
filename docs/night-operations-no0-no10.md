# Night Operations NO0–NO10

Stacked on preparation PR #2190. This is an implementation branch, not a verified release.

- NO0: source audit found existing room-aware illumination, power controls, campaign environment seeding, selected-operator optical treatment, and per-actor acquisition. These remain the owners of their respective domains.
- NO1: campaign and Quick Play direct selectors for weapon lights, portable lights and NVGs. Campaign weapon lights use attachment stock/purchase transactions, not a free issue path. Restricted modern Dispatch catalog authorizes illumination; historical unassessed choices remain unavailable.
- NO2: portable light fallback through the existing light switch and shared occluded beam descriptor. If both types are carried, the mounted light is selected; portable light still occupies utility. This is a game abstraction, not a separate handheld pose/weapon state.
- NO3: independent optional mounted NVG model, old utility-NVG compatibility, explicit conversion, model weight, automatic bracket on compatible helmet. No silent helmet replacement in campaign.
- NO4: bounded low-light recognition and bright-scene cost using the existing sight acquisition; no additional geometric sight authority.
- NO5: cached mono/dual raised/lowered art and modest selected-view grading. Still grades already fogged canvases; not a separate individual optical camera.
- NO6: existing individual action and explicit squad on/off and up/down controls in site settings. Replay and phase locks retained.
- NO7: existing deterministic campaign day/night and partial/outage/backup distribution, plus pre-acceptance equipment readiness.
- NO8: reuse the existing breaker/switch action and circuit model; new power restoration exercise. No new electrical simulation.
- NO9: local practice illumination kits and separate flashlight, NVG and power restoration scored course definitions. Old course identifiers and scoring remain unchanged.
- NO10: focused regression tests, source audit and release review. Final CI and visual/mobile playtesting are required before merge.

Remaining integration checks: Studio dedicated independent device controls, portable light pose and separate simultaneous light controls, save/preset eligibility, fresh Quick Play kit retention, performance and optical grading, all course outcomes and mobile affordances. No new battery/IR or real-world optical modeling; no production release claimed.
