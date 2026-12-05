# D2A.1–2 implementation checkpoint
Branch feature/utility-d2a-ut8-audit. This is an initial audit implementation, not completed playtest acceptance.

## Delivered
- Source-derived catalog, field, medical, shield, recipe, mission, campaign-template and R6 order/interaction census; contextual lexemes include dynamic prefixes.
- Offline per-tick friendly witness, authoritative counter deltas, explicit attempted commands, terminal/pending distinction, observed movement endpoint distance, separate ambiguous queue retirements, actor-seconds by execution state/reason, simulation step timing and replay counts.
- Controlled empty clear operation through Quick Play and four campaign template identities, Dispatch handover, explicit withdrawal, career-keyed deployment inventory/settlement and serialized continuation, compliant civilian contact probe.
- Bounded generated route probes across five mission kinds and requested building archetypes; four paired equipment profiles on matching seeds. Generated results may fail or remain unresolved; never force completion or treat empty queue as success. Record actual generated archetype.
- Focused contract/controlled journey tests and PR workflow. JSON artifact and compact log rows; production source untouched.

## How to run
node --experimental-strip-types --test tests/utility-ut8-audit-contract.test.mjs tests/utility-ut8-journey.test.mjs
node --experimental-strip-types scripts/audit-ut8-gameplay.mjs --quick
node --experimental-strip-types scripts/audit-ut8-gameplay.mjs

## Evidence limits and remaining gates
- Initial implementation has no new runtime results until workflow or local execution succeeds. Historical UT7 results are not UT8 results.
- Counter attribution is conservative when multiple orders disappear in one tick. State times are actor-seconds and not a direct measure of wasted player time. Pending orders at terminal closeout are not automatically failures. Host timings exclude browser rendering and observer overhead.
- Full-view generated objective waypoint probes deliberately use offline fixture knowledge; they do not measure authentic human choices, win rates, or complete contested mission journeys. The controlled empty scenario exercises closeout, not combat difficulty. Campaign domain adapters use real inventory and settlement but do not replace full browser preparation or production UI report validation.
- More fixtures needed for elevated intel and power controls, passive-personnel congestion, night and outage, actual equipment use opportunities, partial failures, complete contested missions, and repeated paired cohorts. Existing release tests are supporting evidence only.
- D2A.3 browser/UI/audio/animation/device assessment, D2A.4 utility contribution and D2A.5 economy comparisons remain distinct. No balance edits, production telemetry, merge or deployment authorized by this checkpoint.
