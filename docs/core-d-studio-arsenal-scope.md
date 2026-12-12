# CORE Release D — Studio, Arsenal and equipment presentation consolidation

## D0 first audit checkpoint

Branch stacked on C candidate 10d28660736ba8ed642af3524dcf41eb1b85cf97; not yet based on deployed C. Last verified production Release A d775d8ce84a8c75b9fa0d82596c82ce41307555f. B and C remain open. User-approved acceptance: compare exact deployed base, no meaningful regression in visual or behavioral truth, resource lifetime or deterministic outcomes. Historical failures are separately recorded, not silently waived. No production flag for accepted changes.

Actual Release A architecture artifact 16583199227 (base-architecture.json) reports 1,783 source files and 12,423,978 source bytes. A targeted production path census of operator-studio, arsenal/, equipment-preview, equipment-visual, loadout and operator-rig yielded 65 files / 583,240 bytes. This is a path-based subset, not complete transitive ownership. Largest selected owners:
- equipment-preview.ts: 1,538 lines / 31 imports. One CampaignKitPreview already owns the render context, live rig, detached lazy thumbnail rig, synchronous/asynchronous render targets, readback buffers and thumbnail cache. Retain that ownership; don't create a new viewer or another WebGL context.
- arsenal/workbench-screen.ts: 939 lines / 19 imports. Owns recipe selection, pending commands, undo, saved recipe, mounting sliders, DOM interaction and viewport lifetime. Existing surface controller owns close/restore.
- arsenal/viewport.ts: 366 lines / 18 imports. Uses on-demand invalidation, one queued RAF, resize only on size change, pointer gestures and explicit idempotent dispose. Avoid reimplementing B's frame scheduler here.
- operator-studio-bridge.ts: 243 lines / 10 imports. Owns route/bridge and delayed preview release. Scope includes unified Studio, campaign and Quick Play workspace, not legacy unused UI in isolation.
- operator-studio-graphic-lighting.ts: 623 lines / 5 imports. Already caches material variants and ramps. Geometry/material ownership fix in B must be integrated before changing these lifetimes.

Known open B concern: template rollout was deferred when dense commercial geometry count increased. Do not automatically enable pooled Arsenal options e626Weapon/e627PartBake or merge old PRs #1656/#1631/#1635/#1613 until exact recipe, attachment/socket, disposal, and dense resource comparison proves value. #2044 compatibility cleanup requires active replay, saved weapon and lab consumer inventory.

## D1 — ownership and preview lifecycle
Compare mounted live preview, thumbnail rig, cached data, framebuffer restore, GPU readback, cancellation and teardown in every actual surface. Use existing workspace, preview and thumbnail owners. Test rapid operator/category switches, async cancellation, same recipe repeated, close/reopen, context unavailable, stale results, pointer capture and hidden document. Correct only real ownership gaps. Preserve live studio pose and camera, side profile, existing lighting and visual truth.

## D2 — thumbnail and catalog work
Measure request deduplication, key completeness (weapon recipe, loadout, wardrobe, appearance, pose, color, gear placement), sync/async readback, queue invalidation, memory bounds, cache hits and first visible item latency. Reuse existing cache and scheduler, avoid generating hidden catalog items; preserve existing selection/None/unequip behavior and no misleading stale thumbnails. Test device fallback, exact input keys and valid cache reuse.

## D3 — equipment/Studio state and UI consolidation
Audit unified workspace plus HQ and Quick Play equipment routes, operator appearance, visual identity, selection, catalog eligibility, staged application, persistence, presets, and gear categories. Use one actual authoritative change application path. Preserve existing colors, compatibility, stats, equipment assignment, saved ID and stockpile authority. Remove only proven redundant paint/refresh/listener work. No unrelated interface redesign.

## D4 — Arsenal weapon workbench
Audit workbench screen, recipe state, mounts, selection, undo/redo, load/save/apply, model rebuild signatures, camera fit, socket dots, gallery and Glock viewers. Avoid rebuilds only for semantically identical recipes and maintain exact mount geometry, access, optic/attachment visibility, animation hooks, live configuration and replay compatibility.

## D5 — measured geometry/material compilation
Audit existing geometry pool, validated rigid part compilation, shared palettes and template caches. Evaluate previous branches individually rather than wholesale merge. Prove exact silhouettes, transforms, UVs, normals, appearance/material roles, socket/pivot identities and owner-level draw/vertex/resource counts. Reject extra geometry or missing selectable parts; no quality reductions or arbitrary default flags.

## D6 — shared presentation and structural subtraction
Remove redundant helper and controller logic only after ownership and caller audit. Preserve Operator Lab, weapons gallery, sidearm, training, archived recipe and replay compatibility, standalone tool pages and mobile UI. Re-run exact static census, count actual import edges and bytes; no file-size quota.

## D7–D9 — comparative integration and acceptance
Use exact post-C deployed baseline. Run real matched 1/2/4/8 roster and representative families/gear/recipe edits, mobile/desktop Chromium Studio, Arsenal, equipment, campaign/quick-play, rapid swaps, reload/context-loss and repeated mount/unmount. Record p50/p95/p99 build, first thumbnail, selection paint, draw/geometry/material, target counts, JS heap and context counts, deterministic equip/save/apply outcomes and screenshot/mesh evidence. Require no new source/test failures against exact main, no additional GPU/DOM lifetime leaks and no gameplay or saved data regressions. Native iPhone Safari remains separate evidence. Finish C acceptance and B integration before D merge/deploy.

Initial source review found an async thumbnail method checks request validity before the serialized GPU request but not after its readback resolves; the capture itself checks preview revision, while callers can invalidate independently. D1 candidate should enforce caller validity at delivery without canceling the existing cache or changing synchronous paths. More profiling is needed before claiming this is a player-visible bug or speedup.
