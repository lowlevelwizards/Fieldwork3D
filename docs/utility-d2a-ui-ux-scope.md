# D2A.3 presentation and game feel audit
Batch A starts from 0feefe993c0ef4aea5827c93fc5a1820f67b4e8e, prior 122/122 tests and four successful workflows. Audit only; no production changes or new action ownership.

## Stages and evidence
| Stage | Scope | Gate |
| --- | --- | --- |
| 3.0 | Source and rendered control census, frozen scenario identity | Reproducible inventory, screenshots, build/viewport identity |
| 3.1 | HUD and context placement, modal ownership, safe targets | Visible controls, bounds, center hit tests, screenshots |
| 3.2 | Logical vs displayed grouping, eligibility, depletion, context relevance | Action IDs, buckets, disabled state, source vs real context |
| 3.3 | Interaction cost, author/preview/cancel/undo/redo, gestures | Real input counts and observed outcome; no handler bypass |
| 3.4 | Quick Play, campaign prep, Studio, Arsenal, readiness | Actual visual and persistence journeys |
| 3.5 | Selection, targeting, queued, execution, failure feedback | State witness and screenshots |
| 3.6 | Animation, movement, contact, custody, carry | Clips or sequential frames; manual quality assessment |
| 3.7 | 2D/3D, lighting, FOW, outlines, markers, recovery | Representative views and disclosure tests |
| 3.8 | Audio cues, unlock, mute, replay | Event coverage and actual listening separately |
| 3.9 | Briefing, prep, operation, closure, debrief, continuation | Full journeys, accountability and guidance |
| 3.10 | Browser frame intervals, interaction response, warm/cold setup | Host-aware metrics, not physical device FPS |

## Batch A
- scripts/verification/ut8-presentation-census.mjs: actual pure action selector evaluated for 15 named option configurations. Static HTML controls not generated DOM census. Synthetic mixed contexts are stress projections only.
- scripts/smoke-ut8-player-journey.mjs: actual Chromium input and screenshots, 1440x900 desktop, 390x844 portrait, 844x390 landscape. Known portrait fixed-site world points inherited from capture-breach. Capture input events separately (pointerdown/click/keydown can be different events from same gesture), task wall time includes automation; do not label it input latency. Preserve failed attempts.
- Capture DOM state and visible controls, bounds, disabled, center hit, accessible label, parent bucket, selected operator, plan count, target label, phase, viewport and scroll width. Center hit is a descriptive indicator, not exhaustive target operability.
- Separate source projection and live DOM evidence; no user study or visual quality claim from counts alone. Actual browser acceptance pending run.
- No production changes, numerical tuning, new action dispatcher, save changes or device assumptions.

## Follow-up
Extend world-input coordinates using existing projection authority, real action contexts and live eligibility. Include both dock and floating modes, touch gestures, actual prep and operation closeout, rendered frame timing and screenshots. Prioritize source-confirmed grouping, inconsistent depleted visibility, generic throwable preview, aggregate readiness and extraction clarity in D2B. Physical iOS, audio satisfaction and animation feel remain manual gates. Final dispositions and any fixes require measured evidence; do not remove functionality solely from counts.
