# Integration Release I — release ledger, 2026-12-16

Baseline main `1b531e5b87e1cebc4d4f4a48aed322f0b365c9ed`. Existing production deployment run 49595698179 succeeded including public stamp verification. Refresh main and queue before every release; issue #1651 remains the global gate. No independent merges of overlapping stages. PR comparisons are exact SHA ancestry, not proof of successful tests or behavioral equivalence.

## Candidate ownership
- Checkpoint 1: #2317 contains #2316 ⊇ #2314 ⊇ #2312 ⊇ #2308 (all exact heads verified, zero behind); 191 commits / 69 files ahead of baseline. C5.0 measurement only; finish acceptance and explicitly scope outstanding runtime before promoting.
- Checkpoint 2: #2306 (38 commits / 22 files); old divergent PRs must be compared for already-present behavior or salvaged narrowly, not merged wholesale.
- Checkpoint 3: #2315 contains #2313 ⊇ #2311 ⊇ #2310 ⊇ #2309 ⊇ #2307 ⊇ #2305 (all exact heads verified, zero behind); 252 commits / 105 files. G not an automatic dependency. CP legacy stack needs feature-by-feature review.

## Current cross-track changed-path intersections (not necessarily conflicts)
- C5 / H: `src/breach-3d.ts`, `src/breach-enemy-decision-controller.ts`
- C5 / awareness: `docs/release-c-locomotion-ik-consolidation-20261215.md`, `src/breach-3d.ts`, `src/breach-replay.ts`
- H / awareness: `src/breach-3d.ts`

## PR inventory
Comparison against baseline: ahead/behind counts. Hold means preserved, not approved or closed; older divergence is not proof of obsolescence.

