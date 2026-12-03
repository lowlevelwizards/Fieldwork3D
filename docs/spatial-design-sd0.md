# SD0 — spatial baseline and regression corpus

Baseline generator: main 7d609e83cab27022c4577753edae0f7fb439f251 (pre-SD).
SD0 is offline tooling only. No new production generation options, room fields,
geometry, rendering, encounter selection, saved-map migrations or balance changes.

## Scope and release stages
- SD0.1: baseline, corpus and measurement contract.
- SD0.2–4: ownership-aware role fragmentation, open/closed transitions, room
  proportions, fixture composition, existing workflow, mobility and quality audits.
- SD0.5–6: reproducible corpus, raw evidence and schematic floor plans, separate
  generation/audit durations.
- SD0.7: synthetic regressions, production smoke, CI evidence and full offline run.
- SD0.8: reconcile, verify, merge and confirm Pages build.

## Corpus
Use explicit archetype, seed and scale with otherwise normal generateSite defaults.
All 11 archetypes, small/medium/large, seeds 0–99 (3,300 cases). A local smoke uses seeds 0–2 (99 maps); the PR workflow runs the full
benchmark in eleven archetype shards.
First three cases per stratum form the stable visual witness set (99), with an
additional worst diagnostic witness per stratum. Export raw site and SVG for
inspection; SVG is a schematic not a gameplay screenshot. Keep exact raw
serialized site fingerprints separate from non-deterministic timings.
The full baseline is evidence, not a hard requirement that existing maps be
architecturally perfect; exceptions and gameplay errors are retained.

## Metrics
- Scope roles by structure AND unit. Count distinct physical zone IDs per role.
  Repeated kitchens in separate apartment units are not a fragmentation warning.
  Multiple same-role zones within one scope are candidates for review, not proof
  of invalidity (industrial processes and legitimate secondary kitchens exist).
- Count closed door transitions vs open passages, adjacent differently purposed
  rooms, door density, floor area and per-role fixture density. Geometry cells
  are not equivalent to physical rooms; report both cells and existing zones.
- Reuse auditSite for required fixture, ownership, workflow, operational routes,
  human journeys, mobility, sightline/ballistic and existing composite quality.
  No new tactical scoring or runtime authority. Surface props remain decorative.
- Flag missing workflows, fragmented kitchens and duplicate kitchen essentials,
  retain exact scope/room IDs; preserve existing diagnostic severities.
- Distinguish generation exceptions from existing gameplay errors and advisory
  architectural observations. Do not silently drop failed seeds.
- Record generation and audit time separately; summaries include median/p95/max.
  Timing is machine-dependent; no performance threshold until measured.
- Use same corpus and generator options in future SD releases. Keep historical
  snapshots and baseline artifacts immutable. Compare against archived reports,
  not a regenerated baseline on new main. A local smoke is not the full corpus.

## Commands
```sh
node --experimental-strip-types scripts/audit-sd0-spatial.mjs --samples 3
node --experimental-strip-types scripts/audit-sd0-spatial.mjs --samples 100 --out artifacts/sd0-full
node --experimental-strip-types scripts/audit-sd0-spatial.mjs --samples 100 --kind restaurant --scale medium --out artifacts/sd0-restaurant-medium
node --experimental-strip-types --test tests/sd0-spatial-baseline.test.mjs
```
PR workflow archives diagnostic evidence; manual workflow accepts a sample count
and shards by archetype. Retain downloaded full-run artifacts outside Actions
before expiration. Existing baseline problems are recorded, not repaired in SD0.
New generation failures or corrupted exports require investigation before SD1.
Full-run status and gameplay/visual human review must be reported separately
from implementation and merge status.
