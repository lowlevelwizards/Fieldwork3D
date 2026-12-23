# AI2 — quiet-life activities

Stacked on AI1 (#2423). This is a small extension of existing encounter
activities, routine solving, job ownership and idle presentation.

- New modern encounters only: choose additional ordinary quiet or attentive occupant
  activities from actual nearby inspectable furnishings, optional short local
  journeys, standing rest, and occasional reciprocal same-room conversations.
  Existing authored routines (including after a finite conversational pause), assigned roles, population, layout, equipment and
  readiness are preserved. Chance uses independent seeded lanes, not the
  encounter's existing random stream.
- A new local journey must pass the same endpoint and full segment checks as
  existing routines; stationary inspection requires a genuine local fixture.
  No invented tool work, unsupported seats, teleportation or room-search rules.
  Neutral seating already exists; armed seating needs a separate physical
  animation/contact contract and is intentionally not pretended here.
- Conversation is a finite stationary routine with a real, physically nearby
  partner on the same team. Reuse authored heading, watch, routine dwell and
  idle rig, with a small head gesture. No new dialogue/AI scheduler, audible
  report, or combat changes. Actual interruption or loss of the partner
  ends the conversation cleanly; ordinary idle can resume.
- Saved old sites retain authored activities. Mutable activity is captured in
  replay frames; old frames remain compatible. No extra per-frame work except
  for active conversation participants, no live hidden-information UI.

Acceptance: deterministic generation, unchanged old sites and assigned roles,
actual route geometry/arrival checks, proper conversation pairing and
interruption, replay seek parity, and a small generated variety sample.

## Results

- Same 18-site small Operations sample (house, motel, retail; seeds 4221–4226)
  retained 84 NPCs and 43 ordinary occupants. Occupants with authored journeys
  doubled from 4 to 8; visual inspectors increased from 1 to 3, while standing
  rest remained 3. Quiet-life does not force activity in cramped or inappropriate
  locations. A naturally generated medium house (seed 5100, heavy routine
  premise) contains a reciprocal two-person conversation.
- 51 focused AI1/AI2, generated job, and campaign H checks passed before final
  small conversation interruption/standing-rest polish; all 6 final AI2 tests
  passed, including generated pair expiry and replay restoration. Existing
  house/motel non-ambient job witnesses still pass. Desktop checks do not imply
  a physical iPhone playtest.
- Next AI3: consolidate evidence lifecycle; keep these quiet activities
  strictly separate from reactive decisions.
