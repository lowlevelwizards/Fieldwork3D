# CP Release A — staged foundation

Base audit: 94fb4f3f34d9c2ce7d7008611b63be91565c06cf.

The default Dispatch career is intentionally unchanged until a real pistol-only CampaignOperator can be persisted, deployed, and settled. The new profile is an explicit versioned contract, not an active save marker. Existing department.successful is the lifetime counter; no parallel XP ledger.

## Implemented preparation contracts
- Explicit massless primary-none loadout state; legacy pickers still show the old choices. Reading a kit only preserves primary absence when its owning caller explicitly passes null.
- Authored patrol reference preparation, service pistol and baseline equipment. Returns no primary firearm record, no long-gun serial and no primary ammunition. Not yet a CampaignOperator.
- Secondary switch helpers can represent a pistol-only settled hand and reject primary requests when explicitly called with primaryAvailable=false. Existing runtime callers retain their prior behavior.
- Optional encounter hostile budget cap respects mission-specific hard floors; legacy generation remains unchanged. No contract supplies this field yet.
- Versioned profile and initial chapter projection, plus regression tests.

## Remaining integration / activation gates
1. Replace the mandatory CampaignOperator weapon/config/magazine fields with an explicit discriminated firearm issue; update campaign read/creation, recruitment, retirement, recovery, weapon ownership, kit presets, transactions, quick prep and settlement. Never synthesize a fake primary.
2. Propagate presence into deployment snapshot, TeamActor, initialization, secondary switch call sites, tactical controls, combat/reload dispatch, pose/IK/retention, carried burden, replay, HUD and interactions. Preserve primary behavior for enemies and existing saves. Reject a deployable pistol-only member without an issued pistol.
3. Connect patrol kit to a dedicated new default creation path, exactly two operators and no initial long-gun stock, baseline funds/supplies, profile marker validation and review UI. Restrict all procurement/field/preset paths during patrol before exposure.
4. Author immutable early case constraints, connect them to encounter generation; keep capture/clear population floors until one-suspect mission validation is verified. Constrain initial incident selection and follow-ups without changing existing graph records.
5. Execute typecheck, existing secondary/ownership/campaign/worldgen tests, new integration tests, first-shift desktop/mobile smoke, replay and save/load. Do not merge or activate the incomplete release as a finished career.

## Stacked Release B integration update
The stacked branch now connects the patrol factory to campaign creation, roster ownership, detached deployment, settlement and recruitment; the new profile remains explicitly opt-in at the domain entry point. Opening contracts retain a saved hostile population limit. The persistent editor still uses legacy class and configuration metadata, while the loadout is the issued-weapon authority. Do not treat the old checklist above as the current branch status; see CP2 integration notes and focused test results. Default UI activation remains blocked pending acceptance and equipment unlock policy.
