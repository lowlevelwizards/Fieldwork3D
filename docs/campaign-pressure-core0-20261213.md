# Campaign pressure overhaul — CORE 0
Baseline: main 6667a37de1bce5ec39aa5ccae12c4e59621f2795 (PR #2285).
Scope: standard Dispatch patrol career; no production gameplay policy changes in CORE 0.
Player observation: nine operations by day 10, 11 surrenders, zero recorded harm,
no dead/incapacitated operators, shotgun and third deployment slot recently
authorized, no purchases, small low-risk properties with 1–3 suspects. This is a
single qualitative observation, not representative telemetry or an imported save.

## Source-confirmed bottlenecks
* dispatch-career-authorizations.ts: 32 ordered capabilities, cost 20, at most one
  per settlement. Conduct credit = rounded (score-55)/4, bounded [-12,12],
  with harm/standing/calendar gates. The long queue couples major upgrades to
  unrelated minor ones. The two newest laser authorizations extend the tail.
* dispatch-career-profile.ts and campaign-personnel-readiness.ts: authorized
  chapter determines roster and deployment. Starting roster is two; readiness
  can grant additional roster room for unavailable members. Recruitment is
  500 CR in funded careers, essential replacement can be free.
* dispatch-career-case-policy.ts: min(authorized chapter, ready-personnel band,
  confidence); standing below 35 forces band zero. With two ready personnel
  the ceiling is one. Independent offers preserve 28% band-zero lane and
  20% adjacent lower lane; at ceiling one these combine into 48% band zero.
* campaign-state.ts createContracts additionally guarantees a planned routine
  case, and targets one or two open offers in funded careers. Offer frequency
  and actual player selection are not the same as the isolated band roll.
* dispatch-career-case-band.ts: bands 0/1 both small and risk 1, populations
  1–2 and 1–3. Subsequent bands 2–4 use 2–5, 3–8, 3–10. The band drives
  funding, briefing recommendation and population validation simultaneously.
* dispatch-campaign-graph.ts: branches use careerOfferBand(...,true).
  withCareerCaseBand replaces authored scale/risk/reward; validation enforces
  these legacy shapes. Graph encounter pressure only adjusts profile weights.
* worldgen/encounter-population.ts: physical capacity and seeded population
  already exist but career band imposes hard min/max. Group identity forces
  opportunists/fugitives in band zero. Civilian budget caps bands 0/1 at 1/2.
* worldgen/encounter-exteriors.ts: fewer than three actors excludes exterior
  occupancy. Existing physical clearance and reachability validation must stay.
* equipment-operation-environment.ts: patrol policy 2 has 62/30/8% day/evening/
  night, always supplied power; other civilian bands 48/21/31 before power
  failures. Older patrol policy has no night. Recent light/power systems are
  separate from campaign sampling.
* breach-operation-outcomes.ts, breach-transport-gameplay.ts and
  breach-campaign-flow.ts: individual extraction exists, radius 37, queued in
  planning and committed on running tick, current UI is a site-settings button.
  Existing physical retirement, transport, handover and outcome reporting are
  the authority, not a new parallel system.
* dispatch-career-economy.ts: 150 CR start, 110/130/155/185/220 allocation,
  conduct support 0/30/60/90, overhead 20 plus 15 per extra active roster member
  (bounded by allocation). A perfect two-officer patrol nets 180 before
  optional spending. Shotgun 330, SMG 350, carbine 480, rifle 520, carrier 420,
  recruit 500. Lack of purchases is not evidence of affordability alone.
* Existing NPC identity, morale, compliance, activity and group systems,
  structured aftercare, armor coverage/integrity and inventory ownership are
  reusable. Runtime utilization and catalog-wide mechanical balance are not
  yet measured; do not claim that these systems need wholesale replacement.

## Arithmetic baseline (executed separately against inspected formulas)
Fixed score, sufficient standing, no penalty, no legacy rights. This is an
authorization upper envelope, not a live career or full settlement trace.

| Capability | Score 100 | Score 85 | Score 70 |
|---|---:|---:|---:|
| Shotgun | 6 | 8 | 15 |
| Team 3 | 8 | 10 | 20 |
| SMG | 19 | 25 | 50 |
| Team 4 | 24 | 33 | 65 |
| Carbine | 31 | 43 | 85 |
| Rifle | 42 | 58 | >100 |
| NVG | 48 | 65 | >100 |
| Final (IR laser) | 59 | 80 | >100 |

Independent offer sampler, seeds 1–512, fixed effective ceiling:
0 -> [512,0,0,0,0]; 1 -> [234,278,0,0,0]; 2 -> [141,93,278,0,0];
3 -> [141,0,93,278,0]; 4 -> [141,0,0,93,278].
These are isolated policy samples, not full calendar frequencies.

## Baseline harness
Run node --experimental-strip-types scripts/audit-campaign-pressure.mjs
with Node >=22; optionally add --sites for generation samples at checkpoints.
Uses real authorization, campaign creation, acceptance, settlement, calendar,
funding and environment functions; three seeds and three synthetic selection/
outcome policies; reports 3/5/10/15/25/50/100-operation checkpoints, actual
selected and observed offer distributions, readiness, available funds, unlocks,
lighting, and optional target vs placed population/factions/exterior/civilians.
Asserts idempotence and save roundtrip after accepted synthetic settlements.
Stops and reports if no actionable case or acceptance blocked; never silently
skips days. Synthetic reports do not recover graph evidence; related-first is
a selection policy, not a full graph escalation fixture. No simulated combat,
purchases, actual wounds, rendering or player behavior. Optional site samples
do not reproduce every deployment setting. Run dedicated graph, spending,
injury and browser fixtures separately. The prior legacy economy audit is
historical; do not use its old gross rewards as current funded-career data.

## Target ownership and compatibility contract
1. Career experience (verified operations, not arbitrary day alone) drives an
   offer-time progression envelope, separate from standing authorizations.
2. Standing and verified conduct govern permanent capability access. Readiness
   governs advisory recommendations and response options, not universal threat
   ceiling. Preserve emergency/basic recovery access and routine calls.
3. Investigation depth comes from actual graph node/provenance, not global
   career or number of unrelated operations.
4. Offer-time versioned pressure snapshot is immutable for accepted/generated
   cases. Keep assessed risk separate from internal actual generation inputs.
   Use independent seeded channels and carry snapshot through restart/replay.
   Contract validator must distinguish legacy band shape from new profile;
   existing save records, equipment, funds and earned rights remain intact.
   New profile absent means legacy semantics; never silently reroll active cases.
5. World generator owns physical constraints and diagnostics; no bypass of
   reachability, insertion safety, capacity or objective eligibility.
6. Simulation owns NPC states and physical outcomes, not campaign policy.
   No hidden mid-mission difficulty changes or mandatory injuries/casualties.
7. Settlement owns exactly-once verified outcomes, evidence and funding.
   UI reads projections only; unknown evidence remains unknown.
8. Scope new career rules to funded patrol profile. Other Dispatch variants,
   custom/operations/wasteland, Quick Play, training and restored sites retain
   their respective policies unless explicitly migrated.

## Implementation order and release gates
A — authorization progression: explicit prerequisites and early major
capabilities; existing receipt/validation/migration behavior retained.
Revised user-directed midpoint targets for a strong clean career: shotgun 4–5,
team 3 at 5–6, SMG 12–14, team 4 at 15–17, plate 16–19, carbine 19–22,
rifle 26–29, night 30–33. Keep specialist tail. Encounter diversity should
increase after the first three operations independently of equipment access.
No free recruits or automatic confiscation. Validate legacy grants and UI.
B — extraction: one rectangular zone authority, contextual enter/decline
interaction (no insertion prompt), existing queued fixed-tick exit,
transport, partial outcome, evidence/care, debrief and exactly-once settlement.
C — generation: offer policy separates readiness from pressure, versioned
snapshot through generation, independent population/environment/identity
distributions, low-count exterior eligibility, civilian and property variety.
Preserve routine opportunities; test physical generation across archetypes.
D — investigations: graph stage drives escalating pressure independently;
preserve authored intent, branching/evidence and preparation. Separate
briefed estimates from internal generation. Validate all branches, restarts
and previously offered cases.
E — human behavior: audit existing state utilization, improve fictional NPC
state variation, readable emotional/custody changes, civilian behavior and
animation feedback; bounded scheduling and no omniscience.
F — global mechanical/economy balance: inventory/price/effect census, actual
purchase and recruitment trajectories, aftercare and burden calibration,
funding of verified partial outcomes. No negative-wallet or replacement
deadlock. Maintain ownership and condition.
G — integrated 10/25/50/100-op simulation, graph and spending fixtures,
mixed results/injury/withdrawal fixtures, save and mode regression, browser
playtesting and performance. Compare diagnostics before and after.
The numeric targets above are tuning candidates, not demonstrated outcomes.

## Verification status
CORE 0.1 source census and initial arithmetic baseline completed.
CORE 0.2 repository diagnostic harness committed, not executed in checkout.
CORE 0.3 optional static generation instrumentation added; full actual
deployment and runtime behavior instrumentation remains pending.
CORE 0.4 source ownership/major duplication audit recorded; exhaustive
catalog and live AI trace deferred to E/F.
CORE 0.5 versioned pressure contract requirements defined, not implemented.
CORE 0.6 harness includes save roundtrip and exact-once checks; targeted
migration fixtures and source-run results still pending.
Local checkout unavailable (DNS/network); no full Node/CI results claimed.
No main merge or deployment in this checkpoint.

## Release A interim implementation
A0: separate authorization priority from canonical registry order; preserve v1
state, earned IDs, receipt cost and one-per-settlement semantics. Explicit
prerequisites for major families, personnel and night-related equipment.
A1: HQ capability roadmap follows actual priority.
A2: tests cover the moderated windows, UI projection consistency, registry
completeness, inherited rights and unchanged evidence/standing gates.

Arithmetic reproduction with sufficient standing (not actual CI results):
| Capability | Old perfect | New perfect | New score 85 |
|---|---:|---:|---:|
| Shotgun | 6 | 4 | 5 |
| Team 3 | 8 | 6 | 8 |
| SMG | 19 | 13 | 18 |
| Team 4 | 24 | 17 | 23 |
| Plate | 26 | 19 | 25 |
| Carbine | 31 | 22 | 30 |
| Rifle | 42 | 28 | 38 |
| Night | 48 | 31 | 43 |
| Team 6 | 37 | 33 | 45 |
| Team 8 | 53 | 53 | 73 |
| Final | 59 | 59 | 80 |

Existing careers retain earned equipment, funds and credit; future selections
follow new priority. No retroactive award, no forced restart. Existing full
campaign audit scripts/audit-campaign-overhaul.mjs already exercises spending
and settlement; use it with the pressure harness for release acceptance.
CORE 0 original PR head passed Ground Zero, operator/loadout, visual/world
workflows; full diagnostic harness execution not established. Main comparison
showed branch originally based on 0c3f2934, with no divergence at check time.
Local git checkout still fails DNS. New A head needs its own verification.
