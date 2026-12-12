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
- [ ] Broader authored gameplay scenarios and full fixed-clock integration acceptance.
- [ ] WH7 consistency changes require reproducible evidence first; no tuning changes in this stage.
- [ ] Outstanding WH B secondary transfer parity and end-to-end exchange settlement remain separate follow-up work.

No historical incident reproduction or new gameplay balance results are claimed.
