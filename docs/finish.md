# Sign selection and guard-digit rounding

**[CONCEIVED]** This arrangement uses the existing transfer pins, crossbars and Mill carriage. The stepped collars, dimensions, stops and timing are proposals for the exhibit. The [headless mechanism](../core/finish.js) drives the [installed parts](../geometry/finish.js).

## Inspect a calculation

Choose **Note G** and reset the single pass. The short slider moves within a single shaft revolution.

- **Sign selector → Sign test** pauses after withdrawal at 270°. Scrub back to 180° to see both plungers at their stops. **Opposed signs** seeks the next pair that differs after allowing for subtraction.
- **Rounding guard → P guard** shows the discarded product place P[12]. **Q guard** shows Q[0] in division. The probes approach from the back. Read the selected digit in the panel, since the markings facing the camera depend on the viewing angle. Move from 180° to 270° to see the trip decision.
- **Output stops → Round up** shows the bottom crossbar against its stop at 65°. **Minus stop** shows the sign crossbar at 85°. Both return strokes begin at 120°.
- **Result sign → Zero test** shows one level of the sixteen-finger accumulator comb. Zoom out to see the stack. **Minus turn** stops with the minus sign facing forward at 145°. Scrub back to 120° to follow the half-turn.

## From contact to result

The rear probes read the flats opposite the [magnitude comparator](comparator.md). P[12] uses the comparator's existing collar. The I and J sign wheels and Q[0] have three additional collars. Each has ten flats with radii from 11.10 to 12.45 mm. With a 13.4 mm starting radius, a positive sign permits 1.55 mm of approach and a negative sign permits 2.30 mm. A guard of 4 permits 0.95 mm, while 5 permits 2.30 mm. The stop between the two groups lies at 1.625 mm. The smallest separation of a valid throw from the trip point is 0.075 mm.

| Shaft phase | Test action |
| --- | --- |
| 0–30° | Select the stationary wheels |
| 30–150° | Advance the feelers until arrested by the selected flats or pins |
| 150–180° | Clamp the slides |
| 180–270° | Withdraw the feelers and read the retained travel |
| 285–335° | Release spent settings and return slides |

The sign slides stay set through the calculation. Subtraction reverses the sense of J. Equal effective signs call for magnitude addition. Opposed signs call for a magnitude comparison and the sign of the larger operand. For multiplication and division a difference between the two slides requests a negative result.

The [Mill](mill.md) copies the retained magnitude to A. A guard reading beyond the trip releases one additional unit at the last retained place. The crossbar reaches the bolt after 2π mm of travel. The clutch transmits one tooth on return and the ordinary anticipating carriage propagates any carry. Applying the sign afterwards gives ties away from zero. The visitor's ten-place display rounding remains separate.

Sixteen fingers test A after all carries have settled. A pin at zero arrests its finger at 12.35 mm. Any other digit allows 13 mm of travel. All sixteen must be stopped for a zero result. This reading inhibits a negative zero and supplies the zero condition used by the loop sequencer. For a nonzero negative answer a second bolt limits the sign rack to five pitches. The sign wheel rotates by 180° while all digit racks remain at home.

A feeler which has lost its point runs right out. It reads a minus on a sign wheel and five or more on a guard wheel. A finger of the zero test without its pin asks for a minus on an empty accumulator.

## Verification

Run `node --test test/finish.test.js` for sign combinations, unequal and equal magnitudes, all ten guard positions on both axes, ties, rounding into units, zero detection, overflow, replay, mounting and fault injection. The tests include a displaced probe, a lost latch and lost feelers and stops.

Run `npm run audit:finish` for [the assembled sweep](../audit/finish.js) or `npm run audit:integrated` for [the full set of reports](rigging.md#recorded-coverage). The finish sweep checks 122 additional solids against installed neighbours. It measures the actual collar facets, shoulders, clamp positions, zero pins, stops and sign wheel registration. Six strokes use half-degree sampling plus the exact stroke events. The other sign and guard cases use five event poses each.

| Check | Recorded count |
| --- | ---: |
| Strokes | 27 |
| Poses | 4,463 |
| Rear probe contacts | 292 |
| Accumulator pin contacts | 915 |
| Stop registrations | 182 |

The first fit check found 1 mm of overlap under the parked sign bolt. Lowering its support and extending the guides cleared the stroke.

| Programme | Sign tests | Guard tests | Rounding strokes | Zero tests | Minus turns |
| --- | ---: | ---: | ---: | ---: | ---: |
| Single pass, published | 36 | 15 | 5 | 36 | 4 |
| Single pass, corrected | 36 | 15 | 4 | 36 | 4 |
| Bootstrap, published | 84 | 33 | 9 | 84 | 10 |
| Bootstrap, corrected | 84 | 33 | 7 | 84 | 10 |

## Model limits

The [rear camshaft](rear.md) drives approach, clamping, withdrawal and release. The [output linkages](outputs.md) connect the slides to the sign beam, opposed J tables, sixteen-toe decision bar and two cam-driven stops. The receiver internals, transmission losses and actuator forces remain idealised. The [programme barrel](barrel.md) starts each test and receives the latched decision through an ideal connection. The [end catches and reset combs](reset.md) now operate on the wheel state. The barrel runs from the rear shaft. Local actuator links and the backing drive remain open. The audit samples motion and checks selected contact surfaces. It does not establish continuous clearance, real spring forces, clutch grip or manufacturing tolerances.
