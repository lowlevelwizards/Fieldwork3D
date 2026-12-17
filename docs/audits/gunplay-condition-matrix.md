# Gunplay condition matrix

Baseline source commit: a8e52c79fd77b13836fb85c32707f7d0a61839cb.

Run with Node supporting native TypeScript stripping and the repository's installed dependencies:

`node scripts/audit/gunplay-condition-matrix.mjs > gunplay-condition-matrix.csv`

The accompanying CSV records 33 named scenarios at six ranges, including independent and compounded input changes. Inputs and outcomes are recorded in each row. The script uses the production ballistics, shot dispersion, sight scaling, low-light multiplier, acquisition and recovery functions. It uses a deterministic exact probability calculation for a stationary circular target, and cross-checks that calculation against 100,000 seeded shot rays for each of three cases.

This is an isolated model. It holds target visibility, posture, angle, illumination, suppression, speed and other selected inputs fixed. Three unarmored injury stages cause incapacitation and each successful hit causes one stage, including shotgun cases. It excludes shotgun severe-wound odds, armor, shields, suppression dynamics, detection, reaction, weapon turning, obstruction, friendly safety, target behavior, reloads and weapon assembly resolution. Target acquisition sets initial stability to a test value of 0.65; the model does not simulate stability recovery before the first aimed shot. Initial delay begins at confirmed contact and omits detection, decision and alignment. The modeled cadence is quantized to 60 Hz. Follow-up shot changes and recovery are modeled, with a preset condition sustained throughout. Equipment multipliers are fixtures rather than a validated issued configuration. Darkness levels are selected test values, not measured mission light. The median is conditional on a down occurring within a single baseline magazine; if it never exceeds 50%, the output says >magazine.

At 80 units, first-shot intersection is 86.9% for the pistol reference. Moving at speed 50 is 67.9%, suppression 0.5 is 72.6%, movement plus suppression is 58.0%, and movement plus suppression plus injury stage 1 is 53.0%. A deliberately severe combination of movement, low stability, turning, suppression, injury, short-stock, darkness and aim offset produces 27.0% for skill 0.5 and 29.1% for skill 0.8. This combination is a stress test, not an estimate of how often those states coexist in a mission.

Validation in a partial source checkout used an import loader that extracted the production sight and lighting functions and weapon constants from the same pinned source because the complete dependency tree was unavailable. The matrix completed twice with identical output, and the three seeded geometric cross-checks passed. The full project test runner, integrated encounter simulation, live production build and actual frequency of each state were not tested.
