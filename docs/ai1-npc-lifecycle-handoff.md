# AI1 — NPC job lifecycle ownership

Base: main after #2422. No new character roles, mission modifiers, NPC behaviors,
weapon mechanics, perception thresholds, navigation algorithms or difficulty tuning.

## Scope and ownership

- The existing NPC controller decides the next job; the task-state module owns
  entry, first visible action, settled dwell, completion, failure, interruption,
  bounded retry and retirement. The job phase is derived from the existing
  timestamps/outcome (not a second writable state).
- Separate an explicit new episode from an idempotent maintenance call. A
  completed same-kind job must admit a genuinely new reason; maintaining a
  settled watch or routine must not reopen the episode each tick.
- At ordinary job boundaries, commit the outcome and update the existing
  execution mirrors (alert, attention, navigation and shelter) together. The
  evidence store still owns observations; the physical motor still owns motion,
  interaction and route validation. Reconciliation may stand down an expired
  commitment, but may not start new reactive behavior from hidden information.
- Unavailable actors release their active decision/door lease once. Custody,
  perception history, replay, and physically owned movement remain separate.
- Keep legacy execution fields as compatibility adapters; do not introduce a
  second task controller or migrate unrelated combat/animation consumers in AI1.
- Reuse bounded job tracing for completed/failed transitions. No new live
  overlays or always-on diagnostics.

## Acceptance

Focused lifecycle invariants, stale same-kind reproduction, idempotent
maintenance, one-shot outcome, settled dwell interruption, bounded retry,
evidence expiry, retained custody and actual prior generated NPC/room-change
checks. Preserve existing objective-pressure behavior and deterministic replay.
No claim of mobile performance improvement without device measurements.

## Implementation checkpoint

- Fixed same-kind terminal re-entry and separated per-tick maintenance. The
  existing lifecycle representation now exposes entered, active, settled,
  completed, failed and interrupted to opt-in traces. Retry counters and outcome
  timestamps have one owner.
- Job boundaries for routine stops, expired evidence, accepted warnings,
  orientation completion, search fallback/completion, relocation completion,
  shelter arrival and existing route failure use common transitions. Existing
  physically owned motion is preserved on stand-down and custody ticks.
- Fixed a second directly traced stale-state problem: repeated no-contact
  reconciliation was replacing an existing inspection destination with an
  older heard point. Entering investigation now occurs only once; the active
  destination remains motor-owned.
- Direct assignment sites in the controller fell from 21 to 11 for alert,
  11 to 6 for contact, and 32 to 26 for nav. Job timestamps and retry writes
  in that controller fell to zero. Remaining writes are existing execution
  adapters; no forced migration of unrelated consumers.
- 61 focused checks passed including the new lifecycle and no-contact
  commitment tests, existing generated house/motel traces, room changes,
  objective attention and evidence reconciliation. Generated fixtures retained
  12 choices/11 completions for house and 19/19 for motel.
- Next: AI2 quiet-life activities. Do not reopen objective pressure, add a
  new AI engine, or change combat/medical/custody authority as part of AI2.
