# D1 / UT7 — equipment economy and loadout balance
Base: C2, deployed a28708a5a98f. Build on existing campaign, roster, equipment and carry authorities; no parallel stock ledger.

## Audit and implementation
| Stage | Findings and implementation |
|---|---|
| UT7.0–1 | Operator abilities, legacy selectors, cosmetic equipment, configuration, finite issue, shared reservation, recoverable items and condition-based reusable stock are distinct. Added read-only lifecycle policy. Restraint is not a purchased consumable; radio and bump helmet do not imply new capability. |
| UT7.2 | Static kit mass missed actual ammunition and spent contents, and legacy smoke could contribute phantom mass. Added actual carried-payload projection, bounded existing mobility calculation, refresh after committed deployment/consumption/recovery/handoffs and optional replay mobility. Existing packing authority retained. |
| UT7.3 | Flash issue allocator hard-capped explicit issue at two despite catalog capacity four. Align explicit issue with catalog; preserve legacy default mission allowance. Retain other existing game effects and quantities pending measured paired balance. |
| UT7.4 | Shield workshop service uses existing credit rules; return retains condition, including disabled stock. No repair on equip. Distinguish available, worn and disabled issue. Service price is provisional fictional game currency. |
| UT7.5 | Consolidate eight reserve purchase offers and UI quotes; shared squad refill includes secondary ammunition and finite utilities. No automatic purchases, unlimited money does not imply infinite physical carry. |
| UT7.6 | Read-only readiness panel in Quick Play, HQ and pre-GO; medical and fitted device coverage, utility quantities. Unknown lighting remains unknown. |
| UT7.7 | Optional role recipes through existing atomic campaign kit application; quote credit and stock effects and carried burden; explicit no-shield intent, old saves preserve legacy semantics. |
| UT7.8 | Actual issued burden in preparation; stock, service and role choice descriptions; existing Studio catalog remains a kit-only estimate. |
| UT7.9 | Conserved medical transfer receipts across participating actors, including deceased; existing field settlement extended across actual participants. Deduplicated typed equipment-use reporting is descriptive only. |
| UT7.10 | Focused regression workflow and production build; wider paired mission comparisons and physical mobile/device playtest remain acceptance work. |

## Scope boundaries
No new weapons, real-world performance claims, fixed classes, universal durability, batteries, or stamina. Numerical payload weights are fictional game balancing values. The .72 movement floor remains. Existing game prices/effects remain unless a concrete accounting inconsistency is fixed. Shield service price requires playtest. Do not conflate mission receipts with persistent stock authority. Legacy reports remain readable.

## Release gate
Draft PR 2201. Final-head checks required; compare broad deterministic/physical behavior against deployed C2. Do not waive new failures or alter golden digests merely to force passing CI. Existing AD10 and D3 exceptions remain separately tracked. Paired gameplay, preparation interaction timing, Studio parity, actual disclosed mission context and mobile/performance verification are outstanding.
