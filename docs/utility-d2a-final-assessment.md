# D2A / UT8 — consolidated assessment and handoff
Status: verified automated audit baseline and handoff; explicitly listed comparative/manual gates remain open. No production behavior changes. PR 2204. Base 752e4c391d9bb7f86c749e8270895abc56d204c2. Verified gameplay run 47675763866 job 146165072869, artifact 15997809315 (151 tests, build, 42 probes). Earlier integrated UI checkpoint 47672255288. Final verification on df54e67eeb308ac98694273ded3b542bf2307d26: run 47676681227, all four primary workflows and all four UT8 jobs green, 173/173 focused tests, production build passed; artifact 15998389710. Separate branch-filtered L2.7 workflow skipped, equivalent runner passed inside continuity.

## Executive decision
The current game does not need another general equipment, command, animation or inventory architecture. Existing authority is largely functional. Prioritize player comprehension, reliable operations and the meaningful use of the existing systems before expanding catalog size. Preserve the existing abstractions and no-hidden-intel boundaries.

## Evidence matrix
| Scope | Evidence | Decision |
| --- | --- | --- |
| D2A.0/1 | Source census, 58 equipment entries, 7 field items, 15 orders, 26 interactions, 47 context lexemes; 42 controlled/generated probes | Maintain repeatable audit; coverage is not full gameplay |
| D2A.2 | Controlled quick/campaign mode closure, withdrawal, restraint/escort, hold/rescue/capture; 20 bounded generated probes, 7 won | Improve closure clarity; capture subject can need extra movement after leader arrives; real browser campaign settlement remains open |
| D2A.3 | 67/68 tactical observations, 33/33 prep tasks, 3/3 actual portable light/NVG issue-to-use; 240 deterministic pose samples; 12 fog projections zero mismatches; Studio/physical carry/replay suites pass | Highest impact UI overhaul, not broad replacement. Legacy door target unresolved; legacy narrow rank-fold remains known finding, V5 standard viewports pass |
| D2A.4 | 6 controlled utility probes and 6 controlled lighting probes; paired medical and inspection verified | Function/receipt evidence only unless explicitly paired. No comprehensive utility efficacy score |
| D2A.5 | 5 matched scenario groups, 4 profiles, 20 route probes. Existing economy contracts and expanded stock/refill tests | Burden works; communicate choices and costs, retain authority; don't rebalance based on bounded route results |
| D2A.6 | Assessment, coverage register, prioritized D2B backlog | Verified automated closeout, no silent passes |

## Matched loadout evidence (artifact 15997809315)
| Profile | Carried kg | Movement multiplier | Completed generated missions / 5 | Lead down / 5 |
| --- | ---: | ---: | ---: | ---: |
| Light | 12.12 | .97456 | 1 | 1 |
| Standard | 15.62 | .93256 | 2 | 1 |
| Loaded | 19.92 | .88096 | 3 | 0 |
| Shield | 27.92 | .75996 | 1 | 2 |
| Total | — | — | 7/20 | 4/20 |

Five seed/missions: house clear (only loaded won), retail intel (standard/loaded/shield won), clinic rescue (all secure, unresolved), motel hold (light/standard/loaded won), garage capture (none won). Clinic movement totals 4.68/4.90/5.15/5.97 seconds; same stage and alive lead for all. Aggregate squad movement, not per-operator arrival or causal combat performance. No unexplained queue-removal issues in matched probes. Generated policy does not perform personnel-specific objectives or choose utilities, so no valid operational utility utilization denominator or equipment ranking. Heavy shield mass +78.7% and mobility multiplier -18.5% relative to standard in this configuration; not a penalty from shield alone (armor also changed).

