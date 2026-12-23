# AI6 — Integrated NPC verification

Scope: measure actual authored ordinary activity in generated sessions, distinguish completed/failed/interrupted/open jobs and deliberate dwell, verify replay seeks, and profile the existing simulation phase owner. No new decision policy or production instrumentation.

- Existing opt-in job trace now has a read-only summary (including discarded rows and outcomes whose starts predate capture); open episodes are not failures. No per-frame summary computation.
- Replay seeking clears an absent legacy activity field rather than leaving a later frame's label active; rendering retains its authored fallback.
- 600 fixed simulation ticks in each of two modern medium generated properties: house seed 5103 (9 NPCs), motel seed 5104 (8). Across both: 24 chosen routine episodes, 18 completed, 6 still open, 13 actual arrivals, zero rejected routes, routine failures or unmatched outcomes. Replay initial→late→initial matched recorded activity, positions, heading and gaze. Diagnostics on/off yielded equal simulation state.
- Headless per-tick aggregate NPC-policy timing is reported by the existing phase probe (roughly 0.2–0.3 ms in isolated runs, varies with concurrent checks). This is not frame time, rendering, GPU or iPhone performance. No mobile hardware measurement yet.
- 60 focused tests passed; use the existing release gate for integration. AI1–AI6 ready for one release batch pending authorized merge; inspect actual mobile play and replay after deployment.
