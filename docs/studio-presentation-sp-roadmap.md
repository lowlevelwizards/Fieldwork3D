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
