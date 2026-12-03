# SD1 — physical spaces, functional zones, department ownership
Parent: SD0 (PR 2168, a4c2bb0692f4b1f5cad4f018c31c565412dc17e1).

## Contract
Existing Room is a floor cell, not necessarily an enclosure. Keep its ID,
purpose, zoneId, footprint, ownership, and all geometry consumers intact.
Derive a read-only spatial graph from authoritative final room boundaries,
walls, doors and openings. Never infer an open seam from a missing door alone.
A full shared edge without a wall or aperture joins a physical space; an arch,
door, partial partition or touching corner does not. Components cannot cross
unit or structure ownership. Keep geometrically distinct functional zones even
when adjacent compatible uses share one enclosure. Departments are scoped
organizational groupings, not evidence of physical continuity; a fragmented
department retains its zone and space IDs. Repeated private rooms/suites remain
independent. Unclassified roles receive independent departments.

## Delivery
- SD1.1: scope/version compatibility; no saved-site migration or runtime geometry rewrite.
- SD1.2–4: deterministic geometry-derived graph, zone and department membership,
  fragmentation evidence, precise ownership.
- SD1.5: compiler supports a conservative allowlist of open mixed-use seams,
  never between units or into private/clinical/service rooms; allow enclosed
  layouts as a deterministic alternative. Existing arches remain transitions.
  Reserve real seam approaches in furnishing. New generation defaults on;
  explicit spatialDesign:false preserves old generation policy.
- SD1.6: new-site circulation-only contracts (aisle/foyer/vestibule); keep
  essential bed, bath and kitchen requirements; legacy contracts stay intact.
  No solid furniture inside aisle cells merely to meet a contract.
- SD1.7: workflow audit recognizes actual wall-free seams; export semantic graph
  in SD0 audit evidence; preserve original audit dimensions for comparability.
- SD1.8: synthetic geometry/privacy tests, generation witnesses, replay parity,
  SD0 corpus comparison, critical CI, merge, Pages deployment confirmation.

Scope exclusions: full program sizing and fragmentation repair (SD2), authored
partial walls/glazing (SD3), human journeys (SD4), specialized whole-unit and
whole-zone furnishing (SD5–9), visual Map Lab tooling (SD12).
Do not assume a department is coherent just because its label matches, do not
relax real collision, and do not remove legitimate private rooms. Existing
saved geometry is authoritative. No runtime flag required for new generation.
