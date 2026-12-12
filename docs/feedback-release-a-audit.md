# Feedback Release A — December 11, 2026

Reference: user screenshots from build 92e95f3 (portrait mobile Dispatch and compact SMG poses). The source audit is not a device reproduction. Release A is a regression pass; broader personnel/navigation consolidation and contextual action-menu ownership remain Release B, narrative changes remain C–F.

| Stage | Finding | Change | Outstanding acceptance |
| --- | --- | --- | --- |
| A0 | Assignment picker appends recruitment directly into the same two-column grid; the third recovery button stretches with the candidate list. Cases shell uses fixed bottom navigation and a guessed reserved height. | Target these ownership/layout boundaries; retain recruitment eligibility and save state. | Verify the exact saved career on mobile. |
| A1 | Non-authored compact SMG manual short-stock uses elbow targets derived from rifle templates. The existing manual IK path interpolates guide positions without the continuous bend helper. | Use the shared continuous elbow pole toward the compact anatomical corridor for HK SMG and classic SMG derived short poses. Preserve authored-owner path, hands, stock, weapon fit, timing and simulation. Add a compression/release test. | Inspect actual MP5 poses at stand/crouch, near wall/door/other operator and while turning. Check grip and shoulder alignment. |
| A2 | The planner already supports alternate paths; the exact rejected screenshot target cannot be reconstructed from pixels. Planning uses disclosed geometry while overlays previously sampled world truth. | Share the disclosed geometry in the planned overlay and planner; retain world-truth execution validation and stock constraints. Add accepted-plan/overlay regression assertion. | Reproduce the specific corner case on the saved map. Verify accepted and rejected commands and execution consistency. No claim that the original rejected target is now valid. |
| A3 | Recruitment needs its own full-width grid row. Mobile career navigation must not obscure scroll content. | Separate picker rows, constrain recovery card sizing, allow small-screen candidate wrapping, and make the actual navigation row part of the bounded career shell layout. | Browser smoke at 320/375/390/414 CSS px plus landscape and desktop; check first and last case, focus, scrolling and recovery/recruitment. |

## Validation

Run npm run check, npm test, npm run build and the existing campaign browser/pose acceptance scripts. No local repository checkout or browser execution was available during this edit; new tests have not been executed. Do not declare acceptance, merge or deploy solely on these source changes.
