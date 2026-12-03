# SX — Studio Experience and Consolidation
Baseline main 4ae021654afdf61ecd39c4b3d7f9fc87fb4307d5 (#2104). Ten physical-iPhone screenshots show hidden item cards, layered controls, overlapping identity popups, inconsistent framing and dense carry/reference views. Source audit confirms separate popup state, vertically stacked weapon filters, drawer caps and legacy reference layout. Exact camera/render causes require reproduction. 
## Release batches
- A SX0–4: baseline, layout/style cleanup, drawer and fixed navigation, exclusive popups/authored dialogs, component visual consistency.
- B SX5–11: compact weapon browser, combined class/family/search, metadata/secondary parity, favorites/saved builds/expanded catalog, head and clothing hierarchy, materials and contextual removal.
- C SX12–18: responsive camera fitting, component bounds, orbit/zoom persistence, thumbnails, clipping and animation visual acceptance.
- D SX19–23: first-class carry, carrier inspection, supported quantity controls, presets, Arsenal parity.
- E SX24–29: faction/role/year browsing, reference gallery/inspection, comparison, research and authorized proposals.
- F SX30–36: controller/style consolidation, performance, accessibility, mode parity, native device review and production verification.
## Acceptance
Default selection shows cards and contextual actions without vertical scrolling on typical phones; expanded browsing is bounded and reachable; no competing popup; actual game assets remain canonical. Preserve transaction/stock authorization, deterministic carry placement, historic evidence distinctions, saved IDs and gameplay. Test desktop, 320–430 CSS px portrait, short landscape, keyboard and WebKit; native iPhone visual acceptance is independent from Chromium. Use existing targeted Studio CI lane. Group compatible commits; no merge while production deployment unresolved. Verify public expected revision before next release. Do not weaken unrelated movement gates.
## Ledger
SX0: screenshot/source baseline recorded. Runtime/browser and physical device acceptance pending. No changes to main.

SX1/SX2: portrait caps reserve stage space; the grip is separate from the bounded scroll body. Category changes and reference entry reset vertical position. Detail sections are a horizontal rail. Full responsive rule consolidation and short-screen acceptance remain open.
SX3a: roster, color, actions and developer view share exclusive popup state, outside dismissal and back handling; authored rename and confirmation dialogs remain open.
SX4/SX5a: single selected card frame, compact weapon action rail, collapsed search until requested. Combined class/family filters, metadata and favorites remain open.
Integrated Chromium smoke now checks grip stability, popup exclusivity and collapsed weapon search. CI pending; no native device run or public deployment verified. This is an initial release batch, not full SX0–5 completion.

## SX successor batch
A1 #2105 merged as 018c2c1 after all four PR workflows succeeded, including integrated Studio acceptance. Pages deployment/public build verification pending.
SX5b/c: class and family filters now intersect; picker switches retain filters, available families are constrained by the selected class, and a reset action restores default browse. Equipped exception preserved until separate equipped shortcut is introduced. Unit and browser regressions updated.
SX10a: swatch favorite is an overlaid accessible control rather than a separate row. Native device visual review pending.
SX3b: authored modal rename with draft authority and callsign validation retained; contextual browser smoke updated. Remaining destructive confirmations not yet converted.
Successor acceptance pending; no second production release until A1 public verification.

## SX Release B2 successor
A1 public Pages verification succeeded (46333147244). A2/B1 #2106 merged as 5697d03 after all four PR workflows passed; deployment 46334613011 completed successfully including public expected-build verification.
SX7a: primary catalog favorites are separate sibling controls on canonical model cards; no equipment mutation. Generation guard prevents stale callbacks. Existing equipped exception retained until distinct shortcut is implemented. Secondary favorites and complete parity remain open.
SX7b: expanded primary catalog grid with bounded vertical scroll and explicit carousel return, preserving the existing thumbnail scheduler and availability/authorization. Native device sizing and scroll behavior pending.
SX8a: binary accessory controls use compact pressed-state buttons, preserving disabled reasons and explicit prerequisite repairs; distinct shell models retain visual cards. Additional hierarchy simplification remains open.
Integrated browser assertions cover favorites without equipping, grid/carousel navigation, compact helmet toggles and shell cut thumbnails. Pending exact-head CI and native device acceptance. No gameplay changes or additional production release queued.

## SX Release B3 successor
B2 #2107 merged as 8217995 after all six PR workflows succeeded; deployment 46336908057 succeeded, including public expected-build verification.
SX6/SX7: current canonical Glock sidearm models now support independent persisted favorites, search, expanded catalog, clear filters and saved builds. Existing quote/choose authorization retained. Additional sidearm families and separate equipped shortcut remain open.
SX3/SX11: authored confirmation dialogs for saved appearance, optional gear, category clearing and automatic Duty Belt fitting. Cancel is non-mutating; acceptance checks current operator/category before applying. Existing quote authority retained.
SX12a: full-view refit and default zoom for library/carry/comparison previews; prevent those previews overwriting remembered draft orbit and zoom. Device visual acceptance and broader component camera work remain open.
Targeted browser and unit coverage updated; exact-head CI pending. No changes to gameplay or regression gates.

## SX Release C1 successor
B3 #2108 merged as a5b87f3 after all four workflows passed; deployment 46337888936 passed including public expected-build verification.
SX5: primary catalog now strictly matches filters. Separate equipped shortcut restores unfiltered catalog and preserves attachment access; clear empty-state message. Existing secondary equipped exception remains open. Unit/browser assertions updated.
SX9: base equipment picker uses actual slot names instead of generic Equipment. Deeper navigation flattening remains open.
SX13/SX14: distinct sidearm framing profile; restore draft orbit/zoom after component selection on return from library/carry/comparison. Physical-device fit and manual pitch/distance acceptance remain open.
SX19/SX20: carrier capacity cards and one active contents inspector; shorter copy, selection retained across quantity updates, existing placement/quote authority preserved. Armor visual marker still maps to rig as before. Quantity coverage beyond existing field items remains SX21 work.
Targeted regression checks added. Exact-head CI and native device acceptance pending; no additional production release queued.

## SX Release C2 successor
C1 #2109 initial integrated Studio acceptance failed on an unstable carrier locator. Corrected locator to stable carrier ID in 4f56316, retained selection assertion, all five workflows passed and merged as ee34c03. Public deployment pending.
SX15: weapon thumbnail captures now exactly match 16:9 cards; sidearms use a dedicated 8:7 profile, as do gear cards. Removed conflicting narrow-portrait ratio override. Projected-corner and aspect-ratio tests added. Visual device review pending.
SX10: material actions shared across solid/camouflage/favorites instead of duplicated choices; preserved canonical choice IDs and authority. Browser acceptance updated.
SX22a: saved configurations use authored selectable cards and explicit new-preset action instead of native select. Scope and storage authority retained; previews and preset confirmation cleanup remain open. Browser acceptance updated.
Successor exact-head CI and native device acceptance pending; no second release while C1 deployment outstanding.

## SX Release D1 successor
C1 public deployment 46339993911 succeeded. C2 #2110 initially failed release preflight while C1 was deploying; reran that failed check only after public verification, all six applicable workflows passed (two skipped), merged as e2c93cd. Deployment 46340378124 is running.
SX22b: selected presets preview through existing standalone and mode-specific pure proposal transformations, without staging or publishing; unavailable proposals retain current operator. Authored replace/delete confirmations with cancel protection. Browser assertions added. Exact-head CI and physical-device acceptance pending.
SX24/SX28: separate Studio look browsing from research/comparison, default look gallery excludes research panels; existing evidence and proposal tools remain available in explicit research workspace. Non-Studio reference browser retains existing presentation. Authored faction/role selectors, timeline/gallery composition, separate comparison and proposal workflow remain open.
No additional production merge while C2 deployment outstanding. No gameplay authority or regression gate changes.

## SX Release E1 successor
D1 #2111 merged as b5e1c5c after four successful workflows; deployment 46341030894 succeeded including public expected-build verification.
SX24/SX25: authored searchable faction, role, environment, browse and all-look filter panels; snapshot years shown in a dedicated rail. Existing exact-year input retained. Faction/role changes update the shared operator preview even if the new first snapshot is selected internally. Empty matches cannot be applied.
SX26: ordinary reference view emphasizes representative appearance; gear breakdown, modeled attachments, missing assets and source notes available in a collapsed inspector.
SX27: first/second snapshot preview and return controls reuse shared operator canvas without changing selection or applying equipment; evidence differences retained.
SX29: authored confirmation for supported historical equipment proposals, retaining mode-specific authorization.
SX8/SX9/SX31: eliminated redundant helmet section rail, preserved ordered canonical groups and compact toggles, simplified Back, retired index CSS. SX14/SX33: reference camera reset uses full view, Escape dismisses active popup and restores trigger focus.
Browser assertions added for selector search, year selection, inspection and A/B preview, flattened helmet rail. Exact-head CI and physical-device review pending. No authority/gate changes. Remaining: broader camera/clipping/animation visual acceptance, supported quantity access, Arsenal parity, consolidated dialog/controller ownership, profiling/device matrix and final verification.

## SX Release F1 successor
E1 #2113 merged as a508ecf after four successful workflows. Deployment 46341868849 passed including public expected-build verification.
SX2: drawer subcategory/component/tab navigation now outside its scroll body. Added 320px and 430px portrait resizing checks and fixed-header witness.
SX3/SX30: shared authored confirmation presentation for operator actions, preset replace/delete and historical proposal; reset-all uses authored guarded confirmation and existing host reset authority. Host-level leave prompts remain unchanged.
SX16/SX30/SX32: shared cancellable thumbnail scheduler for appearance and sidearm cards; only near-visible sidearm cards submit work, and panel changes retire pending work. Existing bounded exact-snapshot cache retained.
SX19–21: Carry shortcut in Weapons; primary reserve summary and sidearm spare quantity changes through existing standalone/Quick Play quote/issue authority, read-only in Campaign where no issue adapter exists. Distinct armor marker and carrier camera profiles, pack inspected from rear. Primary ammo, medical and tools retain existing issue authority; no invented stock controls.
SX31/SX33: removed unused detail-index state and added keyboard Escape/focus checks. Unit/browser checks added for carrier identity, camera profiles, responsive navigation, quantity changes and reset cancellation. Exact-head CI and native physical-device acceptance pending.
Remaining explicit gaps: SX6 complete sidearm-family parity (current canonical issue adapter supports Glock), SX12–18 native device framing, clipping and contact polish; SX21 additional quantity controls need mode-specific stock/issue adapters, SX23 further attachment editor visual parity; SX25 full-operator gallery thumbnails, SX27 richer compare presentation; SX30/31 broader controller/style cleanup, SX32 measured device profiling, SX33–36 WebKit/native phone and final acceptance. Do not mark full roadmap closed on automated checks alone.

## SX Release F2 successor
F1 #2114 merged as 8613575 after all seven applicable workflows passed (two skipped); deployment 46342619574 passed including public expected-build verification.
SX6/SX7/SX23: strict sidearm filter membership with separate equipped shortcut; secondary Saved builds route retains library mode, opens correct saved filter rather than editing equipped pistol. Existing Beretta inspection remains separate from supported Glock issue authority.
SX25: full-body reference thumbnails use the detached operator rig, existing renderer and bounded thumbnail cache, explicit visual snapshot key and cancellable near-visible scheduling. Captures use portrait framing; no additional WebGL context. Browser/unit assertions added.
SX12/SX14: auto-fit overview refreshes visible bounds after equipment changes; reference/carry/comparison return restores manual pitch and distance as well as azimuth/zoom. Native device visual acceptance still required.
SX33/SX35: focused WebKit touch/layout and rendered-thumbnail smoke added to existing CI lane; collects portrait and landscape captures and metrics. Not physical iOS acceptance.
Remaining closure gates: exact-head F2 CI, public F2 deployment, physical iPhone framing/scroll/gesture/thermal review, screenshot-based clothing and equipment clipping/contact acceptance, further device-driven tuning if warranted. Unsupported sidearm issue and primary ammo/medical/tools stock controls remain genuine domain limitations; no speculative authority added. Broader editor visual parity, richer side-by-side comparison, host-level discard dialogs and further controller/style decomposition remain incomplete. This is not full SX closure.


## SX F3 closure candidate
F2 #2115 merged as 2582db9 after all eleven applicable workflows passed. Pages deployment 46444975016 succeeded including public expected-build verification. The initial routing failure was corrected by registering the WebKit smoke in the consolidated router. The exact F2 integrated browser artifact (15391351835) was downloaded and visually reviewed: Chromium captures show the reference portraits, equipped-card treatment and contextual panels; the WebKit portrait and landscape captures reveal a blank main operator canvas even though thumbnails and DOM assertions passed. This is a real outstanding visual regression, not proof of a native iOS failure. F3 retains the Studio-only drawing buffer and requires a composited screenshot pixel witness in WebKit; the proposed fix must pass before release.
F3 implements authored host discard prompts, comparison portraits using existing detached captures, stock-aware Campaign ammunition/medical resupply with fit validation, saved-build management consistency, read-only other-family sidearm references (no unsupported issue authority), wider desktop library/carry layout, compact category removal, and actual posed-hand anchors for glove/wrist inspection. Unit and browser coverage updated. No gameplay renderer changes or stock authority bypass.
Closure checklist: F3 exact-head CI and public deployment remain pending. Native iPhone touch, scroll, framing, memory/thermal behavior and comparative clipping/contact/animation review remain physical-device acceptance; simulated browsers cannot satisfy them. Full arbitrary inventory quantity issuance and live M9 issue/ballistics remain domain work, not UI-only features. Broader stylesheet/controller cleanup remains incremental, and screenshot-based appearance refinements must be reviewed against actual models rather than guessed. Do not declare SX complete until the remaining gates are resolved or explicitly descoped.
