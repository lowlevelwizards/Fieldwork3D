# Campaign progression and economy — CORE 0 audit
Baseline: main 2e9dcbe9fefa3ef08424f28791e41893c820ed73. Scope: standard Dispatch patrol career; legacy Dispatch variants, Operations, Custom and Quick Play are compatibility boundaries. No gameplay changes in this stage.

## Findings and priority
1. Standing is a bounded 50–100 starting-at-50 system (actual allowed range 0–100); clean A/B responses saturate after 6/7 responses. It is not the patrol unlock authority.
2. 12 milestones / 76 raw authorization entries after day-one, completed at 25 successes regardless of current standing. At 7 successes 10 entries, at 12 successes 13. Entries include cosmetic options and aliases, not 75 distinct capabilities.
3. A 470 CR patrol contract plus up to 140 CR support dwarfs most purchase prices. Every successful operation pays full contract reward; failed operations pay neither reward nor support. Some milestones also grant physical stock. There is no recurring discretionary expense debit in resolveOperation.
4. Calendar actions separately mutate standing. A new assessment authority must accept both field and calendar events; legitimate transfers for capacity/priority must remain distinguishable from avoidable missed urgency.
5. Existing reports already retain many outcomes but not all of the debrief's evidence. Do not reconstruct findings from grade, shot counts or elapsed seconds alone.
6. Existing case policy already keeps 28% routine offers in rotation (when cap > 0; independent lane) and caps difficulty by ready personnel. Preserve that design. Graph cases and accepted offers are immutable snapshots.

## Source ownership / dependency matrix
| Concern | Current owner / consumer | Target |
|---|---|---|
| Standing and support | dispatch-department.ts; dispatch-response-calendar.ts | one pure conduct/standing transition for operation and calendar events |
| Patrol chapters, milestone thresholds, receipts | dispatch-career-profile.ts | standing-driven permanent capability IDs; success count historical only |
| Item eligibility and imports | dispatch-career-equipment.ts; dispatch-campaign-eligibility.ts; dispatch-weapon-access.ts; campaign-weapon-procurement.ts | one capability query with reference, ownership, fit, funds as separate checks; legacy adapter |
| Grants | dispatch-career-grants.ts | explicit one-time grant receipts; no automatic full specialist kit |
| Roster, field size, replacement | campaign-personnel-readiness.ts; campaign-state.ts; campaign-deployment-readiness.ts | permanent personnel authorizations; current readiness still limits offers |
| Case scale and rewards | dispatch-career-case-band.ts; dispatch-career-case-policy.ts; dispatch-campaign-graph.ts; campaign-state.ts createContracts/resolveOperation | capability/readiness-driven envelope; preserve authored offers, scoped evidence and branching |
| Save validation | campaign-state.ts readCampaign; dispatch-career-profile.ts and department validators | versioned migration, old receipts remain historical, no invented conduct |
| Live evidence | breach-mission-reporting.ts; breach-operations.ts assessOperation; dispatch-force-review.ts; dispatch-handover-care.ts | compact terminal assessment receipt; no second combat/ROE authority |
| Report boundary | breach-campaign-flow.ts -> CampaignReport -> resolveOperation | authoritative exactly-once settlement, no UI writes |
| Personnel skills | campaign-progression.ts; campaign-personnel.ts | preserve separate skill and service history; don't use XP as authorizations |
| Budget and ownership | campaign-state.ts; campaign-gear-economy.ts; equipment-weapon-ownership.ts | single quote/commit policy; preserve serials and condition |
| Issue, refill, attachments | equipment-campaign-field-stock.ts; equipment-campaign-squad-refill.ts; equipment-campaign-quick-prep.ts; equipment-weapon-inventory.ts; equipment-supply-offers.ts; equipment-shields.ts | preserve finite inventory and atomic transactions; quote all expenses from canonical price data |
| Presentation | dispatch-department-view.ts; dispatch-campaign-review.ts; dispatch-campaign-setup.ts; ui/campaign/{career-progression,career-return-summary,career,headquarters-summary,supply}.ts; breach-campaign-flow.ts | named trust levels, one next capability, actual grants, explicit funds/stock/fit, contextual calendar warnings |

