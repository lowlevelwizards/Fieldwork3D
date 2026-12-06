# D2A / UT8.0–UT8.1 — Initial source audit
Baseline: 752e4c391d9bb7f86c749e8270895abc56d204c2. UT7 #2201 merged at 0e18e5a; its merge message reports 50 focused tests, 46 workflows, 12 paired probes and three browser layouts. #2200 handover and #2203 map recovery integrated. These are historical reports, not new test runs. AD10 seed 27 and D3 physical acceptance remain separate baseline issues.
Status: D2A.0 source review and preliminary census. Runtime, browser, production and physical-device verification pending. No production changes, balance changes or new gameplay authority.

## Evaluation contract
For each operational family record eligibility, issue, selection, authored intent, actual execution, outcome, feedback, continuation, resource conservation, replay disclosure and mission settlement where relevant. Score reliability, meaningful decisions, situational usefulness, feel, readability, interaction cost, integration and distinctiveness from 0–5 only with supporting evidence; otherwise mark unverified. Separate source fact, historical test result, measured fixture, browser witness and subjective playtest. Disposition: keep/elevate/refine/consolidate/demote/remove candidate; no automatic removals or score-driven numerical changes.

## Verified source findings
| ID | Priority | Evidence | Proposed next investigation |
| --- | --- | --- | --- |
| F01 | P1 | src/ui/tactical-palette-controller.ts show(): floating advanced choices map to primary; dock nonmedical choices map to primary. | Preserve stable action IDs; measure contextual grouping and tap costs before redesign. |
| F02 | P1 | src/breach-tactical-interaction-state.ts distinguishes smoke/frag; src/ui/breach-tactical-frame-feedback-controller.ts and src/ui/tactical-feedback.ts use flash preview and FLASH TARGET caption. | Verify actual smoke/frag targeting path in browser, then correct semantic preview identity. |
| F03 | P1 | palette showFromAuthorizedState passes undefined for zero smoke, frag, markers; context-actions always includes depleted flash. | Establish consistent distinction between not equipped, reserved and depleted without clutter. |
| F04 | P1 | equipment-readiness.ts calculates individual fields, medical, illumination, shield and burden; ui/equipment-readiness-panel.ts presents aggregate text and limited counts. | Visual compact per-operator capability projection from same disclosed authority. |
| F05 | P1 | breach-order-lifecycle.ts retires failed orders and clears active issue while retaining lastFailedOrder, failure counter and notice. | Verify discoverable recovery feedback; preserve next valid order and no hidden-state disclosure. |
| F06 | P2 | breach-information.ts inspectionClue returns INTERIOR SPACE, CIRCULATION SPACE or UNCLASSIFIED, bounded reports. | Measure marginal usefulness against existing information modes; do not extend hidden-world disclosure. |
| F07 | P2 | equipment-use-receipts.ts deduplicates friendly spent/recovered/transferred events; breach-mission-reporting.ts and after-action mission details render counts and shield closeout. | Add offline evidence of actual resolved outcomes and distinct reusable actions; never treat expenditure as benefit. |
| F08 | P1 audit | scripts/audit-ut7-loadout-balance.mjs uses seeds 3/17/61, four profiles, one short move, 360 fixed steps, fire hold; arrival is plan length zero. | Distinguish completed from failed orders, target distance, censored timeouts, actual payload vs kit mass, paired full journeys; CPU timings not device FPS. |
| F09 | P2 | equipment-carried-burden.ts computes bounded mobility floor .72, payload-aware burden; role recipes preserve existing utility choices. | Assess perceptibility and practical differentiation, not new prices/weights without evidence. |

## Initial family census (hypotheses, not measured scores)
- Finite field items: flashbang, smoke, frag, door-charge, chem-light; recoverable wedge. Legacy zip-tie inert. Preserve stock authority and legacy migration.
- Reusable entry: ram/breach, pry, cutter, inspection camera; baseline pick and ordinary door interaction. Review distinction, redundancy and player comprehension. No new specialist shotgun mechanic.
- Information: marking, inspection, observation memory, recovered intel, power controls, body and fitted light, mounted NVG. Elevate readable uncertainty; radio remains cosmetic.
- Personnel: voice/reassure/challenge, restraint, search, secure dropped evidence, follow/stay, treatment, transport, extract/handover. Keep decisions; investigate routine interaction overhead. No consumable cuffs.
- Protection and carry: armor, helmet, compact/heavy shield, rigs, belts, backpacks, slings, medical contents, primary/secondary equipment, magazines. Evaluate tradeoffs and presentation; cosmetic gear and none choices are not new abilities.
- Preparation and persistence: presets, four role recipes, issue, reserve purchasing/refill, shield servicing, actual burden, settlement and receipts. Review intelligent defaults; no parallel ledger.
- Adjacent actions: move, look/watch, wait/sync, stance/pace/fire policy, reload, fixture/window interactions, objectives, replay and recovery. Do not duplicate R6 execution ownership.
This is a family census, not exhaustive generated catalog/action coverage. Future audit must enumerate generated backpack choices and registered dynamic action IDs, distinct operational/cosmetic/legacy/none classes, independent shield/NVG/medical and weapon configuration.

## Next evidence stages
1. D2A.1 offline harness: use production session API and fixed clock; source-derived coverage manifest; paired seed and fixture identities, authoring vs actual completion/failure, final displacement, timeout, resource reconciliation, bounded timing; keep audit observation outside simulation authority.
2. D2A.2 journey: Quick Play, Campaign and supported modules; briefing, preparation, plan, GO, adaptation, closeout, debrief, continuation. Reproduce prior intel/light reach, passive personnel, handover and render recovery complaints; distinguish historical reports from current regressions.
3. D2A.3 browser: portrait, landscape, desktop; actual interaction and screenshots, context hierarchy, item identity, feedback and touch hit tests. Device/game-feel judgment remains manual.
4. D2A.4–5 feature contribution and paired loadout/economy assessment; classify outcomes with denominators and non-causal limits. Avoid weapon effect calibration or real-world procedure.
5. D2A.6 disposition register and D2B backlog; targeted regressions, build, reconcile and release verification. No new mechanics, blanket nerfs, save schema, hidden-state leaks or production telemetry required.
