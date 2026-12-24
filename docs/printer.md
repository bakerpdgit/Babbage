# Printer

A card can now print the figure in the accumulator. The design is **[CONCEIVED]**. Babbage planned a printer for the Engine, and this one borrows only the idea that wheels set the types directly.

Choose **Printer** in the Note G view list. **Next line** stops at the impression. **Wind paper on** stops as the paper moves up.

## How a line is printed

1. **The racks carry the types.** Each of the 17 Store racks has ten types on its front face, a rack pitch apart. The print stroke reads the accumulator and restores it, but no other register receives the figure. Each rack therefore stops with its own digit in front of the platen. The sign rack has a blank and a minus. The decimal point is a fixed type between two racks.
2. **The carriage presses.** The racks stand still from 180° to 255°. One cam on the [card camshaft](cards.md) pulls a sheathed line at 184°, and the whole carriage slides 8 mm onto the types. It holds the platen, the paper and an inked cloth. A fixed anvil behind the racks takes the thrust.
3. **It winds its own paper on.** Two springs draw the carriage back from 226°. A pawl fixed to the frame meets a tooth of the platen's ratchet. The carriage must first draw back 1.8 mm, so that the types let go. The pawl then turns the platen by one tooth, which is one line of 8 mm. Cords from the platen turn the two spools, so fresh cloth moves in as well.
4. **The racks give the figure back.** From 255° they return, and the accumulator has its value again for the Store.

A number reads down the paper, and the lines follow each other from right to left. A line comes round to the front of the platen about four lines after it is printed.

## When does a card print?

The last control hole of a variable card is the print hole. Its pin draws a wire, which lets one finger of the [supervising barrel](supervisor.md) drop at the print flat. That flat's two studs push the rail of the printer and the port of the accumulator. Card 24 of Note G has the hole. In the editor, tick **Print the result**. Each line takes one turn, so the four Note G runs now need 7,756, 8,743, 14,728 and 17,302 turns.

## If a part is missing

Each of the 37 parts of the printer, and each part of its cam train, stops the engine or spoils the sheet.

| Lost part | What happens |
| --- | --- |
| Line, cloth, anvil or platen | Nothing is printed |
| One type bar | Its place stays blank |
| Decimal point | A gap where it should be |
| Pawl, ratchet or detent | The cloth does not move either, so later lines find no ink |
| Cord of the paper | Every line falls on the last one: `-00#.#############` |
| Carriage spring | The carriage sticks on the types and the racks jam |

## Checks

[`audit/printer.js`](../audit/printer.js) follows three print strokes, the turn after the first, and a read and a write past the resting printer. It measures the drawing itself: the types in front of the platen, the thickness of paper and cloth at the impression, the pawl on its tooth, and the fork, stop and sign wheel of the accumulator as it is read. [`test/printer.test.js`](../test/printer.test.js) removes every part in turn. The saved runs also check that the sheet holds exactly the results which the accumulator gave to the Store.

The first drawing had a flat pawl which cut into each tooth by up to 0.4 mm. It now has an edge with a relieved face, and the solver uses the same edge.

## Still simplified

- The rolls and spools are drawn at a constant size, however much paper they hold.
- The cords slip when their spool is full. Their grip is assumed.
- Ink, pressure and the wear of the types are not modelled.
