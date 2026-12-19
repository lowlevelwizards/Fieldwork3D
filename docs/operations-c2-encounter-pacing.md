# Operations C2: encounter spread and progression

- **Next action:** Review and ship C0–C2 together after required checks. On the
  first live playtest, compare one opening property with an Expanded veteran
  order; check first-contact frame pacing on a phone before increasing counts
  further.
- **Release:** [Draft PR #2371](https://github.com/lowlevelwizards/Fieldwork3D/pull/2371).
  C1 baseline `cc6d486`; [C0 baseline](operations-c0-map-baseline.md) and
  [C1 property changes](operations-c1-property-variety.md).
- **Open first:** [placement](../src/worldgen/encounter-placement.ts),
  [population budget](../src/worldgen/encounter-population.ts),
  [regressions](../tests/operations-encounter-pacing.test.mjs).

## Rules

New independent Operations offers snapshot the pacing policy. Before adding
opponents, the shared spawn selector prefers unoccupied functional zones, not
merely distinct floor cells. Later members can take another nearby reachable
zone. Clustered/prepared profiles can keep one same-room pair; groups and
scenario identities remain intact. All candidates still pass insertion,
capacity, reachability, objective and placement rules. No minimum footprint
coverage or patrol behavior is forced.

Opening, risk-1, vacant and after-hours encounters retain their previous
population budget. Other established/veteran offers request one extra.
Selected Expanded risk-3 veteran offers request two or three instead, with
the existing absolute ceiling of twelve and the existing physical placement
limits. These are budget changes, not a guaranteed head count or additional
wave. Briefings still describe the resolved encounter through existing rules.
No map-scale, lighting, AI tick, contact disclosure or encounter director
fork. Existing offers, linked/recovery orders and saved replays do not pick
up the new policy retroactively.

## Measured results

The same 24 accepted house and motel contracts as C1, across both forces and
all three progression bands:

| Variant | Occupied functional zones | Total placed hostiles | Hard geometry/mobility/objective failures |
| --- | ---: | ---: | ---: |
| C1 baseline | 102 / 227 | 132 | 0 |
| C2 spread at C1 counts | 115 / 227 | 132 | 0 |
| Full C2 | 123 / 227 | 144 | 0 |

No room geometry changed in this cohort. All eight opening and all risk-1
samples kept their counts. Ten of the 24 missions added one and one added
two. Real +3 witnesses included an Expanded utility hold (8→11), an Expanded
warehouse clear (8→11), and an Expanded clinic rescue (6→9). A selected
after-hours garage remained at seven. These samples are not campaign-wide
population estimates.

The four-case host-CPU probe ran actual simulated entry orders; only one
case reached first contact in both runs. Its first reveal and shot remained
on the same ticks, and the 30-tick post-reveal simulation p95 was 13.8→12.0 ms.
The separate +2 Expanded case did not make contact and its simulation p95
went 8.5→12.7 ms. Each is a single host run, affected by noise; these are not
device frame times and do not include rendering/audio. No new per-frame work
was added. Physical iPhone acceptance remains unverified.

```sh
node --experimental-strip-types scripts/audit-operations-c0.mjs --c1
node --experimental-strip-types scripts/audit-operations-c0.mjs --spread-only
node --experimental-strip-types scripts/audit-operations-c0.mjs --c2
node --experimental-strip-types scripts/audit-operations-c0.mjs --c1 --contact-probe
node --experimental-strip-types scripts/audit-operations-c0.mjs --c2 --contact-probe
node --experimental-strip-types --test tests/operations-encounter-pacing.test.mjs tests/operations-property-variety.test.mjs tests/operations-campaign-release-c.test.mjs tests/operations-campaign-release-f.test.mjs
npm run build
```

- **Release status:** Staged; not merged or deployed.
