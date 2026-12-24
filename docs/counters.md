# Zero and nine sensing and the Mill counters

**[CONCEIVED]** The two heads, pin positions, clutch forks and pitch stop are a proposed mechanism for this exhibit. The [headless solver](../core/counter.js) constrains the strokes. The [installed hardware](../geometry/counter.js) follows the same displacements. The contacts are checked independently in the [assembly sweep](../audit/counter.js).

## What to watch

Choose **Note G** and reset the single pass. Each number in brackets is a wheel position, starting with zero at the bottom.

1. **Zero & nine → Next J test** stops at 180° on the first multiplication. J holds 4, so the first thirteen fractional places are empty. At J[0] a pin has stopped the zero feeler and the other slide has travelled 1.2 mm. Drag to 240°. Both probes withdraw. The clamp still holds the result. A zero skips the addition at this place.
2. **One-tooth stop → Next J count** finds J[13] with 4 on its band. The red bolt stops the first pickup dog at 14°. Switch to **Counter wheels** and scrub from 60° to 65°. J turns back from 4 to 3. There are four additions and four counts before this place tests zero.
3. **Counter wheels → Next Q count** finds a successful subtraction in operation 4. The return stroke advances Q by 36° between 120° and 125°. The wheel stops halfway at 122.5° for inspection. Q[0] accumulates the extra rounding digit. The first place above it is the least significant retained decimal.

The close views hide surrounding parts to expose the contact. The full assembly is visible in **Full engine**. The shortcuts follow ordinary calculation, skipping the preliminary divisor scan when searching for a countable place. A zero test, the arithmetic stroke and the count each occupy a separate shaft turn.

## Reading the pin

The J head approaches from the left and uses the existing zero-stop pin. The Q head approaches from the right. Its pins are installed one tooth forward and its two probe lanes are exchanged. This puts both test positions on the near side of each wheel. The initial left-side layout for Q intersected a moving pickup fan at 10°. Moving the Q guide and head across the axis cleared the path.

A pin of radius 0.65 mm revolves at 9.75 mm. For each rectangular tip the solver calculates the first intersection with that cylinder, taking account of tip width and limiting the free stroke. A stopped tip leaves its measuring slide at rest. An unobstructed tip pushes its slide 1.2 mm. The clamp captures both positions. Travel under 0.6 mm selects the corresponding stop. A pin on the far side of the same track cannot arrest a tip. The displayed slide displacements are ordered zero, then nine.

| Sensing phase | Motion |
| --- | --- |
| 0–90° | Move the retracted head to the chosen place |
| 90–150° | Approach the pin, taking up the shoulder clearance |
| 150–180° | Close the clamp and retain both slides |
| 180–240° | Retract the tips, then read the retained positions |
| 270–360° | Release, clear and park on a blocked stroke or divisor scan |

Multiplication uses the locked decade to select J. A zero ends that place. Otherwise the held setting permits one addition into P and one decrement on J. A fresh test follows every decrement.

Division first scans J from the highest place until a nonzero digit is found. Sixteen zero responses stop the operation before P is loaded. Each successful [comparison](comparator.md) then requests a Q reading at the locked decade. Nine blocks a tenth subtraction, leaving P and Q untouched. A permitted subtraction is followed by one Q increment and a fresh comparison. Reaching nine itself is legal.

If a feeler or its slide is missing, nothing holds it back or nothing moves. Zero and nine may then show together, which no digit can do, and the head cannot go home. Without the clamp the slides follow the feelers back and the reading is lost.

## Counting one tooth

The bolt rises by 1.5 mm with the pickup gate, before 10°. With both ingress clutches open, the first dog takes up the space between its datum and the bolt. Subtracting its 1.2 mm width leaves one rack pitch, 2π mm. The [pickup](pickup.md) retains that setting and the [selector](decade.md) routes it to one shoe. Without the bolt the dog goes on to its datum, and the rack passes the end of the counter. The bolt withdraws over 30–36°. J couples on the draw, Q on return. A fork bank on Q moves the clutch sleeves through 0.3 mm. The reading is spent. The clamp releases at 210–225°, the slides clear by 240° and the head parks by 334°.

## Verification

Run `node --test test/counter.test.js` for all ten digits at all 33 stations, including blocked strokes and attempted reuse. Other tests cover a zero divisor, 1 ÷ 0.001 overflowing three integer places, lost parts, a displaced pin, replay and the retained Q head beside a loaded pickup. A separate support check traces a contact path from each of the 169 counter parts to surrounding hardware at 56 poses. It uses contact envelopes and deliberately detaches the bolt to test detection. It cannot establish whether a joint will carry its load.

Run `npm run audit:counter` for `test-results/counter.json` or `npm run audit:integrated` for the [full set of reports](rigging.md#recorded-coverage). The dedicated sweep checks 35 tests and 33 counts in 3,236 assembled poses. It samples the longest head travel and corresponding count on each axis every 0.5° plus phase boundaries. Other places and the two blocked tests use event angles. The audit measures pin, tip, shoulder, clamp, bolt, key, shoe, wheel and clutch registration. The pickup sweep includes retained heads during arithmetic.

| Mode | Operation 4 | Sensing turns including divisor scans | J counts | Q counts |
| --- | --- | ---: | ---: | ---: |
| Single pass | Published | 889 | 471 | 269 |
| Single pass | Corrected | 957 | 471 | 337 |
| Bootstrap | Published | 1,319 | 497 | 515 |
| Bootstrap | Corrected | 1,485 | 497 | 681 |

The [programme totals](progress.md#evidence-and-restart-instructions) include all these turns. The [programme barrel](barrel.md) requests each test and acts on the latch. The [reader camshaft](heads.md) drives positioning, probing, clamping, withdrawal and release. Probe force, tape storage, pitch bolt and clutch actuation remain idealised. The return linkage to the barrel remains ideal. The sampled checks cannot establish continuous surface clearance, spring forces, real clutch grip or manufacturing tolerances.
