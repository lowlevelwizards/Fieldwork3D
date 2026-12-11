# EIE Release D — environmental lighting
Base: deployed 980b130a97d30c1ab38320f494069ec72b97a12b. B and C are separate blocked PRs, not dependencies.

## EIE6
- Existing room-aware powered fixture program owns room-wide reflected fill, increased direct output and coverage. Only energized fixtures contribute, within the same actual room footprint; exterior ambient remains independent of switches. No legacy preset/topology ID change.
- Existing field is still the single source; actor levels and arbitrary point samples share the same components. No changes to fog or visibility authorities.
- Structural materials have a wall-face normal classification based on actual room geometry; exterior face and exposed cap have outdoor ambient, inner face samples its own side. No duplicate wall mesh.
## EIE7
- Existing 48x48 receiver now packs visible, infrared, region and temperature. Static 256x256 footprint mask generated once per site. Manual bilinear interpolation excludes mismatched room regions and falls back to a conservative interior floor if no sample exists. No sample-size increase to the authoritative simulation.
- Static grid values reused on portable-only changes, with independent key and bounded texture upload. No new real-time point lights/shadow maps; shader uses up to five texture reads, an explicit cost to benchmark on mobile.
- Room-aware 3D receiver is sole direct light presentation; duplicate weapon beam floor overlay disabled on that path; legacy/personal fallback keeps clipped fan with vertex fade. Flat fallback has radial fade and powered room shading. Existing disclosure masks unchanged. Pooled fixture heads are smaller/less saturated.
- Existing transient effect rendering, fog boundary presentation and wall-base speckling require actual scene capture/diagnosis; not declared repaired. No change to geometry/depth bias without a reproducible witness.
## EIE8
- Stable fixture profile based on room purpose, building archetype, era, wear and upkeep. Temperature is a cosmetic approximation, not photometric calibration. Powered backup remains dim; actual failed/off states remain dark. Existing power circuits and seeded fixture switches unchanged.
## Gates
- Focused regression and real WebGL pixel witness of adjacent rooms, switches, exterior and interior faces, standard and toon materials. Existing environment suites retained.
- Full real-scene visual acceptance and paired mobile GPU/CPU measurements pending. No performance speedup claimed from the static cache alone.
- B's D3.30 88-operator and UT8 preparation tests failed; C has the same D3.30 failure plus historic mission parity and stale E6 source assertion. No thresholds waived or baseline substituted. Exact cause of shared failures must be reproduced against deployed main before merge.
