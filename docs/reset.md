# Mill end catches and register reset

**[CONCEIVED]** These are proposed mechanisms for this fixed-width engine. The [headless reset model](../core/reset.js) and [end catches](../core/limits.js) drive the [rendered parts](../geometry/reset.js). The machine runs without the renderer.

## Inspect a stroke

In **Note G** select **Register reset**, choose a bank and press **Next reset**. At 180° the wheels have reached their stops. Drag the shaft slider back to 60° and step by cog click. Shorter draws finish first. The readout gives the selected row, starting detent and current rack displacement in millimetres. P high is the second stack of the same 32-wheel register.

Select **End catches**, choose a trial and press **Run test**. The demonstration loads I and J in isolation and runs the ordinary Mill sequence. It pauses at 255° with the red keeper under the brass cap. Step through withdrawal or use **Turbo** to reach the stop. **Back to deck** restarts the current cards. The trials leave edits intact.

| Trial | Input | Cause of stop | Shaft angle |
| --- | --- | --- | ---: |
| Carry | 999.9999999999999 + 10⁻¹³ | Carry past the top of A | 315° |
| Product | 999 × 2 | Nonzero place above A's range, before copying P | 315° |
| Quotient | 1 ÷ 0.001 | A tenth subtraction would be necessary at the hundreds place | 315° |

## What stops the machine?

On A and the upper P stack the terminal wire rises 2 mm for a carry or borrow beyond the register. The lower P stack transfers into the upper one through the existing relay. A rounding stroke on A uses the same terminal wire as ordinary addition.

At 240° the cap must be high enough for a keeper to enter. It travels 2 mm by 255°. The wire can then fall away while the keeper supports the cap. Carriage finishes at 315° before the mechanical fault inhibits any further stroke. Lower places can therefore show a wrapped value. The programme cannot send it to the Store. Steam admission closes on the fault. Seeking back reconstructs the earlier mechanism and reproduces the trip.

Two additional limits use auxiliary strikers.

- **Product width.** P has 26 fractional places. Its places 13–28 fit in A. Before output, the comparator probes places 31, 30 and 29 in order against the vacant J stop. A positive tilt raises the P cap.
- **Quotient.** After a successful remainder comparison, the Q counter tests the chosen wheel. A retained nine raises the A cap. This prevents another subtraction from changing the remainder. A nine on its own is legal when no further subtraction is required.

Both strikers stop the machine at 315° after sensing and before any further arithmetic. See the [limit feelers](spacers.md#the-two-limits). Without the cap, the keeper or their line the valve stays open and the engine runs past its limit.

## How a register clears

> **If a stop is missing:** a wheel without its pin or blade does not stop at zero. Its rack goes on for the full nine pitches, so the wheel ends one place past its old figure. A wheel whose clutch or fork is missing keeps the figure. Nothing notices until that figure is used.

A reset is a destructive read with the receiving clutch open. Every selected row has a rack, pinion and eccentric pin. Initial wheel angle and the blade face determine travel to first contact. Once a pin meets its blade, its shoe slips against the moving drawbar. The wheel detents are advanced from that displacement. A negative sign travels five pitches to its positive detent.

| Shaft phase | Motion |
| --- | --- |
| 0–60° | Seat the cam spacer, insert the zero comb and seat the source clutch |
| 60–180° | Draw up to nine pitches, stopping each wheel independently |
| 180–210° | Open the clutch while holding the stops in position |
| 210–255° | Withdraw the comb and hold the wheels at zero |
| 255–315° | Return the unloaded racks to their home jaws |
| 315–360° | Relock and release the drive |

I and J reset after each operation. P resets after multiplication or division, Q after division. V6, V7 and V11 reset at the end of operation 25. The final destructive transfer empties A. A scheduled bank receives a full stroke even when all its digits are already zero.

I, J and the Store reuse their transfer catches. P draws two banks of sixteen in parallel. Q uses the counter's seventeen existing pins, including its guard place. These pins are clocked one pitch ahead, so the Q blade has its own offset and reach. The two starting modes use 97 and 230 reset turns respectively. Product width adds 24 turns for a single pass and 48 for bootstrap.

## Verification

Run `node --test test/reset.test.js` for the [register and trip tests](../test/reset.test.js). They include both signs, carry and borrow past both banks, disconnected parts, loss of a latch, a support check at full draw, displaced parts, mid-stroke replay and recovery after a fault.

Run `npm run audit:reset` for the [installed mechanism sweep](../audit/reset.js). Run `npm run audit:integrated` for [all eighteen reports](rigging.md#recorded-coverage).

| Check | Coverage |
| --- | ---: |
| Additional installed parts | 155 |
| Assembled poses | 5,404 |
| Pin and blade contact observations during dwell | 5,165 |
| Retained catch observations | 304 |
| Reset routes | 7 |
| Limit trips | 4 |

J, V6, P and Q use half-degree samples plus stroke events. I, V7 and V11 use the event stops. The four limit sweeps cover terminal carries on A and P and both auxiliary trips. Checks use instance transforms for pin orbits, blade faces, rack travel, pinion rotation, clutch positions, the keeper, stem, cap, supporting wire and striker. The transmission audit checks existing transfer geometry. Other sweeps exercise the neighbours while the reset mechanism is parked.

The first loaded pickup run found up to 0.01 mm of overlap between the Q guide and the last pushrod. Moving the entire guide towards Q fouled the cylinder below. Shortening the tongues and reducing the guide depth from 0.70 to 0.30 mm leaves 0.34 mm between its rear edge and the pushrod lane. The [pickup audit](../audit/pickup.js) checks all sixteen lanes independently of the current draw.

## Boundaries

The [crank control train](train.md) now supplies the reset combs, keeper and striker motions and the closing stroke of a separate steam stop. Q has a rigid post with links above its pins. The sequencer still selects the bank and closing profile. Sampling detents, cable forces and frictional slip remain idealised. A [spring pin](rear.md) holds the valve during manual barring. Braking distance remains unmodelled.

These are sampled clearance and registration checks. They do not certify continuous clearance, guide stiffness, trip forces, inertia, tolerances or suitability for fabrication.
