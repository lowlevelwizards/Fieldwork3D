# Operations C3: mission contracts and briefings

Next: reconcile C0–C3 in the existing draft release PR before shipping. E1 (deployment time and lighting) is separate. No save, replay, world-generation or pacing fields changed.

| Assignment | What wins | What doesn't |
| --- | --- | --- |
| Intel | Physically collect the package, deliver it at extraction, and account for the squad. Recover a dropped package if the carrier goes down. | Entering the room, picking up without delivering, or a teammate reaching extraction without the package. A sweep is not required. |
| Rescue | Contact the real person, escort or transport them, and hand them off alive in the extraction area before closing. | Finding the person or reaching the exit without them. Confirming withdrawal leaves the rescue incomplete if they do not get out; the squad can still return for them before departing. |
| Hold | Accumulate seven uncontested seconds inside the designated area, then account for the squad at extraction. Leaving or contesting the area drains progress. | Clearing unrelated rooms or walking through the hold area. Occupants outside the designated area do not contest its timer (legacy exterior objectives retain the distance fallback). |

The shared Session objective, person/transport, extraction and after-action systems own resolution. Operations retains its closeout/leave-behind and urgent missing-operator rules; Dispatch still uses its own scene handoff. Direct Operations objectives no longer manufacture a “hostiles secured” event at GO. A real rescue uses the archived physical handoff instead of same-tick proximity; the historical rescue waypoint fallback remains available for legacy non-recovery sessions without a civilian actor.

The predeployment review and tactical briefing now share the same objective, complication, and authorized unknowns. Mission conditions/steps come from the same projection; no live actor count, hidden position or generated room identity feeds that projection. Optional leads, published power/lighting, and research remain available in the intelligence/terms sections. No new variants, rewards, or extra screens.

## Focused verification

- `node --experimental-strip-types --test tests/operations-mission-brief.test.mjs tests/operations-squad-extraction.test.mjs tests/eqa3-15-rescue-handoff.test.mjs tests/assignment-briefing-ux.test.mjs tests/briefing-card-v3.test.mjs tests/briefing-ui-v3-layout.test.mjs tests/dispatch-d14c-briefing-wording-parity.test.mjs tests/operations-campaign-release-f.test.mjs`
- The new cases accept and reload real Operations offers, generate their Session, run GO, execute the relevant objective and settle debrief. Actors are staged at test checkpoints; the game still owns pickup, contact orders, the clock and handoff. This is not a full manual navigation playthrough.
- The release-wide representative iPhone frame-pacing check remains open from C2.
