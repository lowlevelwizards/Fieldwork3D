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

## Closeout additions
- Authored PUSH uses the same physical-contact owner as automatic separation, existing PERSON folder, target selection, plan, execution and action registry. Reuses existing contact animation and replay pose facts.
- Commands, refusals and contact use existing semantic audio cues; these are not new recorded voice assets.
- Additional context, contact, audio and registry regressions; focused suite routed through existing Step 4 CI.

## Release gate evidence
At bfc0b61, production build, Step 4 human behavior, custody, door and several other targeted suites passed. Operational control run 48430800046 failed phone Personnel height (774/692); D2.6 run 48430799975 failed exact parity across all ten workloads, including quiet workloads. Do not approve that broad delta without field-level evidence or weaken existing gates. New head requires revalidation. Dedicated hesitation/command animation and new voice assets remain unimplemented; real mobile gameplay, paired performance and production deployment are not verified.