| PR | Title | Head | Compare A/B | Destination |
|---|---|---|---|---|
| #2317 | Release C5.0 — published anatomy observation and exact C4 parity | `8d3b0fca7c19` | ahead 191/0 | Checkpoint 1 |
| #2316 | Release C4 — shared anatomical frame and final bounded pelvis constraint | `096a12d53b62` | ahead 186/0 | Checkpoint 1 |
| #2315 | Operations Release H — intelligence, opposition identity, ambient variety & shared campaign UX (H0–H12 candidate) | `21d7fa42121a` | ahead 252/0 | Checkpoint 3 |
| #2314 | Release C3 — supported stepping and directional recovery (staged) | `ab00d4f54a29` | ahead 146/0 | Checkpoint 1 |
| #2313 | Operations Release F — shared causal continuity and connected orders | `fb461776df16` | ahead 174/0 | Checkpoint 3 |
| #2312 | Release C2 — unified fixed-step contact timeline and explicit recovery evidence | `d75b3b24ec11` | ahead 94/0 | Checkpoint 1 |
| #2311 | Operations Release E — shared logistics, standard issue and requisition pilot | `770b3c480331` | ahead 151/0 | Checkpoint 3 |
| #2310 | Operations Release D — command confidence and shared career progression | `2ebf62d90fac` | ahead 121/0 | Checkpoint 3 |
| #2309 | Operations Release C — shared assignment framework and military mission profiles | `fde6040cbd07` | ahead 91/0 | Checkpoint 3 |
| #2308 | Release C0–C1 — locomotion evidence and unified world/orientation authority | `8ba9041a43ef` | ahead 66/0 | Checkpoint 1 |
| #2307 | Operations Release B: curated Western and Eastern conventional campaigns | `59960afc5db5` | ahead 63/0 | Checkpoint 3 |
| #2306 | Gameplay awareness A–F: initial perception, evidence, WATCH and route fixes | `e1824fc2e478` | ahead 38/0 | Checkpoint 2 |
| #2305 | Operations Release A — playable campaign foundation | `06c1b2c09db9` | ahead 12/0 | Checkpoint 3 |
| #2273 | Feedback Release E — case presentation and response stakes | `bf7f50af599a` | behind 0/286 | Already in main; close review only |
| #2271 | Feedback Release D — contextual operation identity and briefing | `0a550d47d6de` | behind 0/320 | Already in main; close review only |
| #2269 | Feedback Release C — narrative foundation checkpoint | `e8cf79c63c3f` | behind 0/348 | Already in main; close review only |
| #2267 | Feedback Release B: consolidate Team and contextual action surfaces | `85babaeee19f` | behind 0/378 | Already in main; close review only |
| #2257 | EIC: enable electrical infrastructure by default | `a7cf56bdedcd` | diverged 1/538 | Checkpoint 2 — salvage only after current-main comparison |
| #2236 | CXR7 — Campaign architecture, presentation and preview consolidation | `d31be6e09675` | diverged 45/602 | Checkpoint 2 — salvage only after current-main comparison |
| #2225 | CP Release D: capability-based mission escalation and routine case continuity | `265ce9fdedfd` | diverged 14/610 | Checkpoint 3 — salvage only after current-main comparison |
| #2224 | CP Release C: milestone equipment authorization, inventory grants and economy | `4b1320a5a20d` | diverged 12/610 | Checkpoint 3 — salvage only after current-main comparison |
| #2223 | CP Release B (WIP): department milestones and chapter capacity | `84216b29b449` | diverged 9/610 | Checkpoint 3 — salvage only after current-main comparison |
| #2222 | CP Release A (WIP): patrol career and optional-primary foundation | `7c82f60decc4` | diverged 3/610 | Checkpoint 3 — salvage only after current-main comparison |
| #2117 | SX Release F3 — visual acceptance repair, comparison and issue controls | `27d3bdabca2e` | diverged 28/2018 | Checkpoint 2 — salvage only after current-main comparison |
| #2044 | R5 — Retire residual generic weapon runtime and compatibility APIs | `972ab1c69452` | diverged 4/2717 | Hold for later scoped review; preserve |
| #2040 | EI8: Contextual double doors and single editable attention per node | `857dde7a5877` | diverged 2/2790 | Checkpoint 2 — salvage only after current-main comparison |
| #1997 | Release prerequisite: bounded long wall-chord recovery | `186a8b8cf2e9` | diverged 2/3270 | Checkpoint 1 evidence; re-evaluate on current main |
| #1986 | R7.4 — Bounded Campaign view controllers | `6f000afba78f` | diverged 11/3270 | Checkpoint 2 — salvage only after current-main comparison |
| #1950 | A8c P1: verify current-main D3.15 three exact 45s ENTRY worlds before consolidation | `0b2e2fc6a2ee` | diverged 1/3315 | Checkpoint 1 evidence; re-evaluate on current main |
| #1945 | D3.37 P1: freeze exact Clinic Ash physically blocked portal edge before motor changes | `d88bd016ae8c` | diverged 6/3319 | Checkpoint 1 evidence; re-evaluate on current main |
| #1942 | D3.36 P1: freeze Clinic ENTRY Ash and Garage authored Rook/Moss real non-arrivals | `256e9140ad1e` | diverged 3/3321 | Checkpoint 1 evidence; re-evaluate on current main |
| #1939 | D3.35 P3: cold crossed-door forward portal handoff after verified route loop | `75a5919dbdba` | diverged 13/3323 | Checkpoint 1 evidence; re-evaluate on current main |
| #1937 | D3.33 P1: sub-stride porch-post physical exit at stable open ENTRY | `1c4aed4723e0` | diverged 25/3323 | Checkpoint 1 evidence; re-evaluate on current main |
| #1933 | CI A7b: preserve live/frozen physical recovery cohorts under nested dispatcher | `b221e9ef29a1` | diverged 5/3325 | Checkpoint 1 evidence; re-evaluate on current main |
| #1814 | R870 P16: 26-inch field ventilated rib and 20-inch rifle-sighted variants | `91469397be22` | diverged 14/3811 | Hold for later scoped review; preserve |
| #1760 | EQA3.6: Apartment13 / Warehouse17 rescue scene and legal-contact geometry witnesses | `9170765da4bb` | diverged 22/4164 | Hold for later scoped review; preserve |
| #1759 | EQA3.5: physical sightlines, actual rescue shot attribution and stand-off decision A/B | `222582131972` | diverged 12/4164 | Hold for later scoped review; preserve |
| #1718 | G36 H2 — isolated handguard sculpt study, no Arsenal replacement | `6b8b1f572a56` | diverged 19/4591 | Hold for later scoped review; preserve |
| #1716 | D3.23A · drag-authored MOVE full-body landing without breaking squeeze transit | `e49cd4993f7a` | diverged 3/4605 | Checkpoint 1 evidence; re-evaluate on current main |
| #1709 | D3.21A–D · Garage route, hinge sweep and authored GO reachability forensics | `05af60b23f4a` | diverged 12/4625 | Checkpoint 1 evidence; re-evaluate on current main |
| #1688 | Campaign C13.1: phone-friendly section scroll continuity and sticky tab safe area | `c1ed1b42bac4` | diverged 6/4800 | Checkpoint 2 — salvage only after current-main comparison |
| #1660 | Integration R4: iOS Studio CSS recovery + phone/desktop UX acceptance | `e260a6552f96` | diverged 6/4926 | Checkpoint 2 — salvage only after current-main comparison |
| #1656 | E6.25 integration QA: immutable character templates with stable static draw parity | `0634c9089ff2` | diverged 68/4927 | Hold for later scoped review; preserve |
| #1655 | Integration QA: G36 P8 HK identity art on latest UI.7 main | `a5528cf5bf0e` | diverged 9/4927 | Hold for later scoped review; preserve |
| #1645 | Dispatch D15A: custody authority and surrender-aware tactical policy | `f76cd68fcb9c` | diverged 13/4933 | Checkpoint 2 — salvage only after current-main comparison |
| #1635 | E6.27 — rigid sibling draw batching inside selectable Arsenal parts (stacked) | `9767e277449f` | diverged 80/5042 | Hold for later scoped review; preserve |
| #1631 | E6.26 — exact immutable Arsenal part geometry reuse (default-off, stacked) | `ba8abf87d064` | diverged 68/5042 | Hold for later scoped review; preserve |
| #1613 | E6.19.A — identify actual transparency causes without altering fog or ordering | `8fbf94762f29` | diverged 3/5130 | Hold for later scoped review; preserve |
| #1568 | FT1.9A–E1: HK G36 original art, D1 identity and staged Arsenal/pose integration | `ba64851117a1` | diverged 20/5433 | Hold for later scoped review; preserve |
| #1479 | D3.17B investigation: timestamp three reproducible route-writer oscillations | `ead7f88b58bd` | diverged 10/6117 | Checkpoint 1 evidence; re-evaluate on current main |
| #1426 | D3.13C: validate full passage swing against generated site walls and furniture | `b4f025d3d142` | diverged 7/6337 | Checkpoint 1 evidence; re-evaluate on current main |
| #1286 | perf P2.12: indexed static-wall recovery without geometric shortcuts | `729dd4290f08` | diverged 3/7576 | Hold for later scoped review; preserve |
| #1161 | Replay controller extraction — focused validation gate | `e4c57a92f614` | diverged 1/8395 | Hold for later scoped review; preserve |
| #1025 | Stabilize verification and gate Pages on tested production artifacts | `4163bcb27202` | diverged 1/8842 | Hold for later scoped review; preserve |
| #994 | Replay R3 — Long-recording foundations: bounded chunks, atomic IndexedDB and scene playback | `ea0eae26e17f` | diverged 40/8770 | Hold for later scoped review; preserve |

