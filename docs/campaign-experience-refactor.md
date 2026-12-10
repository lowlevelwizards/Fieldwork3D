# CXR — Campaign Experience Refactor

## Foundation scope (CXR0–1)
Baseline: deployed b139707af188c465fee5a2c539f4c36932f4eb64 (Release E).
The December 10 portrait-phone screenshots are the qualitative baseline. The
baseline controller has 3,720 lines / 220,072 characters; campaign-style.css and
campaign-uxr-workspaces.css have 4,016 lines, 108 media-query declarations and
237 !important uses combined. These counts are indicators, not runtime costs.

## Ownership and removal register
| Surface | Retain authoritative ownership | CXR0–1 treatment | Later retirement |
| --- | --- | --- | --- |
| Saved career / mission settlement | campaign-state, breach-campaign-flow, save slots | untouched | none |
| Roster / recovery / recruitment | campaign-personnel-readiness, domain transitions | selected inspector only | CXR3: old disclosure assembly and duplicate continuity |
| Workspace lifecycle | CampaignScreen.home | factory registry, single scroll map, persistent shell on same-career refresh | extract each workspace during CXR2–6 |
| Header and tabs | campaign shell, existing section switcher | stable shell/menu/tab identity; current snapshot callbacks; compact header | CXR2–6: reconcile detail routes |
| Campaign controls | fieldwork-design.css | explicit legacy full-width default; career controls opt into fill; shared segment treatment | remove retired selector generations as individual surfaces migrate |
| Theme | fieldwork-design, campaign-uxr-themes | derive career foreground/surface/action from existing tokens | unify remaining legacy hardcoded colors |
| HQ | operations-summary, dispatch-duty, career-return-summary | factory boundary | CXR2: one decision projection, remove repeated banners |
| Cases | incident view, dossier, response calendar | compact filter geometry, lazy workspace | CXR4: remove patrol carousel construction |
| Supply | existing catalog, procurement quotes, transaction handlers | factory boundary, shared filters | CXR5: shared equipment presentation |
| Career | career-progression, campaign-history | factory boundary | CXR6: curated service record, chapter hierarchy |
| Preview | operator-portraits, equipment-preview, thumbnail cache | instrumentation and existing cancellation retained | CXR7: measure cache/readback and resource reuse |

The legacy Classic/Sandbox/legacy Dispatch layout remains eager during this
migration, with its existing selector behavior. New Department Career constructs
only the active workspace initially, retains mounted panels within the same
snapshot, and constructs only the selected operator inspector. The navigation
shell survives same-career state refreshes. Snapshot refresh invalidates mounted
content deliberately: existing transaction callbacks close over a snapshot, so
preserving them across arbitrary state changes risks stale quotes. Finer
invalidation requires explicit dependencies and belongs to later workspace
refactors. No new game rules or saved fields.

## Baseline protocol
Run scripts/audit-cxr-foundation.mjs against the pinned baseline and candidate.
Use domain-generated deterministic fixtures (fresh patrol, one recovered-report
career with injury, established eight-person career, all unavailable, accepted,
depleted); validate serialized saves and enter through the actual menu.
Capture initial DOM size, mounted panel/inspector count, cold and warm tab
interaction durations, long-task observations, heap where exposed and live
capture hosts. Candidate opt-in ?cxrPerf=1 records bounded mount/navigation
samples. The existing responsive smoke additionally tests real purchases and
legacy layouts. Screenshot six viewport sizes; preserve artifacts for review.
The CI comparison runs both builds; do not claim a measured speedup before the
paired artifacts exist. Headless Chromium timings are not physical iPhone FPS.
Baseline/candidate measurements and physical-device visual review remain
outstanding until observed. Initial HQ must mount one panel and zero inspectors;
Team must mount exactly one inspector; case filters must occupy one row;
read-only navigation must preserve the save and real purchases must preserve
shell identity. Compare performance distributions rather than imposing a
hardware-dependent single timing threshold.

## CXR1 implementation sequence
1. Registry and opt-in metrics; preserve accessible tabpanel IDs.
2. Introduce factories around existing workspaces rather than duplicate them.
3. Persist shell/tab identity across transactions; rebuild current snapshot's
   active content only; retain stable control focus and keyed route restoration.
4. Consolidate legacy button defaults, career token aliases and segment sizing.
5. Add browser witnesses and comparative audit, including legacy compatibility.

CXR2–7 are subsequent rolling implementation stages.

