# Fieldwork development guidance

## Priorities

- Preserve smooth, intuitive, authentic gameplay and maintain performance.
- Reuse shared systems across Dispatch, Operations, Wasteland and Quick Play where appropriate. Respect existing ownership boundaries and save compatibility.
- Follow the repository README and maintained architectural contracts. Apply more specific instructions in subdirectories when present.

## Efficient execution

- Start with the release handoff and the relevant owners in the [architecture map](docs/release-a-current-architecture-ownership.md). Read the affected code and direct dependencies first. Expand only when evidence points outside that area.
- Reuse verified findings and test results. Repeat checks when subsequent changes invalidate them.
- To find existing regressions, run `node scripts/verification/ci-regression-plan.mjs --list --files path/to/changed-file.ts` from the repo root. Replace the example path with the actual changed paths (space-separated for multiple files). This lists CI coverage without running tests. Pick the closest regression for local verification; required PR and Pages checks still apply.
- Avoid unrelated refactoring, speculative abstractions and repeated repository-wide audits. Resolve material blockers within scope.
- Implement approved work in logical stages on a feature branch. Stop when acceptance criteria are met and requested integration is complete.
- Keep a concise release handoff for active work using [the template](docs/templates/release-state.md). Keep one current copy linked from the PR, update it at checkpoints, and retire it when the release is complete.

## Integration and reporting

- Follow the README release process. Batch compatible stages into release checkpoints and avoid overlapping Pages deployments.
- When merging and deploying are authorized, verify required checks and the previous deployment, then verify the served build stamp after deployment.
- Report completed work, remaining scope, relevant tests, blockers and PR/deployment status concisely.
- See [development prompts](docs/development-prompts.md) for reusable request examples.
