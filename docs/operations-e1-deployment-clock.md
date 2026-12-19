# Operations E1: deployment clock and lighting

New Operations orders store a site-local hour and minute at generation. The clock does not advance during play. Existing orders and recordings without a clock retain their original preset. Dispatch and Quick Play keep their existing authoring; an explicit Quick Play lighting preset replaces a restored campaign favorite's time.

| Orders and Briefing label | Authored arrival window |
| --- | --- |
| Dawn | 05:16–06:47 |
| Morning | 07:50–10:09 |
| Midday | 11:00–14:34 |
| Golden hour | 16:55–17:59 |
| Dusk | 18:54–19:49 |
| Night | 21:10–03:39 |

These are sampled windows, not the boundaries of the underlying 24-hour curve. Arrival minutes use independent seeded draws. The existing broad day/evening/night and power probabilities, fixture switches, map generation and combat RNG are unaffected.

- The Operations assignment owns the persisted minute. Orders, preflight, mission briefing and site settings use it rather than inventing a presentation-only time.
- A bounded daylight projection from the existing environment curve feeds the 2D/3D views, window light and the existing room-aware visibility field. Power stays separate: a power outage stops powered fixtures without darkening the sky. Exterior ambient remains at night, while an enclosed unpowered room stays dark.
- Restart and replay copy the authored time. It is one optional manifest field, not a per-frame value; recorded breaker changes are still restored independently. No save or archive schema bump.

## Verify

Run `node --experimental-strip-types --test tests/operations-deployment-clock.test.mjs tests/l1-0-lighting-baseline.test.mjs tests/replay-r3-archive.test.mjs`. E1 samples the same outdoor point, window opening and windowless room at 05:35, 08:30, 12:30, 17:35, 19:30 and 22:30, including a powered night comparison. It exercises a real accepted Operations save, mission restart, and portable replay restore in both new and legacy forms. The browser check compares the same house and camera in the actual tactical renderer and verifies that the Operations order and launch briefing agree at a 390 px viewport.
