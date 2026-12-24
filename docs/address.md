# Store selector

The holes in a variable card now reach the Store through metal. Before this, the reader turned its pins into a column number and code picked the column. The design is **[CONCEIVED]**. It fills a gap in the model and is not taken from a drawing by Babbage.

Three views in the Note G list show it:

| View | First button | Second button |
| --- | --- | --- |
| **Address feelers** | **Next word** stops as the feelers step along the card | **Feel pins** stops with the feelers against the pins |
| **Store selector** | **Enter plate** stops as a plate enters its notches | **Press rod** stops as the chosen selector rod is pressed |
| **Digit stops** | **Bank in** stops with the stops in the path of the Store racks | **Next number** moves on to a later number |

## From a hole to a Store column

1. **The pins are the memory.** The variable pins stay in the card, held by a catch, until the next card is due.
2. **Six feelers read one word at a time.** They hang on a carriage in front of the pins and move one word further on each address stroke. A pin that found a hole lies deeper, so its feeler travels 3.43 mm further.
3. **Each long stroke pulls a code bar.** Sheathed wires carry the five address bits to five notched bars along the top of the Store. The sixth hole sets the restore lug.
4. **One plate fits.** Sprung plates press against the bars above every column. Only the plate whose teeth all meet notches can enter. Once in, it locks the bars.
5. **The plate completes the path.** It places a small lug between a common press bar and the selector rod of its column. The bar then moves that rod and no other.

A restoring read needs the rod again for the return stroke. The restore lug lets a second cam hold the bar down for it.

## The two moving addresses

Cards 21 and 24 use a different column on each pass. The card is no longer punched again. It carries one of two codes, and the engine supplies the rest.

| Code | Written | What moves it |
| --- | --- | --- |
| 25 | V20+n | A stepped cam on the units wheel of V3. Its feeler sets an extra bar. |
| 26 | V22+k | A ratchet bar. The plate cocks a pawl as it enters. When it leaves, the pawl pulls the bar on by one tooth. |

You can use both in the card editor. The sweep hole of the [loop gear](backing.md) lifts its pawls, and a spring takes the ratchet back. Card 25 has that hole.

## Number cards

Number cards set two more bars, for tens and units, so they pick their column in the same way. The other seventeen slides each pull a stop bar at the right-hand end of the Store. A rack and pinion makes 2 mm of slide into one tooth of the Store rack. The bank of stops moves 8.5 mm into the path of the racks for a setting stroke only.

## Timing

| Address stroke | Action |
| --- | --- |
| 6–45° | Withdraw every plate |
| 45–60° | Springs return the bars |
| 60–120° | Move the carriage on by one word |
| 150–180° | Feelers go in and set the bars |
| 225–255° | Plates press forward and one enters |
| 285–330° | Feelers and carriage drive go back |

Each operand and each destination takes one address stroke. That is why the programmes take a little longer:

| Programme | Stage 3 | Stage 4 |
| --- | ---: | ---: |
| Single pass, published | 7,609 | 7,719 |
| Single pass, corrected | 8,596 | 8,706 |
| Bootstrap, published | 14,380 | 14,640 |
| Bootstrap, corrected | 16,954 | 17,214 |

V24 and every row of the trace are unchanged.

## If a part is missing

A lost feeler, wire, bar, spring or plate leaves a wrong setting. Then no plate fits, a plate stays short, or a rod is not pressed, and the engine stops. A bar whose spring is lost stays where it was, and the carriage cannot step on.

## Checks

[`audit/address.js`](../audit/address.js) follows twelve kinds of stroke. They cover number cards, addresses, clearing and restoring reads, results, both moving addresses, and the sweep. It looks for overlaps between the 805 solids of the selector and the 18,496 around them, and asks that every body rests on something. It also reads the drawing on its own: at each of the 39 bar settings that the bootstrap programme uses, the drawn notches admit exactly one plate.

These checks corrected the design in four places:

- The ratchet moved while its plate was still in the notch. It now waits until the tooth is clear.
- A lost return spring on the digit-stop lever went unnoticed. Every card lever must now be home at the end of its turn.
- A result with a 9 drove its rack into the withdrawn stop bank. The bank now moves 8.5 mm instead of 8 mm and has a thinner rear wall.
- The wire of the index bar ran into the end of its own bar when the bar was latched. Its cage is longer.

## Still decided in code

- When an address stroke happens, and which of the two ingress axes receives the number. Stage 6 replaces this.
- The sheathed wires never stretch. Spring loads and friction are not calculated.
