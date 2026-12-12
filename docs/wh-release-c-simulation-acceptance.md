# WH Release C — simulation consistency and diagnostic acceptance

## Baseline and boundaries
Base: a007705 (staged WH B merge). This pass records fictional game state without changing shot resolution, balance, safety vetoes, actor behavior, clock or seeded RNG. The existing 60 Hz simulation remains authoritative; the 20 Hz film and journal are consumers. Diagnostic capture occurs only on committed events, not per actor per frame.

## Source audit
- Confirmed-target commits: breach-shot-resolution.ts; existing readiness and clearance precede the commit.
- Area events: breach-firing-pipeline.ts; separate legacy commit path, now shares immutable ignition evidence capture.
- Evidence: breach-shot-evidence.ts; flat primitive snapshot, frozen at capture; replay journal detaches its copy.
- Export: breach-replay-export-json.ts; additive optional fields under existing report schema, legacy absence represented as null.
- Replay: breach-replay-ballistics.ts; historical evidence preferred, historical formats use previous compatibility fallback.
- Existing stance, movement, recovery, wound, lighting, clearance and weapon-hand authorities remain distinct. Do not introduce a parallel solver or infer missing historical values from present state.

## Acceptance ledger
- [x] Both existing commit paths capture evidence.
- [x] Recorded event identity is independent of later equipped item.
- [x] Diagnostic snapshot preserves original pre-commit state and round transition.
- [x] Production pipeline fixture checks deterministic repeat and unavailable-item veto.
- [ ] Verify latest CI and run the browser replay acceptance.
- [x] Fixed-clock event-journal fixture committed; latest A3 contact-aware workflow passed at 5e878a0.
- [ ] Broader authored gameplay scenarios and complete gameplay acceptance.
- [x] WH7 historical identity consistency: explicit legacy platform wins; incompatible later equipment metadata remains unknown.
- [ ] Remaining gameplay-state consistency/balance scope remains open; no tuning changes in this stage.
- [ ] Outstanding WH B secondary transfer parity and end-to-end exchange settlement remain separate follow-up work.

No historical incident reproduction or new gameplay balance results are claimed.

## Release checkpoint evidence (5e878a0)
33 workflows successful, 2 skipped, 2 failed. Secondary S5–S11, A3 contact-aware and civilian custody acceptance passed. CORE C focused D3.34 failures also appear on pre-C B branch c5bf33e. D3.30 45-second release gate compared candidate and exact base a007705: identical failure census (69 arrivals, 15 full squads); this is an existing production issue, not a cleared release gate. Two forensic source assertions were stale on base and have been reconciled to existing shield guard and lazy overlay. Latest critical checks pending. Do not claim full WH C acceptance or queue another production release until reconciled.
