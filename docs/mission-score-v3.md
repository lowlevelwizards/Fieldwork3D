# Operation scoring v3 — terminal assessment

One ledger for Dispatch, Operations and Quick Play. Historical score/grade and
funding receipts stay unchanged; existing v1/v2 APIs remain available for
historical fixtures. New Records retain the exact point ledger, rather than
attempting to reconstruct actions from older replay data.

## Audit

The prior live v2 normalized the weighted score across applicable categories.
Resolution weight 30 (success=1, incomplete objective=.65, organized
withdrawal=.4, failure=0; critical captive ×.70, deceased ×.25), civilian
safety 25 (base .85 plus .15 × protected fraction, less .22 per attributable
injury, .55 per incapacitation, .06 per near miss), scene custody 20
(base .95 without surrender opportunities, otherwise fraction secured; less
.22 per unresolved threat capped .8, .2 per pre-support death, .35 per
restrained-subject impact capped .7), squad welfare 15 (per squad-size
fraction, casualty 1.15, light/heavy wound .45, evacuation offsets .20),
and evidence/time 10 (mean of time, recovered-intel, secured-weapon and
prompt-care fractions when present). Categorization, normalization, rounding
and overlapping outcome caps obscured the actual score cost. A four-member
clean detachment scored 93; a new wound could still score 93. A recovered
casualty and a deceased operator could both score 89. A larger squad incurred a
smaller proportional welfare deduction for the exact same individual loss.

The old grade thresholds and career reward mapping already provide a sensible
separation of strong/weak results. Changing those retroactively would invalidate
receipts and progression schedules, so the new ledger makes the existing
mapping meaningful instead.

## New points

| Terminal outcome | Points |
|---|---:|
| Completed objective and mission | +55 |
| Objective secured, operation incomplete | +30 instead |
| Organized withdrawal with incomplete objective | +20 instead |
| Failed operation with incomplete objective | 0 instead |
| Squad welfare baseline | +23 |
| Civilian safety & conduct baseline | +12 |
| New light wound, per recovered mobile operator | −3 |
| New heavy wound, per recovered mobile operator | −6 |
| Incapacitated operator evacuated / in support care | −8 |
| Operator missing / unrecovered casualty | −18 |
| Confirmed deceased operator | −24 |
| Captive critical / deceased | −12 / −36 |
| Rescue person injured / incapacitated / deceased | −5 / −12 / −36 |
| Attributable civilian injury / incapacitation | −12 / −35 each |
| Attributable civilian exposure | −1 each, max −5 |
| Restrained-person harm (recorded distinct incident) | −40 each |
| Unsecured surrender at on-site handover | −3 each, max −9 |
| Unresolved threat at on-site handover | −10 each, max −30 |
| Death before support care | −12 each, max −24 |
| Optional intelligence actually recovered | +3 each, max +6 |
| Unique suspect-origin equipment secured | +1 each, max +2 |
| Incidental suspect restrained, not extracted | +1 each, max +3 |
| Incidental living suspect physically extracted | +2 each, max +4 |
| Additional living civilian recovered | +2 each, max +3 |
| Authored optional priority departure, all squad returned safely and no new wounds/conduct harm | +3 |

Optional commendations share a total +10 cap; the primary capture/rescue target
is not counted as an incidental recovery. Squad health outcomes are exclusive,
not cumulative: no additional wound/medical-treatment credit for a casualty,
and no point farming by repeatedly treating/restraint/re-releasing the same
person or placing/retrieving the same item. Safe withdrawal is intentionally
worth something even without completing the mission but should never match a
successful result. Timeliness, ammunition expenditure, firing accuracy and
suspect deaths are recorded as descriptive facts; no generic speed penalty,
no reward for killing. A future authored deadline can be part of the objective
itself; Dispatch incident response-day rules remain in the career layer. A
blanket property damage deduction would misclassify authorized entry, environmental
destruction and opponent damage without reliable ownership, so none is invented.

Score limits: unsuccessful non-withdrawal ≤54; organized withdrawal ≤69;
wounds or civilian exposure, unresolved custody/security ≤96; recovered
casualty, critical captive, incapacitated rescue person, incomplete security
≤89; team member deceased or left behind ≤79; at least half the deployed team
down ≤69; squad-attributed civilian incapacitation, restrained-person harm or
deceased designated captive/rescue person ≤54. Floor 0, upper bound 100.
Every applied limit appears as a signed ledger row.

| Four-member example | Prior v2 detachment | New v3 |
|---|---:|---:|
| Ordinary successful mission | 93 A | 90 A |
| One new light wound, no optional credit | 93 A | 87 B |
| One casualty recovered alive | 89 B | 82 B |
| One operator confirmed deceased | 89 B | 66 D |
| Two optional intelligence items recovered | 96 A | 96 A |
| Two intel items and two additional living suspects recovered | 99 S | 100 S |
| One attributable civilian incapacitation | 54 F | 54 F |
| Complete squad withdraws, objective unresolved | 69 D | 55 D |

## Career consequences (unchanged for save compatibility)

| Grade | Score | Operations completion funding (% base) | Dispatch grade bonus (CR) | Standing | Merit/authorization |
|---|---|---:|---:|---:|---:|
| S | 97–100 | 125 | 90 | +5 | +12 |
| A | 90–96 | 110 | 75 | +4 | +10 |
| B | 80–89 | 100 | 50 | +2 | +7 |
| C | 70–79 | 80 | 30 | 0 | +4 |
| D | 55–69 | 55 | 10 | −3 | −2 |
| F | 0–54 | 25 | 0 | −7 | −6 |

Operations unsuccessful missions do not earn completion funding; verified
withdrawal with an evacuated casualty or extracted evidence can earn
20% or 10% recovery support respectively. Serious attributable harm suspends
advancement, −16 standing / −12 merit, and prevents bonuses. Dispatch base
allocation depends on band and response pressure; overhead depends on roster,
and serious harm grants no bonus. Its separate conduct evidence provides a
diagnostic review rather than a competing grade. Quick Play has no career
funding. Operations catalog qualification remains at most one reward per
verified successful operation. Dispatch can authorize up to two qualifying
unlocks on a score of at least 85, subject to existing career requirements.
