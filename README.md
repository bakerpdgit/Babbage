# Babbage

An interactive Three.js construction of the Analytical Engine's decimal arithmetic and Ada Lovelace's Note G. The browser has two exhibits. **Carriage** isolates a single stroke. **Engine** drives a 17-column Store, Mill, card readers and printer from punched cards. It opens with Note G. A [library](docs/programmes.md) offers short examples, and you can write, save and open programmes of your own.

Two guides open from the header. The **Field Guide** tells the story of Babbage, Lovelace and the Engine, explains how true our build is to its time and asks whether it could be built. The **Programming Guide** teaches the card notation from the beginning, with small programmes to step through.

See the [progress report and ordered handover](docs/progress.md) for what drives the wheels, what the programme sequencer still supplies and how to resume work.

## Run locally

Use Node 22.14 or newer and npm.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite in a WebGL 2 browser. All fonts and geometry are local. The production build is static.

```sh
npm run build
npm run preview
```

### Deployment

Cloudflare Pages builds the site from `main` on every push. The project uses no framework preset, the build command `npm run build` and the output directory `dist`.

### Checks

Run only what a change needs. Name one or more groups: `barrel`, `cards`, `mill`, `store`, `readers`, `drive`, `carriage`, `core` or `drawing`.

| Command | What it runs |
| --- | --- |
| `npm run check -- quick barrel` | The tests for one mechanism and one Note G run compared with its [saved trace](test/golden.json) |
| `npm run check -- stage barrel` | That mechanism and its neighbours, their half-degree sweeps, all four programmes and a short browser check with frame rate |
| `npm run check -- full` | Every test, sweep and browser check, from a frozen copy so that editing can continue |
| `npm run check -- failed` | Only the jobs whose last run failed |
| `npm run check -- job test:barrel` | Named jobs only |
| `npm run check -- status` | Which results are current, failed, out of date or never run |

Jobs run side by side at low priority. Add `--jobs 3` to use less of the computer, `--sweeps` to add coarse sweeps to a quick check, or `--dry` to list the jobs. Each result is stored with a hash of the files it tested, in `test-results/ledger.json`. Editing any of those files marks the result out of date.

`npm test` runs every test. `npm run audit:integrated` runs every installed sweep. Run one sweep with `npm run audit:barrel`, or replace `barrel` with `card-drive`, `address`, `backing`, `supervisor`, `number`, `operation`, `variable`, `routing`, `outputs`, `rear`, `heads`, `train`, `reset`, `finish`, `counter`, `comparator`, `steam`, `transmission`, `mill`, `decade`, `pickup`, `bench` or `assembly`. Each writes a report under `test-results/`.

The browser checks use the Chromium supplied with Playwright. Run `npx playwright install chromium` once if none is installed, or set `CHROME` to a compatible executable. `npm run test:browser` starts its own local server and saves desktop and phone images in `test-results/`.

## Try the two experiments

1. Choose **Sense carries** to stop the example at 255°. The accumulator shows 099990. The units lever has tripped and five sectors are selected. Step through withdrawal and the common stroke to reach 100000. The selector also has a borrow chain, two independent carries and an addition without a carry.
2. In **Engine**, leave Single pass selected and both operations on Published. Press **Turbo** to complete all strokes with intermediate drawing suppressed. Open **Machine state** to see the printed sheet and every register, or choose **Printer** and **Next line** to watch the result being printed. Switch operations 4 and 24 to **Corrected** and repeat. The blue **i** explains both corrections and the two run modes. The machine and constants are unchanged.
3. Choose **Bootstrap** to build the four results from scratch. Select operation 04 in the skip control and press Go. Set a low shaft speed or step by cog click to inspect the transfer. Open **Machine state** to see the registers and completed operations.
4. Select any operation row to change its arithmetic, routing and restore flags. Saving resets the mechanism. Edited Note G decks have no claimed reference answer. Reset machine preserves the deck. Reset deck restores the supplied cards.
5. In **Register reset**, choose a bank and press **Next reset**. Move the stroke slider to watch the wheels stop at zero and the racks return.
6. In **End catches**, select **Carry**, **Product** or **Quotient** and press **Run test**. Step from 255° to see the keeper hold the cap and stop the drive. Switch to **Crank cams** or **Steam trip** to inspect the [common drive and automatic shutoff](docs/train.md) at the same angle. **Back to deck** leaves your card edits intact.

