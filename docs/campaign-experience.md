# Campaign experience (CE)

Goal: the Dispatch player meets a team, understands an assignment, prepares, deploys, sees consequences and knows what to do next. Keep the existing charcoal/sage visual language and mobile-first UI. Classic and Sandbox remain available.

## CE0 current ownership and gaps
- CampaignScreen.entry and dispatchCreator in src/campaign-ui.ts own menu navigation; src/ui/dispatch-campaign-creator.ts owns validated preset editing. Dispatch currently has five real presets and three authored starting references (not an invented 1980s era).
- src/breach-campaign-flow.ts owns slot replacement, overwrite confirmation, save rollback, campaign home, deployment and pre-GO issue. New Dispatch saves currently go directly to home.
- CampaignScreen.home builds five sections at once, with tab/disclosure/scroll retention. Its overview uses projectOperationsSummary for deadlines, squad readiness and alerts; the lead action currently sends players to the contracts list, not the actual case.
- campaignIncidentView and dispatchCaseDossier own reported incident language. Do not generate new facts, occupants or threat positions in UI.
- reviewContract owns the existing predeployment dialog; acceptance remains separate and explicit. Reuse it rather than inventing a second path.
- Existing roster IDs, recovery, career history, issued equipment, reserve stock, save slots and setup validation are authoritative. Do not add fake attributes or modify simulation, seed selection, rewards or persistence in Release A.
- User screenshot: dashboard-first hierarchy, repeated Squad/Supply shortcuts, no personal introduction, prominent credits/deadline and raw reserves. Start with role, team and incident context.
- Prefer existing renderer/thumbnail path if proven safe; do not allocate four continuous WebGL contexts for HQ. Text/identity fallback must remain truthful.

## Release checkpoints
A (CE1–3): entry fantasy and simple default; explicit new-Dispatch introduction with actual roster and optional skip; HQ emphasizes actual assigned operators, reported lead, next action and actionable readiness. Existing saves skip new-creation onboarding. Preserve accessible navigation, no auto-accept, no overwrite bypass.
B (CE4–7): consolidate briefing/preparation/Studio/deployment; curated introductory operation after scenario truth and save review.
C (CE8–9): debrief, actual consequences and contextual progression.
D (CE10–11): identity/audio/polish and fresh-player usability.

## Critical acceptance
Use current domain tests for Dispatch setup and persistence, operations summary, and campaign navigation; typecheck/build and focused mobile browser smoke. Verify no destructive save change or duplicate contract acceptance. Test new career, cancel/failed creation, existing Dispatch, accepted contract, empty roster, injured team, low supplies and Classic/Sandbox; keyboard and narrow portrait. Check previous main Pages workflow and served expected build before merging; do not merge if gates or deployment verification unavailable. Physical device appearance and player enjoyment require human playtest. No claim of tests run merely because a test is specified.

## Release B implementation
CE4: Dispatch briefing prioritizes reported lead, objective, available intelligence and optional preparation. Detailed reporting limits remain accessible. CE5: team and supplies are reachable even when no warnings exist; per-person kit opens existing Studio equipment route with legacy fallback. CE6: pending assignment context is career-scoped and returns to HQ or Cases as appropriate; acceptance remains a separate validated action. CE7: new Department Career creation offers an authored low-risk welfare response using existing rescue mission, house archetype, standard scale, known plan and confirmed objective. Original seed and offer ID retained, other offers unchanged; alternate presets and existing saves unaffected. On-site first-assignment guidance does not change simulation or execute orders. This is curated contract framing, not a hand-authored or playtested map. Full build, geometry/encounter smoke and physical phone review still required. Focused new domain test and existing responsive browser preparation loop are authored but not locally executed. Release B stacks on Release A until A is validated and published.


## Campaign story graphs — direction flagged 2026-12-02
The user's desired campaign is a causally connected investigation: begin on a genuinely small site, select from a varied set of authored initial situations, and discover connections to new sites through mission results and recovered intelligence. Procedural generation provides the particular layout, occupants, circumstances and evidence location; authored templates provide the meaning and conditional links. The existing generic followUpOf chain is an initial foundation, not the full feature.

Do not hard-code one universal welfare-response opener. Release B's standard-scale welfare assignment is a temporary proof of concept, not proof of small geometry. The eventual first-response pool should include supported small commercial, residential and warehouse archetypes and compatible incident objectives; size must be measured and bounded, not merely labelled standard. No new unsupported objectives or hostage mechanics implied by example wording.

Proposed follow-on package CG:
- CG0: audit actual evidence receipts, authored incident compatibility, deterministic generation, save validation, archive limits and current generic follow-up rules.
- CG1: bounded opening pool (small house, townhouse, apartment, convenience retail, small warehouse where supported); validate real size, route connectivity and encounter suitability, not just archetype names. Keep other campaigns and older saves compatible.
- CG2: typed, versioned story graph templates: stable template/version/node identifiers; nodes declare site/incident/scale constraints, authored situation roles and actual required objectives. Edges declare outcome/evidence conditions, causal explanation, urgency and destination; deterministic bindings chosen once and persisted. Permit branches, converging paths and optional dead ends.
- CG3: settlement-owned graph transitions; use physically recovered evidence receipts and authoritative operation outcomes only. Same result must not unlock twice. Failed objective with retained evidence may unlock a lead; successful objective without evidence need not. Missing-person recovery remains separately available. Never generate fictitious witnesses, suspects or locations from an unverified report.
- CG4: revealed case board and connections, with actual discovered sites and causes; hidden nodes and unrealized edges must not leak through UI or saves exposed to players as intel. Each offered assignment explains its source. Unrelated emergency calls remain separate.
- CG5: escalation, branching and conclusion templates; multiple parallel investigations, meaningful closure and optional ongoing cases. Bound node counts, deadlines and graph expansion; no unlimited duplicate branches. Validate graph reachability, compatibility, deterministic replay, old-save handling, failure paths, actual generated maps and first-hour playability.
Examples (design proposals, not current mechanics): disturbance at a townhouse -> recovered records -> warehouse inquiry; witness recovered -> apartment inquiry; no actionable evidence -> independent later report or case goes cold. Different paths may converge on a wider investigation. A convenience retail incident can close locally or reveal an additional case only if the relevant evidence exists. Reuse current contract acceptance, report settlement, intelligence and procedural mission systems; do not replace them with a parallel simulation.

## Release C initial implementation
CE8: latest settled response, objective status, recorded intelligence, standing and operating support, current recovery/missing status are projected read-only into HQ. CE9: currently open direct follow-ups are accessible from the latest response and featured assignment identifies its prior response when retained. Existing deadlines and generic follow-up generation are unchanged. This is a presentation foundation for CG, not implementation of the story graph engine. No changes to settlement, reward, tactical or save contracts. Release C stacks on B pending integration verification.
