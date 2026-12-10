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

CXR2–7 are explicitly not part of this foundation: redesign HQ, Team, Cases,
Supply, Career, then finalize preview optimization and stylesheet retirement.