Use the mouse or touch to orbit and zoom. Space plays or pauses and Right steps when the viewport has focus. A cog click advances to the next tooth stop or control boundary. A cycle completes the current shaft revolution. An operation completes the current row. The Engine opens at 2 rev/s with the full render. The menu under the view list offers lighter pictures, one that adapts by itself, and a simplified engine without its smallest parts. It changes only the drawing. The panel lists the printed lines below the cards. Scrubbing restores the last applicable card boundary and replays strokes up to the selected angle.

## Reference results

With Operation 24 negating the accumulated sum, the independent rational recurrence and the wheel readings rounded to ten places give the following results.

| Start | Division | Exact B₇ | Display |
|---|---|---:|---:|
| Single pass | V5 ÷ V4 | 139/630 | 0.2206349206 |
| Single pass | V4 ÷ V5 | −1/30 | −0.0333333333 |
| Bootstrap | V5 ÷ V4 | −25621/630 | −40.6682539683 |
| Bootstrap | V4 ÷ V5 | −1/30 | −0.0333333333 |

Run `npm run trace` for the published division with the sign correction. The CLI also accepts `node scripts/trace.js --bootstrap --corrected` and `--literal` to retain the printed addition on row 24. Each row lists the operands, route, wheel result and cumulative revolutions. Historical B₁, B₃, B₅, B₇ correspond to modern B₂, B₄, B₆, B₈.

## How the mechanism works

