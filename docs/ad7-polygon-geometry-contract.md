# AD7b — polygonal geometry activation gates

This stage introduces optional convex world-space room polygons, not procedural polygon generation. Rectangular room snapshots remain unchanged. A room's x/y/w/h remain the exact AABB; polygon vertices are cyclic, finite, strictly convex and bounded to 3–8 vertices. No arbitrary concave polygon or hole is supported (compound rectangular zones remain the existing representation).

## Consumer status

| Consumer | State |
|---|---|
| Shared area, point and rectangle containment, boundary edges, fan triangles | Implemented |
| Cardinal site orientation | Polygon-aware |
| Exterior footprint and prebriefed exterior raster | Polygon-aware; ordinary rectangle fast path retained |
| Static collision and ray intersection | Segment-based already; must verify perimeter closure and openings on actual polygon sites |
| 3D floor and roof, compiled floor-mask atlas and weathering | Integrated polygon slab/overlay and mask UV path; browser verification pending |
| 2D tactical map, briefing and remembered floor disclosure | 2D tactical room floor and grid clipped; briefing/other disclosure consumers pending |
| Window placement/geometry | Pending; existing vertical/horizontal contract must reject or explicitly support angled segments |
| Furnishing, cover, dressing, encounter positions, exterior property/parking placement | Ordinary furniture and restaurant group containment integrated; kitchen worklines, recovery, orientation, queues, decoration, encounter and exterior consumers pending |
| Room topology/quality/geometry metrics | Pending actual polygon areas, contact boundaries and signature handling |
| Replay and snapshot migration | Pending historical-site parity and polygon roundtrip tests |

## Release gates

1. Keep generation of polygon footprints off until every affected consumer uses the same boundary.
2. Ensure all fixtures and encounter landmarks remain inside intended rooms, all exterior edges physically close except actual portals, and clipped exterior is correctly disclosed in both renderers.
3. Add explicit deterministic chamfer fixtures through floor/roof, 2D map, fog, collision, navigation, replay and production generation. Preserve legacy rectangular rendering and simulation.
4. Audit generation acceptance rate and mobile performance before enabling a rare seed cohort.
5. Reconcile exact fresh-world parity gates separately from saved-site replay parity. Never replace historical baselines just because a new layout is desirable. Keep movement acceptance failures visible.

AD7a angled internal divider walls remain separate and do not require polygons. No polygon-enabled maps are emitted by this commit.

AD7c adds mesh and atlas regression fixtures. No polygon generation is enabled. The remaining placement and disclosure consumers, snapshot parity and browser tests are required before activation.
