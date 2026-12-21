# Babbage progress and handover

**Checkpoint after the control-line and drive-selection audit, before the magnitude comparator.** This is a record of the working tree and a proposed order for future work. No mechanical changes were made for this report.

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
| 3 · Full engine | 17 signed Store columns with 16 digits each, two ingress axes I and J, accumulator A, 32-place product/remainder P, quotient Q with a guard digit, working transfers and Mill strokes | Main power distribution, decisions, readers, sequencing, conditional backing and printing need end-to-end mechanical connections. This is the largest remaining job. |
| 4 · Visitor experience | Editor, fault examples, step and speed controls, Turbo, checkpoints, scrub, cutaways, traces and reference results | Show what the reader sensed, why a branch moved and where a lost drive stopped motion. Finish performance and usability checks after integration. |

### What the photograph shows

The black cylinder with ten brass bands and a bar across its top is the **cycle drum**. See [construction](../geometry/engine.js#L134) and [rotation](../geometry/engine.js#L261). Its drum and pointer follow the phase angle directly, one turn per microcycle. The hoops are separate stationary rings. It neither powers the Mill nor selects an instruction.

The base top is at 0 mm. The drum centre is at 55 mm and its height is 88 mm, leaving **11 mm of air underneath**. At the assembled inspection pose only the ten hoops and pointer intersect or touch the drum's bounding box. There is no support bearing or coupling. The previous clearance audit could pass because it looks for unwanted contacts. A free-standing part also needs a test for the contacts it *must* have.

The larger [studded control barrel](../geometry/readers.js#L139) is a different component. It currently follows the selected programme row. The [selector cams](rigging.md) are different again. They drive local movements during particular strokes. These three motions must remain distinct. One corrected single pass currently executes 36 rows in 2,172 shaft turns.

**Recommendation [CONCEIVED]** Replace the unsupported indicator with a graduated dial keyed to a supported input shaft, with a fixed pointer on the frame. Fit a removable hand crank for slow inspection and let Play and Turbo turn the same shaft. A continuous external drive could turn it just as well. No separate crank is needed on every drum. The [Science Museum Group](https://collection.sciencemuseumgroup.org.uk/objects/co62248/punched-cards-for-babbages-analytical-engine) describes steam power for the intended full-scale machine. The hand crank is an exhibit choice. Modelling a steam engine is outside the present scope.

### What actually makes a decision?

| Function | Current source of motion or decision |
| --- | --- |
| Store read, clear-on-read, restore and write-back | [Transmission](transmission.md) with selector forks, zero stops, racks, clutches and return drive. The sequencer requests the route, direction and timing. |
| Addition, subtraction, multiplication and division | [Mill](mill.md) with carry and borrow, repeated shifted addition or subtraction and count strokes. [Decade selector](decade.md), [ingress pickup](pickup.md) and [control lines](rigging.md) transmit local movements. Several reductions, catches and actuator inputs remain ideal constraints. |
| Compare, repeat, sign and round | [Arithmetic sequencer](../core/machine.js#L90) compares digits, tests zero, chooses operand order, reads the multiplier and guard digit and decides when to count, shift or stop. |
| Load and programme flow | [Programme sequencer](../core/machine.js#L133) supplies initial numbers, chooses rows and tests for loop exits. [Address resolution](../core/program.js) substitutes the repeated addresses on 21 and 24. Standalone clear strokes use prescribed counts. |
| Cards | [Three trains](../geometry/readers.js#L183) reuse eight visible links each. Holes are cut out of a drawn surface. Their fields come from the programme and load data. No pin bank reads them. |
| Barrel and run-up | The 25-position barrel's studs are generated from the edited deck. Comb motion follows those codes. The flag follows a software zero test. Neither drives the next instruction. |
| Output | The [tape](../geometry/readers.js#L282) displays readings of V21–V24. There is no type selection, impression or paper-feed mechanism. |

## Recommended work order

The linkage designs below are proposed [CONCEIVED] engineering choices. Use a short fault-injection test and a local clearance check at each stage, then rerun the affected integrated audits before adding more hardware.

1. **Establish the common drive and account for unsupported parts.** Lay out the input bearings, crank clearance, shaft, takeoffs and timing relative to the existing cam packs. Replace the floating drum as above. Give every moving assembly a named support and a path to power or to a spring, latch or contact. **Pass when** locking the input stops all powered strokes and disconnecting a takeoff stops its load. A deliberately detached indicator must fail inspection.
2. **Build the magnitude comparator.** Sense the most significant unequal pair of settled wheels, retaining less, equal or greater. Start with remainder P against the shifted divisor J, then cover I against J for signed subtraction. Retract feelers before motion. **Pass when** equality permits one subtraction, a smaller remainder prevents it and breaking a sensing link stops the trial. Test leading zeros, the split between banks and all 17 offsets against an independent digit comparison.
3. **Finish the other Mill decisions and local drives.** Mechanise zero and nine detection, multiplier countdown, quotient advance, sign selection, guard-digit rounding, overflow, division by zero and reset. Close the remaining commanded clutch, direction, ratio and return paths. **Pass when** sensed wheel states determine each next arithmetic stroke, including a rounding carry across several nines.
4. **Make the cards readable.** Define a fixed grid per train, registration holes and unambiguous coding for multiple destinations and restore flags. Give the backing prism relief holes, sprung feelers, latches, a detent and a withdrawal interlock. Start with one variable card for operation 4. Extend to operations and number loading. The same physical hole map must define the visible holes and pin travel. **Pass when** changing only the two address fields reverses division, a blocked pin affects the decoded selection and a misaligned card cannot advance with pins down.
5. **Connect the readers to the control barrel.** Use a fixed set of studded stroke sequences selected by latched operation levers. Couple variable levers to the Store selectors and number pins to digit-setting racks. Drive the comb, detent and indexer from the common shaft. **Pass when** a deck edit changes the sensed instructions without recutting the barrel and one operation can take many turns with the cards locked.
6. **Close the Note G loops.** Fit a run-up latch, reversible prism drive, counters and termination stops. Handle exits at 7, 12 and 23, backing from 23 to 13, the 21 address change from V22 to V23, the 24 destination advancing through V21–V24 and the 25 reset and restart. See [Lovelace's discussion of backing](https://www.gutenberg.org/cache/epub/75107/pg75107-images.html). **Pass when** both modes follow sensed results and deck positions with no runtime row-number shortcuts. Compare the full trace, including intermediate Bernoulli numbers.
7. **Drive the output.** Couple settled result wheels to type selection, impression and a ratcheted tape feed. **Pass when** each printed line survives subsequent wheel changes, and disabling paper feed or impression produces a detectable fault.
8. **Requalify the assembled exhibit.** Cover the moving cards, pins, barrel, supports, power train, comparator and printer alongside the existing audits. Check required contacts and unintended collisions separately. Test loaded and empty paths, starting and stopping, reversals, exact contact boundaries and swept gaps between samples. Replay all four cases headlessly and in the browser, test the editor and checkpoints, and measure frame rate on a named machine. Document remaining idealisations. Fabrication would additionally require torque, grip, spring sizing, tolerances, wear and inertia analysis.

Define the card fields and control signals on paper during step 1 to reserve enough linkage space. The comparator is the next arithmetic job. The main drive comes first in this revised order because the unsupported drum revealed a system-wide missing check.

## Evidence and restart instructions

All four cases were rerun headlessly for this handover, with operation 24 set to **Negate**. V24 is shown to ten decimal places. Counts are useful baselines for the current sequencing and can increase when sensing and printing gain dedicated strokes.

| Mode | Operation 4 | Rows executed | Shaft cycles | Exact target | V24 |
| --- | --- | ---: | ---: | ---: | ---: |
| Single pass | Published V5 ÷ V4 | 36 | 2,037 | 139/630 | +0.2206349206 |
| Single pass | Corrected V4 ÷ V5 | 36 | 2,172 | −1/30 | −0.0333333333 |
| Bootstrap | Published V5 ÷ V4 | 84 | 3,283 | −25621/630 | −40.6682539683 |
| Bootstrap | Corrected V4 ÷ V5 | 84 | 3,614 | −1/30 | −0.0333333333 |

The preceding implementation checkpoint passed 89 Node tests, the production build, four browser cases and the [integrated audits](rigging.md#recorded-coverage). Those audits include 11,015 solids in the transmission inventory and 267,000 sheave checks across 4,450 pickup poses. They are sampled checks of specific mechanisms. The [inventory](../audit/transmission.js) classifies nested reader geometry as fixed obstacles. It does not certify card reading, barrel actuation, support, continuous surface clearance or real-world power requirements.

**Preservation.** The first site release includes the source, tests and handover in Git. Generated reports in `test-results/` are ignored by Git. The [live exhibit](https://bakerpdgit.github.io/Babbage/) is built from `main`.

**Resume.** Open the existing folder. Use Node 22.14 or newer. Run `npm ci` if dependencies are absent, then `npm run dev`. See the [README](../README.md) for browser setup. Use the following commands as needed.

```sh
npm test
node scripts/trace.js --bootstrap --corrected
npm run audit:bench
npm run audit:assembly
npm run audit:integrated
npm run test:browser
npm run build
```

**Suggested prompt for a fresh session**

> Read docs/progress.md and the linked mechanism reports. Preserve the working tree and all four reference cases. Start with work package 1, the supported common drive, cycle indicator and missing-connection tests. Check the crank sweep and actual drive dependencies, then rerun the affected collision audits. Keep the magnitude comparator as the next arithmetic job. Update this handover as each stage passes.
