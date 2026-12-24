# Parts ledger

**[CONCEIVED]** This page is written by `node scripts/parts.js`. It takes one part out of the engine at a time and records what happens. Do not edit it by hand.

The [register](../core/parts.js) names 5,864 removable parts. A name outside it is refused. The [table of solids](../audit/parts.js) says what each drawn solid is for and which registered parts it stands for. The [trials](../audit/ablation.js) cover the published and bootstrap programmes, five [small decks](../audit/decks.js) and the three overload demonstrations.

| Result | Parts | Meaning |
| --- | ---: | --- |
| Stops the engine | 5787 | The run ends or gives a wrong result |
| No effect | 0 | The run ends with the right result |
| Not reached | 77 | No trial programme uses the part |

## How the loss is noticed

**By shape** means that the solver reads the part's cut or position, or that the loss stops the engine somewhere else because the motion went wrong. **By name** means that a check on the name alone stops the engine. Those parts are drawn and measured by the audits, but their shape does not yet produce the motion.

A part may appear under two mechanisms, so the columns do not add up to the register.

| Mechanism | Working solids | Fixed | Trim | Parts | By shape | By name | No effect | Not reached |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Store, Mill, comparator and counters | 7384 | 3488 | 410 | 3375 | 517 | 2804 | 0 | 54 |
| Operation reader | 110 | 55 | 9 | 48 | 10 | 38 | 0 | 0 |
| Variable reader | 532 | 33 | 9 | 254 | 120 | 134 | 0 | 0 |
| Number reader | 823 | 75 | 9 | 400 | 183 | 217 | 0 | 0 |
| Reader stand | 0 | 4 | 1 | 0 | 0 | 0 | 0 | 0 |
| Programme barrel | 347 | 61 | 2 | 244 | 217 | 27 | 0 | 0 |
| Steam plant | 79 | 57 | 141 | 14 | 0 | 14 | 0 | 0 |
| Crank control train | 180 | 49 | 0 | 98 | 14 | 84 | 0 | 0 |
| Reader camshaft | 231 | 26 | 6 | 71 | 14 | 57 | 0 | 0 |
| Rear probes and barring gear | 259 | 24 | 0 | 93 | 20 | 73 | 0 | 0 |
| Card camshaft | 894 | 309 | 0 | 185 | 185 | 0 | 0 | 0 |
| Store selector | 611 | 196 | 0 | 203 | 185 | 18 | 0 | 0 |
| Backing gear and stop | 224 | 136 | 0 | 35 | 35 | 0 | 0 | 0 |
| Supervising barrel and command rails | 792 | 304 | 0 | 318 | 318 | 0 | 0 | 0 |
| Printer | 82 | 20 | 0 | 37 | 37 | 0 | 0 | 0 |
| Barrel drive and decoder | 2344 | 448 | 11 | 377 | 156 | 217 | 0 | 22 |
| Mill output linkages | 81 | 36 | 0 | 41 | 0 | 41 | 0 | 0 |
| Mill clutches | 101 | 40 | 6 | 38 | 8 | 30 | 0 | 0 |
| **Total** | 15074 | 5361 | 604 | 5831 | 2019 | 3754 | 0 | 76 |

## Still ideal

The next card, the Store column, every loop and the final stop are all chosen by drawn hardware. What follows is not complete.

| What | Now | Why it stays | Code |
| --- | --- | --- | --- |
| Keys at the plungers | A line runs from each of the 23 command rails to a plunger beside the camshaft which obeys it. The solver combines the plungers and slides the spacers. | Each camshaft needs a small bank of keys in the narrowest space of the engine. Losing a line, plunger or spring already stops the machine. | [command.js](../core/command.js) |
| Spacers of the older Mill cams | The spacers of the crank, clutch, comparator and counter cams slide at fixed angles of the shaft. | A spacer that is late or half in is refused, but no cam moves it. One cam and bail for each shaft would do it. | [control-train.js](../core/control-train.js) |
| Two countdowns in division | The solver counts the decade of the divisor and its row under test. The two pawls are in the register without a solid. | Two ratchet wheels are simple. The lines from them to the decade comb and the counter head are not yet laid out. | [command.js](../core/command.js) |
| Latched readings of the Mill | The order, sign, guard digit and zero test pass from their probes to the next stroke as stored values. | The probes and latches are drawn and move. Some of the links between them are only names in the register. | [command.js](../core/command.js) |
| Rack crosshead | The shaft turns the drive pinion of the racks through a law of motion, not a drawn cam or crank. | Every rack, pinion and jaw that follows it is drawn and checked. | [kinematics.js](../core/kinematics.js) |
| Forces | Parts are rigid, lines do not stretch, springs always return and nothing wears or slips. | The solver is kinematic. Friction, strength and inertia would need a different kind of model. | [fault.js](../core/fault.js) |
| Pause, Step and Turbo | Pause holds the shaft at once. Step and Turbo turn it without boiler time. | These belong to the exhibit, not to the engine. Play uses the steam plant. | [steam.js](../core/steam.js) |

These working solids answer to no part, so nothing notices their loss: none.

These parts are in the register without a solid of their own. Most are a function of a drawn assembly, such as its return spring: `number.return`, `number.lift`, `variable.return`, `command.pawl.decade`, `command.pawl.row`, `operation.return`, `operation.release`, `operation.guides`, `barrel.datum`, `barrel.selector`, `barrel.spline`, `barrel.brake`, `barrel.keyGauge`, `train.keeperReturn`, `heads.detent.J`, `heads.detent.Q`, `heads.detent.scan#` ×4, `finish.drive`, `finish.clamp`, `finish.return`, `finish.signs`, `finish.difference`, `finish.reverse`, `finish.zero`, `finish.minus`, `finish.round`, `output.shuttle`, `output.zeroReturn`, `output.veto`, `output.roundTrip`, `output.minusTrip`, `counter.return`, `counter.dog`, `compare.return`, `compare.trip`, `route.fork`, `route.bank`, `route.reverser`, `route.balance`, `route.port.I`, `route.port.J`, `drive.pickup`, `drive.shuttle`, `decade.zero`, `decade.counter`, `mill.shift`, `mill.counter.#` ×17, `mill.probe.#` ×32, `limit.wire`, `limit.width`, `limit.quotient`, `reset.drive`, `reset.upper`, `reset.P`.

Removing these parts has no effect: none.

No trial reaches these parts: `barrel.fence.#.#` ×18, `barrel.socket.service`, `barrel.rocker.service`, `barrel.slider.service`, `barrel.pilot.service`, `counter.Q.#`, `mill.counter.#`, `mill.pin.#` ×3, `mill.warning.#` ×3, `mill.wire.#` ×3, `mill.key.#` ×3, `mill.sector.#` ×3, `mill.bridge.#` ×7, `mill.relay.#` ×31.
