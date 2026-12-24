# Loop gear

The loops of Note G now close through metal. Holes in the variable cards decide whether the card chain goes on, runs ahead, runs back or stops. Before this, the sequencer named rows 7, 12, 23 and 25. The design is **[CONCEIVED]**. Lovelace describes the *backing* of cards in her notes, but this gear is not taken from a drawing by Babbage.

Choose **Loop gear** in the Note G view list. **Next decision** stops at the next card whose holes can turn or stop the chain. **Next landing** stops as the chain comes to rest again.

## The control holes

The last two columns of a variable card are control columns. Click a card in the list to change them.

| Hole | Meaning | Cards in Note G |
| --- | --- | --- |
| Exit | Run ahead when the result is zero | 7, 12, 23 |
| Back | Run back when the result is not zero | 23 |
| Landing, forwards | Stop here when running ahead | 24 |
| Landing, backwards | Stop here when running back | 13 |
| Sweep | Clear the working columns and send V22+k home | 25 |
| Limit | Stop the engine unless V3 reads 1 to 4 | 25 |
| Stop | Stop the engine | |

An eighth hole is reserved for the printer. These columns leave room for twelve destinations on a card.

## How a card decides

1. **The accumulator sets a latch.** When a result is tested for zero, any other figure moves the decision bar. A sheathed wire then throws the run-up latch over. After a zero, the latch stays where it was.
2. **A pin pulls a wire.** The variable pins are still in the card. A pin that found a control hole lies 2.5 mm further in than one stopped by paper, and pulls a wire by that much. The wire slides a nose into line with the judge bar.
3. **The judge bar goes out once for each card.** Each nose in line pushes what stands in front of it.
4. **The latch carries two thrust pins.** Only one of them is in line at a time. After a zero, an exit nose finds its pin and tips the rocker ahead. After any other result, a back nose finds its pin and tips the rocker back.
5. **The rocker holds its place.** A sprung click keeps it in one of three notches. When it leans back, it also shifts the reversing bar of the [card camshaft](cards.md).
6. **The chain runs on.** While the rocker is off centre, one card passes on each turn. On each turn a landing bar offers to push the rocker home. It can do that only through the nose of a landing hole for the same direction.

The same bar carries a wedge that puts the latch back, ready for the next result.

**A loop is where its landing hole is.** Move the backward landing from card 13 to card 15, and the loop starts at 15. Nothing else needs to change. The gear counts no rows, so decks from 2 to 63 cards work.

## Stopping

The stop nose pushes a bar, and its wire opens a second trip valve on the steam engine. The limit nose does the same, but only through the index feeler of the [Store selector](address.md). That feeler moves when V3 reads 1 to 4 and stays at home otherwise. The valve trips at 150°, and the flywheel carries the engine through the rest of the turn.

## Timing

The judge stroke is a new turn at the end of every card.

| Angle | Judge stroke | Card stroke |
| --- | --- | --- |
| 6–45° | Store plates withdraw | |
| 90–150° | Judge bar goes out, rocker or valve moves | |
| 150–180° | Ratchet of V22+k goes home after a sweep | |
| 300–350° | Judge bar returns | |
| 315–330° | | Landing bar goes out, rocker may come home, latch resets |
| 335–350° | | Landing bar returns |

Each programme therefore takes one more turn for each card it executes:

| Programme | Stage 4 | Now |
| --- | ---: | ---: |
| Single pass, published | 7,719 | 7,755 |
| Single pass, corrected | 8,706 | 8,742 |
| Bootstrap, published | 14,640 | 14,724 |
| Bootstrap, corrected | 17,214 | 17,298 |

V24 and every row of the trace are unchanged.

## If a part is missing

The [test](../test/backing.test.js) takes out every part of the gear in turn and runs a five-card deck that uses every hole. Each loss stops the run or changes it. If no landing hole turns up in two rounds of the deck, the engine stops with a fault. A deck with an exit or back hole and no landing to match is refused.

## Checks

[`audit/backing.js`](../audit/backing.js) follows fifteen kinds of stroke. They include going on, landing in both directions, an exit taken and refused, going back, the sweep and all three ways to stop. The audit works out from the drawing alone which noses stand in line, and compares that with the holes. It also looks for overlaps and asks that every body rests on something.

It corrected the design. The first drawing had 23 overlaps, mostly tight bores on the pin hooks. A finer step then showed the reversing bar and its wire parting by a fraction of a millimetre during a landing, because the two drawings worked out its movement differently. They now share [one calculation](../geometry/rocker.js).

The sweep hole also lets the [supervising barrel](supervisor.md) stop at its flats for V6, V7 and V11. That barrel decides when the judge stroke comes.

## Still decided in code

- The sheathed wires never stretch. Spring loads and friction are not calculated.
