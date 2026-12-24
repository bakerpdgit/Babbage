# Card camshaft

One shaft now indexes, locks, presses and withdraws all three card readers. Before this, the card prisms followed timing formulas and nothing drove them. The design is **[CONCEIVED]**. It fills a gap in the model and is not taken from a drawing by Babbage.

Choose **Card camshaft** in the Note G view list. **Index card 04** stops while a card is turning. **Press card 04** stops while the pins are being read.

## The chain of motion

1. A 1:1 spur pair on the crank extension turns a flexible shaft. It runs under the plinth and up the right-hand side to the card shaft.
2. The shaft carries 24 cut discs. Each pushes a sprung tappet down by up to 3 mm.
3. A sliding spacer sits between each tappet and its lever. Eight gate bars carry the spacers: one bar each for the card, number, load, address, transfer, restoring-read and judge strokes, and one for landing. Without its spacer, a tappet moves through empty space and the lever stays still.
4. Each slotted lever enlarges the movement and pushes a rod to a reader.
5. For indexing, the lever pulls a rack 12.5 mm. The rack turns a pinion by a quarter turn. A pawl and ratchet pass that to an axle, and a ladder chain turns the prism by one face.

| Train | Travel | Event angles |
| --- | ---: | --- |
| Index rack | 12.5 mm | 60–180° out, 215–330° back |
| Detent | 12.5 mm | 30–55° out, 180–210° back |
| Press | 11.3 mm | 210–255° in, 285–330° back |
| Latch release | 2.2 mm | 6–30° up, 255–270° back |
| Key reset | 2.8 mm | 30–45° out, 45–60° back |
| Number rail | 19.5 mm | Down 255–330°, up 120–180° |
| Plate bail, address stroke | 3.5 mm | 6–45° out, 225–255° back |
| Plate bail, number stroke | 3.5 mm | 6–45° out, 330–350° back |
| Feeler carriage step | 2.4 mm | 60–120° out, 285–330° back |
| Address feelers | 12.5 mm | 150–180° in, 285–330° out |
| Selector press | 3 mm | 30–60° down, 180–210° up |
| Selector press, restoring read | 3 mm | 30–60° down, 315–345° up |
| Digit-stop bank | 8.5 mm | 6–45° in, 180–210° out |
| Judge bar | 8 mm | 90–150° out, 300–350° back |
| Landing bar | 6 mm | 315–330° out, 335–350° back |

The variable press has a second lobe, 6–24° in and 27–45° out. It takes the load of the pins from their catch while a trip opens it, just before the card turns. Seven trains work the [Store selector](address.md) through sheathed wires. The last two work the [loop gear](backing.md).

The discs have a 32 mm base circle. That keeps the angle between every flank and its follower under 30°. On the first, smaller discs it reached 58°, steep enough to jam a sliding follower, and one disc also struck its own follower.

Three catches hold the number press, the number rail and the variable pins between strokes. Separate trip levers free them.

## Moving backwards

Two racks face each other across the card axle, so one lever stroke turns their pinions in opposite directions. The reversing bar slides both pinions by 1 mm. That engages one pawl with its ratchet and frees the other. The rocker of the [loop gear](backing.md) moves the bar.

The chain moves **one card per turn**, in either direction. Going from card 23 back to card 13 now takes ten passing turns, where the prism used to jump. This is why the programmes take slightly longer:

| Programme | Before | Stage 3 |
| --- | ---: | ---: |
| Single pass, published | 7,600 | 7,609 |
| Single pass, corrected | 8,587 | 8,596 |
| Bootstrap, published | 14,344 | 14,380 |
| Bootstrap, corrected | 16,918 | 16,954 |

V24 and every row of the trace are unchanged.

## If a part is missing

Taking out any disc, tappet, spacer, lever, rod, spring, rack, pawl, ratchet, chain, catch or gate bar stops the engine. The solver doesn't look for the missing name: the movement fails to arrive, and the card is out of register, still locked or not read. A spacer also cannot slide while its lever is held down.

## Checks

[`audit/card-drive.js`](../audit/card-drive.js) follows eight strokes: a number card, its load stroke, a card read forwards, a card passed backwards, an address, a read, a result and a judge stroke. It measures the pins, rods, cams and axles against the solver, and looks for overlaps between the drive's 1,065 solids and the 18,236 around them.

**A fault in this audit was found and fixed.** Its first version discarded the faces on the edge of each shared region, and it could not see one part buried inside another. It passed a drive with tilted axles, posts sunk into the plinth and two real collisions. The repaired audit also asks that every body rests on something, and the tests now displace parts to prove that it notices.

## Still decided in code

- The sequencer chooses which gate bar moves. Stage 6 replaces this. The [loop gear](backing.md) now shifts the reversing bar.
- Each button hangs from its lever by a pin between two stops. No separate guide holds it square to its spacer.
