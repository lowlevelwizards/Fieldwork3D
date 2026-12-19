# Fieldwork verification lanes

**Fix loop:** pick one failing witness and only the closest owner tests. Use
`node scripts/verification/ci-regression-plan.mjs --list --files <paths>` to see
the actual selection before running it. For an owned change, the PR runs the
baseline plus affected-domain/changed tests; unknown or shared runtime inputs
still take the broad fallback. If the selected and fallback suites overlap,
they run the shared test only once. Full history remains manual.

**Release batch:** the repository's release preflight requires successful
primary CI for the exact, current, mergeable PR head. This includes its
applicable nested specialist jobs. The additional blocking families are the
existing path-filtered visual/world, operator/loadout, startup and tactical
render recovery checks. Other queued or failed specialty runs are listed as
advisory; a relevant red report should still be assessed, especially on a
change intended to improve that specialty. Native GitHub required checks and
branch protections are unchanged.

**Production:** Pages keeps its current bounded safety suite, build and
artifact checks. Release coordination still checks the preceding Pages run and
never treats merging as deployment. The public build stamp must match.

## Evidence and next cleanup

The combined C0–C3/E1 release head had 76 PR workflow runs. That is an
observation, not a timing estimate or a claim that all 76 ran on main.
The old preflight treated any latest workflow for that head and branch as a
blocker, even if it came from an unrelated specialist or an earlier stacked PR.
The new preflight reports advisory outcomes separately and excludes runs that
GitHub associates with another PR or an earlier non-main target.

This pass also removes regular PR triggers from the old doorway forensics,
duplicate Pages queue check, CXR baseline and opt-in fixture pilot. The two
branch-specific E6 rendering attribution workflows still operate for non-main
PRs. Audit commands and manual entry points remain. For the next release,
compare time to primary green and time to verified live. Use actual timing and
repeat failures to pick the next consolidation rather than deleting checks by name.
