# Variable-card reader

**[CONCEIVED]** The [headless reader](../core/variable.js) and [installed hardware](../geometry/variable.js) use one hole pattern for each variable card. The grid, timing and dimensions are proposals for the exhibit. They make the experiment repeatable without claiming to reproduce a surviving Babbage reader.

## Try Operation 4

1. In **Note G**, choose **Published** and the **Variable card** view. Press **Read card 04**. At 270° the readout should show **V5 C / V4 C → V11**. The view removes the reader head to expose the paper.
2. Switch to **Sensing pins** at the same angle. In this cutaway the guides are translucent and only the first 18 of 120 sensing pins are shown. The two larger locating pins engage the top of the card. A red tail indicates that a sensing pin passed through a hole.
3. Scrub back to 180°. The prism has stopped and the detent is still clear. At 210° both locating pins are seated. By 255° the paper has arrested the unpunched positions. The spring compression differs between open and closed positions. At 270° the latches capture that difference.
4. Choose **Withdraw**. The press goes back at 330° and a catch keeps the pins in the card. Switch to **Address feelers** and press **Feel pins** to see the word for V5 being read from them.
5. Choose **Corrected** and read again. Only the low bits of the two source columns exchange places. The reader selects **V4 C / V5 C → V11**. With the single-pass inputs, this changes the first division from 9 ÷ 7 to 7 ÷ 9.

**Card prisms** shows all three trains with the full variable head in place. The card and pin controls seek Operation 4. Other variable cards can be inspected by skipping to their operation and moving the phase slider within the index stroke.

## How the holes work

The paper is 50.8 × 30.8 × 0.30 mm. Two registration holes sit at X = ±22.8 mm and Y = 11 mm relative to the card centre. The upper square prism has four perforated faces. The reading plane is centred at X = 291 mm and Y = 134 mm in the engine.

The six holes in a column carry weights 1, 2, 4, 8, 16 and 32 from top to bottom. There are twenty columns on a 2.4 mm pitch. The row pitch is 3.45 mm.

| Columns | Meaning |
| --- | --- |
| 1 | Blank. The [address feelers](address.md) rest beside this column. |
| 2 and 3 | First and second source addresses. The bottom bit means restore (R) when punched and clear (C) when blank. |
| 4 through 15 | Up to twelve ordered destinations. The bottom bit retains the accumulator for another copy. Unused trailing columns are blank. |
| 16 through 18 | Blank. |
| 19 and 20 | Eight control holes for the [supervising barrel](supervisor.md) and the [loop gear](backing.md). |

Only the 91 places which a card can use have a pin. No pin reads the number of the card, because nothing in the engine would act on it.

Each sheet is punched once, before the run. Codes 25 and 26 stand for the two [moving addresses](address.md#the-two-moving-addresses). A 0.36 mm radius feeler can enter a 0.76 mm radius hole. Solid paper stops the pin after 7.87 mm of travel. A through pin travels 11.30 mm into the relieved prism. The shoulder of a stopped pin compresses its spring by an additional 3.43 mm. The pins stay at these two depths until the next card is due. The [Store selector](address.md) feels them one word at a time, so nothing translates them into a column number.

The punch refuses a deck with a duplicate destination, an empty destination or an address outside the active Store. A damaged punch can still encode a different valid address. The selector would then choose that column. The tests exercise this by blocking the low bit of V5, giving V4.

## Timing and interlocks

| Shaft phase | Action |
| --- | --- |
| 0–45° | Take the pins off their catch and withdraw them from the previous sheet |
| 45–60° | Withdraw the locating pins and prove clearance |
| 60–180° | Advance or back the prism with both sets of pins clear |
| 180–210° | Seat both locating pins in the registration holes |
| 210–255° | Advance the spring bed and sensing bank |
| 255–285° | Hold |
| 285–330° | Return the press while the catch holds the pins in the card |
| 330–360° | Leave the pins ready for the address feelers |

A stuck pin catches the extraction plate and stops the stroke. A misregistered card cannot admit the detent.

## If a part is missing

Nothing asks whether the parts are there. The other parts stand where they would stand without it.

- **A pin without its spring** stays where the extraction plate left it. The Store then takes the hole for paper and opens another column.
- **Without the prism, or with a link of the chain gone,** there is no paper in front of the pins. All of them pass.
- **Without the front guide** the pins sag and miss their holes.
- **Without the extraction plate** the springs push every pin right out, and the next card cannot turn.
- **Without the crosshead** the locating pins never stand in the card, and the press finds it unregistered.

## Verification

Run `node --test test/variable.test.js`, `npm run audit:variable` or `npm run audit:integrated`. The [reader sweep](../audit/variable.js) covers all 120 card strokes of the published bootstrap and one additional corrected Operation 4. Both Operation 4 patterns and the two backing moves from 23 to 13 and from 25 to 1 receive half-degree sampling. The other strokes use 22 event angles.

The 5,458 sampled poses give 654,960 individual pin inspections. At capture, 1,255 pins pass and 13,265 stop on the paper. The audit checks rendered hole centres and inscribed radii, pin travel, guide and spring seats, register and keeper clearance, both spindle journals, card pitch, card-to-prism and card-to-card clearance, and an installed envelope against neighbouring hardware. The assembled check includes the parts hidden in the inspection views. The hinge orbit is bounded separately during indexing.

## Remaining work

The [operation head](operation.md) now selects the arithmetic sequence. The [number press](number.md) sets the initial Store values in two turns per sheet. The [card camshaft](cards.md) moves the prism, press and detent, and the [Store selector](address.md) reads the pins. The sequencer still decides when to turn back. Eight visible links are reused as the longer deck advances. The audit samples the variable station and the existing assemblies. It cannot establish fabrication tolerances, real paper stiffness or tearing, spring loads, friction or continuous clearance throughout the machine.
