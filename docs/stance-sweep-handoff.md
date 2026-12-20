# Stance sweep follow-up

Base: main `62a2a05d0154683ad4234b301bceb28970bbdcb0`.

The Workbench has a separate ready-to-authored-short-stock sweep. The regular carry marks return to the original range. This is a reference-pose preview; it does not reproduce the live obstacle solver.

Outstanding: the steep low-ready firing elbow moves forward, and live short-stock differs from the authored reference. A backward pole alone was rejected by the equipment contact check, so neither problem has been changed here. Diagnose weapon placement and the compact fitter together and verify clearance in gameplay before integrating a fix.

Verification: TypeScript and focused pose tests are recorded in the PR. The browser smoke requires a working Chromium installation. The existing progressive-ready stack fixture failed on the unmodified gameplay path; this change does not alter it.