## Hard acceptance gates
- Compare exact candidate to baseline (affected physical, replay, persistence and rendered journey). Fix new failures, document only demonstrated inherited noncritical failures, never relax safety thresholds.
- Carry shared fixes across candidate stacks, then validate combined head. No draft/stack merges unless owner releases the integrated tip. No force-push, no deleting branches.
- Release queue single-owner; previous Pages successful and publicly served expected stamp; then merge exact validated head and check new deployment.
- Device acceptance is distinct from desktop emulation. Record unavailable physical phone verification honestly.

## Next
1. Record exact-head workflow outcomes and distinguish failure categories.
2. Retire review-only entries #2267/#2269/#2271/#2273, verified ancestors of current main; leave branches intact.
3. Finish C1/C3/C4/C5 exact-head evidence and shared blockers. Keep Operations and awareness drafts preserved.

## I0 disposition execution
- Closed #2267/#2269/#2271/#2273 after per-PR exact ancestry comments. No branch deletion; remaining 51 of the originally inventoried review entries preserved. Closing does not certify scope completion.
- #2257 is divergent (1 ahead, 538 behind). Current main mission controller explicitly enables electrical infrastructure for new missions and Map Lab defaults on unless explicitly disabled; direct generator remains opt-in for fixture parity. Do not merge the obsolete rollout patch merely because it is open; review alternate entry and restart contracts before any closure.

