# Mechanical magnitude comparator

**[CONCEIVED]** This is a proposed non-destructive comparator for the Note G model. It uses a stepped wheel rim and a lever with a sliding pin. The [solver](../core/comparator.js) works without Three.js. The [geometry](../geometry/comparator.js) follows the same wheel angles, bail travel and retained lever angle.

## Watch one decision

Choose **Note G → Magnitude comparator → Next division test**. In the published single pass the first decisive pair is P[29] and J[13]. At offset 16 the upper two pairs have already agreed. The next pair reads 0 and 7. The tilted beam prevents subtraction and the divisor shifts one place. **Next I vs J** finds the next signed calculation that needs an order decision.

**Wheel feelers** follows the left wheel. **Balance beam** looks down on the slotted brass lever. Drag the short slider from 150° to 270°. The right pin drops clear, both sets of plungers return and the clamped pointer stays tilted. At 315° the clamp releases. A cog click advances to the next phase boundary. A cycle tests one position. An operation still completes one programme row.

## How the decision works

Place zero is the least significant wheel. I and J have 16 places each. P has 32, split across two stacks. For division the actual locked decade position determines which J wheel meets a given P place. Empty positions at either end meet a fixed zero stop. In a signed subtraction, the two unshifted magnitudes are tested before choosing which one to put in the accumulator first.

1. A ten-sided stepped collar rotates with each of the 64 figure wheels. A settled wheel presents one flat at a distance of 11.10 to 12.45 mm from its centre. Adjacent flats differ by 0.15 mm. At rest the plunger tip stands 13.4 mm from the centre.
2. The three left-hand slides share a crossbar. Only one aligns with a feeler at a time. The other two park in the gap below their stacks. J has a separate bail. Each shoe first takes up 0.6 mm of clearance before pushing its plunger onto the flat.
3. The left bail carries the beam pivot. The right bail carries a retractable pin in a slot 12 mm from that pivot. A larger digit allows less travel. The difference tilts the beam. At a 32 mm measuring station, one digit separates adjacent indications by 0.4 mm. The central detent accepts readings within 0.2 mm of zero.
4. The shaft holds the beam, releases the pin and withdraws the feelers. Only the retained indication can select the next action. Equal pairs continue downward. Equality at the last place requests one subtraction, subject to the quotient nine stop. A smaller remainder ends the trial for that decade. A jammed reading stops execution. A missing slide or shoe lets the beam tilt too far or not at all, and the division takes the wrong branch. Without the clamp the beam swings back level as the feelers leave, and every pair looks equal.

| Shaft phase | Action |
| --- | --- |
| 0–90° | Move the shoes with both bails retracted |
| 90–150° | Press the selected feelers onto the settled cams |
| 150–180° | Close the clamp and retain the angle |
| 180–210° | Drop the J pin out of its slot |
| 210–270° | Return the feelers and sample the held indication |
| 262–326° | Rewind a finished scan and release the clamp at 275–290° |
| 290–330° | Centre the beam and reseat the pin |

## Programme timing

The [comparison scan](../core/machine.js#L17) stops at the first unequal pair. A single order decision can require up to 32 shaft turns. The cycles below count arithmetic comparisons, including matching leading zeros. The separate [product width checks](reset.md) add 24 comparator turns for a single pass and 48 for bootstrap. They are included in the [whole-programme totals](progress.md#evidence-and-restart-instructions).

| Programme with operation 24 negated | P vs shifted J decisions | I vs J decisions | Comparison cycles |
| --- | ---: | ---: | ---: |
| Single pass, published | 388 | 13 | 4,538 |
| Single pass, corrected | 456 | 14 | 5,322 |
| Bootstrap, published | 804 | 32 | 9,439 |
| Bootstrap, corrected | 970 | 32 | 11,517 |

## Verification

Run `node --test test/comparator.test.js` for the decision, timing, fault and replay tests. All 100 single-place pairs and every P position at all 17 offsets are exercised. The independent reference for the shifted test lives in the test file. A separate division test checks the transition from equality to subtraction, count, a fresh comparison and shift.

Run `npm run audit:comparator` for the [assembled sweep](../audit/comparator.js). Run `npm run audit:integrated` for all eighteen subsystems.

| Check | Recorded coverage |
| --- | ---: |
| Comparator parts | 321 |
| Full turns at 0.5° | 5 |
| Additional positions sampled at 180° | 560 |
| Total inspected poses | 4,165 |
| Plunger contact registrations | 1,937 |
| Minimum withdrawn tip gap to the rotating envelope | 0.309 mm |

The full turns exercise both extremes of tilt, transfer between P banks, equal lands, a zero stop and a one-digit difference. The 560 additional readings cover 32 places × 17 offsets plus all 16 unshifted I/J pairs. The inspection uses rendered element transforms and collar vertices, checks the pin against both faces of the slot and checks the clamp and return. The separate Mill sweep tests moving hardware against the parked comparator.

The first integrated run found the upper crosshead spine crossing a stationary lower P plunger at 8.165° of a Mill stroke. The spine moved 40 mm to the left and the upper bars and drive connection were extended to meet it. [Mill inspection](../audit/mill.js) now checks those joints.

## Boundaries

The selector position, cam stops, bail travel, beam geometry, retention and withdrawal constrain each decision. The [reader camshaft](heads.md) now drives the winding drums, bails, pin fork and clamp. Row selection, internal gearing and the centring return remain idealised. The [programme barrel](barrel.md) starts the scan and holds its track until the comparator releases it. The [counter heads](counters.md) now test the multiplier, divisor and quotient. The [rear probes and zero fingers](finish.md) handle sign selection, rounding and the accumulator zero test. The [end catches](reset.md) retain overflows. The [crank control train](train.md) operates their strikers and keepers. Physical programme branching remains open. The tests measure sampled interference and contacts. They do not establish continuous clearance, dynamic loads or manufacturing tolerances.
