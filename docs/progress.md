# Babbage progress and handover

**Checkpoint after fitting the comparator and counter head drives.** The working tree includes the [steam drive](steam.md), [comparator](comparator.md), [counters](counters.md), [Mill sign and guard mechanisms](finish.md), [end catches and reset gear](reset.md), [crank control train](train.md) and [reader camshaft](heads.md). The initial public release predates these changes.

## What counts as finished?

A visitor should be able to load the published Note G cards, turn one input shaft, watch the machine produce the wrong result, swap the two operand selections on operation 4 and run again to obtain −1/30 to the available precision. Keep the sign choice on operation 24 independent. The same machine must work in both single-pass and bootstrap modes.

**Today the numerical experiment works.** The wheel and linkage models do substantial work. A JavaScript sequencer still decides which actions happen next. The card trains, programme barrel, run-up flag and tape show those decisions or results. They do not yet form a closed mechanical control system.

**The mechanical finish line** is one continuous chain of cause and effect. External power moves a shaft. Its timing gear advances and locks a card. Feeler pins read the holes. Latched levers select an operation, addresses and transfers. Barrel studs sequence the Mill. Wheel contacts decide whether to repeat, back up or stop. The result wheels operate the printer. The shaft supplies power throughout, while the cards and levers select where it goes.

The computer still solves the mechanism. It may supply input rotation, calculate contact and restore saved states. It must not silently choose the answer, branch or next actuator in place of a missing linkage. Remove the renderer and execution must continue. Disconnect an essential drive or reader in the mechanical model and the affected operation must fail or change. Exact rational arithmetic stays in verification.

## Where the original milestones stand

| Milestone | Working today | Still open |
| --- | --- | --- |
| 1 · Headless Note G | 25 editable rows, repeated operations, two starting modes, independent corrections, deterministic replay and reference checks | Preserve this baseline while moving decisions into the mechanism. |
| 2 · Six-digit carriage | Separate working exhibit with handwheel, belt, camshaft, racks, warnings, anticipating carry, borrow, springs and latches | Its [assembly audit](assembly-audit.md) applies to that fixture. The full engine has its own drive layout. |
| 3 · Full engine | 17 signed Store columns with 16 digits each, two ingress axes I and J, accumulator A, 32-place product/remainder P, quotient Q with a guard digit, working transfers and Mill strokes | Remaining power takeoffs, decisions, readers, sequencing, conditional backing and printing need end-to-end mechanical connections. This is the largest remaining job. |
| 4 · Visitor experience | Editor, fault examples, step and speed controls, Turbo, checkpoints, scrub, cutaways, traces and reference results | Show what the reader sensed, why a branch moved and where a lost drive stopped motion. Finish performance and usability checks after integration. |

### What replaced the floating drum

The former unsupported black cylinder was a cycle indicator. The [proposed steam plant](steam.md) now provides power to the master input. Its flywheel carries the phase marks. The upper mechanism receives the drive through the bored plinth. **Play** opens the regulator, **Pause** shuts it, and the safety valve responds independently. The separate carriage exhibit retains its handwheel. A corrected single pass takes 8,581 turns for 36 executed rows, so the programme barrel must index independently.

### What actually makes a decision?

