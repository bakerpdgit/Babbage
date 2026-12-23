# Babbage progress and handover

**Checkpoint after the [selector feasibility review](feasibility.md) and installation of the [pilot amplifiers, powered tappet and pitch clutch](barrel.md#powered-selection).** The working tree includes the [steam drive](steam.md), [comparator](comparator.md), [counters](counters.md), [Mill sign and guard mechanisms](finish.md), [end catches and reset gear](reset.md), [crank control train](train.md) and [reader camshaft](heads.md). The [rear drive](rear.md) adds a barring wheel, a release pin and powered sign, guard and accumulator-zero probes. The [output mechanism](outputs.md) connects the retained readings to the sign differential, J reversal, zero bar and two cam-driven stops. The initial public release predates these changes.

## What counts as finished?

A visitor should be able to load the published Note G cards, turn one input shaft, watch the machine produce the wrong result, swap the two operand selections on operation 4 and run again to obtain −1/30 to the available precision. Keep the sign choice on operation 24 independent. The same machine must work in both single-pass and bootstrap modes.

**Today the numerical experiment works.** The wheel and linkage models do substantial work. A JavaScript sequencer still controls transfers, resets and card flow. The variable-card pins now determine the Store addresses, read modes and destination order. The operation card seats one of four keys to choose the Mill sequence. The number reader sets the initial Store wheels from nineteen measured stops. The programme barrel now selects successive arithmetic strokes. The run-up flag and tape still display decisions or results.

**The mechanical finish line** is one continuous chain of cause and effect. External power moves a shaft. Its timing gear advances and locks a card. Feeler pins read the holes. Latched levers select an operation, addresses and transfers. Barrel studs sequence the Mill. Wheel contacts decide whether to repeat, back up or stop. The result wheels operate the printer. The shaft supplies power throughout, while the cards and levers select where it goes.

The computer still solves the mechanism. It may supply input rotation, calculate contact and restore saved states. It must not silently choose the answer, branch or next actuator in place of a missing linkage. Remove the renderer and execution must continue. Disconnect an essential drive or reader in the mechanical model and the affected operation must fail or change. Exact rational arithmetic stays in verification.

## Where the original milestones stand

| Milestone | Working today | Still open |
| --- | --- | --- |
| 1 · Headless Note G | 25 editable rows, repeated operations, two starting modes, independent corrections, deterministic replay and reference checks | Preserve this baseline while moving decisions into the mechanism. |
| 2 · Six-digit carriage | Separate working exhibit with handwheel, belt, camshaft, racks, warnings, anticipating carry, borrow, springs and latches | Its [assembly audit](assembly-audit.md) applies to that fixture. The full engine has its own drive layout. |
| 3 · Full engine | 17 signed Store columns with 16 digits each, two ingress axes I and J, accumulator A, 32-place product/remainder P, quotient Q with a guard digit, working transfers and Mill strokes | Remaining power takeoffs, remote control transmissions, conditional backing and printing need end-to-end mechanical connections. This is the largest remaining job. |
| 4 · Visitor experience | Editor, fault examples, step and speed controls, Turbo, checkpoints, scrub, cutaways, traces and reference results | Show what the reader sensed, why a branch moved and where a lost drive stopped motion. Finish performance and usability checks after integration. |

### What replaced the floating drum

The former unsupported black cylinder was a cycle indicator. The [proposed steam plant](steam.md) now provides power to the master input. Its flywheel carries the phase marks. The upper mechanism receives the drive through the bored plinth. **Play** opens the regulator, **Pause** shuts it, and the safety valve responds independently. The separate carriage exhibit retains its handwheel. A corrected single pass takes 8,587 turns for 36 executed rows, with barrel motion timed independently of card indexing.

### What actually makes a decision?

| Function | Current source of motion or decision |
| --- | --- |
| Store read, clear-on-read, restore and write-back | [Transmission](transmission.md) with selector forks, zero stops, racks, clutches and return drive. The sequencer requests the route, direction and timing. |
| Addition, subtraction, multiplication and division | [Mill](mill.md) with carry and borrow, repeated shifted addition or subtraction and count strokes. [Decade selector](decade.md), [ingress pickup](pickup.md) and [control lines](rigging.md) transmit local movements. Several reductions, catches and actuator inputs remain ideal constraints. |
| Magnitudes | The [comparator](comparator.md) tests P against the shifted divisor and I against J. A retained latch records pointer displacement relative to the moving scale. It controls I/J ordering and permits or blocks trial subtraction. |
| Multiplier and quotient | The [two heads](counters.md) sense zero and nine. J also tests for a zero divisor. A held reading permits one arithmetic stroke and one count through the pitch stop, selector and clutch. |
| Sign, round and run-up | The [sign and guard probes](finish.md) read the operand signs and the first discarded digit. The sixteen-finger accumulator test inhibits negative zero and supplies the loop condition. The rear camshaft powers the probes and both stop cams. The [sign beam, decision bar and interposers](outputs.md) determine which output is admitted. The barrel selects the active bank and release stroke through ideal linkages. |
| Load and programme flow | [Programme sequencer](../core/machine.js) requests number settings, chooses rows and tests for loop exits. [Address resolution](../core/program.js) substitutes the repeated addresses on 21 and 24. The sequencer requests the reset banks. |
| Overflow and reset | [Retained catches](reset.md) stop the Mill on end carries, borrows, excess product width or quotient overflow. Individual rack stops clear each working register. The [crank cams](train.md) drive the combs, auxiliary strikers, keepers and series steam stop via guided lines. Bank selection and receiver detents remain idealised. |
| Cards | The [operation head](operation.md) has six identity pins and four long pins that move the Mill keys. The [variable head](variable.md) senses addresses and read modes with 120 pins. Both have detents and withdrawal interlocks. The [three trains](../geometry/readers.js) reuse eight visible links each. The [number head](number.md) uses 182 pins and nineteen weighted stops to choose the destination, sign and sixteen figure settings. Prism motion, variable address substitution and remote Store connections are idealised. |
| Barrel and run-up | The [fixed drum](barrel.md) reads the key through one of four stop rods. Eight cams on an extension of the rear shaft power the index roller, detent and comb. The comb slides and 87 matching fences supply arithmetic commands and successor addresses. Two selector rails and their rockers set the cam bank. Five more shaft cams drive the tray, clamp, bail and gauge search. Four additional cams drive the distributor fence and tappet. Opposed bank pulls move the four pitch sleeves. The selected gauge and reference lines set a slotted lever that moves the index roller to the signed radius. The run-up flag follows the accumulator zero indication. Card backing remains under sequencer control. |
| Output | The [tape](../geometry/readers.js) displays readings of V21–V24. There is no type selection, impression or paper-feed mechanism. |

## Recommended work order

The linkage designs below are proposed [CONCEIVED] engineering choices. Use a short fault-injection test and a local clearance check at each stage, then rerun the affected integrated audits before adding more hardware.

1. **Input drive installed.** The steam plant, bearings, coupled flywheel, takeoff to the selector spindle and local attachment tests are in place. Extend support checks to the whole machine as the remaining downstream drives are built. The brake and dwell coupling are ideal.
2. **Magnitude comparator installed.** The two bails and clamped beam compare settled wheels, one place per turn. The stepped collars, contacts, withdrawal timing and crosshead clearance are covered by the [audit](comparator.md). The [reader camshaft](heads.md) now drives the indexing forks, bails, clamp and retractable pin.
3. **Finish the other Mill decisions and local drives.** The [counter heads and pitch stop](counters.md) now handle zero and nine tests, multiplier countdown, quotient advance and the zero-divisor scan. The [Mill output mechanisms](finish.md) now handle sign selection, guard-digit rounding and accumulator zero detection. The [end catches and reset combs](reset.md) have a [common crank takeoff](train.md) with an automatic steam stop. The same takeoff now powers the comparator and counter heads. The [rear camshaft and barring mechanism](rear.md) now drive the sign, rounding and zero probes and provide manual trip recovery. The [clutch bank](routing.md) connects the sensed signs and magnitudes to the input order and receiver timing. The selector case uses ideal internal reductions and return linkages. **Pass when** sensed wheel states determine each next arithmetic stroke, including a rounding carry across several nines.
4. **Make the cards readable.** Operation 4 and the other [variable cards](variable.md) now use the same perforations for rendering and sensing. Swapping two punches reverses the division. Blocked pins change or invalidate the selection. The interlock prevents a transfer with a trapped pin or misregistered sheet. The [operation prism](operation.md) now seats and retains a single Mill key. The [number prism](number.md) holds the sensed address, sign and digits through the setting turn. Each press must withdraw its pins before the next index. The three readers now supply the choices used by the sequencer.
5. **Connect the readers to the control barrel.** The retained key now selects a fixed sequence on the [programme barrel](barrel.md). Engagement requires the index bolt to seat. Couple variable levers to the Store selectors and number pins to digit-setting racks. The rear shaft now drives the comb, detent and indexer. The register, bank selection and signed fork are installed. The tray, clamp, lifting bail and four address gauges are now driven. The Mill pilots, four entry pins, three-stage winders and two planetary differentials now feed the selector and setting slides. Slotted levers amplify each pilot stroke. The shaft now drives the fence and tappet. The bank beams shift the pitch sleeves. The stepped takeoff detents, spring loads and cable stiffness remain ideal. **Pass when** a deck edit changes the sensed instructions without recutting the barrel and one operation can take many turns with the cards locked.
6. **Close the Note G loops.** Fit a run-up latch, reversible prism drive, counters and termination stops. Handle exits at 7, 12 and 23, backing from 23 to 13, the 21 address change from V22 to V23, the 24 destination advancing through V21–V24 and the 25 reset and restart. See [Lovelace's discussion of backing](https://www.gutenberg.org/cache/epub/75107/pg75107-images.html). **Pass when** both modes follow sensed results and deck positions with no runtime row-number shortcuts. Compare the full trace, including intermediate Bernoulli numbers.
7. **Drive the output.** Couple settled result wheels to type selection, impression and a ratcheted tape feed. **Pass when** each printed line survives subsequent wheel changes, and disabling paper feed or impression produces a detectable fault.
8. **Requalify the assembled exhibit.** Cover the moving cards, pins, barrel, supports, power train, comparator and printer alongside the existing audits. Check required contacts and unintended collisions separately. Test loaded and empty paths, starting and stopping, reversals, exact contact boundaries and swept gaps between samples. Replay all four cases headlessly and in the browser, test the editor and checkpoints, and measure frame rate on a named machine. Document remaining idealisations. Fabrication would additionally require torque, grip, spring sizing, tolerances, wear and inertia analysis.

Next, address the [feasibility findings](feasibility.md) before reusing the selector. Start with the two pitch locks. A 0.24 mm blade fills a 0.24 mm slot, so even the estimated 0.029–0.036 mm of free reversal can prevent seating. Give the blade a lead-in and a compliant approach, require positive registration under either direction of error and test a blocked lock. Then allow controlled deceleration at the gauge stops and check the high pressure angles on the late fork and comb. Detail the remaining pilot detents at the Mill cases. Connect variable and number outputs to the remote Store selectors after those checks. The sequencer still controls card motion and repeated addresses.

## Evidence and restart instructions

All four cases were rerun headlessly for this handover, with operation 24 set to **Negate**. V24 is shown to ten decimal places. Counts are useful baselines for the current sequencing and can increase when sensing and printing gain dedicated strokes.

| Mode | Operation 4 | Rows executed | Shaft cycles | Exact target | V24 |
| --- | --- | ---: | ---: | ---: | ---: |
| Single pass | Published V5 ÷ V4 | 36 | 7,600 | 139/630 | +0.2206349206 |
| Single pass | Corrected V4 ÷ V5 | 36 | 8,587 | −1/30 | −0.0333333333 |
| Bootstrap | Published V5 ÷ V4 | 84 | 14,344 | −25621/630 | −40.6682539683 |
| Bootstrap | Corrected V4 ÷ V5 | 84 | 16,918 | −1/30 | −0.0333333333 |

The [output sweep](outputs.md) checks 6,099 poses and 196 stop contacts. The [clutch sweep](routing.md) covers 6,797 poses. The [variable reader sweep](variable.md) checks 4,666 poses and 559,920 pin positions. The [operation reader](operation.md) checks 6,126 poses, 61,260 pin positions and 24,504 key positions. The [number reader](number.md) checks 11,261 poses, 2,049,502 pin positions and 213,959 stop positions. The [barrel sweep](barrel.md) checks 65,004 poses across 60 combinations of key and transition, including 520,032 main cam readings, 325,020 decoder cam readings, 260,016 pilot cam readings and 7,140 observations of index roller contact. The drive checks include 2,210,136 mesh registrations. A further 434 live Mill handoffs are checked separately. The eighteen reports total 151,440 sampled poses, including repeated configurations. The [comparison breakdown](comparator.md#programme-timing) and [counter breakdown](counters.md#verification) separate the sensing turns. The [rear drive and barring sweep](rear.md) covers 4,009 poses and all three manual recoveries. The [reader camshaft sweep](heads.md) covers 6,777 poses and 223,641 cam contacts. The [crank control sweep](train.md#evidence-and-limits) checks 4,859 poses and 68,026 cam contacts across both assemblies. The [reset and overflow sweep](reset.md#verification) checks 5,404 poses. The counter sweep checks 3,236 poses. The [sign and guard sweep](finish.md#verification) checks 4,463 poses. The [steam drive](steam.md) has a dedicated 721-pose audit. The remaining [integrated checks](rigging.md#recorded-coverage) include 12,931 solids in the transmission inventory and 267,000 sheave checks across 4,450 pickup poses. They are sampled checks of specific mechanisms. The [inventory](../audit/transmission.js) classifies nested reader geometry as fixed obstacles. All three card readers and the barrel have separate moving sweeps. Power takeoffs for the card readers, continuous surface clearance and real-world power requirements remain open.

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
npm run audit:rear
npm run audit:outputs
npm run audit:feasibility -- 1
npm run audit:barrel
npm run audit:number
npm run audit:operation
npm run audit:variable
npm run audit:routing
npm run audit:integrated
npm run test:browser
npm run build
```

**Suggested prompt for a fresh session**

> Read docs/progress.md, docs/feasibility.md and docs/barrel.md. Stay on High for the pitch locks, backlash and gauge stops. Preserve both exhibits, all four Note G results, manual product-trip barring at 270° and the seated comb during word exchange. Inspect core/actuator.js, core/decoder-power.js, geometry/lever.js, audit/decoder.js and audit/feasibility.js. Provide positive registration under lost motion in either direction. Prove a failed lock prevents roller contact. Rerun the integrated collision checks and update this handover.
