# Release F — interaction and illumination integration
Base: Release E merge 6667a37 (PR #2285). This is the final integration tranche of the interaction/illumination overhaul, not the separate campaign storytelling or difficulty roadmap.

| Stage | Scope and ownership | Acceptance |
| --- | --- | --- |
| F0 | Existing campaign procurement/stock/authorization owns all operator lights. Patrol handheld first; weapon light unlocked later; no purchasable headband lamps. Surface portable issue in the normal kit grid and show hand/mount tradeoffs. | Check actual purchase, stock return, authorization and legacy saves; no new credits or grant logic. |
| F1 | Dispatch, Operations (Warzone), Wasteland (Survival) share the live interaction/illumination code; campaignEnemyContext stays mission-only. Existing mode-specific inventory rules remain authoritative. | Exercise all three templates, no campaign force context in Quick Play or Training. Modes are existing foundation templates, not new complete campaigns. |
| F2 | Training and Quick Play reuse same live light and interaction ownership. Training issue is session-local; preserve historic scored trial IDs and kit behavior. Quick Play worker already opts into livingNpc and passes its exact generated site. | Check portable, mounted, no light, replay/restart, no roster mutation. |
| F3 | Consolidate duplicated practice mount checks; retain existing optical field, physical motor, item permissions, renderer and replay boundaries. Remove obsolete paths only after caller proof. | No changed legacy fixture hashes or second simulation. |
| F4 | Phone portrait/landscape and desktop: kit controls, person/prop tap priority, dropped/held light transitions, illumination readability, NPC activity, replay, no hidden-state leaks. Compare like-for-like renderer submissions, frame timing and memory; physical iOS is separately required. | Source regressions added to existing flashlight suite; browser and device runs outstanding. |
| F5 | Reconcile with current main, ensure E Pages verified, run focused critical CI, then production checkpoint. | Confirm build identity and successful deployment. No claim of verified production until actual evidence. |

## Source checkpoint
Portable light is promoted from the collapsed advanced lighting section into the standard kit controls. Existing campaign transaction handlers remain unchanged. Training mount validation now has one local helper; the legacy unscored and authored issue policies retain their distinct semantics. Visible practice help explains existing restrictions. New focused tests cover template context isolation, local portable issue and kit control placement. No new purchasable headlamp, new weapons or new campaign economy.

## Remaining work
Run typecheck, focused flashlight/behavior/interaction CI, browser and device matrix, inspect campaign transactions and actual replay/restart, measure matched visual/runtime workload. Fix demonstrated failures before declaring F complete. Source access was via repository connector; local clone, executable build and physical device tests were unavailable during this checkpoint.

## Release E reconciliation
Pages run 49065474114 succeeded, publicly verified build `6667a37de1bc-mxlbzcvg`. E flashlight critical and paired behavior checks succeeded. E human behavior focused suite failed on a pre-existing label assertion: base fb555a0 already displays SURRENDER; F corrects the stale CHALLENGE assertion without changing the command. D3.30 exact-base diagnostic reproduced the same failed movement gate on both E and its immediate parent. C11 historical parity reported 15/15 changed snapshots but zero invalid/semantic-invalid samples; attribution to E is unproven until compared against its immediate parent. Do not waive that check or refresh historic hashes without investigating. F remains a draft and is not production accepted.
