# Interaction and operator readability

## R1: implemented, pending validation
- Live tactical world-space depth-tested friendly foot rings: existing squad accent, 0.13 unselected / 0.31 selected, exponential fade, interpolated actor position. Do not leave rings for extracted actors, or show rings in clean photo, replay or bodycam.
- Projected light-switch marker at the authored wall detail height, gated by live disclosure. Dim at distance, brighter when within existing command range; icon distinguishes current power state. It is informational, not a new hit target or simulation authority.
- Remove the redundant projected selected circle in live 3D. Keep existing replay and flat-plan selection presentation until parity is validated.

## R2: environmental contact (not implemented here)
- Distinguish valid feet, movement clearance and hand lane. Support multiple reachable sides of furniture for primary and optional evidence; require correct-side wall fixtures and no through-wall/closed-door manipulation.
- Reuse fixed-step physical-contact episodes and the existing approach motor for small bounded steps. Do not teleport or modify the authored downstream route; cancel safely if clearance or contact is lost.
- Add a dedicated environment interaction intent to the existing physical contact/pose arbitration and replay contract. Reach with support hand; keep the firing hand on the weapon. Lean using torso rotation, not torso translation away from pelvis. Ease in/out; use IK reach constraints, foot planting, and existing action conflict arbitration. Apply to switches, breakers, evidence, coverings and props where applicable; preserve existing door handle/swing behavior.
- Use one availability check for palette, authoring, execution and marker state, with distance, obstruction, busy and unavailable distinguished. Add generated evidence reachability validation and witnesses for a folder atop furniture and a switch behind a nearby fixture.

## R3: silhouette readability (not implemented here)
- Full selected actor silhouette, thin and low opacity. Occluded friendly silhouette when a wall, door, furniture or other actor obscures it. All disclosed actors receive a subtle outline in low illumination; do not expose undetected hostile actors or unknown geometry.
- Use a real projected rig silhouette/depth mask, not a bounding box, duplicate limb edges or inflated geometry. One non-additive outline policy, with selected higher opacity; combine conditions without stacking.
- Reuse local illumination levels and render disclosure, smoothly fade strength with selection/light/occlusion. Disable in clean photo, bodycam and cinematic replay. Bound mobile GPU overhead; no additional shadow maps.
- Verify actual selected silhouette, partial/complete occlusion, local dark room with power toggled, disclosure regression, mobile performance, cold-frame and replay/clean-photo isolation.

## Validation
No local checkout or runtime available in this session (GitHub DNS resolution failed); R1 requires typecheck, automated CI and an actual mobile/browser render review before release. No production deployment or merge was requested/attempted.
