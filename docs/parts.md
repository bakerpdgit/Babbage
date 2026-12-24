# Parts ledger

**[CONCEIVED]** This page is written by `node scripts/parts.js`. It takes one part out of the engine at a time and records what happens. Do not edit it by hand.

The [register](../core/parts.js) names 5,111 removable parts. A name outside it is refused. The [table of solids](../audit/parts.js) says what each drawn solid is for and which registered parts it stands for. The [trials](../audit/ablation.js) cover the published and bootstrap programmes and the three overload demonstrations.

| Result | Parts | Meaning |
| --- | ---: | --- |
| Stops the engine | 5034 | The run ends or gives a wrong result |
| No effect | 0 | The run ends with the right result |
| Not reached | 77 | No trial programme uses the part |

## How the loss is noticed

**By shape** means that the solver reads the part's cut or position, or that the loss stops the engine somewhere else because the motion went wrong. **By name** means that a check on the name alone stops the engine. Those parts are drawn and measured by the audits, but their shape does not yet produce the motion.

A part may appear under two mechanisms, so the columns do not add up to the register.

| Mechanism | Working solids | Fixed | Trim | Parts | By shape | By name | No effect | Not reached |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Store, Mill, comparator and counters | 7384 | 3488 | 410 | 3375 | 517 | 2804 | 0 | 54 |
| Operation reader | 110 | 55 | 9 | 40 | 10 | 30 | 0 | 0 |
| Variable reader | 532 | 33 | 9 | 246 | 120 | 126 | 0 | 0 |
| Number reader | 819 | 75 | 9 | 390 | 182 | 208 | 0 | 0 |
| Reader stand and tape | 2 | 15 | 3 | 0 | 0 | 0 | 0 | 0 |
| Programme barrel | 347 | 61 | 2 | 244 | 217 | 27 | 0 | 0 |
| Steam plant | 79 | 57 | 141 | 14 | 0 | 14 | 0 | 0 |
| Crank control train | 180 | 49 | 0 | 98 | 14 | 84 | 0 | 0 |
| Reader camshaft | 231 | 26 | 6 | 71 | 14 | 57 | 0 | 0 |
| Rear probes and barring gear | 259 | 24 | 0 | 93 | 20 | 73 | 0 | 0 |
| Barrel drive and decoder | 2342 | 448 | 11 | 377 | 156 | 217 | 0 | 22 |
| Mill output linkages | 81 | 36 | 0 | 41 | 0 | 41 | 0 | 0 |
| Mill clutches | 101 | 40 | 6 | 38 | 8 | 30 | 0 | 0 |
| **Total** | 12467 | 4407 | 606 | 5027 | 1258 | 3711 | 0 | 76 |

## Still ideal

These choices have no hardware behind them.

| Choice | Now | Code | Stage |
| --- | --- | --- | ---: |
| Card motion | The prism, detent and pins follow timing formulas. No cam drives them. | [variable.js](../core/variable.js) | 3 |
| Store addresses | The latched pins choose a column by number. No rod runs from a pin to a selector. | [machine.js](../core/machine.js) | 4 |
| Repeated addresses | Cards 21 and 24 are punched afresh in software on each pass. | [program.js](../core/program.js) | 4 |
| Loop exits and backing | Rows 7, 12, 23 and 25 are named in the sequencer. | [machine.js](../core/machine.js) | 5 |
| Clearing V6, V7 and V11 | The sequencer clears them because the row is 25. | [machine.js](../core/machine.js) | 5 |
| Restart and stop | The sequencer reads V3 and stops after n = 4. | [machine.js](../core/machine.js) | 5 |
| Order of transfers, copies and resets | A generator requests each stroke in turn. | [machine.js](../core/machine.js) | 6 |
| Barrel command to Mill action | A switch turns the address into a stroke and a shift. | [machine.js](../core/machine.js) | 6 |
| Results on paper | The tape shows wheel readings without type or paper feed. | [readers.js](../geometry/readers.js) | 7 |

These working solids answer to no part, so nothing notices their loss: operation · Chain link ×32, variable · Chain link ×32, number · Chain link ×32, readers · Run-up flag ×2.

These parts are in the register without a solid of their own: `number.return`, `number.selector`, `number.sign`, `number.rack.#` ×16, `number.lift`, `variable.return`, `operation.return`, `operation.release`, `operation.guides`, `barrel.datum`, `barrel.selector`, `barrel.spline`, `barrel.brake`, `barrel.keyGauge`, `train.keeperReturn`, `heads.detent.J`, `heads.detent.Q`, `heads.detent.scan#` ×4, `finish.drive`, `finish.clamp`, `finish.return`, `finish.signs`, `finish.difference`, `finish.reverse`, `finish.zero`, `finish.minus`, `finish.round`, `output.shuttle`, `output.zeroReturn`, `output.veto`, `output.roundTrip`, `output.minusTrip`, `counter.return`, `counter.dog`, `compare.return`, `compare.trip`, `route.fork`, `route.bank`, `route.reverser`, `route.balance`, `route.port.I`, `route.port.J`, `drive.pickup`, `drive.shuttle`, `decade.zero`, `decade.counter`, `mill.shift`, `mill.counter.#` ×17, `mill.probe.#` ×32, `limit.wire`, `limit.width`, `limit.quotient`, `reset.drive`, `reset.upper`, `reset.P`.

Removing these parts has no effect: none.

No trial reaches these parts: `barrel.fence.#.#` ×18, `barrel.socket.service`, `barrel.rocker.service`, `barrel.slider.service`, `barrel.pilot.service`, `counter.Q.#`, `mill.counter.#`, `mill.pin.#` ×3, `mill.warning.#` ×3, `mill.wire.#` ×3, `mill.key.#` ×3, `mill.sector.#` ×3, `mill.bridge.#` ×7, `mill.relay.#` ×31.