## CXR0–1 measured comparison
The completed run 48599915848 paired all 16 fixtures. Initial DOM: start
1466→188 (-87.2%), injured 1614→245 (-84.8%), established 3629→278
(-92.3%). Standard phone entry timings including Playwright overhead were
745→1183 ms (start), 667→1645 ms (injured), 760→894 ms (established).
DOM reduction is measured; improved latency is not established. The CXR1
responsive smoke failed after a successful purchase because the restored
Armory modal correctly blocked background navigation. CXR2 updates the test
to close the restored modal first. UT8 presentation also failed; no claim
that the failure is newly introduced or resolved.

## CXR2 — HQ decision and operation return
- Compose canonical duty, operations, continuity, calendar, return and chapter
  projections in headquarters-summary.ts. Reuse operations in duty projection.
- Career HQ uses headquarters.ts directly; legacy HQ remains in CampaignScreen.
  No old priority/support cards constructed for the new patrol career.
- One primary decision: accepted deployment → prepare unavailable/empty team →
  actionable recommended assignment → calendar for deferred cases → standby.
  Restricted-duty members are deployable, not treated as blocking recovery.
- Show actionable recovery alternatives once; direct Team/operator/recruitment
  and confirmed recovery-break routes. Supplies are advisory, not an invented
  deployment blocker. No implicit team changes.
- One compact return row combines outcome, verified evidence and authorization
  summary. Open a lazy receipt with actual personnel consequences, recovery,
  evidence, linked cases, independent leads, standing and grant receipts.
  Existing createCareerReward is reused, not a second inventory/reward system.
  Auto-open on a real return once per report in this screen instance; cold
  resume does not auto-open. Direct latest-report selection in Career.
- Shared headquarters-details.ts extracts calendar/receipt from the old
  controller; legacy content remains eager and career routes mount on open.
  Calendar case review closes its modal first. Advance day uses the original
  confirmed calendar handler.
- Chapter bar reflects progress between actual chapter thresholds, with a
  matching lifetime count and next minor unlock; full roadmap stays in Career.
- Management/saves remain accessible in a lazy focused route. No schema changes.
- Shared semantic tokens, one surface plus quiet rows; use two columns on wide
  screens. Remove obsolete career-only HQ card rules and receipt banners.
- Tests: one decision precedence, restricted duty, recovery/recruitment, deferred
  cases, real settlement receipt and chapter progress. Browser witnesses check
  initial primary visibility, absence of old panels, focused calendar/return,
  recovery cancel, no save mutation during browsing, and preserved purchase
  modal. Re-run paired audit and acceptance on final head before deployment.

CXR2 scope deliberately does not redesign Team, Cases, Supply or Career
workspaces yet. Their existing actions and focused routes remain authoritative.

## CXR2 measured closeout
Responsive browser acceptance 48615736548, critical navigation 48615736654
and deployment preflight 48615736547 passed. The CXR2 audit 48615736586
paired 16 fixtures; standard phone initial DOM start 1466→82, injured
1614→103, established 3629→93. Browser entry timings in the same run:
693→66 ms, 791→65 ms, 741→75 ms respectively. These are controlled browser
interaction observations, not physical iPhone performance. The CXR3 run
must re-establish correctness; prior UT8/presentation status remains separate.

## CXR3 — direct character-centric Team
1. team-summary.ts composes authoritative deployment and roster capacity,
   ready/restricted/unavailable personnel, reserve readiness, recruitment quote
   and assignment eligibility. Eligibility is determined by the actual domain
   transition (read-only quote), not a second rule implementation. Recovery
   projection advances the existing medical clock only on an immutable copy;
   eligibility and recovery completion are distinct. Lasting limitation remains
   restricted after recovery.
2. team.ts owns the Department Career workspace. Compact adaptive roster
   columns use assigned size; full capacity is passive text rather than a
   disabled full-width button. Management is before selected operator content.
   Only one inspector is mounted, selection is preserved by the shell.
3. team-assignment.ts owns shared career candidate presentation for recruitment
   and recruitment+assignment; focused native dialogs, safe active-deployment
   locks, reserve selection, explicit add/remove/change. Removing returns an
   operator to roster, not retirement. Legacy assignment UI is isolated.