## Economic source census (current CR)
- Starting funds: patrol 300, other general campaign 1,200, creative 1,000,000 with no-charge procurement. Patrol starts with two officers, basic kit, 3 medical packs, 120 reserve rounds, 12 cuffs and no specialist consumables.
- Case-band rewards 470/580/700/930/1100; generic contract 240+230*risk; non-graph follow-up +180 before career shaping; casualty recovery max(150,floor(previous reward*0.65)) before shaping. Graph opening 470, branches 700/930 before shaping. Support grade A/B/C/D=100/65/35/15, plus 20 at standing 65 or 40 at 85, only on objective success and nonzero grade support.
- Weapon platform prices: carbine 300, SMG 260, rifle 420, shotgun 330. Named presets inherit platform price. Sidearms 120 for recognized Glock model. Shield compact 250, heavy 400.
- Reusable gear: bump 40, helmet 100, soft armor 125, carrier 240; light/full rig 45/85; light/standard/battle/padded belt 20/35/65/75; basic/trauma medical 25/65; light 35, IR 95, camera 120, ram 75, pry 45, cutter 55, wedge utility 20, radio 30; monocular/dual tube 180/360. Backpacks max(25,round(massKg*35)) except none. Cosmetics free; gearPrice default 0 also needs explicit functional audit.
- Attachments: reflex 120, magnified 220, HK claw 110, AK side Picatinny 125, Kashtan variants 285; hider 70, brake 95, suppressor 280; handstop 45, vertical 75; compact/extended stock 90/110; light 135; two-point/single-point/traditional sling 55/45/35. Factory/default and none entries zero. Unknown definition -1; known absent from price map zero. Audit distinction between mount, cosmetic and functional hardware; do not charge twice.
- Supply pack legacy / finite ledger: 60 rounds 120/55; medical pack 170/85; 2 flashes 150/80; 2 smoke 150/80; 2 frag 150/95; 2 door charges 150/95; 2 chem lights 50/35; 4 wedges 100; 6 cuff pairs 90 (separate field stock path). Authorization/availability differs by profile.
- Personnel expansion 450, essential replacement may be free; Dispatch follow-up rehabilitation 90 for one day (once per episode).
- Armor repair 30 per torso integrity point +24 per head point; firearm service 40+4*(100-condition) when below 100; shield repair 25 per missing point capped at purchase cost. Explicit workshop actions only. No wage schedule or automatic maintenance charge in standard settlement.
- Grants: at 3 one shotgun; 5 one helmet; 7 one SMG +4 flash +4 wedges; 12 one carbine +1 carrier; 20 one monocular. Preserve actual receipt vs entitlement distinction.
- restoreDispatchReadiness: patrol supports standard G19 ammunition and basic first aid. Non-profile finite economy does not auto-refill; historical/unlimited path replenishes weapon, armor and supplies. Refills normally consume actual HQ stock, not CR a second time. Check generic versus unified field flash consumption for double accounting before changing it.

## Quantitative baseline
A deterministic arithmetic reproduction of the current standing formula and band reward bounds was executed during this audit. See scripts/audit-campaign-progression-economy.mjs for a source-backed reproduction using the actual pure functions (not executed in a repository checkout in this session). All cases use band 0 or pre-response chapter ceiling as illustrative revenue envelopes; not actual seeded offer frequencies. No calendar penalties, purchases, repair, recruits, grants or loss replacement included. Reviewed synthetic A/B successes have no harm; mixed fails every 4th (one casualty; one civilian injury every 8th); struggling alternates C success and D failure (casualty every failure, injury+near miss every fourth).
| Scenario / ops | 10 | 25 | 50 | 100 |
|---|---:|---:|---:|---:|
| A standing |100|100|100|100|
| B standing |100|100|100|100|
| Mixed standing |95|95|100|94|
| Struggling standing |37|15|1|0|
| B gross balance low–high CR |5950–7080|14575–22995|28950–53120|57700–113370|
| Mixed gross balance low–high CR |4780–5450|11105–15915|22030–38640|43305–83225|
| Struggling gross balance low–high CR |2825–3045|6865–8915|12925–21345|25550–49720|
At operation 50 the struggling trajectory has unlocked all 12 milestones with standing 1. Current progression does not enforce operational trust. High cash figures are gross envelope balances, not actual expected wallets.

## Conduct evidence inventory and gap policy
| Dimension | Existing retained evidence | Missing / Release A |
|---|---|---|
| Resolution | outcome, objective, disposition, objectiveSecured, unresolved handover threats | normalize partial completion and responsible withdrawal; do not infer avoidability |
| Officer welfare | newInjuryStage, casualties, critical/stabilized/evacuated/deceased IDs, left behind, handover care | dedup per subject; pre-existing injury distinct; verified care timing and opportunity |
| Civilian safety | blue harm and near misses, handover care | debrief civilianContact, civilianDown/Injured/extracted/deceased, red attribution currently not all persisted; retain attribution and applicability |
| Force | structured challenge/refusal/surrender, blue civilian harm | no authoritative complete suspect force context in existing history; record terminal evidence of threat/compliance transition and attributable harm only; unknown != clean or violation |
| Custody/evidence | physical recoveredEvidence, intelRecoveryBy, handover care | debrief interventionCounts, suspectCloseout, discovered vs recovered counts; distinguish optional missed item from required evidence; no penalties for hidden optional content |
| Timeliness | elapsed seconds, acceptedDay/offeredDay/deadline and calendar | authored urgency/known active danger windows, observed delay and safe opportunity; no generic speed pressure |
Persist small versioned summary with stable event/subject IDs; absent historical fields unknown, not zero. Reuse existing session terminal evidence; no new per-frame scans or hidden live intelligence. Severe documented misconduct may cap positive progression; necessary force, unavoidable injuries and safe withdrawal are not misconduct. No automatic legal findings.

