# Operations C0: campaign house and motel baseline

**Next action (C1):** add visibly distinct floor-plan families and deliberately
exercise real house outbuilding and irregular-footprint cohorts before increasing
default availability. Keep the 24-contract comparison and accepted-site compatibility.
C0 is audit-only; no runtime code, saved schema, map rules, or deployment changed.

## Reproduce

```sh
npm ci
node --experimental-strip-types scripts/audit-operations-c0.mjs > operations-c0.json
```

Baseline source: `635d30e7df53b77f66e77ff5759a0d0f2ae024e1` (R1–R4 production
release), Node 24. Two runs produced byte-identical JSON. For paired comparisons,
use the fixed fixture IDs in the script; do not resample after seeing outcomes.

The harness creates real Operations boards, accepts each contract, applies the
production deployment settings and assignment projection, and builds a planning
Session through `BreachMissionController` with the Operations roster. No sites are
prebuilt or force-selected. There are four houses and four motels per progression
band, equally split between Western and Eastern Operations. Opening uses day 1;
the other snapshots set the progression inputs at day 14 / tier 3 and day 42 /
tier 5 before generating the board. This is a stratified sample, not a playthrough,
random frequency estimate, browser visual review, or mobile performance profile.
The rooms/zones describe initial placement, not where opponents move after GO.

## What shipped before C1

| Band | Standard / Expanded | Initial light: day / evening / night / emergency | Opponents per site | Occupied interior zones |
| --- | ---: | ---: | ---: | ---: |
| Opening | 8 / 0 | 5 / 3 / 0 / 0 | 3–4 | 25 / 83 |
| Established | 7 / 1 | 2 / 4 / 1 / 1 | 4–7 | 42 / 87 |
| Veteran | 5 / 3 | 3 / 2 / 3 / 0 | 4–9 | 38 / 86 |

- **Size:** the authored Operations policy offers Standard or Expanded, not all
  the Quick Play sizes. Expanded rolls are 0% opening, 20% established and 35%
  veteran outside protected routine offers; the table is observed, not the odds.
  In this sample houses had 9–11 rooms and motels 11–16. Expanded overlaps
  Standard on room count; it is not a promise of more rooms on every map.
- **Repetition:** all 24 had distinct geometry fingerprints and full topology
  signatures, but full signatures include the detailed family label. Ignoring
  that label yielded 10 coarse topology signatures for houses and 7 for motels.
  By the first two family-label segments, 10/12 houses came from three forms
  (offset-L 4, deep setback 3, setback/L-shaped living 3); 9/12 motels used
  covered guest gallery (5) or breezeway/split support court (4). All were tagged
  `corridor` by the broad legacy layout field. That tag is not proof that
  the plans are identical or lack a court.
- **Irregularity and outbuildings:** no polygon room, detached structure, connected
  annex or angled divider survived in these 24 outputs. All four Expanded seeds
  missed the relevant default cohorts; the 20 Standard seeds were ineligible.
  The features are automatically sampled, not a campaign option the player has
  to enable. `generateSite` restricts the defaults to Medium/Expanded, using
  separate seed cohorts and geometry validation; the detached-structure program
  has no motel entry. An orthogonal offset or L-shaped plan is not a chamfered
  room. This sample confirms rarity in the observed path, not that eligible
  cases fail to generate.
- **Quality and fallback:** 0 hard site/encounter failures, 0 hard mobility
  flags, 0 objective semantic issues. All retained the expected architectural
  policy flags. The audit reports returned policy downgrades; it cannot see
  internal alternate attempts or quiet same-policy fallback from the final
  Session. Seven sites flagged the existing advisory for no nearby assigned
  objective security; this is not a blocked objective.
- **Encounter and environment:** sampled initial placement occupied 105/256
  interior encounter zones (41%; houses 49/99, motels 56/157). Zones are not
  floor area or a measure of player-visible encounters. Largest authored group
  per map was two (14 sites) or three (10); live opposition counts matched
  the generated counts on all 24. Power was supplied on 20, partial on 2, backup
  on 2. Power state and lighting mode are separate; initial conditions do not
  measure actual brightness.

## C1 comparison
See the [C1 implementation and observed results](operations-c1-property-variety.md).

