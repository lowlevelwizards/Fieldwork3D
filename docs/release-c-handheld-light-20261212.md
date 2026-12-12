# Release C — physical handheld flashlight
Base 10855d900a306c4ade1915f00ba315c53e23e510. Operators cannot procure headband lights. Preserve existing game darkness, optical occlusion, source identity, weapon switching, casualty and ammo ownership.
## C0: hand/source authority
Distinguish issued, requested, effective, stowed and dropped. Portable lights use one hand; never emit with a held long gun, occupied support hand, incapacitation or a dropped lamp. Keep the request through temporary stow, restore when eligible. Mounted light emits only when its primary is actually held. Helmet/IR stay separate. HUD explains blocked/stowed state without silently switching weapons.
## C1–C2: physical presentation
Attach one compact flashlight to the actual finished support wrist. Use a relaxed unarmed raised-hand pose and distinct paired sidearm/support pose; no floating or duplicated utility model. Deterministic pose, no new IK solver or simulation authority from rendering.
## C3: action transitions
Existing draw/holster, reload, door, restraint, medical, transport, shield and utility hand owners take precedence. Light stows during incompatible action and resumes when safe. Preserve orders and inventory.
## C4: game balance
Small fictional sidearm handling/reload trade-offs, only while the portable lamp is requested/held; no free accuracy improvements. Preserve existing primary and ammo behavior.
## C5: world lifecycle
Arm wound or incapacitation drops an active handheld lamp once at its current position; remains lit with recorded orientation, independently occluded. Original operator may retrieve a reachable visible lamp; never duplicate issue. World representation, marker and exact replay state. No new battery/consumable economy.
## C6: acceptance
Unit tests for authority, action transitions, source exclusivity, drop/retrieve, replay, preserved legacy behavior. Verify typecheck, existing flashlight/NVG/secondary/pose/medical/interaction checks; mobile visual acceptance and performance. No release D lasers or E NPC routines in this scope.