4. team-inspector.ts directly renders persistent identity and committed full-body
   model, then lazily mounts Loadout, Personnel or Service record through the
   existing section switcher. No career disclosure construction/relocation.
   Reuse quick-kit transactions, existing Studio navigation, competency,
   aftercare and history sources. Treatment, assignments, retirement retain
   existing domain handlers. Medical actions grouped under Personnel; daily
   advancement and recovery break are department actions above the inspector.
   Record summarizes operation participation and links; raw recorded events
   remain accessible under a disclosure; deeper career curation is CXR6.
5. Quick-kit retains existing direct slot drawer and transaction semantics.
   Labels live inside visual tiles; larger integrated asset frames and committed
   pistol recipe previews use the current thumbnail service. Full-model
   orthographic camera accounts for output aspect; pistol-only campaign
   portraits use the existing neutral unarmed preview instead of pretending a
   primary is held. No new animation controller. Reconcile Release A's navy
   patrol cap/trouser defaults and color authorization; do not rewrite saved
   customized wardrobes. Release A's gameplay pistol geometry and AAR pose
   work remains separately tracked.
6. Delete career-only inspector disclosure assembly, duplicate recovery panel,
   old sectioned inspector styles and eager career recruitment construction.
   Preserve legacy and full Studio layouts.
7. Regression: deterministic roster/medical tests, canonical slot transition,
   committed-deployment lock, reserve continuity, recruitment expansion and
   save purity. Browser tests check lazy sections, persistent identity, preview
   dimensions, focused roster route, actual remove/re-add and inventory
   invariants. Continue paired performance and screenshot audit; actual
   screenshot review and physical-device profiling remain required.

CXR3 uses the same CXR0–2 branch to avoid overlapping UI patches. The visual
selection catalog/drawer unification across Supply and Studio is CXR5; deeper
record curation is CXR6. No changes to campaign save schema or progression.

## CXR0–3 release closeout
Merged PR 2232 into main at 903f8bedb82b42832d4dd3af51fbacd5e72ccacf.
Production deployment run 48624552572 succeeded. CXR3 browser acceptance
48624445471 passed after correcting the inherited narrow preview selector.
Critical navigation and Pages preflight on that revision passed. Earlier
Release A/B branches 2227/2228 are separate and report merge conflicts;
their NVG, movement, and UT8 presentation failures require independent
reconciliation. Their already-reconciled navy wardrobe changes are in main.

## CXR4 — Cases and briefing
- Direct Department Career case list, no legacy carousel, hidden navigation,
  index rail, intelligence-disclosure construction or duplicate review buttons.
  Shared four filters use the actual response calendar order; mount only
  matching cases; meaningful empty states. Show schedule, risk, title, known
  site/address, environment, reward and deadline without briefing prose.
- cases-summary.ts projects revealed persisted contracts, validated graph
  metadata, legacy follow-up links and valid evidence receipts only. No
  authored unrevealed template expansion. Missing source records are explicit.
  Investigation route shows the actual directed relationships, including
  multiple source responses, and links to recorded operations or open cases.
  Closed scheduling outcomes remain separate from real field reports.
- cases.ts owns direct presentation, shared calendar route, bounded lazy
  investigation/closed-record batches and canonical eligible reopening.
- Briefing retains the existing reported situation, objective, intelligence,
  conditions, known risk, readiness and scheduling projections. Readiness
  warnings precede the roster. One explicit Accept Assignment action commits
  only through existing chooseContract; tactical planning and GO unchanged.
  Career evidence analysis reuses the real evidence-scoped recon and research
  transitions and refreshes the same briefing from the committed snapshot.
  Legacy briefing and old contract controls remain supported.
- Team and Supply preparation retains current case ID and original return
  destination. Return controls are available across preparation workspaces;
  explicit cancel removes route intent and banners, including not-yet-mounted
  workspaces. New case review replaces old preparation context. Committed
  deployment disables other assignment review. Modal background is inert
  while reviewing; dismiss/hide/refresh removes the modal.
- Remove retired career card styling and filter/accordion construction.
  Keep legacy layouts isolated. No campaign rule or save schema changes.
- Tests: canonical ordering/deferral/recall, revealed-only receipts, closed
  status and save purity; browser direct card geometry, no nested controls,
  empty linked filter, real Team/Supply return, one acceptance button and
  lazy investigation route. Run all CXR fixtures and actual screenshot review.
  Initial critical navigation passed; full compiler caught a redundant type
  import and it was removed. Final candidate gates must be checked.

