# Studio redesign — SR roadmap and design contract

Baseline main a2f005b, production Pages workflow 46226668166 verified public build. Source review and five user-provided iPhone screenshots show duplicated viewport controls, dense button rows, clipped vertical rail, small item shots, raw carry instance IDs and unstable framing. No new device/performance measurement yet.

## Retention
Keep mode transaction, canonical equipment/appearance/Arsenal/carry authority, compatibility, persistence/rollback, reference/preset libraries, navigation, stale-callback guards, existing assets and legacy opt-out. No movement, gameplay, storage-schema or model changes. Restore original Studio's neutral inspection backdrop, compact hierarchy, grouped categories, contextual bottom sheet, clothes-only inspection and authored thumbnails. Developer Lab retains unique diagnostics; no permanent debug button.

## Layout contract (SR1–2)
Portrait: compact one-row Back / Operators–Arsenal / Apply header, small identity row with callsign and overflow, large unobstructed character stage, one compact view menu, horizontal category navigation, one contextual bottom drawer. No side rail on phone. Drawer closes to restore stage; preserve touch targets and safe areas. Landscape: stage left, bounded editor right, compact header. Desktop: generous stage and bounded right/low editing panel; no arbitrary full-width toolbar. Use existing Fieldwork palette, brass primary action, muted text tabs, sage highlights, white card selection dot. Limit overview to roughly 8–12 visible action targets as later group navigation lands. Explicitly label icons; never shrink touch targets to hide crowding.

Prototype states: overview = header / identity / full viewport / category row; editing = same header / focused viewport / category row / item-material-detail drawer; carry = same header / compact viewport / single inventory drawer. Prototype is a design specification, not validated browser layout.

## Stages and gates
A SR0–5: baseline, hierarchy/prototype, shell, single viewport control owner, inspection framing/lighting.
B SR6–10: grouped navigation, one contextual drawer, thumbnail composition/pipeline, full catalog audit, appearance parity.
C SR11–16: carry names/capacity/quantity, identity/history, library, Arsenal routing/presentation, inspection/Lab.
D SR17–22: responsive accessibility, refresh performance, mode parity, actual contextual screenshots, cleanup, production cutover.
Commit stages to feature branch; batch releases only after critical build and smoke. Existing default route remains on main until release. Do not claim visual acceptance from a smoke pass; inspect real portrait/landscape contextual screenshots and verify previous Pages deployment before merging. Movement gate is out of scope; do not alter it. No deletion of legacy before parity.

## Acceptance
One control owner, no duplicate controls, no raw IDs in player surfaces, no outer scroll for standard operator editing, one intentional gallery scroll, usable viewport in both orientations, 44px touch targets where practical, stable camera and selection, no storage changes until explicit apply, rollback on save failure, no leaked resources. Record device and performance limitations honestly.