## Design decisions for subsequent releases (provisional)
- Standing: internal bounded recent confidence plus durable standing-earned authorization progress. Named tiers Under Review / Provisional / Developing / Established / Trusted / Highly Regarded / Distinguished. Current trust can decline; earned rights and owned inventory stay. Keep lifetime successes as a statistic. B0 must define exact transition, thresholds, hysteresis and recovery; avoid two competing progression authorities.
- Six applicable categories: civilian safety 25, resolution 25, force 20, officer welfare 15, custody/evidence 10, contextual efficiency 5; normalize applicable dimensions only; serious documented misconduct cannot be offset by points. A must define evidence confidence and event precedence.
- One substantive capability per settlement, prerequisite ordered, cosmetic variants not independent milestones. Target 45–60 good responses full progression, no mandatory hard success counter. Preserve accumulated progress with a bounded backlog; no farming easy repeated cases or loss/recovery loops.
- Day one 150 CR candidate, functional supported patrol issue. Model typical early surplus 90–140 CR with modest incident allocation and base support; no automatic charge for essential ammo/care nor double charging at issue and replenishment. Never create a negative wallet or block basic recovery. Price capabilities against expected saving time, not real-world prices. One example funding profile A 210/B 170/mixed 120/poor 75, overhead 20 base +15 each extra officer, specialist replenishment and maintenance variable; test against actual consumption before adopting.
- Equipment taxonomy: standard issue / cosmetic / family alternative / paid upgrade / new capability. Audit runtime effects of every item; no paid radio or cosmetic milestone without effect. Use actual handling, capacity, light, protection, care and interaction properties for projections. Keep legacy utility-slot aliases separate from actual consumable inventory. No generated stats unsupported by simulation.
- Preserve old saves: version rules; don't reduce balances, delete owned equipment, undo earned chapter capacity, revoke accepted offers, reissue milestone stock or invent past conduct. Migrate authorized ID set including previously earned options; bounded and validated. Preserve unknown historical receipts. Non-patrol Dispatch and other modes retain existing policy until separately migrated.

## Release gates
A0–A5: versioned assessment receipt; tests of missing evidence, attribution, treatment, partial success, urgency; one operation once; UI explanations. No unlock changes yet.
B0–B5: new trust/authorization transitions; single registry used by UI, stock, grants, deployment and save validation; calendar integration; migration fixtures; one capability per operation; preserve early routine assignments and recovery.
C0–C5: canonical pricing/quotes; standard issue/support and budget ledger; expense and repair policy; exact-once receipts, atomic ownership and no double billing. Simulate spending cohorts, no deadlock.
D0–D6: catalog coverage matrix for actual mechanical differences, variant dedup, no unsupported items; reuse live stats and compare UI.
E0–E5: HQ next authorization, debrief factors, financial receipt, purchase compare, progressive introduction and mission mix.
F0–F5: prune old paths only after migration, validate performance outside simulation loop, seeded 10/25/50/100 response careers plus browser/mobile and deployment verification. Production release checkpoints only.

## Verification plan and remaining limitations
Existing critical suites: dispatch-d10-force, dispatch-d11-career, cp-release-a/b/c/d/e/f, cp-patrol-career-integration, od-c-equipment-economy, od-d-personnel-readiness, od-e-response-calendar, dispatch-response-stakes, equipment-19-08, equipment-27-01/02/03, studio-campaign-kit, loadout-f5-campaign-squad-refill. Existing CP7 test already executes 25 successful responses for three seeds, save round trips, exact-once and ownership. Extend into mixed-result and spending simulations, rather than replacing it.
No live gameplay, browser, actual repository test runner or full per-variant runtime effect audit was performed in this session. Numerical reproduction executed in tool JS; source-backed script is committed for execution in Node >=22. Remaining CORE 0 follow-up: run source script and seeded actual settlement/spending harness in CI, expand full catalog effect/price coverage (including family-specific fit, magazine migration, shield and armor condition), identify exact UI touchpoints by call graph, then calibrate targets with observed play. Do not treat candidate balance as validated. No runtime changes or production merge.