## CXR4 release closeout
PR 2233 merged into main at 483e627fbdd86b9247e89bad31a5c5868841bf63.
Production deployment 48634308085 succeeded. CXR4 responsive acceptance
48626297024, comparative audit 48626297133, and critical navigation
48626296990 passed before final gallery disposal-order correction.
UT8 presentation remains unresolved.

## CXR5 — Supply, Armory and shared equipment choice
1. supply-summary.ts composes actual squad refill and purchase quotes. No
   alternate inventory ledger, prices, carry rules or restock transactions.
   Expose reserve counts, exact issue quantities, shortages and estimated
   reserve purchase cost. Distinguish reserved flash quantities from immediate
   refill. Hide unauthorized zero stock but preserve actually owned items.
2. supply.ts directly renders current needs, stock and explicit issue action.
   Allocation, readiness, individual reserve purchases and Armory are lazy
   focused routes. Reuse the existing route restoration on transaction refresh.
   Confirm paid reserve purchase with its quoted quantity and cost; it adds to
   HQ only. The canonical issue action remains separate.
3. Armory uses existing catalog projection, shared card renderer, availability
   filters and bounded pages. Clarify spare HQ stock versus issued count,
   best reserve condition, future unlock and affordability/capacity reasons.
   Exclude permanently out-of-catalog items unless owned. Reuse existing
   procurement/gear handlers and their confirmation semantics. Existing
   unrenderable model variants retain textual fallback.
4. Extend fieldwork-select rather than introduce a new drawer. Career quick
   kit supplies real asset references, compatible choice quotes and committed
   label semantics; preserve explicit removal. Hide permanently out-of-career
   variants, retain future/current choices. Clean detached popups and listeners.
   Use the same sequential portrait/asset capture service; no renderer per card.
   Studio retains its dedicated richer model gallery, but shares accessory
   variant definitions and the existing long-gun attachment browser.
5. attachment-choice.ts shares accessory card status/action presentation
   between pistol and long gun. Studio and Team derive pistol variants from
   the same definitions; each retains authoritative transaction/preview ports.
   Pistol cards mount only when first opened. Long-gun browser remains shared
   with Studio, with its existing async preview cancellation.
6. Maintain legacy Supply, full Studio and other campaign paths. New direct
   career Supply bypasses old eager stock/catalog construction. Avoid replacing
   global equipment economy or preview geometry for this UI refactor.
7. Verify reserve quote/commit parity, authorization, owned vs issued,
   active-deployment restrictions, immutable variant projection, lazy route
   construction, drawer open/close, real purchase and save invariants. Compare
   browser performance using existing CXR matrix. Final CI and device visual
   review remain necessary; no claim of measured speed improvement before results.

## CXR5 release closeout
PR 2234 merged at 05944e943fa72d2ae05c5ab511ff668f624cf620.
Production deployment 48637933694 succeeded. Responsive browser,
critical navigation, operator/loadout, preview performance, paired CXR
audit and Pages preflight passed. Ground Zero subsequently passed; UT8
was still in progress at the last check.

## CXR6 — Career, rewards and service records
- Direct career.ts workspace with lazy Progression, Operations, Department
  factories; legacy chronicle stays available for other profiles.
- Chapter progress uses existing lifetime success counter and real chapter
  capacity thresholds. Minor milestones remain distinct. Roadmap is compact,
  with lazy equipment previews. Scheduled grants, actual delivered grants and
  authorization are separate; absent historical receipts remain unknown.
- career-records-summary.ts projects only retained reports and canonical
  department/service counters. No inferred casualties, outcomes, awards or
  replay availability. Report titles use the existing historical incident
  adapter and explicit missing-record fallback.
- career-records.ts provides searchable, filterable, eight-row paginated
  history, one lazy focused report inspector, exact old-report navigation,
  objective/result, personnel evidence, standing/support and grant receipts.
  Reported leads and retained force reviews remain distinct.
- personnel-record.ts is reused by Team and archived personnel, with lifetime
  metrics, bounded operation and event lists, distinctions and shared-service
  links. Missing, confirmed deceased and retired remain distinct.
- Department shows canonical standing, lifetime response/review/harm/support
  counters, recorded recognition, lazy service archive and personnel events,
  retained scheduling consequences. Investigations remain owned by Cases.
- HQ, Cases and Team use one exact report route; report personnel links
  select the relevant active operator's service tab. Legacy route fallback
  retained. No progression, settlement, replay-storage or save-schema changes.