| Function | Current source of motion or decision |
| --- | --- |
| Store read, clear-on-read, restore and write-back | [Transmission](transmission.md) with selector forks, zero stops, racks, clutches and return drive. The sequencer requests the route, direction and timing. |
| Addition, subtraction, multiplication and division | [Mill](mill.md) with carry and borrow, repeated shifted addition or subtraction and count strokes. [Decade selector](decade.md), [ingress pickup](pickup.md) and [control lines](rigging.md) transmit local movements. Several reductions, catches and actuator inputs remain ideal constraints. |
| Magnitudes | The [comparator](comparator.md) tests P against the shifted divisor and I against J. Order comes from the retained beam reading. |
| Multiplier and quotient | The [two heads](counters.md) sense zero and nine. J also tests for a zero divisor. A held reading permits one arithmetic stroke and one count through the pitch stop, selector and clutch. |
| Sign, round and run-up | The [sign and guard probes](finish.md) read the operand signs and the first discarded digit. The sixteen-finger accumulator test inhibits negative zero and supplies the loop condition. The sequencer still commands local actuators. |
| Load and programme flow | [Programme sequencer](../core/machine.js) supplies initial numbers, chooses rows and tests for loop exits. [Address resolution](../core/program.js) substitutes the repeated addresses on 21 and 24. The sequencer requests the reset banks. |
| Overflow and reset | [Retained catches](reset.md) stop the Mill on end carries, borrows, excess product width or quotient overflow. Individual rack stops clear each working register. The [crank cams](train.md) drive the combs, auxiliary strikers, keepers and series steam stop via guided lines. Bank selection and receiver detents remain idealised. |
| Cards | [Three trains](../geometry/readers.js#L183) reuse eight visible links each. Holes are cut out of a drawn surface. Their fields come from the programme and load data. No pin bank reads them. |
| Barrel and run-up | The 25-position barrel's studs are generated from the edited deck. Comb motion follows those codes. The flag follows the retained accumulator zero indication. Neither drives the next instruction. |
| Output | The [tape](../geometry/readers.js#L282) displays readings of V21–V24. There is no type selection, impression or paper-feed mechanism. |

## Recommended work order

The linkage designs below are proposed [CONCEIVED] engineering choices. Use a short fault-injection test and a local clearance check at each stage, then rerun the affected integrated audits before adding more hardware.

1. **Input drive installed.** The steam plant, bearings, coupled flywheel, takeoff to the selector spindle and local attachment tests are in place. Extend support checks to the whole machine as the remaining downstream drives are built. The brake and dwell coupling are ideal.
2. **Magnitude comparator installed.** The two bails and clamped beam compare settled wheels, one place per turn. The stepped collars, contacts, withdrawal timing and crosshead clearance are covered by the [audit](comparator.md). The [reader camshaft](heads.md) now drives the indexing forks, bails, clamp and retractable pin.
3. **Finish the other Mill decisions and local drives.** The [counter heads and pitch stop](counters.md) now handle zero and nine tests, multiplier countdown, quotient advance and the zero-divisor scan. The [Mill output mechanisms](finish.md) now handle sign selection, guard-digit rounding and accumulator zero detection. The [end catches and reset combs](reset.md) have a [common crank takeoff](train.md) with an automatic steam stop. The same takeoff now powers the comparator and counter heads. Connect the remaining sign, rounding and zero probes, reversal and stops to their drives. Close the remaining commanded clutch, direction, ratio and return paths. **Pass when** sensed wheel states determine each next arithmetic stroke, including a rounding carry across several nines.
4. **Make the cards readable.** Define a fixed grid per train, registration holes and unambiguous coding for multiple destinations and restore flags. Give the backing prism relief holes, sprung feelers, latches, a detent and a withdrawal interlock. Start with one variable card for operation 4. Extend to operations and number loading. The same physical hole map must define the visible holes and pin travel. **Pass when** changing only the two address fields reverses division, a blocked pin affects the decoded selection and a misaligned card cannot advance with pins down.
5. **Connect the readers to the control barrel.** Use a fixed set of studded stroke sequences selected by latched operation levers. Couple variable levers to the Store selectors and number pins to digit-setting racks. Drive the comb, detent and indexer from the common shaft. **Pass when** a deck edit changes the sensed instructions without recutting the barrel and one operation can take many turns with the cards locked.
6. **Close the Note G loops.** Fit a run-up latch, reversible prism drive, counters and termination stops. Handle exits at 7, 12 and 23, backing from 23 to 13, the 21 address change from V22 to V23, the 24 destination advancing through V21–V24 and the 25 reset and restart. See [Lovelace's discussion of backing](https://www.gutenberg.org/cache/epub/75107/pg75107-images.html). **Pass when** both modes follow sensed results and deck positions with no runtime row-number shortcuts. Compare the full trace, including intermediate Bernoulli numbers.
7. **Drive the output.** Couple settled result wheels to type selection, impression and a ratcheted tape feed. **Pass when** each printed line survives subsequent wheel changes, and disabling paper feed or impression produces a detectable fault.
8. **Requalify the assembled exhibit.** Cover the moving cards, pins, barrel, supports, power train, comparator and printer alongside the existing audits. Check required contacts and unintended collisions separately. Test loaded and empty paths, starting and stopping, reversals, exact contact boundaries and swept gaps between samples. Replay all four cases headlessly and in the browser, test the editor and checkpoints, and measure frame rate on a named machine. Document remaining idealisations. Fabrication would additionally require torque, grip, spring sizing, tolerances, wear and inertia analysis.

Next, add a mechanical rearming sequence for the steam trip. Then extend powered actuation to the sign, guard and accumulator zero readers before starting card sensing. Preserve the sampling dwell for the width and quotient receivers.

## Evidence and restart instructions

All four cases were rerun headlessly for this handover, with operation 24 set to **Negate**. V24 is shown to ten decimal places. Counts are useful baselines for the current sequencing and can increase when sensing and printing gain dedicated strokes.

| Mode | Operation 4 | Rows executed | Shaft cycles | Exact target | V24 |
| --- | --- | ---: | ---: | ---: | ---: |
| Single pass | Published V5 ÷ V4 | 36 | 7,594 | 139/630 | +0.2206349206 |
| Single pass | Corrected V4 ÷ V5 | 36 | 8,581 | −1/30 | −0.0333333333 |
| Bootstrap | Published V5 ÷ V4 | 84 | 14,341 | −25621/630 | −40.6682539683 |
| Bootstrap | Corrected V4 ÷ V5 | 84 | 16,915 | −1/30 | −0.0333333333 |

The [comparison breakdown](comparator.md#programme-timing) and [counter breakdown](counters.md#verification) separate the sensing turns. The [reader camshaft sweep](heads.md) covers 6,745 poses and 222,585 cam contacts. The [crank control sweep](train.md#evidence-and-limits) checks 4,859 poses and 68,026 cam contacts across both assemblies. The [reset and overflow sweep](reset.md#verification) checks 5,404 poses. The counter sweep checks 3,236 poses. The [sign and guard sweep](finish.md#verification) checks 4,463 poses. The [steam drive](steam.md) has a dedicated 721-pose audit. The remaining [integrated checks](rigging.md#recorded-coverage) include 11,770 solids in the transmission inventory and 267,000 sheave checks across 4,450 pickup poses. They are sampled checks of specific mechanisms. The [inventory](../audit/transmission.js) classifies nested reader geometry as fixed obstacles. It does not certify card reading, barrel actuation, support, continuous surface clearance or real-world power requirements.

**Preservation.** The first site release includes the source, tests and handover in Git. Generated reports in `test-results/` are ignored by Git. The [live exhibit](https://bakerpdgit.github.io/Babbage/) is built from `main`.

**Resume.** Open the existing folder. Use Node 22.14 or newer. Run `npm ci` if dependencies are absent, then `npm run dev`. See the [README](../README.md) for browser setup. Use the following commands as needed.

```sh
npm test
node scripts/trace.js --bootstrap --corrected
npm run audit:bench
npm run audit:assembly
npm run audit:steam
npm run audit:comparator
npm run audit:counter
npm run audit:finish
npm run audit:reset
npm run audit:train
npm run audit:heads
npm run audit:integrated
npm run test:browser
npm run build
```

**Suggested prompt for a fresh session**

> Read docs/progress.md, docs/heads.md, docs/train.md, docs/reset.md, docs/finish.md, docs/counters.md, docs/comparator.md and docs/mill.md. Preserve both exhibits and all four Note G results. Proceed with work package 3, starting with mechanical rearming of the steam trip, then the powered sign, guard and zero probes. Check the new drive dependencies and clearance, rerun the integrated audit and update this handover.
