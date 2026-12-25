# Programme barrel and entry stops

**[HISTORICAL]** A studded barrel presents successive control positions to a bank of levers. **[CONCEIVED]** The layout, encoding, interlock, timing and connections described here belong to this construction. The [operation press](operation.md) decides which sequence to enter. The barrel stays the same when the deck is edited.

## Follow the division on card 04

1. Choose **Note G → Operation keys → Withdraw**. The division key remains forward after the pins leave the sheet.
2. Choose **Barrel selector → Seat key 04**. Follow the highlighted rod from the end of the key to its bridge. From there a line runs to a pin in the fourth gauge path, and the length of that pin sets how far the drum turns. Drag the slider back to watch the approach. The first Store transfer overlaps this index.
3. Switch to **Barrel & comb**. At 168° the drum has turned to track 4. At 180° the drive disc is clear. The lower bolt enters a notch by 210°. Choose **Read studs** for the seated comb at 255°. This cutaway hides the near guide and its support. The full view and audit retain them.
4. Step by cycle. The selected track stays under the comb during the second transfer. The next turn tests the operand signs. Later turns scan the divisor, align the dividend, compare, subtract and count. Watch for the same comparison track being read again as the head descends.
5. Try **Corrected**. The entry track is unchanged because the correction exchanges two variable addresses. Edit the operator on card 04 to multiplication and the drum stops one track earlier. Reset the deck afterwards.

## From a key to a stroke

Each retained key moves a steel extension, riser and bridge by 2.8 mm. The four bridges have separate heights, and each pulls a line of its own. The line draws a graduated pin into the path of the fourth gauge. The pin sets how far the disc turns the drum. There is no stop on the drum itself. With no key the gauge runs on to the end of its stroke. The scale blades then find no slot, and the lock tongue holds the disc away from the roller.

There are 32 flats at 11.25° intervals. Home occupies flat 0. The four entry tracks for +, −, × and ÷ lie at positive offsets 1 through 4. Addresses 5 through 28 occupy offsets −1 through −24. There are three unused flats. The gauges measure along one straight scale, so the drum always turns back past home and never the shorter way round.

The [fixed stud table](../core/barrel.js) supplies three fields. Read the binary display from the right, starting with the bottom finger. Bits 0–4 select the current stroke, 5–9 give the ordinary successor and 11–14 give the alternate. Bit 10 would only tell odd from even, which no two alternates need, so nothing is fitted there. Most tracks have no alternate, and their third field is blank. A seated home track raises no finger. Nothing checks the reading. A lost stud or finger gives another number, and the machine then makes another stroke or finds no fence to match.

| Tracks | Function |
| --- | --- |
| 1–4 | Sense the signs and set the operation |
| 5–7 | Compare opposed operands if needed and take the two arithmetic strokes |
| 8–14 | Test, accumulate, count down, shift, check product width, transfer and read the guard |
| 15–22 | Check the divisor, load the remainder, shift, compare, test quotient capacity, subtract and count up |
| 23–24, 28 | Complete the comparison at the guard place, transfer the quotient and test its guard |
| 25–27 | Round when admitted, sense zero and admit the minus stamp when needed |

The [Mill stroke dispatcher](../core/machine.js) accepts one retained reading per revolution. The old reading remains latched while the comb withdraws and fetches its successor. A comparison at equal leading digits repeats the same track until a difference or the final digit. Other decisions use the counter, sign differential, selected decade and guard or minus sockets. The barrel returns home before the next operation. Off-deck limit demonstrations use manually set entry keys.

## Power from the common crank

Choose **Barrel cams → Index 04** to see the early bank at 120°. Choose **Index roller → Late index** to find a conditional move at 300°. The amber roller marks face contact. Follow **Comb & bolt drive → Pull bolt** at 45° and **Seat comb** at 232.5°. The near guide and the right bolt cheek are lifted out of the latter inspection view. Scrubbing and cog stepping use the same transmission as Play and Turbo.

The [crank extension](train.md) drives the reader shaft. Its return drives the [rear shaft](rear.md). A flexible coupling continues from its right end to the [barrel camshaft](../geometry/barrel-drive.js) on two bearings. All eight cams rotate at crank speed, including during a card change. Each pair has a common crosshead. At the base circle a spacer can enter the 6 mm gap behind one of the two spring-loaded followers. With both spacers withdrawn, even a full 5 mm lift falls short of the crosshead.