## Utility disposition
- Medical: preserve and expose, explicit patient/condition, actual supply accounting; controlled treatment stabilized wound, not health restoration; matched horizon probe verified: 600 ticks each, bloodLoss .0900 untreated vs .0258 treated, stabilized only treated, health 4 both, one spent receipt.
- Flashlight/NVG: preserve and expose visual issue, readiness, mounted compatibility, toggle and selected view; actual Quick Play deployment passed; compare real low-light perception and subjective readability before adjusting effects.
- Shield: retain meaningful equipment choice, avoid clutter of mutually exclusive states; ownership/condition and lifecycle verified. Do not infer protective value from current route probes.
- Wedge: retain spend/recover identity; actual opportunity/benefit and visible feedback unresolved.
- Inspection camera: bounded clue verified; matched no-order vs inspection verified: 240 ticks each, 0 vs 1 bounded reports, door unchanged; incremental usefulness and decision time unverified.
- Marker: finite visible annotation and depletion verified; assess readability and actual player use before expanding.
- Flash/smoke/frag and entry options: existing contracts, no matched contribution evidence; no balance recommendations based on absence of usage in the limited route policy.
- Radio and legacy cuffs: honest cosmetic/legacy status; no fabricated tactical purpose.

## Economy and reliability
Existing tests cover shared flash reservations, finite stocks, carry limits, real consumption, condition and explicit service cost, no duplicate settlement, no minted medical contents, persistence and kit presets. Add established flash supply, encumbrance, assembly mass, field reconciliation and campaign refill regression suites. Paired utility checks compare identical fixed horizon and authored conditions; no combat efficacy inference. All 173 focused tests passed, including the new matched and expanded economy contracts.

## D2B execution order
UI1: compact tactical dock/context hierarchy/touch history; known reachable door reproduction. UI2: visual preparation, sticky character stage, individual readiness, compatible issue choices. UI3: objective/accountability clarity, follower exit boundary, typed feedback, compact After Action. UI4: targeted pose refinement, friendly readability, audio acknowledgment and performance measured on comparable devices. See utility-d2b-refinement-backlog.md for acceptance and priorities. Do not rebuild simulation, equipment, animation or UI authority. Separate behavior fixes from verification fixes.

## Verified closeout and unverified evidence
- Verified code checkpoint df54e67: all four audit/experience/presentation/continuity jobs and production compile passed (no Pages deployment). Preserve known non-gating door fixture and narrow V3 rank-fold observations, original exit and diagnostics; do not label either passed.
- Verified new paired utility and expanded economy tests and measured values. Utility breadth: matched throwable/entry, shield benefit, marker value, real player decision time and contested outcomes not established.
- Actual terminal campaign closure/debrief/continuation, wider world-action parity, calibrated low-light rendering, physical Safari/GPU performance, subjective animation/audio and genuine human playtest are open. These cannot be certified by synthetic fixtures. No numeric aggregate UX score or utility ranking.
- PR remains draft pending explicit release decision. No production merge or deploy from this audit.

## Final evidence snapshot
- 46 offline cases: 42 existing controlled/generated probes plus four matched utility arms. 173/173 focused tests and production compile passed; no unexpected failures.
- Medical 600 ticks / 10 game seconds: untreated bloodLoss 0.0900, treated 0.0258, difference 0.0642 (71.3% lower within this particular fictional fixture and horizon); both health 4; untreated retains one supply, treated zero; one committed receipt, no order accounting issues in either arm. Not survival, general medical effectiveness, or actual treatment guidance.
- Inspection 240 ticks / 4 game seconds: 0 versus 1 new report; closed door unchanged; no accounting issues. Information count does not prove player utility.
- Final browser: 67/68 tactical observations (legacy door target unresolved), 33/33 prep checks, zero observed page/console errors in tactical runner. Three light/NVG journeys passed. V3 legacy exit 1 retained as known rank-fold finding at 320x568 (rank bottom 533.03, visible body bottom 499); remainder after first failure not verified, independent V5 passed. Studio, carry, tactical replay and handover hit-target fixture passed. Not actual live campaign terminal handover.
- Performance is intentionally diagnostic: final Studio desktop cold 4908ms/warm 1410ms, portrait 4391ms, landscape 3560ms; host variation vs earlier 3369/945, 2949, 2602 demonstrates need for matched hardware. No production-device claim.
- D2A automated evidence/assessment deliverable is closed with explicit residual coverage gaps. Do not treat this as exhaustive original ambition or completion of all physical/human acceptance. D2B implementation has not started. No production changes, merge or deployment.