- **[HISTORICAL]** Decimal figure wheels, a Store and a Mill, anticipating carry, a studded barrel, operation and variable cards, and conditional repetition follow documented principles. See [Lovelace's Notes D and G](https://www.gutenberg.org/cache/epub/75107/pg75107-images.html), [the engraved table](https://www.cs.ox.ac.uk/RIMC-Y9-2021/LovelaceProgramme/FirstComputerProgram.pdf) and [Bromley's account, especially figures 5–8](https://bhaven.org/uploads/3/4/0/3/34038663/bromleybabbage.pdf).
- **[CONCEIVED]** The frame, compact axis count, pinion profiles, drive schedule, wire actuator, reversing transmissions, punched encoding, exact linkage dimensions, sign handling and [printer](docs/printer.md) are our own construction, for no complete design survives to copy. The [programme barrel](docs/barrel.md) presents a fixed set of arithmetic instructions to a sixteen-finger comb. The retained operation key selects the entry lug. The sequencer still controls the cards, transfers and resets.
- **[CONCEIVED]** Each Store axis has a sign and 16 digits, least significant first internally. Three places precede the decimal point. I and J receive operands. A returns the result. P holds the 32-digit product or scaled remainder across two stacks. Q includes a guard digit. The inspector shows P as an unscaled string. Multiplication consumes a digit at a time by repeated shifted addition. The [counter heads](docs/counters.md) sense J at zero and Q at nine before permitting the corresponding arithmetic and count. Division uses the [mechanical comparator](docs/comparator.md) to test the shifted magnitudes, subtracts shifted divisors and advances quotient wheels. The [sign and guard probes](docs/finish.md) select the sign and trigger a separate rounding stroke, with ties away from zero. The [end catches](docs/reset.md) retain overflow trips and the reset combs clear the working banks. Division by zero also stops the mechanism.
- **[CONCEIVED]** The headless `Machine` accepts `{bootstrap, corrected, negate, cards}` or `{mode:'carry', left, right, op}`. Use `advance(degrees)`, `step('tooth'|'cycle'|'card')`, `seek(absoluteDegrees)`, `snapshot()`, `restore(snapshot)` and `run()`. The renderer reads `view`, `stroke`, `axes` and `trace`. The browser measures the programme timeline by running a second machine once, in a [worker](core/ahead.js). Play turns the machine on show through every stroke. Turbo goes on from the last card boundary which the second machine reached. No rational reference value enters the mechanism.
- **[CONCEIVED]** `core/reference.js` uses independent BigInt fractions. The panel shows the preset reference, even before the wheels have finished. The printed sheet keeps all 13 fractional digits, including accumulated fixed-point error.

## Reading the programme

The engraved upper indices track changes of value. For instance the printed division is ²V₅ ÷ ²V₄, though the accompanying formula implies the opposite order. The separate R and C controls specify physical read-and-restore or read-and-clear. See [Glaschick’s executable analysis](https://glaschick.de/rclab/_media/analyticalengine/aal_noteg_glaschick_v1.1.pdf).

- Operation 1 places 2n on three axes. Operations 4–6 clear their expendable operands. Operation 9 obtains the unchanged 2n from V6.
- Operations 7, 12 and 23 test for zero. A nonzero result at 23 backs the prism to 13. Operations 10 and 21 preserve V11 for further factors. On the repeat, Operation 21 reads V23 in place of V22.
- Operation 24 targets the zeroed result column for the current n. Published adds V13 to that column as printed. Corrected subtracts it, because Note G leaves the signs out of its table on purpose. This choice affects subsequent bootstrap inputs.
- Operation 25 increments V3 and clears V6, V7 and V11, with V13 already cleared on read. The run stops after n = 4. Programme edits change arithmetic and routing within that fixed control structure. An occupied destination must be cleared first.

## Mechanical validation and limits

### Six-digit bench (Milestones 5–7)

**[CONCEIVED]** The bench uses one shaft angle. A crank pin slides in the yoke and the drawbar takes up the end dwell. From 60° to 180° it has nine pitches of travel. A source wheel arriving at zero trips its own hook. A reversing pair changes the receiver direction for subtraction. On the return from 225° to 345° the shoulders pick up each rack at its actual stop. **Restore source** keeps the input clutch seated for this return. The output clutch has already opened.

**[HISTORICAL]** The anticipating carriage uses primary warnings and lifting wires to select sectors before the carry stroke. **[CONCEIVED]** In this fixture a 4 mm insert can bridge a break in a lifting rod. A 2 mm lift cannot cross an open break. At 240° each lifted rod catches the following sector. The wires drop from 255° to 265°, then the inserts withdraw by 270°. Parallel cranks turn the sectors together through 36° by 315°. Only selected sectors mesh with the arithmetic wheels. They withdraw before the cranks return. The frame uses 22 mm deck spacing to accommodate the separate link and clutch planes.

Use **Draw hooks** to follow the drawbar, or **Wire bridges** to compare 180°, 255° and 270°. The copper draw dogs slide in fork guides even when released. The gold inserts stay supported on their outboard guides while moving across the break. **Inspect drive** shows each deck and can block a slide or remove a part. Select **Complete assembly** and run again to recover. In code the equivalent options are `restore: true`, `jam: {cage: 0, mm: 3}` and `remove: ['bridge.1']`. Component indices start with 0 for units. The red stop shows the failing pair and angle. The table preserves the last valid pose.

Ten-tooth pinions use module 2 mm, 30° pressure angle, 10 mm pitch radius and 0.12 mm circular backlash. The bench uses split, preloaded pinions. Tests sweep the generated teeth independently of the ideal contact equations. The inspector counts required contact and alignment checks. Its smallest positive gap is a separating distance between registered envelopes at the current pose. A gap approaching zero can be intentional as a clutch closes.

`npm run audit:bench` samples six calculations with clearing and restoration every 0.1° plus exact tooth and control stops. `core/assembly.js` supplies the solver and Three.js with shared solids. Checks include adjacent decks, shafts, posts, clutch seating and angular registration, link pins, and guide contact when unloaded. The tests also traverse the rendered bounding boxes from the plinth to flag disconnected meshes. Bounding boxes can touch even if the corresponding surfaces are apart, so specific mechanical mates have separate checks.

### Camshaft and latches

**[CONCEIVED]** Equal pulleys and an open belt take the handwheel rotation to a common camshaft. The crank pin is keyed 22.5° behind shaft zero. The control shaft carries seven radial cams. Each follower centre is constrained to a horizontal line. The cut surface is the inward normal offset of its pitch curve by the roller radius. The actuators use the roller centre solved at contact. The bail cut compensates for the arc of the slotted arm, giving 18° of sector rotation at 292.5°.

| Cam | Rise | Return | Function |
|---|---|---|---|
| Input | 30–60° | 180–210° or 345–355° | Seat the source clutch, with an interchangeable restore profile |
| Output | 30–60° | 180–210° | Seat the receiving clutch |
| Insert | 180–210° | 265–270° | Move eligible bridges via a 4 to 1 lever |
| Lift | 210–240° | 255–265° | Lift the warning toes by 2 mm |
| Selector | 240–255° | 315–330° | Move raised keys along their ledges by 5 mm |
| Bail | 270–315° | 330–358° | Rotate the parallel arms with the selected direction of drive |
| Release | 330–345° | 345–360° | Release retained rollover warnings |

The accumulator pin sits on the lower flange at 108° from the reading line. The fixed roller stands at 90°. When the drum is halfway through the 9–0 crossing, its angle is −18° modulo a turn. This brings the pin onto the roller. The enamel numeral at the same azimuth as the pin happens to be 7. A second probe sits 18° either side of the roller for detecting a settled 9 or 0. The source has a separate zero pin. A swept contact calculation catches a crossing even when playback skips past it.

Open **Inspect drive → Cam followers & spring loads**. The assumed linear rates in N/mm are 8 for the selector, 1.6 for other cam followers, 0.18 for each sector return, 0.55 for each warning slide and 0.45 for each trip rail. At maximum selection the 8 N selector spring opposes five 1.26 N return springs. The remaining 1.70 N is a static model result. These are design assumptions, not measured spring data. The solver rejects coil bind, lost preload, insufficient selector force, broken transmissions, lost contacts and interference. Try removing the lift spring or the tens key. The Node API also accepts individual identifiers such as `remove: ['selectorRod']`.

The cam test checks nine cut variants at 0.05° intervals against the rendered rim segments. A 0.00045 mm normal relief keeps the tessellated cam inside the theoretical surface. The test requires the roller gap to stay between zero and 0.001 mm. The analytical cam is used for the contact constraint.

**Whole-assembly audit.** See the [audit report](docs/assembly-audit.md) for the inventory, motion coverage, collision fixes and assumptions. Run `npm run audit:assembly` to check the rendered carriage, including its moving fittings and stationary obstacles, and regenerate the per-mesh CSV and JSON results.

**Scope of validation.** The drive is quasi-static. Slotted pivots, catches, clutch seating, detent release and retained warnings use ideal joint constraints. The belt has no slip and all springs are linear. The selector force check covers the sector returns only. Swept envelopes and profile tests do not establish continuous clearance for every triangle. Friction, inertia, fatigue, manufacturing tolerances, elastic deflection and full input torque have not been validated.

### Full Engine exhibit

Select **Engine → Steam engine** and press **Play** to open the regulator. Pause to hold the shaft and watch the relief valve vent. Use **Main shaft** to follow the drive below the plinth. [Steam drive notes](docs/steam.md) describe the power path, controls and clearance audit.

Select **Engine → Transfer cutaway → Next transfer**. The short slider scrubs within the selected revolution. The first read takes 2 from V2 into ingress I. Try 80°, 180°, 264° and 315° to see the outward motion, source zero, return and final restoration. Select **Sign** during a negative transfer to follow its separate half-turn. The long timeline continues to work across the entire programme.

The [Store–Mill transmission](docs/transmission.md) drives both operand reads and accumulator write-back. Choose **Fork & zero stop** to see the selected sleeve and **Return drive** to follow the reversing pinion and slipping shoes. Run `npm run audit:transmission` to regenerate the assembly inventory and collision report. The gap in the reports measures ideal split-pinion flank contact. Zero is expected while both halves are in mesh. The load is a relative count of active digit drives weighted for carriage and shifting. The selector rods and reversing shaft take their input from the sequencer.

For the [Mill](docs/mill.md), start a corrected single pass and select **Mill carriage → Next carriage**. Operation 11 stops at 255° with twelve borrow sectors engaged. Scrub to 270° to see the sensing wires and bridges clear, then to 315° to see the wheels complete their common step. Reset and choose **Product & remainder → Next relay** to follow a lift between the two halves of the 32-place working register. Run `npm run audit:mill` for the carriage clearance checks.

Choose **Decade selector → Next shift** to follow the pinion as it raises the travelling comb. Move the short slider to 315° to inspect the locked position. **Next stops** shows the rods against the Mill racks at full draw. The [selector notes](docs/decade.md) cover the drive, the cutaway and the integrated checks in `npm run audit:decade`.

Choose **Ingress pickup → Next I** or **Next J** to pause with the selected ingress at zero. Scrub to 30° to see the input restored while the keys remain clamped. Choose **Selector cams** to inspect the follower drive. [Pickup and control notes](docs/pickup.md) explain the mechanism, model boundaries and `npm run audit:pickup`.

Choose **Sign selector → Opposed signs** in the Engine exhibit to see how the input signs affect an operation. In **Rounding guard**, choose **P guard** or **Q guard** and scrub from 180° to 270°. **Output stops** shows the crossbar travel. **Result sign → Minus turn** shows the half-turn from 120° to 145°. See the [mechanism and verification](docs/finish.md).

Choose **Number card → Read V22** in single pass or **Read V3** in bootstrap. Switch to **Number stops** and scrub from 255° to 330° to watch nineteen slides settle. Choose **Set wheels** to inspect the second stroke. See the [number reader guide](docs/number.md).

Choose **Operation card → Read card 04** and switch to **Operation keys**. At 270° the division pin has pressed its selector. Choose **Withdraw** to watch the red locking bar hold the key while the pins retract. See the [operation reader guide](docs/operation.md).

Choose **Barrel selector → Seat key 04** to follow the selected rod to its bridge. In **Barrel & comb**, choose **Read studs** and drag the slider back to inspect withdrawal, indexing and locking. Step by cycle to follow the division. See the [barrel guide](docs/barrel.md).

Choose **Barrel cams → Index 04** to watch the ordinary bank take power from the rear shaft. Switch to **Index roller → Late index** for a conditional move with the roller on the opposite side of the centre. **Comb & bolt drive** shows the two pull rods and their return springs.

In **Instruction decoder**, choose **Late index** to see command 15 retained during the move to 16. Compare the early and late positions in **Bank rockers**. In **Signed ratio lever**, follow the gold pickup from one side of the pivot to the other. Choose **Decoder cams → Change word** for the clamp release, **Address gauges → Late index** for the divisor test and **Setting differentials → Index 04** for the division setting. **Winding gears** shows how the 1.5 mm rack stroke produces 36 mm of search travel. Choose **Decision rods → Late index** to follow the counter pilot through the tappet to the Next outlet. Choose **Pilot cams → Push fence** and **Lower tappet** to inspect the two powered strokes. **Pilot amplifiers → Index 04** shows the 3 mm input and 24 mm output. Compare both banks in **Pitch clutch**. Run `npm run audit:feasibility -- 1` to reproduce the [backlash and acceleration review](docs/feasibility.md) at one rpm. The [barrel guide](docs/barrel.md#common-shaft-decoder-drive) explains the two scales and the remaining ideal connections.

Choose **Card camshaft → Index card 04** to see one shaft drive all three card readers. **Press card 04** stops while the pins are down. See the [card camshaft notes](docs/cards.md). In **Address feelers** and **Store selector**, step through the path from a hole in the card to one Store column. See the [selector notes](docs/address.md). The [parts ledger](docs/parts.md) lists every working part and what happens when it is taken out.

Choose **Loop gear → Next decision** to see a card decide what comes next. Holes in the last two columns of a variable card make the chain run ahead, run back or stop, and landing holes end the run. Click any card in the list to change its holes. See the [loop gear notes](docs/backing.md).

Choose **Supervising barrel → Push rails** to see the drum that orders the strokes of a card. Switch to **Turn drum** to watch it move on, stand still or step back. See the [supervising barrel notes](docs/supervisor.md).

Choose **Countdown wheels → Next count** during a division to see a wheel lose one tooth. **Wheel goes home** shows the click letting go. See the [countdown notes](docs/countdown.md).

Choose **Mill keys → Set blades** to see a command push its slotted blades across the rails. **Rails go in** shows which rails the slots let through. See the [notes on the keys](docs/keys.md) and on the [spacers](docs/spacers.md) which the rails carry.

Choose **Variable card → Read card 04** to see the punched addresses. Switch to **Sensing pins** at 270° and choose **Withdraw** to see the pins retract while the reading stays latched. Compare **Published** with **Corrected** using the [variable reader guide](docs/variable.md).

Choose **Mill clutches → Subtract on draw** to see how the comparator selects I or J. Compare **Add on return** and inspect the receiver during the 105–120° dwell. See the [clutch mechanism and audit](docs/routing.md).

In **Sign differential**, compare **Direct J** with **Reverse J** at 270°. In **Stop cams**, choose **Round cam** or **Minus cam** and scrub the phase slider to see which spacer couples its cam to the bolt. See the [Mill output linkages](docs/outputs.md) for the timing, clearances and model limits.

Choose **Steam trip → Run test → Turbo** in the Engine exhibit. Use **Bar to rest** and **Lift pin** to rearm the stop without continuing the failed calculation. **Probe camshaft** shows the rear drives for the sign, rounding and zero probes. See [recovery and probe timing](docs/rear.md).

Choose **Reader camshaft** in the Engine exhibit. **Compare** and **Counter** stop at 180° with the corresponding clamp seated. Drag the short slider to inspect indexing, withdrawal and release. See the [head drive and installed audit](docs/heads.md).

Choose **Zero & nine → Next J test** in the Engine exhibit. Scrub from 180° to 240° to see the probes withdraw while the slides remain clamped. Choose **One-tooth stop → Next J count** and switch to **Counter wheels**. Scrub through 60–65° to see the decrement. **Next Q count** shows the quotient advancing on return. See the [counter timing and verification](docs/counters.md).

Choose **Magnitude comparator → Next division test** in the Engine exhibit. Switch to **Wheel feelers** to see the selected stepped collar or **Balance beam** to follow the retained reading. Drag the short slider from 180° to 270° to inspect pin withdrawal. **Next I vs J** shows how the machine selects the order for a signed subtraction. See the [working principle and audit](docs/comparator.md).

For the [control lines and drive selection](docs/rigging.md), compare **Next shift** with **Next pickup** in **Drive clutch**. Use **Ingress selector** to follow the I/J shuttle, then **Cable tensioners** to inspect the spring load at the greatest current travel.
