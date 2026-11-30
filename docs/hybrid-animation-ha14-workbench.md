# HA14 animation authoring and inspection — implementation checkpoint

- Studio debug View menu links the existing isolated Pose Workbench; no new player-facing customization controls.
- Existing full-pose timeline: fixed 60 Hz frame steps, speed and loop, local channel isolation, baseline audition, matched reference rig and IK guide visibility. Existing keyframe and marker authoring remains intact.
- Typed body clips: create, import/export, edit bounded channel keys, remove interior keys, add contact/cue notes, save/load local clip, capture displayed upper pose, mirror whole clip, sample normalized or event time, and audition all typed channels on the real rig through the existing solver. Pelvis XYZ is coupled and reach-bounded; elbow guides are sampled by the existing Workbench IK. Contact-phase authoring samples time, not a new foot scheduler. No clip writes to combat.
- Existing operator Lab: select all, procedural reference or one HA layer without editing URL; explicit URL values remain initial selection. HA12 paired transport reference selector in existing transport fixture.
- Existing equipment preset selection and contact/IK readout remain. Workbench reference is a ready pose; Operator Lab also provides matched same-time procedural/current comparisons on single-operator tracks, with grip-error readout. NPC and paired-contact tracks use sequential comparison.
- Remaining: exact-head CI and browser acceptance, physical review, richer equipment-specific diagnostics and matched NPC/paired-contact side-by-side acceptance. No physical-phone evidence.

## HA14e — closeout implementation
Matched NPC reference uses a second real preview with the identical track and time; only the completed display parent is offset. Matched transport uses both real rigs at the same world inputs, then translates the completed reference pair. Gear inspection exposes resolved load, pack motion scale and active HA13 layer. Added mobile WebGL comparison checks. Exact-head CI and physical-device visual review remain required; operator shoulder-stack comparison is still sequential, not a duplicated contact scene.
