# SD2 — Functional programs and departmental coherence

Parent SD1 PR 2170 (bcf6982), SD0 baseline a4c2bb0. SD1 is not yet released.
SD2 is a dependent feature branch; do not merge it independently over failed
SD1 compatibility gates.

## Scope
1. Define core functional groups per archetype, ownership and capacity semantics.
2. Use subtype-sensitive floor-area allocation targets (not building codes).
3. Distinguish single coherent departments from legitimate repeated private
   rooms, work bays, machinery halls, storage galleries and independent units.
4. Improve authored program on its actual grid after massing/construction
   evolution, before capacity sizing and wall compilation. Preserve footprint,
   front, hallway/aisle cells and unit boundaries. Bounded deterministic swaps
   preserve roles; targeted conversions of redundant disconnected cells must
   preserve every existing essential role and at least one kitchen cluster.
5. Improve direct workflow contact as a preference, not a hard route guarantee.
6. Report residual problems after actual physical construction. Do not merge
   disconnected zone IDs or claim labels guarantee a functioning installation.
7. Audit both original and revised metrics against SD0 and SD1. Compare
   generation failures, mobility, functional completeness, kitchen fragmentation,
   and performance. Reproduce witness seeds and protect saved-site geometry.
8. Verify CI and deploy only after reconciliation.

## Policy
New generated SD1 sites use SD2 by default. Explicit functionalProgram:false
retains SD1; spatialDesign:false retains pre-SD1 generation. Keep serialized
geometry authoritative; no migration of existing sites or replay snapshots.
Core groups use alternative roles where appropriate. Missing groups are
advisory when the available program cannot safely accommodate them.
Apartments and motels retain authored unit and entrance cells in SD2;
unit-level diagnostics still apply. Full suite/household design belongs to
SD5/SD6. Do not blindly consolidate utility equipment or multiple service bays.
Restaurant food production is the initial strong continuity policy: one
kitchen cluster, ancillary pantry/service areas, dining capacity sensitive
to subtype. Avoid repeated complete kitchen equipment in distant zones.

## Out of scope
Whole-zone furnishing/installation solver, partial partitions, new route
simulation, new room assets, visual rendering, and full building-type
redesigns. Existing navigation and geometry checks are not relaxed.
