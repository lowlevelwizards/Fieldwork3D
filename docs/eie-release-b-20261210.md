# EIE Release B — encounter consistency
Baseline c65d2b8. Release A is independently merged; no campaign UI dependency.

## EIE2 audit
- The shipped HUD calls the existing stored `return` policy DEFENSIVE; these are not two separate player options. Keep saved enum, cycling and all fire permissions unchanged. HOLD, ENGAGE, and legacy FOCUS/SUPPRESS retain their existing owners.
- ERR/CIR share defensiveContactEvidence across the fixed-step pipeline, order interruption and optional recovery. Recognition remains observer-local; never add an alternate firing authority or grant recognition from a spoken command.
- Existing selection already gates on active combatant, perception, authored attention, timed weapon draw, physical states, and final safety. No new firing thresholds or reaction-speed tuning without a witnessed reproducible regression.
- Extend existing engagementStatus with optional explanation. Distinguish policy withholding from protected-person withholding in tooltip and accessible label without altering existing compact labels. Clarify DEFENSIVE tooltip.

## EIE3 implementation
- Existing global cooldown prevented distinct completed commands from being evaluated in the same interval. Dispatch command resolution now records a bounded immutable contributor list inside the existing target cooldown; no new persistent morale meter, timer, random draw, or per-tick scan.
- Only the already-validated completed command path records a contributor. Queued, canceled, duplicate, and failed commands cannot contribute. A distinct speaker can receive one decision during the existing episode. The episode cannot be extended indefinitely by repeats; legacy records without an episode keep their original cooldown.
- Shared moraleResponse consumes a bounded abstract collective-command cue only when commanded. It does not alter perception, physical pressure, weapon permissions, or health. Existing disposition and surrender rules still determine outcomes. Surrender clears the episode and delegates weapon custody to commitSuspectSurrender.
- Debug/replay fork audit acknowledges authoritative episode state; presentation frames remain non-resumable. Legacy non-Dispatch command handling remains unchanged.
- Tests cover bounded timing, deduplication, deterministic decisions, monotonic compliance, old cooldown, protected targets, living surrender, and actual interaction-handler completion. Existing ERR, CIR, D9, SC, S7, custody and safety tests remain relevant.

## Verification
Exact-head CI and browser/live operational acceptance pending. No device or paired performance measurement available from this connector. No claims of full runtime or final balance acceptance. The user's exact operation seed/replay was not supplied; synthetic fixtures are not a reconstruction of that run.