- Tests cover historical report filtering, delivery provenance, lifetime vs
  bounded history, archive status and immutable browsing. Browser fixture
  matrix exercises lazy Career, eight-record pages, older report selection,
  archive lazy mounting and unchanged saves. Initial compiler caught an
  Element.dataset type error in archive selection; corrected to typed button.
  Final acceptance and actual device visual review are outstanding.

## CXR6 release closeout
PR 2235 merged at 1e28af527c7cc524edc24e516edf5e811e0d953d.
Production deployment 48641703474 succeeded. Final CXR6 responsive
acceptance 48639283102, CXR audit 48639282924, critical navigation
48639282917, Ground Zero 48639283448 and Pages preflight 48639282899 passed.
UT8 48639283104 still failed its portrait presentation check: six collapsed
GROUP-menu buttons had nonzero off-screen geometry. Desktop and landscape
passed; the CXR7 fix targets the actual collapsed menu, not the witness.

## CXR7 — Final architectural consolidation
### Ownership and measured source baseline
At CXR6, campaign-ui.ts was 3675 lines / 213653 source characters.
campaign-style.css and campaign-uxr-workspaces.css together were
4252 lines / 255699 characters. At CXR7 implementation closeout, controller
3058 lines / 176722 characters (617 lines, approximately 17% removed from
the controller). Extracted code is not deleted functionality or a claimed
bundle-size reduction. CSS now has three ordered files totaling 4241 lines /
254284 characters, including the compatibility layer and 229-line direct
career layer. Twelve superseded rules were pruned. Retained legacy CSS and
legacy armory are explicitly not a blanket deletion target.

### Implemented stages
- CXR7.1: Extract campaign-handlers.ts (type-only transaction port, with old
  public re-export), legacy-chronicle.ts (old records and archives), and
  assignment-briefing.ts (read-only briefing/modal with injected navigation
  and transaction actions). Preserve existing handlers, visible controls,
  input/keyboard behavior, save schema, legacy modes and original case
  preparation semantics. Briefing environment projected once, dismissal
  idempotent. Controller now owns route/state coordination rather than
  constructing the extracted views.
- CXR7.2: presentation.ts owns metric grids, bounded append batches, page
  clamping and pager controls. Reuse in case history, operation history,
  personnel archives, department records and catalog. Workspace activation
  updates previous/current panels rather than every visited panel. Focused
  detail lifecycle closes native dialogs before screen hide and rolls back
  newly appended partial content if a lazy mount fails.
- CXR7.3: Extract direct CXR2–6 styles into campaign-career-workspaces.css
  after the legacy/shared stylesheet, preserving cascade order. Remove
  obsolete career-only old Supply, Cases, HQ and history overrides; keep
  compatibility selectors for other modes. No blind CSS purge.
- CXR7.4: portrait-target.ts resolves explicit committed targets and rejects
  unknown assets. One snapshot-scoped scheduler coalesces concurrent visible
  roots, skips nested redundant scans, deduplicates equivalent requests and
  maintains one sequential transient capture batch; exact cache and per-host
  desired keys prevent stale writes after retarget/cancel. Cache bounded at 32.
  A narrow renderer port enables deterministic browser lifecycle tests.
- CXR7.5: Cache serialized wearer key within scan; reuse filtered/sorted
  catalog rows, canonical calendar projection and report index; avoid repeated
  query parsing for disabled instrumentation. Preserve read-only projections.
- CXR7.6: Fix collapsed GROUP command menu display and close immediately if
  actor scope no longer available; UT8 witness checks collapsed geometry.
  Update source-level acceptance tests to follow extracted owners without
  discarding prior assertions. Add tests for pagination, target resolution,
  cache keys and save purity. Browser witness tests multiple same-frame roots,
  one batch/two unique readbacks, warm reuse and in-flight cancel.
- CXR7.7: Extend CI paths and branch conditions so refactor/cxr branches
  run actual responsive and comparative gates. Audit summary includes paired
  median panel DOM and warm navigation metrics per workspace in addition to
  initial entry. Initial extraction navigation and preflight passed; later
  compiler found two unused imports, removed. Final gates must be rechecked
  on final head. Physical device testing, real visual artifact inspection,
  and old independent A/B branch reconciliation remain outstanding.

### Maintenance boundaries
Do not create new save, equipment, campaign progression or combat authority
in presentation modules. Prefer direct factories, shared projections and
existing transaction ports. Preserve narrow-scoped legacy fallbacks and
separate game simulation fixes from UI refactor. Do not interpret a successful
headless Chromium witness as measured physical iPhone frame rate.
