# Spacers of the Mill cams

The Mill's camshafts turn all the time. A disc moves something only when a spacer stands between it and its plunger. The spacers of the older shafts used to slide at fixed angles, and 53 discs had no spacer at all. Rails, springs and bails now move them. The design is **[CONCEIVED]**.

Choose **Reader camshaft** or **Probe camshaft** in the Note G view list to see them.

## Fingers, rails and bails

1. **A finger** is a spacer and a cam knife in one piece. It slides 2 mm along a rod. In one place it stands under its disc, in the other it stands in the gap beside it.
2. **A rail** joins the fingers that must move together. A spring pushes the rail in, if the [keys](keys.md) of the command let it pass.
3. **A bail** pushes all the rails of a bank out again, once in every turn. It has a cam of its own on the same shaft. While it holds the rails, the next command can drop.

There are 60 fingers on 19 rails: 38 on the [reader shaft](heads.md), 20 on the [rear shaft](rear.md) and two for the [stop bolts](outputs.md).

| Bail | Lets its rails in | Pushes them out | What it waits for |
| --- | --- | --- | --- |
| Early | 5–22° | 338–353° | The fence of the command rails |
| Late | 240–255° | 343–355° | The reading of the counter or of the magnitude beam |
| Probes | 5–22° | 338–353° | The fence of the command rails |
| Bolts | 273–285° | 210–222° of the next turn | The guard digit or the zero test |

The late rails end a scan and send the head of J home. The bolt rails arm a stop in one turn and use it in the next.

## The two limits

The [crank cams](train.md) have spacers of the same kind for two tests, the width of a product and a tenth subtraction.

- **A feeler for each test.** Each receiver carries a plate. The feeler of the width test goes in above its plate, and that of the quotient test below. If the plate is in the way, the feeler stops and its spacer stays up.
- **One bail for both.** A disc at Z 381 lets the feelers in at 150–180°, when the receivers have settled. It draws them back at 285–310°.
- **A key for each test.** The line of a test ends 2.5 mm below its striker. A key slides into this gap only when the command rail or the rail of the Q feelers pushes it. Without the key the line moves and lifts nothing.

One closing disc now serves all four kinds of stop. All of them halt the shaft at 315°. The two limit tests used to halt it at 270° through a second disc.

## Drives that wait for the command

The fence of the command rails is home from 5° to 355°. Four drives started before that and now wait:

- **The fork of the control cam packs** and **the shuttle** move from 5° to 6.5°. The packs then catch up with the crank and run in step from 15° to 345°. The [pickup cams](pickup.md) are cut as before.
- **The pickup gate, seats and blades** ride on those packs, so they follow.
- **The index clutches of the heads** close at 29–37°.

The magnitude dog now moves from 210° to 235°, while the beam is clamped. It has to be home before the late rails go in.

## If a part is missing

All the new parts are missed through their motion, and none by its name.

- **Without a rail or its spring**, the fingers stay beside their discs and the movement does not happen.
- **Without a bail**, its rails stay in. A second movement of the Mill then meets the first, and the engine stops.
- **Without the spring of a plunger**, the plunger stays down, as if its disc were always raised.
- **Without the spring of a limit key**, the key stays in, and the engine stops at the first false alarm.

## Checks

[`audit/spacers.js`](../audit/spacers.js) follows one stroke for each of the 24 sets of rails which can stand in together. [`audit/limits.js`](../audit/limits.js) follows seven strokes, both trips among them. They measure the drawing itself:

- each finger touches its disc, or stands clear of it
- no disc rises over a finger which is half in
- each bail, rail and latch stands where the solver says
- a feeler has passed its plate only if it may
- a key stands under its striker only when it is pushed

They found faults in the first designs:

- The latch of a stop bolt overlapped its receiver by 1 mm.
- The nose of the width feeler was too low, and its arm cut into the plate.
- The first quotient key stood in the way of the Mill's upper spine. It now slides in from the other side.
