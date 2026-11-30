# HA13 — Equipment weight and secondary motion

Default-on candidate, ha13=0 for comparison. Presentation only: uses existing equipment catalog mass, inventory and assembled weapon mass. No changes to motor encumbrance, weapon handling authority, contacts, or physical inventory.

- HA13a: cache the existing mass calculation by the appearance fingerprint and weapon configuration; normalize load into a continuous visual fraction; derive bounded motion from speed, recorded foot phase, acceleration and drive/brake envelopes.
- HA13b: weight feeds the existing HA2 loaded locomotion family, adds restrained forward lean and head counterbalance in unclaimed movement, and adds compression only for grounded feet through the existing bilateral reach constraint. Aiming, firing, casualty transport, explicit pose authoring and competing action owners retain their existing pose.
- HA13c: existing pack suspension scale and mount/cargo constraints remain authoritative; secondary motion adds a bounded start/stop envelope with zero relative motion on direct mounts. Tactical/replay and Lab flags default on.
- HA13d: mass parity, cache invalidation, action suppression, rigid mount and real-rig fixed contact/shot/seek tests.
- HA13e: matched light and heavy kit WebGL gait, start/stop and aim gallery, cumulative equipment mass and animation acceptance.

Limits: no added motor penalty or inferred weight from cosmetic-only garments. Mass uses the existing catalog/deployed kit, not an independent live ammunition weight model; the existing pack suspension already includes its cargo proxy. Existing weapon fit and retention inertia remain authoritative. Exact-head CI, gameplay camera review and device performance not yet established. Release after HA11/12.