## I1 exact evidence snapshot
- C1 latest `8ba9041`: all three jobs in [49868641985](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49868641985) passed (evidence, workload attribution, real browser). 50 successful workflows, 9 failed, 6 skipped, 1 cancelled in the larger exact-head set. C1's D0/D2 current parity logs isolate a single four-operator replay fingerprint delta; exact C1 attribution already measured physical truth preservation and geometry-only replay count change; broad historical gates still red, not waived.
- C5.0 [49872538190](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49872538190) passed observation parity; combined locomotion gate pending. C3 [49871841981](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49871841981), C4 [49871968719](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49871968719), C5 [49872537606](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49872537606) outstanding.
- Ground Zero D3.30 [C1 job 153678993601](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49868642236/job/153678993601) and [deployed-tree #2304 job 152726808571](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49595657389/job/152726808571) both report 69/88 arrivals compared to 75 required, same 31084/rook and 31110/ash non-arrival identifiers. These are genuine inherited physical defects; not an acceptance waiver. C1 D3.16A also reports 69 physical arrivals, 15 complete squads, 17 legitimate cancellations, two unresolved/unreached. D3.16 coordinated suite still has standability and terminal-cancellation test failures, separate attribution pending.
- C11 C1/C3/H historical 15-row summary identical, zero site/semantic errors; [I1 exact deployed comparator](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49877468294) queued; historical versus deployed report separate from exact deployed-to-candidate strict comparison.
- CORE D real Arsenal base and H both failed at ambiguous primary/secondary search locator. Integration commit 7869fb4 replaces ambiguous class with exact accessible role/name and repairs contradictory sequence (toggle focus before clicking part, part focus after selection, same DOM nodes checked in both phases). Node syntax check passed. Real Chromium [49877700375](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49877700375) queued. No application source change.
- CORE D Studio lifecycle mock is separately failing 9 scenarios; source uses drawer DOM insertion and expanded preview APIs absent in instrumented fake. Need capture actual shell onError, update test DOM/preview contract where stale; do not treat as fixed by Arsenal locator change. No new CI burst while these runs are queued.

## Release stop condition
No local authenticated repository checkout is available in this execution environment (Git HTTPS proxy certificate configured, then authentication required; gh unconfigured). Connector reads/writes allowed targeted commits and remote CI; full local build and multi-file merge conflict validation unavailable. No merge to main, no bypass, and no claim of completion until actual candidate gates reviewed. Last public deployment remains prior main.

## I2 acceptance update (same exact heads)
C3 `ab00d4f` [49871841981](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49871841981) now SUCCESS: evidence (including C1/C2/C3, existing transport, CPU, typecheck/build), actual tactical Chromium scene, strict quality comparator (no failures). C4 `096a12d` [49871968719](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49871968719) SUCCESS: all evidence, real browser, strict C3 comparator, accepted C3 vs reconciled C4 frame comparator (no failures). These supersede earlier queued status above for the two focused gates, not wider red workflows or hardware validation. C5.0 independent exact-observation gate SUCCESS; combined C5 still queued. No merge or promotion yet. Continue C5 runtime work on its owning feature branch after combined exact gate, not through competing integration edits.

## I3 exact verification and staged fixes
- C11 integration I1 [49877468294](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49877468294) SUCCESS. Historical→deployed has 15/15 different rows, no semantic/physical site errors; deployed→C1, C3, C5.0 and H each 0/15 exact row differences, zero invalids. Existing historical gate is unchanged. C11 inherited drift proven, not blanket acceptance exemption.
- C5.0 [49872537606](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49872537606) combined evidence/browser/C3/C4 comparators passed, independent observation [49872538190](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49872538190) passed. C4 broad HA0 [49871968635](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49871968635) metrics failed HA21 and HA22 absolute lateral hip bounds in Lab-hold; deployed-tree HA metrics had passed. This was actionable, not inherited. Candidate [#2318](https://github.com/lowlevelwizards/Fieldwork3D/pull/2318) at 65f30ca adds explicit existing tactical contactTimeline owner check, preserving standalone/Lab path; labels authentic tactical recorder witness and tests, adds standalone exclusion and live vs historical evidence. Focused [49884943853](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49884943853) SUCCESS: C4/C5 observation tests, both unchanged historical actual rig audits, typecheck. Full [C0 49884973139](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49884973139) and [HA0 49884973229](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49884973229) in progress. This is an ownership repair on C5.0, not completion of planned C5.1–C5.5 anatomy/sole/weapon refinements. Keep single combined tip; no independent stacked merges.
- Arsenal retry after first repair got past duplicate search locator and found stale canonical name Select FN FNC. Current production smoke-fnc-arsenal and gallery-main explicitly use Select FNC, with old name as search alias. Integration bd9d489 updates exact button and uniquely scopes existing primary hero region. Real Chromium [49885030803](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49885030803) in progress.
- Studio old lifecycle fake failed before preview allocation due missing DOM insertion / newer camera port. Test fixture update 9e33600 supplies actual parent/child insertion and selector semantics, document event registrations, camera memory and new preview port, captures shell errors, explicitly exercises confirmation before saved appearance change and opens debug view before testing named view shortcuts. Syntax check passed, targeted [49885326601](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49885326601) in progress; no runtime Studio source edits or reduced assertions. Do not mark green until run results.
- Main remains `1b531e5`, production unchanged. C5 scope and inherited physical progression remain outstanding; hold production gate pending final accepted integrated head.

## I4 assembled non-production checkpoint
- Corrected tactical/Lab contact-owner tip #2318: full C0 [49884973139](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49884973139) and HA0 [49884973229](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49884973229) now SUCCESS. This resolves the new C4 Lab rig bound regression without modifying thresholds.
- Arsenal actual Chromium [49885030803](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49885030803) SUCCESS. Studio [49885326601](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49885326601) initially recovered 8/9 tests; missing DOM prepend/childElementCount in the remaining weapon catalog path repaired at e3aa5b8. [49885650022](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49885650022) SUCCESS, 9/9 lifecycle tests. No application UI behavior changed solely to satisfy tests.
- Merged #2319 **into integration-release-i-20261216 only** at b38ec37. Exact comparators against main showed 6 integration paths and 70 locomotion paths, zero overlap; GitHub reported mergeable. Existing owning stacked PRs preserved. The integrated source includes C0–C5.0 contact-owner fix, not remaining C5 refinements. Added [combined push checkpoint 49885871073](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49885871073) at d366c92: Studio, C4/C5 actual rig audits, build, tactical and Arsenal Chromium. Pending.
- Operations H remaining red workflow attribution: CORE B baseline [49595656960](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49595656960) and H [49870740393](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49870740393) both fail the same 'unobserved baseline menu' assertion, H's scene matrix and workspace soak passed. Browser jobs skipped as prerequisites failed. E6.22 deployed-tree [49595656211](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49595656211) and H [49870738683](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49870738683) have identical seed 97 submission deltas: P95 draw calls 920→910, opaque 759→749, transparent 163→163, instanced 63→65, unique materials 341→341. Inherited comparison drift identified, not a blanket exemption. Combined H has two overlapping paths with locomotion (breach-3d.ts, breach-enemy-decision-controller.ts); reconcile intentionally rather than merging separately into main.
- Production remains unchanged, no deployment queued by this integration work. Inherited physical arrival defects, incomplete C5 and Operations/awareness scope are not resolved. Keep exact acceptance gate open.

## C5 anatomical refinement checkpoint
- User explicitly excluded D3.30 movement failures from this pass.
- [#2321](https://github.com/lowlevelwizards/Fieldwork3D/pull/2321) merged into integration at 21f0b6d. [C5 checks](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49895271478) passed build, unchanged real-rig checks, tactical Chromium and seven anatomical kernel tests. The real trace recorded 9,938 ordinary leg frames, 2,565 rolls and all three transition phases.
- Tactical knees use a deterministic transported anatomical pole. Footwear roll preserves the selected sole edge through unloading, swing and landing, bounded by leg reach. Partial or rejected corrections are reported in the optional leg witness. Standalone and special-action paths retain their previous ownership. Passive chest yaw is bounded before upper-body publication.
- [Combined integration checks](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49896054414) started on merge 21f0b6d. Main advanced to faeff6a with documentation only. Its [Pages deployment](https://github.com/lowlevelwizards/Fieldwork3D/actions/runs/49890543104) passed public stamp verification. Production promotion remains subject to integration checks and mergeability. Operations and awareness remain separate unfinished scopes.
