# HA3 — Foot articulation and lower-body expression

Base: HA2 default-enable candidate 9e0564bd50981b2bf3acfead57c11980446bac18; HA3 branch remains separate until HA2 production acceptance. HA3 is opt-in via authoredLowerBodyPreview; the existing Lab uses ?tab=poses&ha2=1&ha3=1 (candidate), &ha3=0 (HA2 baseline). Neither scheduler, motor, recorded anchors, contact phases, world yaw nor action timing is changed.

## Rolling stages
- HA3a: deterministic lower-body requests: unloading, receiving and recovering compression; phase-specific knee guide offsets; gait/posture/injury amplitudes; non-contact swing pitch; stationary support weighting.
- HA3b: compute actual local ankle locations and hip origin in the same frame used by the existing solver. Evaluate bounded candidate pelvis compression and side shift against both legs' existing min/max reach; progressively reduce request if it worsens either baseline reach gap. No new solver or foot relocation. Idle weight shifts derive solely from contact midpoint, not a periodic oscillator.
- HA3c: preferred knee plane refinements; airborne middle-swing boot pitch, zero at phase boundaries. Preserve exact recorded planted shoe position and orientation, and all ankle positions. Existing recorded toe-off and heel strike stay authoritative.
- HA3d: independent Lab A/B flag and diagnostic marker; existing historical gait comparison remains isolated.
- HA3e: tests for direction mirror, run/pie/squeeze, crouch and injury attenuation, support reach including too-deep flexion, phase boundaries, 30-slot real-rig comparisons for idle, walk/run, lateral/reverse/pivot, stop, crouch, squeeze and wounded. Repeated timestamp parity and immutable feet. Legacy stage-order assertion still requires one existing IK call.
- HA3f: matched actual WebGL frames on identical HA2 and hybrid foot source; dedicated exact-head CI.

## Deliberate limits and release criteria
- Contact orientation and swing height remain scheduler-owned. No synthetic grounded heel/toe pivot or extra airborne ankle lift: that would move recorded contacts or alter the deterministic replay path. Existing unload/landing articulation is retained; improving the physical swing-height curve or contact pivot requires measured scheduler/replay work in a separate stage if visual review warrants it.
- HA3 adds no authored displacement to gameplay, clearance or action times. Hip correction is presentation-only and must not worsen reach. No procedural idle rocking cycle (HA8).
- HA2 handles broader torso movement, HA4 handles actual start/stop and pivot transition choreography. No second scheduler or new scene nodes.
- Exact-head tests and gallery pending. Review actual movement at gameplay camera distance, temporal continuity, gait and pose transitions, before enabling HA3. No human visual signoff or hardware FPS claim. HA2 default activation prepared, not deployed unless its release gates pass.
