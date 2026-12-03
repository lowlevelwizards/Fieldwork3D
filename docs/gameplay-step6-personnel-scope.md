# Step 6 — Personnel, attachment and consequences
## Scope and staged implementation
- 6.0: existing campaign state owns operator IDs, roster assignment, real skill progression, medical recovery, death confirmation, MIA contracts, physical custody, recruitment, and report settlement. Extend these owners rather than duplicate them.
- 6.1: seeded full names and identity palettes for new templated careers; existing saved identity and legacy rule-less start remain unchanged.
- 6.2: template-specific career backgrounds, modest skill head start, aptitude-derived disposition and service-experience descriptors. No autonomous player-order overrides or simulated interpersonal drama.
- 6.3: competency tiers from actual skills; medical qualification from background and verified treatment events, at most two credits per operation, at most 12% reduction in treatment application time (access, resources and interruption rules unchanged).
- 6.4: persistent symmetric shared-service ledger with verified MIA recovery links, keyed by career IDs, updated once by settlement. Legacy migration uses available history only.
- 6.5: preserve actual casualty outcomes and explicit death confirmation; missing/retired careers no longer passively heal. Named recovery restart retains objective and original appearance seed; full casualty wardrobe fidelity is not part of this pass.
- 6.6: recruit preview is deterministic and shares authorization with actual hire; replacement does not overwrite previous career. Existing roster, archive, inventory and economy caps retained.
- 6.7: career dossier shows background, disposition, experience, competencies, medical credit, and shared service with colleague status. Recruit availability reasons and candidate preview are presented on the existing personnel screen; lost/retired careers remain in the archive.
- 6.8: focused regression suite, existing related tests, typecheck and production build. Device usability, long-run economy and casualty/replacement balance still require actual playtesting; no assertion of acceptance until verified.

## Non-goals and remaining limitations
No relationship stat that silently changes combat outcomes, random deaths, fictional event history, role locks, or extra management currency. Personality describes real aptitudes but does not override player control. Legacy history before the retained report window cannot be reconstructed. MIA body uses existing civilian casualty rendering (seed retained, not guaranteed exact wardrobe). The existing archive capacity and non-Dispatch recovery economy remain unchanged.

## Release gate
Run focused tests, TypeScript check, production build, applicable existing checks and reconcile current main; hold draft if unverified. Validate deployment and practical mobile/desktop career flows before declaring complete.
