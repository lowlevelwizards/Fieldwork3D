# Campaign framework — reuse contract
The Operations roadmap must not introduce a parallel simulation or a second authoritative campaign ledger. Mode profiles configure shared owners. Keep compatibility adapters at existing save boundaries, and migrate deliberately with exact parity tests. Every new system exposes an eligibility/quote/commit path where applicable, then UI reads the same source.

| Shared owner | Profile inputs / future compatible Sandbox choices |
|---|---|
| campaign-rules.ts | existing mission intel and scale; future typed, versioned compatible options |
| campaign-state.ts and assignment selection | assignment catalog, band, site/environment weights, risk, pacing, reward formula |
| equipment ownership and gear economy | allowed content pools, issue recipe, prices, stock and recovery policies |
| personnel readiness and aftercare | deployment and roster limits, recruitment, recovery |
| command progression and settlement | standing, grade consequences, capability authorizations, funding |
| intelligence and briefing | report confidence, discovery and continuity policies |
| existing world generator and mission controller | saved assignment inputs, physical environment and objective semantics |
| tactical simulation and replay | shared mechanics, never campaign-specific forks |

## C implementation boundary
Dispatch's original saved case schema and selector seed salts remain intact; both modes now use the common selector, contract-to-generation adapter, environment resolver, incident registry and briefing engine. New military incidents are explicit-only, not fallback content for Quick Play. Operations uses a versioned assignment snapshot and a profile table, not a separate mission loop. Wasteland is not falsely advertised as a finished campaign. Do not add unsupported sandbox toggles; expose real configurable systems when their compatibility and serialization are proven.

## Migration rules
- One authoritative state per domain, no mirrored currencies, ownership, or mission truth.
- Existing saves retain accepted/archived content and resolved replay state; new assignment profiles apply only to new offers.
- Add new settings through the existing campaign rules registry when they are actually supported; validate dependencies and preserve defaults. Never silently activate a planned system.
- Reuse shared UI, quote/eligibility and transaction paths; mode labels are presentation, not a second business rule.
- Prefer data-driven profiles, narrow modules, pure seeded selection, and compatibility adapters to widespread mode conditionals.
- Do not refactor unrelated movement or rendering while changing campaign policy. Shared regression failures are independent release blockers.

## Release C candidate
13 fictional military assignments; opening/established/veteran profiles (provisional risk ceilings 2/3/3, hostile ceilings 4/7/10, night weights 8/20/35%, expanded chance 0/20/35%). At least one low-risk day/evening powered offer is intended. Uses existing architecture, power, placement, objectives and briefing. Reward is bounded by risk and expanded scale, not recursive follow-up bonuses. Dedicated casualty recovery retains its existing path. C does not add new objective mechanics, new map assets, or a Sandbox customization UI.
Tests cover all incident IDs, frozen Dispatch selector parity, saved assignment validation and representative generated sessions. Full seed matrix, mobile and live tactical acceptance remain release gates. A/B shared movement and Studio gate failures must not be bypassed.
