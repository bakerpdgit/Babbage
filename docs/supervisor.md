# Supervising barrel

A second, smaller barrel now orders the strokes of a card. Before this, a JavaScript generator asked for each stroke in turn, and a `switch` turned each arithmetic command into a movement of the Mill. Both are gone. The design is **[CONCEIVED]**. Babbage's own barrels ordered the parts of the Mill. This one stands above them and swings against its rails like the cylinder of a Jacquard loom.

Choose **Supervising barrel** in the Note G view list. **Push rails** stops with the drum against its rails. **Turn drum** stops as the racks carry it to the next flat.

## One turn of the drum

1. **Studs push rails.** The drum has twenty flats, all in use. It swings in, and the studs of the front flat push up to three of the 23 rails forward by 3.6 mm.
2. **A bar holds the rails.** The drum then swings away, so that it can turn.
3. **Each rail works one gate.** It pushes a wire through a sheath. The far end slides the spacers of one row of cams into line, opens one port of the Mill, or draws aside a plate that holds up a pilot of the [programme barrel](barrel.md). A sleeve on the pilot keeps the plate open until the pilot has been lifted again, and a spring then shuts it. A stroke whose rail stays back has no drive.
4. **The drum moves on.** Two racks run in opposite directions, each with its own pinion. A sliding dog presses one pinion or the other against the drum. The pinion slips when the drum is stopped.
5. **A finger stops it.** Six fingers ride on rings beside the studs. A finger falls into the first notch of its ring and stops the drum there. The drum can pass up to five flats in one turn.

| Flats, in order | Finger |
| --- | --- |
| Card · left address · left operand · right address · right operand · Mill | Always |
| Print | Print hole |
| Result address · result · clear I · clear J | Always |
| Clear P | × or ÷ |
| Clear Q | ÷ |
| Clear V6 · V7 · V11 | Sweep hole |
| Judge | Always |
| Number · load | More number cards |

## What the drum can feel

A bolt keeps each finger up until its own wire draws the bolt away. The × and ÷ keys, the sweep and print holes and the deck latch each pull such a wire. The print flat couples the cam of the [printer](printer.md) and the port of the accumulator.

Four other rails end at **floating beams**. A rail pushes the top of its beam and a feeler draws the bottom. The beam moves its bar only when both have moved.

| Rail | Feeler | What the bar does |
| --- | --- | --- |
| Repeat run | The [run rocker](backing.md) is off centre | Holds the drum, so the next card passes |
| Repeat Mill | The programme barrel is away from home | Holds the drum, so the next command follows |
| Back, more | The restore slide says that another destination follows | Turns the drum back one flat |
| Back, number | The deck latch is still set | Turns the drum back one flat |

To hold the drum, a bar draws the pin out of the bail that lifts the fingers. The finger then stays in its notch and the pinions slip.

**The last number card has one more hole.** Its pin trips the deck latch, and the drum goes on to the first operation card. The hole is punched when a deck is laced, so any number of number cards will do.

## Command rails

The [programme barrel](barrel.md) has 29 fences, one for each command. The fence in force drops by 4 mm. Its address bar carries one to three lugs, and these press down some of the 23 rails that lie across all of the bars. *Add*, *I* and *P* together add I to P. A command is nothing but its lugs. Two ratchets in the Mill count down the decade of the divisor and its row under test.

If two movements are asked for at once, the Mill jams.

Each rail presses a pin, and a [sheathed line](../geometry/mill-lines.js) runs on from the pin to a plunger beside the camshaft that obeys it:

| Place | Rails |
| --- | --- |
| Reader shaft, with the clutch bank | I, J, P, Q, write, add, subtract, operand, second, compare, width, test, divisor, count |
| Decade drive | shift, up, top, down |
| Rear shaft | signs, guard, round, zero, stamp |

A spring at the far end sends the plunger home. **Not drawn yet:** the keys that combine the plungers and push the single spacers.

## If a part is missing

`node scripts/parts.js` takes out each of the 320 named parts in turn, and the [test](../test/supervisor.test.js) takes out one of each kind. Two examples:

- **A rail without its spring stays forward.** Two strokes are then coupled in the next turn, which is a fault.
- **A feeler without its nose finds a gap every time.** The drum is held for good.

## Checks

[`audit/supervisor.js`](../audit/supervisor.js) follows one stroke of every flat. It also follows the strokes in which the drum is held, turns back or passes the end of the deck, and one turn of all 28 working commands. It runs a six-card deck which uses every rail. The audit measures the drawing itself:

- every knife stands on its cam
- the studs that reach the rails push them, and no other rail moves
- every line meets the lug, port or plate at its far end
- a beam moves its bar only when both ends are pushed
- the feelers stand on their noses or in the gaps
- the lugs of the command in force press their rails, and no others

It corrected the drawing in several places. The knives of the drum and the racks were too thick and cut into the flanks of their cams. Two studs struck a post. Three sheaths lay in the way of moving parts. The home disc was drawn one step behind the barrel that carries it. Four return springs that the solver relies on had not been drawn at all. The two pilots of the Mill hung in the air for part of each stroke, because nothing was drawn to hold them. In the last degree of a turn the drum already pushed its rails, but the gates did not yet follow.

## Still decided in code

- The command rails press 23 pins under the programme barrel. No line is drawn from there to the cams of the Mill.
- The two countdown ratchets have no drawn parts.
- The sheathed wires never stretch. Spring loads and friction are not calculated.
