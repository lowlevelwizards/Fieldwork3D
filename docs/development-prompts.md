# Development prompts

Use these examples as starting points. Add the specific behavior, acceptance criteria and any release constraints for the task.

## Release planning

Inspect relevant code and existing plans. Define scope, affected systems, dependencies, stages and acceptance criteria. Reuse existing frameworks. Do not implement yet.

## Rolling implementation

Implement the approved scope in logical stages. Resume from the branch and release handoff. Inspect affected code and dependencies, batch edits, run targeted tests and commit logical stages. Update the handoff at checkpoints. Continue until acceptance criteria are met.

## Resume

Resume from the last verified checkpoint. Complete remaining approved work and update the handoff. Recheck earlier results only when changes invalidate them.

## Bug fix

Trace the reported behavior through relevant code paths. Fix the root cause using existing systems and run focused regression tests.

## Integration

Verify acceptance criteria against the diff and existing results. Resolve blocking regressions, check required CI and the deployment queue, then merge and verify the served build when authorized.

## Status

Read the current branch, PR, CI, deployment status and release handoff. Report completed work, remaining scope and blockers. Read-only.

These practices can reduce redundant work. Actual usage depends on task complexity, model behavior and product limits.
