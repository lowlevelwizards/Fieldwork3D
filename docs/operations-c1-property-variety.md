# Operations C1: property variety

- **Next action:** Review C0 and C1 as one release batch. After it is deployed,
  play a newly offered Standard courtyard motel and a detached-shed house.
- **Branch:** `feature/operations-c1-map-variety`, stacked on C0 (#2370);
  the PR targets `main` so the baseline and its implementation travel together.
- **Verified baseline:** C0 at `95a7b7a`. C1 results below were collected on
  the submitted tree.
- **Open first:** [assignment policy](../src/campaign-assignment-policy.ts),
  [property plan rotation](../src/worldgen/property-plan.ts), and
  [C0 comparison](operations-c0-map-baseline.md).

## What changed

New independent Operations house offers rotate among a domestic hall,
a central living-room hub, a clipped exterior corner, and a detached
outbuilding. The latter is a small shed on Standard and a garage on Expanded.
Both have physical floors, walls and a door, and a walkable exterior link
without an invented connection to the house interior. Outbuildings need not
have occupants to be valid. Motel offers rotate between a single guest gallery
and two wings organized around an open arrival court. The wings have an indoor
connection as well as real doors to the court. Four private guest suites and
service support remain.

The plan is saved with the new offer; the world seed, assignment, risk,
light/power, rewards and size policy are not rerolled. Rotation avoids a
recently offered plan for the same archetype; it never generates candidate
maps while showing the board. A late rejection for real clearance, access,
placement or mission completeness can still fall back to the prior grammar
in the existing bounded generator. Existing offers without the field,
linked/recovery jobs, other modes, restart snapshots and replay geometry stay
on their prior paths. No migration or new map engine.

## Verification

Same 24 accepted Operations missions as C0, across all three bands and both
forces. Commands:

```sh
node --experimental-strip-types scripts/audit-operations-c0.mjs
node --experimental-strip-types scripts/audit-operations-c0.mjs --c1
node --experimental-strip-types --test tests/operations-property-variety.test.mjs tests/operations-campaign-release-c.test.mjs tests/operations-campaign-release-f.test.mjs
npm run build
```

| Plan | Retained / requested | Physical result |
| --- | ---: | --- |
| Domestic hall | 3/3 | Reference hall layout |
| Central living hub | 3/3 | Living space connects peripheral rooms |
| Angled house | 4/4 | Nonrectangular exterior room and diagonal wall |
| Outbuilding | 2/2 | Separate Standard sheds, both reachable |
| Guest gallery | 7/7 | Single row, four private suites |
| Two-wing court | 5/5 | Two court-side doors and four private suites on every witness |

No hard site, movement, or objective-semantic failures. The focused tests
also cover a real Expanded garage offer, multi-day offer rotation, legacy
save validation, and preservation of the resolved map on restart and archived
replay. The size split stayed at 20 Standard and four Expanded. C1 does not
tune opposition budgets or distribution: physical layout/capacity affected
the final count in three fixtures (+1, -1, -2). Briefing, intentional population
tuning and lighting changes are outside this batch. The sample is not an
estimate of all campaign offer or generator acceptance rates.

- **Release status:** Staged; merge and deployment not requested.
