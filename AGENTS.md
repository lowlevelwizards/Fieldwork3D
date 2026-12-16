# Fieldwork development guidance

## Priorities

- Preserve smooth, intuitive, authentic gameplay and maintain performance.
- Reuse shared systems across Dispatch, Operations, Wasteland and Quick Play where appropriate. Respect existing ownership boundaries and save compatibility.
- Follow the repository README and maintained architectural contracts. Apply more specific instructions in subdirectories when present.

## Efficient execution

- Read the relevant code, direct dependencies and existing release plan first. Expand investigation when evidence points outside that area.
- Reuse verified findings and test results. Repeat checks when subsequent changes invalidate them.
- Batch related edits and use existing tests and tools. Run focused regressions during development and required release checks at integration.
- Avoid unrelated refactoring, speculative abstractions and repeated repository-wide audits. Resolve material blockers within scope.
- Implement approved work in logical stages on a feature branch. Stop when acceptance criteria are met and requested integration is complete.
- Keep a concise release handoff for active work using [the template](docs/templates/release-state.md). Update it at meaningful checkpoints and retire it when the release is complete.

## Integration and reporting

- Follow the README release process. Batch compatible stages into release checkpoints and avoid overlapping Pages deployments.
- When merging and deploying are authorized, verify required checks and the previous deployment, then verify the served build stamp after deployment.
- Report completed work, remaining scope, relevant tests, blockers and PR/deployment status concisely.
- See [development prompts](docs/development-prompts.md) for reusable request examples.
