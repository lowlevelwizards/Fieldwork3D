# Fieldwork: shorter development loops

Use one loop: **capture → reproduce → change → verify → batch**. Work from a specific player experience and keep the evidence with the PR. The aim is to spend less time reconstructing sessions, rereading code, repeating checks, and waiting on production.

## Start here: playtest to repro

Open **Mission Options → Copy Playtest Context** as soon as you notice an issue. Paste it with one sentence about what happened and what you expected. A screenshot is useful for visual issues; for a bug that depends on the exact sequence, include the replay timestamp and save the replay locally if available. The clipboard note records the build, mission context, seed, time, view and lighting, **not** a full reproduction or replay. For a stutter, use the existing performance timeline report too. Nothing is uploaded by the copy button.

`Expected: [what the player should see]. Actual: [what they saw]. Context: [paste].`

On the engineering side, capture the smallest failing case through the same entry point. Save stable ones as short fixtures named after what the player sees; seed alone isn't sufficient for a campaign mission with saved progression or in-mission orders. Prefer authored states already supported by the game. Keep any reproduction artifacts out of public PRs unless they are suitable to share.

## The next investments, in order

| Priority | Change | Why and what counts as done |
| --- | --- | --- |
| 1 | **A small scenario shelf using the real game** | Start with one case each for locomotion, campaign flow, and map/lighting. Each opens directly at the relevant state, has a plain-English expected result and a single command to check it. Add a case only after it saves you work. |
| 2 | **Two verification lanes** | For an edit, use the nearest regression and the scenario it fixes. At a release checkpoint, run required CI and an end-to-end smoke of changed flows. Reuse prior green results when the tested inputs didn't change. Follow [the existing selector and handoff guidance](development-prompts.md), not a second system. |
| 3 | **Compare before and after without a production deploy** | Use the same fixture and build identifiers against two local or branch previews. For balance or presentation experiments, change existing shared data, not duplicate systems. Promote a tuning knob only after it has proven useful. |
| 4 | **One release board, not many status threads** | Source of truth is the active PR with the [existing handoff](templates/release-state.md): next action first, verified SHA, evidence and unresolved blockers. Keep “merged” and “verified live” separate. Announce only changes the player can act on. |

Try the loop for the next five real issues. Track time from report to first reproduction and from fix to verified release. Keep changes that shorten those steps; don't measure success by number of PRs, tests run, or deploys.
