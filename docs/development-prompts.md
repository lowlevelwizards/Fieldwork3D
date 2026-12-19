# Development prompts

Use these examples as starting points. Add the specific behavior, acceptance criteria and any release constraints for the task.

## Release planning

Inspect relevant code and existing plans. Define scope, affected systems, dependencies, stages and acceptance criteria. Reuse existing frameworks. Do not implement yet.

## Rolling implementation

Implement [one player-visible outcome] on [branch/PR]. Done when [observable behavior] passes [focused check]. Start from the handoff. Batch related edits, commit logical stages, and update the handoff. Stop at the verified commit unless merge or deploy was requested.

## Resume

Resume [PR/branch] from [handoff link]. Start with its next action and compare the current head with the last verified SHA. Reuse prior findings and results unless the diff, new evidence, or a required CI check calls for fresh verification. Do not restart the audit by default.

## Bug fix
For playtest issues, start with [the Fieldwork development loop](fieldwork-development-loop.md) and paste the in-game Playtest Context.

Trace the reported behavior through relevant code paths. Fix the root cause using existing systems and run focused regression tests.

## Integration

Verify acceptance criteria against the diff and existing results. Resolve blocking regressions, check required CI and the deployment queue, then merge and verify the served build when authorized.

## Status

Read-only. Check the handoff, PR, existing CI and deployment status as relevant. Report the verified SHA, what remains and the next blocker or action. Do not rerun checks, edit files, merge or deploy.

These practices can reduce redundant work. Actual usage depends on task complexity, model behavior and product limits.
