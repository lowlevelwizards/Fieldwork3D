# LEP E — integrated consolidation and optimization
Base 34b051ca75faffae674c62b8e7fb8e910de0030f. D deployment 48721727715 succeeded; corrected D focused environment and replay checks passed. Historical D3.30 physical movement gate remains failed on candidate and preceding base.

## LEP7: bounded lighting work
- Retain the existing 48x48 field and 256x256 region mask, room fallback, eight-Hz authoritative sampler and exact geometry/power identities.
- Independent visible and IR channel signatures reuse serialized source snapshots. Conservative grid coverage from each source's full range bounds; previous coverage is cleared when moved/removed. Cached dynamic samples preserve full double precision before the original float32 static plus dynamic byte conversion. Static geometry/power changes force resampling.
- Empty, unchanged and off-grid source states do not invoke dynamic point samplers unnecessarily. Skip dynamic texture upload when the bytes are identical. Added bounded CPU work arrays; no additional GPU textures or passes. The existing field's authoritative point sampler is unchanged.
- Handheld lamps use their identical body-relative emission descriptor without a redundant gun-clearance solve. Mounted emitters keep real rail/clearance resolution.
- Shared pure transient profile and exact optical geometry identity for plan and 3D; use immutable covering array signature cache. Persistent lit/Basic/billboard shader response generated from one explicit function, no fragile string surgery for shading variants. Ordinary lit meshes bypass structural-wall normal calculations via existing uniform.
- Indexed wall impact owner lookup, same reveal and occlusion policy. Residual owner merge explicitly excludes charge markers and records actual build census. No cross-owner merging or weakened historical draw gate.

## LEP8: acceptance and remaining issues
- Focused unit integration compares full-grid reference bytes for independent light motion, expiry, off-grid sources, door changes and reset. Existing shader pixel witness and A-D regressions retained.
- Reuse existing matched base/candidate CI job. New receiver workload compares all three texture bytes at 80 deterministic steps; counts actual static, visible and IR sampler invocations and upload versions. Requires exact output, identical static work, strictly less dynamic work and no additional field uploads. Five repeats report CPU wall time descriptively; not mobile hardware GPU evidence.
- E6.18 seed 23 on C corrected head reported exactly 876 main-pass draws p95 in both modes and identical environment totals (25,402). This is lost incremental optimization, not a measured increase. Existing strict gate retained. Added build-time residual and cross-owner batching census to diagnostic export and failure report; further attribution needed before replacing or retiring that historical gate.
- Wall-base speckling: unified wall trim and T-junction skirting overlap are plausible candidates; no actual reproduction or established root cause yet. Do not apply arbitrary depth bias or change architecture/visibility ownership without matched pixel evidence.
- Full integrated real-device visual and GPU acceptance, unresolved D3.30, and E6.18 measured resolution remain open. CI pending. No claimed FPS improvement or fully verified release before results.

## Reconciliation evidence (December 11)
- Latest corrected candidate 7ca42618: 37 successful workflows, six skipped and four still queued at observation; E6.18 and C8–C11 failed. Mobile handover and operational-control browser regressions passed.
- C11 reports 15/15 historical mission rows changed against C-R2, with zero invalid or semantic-invalid missions. To determine whether the changes are inherited, reuse the existing exact-PR-base presentation parity diagnostic for this branch. Its comparison is strict across all 15 rows; the existing historical gate and thresholds are unchanged. No mission parity claim until this paired comparison runs.
- E6.18 still shows zero measured main-pass draw reduction for seed 23 (876 p95 both modes). Build-time residual batching does not establish actual visible savings. Do not count culled/hidden geometry as performance improvement or relax the live-draw gate.