* Two pull lines end at the comb yoke and under the tail of the detent bolt. Their separate return springs seat the bolt before the comb can advance.
* A push-pull line moves a fork straddling the drive disc rim. It brings the disc face 1 mm towards the keyed roller, holds it there and then withdraws it.
* A second push-pull line supplies 2 mm of input to a signed ratio mechanism. The output slide moves the roller along the barrel spindle while the disc is clear. Moving the roller to the other side of the centre reverses the rotation. A zero radius holds the current flat. The disc has a blind socket so the working face stays solid across the centre.

The [drive solver](../core/barrel-drive.js) intersects the follower ray with each half-degree cam profile. During contact the tangential travel of the disc at the selected radius equals the travel of the 4 mm roller rim. If the shaft turns through an angle θ, the barrel advances through θ times the signed contact radius divided by 4 mm. A drag bearing holds the displacement during disengagement until the bolt seats.

For an ordinary index the driving arc is 96°, giving 0.46875 mm of radius per flat. A conditional move waits for the decision at 270° and uses a 36° arc, giving 1.25 mm per flat. On the supplied division card, entering track 4 uses +1.875 mm. Moving from the divisor test on track 15 to alignment on track 16 uses −1.25 mm. These are signed settings along the disc face.

## Retained instruction and signed ratio

**[CONCEIVED]** Choose **Instruction decoder → Late index** on card 04. At 300° the highlighted fences still show 15 and 16. The third group shows none, because track 15 has only one successor. The track is testing the divisor. It still has a late foot, because it may need to hold its position. Follow the vertical rods in **Bank rockers**. Compare **Index 04** with **Late index** in **Signed ratio lever**.

The [register](../geometry/decoder.js) has fourteen slides. Each is either flush or 2.5 mm back. A retaining cheek clamps their ends. The tray pulls 5 mm clear before the comb retracts, so the pins can relax while the instruction remains available. Three groups of slides, five, five and four, face 29, 18 and 8 fences, which move independently. The first group has one for every command, and the other two have one for every track which follows some other track. Each fence has a bent tooth for every slide of its group. The third group needs only four, because no two of its eight tracks differ just by being odd or even. A tooth occupies the position that would block a mismatching slide. Only a complete match can follow the lifting bail down. Adjacent fields use offset teeth so that a dropped fence can pass its neighbour.

The [decoder](../core/decoder.js) uses the admitted fences for the command and two addresses. A 2 mm proving drop brings the command dog to one of two rails. During an active turn a further 2 mm of movement operates the rail. Its rod acts 10 mm from a rocker pivot. A second pin 20 mm from the pivot drives the bank beam through 4 mm. Each beam carries four slotted jaws. Their sliding tees keep the chosen spacers inserted while allowing the independent follower strokes. During the second operand transfer the register keeps its proving drop and neither rail moves.

The [open fork](../geometry/lever.js) carries two pitch scales on a sliding web. The fixed blade registers the present flat and the travelling blade registers the selected successor on the same scale. Both must seat before the lever moves. Their separation is the signed horizontal distance of the pickup from the trunnion. The two scales allow the long and short driving arcs to move through the same angle per flat.

The input wrist sits 2 mm left of the trunnion. A 2 mm downward stroke brings the beam to 45°. The pickup lies at the intersection of the inclined slot and a vertical guide. Its horizontal lift slot transmits only the vertical component to the roller fork. The two faces of the lever separate the input pin and trunnion from the pickup. When a comparison repeats a flat the pickup is directly over the pivot. The lever moves but the roller stays on centre.

At the end of a turn the spacers withdraw by 356°. The bail lifts the fences by 356.75°. The clamp opens by 357.125°, and the slides return to zero by 357.5°. The tray then advances against the seated tails until 359°. The cheek closes by 359.375° before the fences test the new reading. The new command is admitted at 360°. Step by cog to visit the fractional stops.

A trip stops the crank at 315°. The branch was chosen at 270°, so the drum has almost reached its next flat. Manual barring completes that turn, returns the roller to the centre and seats the bolt. It makes no other decision.

## Common-shaft decoder drive

**[CONCEIVED]** Three views follow the motion through card 04.

