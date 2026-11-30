# HA15 — verified retirement and ownership census

Original scope: retire duplicate interpolation, superseded adapters and reload/preview behavior, competing offsets/clocks, unused rig state and outdated fixtures only after verifying consumers and parity.

This checkpoint retires duplicate clamped cubic carry/handling interpolation implementations (both public names remain exact aliases), and duplicate right-biased event-index lookups. Legacy envelope and authored cue retain distinct malformed-input/strength semantics; existing E4.E and HA4 replay tests are retained. Corrected outdated production-default comments and isolated the new gear diagnostic cache from runtime load caching.

Retained deliberately: V3/V4 reload branches are still explicitly enabled by live scene and used in controller fallback/corridor/rig diagnostics; Workbench legacy ready references remain intentional, Lab historical gait remains a named comparison, auto handling and pause-aware visual time have live-only consumers, recorded replay feet and B2 output are authoritative. HA0–HA13 toggles remain intentional A/B/rollback controls; normal production remains enabled. Do not remove any of these merely because a filename contains V3, preview or legacy.

Repeatable source consumer report: scripts/verification/audit-ha15-animation-consumers.mjs. Textual matches are candidate evidence, not proof of dead code. Exact-head CI, actual screenshots and broader runtime consumer review still needed before destructive retirement. No simulation change or additional publisher.