1. Compare physical floor-plan differences, not just renamed families, mirrored
   variants or uniqueness hashes. Start with a motel without the long guest
   gallery feel and distinctly different house footprints. Keep valid access and
   objective semantics on the fixed cohort.
2. Before changing a rollout rate, add a positive witness from a real eligible
   house offer for chamfer and outbuilding, and record selected/failed/retained
   outcomes separately. Keep the ordinary family as the fallback, and preserve
   resolved saves and replay geometry.
3. Use existing room/route audits plus a few representative gameplay-camera
   views. Measure near-repeat rate on an ordered contract sequence separately;
   these independent boards do not measure consecutive offers. Do not alter
   counts or lighting in C1.

## Fixed before-state fingerprints

Raw geometry fingerprints distinguish seed outputs, not player-visible similarity.

| Band | Force | Site | World seed | Scale | Geometry | Rooms | Opponents | Zones occupied/total | Light / power |
| --- | --- | --- | ---: | --- | --- | ---: | ---: | ---: | --- |
| opening | western | house | 2767685996 | standard | 4cf147c43555cc2c | 9 | 3 | 2/8 | day / supplied |
| opening | western | house | 2672842292 | standard | fbb389fa5e9326cc | 10 | 4 | 3/8 | evening / supplied |
| opening | western | motel | 197629295 | standard | 770a7107812fa8f6 | 14 | 4 | 3/13 | day / supplied |
| opening | western | motel | 2934924068 | standard | c15ef0511946a814 | 11 | 4 | 4/10 | evening / supplied |
| opening | eastern | house | 1483258754 | standard | 876a9711a96a4728 | 9 | 4 | 2/8 | day / supplied |
| opening | eastern | house | 3720792889 | standard | 13ea5939ed5cbb14 | 10 | 4 | 3/8 | evening / supplied |
| opening | eastern | motel | 672601890 | standard | f3dfa34f1ea18207 | 14 | 4 | 4/13 | day / supplied |
| opening | eastern | motel | 2710516640 | standard | bc929fc3bdfce457 | 16 | 4 | 4/15 | day / supplied |
| established | western | motel | 3201836487 | standard | 39ffda4e613db25a | 14 | 5 | 4/13 | evening / partial |
| established | western | house | 9626224 | standard | ac083414c9c412e4 | 9 | 4 | 4/8 | day / supplied |
| established | western | motel | 3186080577 | expanded | dfddccda797253ef | 14 | 6 | 4/13 | evening / supplied |
| established | western | house | 2520200795 | standard | 9ca80e59d511b950 | 9 | 6 | 4/8 | day / supplied |
| established | eastern | motel | 3154566489 | standard | 89fa9fca6d9dd23e | 14 | 7 | 7/13 | evening / supplied |
| established | eastern | house | 785280949 | standard | fa6b791c58f0213f | 11 | 7 | 7/9 | night / supplied |
| established | eastern | house | 1323523879 | standard | c436f9791ee98974 | 11 | 7 | 6/10 | evening / supplied |
| established | eastern | motel | 1858124645 | standard | 1724aad5d9a11f1b | 14 | 7 | 6/13 | emergency / backup |
| veteran | western | motel | 1135178280 | standard | c546d40dfab41800 | 14 | 5 | 5/13 | day / partial |
| veteran | western | house | 1967233736 | standard | 872366a1578a5384 | 11 | 9 | 7/9 | night / supplied |
| veteran | western | house | 93674158 | expanded | 862851933898b216 | 9 | 8 | 4/7 | night / supplied |
| veteran | western | motel | 3767118749 | standard | cc9cf84d1f218ebc | 14 | 7 | 6/13 | day / supplied |
| veteran | eastern | motel | 3584094012 | expanded | b7356c641f2d0e16 | 14 | 8 | 5/13 | night / supplied |
| veteran | eastern | motel | 2553145268 | expanded | 0073dc838ee50531 | 16 | 6 | 4/15 | day / supplied |
| veteran | eastern | house | 1741616661 | standard | 663f73c65c1e1a8a | 10 | 7 | 5/8 | evening / backup |
| veteran | eastern | house | 800966982 | standard | db0265a7ffb97cb4 | 9 | 4 | 2/8 | evening / supplied |
