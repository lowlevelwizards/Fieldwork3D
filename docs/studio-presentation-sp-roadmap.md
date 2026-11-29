# Studio presentation and interaction (SP0–23)

Baseline: deployed main 26de66e97d168b17adc80e8877be8fb7c800c4f0, after SR closeout and equipment/cleanup integration. User's ten iPhone screenshots are physical-device evidence, not automated browser acceptance. Observed native selects, broken blouse thumbnails, missing backpack straps, awkward weapon shots, excessive view controls, fragmented material browsing, unstable apparent proportions and head stutter. Exact transform failure and device performance remain unmeasured.

## Source baseline
- equipment-preview.ts: captureModelThumbnail temporarily reposes the live rig and overwrites idleBase, then restores and redraws in finally; strong candidate for scrolling stutter, not proven sole cause.
- equipment-wardrobe-thumbnail.ts: garment extraction can omit base fabric meshes; rendered PNG existence is not completeness.
- operator-equipment.ts / appearance-panel.ts: native selects, secondary route to Arsenal, full refresh after selection.
- studio.css: fixed portrait drawer cap; equipment-thumbnail-camera.ts: world-space weapon shot.
- Idle is throttled to ~15 Hz, low-ready only. No proof of persistent scale cause yet.

## Rolling release batches
A SP0–4: baseline, isolate thumbnail pose, stabilize rig/camera, complete garment and gear assembly, normalized shot/lighting. B SP5–10: custom controls, adaptive drawer, visual head/clothing details, materials and gear. C SP11–14: weapon filters and icon, secondary parity, gesture-first view and camera. D SP15–19: context poses, idle, localized equip feedback, constrained gaze, interruptible coordination. E SP20–23: performance, integration, visual acceptance and physical-device review.

Preserve transaction, compatibility, inventory, gameplay and existing legacy routes. No new renderer per card. Commit stages separately; merge compatible batches only after exact-head critical checks and previous Pages verification. Do not equate thumbnail coverage with correct silhouettes or claim physical-device acceptance from Chromium.

## Final implementation checkpoint (2026-11-29)

- A: isolated rig, garment/harness composition, front three-quarter weapon framing. B: non-native customization controls, expandable drawer, physical detail thumbnails, material browser. C: weapon class filters, inline sidearm selection, simplified camera controls and stable category framing. D: context-driven high/low/ready motion, supported secondary retention, localized equipment seating and equipment-directed head response. These four batches are merged and Pages deployment verified.
- E candidate: cached thumbnail fast path; standalone sidearm image reuse; marking, waist-webbing and trouser composition; camera-relative neutral item lighting; retargetable head damping; independent confirmation motion on item cards; inline Glock finish/sight/light settings with existing quote-based restrictions; rapid-equip body scale witness. Browser and release checks required before promotion.
- SP23 manual device review remains a separate acceptance gate, not satisfied by headless Chromium. On iPhone Safari, test portrait and landscape from real Quick Play and Campaign: open Studio cold/warm, scroll each item and material rail, alternate two helmets rapidly, switch operators mid-thumbnail, change sleeve/hem/helmet details, compare colors to live clothing, adjust armor, inspect backpacks, select and configure a sidearm where authorized, rotate/pinch, expand the drawer, leave/reopen. Record screen video of persistent apparent proportion changes or head stutter and confirm reset/recovery. Verify reduced motion and unavailable gear. Note device model, OS, build and whether issue persists after animation settles. Do not claim elimination of the original proportion defect until reproduced or reviewed on device.
- Current limitations: supported sling configurations govern primary retention; campaign secondary issuance remains unchanged; an authored model can still require silhouette/UV/AO art review even when its catalog image is present. No synthetic FPS claim based on browser smoke tests.

## Release E verification and closeout

PR #2095 merged as c22a332baa4f0e8f8eeff7e9710ad2c953b648e4. All six applicable workflows passed; Pages run 46300479962 completed public expected-build verification. Exact-head Studio smoke reported 261 body-scale checks and 144 catalog isolation checks, zero failures for each; 113 rendered equipment images, 10 empty, 9 restricted; 26 rendered accessories, 5 empty; no unexpected missing images. Portrait and landscape each retained one WebGL context and zero context losses. Standalone desktop crosses multiple workspaces (four contexts created, three lost); do not interpret that aggregate as a single Studio leak or as a leak-free guarantee. Browser cold-open timings were 3788/2671/2403 ms in desktop/portrait/landscape software WebGL, not physical phone measurements.

Closeout candidate: cancel obsolete capture submissions before acquiring the GPU, preserve per-operator secondary rail scroll, recover stale weapon class filters, add wheel and keyboard zoom after removal of normal View controls. Existing inventory and legacy behavior are preserved. This is the remaining targeted engineering pass; any further art or interaction changes should be grounded in SP23 device observations rather than speculative redesign.
