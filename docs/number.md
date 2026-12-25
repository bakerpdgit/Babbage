# Number-card reader and Store setting

**[CONCEIVED]** The third reader sets initial values in the Store. It shares the [variable reader's press and detent](variable.md) and adds square pin heads, a lifting rail and nineteen weighted slides. Its layout, dimensions, coding and timing are exhibit designs.

## Follow one sheet

1. Choose **Note G → Number card → Read V22** in single-pass mode. In bootstrap the example is V3. The first turn pauses at 330° with the slides seated.
2. Read the two address columns from left to right. On V22 both holes are at row 2. In the ± column a hole at 0 means plus, and no hole means minus. The next three columns are hundreds, tens and units. The red rule separates them from thirteen fractional digits. Every other field has one hole, including one for a zero. Only a nine is left whole.
3. Switch to **Number stops**. Scrub from 210° to 255° to see the press advance. Each red square head belongs to a pin that passed through the paper. From 255° to 330° the rail descends. The brass weights stop at different heights as their slides land on the square heads.
4. Choose **Set wheels**. The second turn pauses at 180° with the receiver still seated. The number read on V22 is −0.0333333333333. Scrub back to watch the wheels advance, or forward through 210–315° to see the stops lift, the pins clear and the racks return. **Next number** selects the following sheet.
5. **Card prisms** shows all three installed heads. The paper view hides the press. The stops view lifts the front guide and hides neighbouring sheets.

Changing the operand order on Operation 4 affects the [variable card](variable.md). The starting numbers stay the same. Single pass uses six sheets for V1, V2, V3 and V21–V23. Bootstrap uses only the first three, starting V3 at 1.

## How a number reaches a wheel

The [number deck](../core/number.js) punches 157 possible positions. The last card of a deck has one more hole, which tells the [supervising barrel](supervisor.md) that no other number follows. The tens field of the address has three positions, the sign field one, and the other seventeen fields nine each. The same map cuts the [paper](../geometry/variable.js) and determines how far each feeler can travel. Captions are for inspection only.

A stopped pin travels 7.87 mm. A passing pin travels 11.30 mm. Only a passing pin can bring its square head into the path of a [weighted slide](../geometry/number.js). Each slide moves beside its pin stems. Its lower face begins 1 mm above the top of a row-zero head. The drop to a head in row d is 1 + 2d mm. A slide which meets no head comes to rest with a shoulder on the guide bar. On a figure this happens after 19 mm, which reads as nine. On the sign it happens after 11 mm, which reads as minus. So neither of these needs a hole or a pin. The two address drops select a Store station. The sixteen magnitude drops limit the corresponding slides of the [shared transfer drive](../core/transfer-drive.js). The gearing converts each 2 mm step after the initial clearance into one rack pitch. The minus stop limits the seventeenth rack to five teeth, half a revolution. A zero magnitude leaves the sign positive.

The [machine](../core/machine.js) holds the press down while the number is transferred. The receiver clutch engages without a source wheel. Rack motion turns the pinions and advances digit detents.

A lost part shows itself in the number. A pin which is missing, or has lost its spring, leaves its slide without a head to land on. The slide then falls to its shoulder, so the figure becomes a nine or the plus a minus. When the slide itself is gone, its rack runs on to the end, which is nine too. A lost figure of the address opens a different Store column, or none. Without the rail all the slides are down before the pins arrive, and stop them.

 The isolated overflow trials still set I and J directly for servicing.

| Shaft phase | First turn | Second turn |
| --- | --- | --- |
| 0–60° | Prove the press clear and release the detent | Seat the selected receiver |
| 60–180° | Advance one card | Drive the seventeen racks against the stops |
| 180–210° | Register the sheet | Release the receiver |
| 210–255° | Press the feelers | Lift every slide clear of the heads |
| 255–300° | Lower the rail | Withdraw pins and begin the uncoupled rack return |
| 300–330° | Finish seating the stops | Finish returning the racks at 315° |
| 330–360° | Prove the selection and keep it held | Verify clearance for the next sheet |

Each sheet adds one shaft turn to the former direct loading sequence. The decks add six turns to single pass and three to bootstrap.

## Verification

Run `node --test test/number.test.js`, `npm run audit:number` or `npm run audit:integrated`. The [number tests](../test/number.test.js) replace the perforations on a sheet for V1 and check that V24 receives −987.6543210987654. They exercise every Store address, all ten digits at every place, missing and doubled punches, misregistration, lost parts, trapped feelers, disturbed contacts and replay.

The [installed sweep](../audit/number.js) covers the six single-pass reads, three bootstrap reads and one extra setting for each of the seventeen Store columns. The six single-pass sheets and the first full-travel test use half-degree sampling plus event angles. The others use stroke events. The sweep checks 11,261 poses, 2,060,763 pin positions and 213,959 slide positions. At 286 of these poses it also checks the rendered Store transmission against its home geometry. The run-up flag pivot moved 10 mm outboard and the flag swings away from the number chain to clear its path.

The three readers now supply numerical and arithmetic choices. The [card camshaft](cards.md) moves the press and rail. Wires take the address slides to the [Store selector](address.md) and the other seventeen to [digit stops](address.md#number-cards) in the path of the Store racks. Slides falling under their own weight remain an ideal constraint. These checks sample motion and nominal contact. They cannot establish continuous clearance, required forces, tolerance stacks, paper stiffness or wear.
