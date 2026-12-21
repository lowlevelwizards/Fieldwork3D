# Wasteland W0: prove the first supply run

**Player promise:** What makes it back to the crew matters more than whether the site was cleared. The first time a recovered medical pack changes who can come on the next run, Wasteland feels different from Dispatch and Operations.

## Baseline

- `campaign-rules.ts` has the Wasteland identity and a survival encounter context. The capability registry still marks looting, battery supplies, filters, safehouse upgrades and faction reputation as planned. The label does not turn those systems on.
- `campaign-save-slots.ts` isolates Dispatch and Operations but has no Wasteland slot. A curated Wasteland start must not replace a legacy or Sandbox save; use a dedicated slot and explicitly identify curated saves. No migration of existing saves.
- `breach-game.ts` already handles a physical objective carrier, dropping or handing off the package, and securing it at extraction. The squad closeout can keep the mission open after the package is delivered. Reuse those mechanics, not Intel discovery copy or evidence rewards.
- `breach-campaign-flow.ts` translates tactical results to a career report. `campaign-state.ts` then settles the active contract exactly once using the report ID. Those are the boundaries for captured loot and persistent stock; never credit the pickup itself.

## W1: The clinic run

1. **Home.** A tiny crew at a safehouse has a visible medical shortage. Start with two operators and one authored offer for a shuttered clinic. Show the problem in the same compact campaign UI the other modes use.
2. **On site.** Recover one labeled medical supply crate, using the shared carry/drop/handoff loop. The crew can leave as soon as it has what it came for; a full clear is not an objective.
3. **Extract.** Deliver the crate, then keep the mission open until the team is accounted for or withdrawal is explicitly confirmed. Leaving without the crate is a real outcome, not a forced restart. The report distinguishes recovered, abandoned and never collected.
4. **Back home.** The report names what came back and applies it once to existing medical stock. The player can issue a recovered pack through the existing gear flow for the next run. No hidden currency payout in place of the crate.

Use a typed, saved salvage receipt distinct from intel. The authored contract owns the contents; tactical state supplies the custody and delivery facts; settlement owns stock. Do not infer delivery from a grade, a pickup, or the current mode label. Reuse the existing item, deployment, reporting and recovery interfaces. Extend shared extraction policy with an explicit capability rather than posing as an Operations save.

## Acceptance before expanding

- New save → complete clinic run → report → issue a recovered pack, through the real campaign UI at phone width.
- Deliver the crate and leave with the crew: stock increases by the advertised amount. A teammate left inside does not silently end the run.
- Pick it up and leave without it: stock does not increase. Someone else can retrieve a dropped crate. Once delivered, it stays delivered even if the original carrier goes back inside.
- Reload after settlement and reopen the report: stock is not credited again. Dispatch, Operations, existing Sandbox/legacy saves and Quick Play are unchanged.
- Validate the three outcomes through the shared campaign entry point; an isolated settlement test is not proof of a playable mode.

**W2, only after W1 feels good:** Add the first real offer choice: a shorter run for fewer supplies versus a more uncertain run with a better haul. Keep hunger/thirst meters, crafting, factions, base construction, weather and battery/filter upkeep out of W1. Don't build a new item economy until the small loop proves it needs one.

## W0 verification

Baseline `a0d126cfb4ff`: 21 campaign foundation and squad extraction tests passed:

```sh
node --experimental-strip-types --test tests/campaign-foundation-v01.test.mjs tests/campaign-foundation-v02.test.mjs tests/operations-squad-extraction.test.mjs
```

W0 changes no runtime code. W1 begins at the save-slot, objective-delivery and report-settlement seams above.
