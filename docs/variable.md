# Variable-card reader

**[CONCEIVED]** The [headless reader](../core/variable.js) and [installed hardware](../geometry/variable.js) use one hole pattern for each variable card. The grid, timing and dimensions are proposals for the exhibit. They make the experiment repeatable without claiming to reproduce a surviving Babbage reader.

## Try Operation 4

1. In **Note G**, choose **Published** and the **Variable card** view. Press **Read card 04**. At 270° the readout should show **V5 C / V4 C → V11**. The view removes the reader head to expose the paper.
2. Switch to **Sensing pins** at the same angle. In this cutaway the guides are translucent and only the first 18 of 120 sensing pins are shown. The two larger locating pins engage the top of the card. A red tail indicates that a sensing pin passed through a hole.
3. Scrub back to 180°. The prism has stopped and the detent is still clear. At 210° both locating pins are seated. By 255° the paper has arrested the unpunched positions. The spring compression differs between open and closed positions. At 270° the latches capture that difference.
4. Choose **Withdraw**. The collars return to the extraction plate at 330°. The registration pins stay in place and the latched routing survives. Step to the first transfer to see V5 selected for I.
5. Choose **Corrected** and read again. Only the low bits of the two source columns exchange places. The reader selects **V4 C / V5 C → V11**. With the single-pass inputs, this changes the first division from 9 ÷ 7 to 7 ÷ 9.

**Card prisms** shows all three trains with the full variable head in place. The card and pin controls seek Operation 4. Other variable cards can be inspected by skipping to their operation and moving the phase slider within the index stroke.

## How the holes work

The paper is 50.8 × 30.8 × 0.30 mm. Two registration holes sit at X = ±22.8 mm and Y = 11 mm relative to the card centre. The upper square prism has four perforated faces. The reading plane is centred at X = 291 mm and Y = 134 mm in the engine.

The six holes in a column carry weights 1, 2, 4, 8, 16 and 32 from top to bottom. There are twenty columns on a 2.4 mm pitch. The row pitch is 3.45 mm.

| Columns | Meaning |
| --- | --- |
| 1 | Operation number. A mismatch with the expected station arrests the reader. |
| 2 and 3 | First and second source addresses. The bottom bit means restore (R) when punched and clear (C) when blank. |
| 4 through 20 | Up to seventeen ordered destinations. The bottom bit retains the accumulator for another copy. Unused trailing columns must be blank. |

The card editor punches a sheet once the current addresses are resolved. A 0.36 mm radius feeler can enter a 0.76 mm radius hole. Solid paper stops the pin after 7.87 mm of travel. A through pin travels 11.30 mm into the relieved prism. The shoulder of a stopped pin compresses its spring by an additional 3.43 mm. The latch tests the midpoint of the two throws. The [programme](../core/machine.js) obtains both source addresses, both restore flags and the ordered destinations from those retained readings.

No duplicate destination, empty destination, address outside the active Store or missing continuation is accepted. A damaged punch can still encode a different valid address. The reader would then select that column. The tests exercise this by blocking the low bit of V5, giving V4.

## Timing and interlocks

| Shaft phase | Action |
| --- | --- |
| 0–30° | Hold the previous sheet in register with the bank retracted |
| 30–55° | Withdraw the locating pins and prove clearance |
| 60–180° | Advance or back the prism with both sets of pins clear |
| 180–210° | Seat both locating pins in the registration holes |
| 210–255° | Advance the spring bed and sensing bank |
| 255–285° | Hold for reading and capture at 270° |
| 285–330° | Extract the sensing pins by their collars |
| 330–360° | Verify the held selection and release the next Store transfer |

The two side keepers travel with the extraction plate. Their available clearance is the locating-pin travel less the carriage travel. Advancing the bank blocks withdrawal of the detent. A stuck pin catches the extraction plate and stops the stroke. A misregistered card cannot admit the detent. A missing pin, spring, guide or latch stops before the Store moves.

## Verification

Run `node --test test/variable.test.js`, `npm run audit:variable` or `npm run audit:integrated`. The [reader sweep](../audit/variable.js) covers all 84 variable strokes of the published bootstrap and one additional corrected Operation 4. Both Operation 4 patterns and the two backing moves from 23 to 13 and from 25 to 1 receive half-degree sampling. The other strokes use 22 event angles.

The 4,666 sampled poses give 559,920 individual pin inspections. At capture, 842 pins pass and 9,358 stop on the paper. The audit checks rendered hole centres and inscribed radii, pin travel, guide and spring seats, register and keeper clearance, both spindle journals, card pitch, card-to-prism and card-to-card clearance, and an installed envelope against neighbouring hardware. The assembled check includes the parts hidden in the inspection views. The hinge orbit is bounded separately during indexing.

## Remaining work

The [operation head](operation.md) now selects the arithmetic sequence. The [number press](number.md) sets the initial Store values in two turns per sheet. The sequencer resolves repeated addresses and requests prism motion. It also supplies the timing of the common press and detent. The pin latches and downstream decoding are ideal constraints. The latch-to-Store levers, barrel drive and backing controls are still to be built. Eight visible links are reused as the longer deck advances. The audit samples the variable station and the existing assemblies. It cannot establish fabrication tolerances, real paper stiffness or tearing, spring loads, friction or continuous clearance throughout the machine.