1. In **Decoder cams**, choose **Lower bail** for 2.5°. The tray is halfway out at 2.5 mm and the bail has dropped 3 mm. Choose **Change word** for 358°. The fingers are seated, the clamp is clear and the bail is up. Step to 359.375° to see the clamp close before the new fences descend.
2. In **Address gauges**, choose **Late index**. The divisor test on track 15 selects the ordinary successor field on the late bank. Its gauge meets the pin for track 16 at Z = 185 mm. The current command pin ends at Z = 186.25 mm. Their difference is −1.25 mm. On a hold both lines read the command gauge.
3. In **Setting differentials**, choose **Index 04**. The datum wire stays at home while the selected wire senses the division key. The 5 mm difference passes through the ordinary 3/8 reduction to give +1.875 mm at the travelling shoe. Switch to **Signed ratio lever** to follow the fork to the roller.

### From the shaft to the register

Five [profile discs](../core/decoder-power.js) share an extension of the barrel camshaft. Each has a 24 mm base circle and 5,760 cut intervals. The solver intersects each rotating flank with a stationary follower ray. The [installed mechanism](../geometry/decoder-power.js) uses the same stations for its cam surfaces. All five followers cycle during idle turns, with the receivers disconnected. During a barrel turn the tray, clamp and lifting bail take power and only the selected search cam reaches the gauge crossbar.

| Cam | Maximum follower travel | Winding ratio | Output |
| --- | ---: | ---: | ---: |
| Tray | 0.5 mm | 10 | 5 mm |
| Clamp | 0.0625 mm | 16 | 1 mm |
| Lifting bail | 0.5 mm | 8 | 4 mm |
| Ordinary search | 1.521 mm | 24 | 36.5 mm |
| Conditional search | 0.760 mm | 48 | 36.5 mm |

