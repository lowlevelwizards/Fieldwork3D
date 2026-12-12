# Feedback Release B — interface consolidation

Stacked on Feedback Release A (#2266). Scope: presentation and existing transaction routing; no campaign migration, new combat behavior, scheduling, objectives, narrative or order authority.

## B0 ownership census
- Team: assigned tiles, reserve/recruitment detail route and one selected inspector. Previously the assignment picker constructed a second candidate list and the roster route repeated every assigned person.
- Personnel dossier: duplicate change/remove controls duplicated the field slot picker. Reserve assignment and retirement remain distinct actions.
- Tactical palette: one delegated dispatcher for dock/floating; previously person expansion accumulated general commands and More. Door/electrical/watch are explicit existing scopes. Fixed quick states and scene closure have separate authority.
- Career archive and cross-workspace preparation links remain because they expose different information or navigate to the canonical destination, not another transaction implementation.
- Legacy non-career campaign UI remains untouched to preserve compatibility.

## B1–B3 implementation
- One candidate presentation in the reserve/recruitment route, reachable from Add operator. Show unavailable reason and eligible reserve choices; keep the existing atomic recruit-and-assign handler as an option in the canonical route. Field team shows assigned people; reserve list only shows reserves.
- Remove duplicate assigned slot change/removal from personnel dossier; keep field-slot Change and picker remove. Existing inspection and studio/quick kit remain.
- Person surface exclusively displays person and treatment controls when open; More collapses, general commands unmount, close restores authorized commands. Existing door/electrical/watch scope precedence and fixed operator controls are unchanged in authority. Door routine fallback is suppressed. No watch/plan edits.
- Handover is a global scene closure, not custody of a selected individual. Preserve the dedicated original handler and centered measured dock placement, reduce styling dominance while retaining 190px width and 46px minimum height.
- Equipment/objective interactions still use their existing contextual descriptors; no new target-focus type is introduced.

## B4 acceptance
- Source-level person projection regression and dispatcher contract, responsive career smoke route regression, handover layout contract.
- Required runtime: npm run check, npm test, npm run build, existing career and tactical browser suites (phone 390x844, landscape 844x390, desktop), narrow phones and actual iOS. Verify open/close with active watch, queued movement, changing selection, treatment submenu, unavailable targets, More, door and electrical scopes, no unwanted plan mutation, and actual handover tap.
- Verify reserve route, recruit and recruit-and-assign eligibility, assignment shortcut and return, no repeated controls, mobile scroll reachability.
- Implementation performed via repository connector; local build and browser execution not verified. Release A and B require CI and actual visual acceptance before integration. No merge or deployment in this branch.
