# SC — Encounter compliance consolidation

Base: 53140699. Extend the existing morale, command, reaction, weapon handling, close contact and custody authorities. No new permanent psychological meters, clocks, or surrender state.

## Implemented in this branch
- One contextual morale decision for autonomous submission and verbal command, retaining legacy low-morale challenge behavior for compatibility.
- Existing confirmed perception, local group support, reaction readiness, composure, loyalty, temperament and actual command source inform the transient context.
- Command range uses the same shared constant at selection, authoring and execution; existing cooldown, target validation and event IDs remain.
- Existing close-contact shove cannot be initiated while stunned, reloading, traversing, treating or carrying. Physical contact can affect existing resolve; it does not fabricate health damage.
- Dispatch campaign defaults to the existing RETURN FIRE policy on fresh deployment. Other modes retain their default. Existing authored fire controls remain available.
- Existing NPC challenge label becomes COMMAND. Existing surrender, weapon release, escape, rearm, restraint, escort and scoring authorities remain unchanged.
- Debug disclosure and deterministic regression tests.

## Remaining acceptance and scope
CI typecheck, full test suite, build, paired-seed behavior/performance, and real mobile playtest must be reviewed before merge. Validate close-contact target selection and push feel; no explicit player-authored melee action is added in this branch. Existing reaction and surrender animations are reused, not expanded; dedicated gesture/voice assets and NPC action folder polish remain follow-ups. No claim of device performance or deployment without evidence.
