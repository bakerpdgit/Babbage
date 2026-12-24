# Parts ledger

**[CONCEIVED]** This page is written by `node scripts/parts.js`. It takes one part out of the engine at a time and records what happens. Do not edit it by hand.

The [register](../core/parts.js) names 5,599 removable parts. A name outside it is refused. The [table of solids](../audit/parts.js) says what each drawn solid is for and which registered parts it stands for. The [trials](../audit/ablation.js) cover the published and bootstrap programmes, eight [small decks](../audit/decks.js) and ten operations whose result does not fit.

| Result | Parts | Meaning |
| --- | ---: | --- |
| Stops the engine | 5558 | The run ends or gives a wrong result |
| No effect | 6 | The run ends with the right result |
| Not reached | 35 | No trial programme uses the part |

## How the loss is noticed

**By shape** means that the solver reads the part's cut or position, or that the motion goes wrong without the part, so that the engine stops somewhere else or gives a wrong figure. **By name** means that a check on the name alone stops the engine. Those parts are drawn and measured by the audits, but their shape does not yet produce the motion.

A part may appear under two mechanisms, so the columns do not add up to the register.

| Mechanism | Working solids | Fixed | Trim | Parts | By shape | By name | No effect | Not reached |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Store, Mill, comparator and counters | 7434 | 3436 | 412 | 2854 | 2502 | 333 | 6 | 13 |
| Operation reader | 110 | 55 | 9 | 48 | 10 | 38 | 0 | 0 |
| Variable reader | 532 | 33 | 9 | 254 | 120 | 134 | 0 | 0 |
| Number reader | 823 | 75 | 9 | 400 | 183 | 217 | 0 | 0 |
| Reader stand | 0 | 4 | 1 | 0 | 0 | 0 | 0 | 0 |
| Programme barrel | 347 | 61 | 2 | 244 | 217 | 27 | 0 | 0 |
| Steam plant | 79 | 57 | 141 | 14 | 0 | 14 | 0 | 0 |
| Crank control train | 172 | 49 | 0 | 94 | 16 | 78 | 0 | 0 |
| Feelers of the two limits | 22 | 20 | 0 | 16 | 12 | 4 | 0 | 0 |
| Reader camshaft | 66 | 26 | 6 | 29 | 0 | 29 | 0 | 0 |
| Spacers of the reader shaft | 294 | 45 | 0 | 294 | 294 | 0 | 0 | 0 |
| Rear probes and barring gear | 159 | 24 | 0 | 53 | 0 | 53 | 0 | 0 |
| Card camshaft | 894 | 309 | 0 | 185 | 185 | 0 | 0 | 0 |
| Store selector | 611 | 196 | 0 | 203 | 202 | 1 | 0 | 0 |
| Backing gear and stop | 224 | 136 | 0 | 35 | 35 | 0 | 0 | 0 |
| Supervising barrel and command rails | 777 | 301 | 0 | 310 | 310 | 0 | 0 | 0 |
| Printer | 82 | 20 | 0 | 37 | 37 | 0 | 0 | 0 |
| Barrel drive and decoder | 2344 | 448 | 11 | 377 | 156 | 217 | 0 | 22 |
| Mill output linkages | 67 | 28 | 0 | 37 | 0 | 37 | 0 | 0 |
| Mill clutches | 26 | 7 | 6 | 13 | 1 | 12 | 0 | 0 |
| Countdown wheels | 218 | 98 | 1 | 90 | 89 | 1 | 0 | 0 |
| Keys at the plungers | 50 | 32 | 0 | 39 | 37 | 2 | 0 | 0 |
| **Total** | 15331 | 5460 | 607 | 5626 | 4406 | 1197 | 6 | 35 |

## Still ideal

The next card, the Store column, every loop and the final stop are all chosen by drawn hardware. What follows is not complete.

| What | Now | Why it stays | Code |
| --- | --- | --- | --- |
| Top place of P | Place 31 gets a figure only through a carry, and then the width limit stops the engine. Its clutch and rack clear the wheel afterwards, so no programme misses them. The units place never receives a carry, so its key and sector stay idle. | Every place is built alike. | [mill.js](../core/mill.js) |
| Stops of P and Q when they lend to A | To hand a result to the accumulator, P or Q is read at the comb. The plunger of P or Q tells the solver which of them. | The wheels, racks and clutches of the stroke are drawn. No lever is drawn which holds the wheels of the other register. | [command.js](../core/command.js) |
| Last link of the countdown cords | Cords carry each count to a pin beside the decade comb and beside the heads. The solver sets the comb and the heads by the height of that pin. | The pins move by half a millimetre or one millimetre for each place, and the comb and heads by a whole pitch. The levers between them are not drawn. | [countdown.js](../core/countdown.js) |
| Latched readings of the Mill | The order, sign, guard digit and zero test pass from their probes to the next stroke as stored values. | The probes and latches are drawn and move. Some of the links between them are only names in the register. | [command.js](../core/command.js) |
| Rack crosshead | The shaft turns the drive pinion of the racks through a law of motion, not a drawn cam or crank. | Every rack, pinion and jaw that follows it is drawn and checked. | [kinematics.js](../core/kinematics.js) |
| Forces | Parts are rigid, lines do not stretch, springs always return and nothing wears or slips. | The solver is kinematic. Friction, strength and inertia would need a different kind of model. | [fault.js](../core/fault.js) |
| Pause, Step and Turbo | Pause holds the shaft at once. Step and Turbo turn it without boiler time. | These belong to the exhibit, not to the engine. Play uses the steam plant. | [steam.js](../core/steam.js) |

These working solids answer to no part, so nothing notices their loss: none.

These parts are in the register without a solid of their own. Most are a function of a drawn assembly, such as its return spring: `number.return`, `number.lift`, `variable.return`, `operation.return`, `operation.release`, `operation.guides`, `barrel.datum`, `barrel.selector`, `barrel.spline`, `barrel.brake`, `barrel.keyGauge`, `train.keeperReturn`, `heads.detent.J`, `heads.detent.Q`, `heads.detent.scan#` ×4, `finish.drive`, `finish.clamp`, `finish.return`, `finish.signs`, `finish.difference`, `finish.reverse`, `finish.zero`, `finish.minus`, `finish.round`, `output.shuttle`, `output.zeroReturn`, `output.veto`, `counter.return`, `counter.dog`, `compare.return`, `compare.trip`, `route.fork`, `route.bank`, `route.reverser`, `route.balance`, `route.port.I`, `route.port.J`, `drive.pickup`, `drive.shuttle`, `decade.zero`, `decade.counter`, `limit.wire`, `limit.width`, `limit.quotient`.

Removing these parts has no effect: `mill.upperRack.15`, `mill.upperBar.15`, `mill.upperShoe.15`, `clutch.P.31`, `fork.P.31`, `groove.P.31`.

No trial reaches these parts: `barrel.fence.#.#` ×18, `barrel.socket.service`, `barrel.rocker.service`, `barrel.slider.service`, `barrel.pilot.service`, `mill.probe.A.0`, `mill.key.A.0`, `mill.sector.A.0`, `mill.bridge.A.0`, `mill.probe.P.#` ×2, `mill.pin.P.31`, `mill.warning.P.31`, `mill.wire.P.31`, `mill.key.P.0`, `mill.sector.P.0`, `mill.bridge.P.#` ×2.
