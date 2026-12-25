# Babbage progress and handover

**Checkpoint: Stages 1 to 17 are done.** The second plan gave the [division countdowns](countdown.md) wheels of their own, the older Mill cams their [spacers](spacers.md) and the command plungers their [keys](keys.md). A missing part of the Store drive, the Mill carriage or the reset combs now shows itself [through its motion](transmission.md#when-a-part-is-missing). Stage 15 added the [two guides](#stage-15--guides-printout-and-slow-motion--done), a printout in the panel and full detail at slow speeds. Stage 16 sharpened the picture and set Note G as it was printed. In [Stage 17](#stage-17--missed-by-the-motion--done) the last checks on the names of parts went, so every loss now shows itself in the motion. The [pitch locks and gauge stops](barrel.md#pitch-locks) are driven, every drawn part is listed in the [parts ledger](parts.md), and one [card camshaft](cards.md) moves all three card readers. The holes in a card now reach the Store through the [store selector](address.md), and the [loop gear](backing.md) turns, reverses or stops the card chain. A [supervising barrel](supervisor.md) orders every stroke, and a [printer](printer.md) keeps the results on paper. Earlier work added the [steam drive](steam.md), [comparator](comparator.md), [counters](counters.md), [Mill sign and guard mechanisms](finish.md), [end catches and reset gear](reset.md), [crank control train](train.md), [reader camshaft](heads.md), [rear drive](rear.md), [output mechanism](outputs.md) and [powered barrel selection](barrel.md#powered-selection). The [stage log](#stage-log) records what each stage changed. Commit `7519528` holds the first ten stages, `f078a5f` the next four `f6fe0bf` Stage 15 `616afb1` and `0c38694` most of Stage 16.

## What counts as finished?

A visitor should be able to load the published Note G cards, turn one input shaft, watch the machine produce the wrong result, swap the two operand selections on operation 4 and run again to obtain −1/30 to the available precision. Keep the sign choice on operation 24 independent. The same machine must work in both single-pass and bootstrap modes.

**Today the numerical experiment works.** The wheel and linkage models do substantial work. A [supervising barrel](supervisor.md) orders transfers, resets and card flow. The variable-card pins now determine the Store addresses, read modes and destination order. The operation card seats one of four keys to choose the Mill sequence. The number reader sets the initial Store wheels from nineteen measured stops. The programme barrel now selects successive arithmetic strokes. The variable card's control holes choose the next card and whether to print.

**The mechanical finish line** is one continuous chain of cause and effect. External power moves a shaft. Its timing gear advances and locks a card. Feeler pins read the holes. Latched levers select an operation, addresses and transfers. Barrel studs sequence the Mill. Wheel contacts decide whether to repeat, back up or stop. The result wheels operate the printer. The shaft supplies power throughout, while the cards and levers select where it goes.

The computer still solves the mechanism. It may supply input rotation, calculate contact and restore saved states. It must not silently choose the answer, branch or next actuator in place of a missing linkage. Remove the renderer and execution must continue. Disconnect an essential drive or reader in the mechanical model and the affected operation must fail or change. Exact rational arithmetic stays in verification.

## Where the original milestones stand

| Milestone | Working today | Still open |
| --- | --- | --- |
| 1 · Headless Note G | 25 editable rows, repeated operations, two starting modes, independent corrections, deterministic replay and reference checks | Preserve this baseline while moving decisions into the mechanism. |
| 2 · Six-digit carriage | Separate working exhibit with handwheel, belt, camshaft, racks, warnings, anticipating carry, borrow, springs and latches | Its [assembly audit](assembly-audit.md) applies to that fixture. The full engine has its own drive layout. |
| 3 · Full engine | 17 signed Store columns with 16 digits each, two ingress axes I and J, accumulator A, 32-place product/remainder P, quotient Q with a guard digit, working transfers and Mill strokes | The items listed as still ideal in the [parts ledger](parts.md). |
| 4 · Visitor experience | Editor, fault examples, step and speed controls, Turbo, checkpoints, scrub, cutaways, traces and reference results | Show what the reader sensed, why a branch moved and where a lost drive stopped motion. Finish performance and usability checks after integration. |

### What replaced the floating drum

The former unsupported black cylinder was a cycle indicator. The [proposed steam plant](steam.md) now provides power to the master input. Its flywheel carries the phase marks. The upper mechanism receives the drive through the bored plinth. **Play** opens the regulator, **Pause** shuts it, and the safety valve responds independently. The separate carriage exhibit retains its handwheel. A corrected single pass takes 8,743 turns for 36 executed rows, with barrel motion timed independently of card indexing.

### What actually makes a decision?

| Function | Current source of motion or decision |
| --- | --- |
| Store read, clear-on-read, restore and write-back | [Transmission](transmission.md) with selector forks, zero stops, racks, clutches and return drive. The sequencer requests the route, direction and timing. |
| Addition, subtraction, multiplication and division | [Mill](mill.md) with carry and borrow, repeated shifted addition or subtraction and count strokes. [Decade selector](decade.md), [ingress pickup](pickup.md) and [control lines](rigging.md) transmit local movements. Several reductions, catches and actuator inputs remain ideal constraints. |
| Magnitudes | The [comparator](comparator.md) tests P against the shifted divisor and I against J. A retained latch records pointer displacement relative to the moving scale. It controls I/J ordering and permits or blocks trial subtraction. |
| Multiplier and quotient | The [two heads](counters.md) sense zero and nine. J also tests for a zero divisor. A held reading permits one arithmetic stroke and one count through the pitch stop, selector and clutch. |
| Sign, round and run-up | The [sign and guard probes](finish.md) read the operand signs and the first discarded digit. The sixteen-finger accumulator test inhibits negative zero and supplies the loop condition. The rear camshaft powers the probes and both stop cams. The [sign beam, decision bar and interposers](outputs.md) determine which output is admitted. The barrel selects the active bank and release stroke through ideal linkages. |
| Load and programme flow | The [loop gear](backing.md) chooses the next card and stops the engine. The [store selector](address.md) finds each column. The [supervising barrel](supervisor.md) couples each stroke in turn and chooses the banks to reset. |
| Overflow and reset | [Retained catches](reset.md) stop the Mill on end carries, borrows, excess product width or quotient overflow. Individual rack stops clear each working register. The [crank cams](train.md) drive the combs, auxiliary strikers, keepers and series steam stop via guided lines. Bank selection and receiver detents remain idealised. |
| Cards | The [operation head](operation.md) has four long pins that move the Mill keys. The [variable head](variable.md) senses addresses and read modes with 91 pins. Both have detents and withdrawal interlocks. The [three trains](../geometry/readers.js) reuse eight visible links each. The [number head](number.md) uses 158 pins and nineteen weighted stops to choose the destination, sign and sixteen figure settings. A [camshaft](cards.md) drives all three prisms and presses. Sheathed wires join the readers to the Store, and they never stretch. |
| Barrel and run-up | The [fixed drum](barrel.md) reads the key through one of four entry pins. Eight cams on an extension of the rear shaft power the index roller, detent and comb. The comb slides and 55 matching fences supply arithmetic commands and successor addresses. Two selector rails and their rockers set the cam bank. Five more shaft cams drive the tray, clamp, bail and gauge search. Four additional cams drive the distributor fence and tappet. Opposed bank pulls move the four pitch sleeves. The selected gauge and reference lines set a slotted lever that moves the index roller to the signed radius. The accumulator's zero bar sets the run-up latch of the loop gear. |
| Output | The Store racks carry the types of the [printer](printer.md). A print hole in a card couples one stroke, which sets the types from the accumulator, presses the paper and winds it on. |

## Recommended work order

The linkage designs below are proposed [CONCEIVED] engineering choices. Use a short fault-injection test and a local clearance check at each stage, then rerun the affected integrated audits before adding more hardware.

1. **Input drive installed.** The steam plant, bearings, coupled flywheel, takeoff to the selector spindle and local attachment tests are in place. Extend support checks to the whole machine as the remaining downstream drives are built. The brake and dwell coupling are ideal.
2. **Magnitude comparator installed.** The two bails and clamped beam compare settled wheels, one place per turn. The stepped collars, contacts, withdrawal timing and crosshead clearance are covered by the [audit](comparator.md). The [reader camshaft](heads.md) now drives the indexing forks, bails, clamp and retractable pin.
3. **Finish the other Mill decisions and local drives.** The [counter heads and pitch stop](counters.md) now handle zero and nine tests, multiplier countdown, quotient advance and the zero-divisor scan. The [Mill output mechanisms](finish.md) now handle sign selection, guard-digit rounding and accumulator zero detection. The [end catches and reset combs](reset.md) have a [common crank takeoff](train.md) with an automatic steam stop. The same takeoff now powers the comparator and counter heads. The [rear camshaft and barring mechanism](rear.md) now drive the sign, rounding and zero probes and provide manual trip recovery. The [clutch bank](routing.md) connects the sensed signs and magnitudes to the input order and receiver timing. The selector case uses ideal internal reductions and return linkages. **Pass when** sensed wheel states determine each next arithmetic stroke, including a rounding carry across several nines.
4. **Make the cards readable.** Operation 4 and the other [variable cards](variable.md) now use the same perforations for rendering and sensing. Swapping two punches reverses the division. Blocked pins change or invalidate the selection. The interlock prevents a transfer with a trapped pin or misregistered sheet. The [operation prism](operation.md) now seats and retains a single Mill key. The [number prism](number.md) holds the sensed address, sign and digits through the setting turn. Each press must withdraw its pins before the next index. The three readers now supply the choices used by the sequencer.
5. **Connect the readers to the control barrel.** The retained key now selects a fixed sequence on the [programme barrel](barrel.md). Engagement requires the index bolt to seat. Couple variable levers to the Store selectors and number pins to digit-setting racks. The rear shaft now drives the comb, detent and indexer. The register, bank selection and signed fork are installed. The tray, clamp, lifting bail and four address gauges are now driven. The Mill pilots, four entry pins, three-stage winders and two planetary differentials now feed the selector and setting slides. Slotted levers amplify each pilot stroke. The shaft now drives the fence and tappet. The bank beams shift the pitch sleeves. The stepped takeoff detents, spring loads and cable stiffness remain ideal. **Pass when** a deck edit changes the sensed instructions without recutting the barrel and one operation can take many turns with the cards locked.
6. **Note G loops closed.** The [loop gear](backing.md) has a run-up latch, a rocker with three notches, landing noses and a second trip valve. Both moving addresses are mechanical. See [Lovelace's discussion of backing](https://www.gutenberg.org/cache/epub/75107/pg75107-images.html).
7. **Output driven.** The [printer](printer.md) takes its figures from the accumulator through the Store racks. Each line survives later wheel changes, and a lost feed or impression spoils the sheet.
8. **Requalify the assembled exhibit.** Cover the moving cards, pins, barrel, supports, power train, comparator and printer alongside the existing audits. Check required contacts and unintended collisions separately. Test loaded and empty paths, starting and stopping, reversals, exact contact boundaries and swept gaps between samples. Replay all four cases headlessly and in the browser, test the editor and checkpoints, and measure frame rate on a named machine. Document remaining idealisations. Fabrication would additionally require torque, grip, spring sizing, tolerances, wear and inertia analysis.

## Stage log

The first plan had ten stages. A second plan, Stages 11 to 14, takes up what the [parts ledger](parts.md) still calls ideal. The owner asked on 24 December 2026 for Stages 2–10 to go ahead without input. Each entry records the choices made, so they can be reviewed later.

### Stage 1 · Pitch locks, gauge stops and steep cams · done

- **Locks.** A third pair of pilot cams, a 1:10 lever, two rockers and four tapered blades now seat both scales. See [pitch locks](barrel.md#pitch-locks).
- **Lost motion is an input.** Machine option `slack` sets the play on each slide. The default takes the largest estimated errors, opposed.
- **Interlock.** Both blades must seat before a tongue frees the disc yoke. Taking away any part of the chain leaves the barrel still.
- **Gauge stops.** Sprung noses replace the instant stop. The hardest stop at 1 rpm is 8.8 m/s².
- **Steep cams.** Choice: 3:1 levers on the present cams instead of 2:1 levers on larger ones, because there was no room for larger discs. Pressure angles fell from 58.7° to 29.3°.
- **Older faults found.** An audit gap had hidden 19 overlaps between the barrel drive and its neighbours. They are fixed. See the [barrel notes](barrel.md#verification-and-remaining-work).
- **Checks.** The barrel stage check passed, including the 65,004-pose sweep. All four programmes match their saved results and turn counts.

### Stage 2 · The parts ledger · done

- **Register.** [`core/parts.js`](../core/parts.js) names 5,111 removable parts. A name outside it is refused, so a misspelt part can no longer pass as harmless.
- **Every solid has a purpose.** [`audit/parts.js`](../audit/parts.js) sorts all 17,480 drawn solids into working parts, fixed supports and trim. A solid without an entry fails the test.
- **Trials.** `node scripts/parts.js` takes out each part in turn, starting one turn before it is first needed. All 5,034 parts that the five trial programmes reach stop the engine.
- **The honest limit.** For about 1,260 parts the solver reads a shape or a position. The other 3,700 are still noticed by a check on their name. The [ledger](parts.md) lists both, and the nine choices which have no hardware.
- **Choice.** The check on names stays for later stages. New mechanisms from Stage 3 on must fail through their motion wherever that is practical.

### Stage 3 · Card drive · done

- **One camshaft moves the cards.** Fourteen cut discs index, lock, press and withdraw all three readers. The timing formulas are gone. See the [card camshaft](cards.md).
- **Choice: sliding spacers, not clutches.** The shaft turns all the time. Three gate bars put spacers under the tappets wanted for a card, number or load stroke.
- **Choice: one card per turn.** The chain passes over the cards in between when it runs back, so each backing takes ten more turns. The four programmes rose by 9 or 36 turns. Every value in the saved traces is unchanged.
- **Missing parts.** Each of the 100 or so named parts in the drive stops the engine through its motion. None is noticed by name.
- **A fault in the new audit.** Its first version missed collisions on the edge of a shared region and parts buried inside others. It had passed a drive with tilted axles, sunken posts and two real collisions. The audit and the drive are both corrected, and tests now displace parts to prove that the audit notices.
- **Still open.** Code still chooses the gate bar and the direction. Stages 5 and 6 replace that.
- **Checks.** The stage check passed in 38 jobs. The first browser run showed 60 ms pauses while card textures were read back, which are cured.

### Stage 4 · Addresses to the Store · done

- **The holes move the rods.** Feelers read the pins, five code bars take up the address, and one of the sprung plates enters its notches. That plate alone connects a press bar to a selector rod. See the [store selector](address.md).
- **No card is punched again.** `resolveCard()` is gone. Code 25 means V20+n and follows a stepped cam on V3. Code 26 means V22+k and moves on by a ratchet after each use.
- **Choice: one address stroke for each operand and destination.** This keeps the reader to six feelers instead of 120 wires. It adds 110 turns to a single pass and 260 to a bootstrap run. Every value in the saved traces is unchanged.
- **Choice: the pins are the memory.** The variable pins stay in the card until the next one is due, held by a catch.
- **Faults found by the checks.** The ratchet moved too early. A lost return spring went unnoticed. A rack struck the withdrawn digit stops. One wire ran into its own bar. All four are corrected.
- **Checks.** All 59 jobs of the stage check passed, in two parts. The first run was stopped after the computer ran short of memory. Two barrel tests had counted strokes and needed a correction, and they then passed. The long sweeps now start fewer workers when memory is short.

### Stage 5 · Loops and stopping · done

- **No row numbers are left.** Control holes in the variable cards make the chain run ahead, run back or stop. A loop starts wherever its landing hole is. See the [loop gear](backing.md).
- **Choice: one judge stroke for each card.** It tests the last result, V3 and the control holes. It adds 36 or 84 turns to a run. Every value in the saved traces is unchanged.
- **Choice: two thrust pins on one latch.** An exit hole acts only after a zero, and a back hole only after any other result. An earlier design moved the rocker back later in the same stroke, and could have driven it both ways.
- **Choice: the limit is a hole too.** Card 25 carries it. It reads the stepped cam on V3 that Stage 4 added, so the engine stops when V3 passes 4.
- **Choice: decks of 2 to 63 cards.** Six holes number a card, which sets the upper limit. A deck with an exit or back hole and no landing for it is refused.
- **Checks.** This was a full batch of 70 jobs. The first run passed 64 of the first 69. The other five failed on the checks themselves: tests and audits that did not yet expect the new stroke, or allowed too little play. They passed after correction. The browser check passed on its fourth run.
- **Faults found by the checks.** The stop valve's lever turned the wrong way in the drawing. A restart point lost its card number after going back. Two labels in the browser test were out of date.
- **A misread result.** The first fine sweep of this gear failed on the reversing bar and was at first taken for a pass. Later that sweep was also described as passed before it had finished. It has since passed.

### Stage 6 · Supervising barrel · done

- **The sequence is a drum.** Twenty flats, 23 rails and six fingers order the strokes of a card. `programme()` only asks which rails are forward. See the [supervising barrel](supervisor.md).
- **Commands are lugs.** Each fence of the programme barrel presses up to three of 23 rails, and these choose the movement of the Mill. The `switch` is gone.
- **Choice: turn counts stay the same.** The drum moves on during the last tenth of each turn, so ordering takes no strokes of its own. All four saved traces match.
- **Choice: floating beams.** The first design hung a key on each rail. It would have jammed, because the run rocker and the programme barrel come to rest after the rail has moved.
- **Choice: 20 long sheathed lines** run from the drum to real gates, and eleven more serve its feelers and bars. A route search laid them. The 23 lines from the command rails to the Mill came later, with Stage 8.
- **Faults found by the checks.** See the [notes](supervisor.md#checks). The parts trials also changed: a part is now tried in every programme that uses it, and extra turns count as a fault. Three new decks use the parts that Note G does not.
- **Two drawing faults found late.** The two pilots of the Mill hung in the air for half of each stroke. Each now has a sleeve that props its plate open, and a spring that shuts it. In the last degree of a turn the gates did not yet follow their rails, by up to 0.4 mm. The fine sweep found that one in the second stage check.
- **Checks.** Second stage check, 44 jobs from a frozen copy: 41 passed. `sweep:supervisor` failed on the fault above, which is now fixed. I stopped `script:parts` after an hour, because it ran whole programmes before trying the short decks, and `smoke` had not started. All three run again in the check of Stage 7, on the later sources.

### Stage 7 · Printer · done

- **Choice: the Store racks carry the types.** A read already brings each rack to rest at its own digit, so 17 bars of type and one cam are enough. No second set of figure wheels is needed. See the [printer](printer.md).
- **Choice: the paper moves, not the types.** One carriage holds the platen, paper and inked cloth. Its return stroke works the pawl that winds the paper on, so there is no separate feed cam.
- **Choice: printing is a hole in a card.** Card 24 of Note G has it, so each result is printed before it goes to the Store. This adds one turn per printed line. Every saved value is unchanged.
- **Choice: the old output tape is gone.** It showed the wheels of V21–V24 without any mechanism. The Machine state window now lists the printed sheet.
- **Fault found by the audit.** The first pawl was flat and cut into the ratchet. It now has a relieved edge, and the solver uses the same one. Its order line also crossed another sheath. It now runs 4 mm further forward.
- **Checks.** The stage check was stopped after 19 minutes, with two of 46 jobs passed. The supervisor sweep had grown to 12 GB of memory and starved the computer. The clash search now keeps triangles as plain numbers, and builds them only where a surface comes near. It finds the same contacts at the same points, with about 60 MB instead of 1.4 GB for the first pose. The full batch of Stage 8 replaces that check.
- **Two drawing faults found by the full batch.** During a print the fork of the accumulator, its zero stop and its sign wheel stayed at home in the drawing, while the solver had moved them. The old clutch sweep noticed that a rod had left its fork by 0.03 mm. The [printer audit](../audit/printer.js) now measures all four. The platen was cut with too few sides, so its face stood up to 0.031 mm out as it turned.

### Stage 8 · Closing gaps and requalifying · done

- **Lines to the Mill.** Each of the 23 command rails now has a sheathed line, a plunger and a return spring at the camshaft which obeys it. See the [supervising barrel](supervisor.md).
- **Card chains.** All eight visible links of each chain are now parts. Without one, the chain runs off at the first pull. No working solid is left without a part.
- **A gap found by the parts trial.** The index bar has a spring which nothing needed in Note G. A new small deck counts V3 down and shows its loss. The solver had ignored it.
- **Choice: list what stays ideal, with the reason.** The [parts ledger](parts.md#still-ideal) names seven items. The largest are the keys between the plungers and the cam spacers, and the two countdowns in division. Many other parts are still missed by name rather than by shape, and the ledger counts them.
- **A gap in the trials.** Note G uses two of the three places of the advancing column, so nothing showed that the third needs its plate and spring. A deck of three cards now does. In the last complete trial 5,787 of the 5,864 parts stop the engine when they are missing. The other 77 are not used by any trial programme.
- **Checks.** The full batch had 76 jobs and took 63 minutes. 73 passed, among them the parts trial, the browser test and the frame rate. Three failed: `sweep:routing` and `sweep:printer` on the two faults listed under Stage 7, and `test:engine-clearance` because its stand-in for the page could not draw type. After the corrections, all 17 checks that draw a print stroke passed, the browser test and frame rate included. The other sweeps were not run again, because nothing they draw has changed.

### Stage 9 · Smooth 2 and 3 rev/s · done

- **Speeds.** The list now offers 2 and 3 rev/s.
- **The aim is every tick of the screen.** A 60 Hz screen shows a 20 ms frame for one tick and the next for two, so 50 frames a second still stumbles. The [picture](../geometry/picture.js) gives up smooth edges first and sharpness second while the engine runs, and only as far as needed. A paused engine is always drawn at its best.
- **Less work for each frame.** Parts which have not moved are skipped, and the renderer gets a short list instead of 9,000 nodes. The [reflections](../geometry/room.js) come from a cube texture, which halves their cost. Still pictures match the old ones to within 1 per cent of full brightness on average.
- **Fault found by that comparison.** For a while the simpler distant shapes were chosen before the parts had a position, and round bases became hexagons. The [drawing test](../test/drawing.test.js) now covers it.
- **Result.** On the GT 710, with no other program using it, in a 1920 × 1000 window. No frame took longer than 33 ms. A later run in a smaller window had one gap of 46 ms, in the card view.

  | View | Speed | Frames a second | Longest gap |
  | --- | --- | ---: | ---: |
  | Whole engine | 1, 2 and 3 rev/s | 57 | 27 ms |
  | Printer | 3 rev/s | 59 | 21 ms |
  | Decoder | 3 rev/s | 60 | 20 ms |
  | Mill | 3 rev/s | 42 | 28 ms |
  | Cards | 3 rev/s | 35 | 33 ms |

- **Limits.** The whole engine reaches this at 72 per cent of full sharpness without smoothed edges. The Mill and card views are already at the lowest setting, 60 per cent. Other programs which use the graphics card slow all of them. With two busy windows open the engine fell to 24 frames a second.

### Stage 10 · Programme library · done

- **Choice: any programme runs on the same mechanisms.** The [library](programmes.md) has eight short examples which print their results. Note G stays the default.
- **Choice: a programme is plain text.** One line makes one pair of cards. The writing desk shows the punched cards, names the line of any mistake, and works the programme out on paper first.
- **Choice: the page keeps the last twelve programmes** in this browser, and saves or opens `.txt` files.
- **Checks.** Each example prints the same on the engine as on paper. The browser test now chooses an example, writes a programme and finds it again. It passed in the full batch.

### Stage 11 · Countdowns · done

- **What was ideal.** Division moved the divisor down one decade after another, looked for its first digit row by row and compared place by place. The solver kept those three counts in variables. No wheel stood for them.
- **Choice: three ratchet wheels over the reader shaft** [CONCEIVED]. One each for the decade, the row and the place. A tappet rises once a turn. One of two spacers couples it to the pawl, which moves the wheel by a tooth, or to the click, which lets a spring turn the wheel home. The [countdown page](countdown.md) explains them.
- **Choice: cords, not levers, carry the count away.** Each wheel winds a cord by 1 mm or ½ mm for a tooth. Pins on the cords set the stops of the decade comb and of the reading heads. The last levers, from the pins to the heads, are not drawn yet.
- **Choice: the end of a scan is a pin.** Three pins on the place wheel meet three feelers. The solver no longer knows which place is the last.
- **Found by the audit.** The place wheel needed 36 teeth instead of 32, because its end pin rested in a feeler. Its cam had a flank of 46° and now has 30°. The pin which ends a scan arrives while its spacers are held under load, so it tips a sprung finger first. Seven springs turned out to do nothing and are gone.
- **Result.** 89 new parts. Each one was taken away in turn, and every loss stops the engine or spoils a result through its motion. The [audit](../audit/countdown.js) covers 316 solids. All four programmes give the same values in the same number of turns.

### Stage 12 · Spacers of the older Mill cams · done

- **What was ideal.** The spacers of the crank, clutch, comparator and counter cams slid at fixed angles of the shaft, and 53 discs had no spacer at all. Any of them could have been left out without anything going wrong.
- **Choice: rails, springs and bails** [CONCEIVED]. A spring pushes each rail of fingers in, and a bail with a cam of its own pushes it out again. The bail waits until the next command has dropped. See the [spacers page](spacers.md).
- **Choice: a feeler for each limit test.** It goes in past a plate on the receiver, or is stopped by it. A key under the striker, pushed in by the command for the test, decides which test counts.
- **Choice: one closing slide.** Every stop now shuts the steam at 315°. The two limit tests used to do it at 270° through a second disc.
- **Four drives start later.** The fork of the cam packs, the shuttle, the pickup gates and the index clutches used to move before the command had settled. They now wait until 5° or later.
- **Found by the checks.** The magnitude dog moved after the late rails had gone in, so a rail could have read the old answer. It now moves earlier. A stop latch overlapped its receiver by 1 mm, and the first quotient key stood in the way of the Mill's upper spine.
- **Result.** Every new part is missed through its motion. All four programmes give the same values in the same number of turns.

### Stage 13 · Keys at the plungers · done

- **What was ideal.** The 23 command lines ended at plungers beside the cams. The solver combined their names with the signs, the larger operand and the zero test, and then moved spacers.
- **Choice: slotted blades** [CONCEIVED]. Each plunger pushes a blade across all the rails. A rail carries a tooth for every blade it must ask, and its spring takes it in only if every tooth finds its slot. See the [notes on the keys](keys.md).
- **Choice: floating beams for the answers.** The signs, the larger operand and the digit of J each move one end of a beam, and a plunger the other. The blade hangs in the middle. Two longer beams set the ingress shuttle and the fork of the cam packs.
- **Choice: 22 command rails instead of 23.** *Add*, *round* and *stamp* followed from other rails. *Pick* is new, because every pickup needs its cam pack. The guard rail is now two, one for P and one for Q.
- **The solver reads the rails, not the command.** It takes the stroke from the spacers which went in. Two at once is a fault, and so is a pack or an ingress which does not fit the stroke.
- **Found by the audit.** The shuttle moved too little on the side of J, and its pad struck a spring seat. The teeth had too little play in their slots.
- **Still ideal.** When P or Q hands its result to the accumulator, the plunger tells the solver so. No linkage is drawn for this.
- **Result.** 39 new parts, each missed through its motion. All four programmes give the same values in the same number of turns.

### Stage 14 · Shape, not name · done

- **What was ideal.** A list of names decided what happened when a part of the Store drive, the carriage or the reset combs was missing. The solver looked the name up and stopped. The motion played no part.
- **First, the false names.** 391 names had no solid of their own, such as the stops of P and Q and a separate drive for each reset. They are gone. Parts which had been drawn without a name now have one. A test compares the names with the number of drawn solids.
- **Choice: one model of a rack.** It asks three things: does the crosshead take the rack along, does a stop meet the wheel at zero, and is the wheel's clutch closed? A missing part changes one of the answers. The rack then stays at home or runs on for nine pitches, and the wrong figure does the rest. See [when a part is missing](transmission.md#when-a-part-is-missing).
- **Choice: the carriage passes on only what it is given.** A lost pin, probe, bridge, wire or relay ends the lift there. A lost key or sector leaves the wheel where it was. The [Mill page](mill.md#when-a-link-is-missing) works through 99 + 1.
- **Choice: the solver's own proofs apply to a complete engine only.** Checks such as *Digit rack missed its stop* compare the wheels with the arithmetic. No part does that, so a faulty engine now goes on with its wrong figure.
- **New trial decks.** One has a figure in every place of every column. One carries through every place of A and P. One divides to a figure in every place, and seven overflow by one place.
- **Found by the trials.** A search for the closing slide's spacer asked for a part which does not exist. The rear probe of the accumulator had a pawl in the register and none in the drawing. Both names are gone.
- **Two sets of parts are not missed.** The clutch and rack of place 31 of P only clear that wheel, and the width limit stops the engine whenever it holds a figure. The units places have a key and a sector but never receive a carry.
- **Result.** The register has 5,599 parts. A check on the name alone now stops 1,702 of them, against 4,762 before. Of the rest, 3,856 are missed through their motion, 6 have no effect and 35 are not reached. All four programmes give the same values in the same number of turns.

### Stage 15 · Guides, printout and slow motion · done

- **Field Guide.** It now begins with Babbage and Lovelace, what was built and what survives, the parts of the Engine with pictures of ours, how true to the period our build is, how the simulation works, whether such a machine could be built, and why it matters. The old notes on each view come last. The text is in [field-guide.html](../ui/field-guide.html), and its facts were checked against the sources it links to. Judgements are marked as ours.
- **Programming Guide.** Ten short lessons, the instruction set, a house style, common mistakes and three exercises, in [programming-guide.html](../ui/programming-guide.html). Each programme in the text becomes a [small machine](../ui/guide.js) which shows the Store before a card, the sum in the Mill and the Store after it. **Load into the Engine** puts the same cards on the real mechanism.
- **Choice: the small machine works on paper.** `walk` in [programmes.js](../ui/programmes.js) obeys one card at a time, and the rehearsal in the writing desk uses it too. The [test](../test/guides.test.js) runs every lesson on the engine and compares each column after each card.
- **Wording.** We say *construction*, not *reconstruction*, because no complete design survives to copy. Henry Babbage wrote in 1888 that a carriage mechanism of twenty-nine figures existed.
- **Printout.** The panel shows the printed lines from left to right, with the card which printed each. It reads the paper in the solver.
- **Opening the Engine.** The page ran the whole programme once to find its length, and stood still for it. A [worker](../core/ahead.js) now does that on a second machine and sends back every card boundary. The engine is on view after the parts are built. Turbo goes on from the last boundary the worker found and makes the final strokes itself. Two brass wheels turn while there is something to wait for. They run on the compositor, so they keep turning while the page is busy.
- **Slow motion.** Up to 1.25 rev/s the [picture](../geometry/picture.js) now draws every second or third tick of the screen instead of every one, and spends the time on sharpness and smooth edges. ¼ rev/s is at the top of the list.
- **Faster drawing.** [Batches](../geometry/batch.js) share the corners of neighbouring faces, which almost halves the work for the graphics card.
- **Fault found: lost parts on sharp screens.** A part which was hidden while the picture changed from simple to full shapes kept an old position. On a high-density screen the steam plant could vanish. The [drawing test](../test/drawing.test.js) covers it.
- **Fault found: lines across the cards.** The lines to the Store and Mill crossed the close views of a single card reader. Those six views now leave them out.

### Stage 16 · A sharper picture, and Note G as printed · done

- **Only what moves is drawn again.** While the camera rests, most of the Engine stands still. The page now [keeps a picture](../geometry/still.js) of the parts at rest, with their depths, and draws only the moving parts over it. A part that starts to move leaves a hole in the kept picture, and only the pixels of that hole are drawn again. A part that has rested for eight turns is added back. The kept picture has twice the points of the screen each way.
- **Less arithmetic for each picture.** The page no longer works out places, colours and finishes that have not changed.
- **Choice: hidden parts are not looked for.** Leaving out what stands behind something else was the other idea. The Engine is mostly open frames and thin rods, so we expected little to be wholly hidden, and looking for it costs time in every picture. We did not build or time it.
- **Picture menu.** It stands under the view list. **Full render** keeps four samples in every pixel. **Quality 2** to **Quality 4** use less. **Automatic** trades detail for smooth motion. **Simplified engine** is as sharp as the full render, but leaves out every part smaller than six points on the page. If a picture takes too long, all but Automatic keep their quality and show each picture for longer. The menu changes only the drawing. The mechanism is always complete. The browser remembers the choice.
- **Measured on a GeForce GT 710.** With the full render the whole engine, the Mill and the cards now hold 60 pictures a second at 1 rev/s, where the whole engine had 30. Every view in the [frame rate check](../scripts/smoke.mjs) holds 60 up to 3 rev/s while the camera rests. The [kept picture](../geometry/viewport.js) stops there, because at 10 rev/s too much moves for it to help. The full render then draws about 20 a second and the simplified engine about 26. While the camera is dragged at 1 rev/s, both draw about 30.
- **Lost parts are back.** The drawing before this stage could lose parts when the view changed. **Mill clutches**, for example, stood without its cams and frame. All 71 views now match a plain drawing of the model on the same graphics card, and a [test](../test/drawing.test.js) goes through twelve of them.
- **Machine state.** The box above the Engine used to show four bare figures. It now says what it opens and shows only the angle of the main shaft. The window explains the angle, names each column of the Mill and lists the Store, the finished operations and the printed sheet. The active drives, gap and load are gone from the page. What is Babbage's and what is ours stands in the Field Guide.
- **On hold: a number card in the middle of a programme.** A line such as `V5 = 12, 7, 30` among the cards would load the next number on each round. It needs one more control hole, whose nose sets the deck latch of the [supervising barrel](supervisor.md) again. It may go into a later variant of the machine.
- **Start.** The Engine opens at 2 rev/s with the full render, and far enough back to show all of it. The programs for the graphics card are made while the waiting sign is up.
- **Note G as printed.** Operations 4 and 24 both start on **Published**, and each can be switched to **Corrected**. The blue **i** explains the difference. Operation 4 divides the wrong way round. Operation 24 leaves out the minus sign, and Lovelace says in Note G that the table gives only the size of the numbers. The solver, its default deck and the saved traces are unchanged.

### Stage 17 · Missed by the motion · done

- **What was ideal.** The solver still asked for 1,702 parts by name, and stopped if one was missing. They were the card pins and springs, the control shaft with its ten lines, the crank train, the steam plant, the two camshafts of the probes, the output linkages, the clutch lines, the counters, the comparator and most of the barrel with its decoder.
- **Choice: nothing asks any more.** Without a part, the others stand where they would really stand. A line which has lost its hold on its follower runs out to the end. A pin without its spring stays back and the Store takes its hole for paper. A spacer without its spring stays in. The engine then stops because something is out of place, or it goes on with a wrong figure. Each mechanism's page has the rules.
- **Choice: parts which did nothing are gone.** The card number was punched in two readers and compared, but nothing in the engine acted on it. The parity finger only told the solver of a bad reading. The lugs and stops on the drum repeated what the entry pins already do. Thirty-two fences stood for tracks which never follow another. The keepers of the readers and the service plunger went too.
- **Choice: a safeguard is tried in the trial it is made for.** The tongue of the pitch locks only matters when the gears are worn. A new trial wears them, and the tongue must then stop the disc.
- **Choice: a nine and a minus need no hole.** A rack without a stop runs on to nine anyway, so the pin for a nine did nothing. The same was true of the pin for a plus. Each slide now has a shoulder which comes to rest at nine, or at minus on the sign. A hole marks every other figure and the plus. This saves 18 pins with their springs.
- **Choice: the third bank of fences has four slides.** No two of its eight tracks differ just by being odd or even, so the fifth slide told nothing. Its finger and seven studs went with it.
- **Fault found: a fence which pinched its slides.** Without the cheek or its spring, a slide could move under a fence and nothing noticed. The fence now jams it.
- **Fault found: the flywheel in large steps.** When steam was cut off in the middle of a step, the solver finished the step without the flywheel. The flywheel now has to carry it. Playing the Engine was always right.
- **Fault found: the upper comb of P.** It could stay in while the racks came back, and nothing met it.

## Evidence and restart instructions

All four cases were rerun headlessly for this handover, with operation 24 set to **Corrected**. V24 is shown to ten decimal places. Counts are useful baselines for the current sequencing and can increase when sensing and printing gain dedicated strokes.

| Mode | Operation 4 | Rows executed | Shaft cycles | Exact target | V24 |
| --- | --- | ---: | ---: | ---: | ---: |
| Single pass | Published V5 ÷ V4 | 36 | 7,756 | 139/630 | +0.2206349206 |
| Single pass | Corrected V4 ÷ V5 | 36 | 8,743 | −1/30 | −0.0333333333 |
| Bootstrap | Published V5 ÷ V4 | 84 | 14,728 | −25621/630 | −40.6682539683 |
| Bootstrap | Corrected V4 ÷ V5 | 84 | 17,302 | −1/30 | −0.0333333333 |

The [output sweep](outputs.md) checks 6,135 poses and 196 stop contacts. The [clutch sweep](routing.md) covers 6,890 poses. The [variable reader sweep](variable.md) checks 5,458 poses and 654,960 pin positions. The [operation reader](operation.md) checks 6,954 poses, 69,540 pin positions and 27,816 key positions. The [number reader](number.md) checks 11,261 poses, 2,060,763 pin positions and 213,959 stop positions. The [barrel sweep](barrel.md) checks 68,340 poses across 60 combinations of key and transition, including 546,720 main cam readings, 341,700 decoder cam readings, 273,360 pilot cam readings and 7,140 observations of index roller contact. The drive checks include 2,323,560 mesh registrations. A further 434 live Mill handoffs are checked separately. The twenty-three reports total 203,985 sampled poses, including repeated configurations. The [comparison breakdown](comparator.md#programme-timing) and [counter breakdown](counters.md#verification) separate the sensing turns. The [rear drive and barring sweep](rear.md) covers 4,045 poses and all three manual recoveries. The [reader camshaft sweep](heads.md) covers 6,777 poses and 223,641 cam contacts. The [crank control sweep](train.md#evidence-and-limits) checks 4,859 poses and 68,026 cam contacts across both assemblies. The [reset and overflow sweep](reset.md#verification) checks 5,404 poses. The counter sweep checks 3,236 poses. The [sign and guard sweep](finish.md#verification) checks 4,463 poses. The [steam drive](steam.md) has a dedicated 721-pose audit. The remaining [integrated checks](rigging.md#recorded-coverage) include 12,920 solids in the transmission inventory and 267,000 sheave checks across 4,450 pickup poses. They are sampled checks of specific mechanisms. The [inventory](../audit/transmission.js) classifies nested reader geometry as fixed obstacles. All three card readers and the barrel have separate moving sweeps. Power takeoffs for the card readers, continuous surface clearance and real-world power requirements remain open.

**Preservation.** The first site release includes the source, tests and handover in Git. Generated reports in `test-results/` are ignored by Git. Cloudflare Pages builds the live exhibit from `main`.

**Resume.** Open the existing folder. Use Node 22.14 or newer. Run `npm ci` if dependencies are absent, then `npm run dev`. See the [README](../README.md) for browser setup. Use the following commands as needed.

```sh
npm run check -- quick barrel
npm run check -- stage barrel
npm run check -- full
npm run check -- status
npm run audit:feasibility -- 1
node scripts/trace.js --bootstrap --corrected
npm run build
```

**Checking.** Use the quick check while developing, the stage check at the end of each stage, and the full check after a milestone. The [README](../README.md#checks) lists the groups. [Saved traces](../test/golden.json) of all four programmes hold every operand and result. Their values must never change. Turn counts are stored separately, so a stage that adds real strokes can accept new ones with `node scripts/golden.js --accept-turns`, which first proves that the values still match.

**Drawing.** The engine starts at 2 rev/s with the full render. At 100 rev/s each frame skips more than a whole turn, so that speed is only for moving ahead. The [viewport](../geometry/viewport.js) draws the engine's 8,600 separate parts in [batches](../geometry/batch.js), using [simplified copies](../geometry/lod.js) for parts so far away that a pixel covers more than half a millimetre. The model keeps every part at full detail, and the audits measure that. A new part needs no extra work to be batched. The [drawing test](../test/drawing.test.js) checks that each part appears exactly once, at the position and colour the model gives it. On a GeForce GT 710 the full engine first ran at 26 frames a second with gaps of 133 ms in a small window. It now holds 57 in a full-size one, as Stage 9 records.

**Suggested prompt for a fresh session**

> Read docs/progress.md, docs/parts.md, docs/keys.md, docs/spacers.md and docs/countdown.md. All seventeen stages in the stage log are done. The next work is the list of what is still ideal in docs/parts.md. Preserve both exhibits, every value in test/golden.json, manual recovery from a product trip at 315° and the seated comb during word exchange. New mechanisms must fail through their motion when a part is missing. Audit their fit with audit/install.js, run the stage check and update this handover.
