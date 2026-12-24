# Mill keys

A command presses one to three plungers. The keys turn these plungers, and the answers the Mill already holds, into one movement. Until now the solver worked this out from the names of the rails. The design is **[CONCEIVED]**.

Choose **Mill keys** in the Note G view list. **Set blades** stops when the plungers are down. **Rails go in** stops when the springs have pushed in every rail that may go.

## A slot for every question

1. **Every plunger pushes a blade** by 1.9 mm. The blades stand in a row across the rails of the [spacers](spacers.md).
2. **Every rail runs through all the blades.** Each blade has a slot for it.
3. **A rail carries teeth.** A tooth stands beside each blade that the rail has to ask. It fits the slot when the blade is pressed, or when it is not.
4. **The spring decides nothing.** It pushes every rail. A rail with one tooth in the way leans on that blade and stays out.

For example, the tooth of the return rail of A fits when *write* is pressed. Its two other teeth fit when *I* is not pressed and when no subtraction is asked for.

## Blades that add two motions

Four blades must answer more than one question. Three of them hang in the middle of a **floating beam**, as in the [supervising barrel](supervisor.md). One end of the beam follows a plunger and the other a wire. The blade moves by the mean of the two.

| Blade | One end | Other end | What it decides |
| --- | --- | --- | --- |
| Draw | *Second* | The signs differ | Add on the return, or subtract on the draw |
| Parity | *Second* | J is larger | Whether I or J goes first |
| Release | *Divisor* | A digit of J is felt | Whether the head of J may go home |
| Home | – | The place wheel goes home | Whether the scan is over |

The parity blade has two slots for the rail of I. The rail goes in when the blade is all the way out or all the way in, and the rail of J when it is halfway.

## The two long beams

- **The shuttle beam** rests on the plungers of *I* and *subtract*. A wire at its far end moves the [ingress shuttle](rigging.md#drive-selection): 4.4 mm one way for I and 2.5 mm the other way for J.
- **The pack beam** rests on *pick* and *shift*. An arm across it raises or lowers the fork of the cam packs by 1.4 mm.

A spring holds each beam against its plungers.

## If a part is missing

All 39 parts are missed through their motion.

- **Without a blade**, its teeth meet nothing. A second rail goes in, and the Mill jams on two movements at once.
- **Without a wire**, a beam moves half as far, and the blade gives the answer for equal signs.
- **Without the spring of a beam**, the blade stays in.

## Checks

[`audit/keys.js`](../audit/keys.js) makes two kinds of check.

- **A proof of the drawing.** It pushes each drawn rail against the drawn blades for all 29 commands and every answer. That gives 552 states and 10,488 trials. A rail goes in past the solids exactly when the solver lets it.
- **A sweep of 46 strokes.** It covers every command with every answer that the trial decks reach. Each blade must stand on its plunger, each beam on its arm and its wire, and both ends of the fork and shuttle wires on the solids they move.

They found faults in the first designs:

- The teeth left a gap of only 0.03 mm in their slots. It is now 0.08 mm.
- The shuttle moved too little on the side of J, and its pad struck a spring seat. The beam is now 13 mm longer.
- The spring of the pack beam stood in the way of a rod.

## Still decided in code

When P or Q hands its result to the accumulator, the solver sets the comb by the plunger of *P* or *Q*. No linkage is drawn for this.