The tray clears the comb before withdrawal. The clamp and bail shoes permit longitudinal movement of the tray. The clamp must clear before the slides can change, and the tray must return and the clamp close before the fences can read again. At full reversal the clamp can lose 18% of its travel if the bias fails. See the [backlash estimate](feasibility.md#lost-motion-on-reversal).

### From the fences to the two slides

Each of the 55 fences carries a pin whose length encodes the signed drum position. A 4 mm drop brings one pin in each field into the path of its sprung gauge. The gauge faces start at Z = 206 mm. With the tray out, the home stop is at 200 mm and the pins differ by 1.25 mm per flat. A sprung nose meets the stop 0.5 mm before the hard face. The gauge slows evenly over 1 mm of crossbar travel, and the crossbar then completes its 36.5 mm stroke. A fourth gauge reads a stop set by the retained entry key. A gauge which meets no stop makes the whole stroke with the crossbar. That happens to the third gauge on every track without an alternate, and no dog is then in its way.

The [branch latch](../core/barrel.js) chooses hold, next, alternate or entry. A signal rail shifts its dog 2 mm across the matching gauge. Only that gauge can arrest the branch slide. Three lines carry the command, selected and reference displacements to the setting reels. The differential subtracts the command gauge position from the reference to set the datum, and from the selected gauge position to set the shoe. The ordinary sleeve applies 3/8 and the late sleeve transmits directly. The stored destination checks the branch and final registration. The measured distances drive the fork.

### From the Mill to the selector rods

**[CONCEIVED]** In **Decision rods**, choose **Late index**. The cover is lifted for this cutaway. The division programme has reached the first nonzero divisor digit. The J counter admits the Next stroke. The highlighted pilot pushes the copper fence 6 mm. Its tappet pushes the second outlet down 2 mm. Switch to **Address gauges** to follow the same motion at the signal rail.

The [decision linkage](../core/decision.js) reads the sign differential, order and scan-end contacts, counter slide, decade position, product width limit and output trips. Its [installed pickups](../geometry/decision.js) include followers on the two dogs, a travelling J slide tab against a vertical blade, a sprung decade stop and takeoffs on both trip cases. The width line leaves the reduction case opposite the upper product spindle. A level beam continues scanning until the last place. The zero counter selects Hold during a divisor search and Alternate during multiplier countdown. The retained command distinguishes the two routes.

The distributor rests one pitch before Hold. Its working reaches are 3, 6, 9 and 12 mm for Hold, Next, Alternate and Entry. Even a repeated address needs a seated pilot. The bar must settle before descent and the tappet must rise before the bar returns.

The four key bridges pull four lines individually. Each moves a graduated pin down 2.8 mm onto the fourth gauge path. The stop faces are at 201.25, 202.50, 203.75 and 205.00 mm. During a card change the gauge stays clear of all four pins.

### Powered selection

**[CONCEIVED]** In **Pilot cams**, choose **Push fence** at 5.75° and **Lower tappet** at 7°. Six [cams](../core/actuator.js) share the shaft between the five winding profiles. Two of the three pairs drive the fence and the tappet. The third drives the [pitch locks](#pitch-locks). Each pair has two vertically guided knives, bank spacers and a spring-loaded crosshead. The unloaded knife follows under gravity. When both spacers are out the knives cannot drive the head. The selected fence cam lifts 0.5 mm. Only at full lift can the second cam deliver its 0.25 mm stroke.

In **Pilot amplifiers**, choose **Index 04**. A 3 mm draw tips a [slotted arm](../geometry/actuator.js) at a 3 mm offset. Its output 24 mm from the pivot raises the entry pin 24 mm. The four pilot settings in 0.75 mm increments therefore set the next roller 6, 12, 18 or 24 mm from its pivot. The common drawbar moves all ten heels 0.5 mm at a 1 mm offset. Idle pins lie at the pivots. Only the raised roller advances its plunger and moves the fence. The tappet uses a separate slotted lever with offsets of 1.5 and 12 mm. Its pressure bar depresses the aligned rod 2 mm. The four outlet springs raise the rod before the two fence springs return the slide.

In **Pitch clutch**, compare **Index 04** and **Late index**. The two bank pulls act in opposite directions at 40 mm from the pivot. Four millimetres at the input moves the short arm 0.3 mm at a 3 mm offset. The bridge moves four thrust rings between the cheeks of the sun sleeves. Search requires the selected faces to meet. Taking both banks or moving the spacers under load arrests the drive.

### Winding gears and setting differentials

Choose **Winding gears → Index 04**. The ordinary search follower travels 1.521 mm. Each rack drives a 20-tooth pinion at module 0.1 mm. Three successive drivers turn 20-tooth pinions, reversing on each mesh. The final drum pays out at a radius of 1 mm. An opposed strand compresses a spring as the drum pays out, biasing the teeth on reversal. The [feasibility review](feasibility.md) estimates the loss if that bias fails.

| Line | Driver teeth | Travel multiplier |
| --- | --- | ---: |
| Tray | 40, 40, 50 | 10 |
| Clamp | 80, 40, 40 | 16 |
| Lift | 40, 40, 40 | 8 |
| Ordinary search | 60, 80, 40 | 24 |
| Conditional search | 60, 80, 80 | 48 |

The [gearing solver](../core/gearing.js) uses the cut follower displacement, tooth counts and winding radii. In **Setting differentials**, the centre reel winds in the opposite sense to the reference and selection reels. Each change train has 8.4 mm centres. The early clutch selects 36 driving 48 teeth. The late clutch selects 56 driving 28. The other wheel turns freely. Two 32-tooth suns and two mutually meshing 16-tooth planets give each output carrier the mean rotation of its suns. The reversed winding makes the output proportional to the difference of the measured wire lengths. The effective ratios are 3/8 and 1. The [installed gears](../geometry/gearing.js) expose the carrier arms, pins, sleeves and output drums.

### Pitch locks

**[CONCEIVED]** In **Pitch locks**, choose **Enter scale** at 13.75° and **Seat blades** at 16°. In **Lock tongue**, choose **Tongue clear** at 66°. The [lock solver](../core/pitch-lock.js) and [installed parts](../geometry/pitch-lock.js) form one chain.

1. The lock cam for the selected bank lifts 0.07 mm. A 1:10 slotted lever turns that into 0.7 mm at the line.
2. The line pushes a rocker. The upper blade descends into the fixed scale and the lower blade rises into the travelling scale. Return springs withdraw both.
3. Each blade has a tip 0.08 mm wide and enters a 0.24 mm slot. Its hard face registers the slide. A bowed leaf on the relieved side takes up the play. The blade is home at 0.6 mm and the spring takes the last 0.1 mm.
4. Two proof bars ride on the blades and tilt a floating beam. The beam pulls a tongue out of the path of the disc yoke. The tongue must rise 1.75 mm. It has 1.8 mm only when both blades are home.

The upper blade seats the scale against the frame, and the lower blade then seats the shoe against the scale. The play in the gears can push either slide either way, so the solver takes it as an input. By default the two errors oppose each other at their largest estimated size. A blade that meets a tooth stays 0.6 mm short. The tongue then stops the yoke after 0.8 mm, before the disc can reach the roller.

The fork and comb cams now lift a third of their former height. A 3:1 slotted lever restores the stroke. This halves the pressure angle on both late flanks, to about 29°.

## Timing and clearances

| Motion | Ordinary successor | Successor awaiting a decision |
| --- | --- | --- |
| Insert selected spacers | 0–5° | 0–5° |
| Withdraw comb | 5–30° | 210–240° |
| Withdraw bolt | 30–60° | 240–270° |
| Seat pilot | 0–5° | 270–271.5° |
| Position distributor | 5–6.5° | 271.5–273° |
| Descend and insert dog | 6.5–7.5° | 273–274° |
| Advance gauges and position scales | 7.5–13° | 274–277.5° |
| Seat scale locks | 13–15° | 277.5–278° |
| Set roller radius | 15–54° | 278–282° |
| Approach the roller | 60–72° | 272–282° |
| Drive or hold | 72–168° | 282–318° |
| Withdraw disc | 168–180° | 318–328° |
| Seat bolt | 180–210° | 330–345° |
| Centre roller | 186–230° | 321–345° |
| Advance comb | 210–255° | 345–355° |
| Clear scale locks | 230–232° | 345–345.5° |
| Return gauges and slides | 232–250° | 345.5–350.5° |
| Withdraw branch dog | 250–251° | 350.5–352° |
| Return distributor | 251–252.5° | 352–353.5° |
| Clear pilot | 252.5–257.5° | 353.5–355° |
| Withdraw spacers | 355–356° | 355–356° |
| Exchange the retained word | 356–360° | 356–360° |

All angles in the table refer to the input shaft. The bolt retreats 4 mm before rotation. A tongue on the comb slide occupies the space behind the seated bolt and prevents its withdrawal. With the fingers clear the drum can turn. The 5 mm approach first closes a 2.5 mm gap to the stud. A sprung finger then lifts relative to its guide, reaching 2.5 mm at full contact. A finger over an empty position finishes 0.5 mm clear of the drum flat.

## Verification and remaining work

**A gap in the older audits, closed on 24 December 2026.** Ring-shaped parts recorded no depth, so their bounds were undefined. No bush, journal or index disc was compared with anything, and the check of the barrel drive against the other mechanisms passed without testing a single pair. With the depth recorded, the audit found the walking beam passing through the index disc on every turn, and 18 lines and frames passing through other mechanisms. The beam is now shorter, its solver stops a pickup beyond the slot, and those lines and frames have new routes. The bolt cams moved 5.5 mm along their shaft to clear the Mill's control cables. An unbounded part now fails the audit.

The sweep also checks each blade, leaf, rocker, proof bar and tongue against its solved position, with 29,816 observations of a seated blade.

Run `node --test test/barrel.test.js test/barrel-drive.test.js test/decoder.test.js test/decoder-power.test.js test/gearing.test.js test/actuator.test.js test/pitch-lock.test.js`, `npm run audit:barrel` or `npm run audit:integrated`. While developing, `npm run check -- quick barrel` runs these tests with one Note G run. The sweep is shared between four worker threads, one for each operation key. Each runs the whole programme, and the combined report must account for every key and transition. The [installed audit](../audit/barrel.js) measures the [rendered hardware](../geometry/barrel.js) in engine coordinates. It bounds rotor sweeps, checks potential box contacts on separating axes, checks the stud and lug locations, measures key and finger contacts and compares the installed word with the emulator. Neighbour checks use the assembled inventory, the other drive groups and control tubes bounded between successive rings. The transmission inventory excludes the moving barrel, which has its own sweep.

The published bootstrap run exercised 84 operations and 13,848 barrel-controlled turns. The audit sampled all 48 distinct transitions under each key that used them, giving 60 combinations. It also sampled 12 changes of key including the first selection from rest. The first instance of each combination was sampled every 0.5° plus event angles, including 1/8° intervals across the selector movements and 1/16° intervals from 356° to 360°. Other card changes used event angles. The sweep checked 410 barrel parts against 15,377 neighbouring solids or tube segments, with 432 candidate pairs within the mechanism, 68,340 sampled poses and 5,016 observations of a lug seated against its stop. Counts include repeated configurations.

The [drive audit](../audit/barrel-drive.js) checks 2,802 more parts at the same poses. The [decoder transmission audit](../audit/decoder-power.js) adds 341,700 profile contacts and 15,277 observations of a fully advanced search. It checks cam cuts, spindle directions, receiver travel, the four gauge stops, dog selection, reel pay-in and both setting slides. The report records 2,994 segments of couplings and line casings, 6,296 candidate pairs, 546,720 main cam readings, 341,700 decoder cam readings and 7,140 observations of disc contact. It checks the rear shaft phase, machined profiles, knife contacts, spacers, spring seats and winding clearance, cable travel at both ends, clutch gap, closed face socket, fork position and rolling ratio. The [installed decoder checks](../audit/decoder.js) compare 5,945,580 individual fence readings with their slide positions, follow 48,360 full bank engagements and measure the two blade seats, inclined beam, pickup and fork. The collision checks bound the translating teeth and use planar separation tests for the tilted slots. These checks share the barrel sample count.

The [decision audit](../audit/decision.js) checks 273,360 key pickups, 17,704 seated outlets and 434 additional live handoff poses. The handoff checks compare installed dog positions, the J slide and blade, the decade stop, the trip receivers and the selected outlet. For a completed scan they sample the retained cheek at 270°, check the order dog at 271.5° and compare that captured decision with the seated outlet at 274° and 277.5°. This allows the scan head to rewind without changing the measurement. The replay tests follow the retained signal through release.

The [actuator audit](../audit/actuator.js) adds 390,024 pilot cam readings and 193,440 seated thrust ring observations. It measures the knife guides, gate positions, roller contact against each side of the tilted slots, spring seats, opposing drum windings, pressure bar, fork and four thrust rings. An [independent test](../test/actuator.test.js) rebuilds nearby pairs from the installed positions at five phases for each of the ten pilot stations, including a full service stroke.

The [gear audit](../audit/gearing.js) checks 29 rotary meshes and five rack engagements per pose, giving 2,323,560 pitch and registration checks. It measures journal fit, shaft alignment, centre distances, axial overlap, tooth phase, carrier orbits, clutch seats and winding travel. The [gear regression](../test/gearing.test.js) also runs a separate [clearance check](../audit/teeth.js) on nine distinct pairs of cut outlines. It divides one pitch into 512 intervals in the fixed or carrier frame and subtracts a bound on relative tip travel to the nearest sample. The smallest resulting lower bound is 0.00195 mm for the rack pair. A deliberate half-tooth error fails the test. This check concerns the polygonal cuts at nominal phase. The solver assumes exact pitch motion with no lost motion under reversal.

In addition to the sampled checks, each index uses the outer corner radii of the teeth, studs and lugs to check clearance between samples. The withdrawn bolt has at least 0.976 mm clearance, the fingers 2.479 mm and the unselected stops 1.479 mm. The selected stop intentionally meets its lug. The sweep checks that the lug stays on the permitted side of the stop face or behind its tip throughout the turn. A regression shortens the bolt pull by 1 mm. It fits the starting notch but fails the sweep.

The isolated [output fixtures](../audit/output-fixture.js) hand-set a key and the appropriate barrel position when exercising a single sign, guard, rounding, zero or minus stroke. They then use the same comb and index interlock as a normal operation.

The operation key, stop geometry, sensed stud displacements and retained word participate in execution. The flexible shafts, keyed sleeves and guided cables use ideal constraints. The disc assumes rolling without slip during contact, instantaneous pickup and stopping, and a holding drag between release and bolt seating. The comb slides, matching fences, two rails, bank rockers, pitch locks and slotted lever are modelled. The shaft profiles now control the register and search strokes. The graduated pins, signal rails, selector dogs and setting lines participate in the calculation. The winders and differentials use ideal rolling at their pitch circles. The [pilot transmission](#powered-selection) models the slotted amplifiers, cam drive, tappet, thrust rings and returns. The stepped detents inside the Mill cases still convert a retained contact into a prescribed input stroke. The spring forces, friction, clutch torque and cable compliance remain ideal. See the [mechanical review](feasibility.md) for the remaining risks at the slide locks, cam flanks and gauge stops. The onward distribution of decoded commands to the Mill remains open. Card feed, repeated address changes, Store routing, reset selection, conditional backing and printing remain separate work. The numerical checks cover nominal kinematics at sampled poses and the installed neighbour envelopes. They do not establish continuous clearance, tooth strength, indexing torque, spring force or feasibility at speed.
