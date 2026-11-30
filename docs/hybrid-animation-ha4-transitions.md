# HA4 — Authored momentum and directional transitions

HA4 extends HA0–HA3 with five authored sequences for movement commitment, braking/absorption, settling, corrective pivot, and redirect/restart. No animation-driven actor displacement, extra motor clock, new foot event, collision change, action delay or replay archive schema change.

## Rolling implementation
- HA4a: sample the age/strength/duration of existing indexed acceleration events without changing legacy impulse values.
- HA4b: authored key curves, directional decomposition in the current heading frame, overlapped brake/drive response, foot-driven settling and pivot, bounded simultaneous contributions; gait/posture/injury/aim attenuation.
- HA4c: reuse Lab and live/replay event indices; optional cue map leaves default replay output and archive unchanged.
- HA4d: existing pose controller applies torso/chest/head requests before IK, and combines downward pelvis request with HA3's bilateral reach gate. Existing action precedence remains authoritative.
- HA4e: Lab query ha4=1 versus ha4=0; gameplay/replay diagnostic query ha4=1 samples the same existing recorder evidence, not render history. Normal release keeps HA4 off pending acceptance. HA3 remains independent.
- HA4f: pure curve tests, indexed cue parity, archive invariance, real rig comparison with unchanged shoe transforms, no reach regression and deterministic seek.
- HA4g: paired WebGL baseline/candidate capture of acceleration, stop, restart, lateral reversal, pivot and walk/run; cumulative HA3/4 acceptance.

## Limitations and gate
Direction-change expression uses concurrent recorded brake/drive and current heading/travel, not a newly recorded signed direction-history event. It deliberately does not invent a foot turn or delay player commands. Actual gameplay camera-distance visual signoff, CI outcomes, device performance and interruption quality review remain open. Existing procedural motion provides immediate response while authored curves start/end at zero. Grounded boot orientation remains scheduler-owned. Do not claim full gameplay release or visual approval until validated. HA2 release is tracked independently in PR #2112; HA3 is PR #2116.