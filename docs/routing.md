# Mill clutch selection

**[CONCEIVED]** The [direction mechanism](../core/routing.js) links the retained sign and magnitude readings to the [clutch cam bank](../geometry/routing.js). The selector rods move the existing forks and clutch faces. All distances below are millimetres.

## Inspect one stroke

Choose **Note G → Mill clutches**. The controls seek forward from the current shaft position. Reset to start from the beginning.

- **Subtract on draw** pauses at 75°. The receiver engages before the outward rack stroke. In the published single pass, the first example uses J as the source. Press again to see I used after the comparator has exchanged the order.
- **Add on return** pauses at 135°. The receiving clutch is open during the outward stroke and engages for the return.
- Scrub through 105–120°. The rack is stationary while the clutch changes position. The panel identifies the driver, receiver, measured order when applicable, and receiver throw. Amber discs identify the coupled paths.
- **Drive clutch** and **Ingress selector** show the pack fork and shuttle at the other end of their controls. The complete engine view includes the signal cables and the selector rods.

## What chooses the direction?

Two takeoffs 46 mm apart follow the [sign beam](outputs.md). Their relative travel is 46 times the tangent of the beam tilt. The trip at 0.375 mm separates matching effective signs from opposed ones. Subtraction uses the reversed J table. The left indicator on the reduction case records opposition.

The other two takeoffs follow the [comparator](comparator.md) index and its moving scale. Subtracting their common translation leaves the in-plane displacement of the 32 mm arm. A three-position latch has thresholds at ±0.2 mm. The right indicator shows the lower, equal or higher setting. The latch moves from 210° to 235°, while the beam is clamped, and must agree with it after the feelers withdraw. It retains the reading while the pointer returns home.

| Retained condition | First stroke | Following action |
| --- | --- | --- |
| Effective signs match | I → A | Add J on return |
| Opposed, I larger or equal | I → A | Subtract J on draw |
| Opposed, J larger | J → A | Subtract I on draw |
| Remainder below shifted J | No subtraction | Move to the next decade |
| Remainder at least shifted J | Test Q for nine | If permitted, subtract J from P, then advance Q |

An equal place with lower places outstanding requests another comparison. Only equality at the last place can authorise a subtraction. A division latch belongs to its measured decade. A shifted setting blocks the drive. If a line, a tie or the datum of the balance is lost, the wrong train closes or two of them do. The result is then wrong, or two clutches meet. The [zero bar](outputs.md) still prevents a negative zero after cancellation.

## How power reaches the rods

Eight cams run on the existing reader shaft. I and J have source cams. Draw cams serve J, A and P. Return cams serve A, P and Q. A [sliding finger](spacers.md) bridges a disc and a spring-loaded plunger. The reduction case converts 1 mm of plunger travel into 0.30 mm at the selected rod. The two P rods move together. An outrigger reaches the Q selector below the top rail.

| Shaft angle | Action |
| --- | --- |
| 5–22° | The early bail lets the chosen fingers into the gaps, with the cams at base radius |
| 30–60° | Seat a direct source and any draw receiver |
| 60–105° | Draw to the individual stops |
| 105–120° | Release the draw receiver or seat the return receiver |
| 120–165° | Return the rack, restoring the direct source |
| 180–210° | Release the source and return receiver |
| 338–353° | The bail pushes the fingers out after the followers have returned |

The [pack fork and shuttle](rigging.md) hang on two [floating beams](keys.md#the-two-long-beams) of the Mill keys. The seated pack travel is ±1.4 mm. The shuttle travels 4.4 mm towards I and 2.5 mm towards J. The spindle dwells for the change. A count selects the pickup pack without selecting an ingress. The J counter counts down on draw. The Q counter advances on return.

## Verification

Run `node --test test/routing.test.js` to exercise the 100 digit pairs, both signs and operand orders, equality, lost controls, wrong-decade trials, altered clutch settings, replay and deliberate displacements. Run `npm run audit:routing` to regenerate `test-results/routing.json` or `npm run audit:integrated` for [all eighteen reports](rigging.md#recorded-coverage).

The sweep checks 147 additional parts in 6,890 poses across 66 cases. Seven strokes use half-degree sampling plus additional event angles. The other cases use 31 event angles each. Both extremes of the comparator arc are included. There were 3,200 observations of seated keys, including repeated positions during dwell.

The [inspection](../audit/routing.js) measures the pilot contacts, dog positions, actual cut profiles, cam phase, knife flanks, key and plunger seating, spring envelopes, cable ends, head travel and pack selection against installed neighbours. Seven positions per case also have a contact-path check. It bounds the full nine-pitch travel of the upper drive rack, bars and spine against the control lines. The first fine sweep caught the A line crossing the spine at 6°. Moving the run to X = −268 clears the entire excursion. A regression test restores the original interference.

## Remaining assumptions

Operation selection, the request for a shift or pickup, the number of decades and stroke sequencing still come from the programme. The selector case models the differential, dog retention, return linkage, one-way couplings and 5∶1 displacement reduction as ideal constraints. Sheaths carry lossless push-pull motion. Cable supports, friction, internal lever clearances and spring forces need further engineering. A contact path is a connectivity check only. The sampled collision results and the separate rack envelope do not establish continuous whole-machine clearance or suitability for fabrication.
