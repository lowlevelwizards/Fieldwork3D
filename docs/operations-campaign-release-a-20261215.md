# Operations campaign — Release A
Baseline main 1b531e5b87e1cebc4d4f4a48aed322f0b365c9ed. A is a playable military career foundation, not the complete Operations roadmap.

A0: source census: campaign-state owns persistent roster, inventory, contracts and settlement; campaign-save-slots owns selection and rollback; breach-campaign-flow owns navigation/deployment; campaign-personnel-readiness owns roster caps; campaign-ui owns HQ; campaignEnemyContext already selects military generation; faction references are appearance recipes, not ownership. Existing generic rules-only Operations saves remain readable.
A1–A2: isolated fourth slot with explicit versioned Operations profile; validate profile and variable squad; preserve all prior keys and active pointer semantics; no silent migration of generic rules-only saves.
A3: selectable new career with explicit overwrite confirmation, continue, import/export and Studio active slot routing; one curated modern fictional unit, no unsupported faction options.
A4: four coherent standard-service operators and recruits, using real catalog issue and physical inventory reconciliation; no fabricated stock; finite initial reserves.
A5: one to four assigned ready operators, up to eight active personnel including reserves; remove/swap/add/recruit through shared transactions; clear dead/missing assignments, recovery day and emergency replacement path; never change accepted deployment.
A6: deterministic military-themed assignment selection from five existing objectives; risk, scale and disclosed intel are immutable per offer; no invented mission mechanics; military encounter context, standard extraction and settlement; recovery/follow-ups retained.
A7: Operations identity in HQ, existing personnel/armory/Studio/briefing and records, military terminology where supported. No separate UI/stock authority.
A8: focused tests for slot isolation, corrupt imports, round-trip, deterministic starter, coherent recruits, variable deployment, recovery and exactly-once settlement; run typecheck/build and actual browser creation/deployment/return smoke before ready/merge. Existing Dispatch, Classic, Sandbox, training and Quick Play must remain unchanged.

Deferred: strategic map, faction selection, supply shipments, command trust, military-specific grading/funding, new objective mechanics, AI rebalance. Initial balance provisional. No production merge without verified checks and prior Pages deployment. Do not claim local tests or playtest unless actually executed.
