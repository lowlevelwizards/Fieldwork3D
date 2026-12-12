# Release B — illumination rendering and equipment
Baseline ff8a1f5af5223931c4700f4a8ba706d3310b846d; follows tactical interaction release A.
## Audit
Legacy Canvas/Three beam uses 11 rays and hard angular boundaries; modern room-aware field shares sight, local light grid and geometry at 8 Hz. Modern receiver uses a 48x48 site texture with room-aware interpolation and static temperature, no dynamic-source tint. The rail-mounted emitter exists; portable light uses body heading; IR is separately gated; cosmetic helmet lights are not issued equipment.
## Staged scope and acceptance
B0: single source-kind contract for active light, preserve existing one-switch/IR precedence and compatibility. No new visibility authority or duplicate sources.
B1: wider feather, modest extended range for modern white sources; bounded denser fallback fan and softened fallback geometry; existing optical blockers, darkness, NVG and legacy recognition retained. 
B2: shared cooler mounted LED and original handheld tint; apply to Canvas, legacy Three and room-aware receiver; no new shadow maps/lights.
B3: functional helmet-mounted lamp only with real issued portable flashlight + compatible protective helmet/rail mount; body/head-relative broad illumination, distinct profile. No cosmetic-only capability or free inventory. Suspect-only headband headlamp asset and source, with explicit encounter ownership; no player catalog, procurement or loadout entry. Role-based suspect issue belongs to Release E. Hand ownership/weapon handling belong to a subsequent pose release.
B4: shared readiness, control status and compatibility; one active source with IR > weapon-mounted > helmet-mounted > suspect headband > handheld; no hidden toggle bypass.
B5: source/occlusion/edge/tint/compatibility/cache regression coverage, bounded rendering budget, typecheck/build and mobile visual verification. Preserve existing darkness atmosphere, no changes to lasers or handheld shooting/reload mechanics.

Reconciliation: keep legacy 3D fan at its original 10 submitted triangles; shader feather remains, Canvas retains 21 samples and the modern receiver retains its 64² region-aware field. No operator headlamp inventory or price.
