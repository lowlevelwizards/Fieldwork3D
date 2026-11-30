# HA1 — Typed authored body choreography

Builds on HA0 and the existing A1 choreography sampler. HA0 exact-head workflow run 46341149347 passed (head e6d0452eedbc00ac27f51774bb8fa924aae02b72); actual gameplay captures and human visual assessment remain open. HA1 is infrastructure-only and does not activate a new gameplay pose. 

## Implemented
- breach-body-choreography.ts uses sampleChoreography and validateChoreography. No parallel animation engine or mutable clock.
- Versioned body clip format, bounded typed local channels (pelvis, chest, torso, head, paired knee/elbow guides), dense keys within an explicit channel mask, additive or absolute local-channel blending.
- Immutable compile-on-load, JSON roundtrip and validation; no per-frame clip validation.
- Event sampling against caller-owned action age; normalized active-foot-phase sampling against existing phase/progress. Both return zero influence at normal boundaries. Missing/invalid phase and out-of-window events return null.
- Explicit left/right mirroring: swap paired limb guides; invert lateral/yaw offsets.
- Ordered composition respects caller-supplied allowed channels; zero weight retains exact procedural baseline; limits are authoring safeguards, not a reach guarantee.
- Explicit interruption blend from caller-supplied sampled pose; deterministic actor/event/family variation selection with no render RNG.
- Existing Workbench choreography adapter adds body key upsert/remove, sample, mirror, import. Full-pose A1 serialization and throw support remain unchanged.
- Seven focused test groups added to HA0 verification workflow.

## Integration contract for HA2
1. Author a small locomotion profile family. Sample only authoritative recorded foot phase/progress, gait and state. Do not infer contacts from clip markers.
2. Compose body requests inside the existing body-motion/pose decision ownership before lower- and upper-body IK. Keep foot anchors, actor position and rigid weapon fit authoritative.
3. Use existing action/hand arbitration for allowed channels. Never overwrite foot targets, weapon transform, collision, action timing or tactical heading.
4. A contact-phase clip currently fades to neutral at its boundaries. Abrupt cancellation mid-phase requires caller-owned transition/recovery, not a new render clock. Validate real sequences and paired profile continuity before enabling.
5. Compare old versus opt-in candidate at identical fixed-tick contacts and existing game zoom. Reject reach loss, foot drift, weapon divergence and replay inconsistency. Do not treat bounded authoring channels as proof of physical feasibility.
6. Workbench UI integration and advanced visual tooling remain HA14; the HA1 adapter is available for future authoring consumers without altering Studio routing.
7. Release 1 remains HA0–HA4; no main merge or Pages deployment at HA1.

## Verification
HA0 automated baseline passed. HA1 exact-head workflow is required; human gameplay baseline remains outstanding. No claim of newly measured device performance or visible gameplay improvement. No runtime activation or simulation changes.
