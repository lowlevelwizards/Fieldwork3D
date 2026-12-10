# ERR rolling implementation

Baseline a08c6cfd1796355685c342604ac04f23d3070ef0: deployed #2227/#2228. Known inherited failures: UT8 portrait controls, NVG IR separation and D3.30 arrival/locked-door cancellation. No gate waived.

## A checkpoint
Replace existing carry policy for explicit live context, keep context-free shot geometry neutral legacy source. Passive readiness is separated from acquired aim in live rendering. Directional courtesy, known-door attention, actual stack order, ordinary LOOK/WATCH and low default are explicit. Existing physical overrides and transitions retained. Tests updated only for intentionally changed carry contracts. Sidearm integration, real stack relationship/door disclosure verification, performance and runtime acceptance remain release gates.

Next: B voice reach/command, defensive consistency; C NPC responses; D sidearm presentation; E holstered patrol; F consolidation/acceptance.

## B–F implementation checkpoint

- Challenge uses the shared voice eligibility query, 240-unit range and distance-weighted clarity. Wall and shut-door occlusion remain; furniture/body sweep is not voice occlusion.
- Existing NPC morale and reaction clocks own surrender, hesitation, refusal and withdrawal. Withdrawal uses the existing NPC shelter/retreat path. No second AI movement controller or random pause.
- Existing defensive policy recognizes confirmed simulated active combat incidents and allows them to interrupt authored attention; protected-target and physical firing checks remain authoritative. The visible-contact scan distinguishes eligible incidents from merely nearby contacts.
- Live sidearm posture uses the same low/high/ready categories as long guns, with shared passive pitch. Actual mobile geometry and transitions still need visual acceptance.
- The existing reversible secondary-switch motor supports an explicit holstered state for pistol-only patrol issue. Low-risk accepted patrol calls begin holstered; higher risk, legacy and training remain unchanged. Explicit draw/holster and existing defensive incident draw use the same motor. No new weapon or ammunition is granted.
- Focused voice/readiness, morale, pose, switching and deployment tests added or adjusted. Earlier Secondary S5–S11, custody, A0–A1, D2.3, D2.6 and other integration runs passed on intermediate revisions only. Corrected old paused-animation and replay fixtures to represent actual rear-stack context; exact final head still needs CI.

## Release gates outstanding

Draft only. Full final-head tests/build, physical movement baseline comparison, performance, actual mobile visual and replay acceptance remain outstanding. Inherited NVG, portrait setup and D3.30 findings remain open; additional historical D3.16/feedback failures need comparison. The optional fire-clearance retreat now delegates to the shared incident predicate using its existing bounded contact token. No claim of full acceptance or deployment. No gate waived.

## Corrected posture contract (user clarification)

LOOK and WATCH select ready, not high ready. Both route through the existing `look` intent for long guns and pistols. Rear-stack high, door ready, ordinary low and directional courtesy remain unchanged. PIE and entry retain their existing independently classified behavior. Tests explicitly exercise both authored observation forms, passive aim, courtesy and stack precedence.

## Follow-up regression reconciliation

Preserve the legacy pistol-only primary-sentinel normalization for old snapshots without shortening explicit timed draw/holster transitions. OD-D reported this compatibility assertion failing on a8aa062; fix restores the original sentinel behavior. D3.16 A/B historical movement/feedback gates still need exact baseline comparison; no assertions relaxed.

## ENGAGE regression follow-up

The live pipeline had two inconsistent policy gates: automatic patrol draw still required defensive incident evidence in ENGAGE, and CHALLENGE reimposed the defensive filter. ENGAGE now follows ordinary visible active-game-contact acquisition through both paths. RETURN FIRE, HOLD, explicit observation sectors, protected-person exclusions, physical actions, timed draw and final shot safety remain unchanged. Added actual-shot regression cases to the existing S7 live pipeline suite. Final CI pending.

## Patrol visual and quick-control follow-up

Pistol-only issue with no presented firearm now uses the existing neutral mannequin rest targets instead of invisible rifle IK. Explicit draw starts from that same wrist reference; custody, shield, medical and physical action ownership remain higher priority. The fixed four-button HUD reuses its existing weapon slot for DRAW WEAPON/HOLSTER on pistol-only issue; reload becomes a MORE action once drawn. The original delegated context dispatcher and undoable fixed-step switch order are unchanged. Focused control tests added; browser/pose acceptance pending.

## Production regression correction

Deployment 48656846516 passed live-shot, incapacitation, AI observation and deterministic repeatability assertions but failed the exact combat digest. The cosmetic long-gun pose pass had shifted the shared physical stock and hand references, which also feed the simulation muzzle fit. Restore the last deployed stock and grip coordinates exactly; retain forward visual elbow guides. The original combat golden remains unchanged. Other visual/UI changes retained. Exact production validation pending.

## User scope clarification

Ready/aim extension applies only to sidearms. Restore shipped long-gun pose references and shared anatomical elbow corridors byte-for-byte to the last deployed ENGAGE hotfix (04e7665). Preserve sidearm extension, holstered rest, custody-specific animation and HUD changes. No golden test updates or waivers.
