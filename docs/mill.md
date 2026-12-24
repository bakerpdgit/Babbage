# Mill arithmetic and anticipating carriage

## Inspect two strokes

In **Note G** choose **Single pass** and switch both operations to **Corrected**, then reset the machine.

1. Choose **Mill carriage → Next carriage**. Operation 11 pauses at 255°. Twelve keys hold the borrow sectors in engagement. Drag the short phase slider back to 210° to see the bridges before the lift. At 265° the wires are down. At 270° the bridges are clear. Advance to 315° and watch all twelve selected wheels step together.
2. Reset and choose **Product & remainder → Next relay**. During division in Operation 4, follow the copper link between the banks. Scrub through 210–240° to see the lower bank pass a lift to the first cage of the upper bank. **Next stroke** advances within the calculation.

## Motion and arithmetic

**[HISTORICAL]** The anticipating carriage uses warnings at a decimal crossing and lifting wires to select the wheels that must advance together. **[CONCEIVED]** The packaging, dimensions, crank and clutch arrangement, register widths, relay, follower geometry and timing here are our own choices.

The accumulator A has 16 decimal places. The product and remainder share a 32-place working axis P, drawn as two banks of 16. Position zero is the least significant place. The bridge out of position 15 drives the relay into position 16. A final lift beyond the most significant wheel raises a limit fault at 315°.

The [programme barrel](barrel.md) supplies a command to the [stroke dispatcher](../core/machine.js). The sensed signs, magnitude and decade determine the permitted path. The [decade selector](decade.md) matches the travelling keys to the fixed shoes by height. [mill.js](../core/mill.js) checks the locked stops against the requested stroke. Rack displacement determines the pinion angle, which determines the wheel movement. A digit needs one 36° step per 2π mm of travel. Direct ingress strokes draw I or J to zero and restore it on return. Positive strokes drive A on the return and negative strokes drive A on the draw.

Multiplication adds into P at successive offsets and counts down the multiplier. Division shifts the dividend into P with one extra guard place, subtracts the aligned divisor repeatedly and steps the selected quotient wheel. The [guard probe](finish.md) can release a one-tooth rounding stroke through the same carriage. The zero fingers test the settled magnitude before a five-tooth stroke can set the minus sign. The [counter heads](counters.md) test J for zero and Q for nine. A clamped reading is required for each repeat and the subsequent one-tooth count. The divisor scan tests J without authorising a count. A lost link does not stop a stroke. It leaves [a wrong figure](#when-a-link-is-missing) behind.

### One master revolution

| Shaft angle | Motion |
| --- | --- |
| 0–60° | Select the drive and seat the required clutches. |
| 60–105° | Draw up to nine pitches. Each row stops at its setting. |
| 105–120° | Change over the receiving clutch. |
| 120–165° | Return the drawbar and restore a directly coupled ingress. |
| 165–210° | Release the drive. Insert aligned bridges from 180°. |
| 210–240° | Raise the wires. A primary warning starts a lift. An inserted bridge passes an incoming lift onward. |
| 240–255° | Retain the selected keys and slide split sectors from 25 mm to 20 mm centres. |
| 255–270° | Lower wires by 265°, then withdraw bridges. |
| 270–315° | The common bail turns the engaged sectors one pitch. |
| 315–360° | Disengage sectors by 330°, reset warnings by 345° and return the bail by 358°. |

A pin on a 6.8 mm orbit trips the central roller midway between 9 and 0. The solver checks the swept crossing so a large playback step cannot skip it. The side rollers recognise a settled 9 for carry or 0 for borrow. An open 4 mm gap blocks a 2 mm lift. A retained key allows the wires to fall before wheel rotation.

Headless playback reuses local solutions at identical detents, indexed by phase, direction, stroke type, starting digit, stop and incoming lift. Continuous inspection and fault trials solve the poses directly. The tests compare both paths.

### When a link is missing

The table shows 99 + 1. The units wheel trips, the tens wheel passes the carry on and the hundreds wheel receives it.

| Missing | What happens | Result |
| --- | --- | ---: |
| Nothing | | 100 |
| Pin, warning or wire of the units | No lift starts | 90 |
| Lift bar or bail | No wire rises, or no sector turns | 90 |
| Pin, probe, bridge or wire of the tens | The lift stops at the tens | 0 |
| Key or sector of the hundreds | The lift arrives, but the wheel stays | 0 |
| Key or sector of the tens | The lift passes, but the tens wheel stays | 190 |

Without its relay a carry never leaves the lower bank of P. Without the upper drive, places 16 to 31 of P take no part in a stroke. A [test](../test/mill.test.js) works through these cases.

## Verification and limits

Run `node --test test/mill.test.js` for the focused tests and `npm run audit:mill` to regenerate `test-results/mill.json`. The [audit](../audit/mill.js) inspects the assembled Three.js transforms at 0.5° intervals, plus the exact pickup tooth crossings, across ten strokes. These exercise long carry and borrow chains, alternating selections, full draw and shifted inputs.

| Check | Recorded count |
| --- | ---: |
| Assembled poses | 7,370 |
| Split-sector mesh registrations | 38,664 |
| Pin and follower checks | 495,264 |
| Loaded bridge checks | 9,592 |
| Samples with full lift across the relay | 62 |

The audit checks potential overlaps involving Mill carriage parts against the assembled surroundings. It checks specific contacts and relative positions for keyed cranks, split gears, rollers, bridges, upper drive and relay. The [transfer audit](transmission.md) separately checks Store transfers with the carriage parked. These checks found no unresolved overlaps in the tested strokes. Sampling and conservative envelopes leave continuous surface clearance between samples unproven.

The [ingress pickup](pickup.md) couples the input drums to the travelling keys before a shifted stroke. The [magnitude comparator](comparator.md) supplies the order of the magnitudes and controls the division trials. The barrel decoder and its long-distance transmissions still use ideal constraints. Catches, bridge actuation and clutch grip use prescribed constraints. The model does not establish spring forces, torque margins, impact loads or manufacturing tolerances for the Mill.
