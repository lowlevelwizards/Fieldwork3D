# C2 / UT6 — protective equipment (gameplay only)

Baseline: main 5787715, prior to C1 integration. Existing wearable armor, secondary weapon ownership, weapon retention, fixed-step orders, shared pose director, campaign and replay must remain authoritative. No real-world protection ratings or equipment claims.

| Batch | Scope | Current checkpoint |
| --- | --- | --- |
| A / 0–2 | Baseline audit; independent compact/heavy equipment and condition; mass/bulk; save/preset migration; chunky shared model; visual selection and preview. | Catalog, loadout reader, preparation transaction, preset intent and model assets implemented. Gallery and rig presentation outstanding. |
| B / 3–4 | Actual GO raise/lower/drop/retrieve, cancellation and disabled states; world ownership; abstract game impact resolution and recorded impact evidence. | Fixed-step reducer, hand compatibility contract, detached deployment and replay state implemented. Authored GO lifecycle now connected; world presentation and impact integration outstanding. |
| C / 5–6 | Existing motor/burden, doors, sidearm and primary compatibility; hand ownership; reload/medical/personnel/transport restrictions and IK. | Burden integrated; compatibility policy established. Initial live order and firing compatibility gates connected; reload transition refinement and pose integration outstanding. |
| D / 7–8 | Contextual UI, Studio/Quick Play/Campaign issue, equipment condition/settlement and reporting. | No selectable UI until gameplay is complete. Campaign stock and settlement outstanding. |
| E / 9 | Fixed-clock regression, non-shield deterministic equivalence, browser and device visual acceptance, performance, release checkpoint. | Initial targeted tests and real GO lifecycle test wired. No claim of verified gameplay until CI and integration pass. |

Keep C2 on a separate feature branch while C1 is reconciled. No automatically issued shields, no changes to existing armor, no new navigation motor, no real-world weapon/protection specifications. Equipment profiles and visual dimensions are fictional balance/art quantities. Legacy kits have no shield field and no new behavior. Do not merge or expose shield preparation until all core gameplay, rendering, ownership and compatibility gates are connected.

Initial foundation unit tests passed on 0aadb9a before a later commit cancelled the build. Latest-head acceptance remains required. C1 is independently reconciled in #2198, not merged into this branch yet.
