# HA14 animation authoring and inspection — implementation checkpoint

- Studio debug View menu links the existing isolated Pose Workbench; no new player-facing customization controls.
- Existing full-pose timeline: fixed 60 Hz frame steps, speed and loop, local channel isolation, baseline audition, matched reference rig and IK guide visibility. Existing keyframe and marker authoring remains intact.
- Typed body clips: create, import/export, edit bounded channel keys, remove interior keys, add contact/cue notes, save/load local clip, capture displayed upper pose, mirror whole clip, sample normalized or event time, and audition supported torso/head/pelvis-height/knee channels on the real rig through the existing solver. Pelvis forward/side and elbow offsets can be authored but not yet auditioned. Contact-phase authoring samples time, not a new foot scheduler. No clip writes to combat.
- Existing operator Lab: select all, procedural reference or one HA layer without editing URL; explicit URL values remain initial selection. HA12 paired transport reference selector in existing transport fixture.
- Existing equipment preset selection and contact/IK readout remain. Reference rig is a ready pose, not a matched live-track old/new comparison.
- Remaining: full-channel rig audition, matched side-by-side live-track comparison, richer equipment-specific diagnostics, browser acceptance. No physical-phone evidence.
