# Stance and turn handoff

- Branch `codex/stance-sweep-short-stock` · [PR 2389](https://github.com/lowlevelwizards/Fieldwork3D/pull/2389)
- Verified code at `b104b3ae77c01b3efe4a0b6a0c0b31f0e458bd48` against main `62a2a05`. Only this handoff follows.
- Start with `tests/breach-short-stock-turn.test.mjs`, `src/breach-weapon-clearance.ts` and `src/breach-operator-animation-controller.ts`.
- A passive short-stock turn bounds weapon rotation relative to the moving chest. If a tuck fails, ready recovery uses the full ordinary turn range. Both clearance paths try a usable tuck before a geometry-driven tilt. People in the path retain priority. The steep low grip moves out around the vest with the elbow guided rearward. The Workbench samples that arc and offers a separate published ready-to-short-stock reference sweep. Obstacle fits can differ from that authored reference.
- Existing systems retain movement, WATCH/LOOK speed, step corrections, mount effects, shot authorization and replay ownership. The baseline 180-degree M4A1 preview reached 8.49 units of grip error. The new tests require both wrist gaps below 0.1 through the turns and corner recovery.
- Local verification passed `npm run check` and 107 focused tests with Node 24. Two older assertions now require the requested tuck-first precedence. The original stack beside a person and classic grip socket regressions also pass.
- Next check the rendered M4A1 on mobile at 1.71s in the 90-degree track and 2.26–2.72s in the 180-degree track, then scrub fully down with and without a carrier. Run `node scripts/smoke-pose-workbench.mjs` where Chromium is installed. Local Chromium was unavailable and the remote browser could not reach local Vite. Full CI and mobile frame timing remain unverified. No merge or deployment requested.

```sh
node --test --test-concurrency=3 tests/breach-{handling-decision,doorway-stance-selection,progressive-ready,short-stock-routes,watch-clearance-step,physical-carry-bridge,cover-weapon-rest,motion-authored-m4a1-short-stock,motion-short-stock-all-weapons,moving-attention,handling-stage10,stance-continuity,short-stock-outboard,watch-turn-regression,low-ready-transition-rig-v2,short-stock-turn,physical-interactions-nov8,closeout-stage4-pose-output}.test.mjs tests/operator-pose-workbench.test.mjs
```
