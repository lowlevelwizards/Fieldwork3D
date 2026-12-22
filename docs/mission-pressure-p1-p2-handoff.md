# Mission pressure: first P1–P2 release slice

The roadmap is staged. This slice consolidates local milestone knowledge and
makes the actual extraction phase understandable without adding another job
controller, new hidden information, or a second mission-completion condition.

- Existing mission stage and departure gate remain authoritative. Picking up an
  objective, delivering it into support custody, and completing squad departure
  are different events. A delivered rescue person now gets the same dedicated
  objective notice as delivered intel and a captive. It is not mission success
  until the existing closeout requirements are met.
- The NPC controller retains its existing local evidence and job owner. Its
  finite attention lease now distinguishes a credible objective disturbance
  from a personally witnessed objective milestone. Personality may shorten
  the existing generic interest duration; knowledge does not propagate to
  unobserving actors. Ordinary cues must not overwrite a witnessed milestone
  during its active lease. No new movement, targeting, weapon, or action
  permission is introduced.
- Mission recordings distinguish discovery, handoff, final extraction, on-site
  handover, and withdrawal. Debrief pacing reports actual recorded events,
  including whether gunfire was recorded after discovery; it never uses
  a hidden roster or makes claims about an unrecorded past. Older recordings
  still read; absent handoff evidence stays absent.
- **P2 authored variety:** versioned independent seed lane on new eligible
  missions: 72% unchanged, 14% unstable lighting, 14% priority departure.
  Opening Operations and historic sites are unchanged. Dispatch handover,
  missing-person recovery and training are exempt; Quick Play without
  squad extraction does not offer the priority objective.
  - Unstable supply is briefed, then an eligible existing property lighting
    circuit may change once, 8–14 simulation seconds after the objective is
    secured. Supplied lighting may fail; an existing outage may recover.
    Public/backup/access-control circuits are not selected. Any manual
    power intervention before or after scheduling suppresses the beat.
    No new power controller, new actor, knowledge grant or exit gate.
  - Optional priority departure is briefed and counted down on the existing
    mission HUD: Small 45s, Medium 60s, Large 75s after securing the objective.
    Expiry only closes the optional commendation; extraction remains
    available and there is no extra failure condition. A clean, complete
    squad departure within the window earns up to +3 inside the existing
    +10 commendation cap. No credit if an operator is wounded, lost or
    incapacitated, squad or civilian harm occurs, or the objective person
    is in critical condition. No generic time bonus.
  - Record the timer snapshot and actual power state in replay. Seek
    restores the historical countdown or prior lighting, not future events.
- **P3 objective characters:** independent versioned scenario lanes save
  neutral rescue personas (steady, cautious, easily startled) and capture
  dialogue personas (receptive, reserved, reluctant) for new Operations and
  Quick Play sites. Opening and historical sites retain their original
  behavior. Rescue personas reuse existing fear/response, movement and
  interaction ownership. Reassurance reports when distress persists. An
  independent evacuation pauses for genuine fear separately from an
  unavailable route, retains the order, and avoids unnecessary route work.
  The selected person heading explains the wait. Physical secure, follow
  and transport remain available under existing constraints.
  Capture dialogue persona affects only the completed challenge's existing
  surrender evaluation, not automatic resolve, acquisition, combat
  statistics, movement permissions or custody. No new global information.
  Reports distinguish actual objective delivery from overall squad failure
  and capture disposition from clinical condition. Persona is saved with
  the encounter (neutral persona already recorded in replay); no new
  outcome authority or forced escape mechanic.
- P4–P5 optional arrivals and campaign continuity remain subsequent stages.
  No universal escalation or extra waves.

Focused checks: objective-attention, mission-pressure-pacing,
operations-squad-extraction, tactical-mission-quality-operations,
gameplay-g4d-replay-validity, ux2-execution-feedback (41 passing).
Initial typecheck and build passed; P2 adds 7 focused behavioral tests;
36 combined critical checks passed before the final compatibility refinement.
Physical iPhone validation remains pending.

P3: 31 focused character/dialogue, rescue transport and clinical checks passed; a sixth P3 test covers actual evacuation waiting and resumed reassurance (6/6 P3 checks).
